// Postgres adapter for the M25 case repository port (migration 0088). Bound to one tenant context: every call runs in
// withTenantContext, so FORCE RLS applies on top of the explicit coproperty filter. The port's coPropertyId must equal
// the bound coproperty, otherwise the call throws (fail closed). Inside a request transaction (runInRequestTx) the
// calls join it, so one service transition (replace + append) commits or rolls back as a whole.
import { and, eq, sql } from "drizzle-orm";
import {
  convivenciaCase,
  convivenciaDescargo,
  convivenciaEvent,
  convivenciaHearing,
  convivenciaSanction,
} from "../../db/schema.ts";
import { type DbTx, withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import type { CountryPack } from "./convivencia-jurisdiction.ts";
import type {
  AppealRecord,
  CaseAction,
  CaseOrigin,
  CaseOutcome,
  CaseState,
  CaseStatus,
  CommitteeRecord,
  ConvivenciaRole,
  DecisionRecord,
  NoticeRecord,
  Recommendation,
} from "./convivencia-policy.ts";
import type { CaseEvent } from "./convivencia-service-types.ts";
import type { ConvivenciaCaseRepository } from "./convivencia-repository.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type CaseRow = typeof convivenciaCase.$inferSelect;

export function createPostgresCaseRepository(
  ctx: TenantContext,
  pack: CountryPack,
): ConvivenciaCaseRepository {
  const scope = {
    userId: ctx.userId,
    copropertyId: ctx.copropertyId,
    managementCompanyId: ctx.managementCompanyId,
  };

  const run = <T>(
    coPropertyId: string,
    fn: (tx: DbTx) => Promise<T>,
  ): Promise<T> => {
    if (coPropertyId !== ctx.copropertyId)
      throw new Error("convivencia: coproperty does not match the tenant context");
    return withTenantContext(scope, fn);
  };

  return {
    async insert(coPropertyId, state) {
      if (state.coPropertyId !== coPropertyId)
        throw new Error("convivencia: state coproperty mismatch");
      await run(coPropertyId, async (tx) => {
        await tx.insert(convivenciaCase).values(caseRow(state));
        await tx.insert(convivenciaHearing).values({
          caseId: state.id,
          copropertyId: coPropertyId,
        });
      });
    },

    async get(coPropertyId, caseId) {
      if (!UUID_RE.test(caseId)) return null;
      return run(coPropertyId, async (tx) => {
        const [row] = await tx
          .select()
          .from(convivenciaCase)
          .where(
            and(
              eq(convivenciaCase.copropertyId, coPropertyId),
              eq(convivenciaCase.id, caseId),
            ),
          );
        return row ? loadState(tx, row) : null;
      });
    },

    async replace(coPropertyId, state, expectedVersion) {
      return run(coPropertyId, async (tx) => {
        const at = and(
          eq(convivenciaCase.copropertyId, coPropertyId),
          eq(convivenciaCase.id, state.id),
        );
        // Optimistic: the row lock taken here also serialises the event append that follows in the same transaction.
        const updated = await tx
          .update(convivenciaCase)
          .set({ status: state.status, outcome: state.outcome, version: state.version })
          .where(and(at, eq(convivenciaCase.version, expectedVersion)))
          .returning({ id: convivenciaCase.id });
        if (updated.length === 0) return false;

        await tx
          .update(convivenciaHearing)
          .set(hearingColumns(state))
          .where(
            and(
              eq(convivenciaHearing.copropertyId, coPropertyId),
              eq(convivenciaHearing.caseId, state.id),
            ),
          );

        // Descargos are append-only: insert only the submissions this state adds.
        const [agg] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(convivenciaDescargo)
          .where(
            and(
              eq(convivenciaDescargo.copropertyId, coPropertyId),
              eq(convivenciaDescargo.caseId, state.id),
            ),
          );
        const stored = Number(agg?.n ?? 0);
        const fresh = state.descargos.slice(stored);
        if (fresh.length > 0) {
          await tx.insert(convivenciaDescargo).values(
            fresh.map((d, i) => ({
              caseId: state.id,
              copropertyId: coPropertyId,
              seq: stored + i + 1,
              submittedAt: d.submittedAt,
              text: d.text,
              // Cast as the repo does elsewhere: the driver would otherwise store the JSON text as a jsonb string.
              attachmentRefs: sql`${JSON.stringify([...d.attachmentRefs])}::text::jsonb`,
            })),
          );
        }

        // The decision is written once. The due-process trigger in Postgres re-checks the gate on this insert.
        if (state.decision) {
          const existing = await tx
            .select({ caseId: convivenciaSanction.caseId })
            .from(convivenciaSanction)
            .where(
              and(
                eq(convivenciaSanction.copropertyId, coPropertyId),
                eq(convivenciaSanction.caseId, state.id),
              ),
            );
          if (existing.length === 0) {
            await tx
              .insert(convivenciaSanction)
              .values(sanctionRow(coPropertyId, state.id, state.decision, pack));
          }
        }
        return true;
      });
    },

    async appendEvent(coPropertyId, event) {
      return run(coPropertyId, async (tx) => {
        const [agg] = await tx
          .select({ n: sql<number>`coalesce(max(${convivenciaEvent.seq}), 0)::int` })
          .from(convivenciaEvent)
          .where(
            and(
              eq(convivenciaEvent.copropertyId, coPropertyId),
              eq(convivenciaEvent.caseId, event.caseId),
            ),
          );
        const [row] = await tx
          .insert(convivenciaEvent)
          .values({
            caseId: event.caseId,
            copropertyId: coPropertyId,
            seq: Number(agg?.n ?? 0) + 1,
            action: event.action,
            fromStatus: event.fromStatus,
            toStatus: event.toStatus,
            actorRole: event.actorRole,
            occurredAt: event.occurredAt,
          })
          .returning();
        return toEvent(row!);
      });
    },

    async listEvents(coPropertyId, caseId) {
      if (!UUID_RE.test(caseId)) return [];
      return run(coPropertyId, async (tx) => {
        const rows = await tx
          .select()
          .from(convivenciaEvent)
          .where(
            and(
              eq(convivenciaEvent.copropertyId, coPropertyId),
              eq(convivenciaEvent.caseId, caseId),
            ),
          )
          .orderBy(convivenciaEvent.seq);
        return rows.map(toEvent);
      });
    },
  };
}

function caseRow(state: CaseState) {
  return {
    id: state.id,
    copropertyId: state.coPropertyId,
    countryCode: state.countryCode,
    affectedUnitId: state.affectedUnitId,
    origin: state.origin,
    originRef: state.originRef,
    typeCode: state.typeCode,
    descargosBusinessDays: state.terms.descargosBusinessDays,
    appealBusinessDays: state.terms.appealBusinessDays,
    openedAt: state.openedAt,
    status: state.status,
    outcome: state.outcome,
    version: state.version,
  };
}

function hearingColumns(state: CaseState) {
  return {
    noticeDeliveredAt: state.notice?.deliveredAt ?? null,
    noticeFacts: state.notice?.facts ?? null,
    noticeNorm: state.notice?.norm ?? null,
    descargosDeadline: state.notice?.descargosDeadline ?? null,
    committeeActId: state.committee?.actId ?? null,
    committeeRecordedAt: state.committee?.recordedAt ?? null,
    committeeRecommendation: state.committee?.recommendation ?? null,
    appealFiledAt: state.appeal?.filedAt ?? null,
    appealGrounds: state.appeal?.grounds ?? null,
    appealResolution: state.appeal?.resolution ?? null,
  };
}

function sanctionRow(
  coPropertyId: string,
  caseId: string,
  d: DecisionRecord,
  pack: CountryPack,
) {
  return {
    caseId,
    copropertyId: coPropertyId,
    kind: d.kind,
    motivation: d.motivation,
    decidedAt: d.decidedAt,
    noticeDeliveredAt: d.noticeDeliveredAt,
    appealDeadline: d.appealDeadline,
    asambleaActaId: d.asambleaActaId,
    amountMinor: d.amountMinor,
    monthlyDuesMinor: d.monthlyDuesMinor,
    // Snapshot of the cap in force. Null fails closed: the CHECK on convivencia_sanction refuses any fine without it.
    fineCapMonthlyDues: pack.maxFineMonthlyDues,
  };
}

async function loadState(tx: DbTx, c: CaseRow): Promise<CaseState> {
  const [h] = await tx
    .select()
    .from(convivenciaHearing)
    .where(
      and(
        eq(convivenciaHearing.copropertyId, c.copropertyId),
        eq(convivenciaHearing.caseId, c.id),
      ),
    );
  const descargos = await tx
    .select()
    .from(convivenciaDescargo)
    .where(
      and(
        eq(convivenciaDescargo.copropertyId, c.copropertyId),
        eq(convivenciaDescargo.caseId, c.id),
      ),
    )
    .orderBy(convivenciaDescargo.seq);
  const [s] = await tx
    .select()
    .from(convivenciaSanction)
    .where(
      and(
        eq(convivenciaSanction.copropertyId, c.copropertyId),
        eq(convivenciaSanction.caseId, c.id),
      ),
    );

  const notice: NoticeRecord | null =
    h?.noticeDeliveredAt && h.noticeFacts && h.noticeNorm && h.descargosDeadline
      ? {
          deliveredAt: h.noticeDeliveredAt,
          facts: h.noticeFacts,
          norm: h.noticeNorm,
          descargosDeadline: h.descargosDeadline,
        }
      : null;
  const committee: CommitteeRecord | null =
    h?.committeeActId && h.committeeRecordedAt && h.committeeRecommendation
      ? {
          actId: h.committeeActId,
          recordedAt: h.committeeRecordedAt,
          recommendation: h.committeeRecommendation as Recommendation,
        }
      : null;
  const appeal: AppealRecord | null =
    h?.appealFiledAt && h.appealGrounds
      ? {
          filedAt: h.appealFiledAt,
          grounds: h.appealGrounds,
          resolution: (h.appealResolution as AppealRecord["resolution"]) ?? null,
        }
      : null;
  const decision: DecisionRecord | null = s
    ? {
        decidedAt: s.decidedAt,
        kind: s.kind as Recommendation,
        motivation: s.motivation,
        noticeDeliveredAt: s.noticeDeliveredAt,
        appealDeadline: s.appealDeadline,
        asambleaActaId: s.asambleaActaId,
        amountMinor: s.amountMinor,
        monthlyDuesMinor: s.monthlyDuesMinor,
      }
    : null;

  return {
    id: c.id,
    coPropertyId: c.copropertyId,
    countryCode: c.countryCode,
    affectedUnitId: c.affectedUnitId,
    origin: c.origin as CaseOrigin,
    originRef: c.originRef,
    typeCode: c.typeCode,
    terms: {
      descargosBusinessDays: c.descargosBusinessDays,
      appealBusinessDays: c.appealBusinessDays,
    },
    openedAt: c.openedAt,
    status: c.status as CaseStatus,
    notice,
    descargos: descargos.map((d) => ({
      submittedAt: d.submittedAt,
      text: d.text,
      attachmentRefs: [...d.attachmentRefs],
    })),
    committee,
    decision,
    appeal,
    outcome: c.outcome as CaseOutcome | null,
    version: c.version,
  };
}

function toEvent(row: typeof convivenciaEvent.$inferSelect): CaseEvent {
  return Object.freeze({
    caseId: row.caseId,
    seq: row.seq,
    action: row.action as CaseAction,
    fromStatus: row.fromStatus as CaseStatus | null,
    toStatus: row.toStatus as CaseStatus,
    actorRole: row.actorRole as ConvivenciaRole,
    occurredAt: row.occurredAt,
  });
}
