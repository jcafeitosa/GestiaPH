// M17 store: every statement runs through withTenantContext (FORCE RLS per coproperty_id).
// Votes are tied to a unit through an active unit_membership of the caller's person (RN-3); the caller never names a unit they do not hold.
// Storage split: poll_vote is the receipt (one per unit, carries the timestamp), poll_ballot holds the choices.
// Anonymous ballots carry no receipt_id, so a ballot cannot be traced back to its unit.
import { and, count, eq, isNull, sql } from "drizzle-orm";
import type { RoleId } from "../../auth/roles.ts";
import { appendEvents } from "../../events/event-store.ts";
import { coproperties, eventStore, persons, poll, pollBallot, pollOption, pollVote, unitMemberships } from "../../db/schema.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  aggregateResults,
  canTransitionPoll,
  decideVote,
  effectiveStatus,
  OTHERS_OPTION_ID,
  POLL_DISCLAIMER_KEY,
  type PollInput,
  type PollKind,
  type PollPolicy,
  type PollResultsView,
  type PollStatus,
  unitVotable,
} from "./poll-rules.ts";

// Event types follow <context>.<aggregate>.<fact>.v<n> (ADR-020, enforced by EVENT_TYPE_PATTERN).
export const POLL_PUBLISHED_EVENT = "poll.poll.published.v1";
export const POLL_CLOSED_EVENT = "poll.poll.closed.v1";

export type PollRecord = {
  id: string;
  title: string;
  kind: string;
  status: PollStatus;
  opens_at: string;
  closes_at: string;
  disclaimer_key: string;
  anonymous: boolean;
  options: Array<{ id: string; label: string; position: number }>;
};

export type StoreResult<T> = { ok: true; value: T } | { ok: false; error: string };

type PollRow = typeof poll.$inferSelect;
type OptionRow = { id: string; label: string; position: number };

async function loadPoll(tx: DbTx, copropertyId: string, pollId: string, lock = false): Promise<PollRow | null> {
  const query = tx
    .select()
    .from(poll)
    .where(and(eq(poll.copropertyId, copropertyId), eq(poll.id, pollId)));
  const [row] = lock ? await query.for("update") : await query;
  return row ?? null;
}

async function loadOptions(tx: DbTx, copropertyId: string, pollId: string): Promise<OptionRow[]> {
  return tx
    .select({ id: pollOption.id, label: pollOption.label, position: pollOption.position })
    .from(pollOption)
    .where(and(eq(pollOption.copropertyId, copropertyId), eq(pollOption.pollId, pollId)))
    .orderBy(pollOption.position);
}

function policyOf(row: PollRow): PollPolicy {
  return {
    kind: row.kind as PollKind,
    oneVotePerUnit: row.oneVotePerUnit,
    allowChange: row.allowChange,
    anonymous: row.anonymous,
    maxChoices: row.maxChoices,
    allowResidents: row.allowResidents,
    liveResults: row.liveResults,
  };
}

function toRecord(row: PollRow, options: OptionRow[], now: Date): PollRecord {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    status: effectiveStatus({ status: row.status as PollStatus, closesAt: row.closesAt }, now),
    opens_at: row.opensAt.toISOString(),
    closes_at: row.closesAt.toISOString(),
    disclaimer_key: row.disclaimerKey,
    anonymous: row.anonymous,
    options,
  };
}

export function createPoll(ctx: TenantContext, input: PollInput, now: Date): Promise<PollRecord> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .insert(poll)
      .values({
        copropertyId: ctx.copropertyId,
        title: input.title,
        kind: input.kind,
        status: "draft",
        opensAt: input.opensAt,
        closesAt: input.closesAt,
        disclaimerKey: POLL_DISCLAIMER_KEY,
        oneVotePerUnit: input.policy.oneVotePerUnit,
        allowChange: input.policy.allowChange,
        anonymous: input.policy.anonymous,
        maxChoices: input.policy.maxChoices,
        allowResidents: input.policy.allowResidents,
        liveResults: input.policy.liveResults,
        createdBy: ctx.userId,
      })
      .returning();
    if (!row) throw new Error("insert returned no row");
    const options = await tx
      .insert(pollOption)
      .values(input.options.map((label, position) => ({ copropertyId: ctx.copropertyId, pollId: row.id, label, position })))
      .returning({ id: pollOption.id, label: pollOption.label, position: pollOption.position });
    return toRecord(row, options.sort((a, b) => a.position - b.position), now);
  });
}

export function listPolls(ctx: TenantContext, now: Date): Promise<PollRecord[]> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select()
      .from(poll)
      .where(eq(poll.copropertyId, ctx.copropertyId))
      .orderBy(poll.createdAt);
    const out: PollRecord[] = [];
    for (const row of rows) out.push(toRecord(row, await loadOptions(tx, ctx.copropertyId, row.id), now));
    return out;
  });
}

export function getPoll(ctx: TenantContext, pollId: string, now: Date): Promise<PollRecord | null> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadPoll(tx, ctx.copropertyId, pollId);
    if (!row) return null;
    return toRecord(row, await loadOptions(tx, ctx.copropertyId, pollId), now);
  });
}

async function currentStreamVersion(tx: DbTx, copropertyId: string, streamId: string): Promise<number> {
  const [row] = await tx
    .select({ max: sql<number>`coalesce(max(${eventStore.streamVersion}), 0)` })
    .from(eventStore)
    .where(and(eq(eventStore.copropertyId, copropertyId), eq(eventStore.streamId, streamId)));
  return Number(row?.max ?? 0);
}

async function countryOf(tx: DbTx, copropertyId: string): Promise<string> {
  const [row] = await tx.select({ countryCode: coproperties.countryCode }).from(coproperties).where(eq(coproperties.id, copropertyId));
  if (!row) throw new Error("coproperty not visible in tenant scope");
  return row.countryCode;
}

async function transition(
  ctx: TenantContext,
  pollId: string,
  to: PollStatus,
  now: Date,
): Promise<StoreResult<PollRecord>> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadPoll(tx, ctx.copropertyId, pollId, true);
    if (!row) return { ok: false, error: "poll_not_found" } as const;
    // Transitions use the stored status: closing after the deadline must still persist closed and emit its event.
    if (!canTransitionPoll(row.status as PollStatus, to)) return { ok: false, error: "invalid_transition" } as const;
    const patch = to === "published" ? { status: "published", publishedAt: now } : { status: "closed", closedAt: now };
    const [updated] = await tx
      .update(poll)
      .set(patch)
      .where(and(eq(poll.copropertyId, ctx.copropertyId), eq(poll.id, pollId)))
      .returning();
    if (!updated) return { ok: false, error: "poll_not_found" } as const;
    const options = await loadOptions(tx, ctx.copropertyId, pollId);

    // Event payloads carry identifiers and counts only, never vote data. Same transaction as the change.
    const streamId = `poll:${pollId}`;
    const payload =
      to === "published"
        ? { poll_id: pollId, option_count: options.length }
        : { poll_id: pollId, respondents: await countBallots(tx, ctx.copropertyId, pollId) };
    await appendEvents(tx, {
      copropertyId: ctx.copropertyId,
      countryCode: await countryOf(tx, ctx.copropertyId),
      streamId,
      expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
      events: [
        {
          type: to === "published" ? POLL_PUBLISHED_EVENT : POLL_CLOSED_EVENT,
          payload,
          actorUserId: ctx.userId,
        },
      ],
    });
    return { ok: true, value: toRecord(updated, options, now) } as const;
  });
}

export function publishPoll(ctx: TenantContext, pollId: string, now: Date) {
  return transition(ctx, pollId, "published", now);
}

export function closePoll(ctx: TenantContext, pollId: string, now: Date) {
  return transition(ctx, pollId, "closed", now);
}

async function countBallots(tx: DbTx, copropertyId: string, pollId: string): Promise<number> {
  const [row] = await tx
    .select({ n: count() })
    .from(pollBallot)
    .where(and(eq(pollBallot.copropertyId, copropertyId), eq(pollBallot.pollId, pollId)));
  return Number(row?.n ?? 0);
}

type VoterUnit = { unitId: string; personId: string };

/**
 * Resolves the unit a vote is cast for. Eligibility combines the context role with the membership role on each
 * unit, so a unit counts only when both agree.
 */
function resolveUnit(
  held: Array<{ unitId: string; personId: string; role: string }>,
  roles: readonly RoleId[],
  policy: PollPolicy,
  unitId: string | null,
): StoreResult<VoterUnit> {
  if (held.length === 0) return { ok: false, error: "no_unit_for_voter" };
  if (unitId !== null && !held.some((h) => h.unitId === unitId)) return { ok: false, error: "unit_not_held" };

  const eligible = new Map<string, VoterUnit>();
  for (const h of held) {
    if (unitVotable(h.role, roles, policy) && !eligible.has(h.unitId)) {
      eligible.set(h.unitId, { unitId: h.unitId, personId: h.personId });
    }
  }
  if (unitId !== null) {
    const chosen = eligible.get(unitId);
    return chosen ? { ok: true, value: chosen } : { ok: false, error: "forbidden_role" };
  }
  const candidates = [...eligible.values()];
  if (candidates.length === 0) return { ok: false, error: "forbidden_role" };
  if (candidates.length > 1) return { ok: false, error: "unit_required" };
  return { ok: true, value: candidates[0] as VoterUnit };
}

/**
 * Casts or changes a vote for one unit. The poll row is locked FOR UPDATE, so two requests for the same unit run
 * one after the other: the second sees the receipt and gets alreadyVoted. The receipt insert also uses
 * ON CONFLICT DO NOTHING, so a duplicate never surfaces as a 500.
 */
export function castVote(
  ctx: TenantContext,
  pollId: string,
  selectedOptionIds: string[],
  unitId: string | null,
  now: Date,
): Promise<StoreResult<{ unitId: string; changed: boolean }>> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadPoll(tx, ctx.copropertyId, pollId, true);
    if (!row) return { ok: false, error: "poll_not_found" } as const;
    const policy = policyOf(row);

    const held = await tx
      .select({ unitId: unitMemberships.unitId, personId: unitMemberships.personId, role: unitMemberships.role })
      .from(unitMemberships)
      .innerJoin(persons, eq(persons.id, unitMemberships.personId))
      .where(
        and(
          eq(unitMemberships.copropertyId, ctx.copropertyId),
          eq(persons.userId, ctx.userId),
          isNull(unitMemberships.validTo),
        ),
      );
    const resolved = resolveUnit(held, ctx.roles, policy, unitId);
    if (!resolved.ok) return resolved;
    const voter = resolved.value;

    const [existing] = await tx
      .select({ id: pollVote.id })
      .from(pollVote)
      .where(and(eq(pollVote.copropertyId, ctx.copropertyId), eq(pollVote.pollId, pollId), eq(pollVote.unitId, voter.unitId)));

    const options = await loadOptions(tx, ctx.copropertyId, pollId);
    const decision = decideVote({
      poll: {
        status: row.status as PollStatus,
        opensAt: row.opensAt,
        closesAt: row.closesAt,
        policy,
        optionIds: options.map((o) => o.id),
      },
      now,
      roles: ctx.roles,
      selectedOptionIds,
      hasExistingVote: Boolean(existing),
    });
    if (!decision.ok) return { ok: false, error: decision.error } as const;

    if (existing) {
      // Change path: decideVote allowed it, so the poll is non-anonymous with allowChange.
      await tx.update(pollVote).set({ submittedAt: now }).where(eq(pollVote.id, existing.id));
      await tx
        .update(pollBallot)
        .set({ optionIds: selectedOptionIds })
        .where(
          and(
            eq(pollBallot.copropertyId, ctx.copropertyId),
            eq(pollBallot.pollId, pollId),
            eq(pollBallot.receiptId, existing.id),
          ),
        );
      return { ok: true, value: { unitId: voter.unitId, changed: true } } as const;
    }

    const [receipt] = await tx
      .insert(pollVote)
      .values({
        copropertyId: ctx.copropertyId,
        pollId,
        unitId: voter.unitId,
        voterPersonId: row.anonymous ? null : voter.personId,
        submittedAt: now,
      })
      .onConflictDoNothing({ target: [pollVote.pollId, pollVote.unitId] })
      .returning({ id: pollVote.id });
    if (!receipt) return { ok: false, error: "already_voted" } as const;

    // Anonymous ballots get receipt_id NULL: they can never be linked back to the receipt or the unit.
    await tx.insert(pollBallot).values({
      copropertyId: ctx.copropertyId,
      pollId,
      receiptId: row.anonymous ? null : receipt.id,
      optionIds: selectedOptionIds,
    });
    return { ok: true, value: { unitId: voter.unitId, changed: false } } as const;
  });
}

/** Aggregated results from ballots. Counts ballots (respondents) and selections per option; suppression is in aggregateResults. */
async function computeResults(tx: DbTx, copropertyId: string, row: PollRow, now: Date): Promise<PollResultsView> {
  const options = await loadOptions(tx, copropertyId, row.id);
  const ballots = await tx
    .select({ optionIds: pollBallot.optionIds })
    .from(pollBallot)
    .where(and(eq(pollBallot.copropertyId, copropertyId), eq(pollBallot.pollId, row.id)));
  const tally = new Map<string, number>(options.map((o) => [o.id, 0]));
  for (const b of ballots) for (const id of b.optionIds) tally.set(id, (tally.get(id) ?? 0) + 1);
  const counts = options.map((o) => ({ optionId: o.id, votes: tally.get(o.id) ?? 0 }));
  return aggregateResults(
    { status: row.status as PollStatus, opensAt: row.opensAt, closesAt: row.closesAt, policy: policyOf(row) },
    counts,
    ballots.length,
    now,
  );
}

export function pollResults(ctx: TenantContext, pollId: string, now: Date): Promise<PollResultsView | null> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadPoll(tx, ctx.copropertyId, pollId);
    if (!row) return null;
    return computeResults(tx, ctx.copropertyId, row, now);
  });
}

export type ExportRow = { label: string; votes: number | null };

/** Aggregate rows for CSV export. Only after close, with the same suppression as results. No unit or person data. */
export function pollExportRows(ctx: TenantContext, pollId: string, now: Date): Promise<StoreResult<ExportRow[]>> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadPoll(tx, ctx.copropertyId, pollId);
    if (!row) return { ok: false, error: "poll_not_found" } as const;
    if (effectiveStatus({ status: row.status as PollStatus, closesAt: row.closesAt }, now) !== "closed") {
      return { ok: false, error: "poll_not_closed" } as const;
    }
    const view = await computeResults(tx, ctx.copropertyId, row, now);
    if (!view.visible) return { ok: false, error: "poll_not_closed" } as const;
    const labels = new Map((await loadOptions(tx, ctx.copropertyId, pollId)).map((o) => [o.id, o.label]));
    const rows = view.options.map((o) => ({
      label: o.optionId === OTHERS_OPTION_ID ? "Otras (agregado)" : (labels.get(o.optionId) ?? ""),
      votes: o.votes,
    }));
    return { ok: true, value: rows } as const;
  });
}
