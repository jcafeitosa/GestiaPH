// M26 seguros y riesgos service (docs/specs/modulos/M26-seguros.md §4-§7). Every function runs in withTenantContext, so it
// joins the request transaction and RLS limits each row to the active coproperty. Domain events go to the event store in
// the same transaction (ADR-024; the outbox of ADR-020). The daily job runs the same way, one coproperty at a time.
import { createHash } from "node:crypto";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import {
  approval,
  assets,
  coproperties,
  documentAssets,
  insuranceApprovalUses,
  insuranceClaimDocuments,
  insuranceClaimPayments,
  insuranceClaims,
  insurancePolicies,
  insurancePolicyAlerts,
  insurancePolicyAssets,
  insuranceRiskItems,
  jurisdictionRules,
  securityIncident,
} from "../../db/schema.ts";
import { appendEvents } from "../../events/event-store.ts";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import { tenantErrors } from "../../tenant/errors.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  addDays,
  canMoveClaim,
  canonicalJson,
  daysBetween,
  decodeCursor,
  dueAlertThreshold,
  encodeCursor,
  CURSOR_DATE_ID,
  isManualClaimTarget,
  issueField,
  localDate,
  parseClaimInput,
  parseMinorUnitExponent,
  parsePolicyInput,
  parseRenewalInput,
  policyCoversDate,
  policyState,
  RENEWAL_WINDOW_DAYS,
  riskScore,
  statusAfterPayment,

  type InsuranceClaimStatus,
  type InsurancePolicyStatus,
  type PolicyInput,
  type RiskInput,
} from "./rules.ts";

// ---- errors ---------------------------------------------------------------------------------------------------------------------

/** One error class for M26: the key is an entry of the tenant error catalog, so handlers map it with errorResponse. */
export class InsuranceError extends Error {
  constructor(
    readonly key: keyof typeof tenantErrors,
    readonly extra?: Record<string, unknown>,
  ) {
    super(key);
    this.name = "InsuranceError";
  }
}

/** Actor of the daily job. It is not a person and holds no role; RLS still scopes every statement to one coproperty. */
export const INSURANCE_JOB_ACTOR = "system:insurance-daily-job";

// ---- country package (RN-8, §8): read from jurisdiction_rule, never from code -------------------------------------------------

/** `minorUnitExponent`: decimal places of the currency. Every *_minor amount is stored in those minor units (COP 2: x 100). */
export type InsurancePack = { timeZone: string; currency: string; minorUnitExponent: number; policyKinds: string[] };

/** No package row for the country is 422 jurisdiction_rule_missing. There is no default country. */
export async function loadInsurancePack(tx: DbTx, countryCode: string): Promise<InsurancePack> {
  const [row] = await tx
    .select({ ruleValue: jurisdictionRules.ruleValue })
    .from(jurisdictionRules)
    .where(
      and(
        eq(jurisdictionRules.countryCode, countryCode),
        eq(jurisdictionRules.ruleKey, "insurance.package"),
        sql`${jurisdictionRules.validFrom} <= current_date`,
      ),
    )
    .orderBy(sql`${jurisdictionRules.validFrom} desc`)
    .limit(1);
  const v = row?.ruleValue as Partial<{ timeZone: unknown; currency: unknown; minorUnitExponent: unknown; policyKinds: unknown }> | undefined;
  const exponent = parseMinorUnitExponent(v?.minorUnitExponent);
  if (!v || typeof v.timeZone !== "string" || typeof v.currency !== "string" || exponent === null || !Array.isArray(v.policyKinds)) {
    throw new InsuranceError("jurisdictionRuleMissing", { country: countryCode });
  }
  return {
    timeZone: v.timeZone,
    currency: v.currency,
    minorUnitExponent: exponent,
    policyKinds: v.policyKinds.filter((k): k is string => typeof k === "string"),
  };
}

async function copropertyCountry(tx: DbTx, copropertyId: string): Promise<string> {
  const [row] = await tx
    .select({ countryCode: coproperties.countryCode })
    .from(coproperties)
    .where(eq(coproperties.id, copropertyId))
    .limit(1);
  if (!row) throw new InsuranceError("copropertyNotFound");
  return row.countryCode;
}

// ---- events (§7) ------------------------------------------------------------------------------------------------------------------------

export type InsuranceEventType =
  | "insurance.policy.created.v1"
  | "insurance.policy.renewed.v1"
  | "insurance.policy.cancelled.v1"
  | "insurance.policy.renewal_due.v1"
  | "insurance.policy.expired.v1"
  | "insurance.claim.opened.v1"
  | "insurance.claim.status_changed.v1"
  | "insurance.risk.review_due.v1";

/** One stream per aggregate. Payloads carry ids, codes and dates only: no names, no documents (ADR-024 PII guard). */
async function emit(
  tx: DbTx,
  copropertyId: string,
  countryCode: string,
  actorUserId: string | null,
  stream: { kind: "insurance_policy" | "insurance_claim" | "risk_item"; id: string },
  type: InsuranceEventType,
  payload: Record<string, unknown>,
): Promise<void> {
  const streamId = `${stream.kind}:${stream.id}`;
  const [{ v } = { v: 0 }] = await tx.execute<{ v: number }>(
    sql`select coalesce(max(stream_version), 0)::int as v from event_store where coproperty_id = ${copropertyId}::uuid and stream_id = ${streamId}`,
  );
  await appendEvents(tx, {
    copropertyId,
    countryCode,
    streamId,
    expectedVersion: v,
    events: [
      {
        type,
        actorUserId,
        payload: { coproperty_id: copropertyId, country_code: countryCode, ...payload },
      },
    ],
  });
}

// ---- views ------------------------------------------------------------------------------------------------------------------------------

type PolicyRow = typeof insurancePolicies.$inferSelect;
type ClaimRow = typeof insuranceClaims.$inferSelect;
type RiskRow = typeof insuranceRiskItems.$inferSelect;

export type PolicyView = {
  id: string;
  insurerName: string;
  policyNumber: string;
  policyKind: string;
  coverageSummary: string | null;
  startDate: string;
  endDate: string;
  premiumMinor: number;
  deductibleMinor: number;
  currencyCode: string;
  /** Stored lifecycle: vigente, renovada or cancelada. */
  status: InsurancePolicyStatus;
  /** RN-9 state computed on read: vigente, por_vencer, vencida, renovada or cancelada. */
  state: ReturnType<typeof policyState>;
  daysToEnd: number;
  renewedFromPolicyId: string | null;
  cancelledOn: string | null;
  createdAt: string;
};

export type PolicyDetailView = PolicyView & {
  assetIds: string[];
  alerts: { thresholdDays: number; sentAt: string }[];
};

function policyView(row: PolicyRow, today: string): PolicyView {
  return {
    id: row.id,
    insurerName: row.insurerName,
    policyNumber: row.policyNumber,
    policyKind: row.policyKind,
    coverageSummary: row.coverageSummary,
    startDate: row.startDate,
    endDate: row.endDate,
    premiumMinor: row.premiumMinor,
    deductibleMinor: row.deductibleMinor,
    currencyCode: row.currencyCode,
    status: row.status as InsurancePolicyStatus,
    state: policyState({ status: row.status as InsurancePolicyStatus, endDate: row.endDate }, today),
    daysToEnd: daysBetween(today, row.endDate),
    renewedFromPolicyId: row.renewedFromPolicyId,
    cancelledOn: row.cancelledOn,
    createdAt: row.createdAt.toISOString(),
  };
}

export type ClaimView = {
  id: string;
  policyId: string;
  incidentId: string | null;
  assetId: string | null;
  insurerClaimNumber: string | null;
  occurredOn: string;
  description: string;
  insurerStatus: InsuranceClaimStatus;
  amountClaimedMinor: number;
  amountPaidMinor: number | null;
  payeeKind: string | null;
  payeeRef: string | null;
  createdAt: string;
  updatedAt: string;
};

function claimView(row: ClaimRow): ClaimView {
  return {
    id: row.id,
    policyId: row.policyId,
    incidentId: row.incidentId,
    assetId: row.assetId,
    insurerClaimNumber: row.insurerClaimNumber,
    occurredOn: row.occurredOn,
    description: row.description,
    insurerStatus: row.insurerStatus as InsuranceClaimStatus,
    amountClaimedMinor: row.amountClaimedMinor,
    amountPaidMinor: row.amountPaidMinor,
    payeeKind: row.payeeKind,
    payeeRef: row.payeeRef,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type RiskItemView = {
  id: string;
  area: string;
  riskDescription: string;
  probability: number;
  impact: number;
  score: number;
  mitigationPlan: string;
  reviewDueOn: string;
  ownerUserId: string;
  updatedAt: string;
};

function riskView(row: RiskRow): RiskItemView {
  return {
    id: row.id,
    area: row.area,
    riskDescription: row.riskDescription,
    probability: row.probability,
    impact: row.impact,
    score: row.score,
    mitigationPlan: row.mitigationPlan,
    reviewDueOn: row.reviewDueOn,
    ownerUserId: row.ownerUserId,
    updatedAt: row.updatedAt.toISOString(),
  };
}

// ---- helpers --------------------------------------------------------------------------------------------------------------------------------

export type WriteResult<T> = { value: T; replayed: boolean };

function fingerprint(...parts: string[]): string {
  return createHash("sha256").update(parts.join("\n")).digest("hex");
}

async function loadPolicy(tx: DbTx, ctx: TenantContext, id: string, opts: { forUpdate?: boolean } = {}): Promise<PolicyRow> {
  const q = tx
    .select()
    .from(insurancePolicies)
    .where(and(eq(insurancePolicies.id, id), eq(insurancePolicies.copropertyId, ctx.copropertyId)))
    .limit(1);
  const [row] = opts.forUpdate ? await q.for("update") : await q;
  if (!row) throw new InsuranceError("insurancePolicyNotFound");
  return row;
}

async function loadClaim(tx: DbTx, ctx: TenantContext, id: string, opts: { forUpdate?: boolean } = {}): Promise<ClaimRow> {
  const q = tx
    .select()
    .from(insuranceClaims)
    .where(and(eq(insuranceClaims.id, id), eq(insuranceClaims.copropertyId, ctx.copropertyId)))
    .limit(1);
  const [row] = opts.forUpdate ? await q.for("update") : await q;
  if (!row) throw new InsuranceError("insuranceClaimNotFound");
  return row;
}

async function loadRisk(tx: DbTx, ctx: TenantContext, id: string): Promise<RiskRow> {
  const [row] = await tx
    .select()
    .from(insuranceRiskItems)
    .where(and(eq(insuranceRiskItems.id, id), eq(insuranceRiskItems.copropertyId, ctx.copropertyId)))
    .limit(1);
  if (!row) throw new InsuranceError("insuranceRiskItemNotFound");
  return row;
}

/**
 * RN decision D-3 [DECIDIDO-CEO 2026-12-10, revogável]: renewal and cancellation need an M36 approval by acta. The approval must
 * exist in this coproperty, be `approved`, and back one action once (insurance_approval_use unique key).
 */
async function consumeCouncilApproval(
  tx: DbTx,
  ctx: TenantContext,
  countryCode: string,
  approvalId: string,
  purpose: "renewal" | "cancellation",
  policyId: string,
): Promise<void> {
  const [a] = await tx
    .select({ status: approval.status, moduleRef: approval.moduleRef })
    .from(approval)
    .where(and(eq(approval.copropertyId, ctx.copropertyId), eq(approval.id, approvalId)))
    .limit(1);
  if (!a || a.moduleRef !== "M36" || a.status !== "approved") throw new InsuranceError("insuranceCouncilApprovalInvalid");
  const used = await tx
    .insert(insuranceApprovalUses)
    .values({ copropertyId: ctx.copropertyId, countryCode, approvalId, purpose, policyId })
    .onConflictDoNothing()
    .returning({ id: insuranceApprovalUses.id });
  if (used.length === 0) throw new InsuranceError("insuranceCouncilApprovalInvalid");
}

/** H2: every write that moves an amount is replayable, so its Idempotency-Key is mandatory. The handler maps a missing key to 400. */
function requireKey(key: string | null | undefined): string {
  if (!key) throw new InsuranceError("insuranceIdempotencyKeyRequired");
  return key;
}

/** M1: the row that holds the key must carry the same request hash; otherwise the key was reused for another body (409). */
function settleReplay<T extends { requestHash: string }>(prior: T | undefined, hash: string): T {
  if (!prior || prior.requestHash !== hash) throw new InsuranceError("idempotencyConflict");
  return prior;
}

async function policyByKey(tx: DbTx, ctx: TenantContext, key: string): Promise<PolicyRow | undefined> {
  const [row] = await tx
    .select()
    .from(insurancePolicies)
    .where(and(eq(insurancePolicies.copropertyId, ctx.copropertyId), eq(insurancePolicies.idempotencyKey, key)))
    .limit(1);
  return row;
}

async function claimByKey(tx: DbTx, ctx: TenantContext, key: string): Promise<ClaimRow | undefined> {
  const [row] = await tx
    .select()
    .from(insuranceClaims)
    .where(and(eq(insuranceClaims.copropertyId, ctx.copropertyId), eq(insuranceClaims.idempotencyKey, key)))
    .limit(1);
  return row;
}

async function paymentByKey(tx: DbTx, ctx: TenantContext, key: string) {
  const [row] = await tx
    .select()
    .from(insuranceClaimPayments)
    .where(and(eq(insuranceClaimPayments.copropertyId, ctx.copropertyId), eq(insuranceClaimPayments.idempotencyKey, key)))
    .limit(1);
  return row;
}

// ---- asset references (M23, H1) ---------------------------------------------------------------------------------------------------------

/**
 * An asset id must belong to the tenant (H1). M23 landed in migration 0111, so the default lookup reads the `assets`
 * table inside the tenant transaction (RLS scopes it to the active coproperty). The lookup stays injectable for tests.
 */
export type AssetLookup = (tx: DbTx, ctx: TenantContext, assetId: string) => Promise<boolean>;

/** Refuses every asset id. This is the default lookup (fail closed) and the lookup tests use to check that default. */
export const failClosedAssetLookup: AssetLookup = async () => false;

const tableAssetLookup: AssetLookup = async (tx, ctx, assetId) => {
  const [row] = await tx
    .select({ id: assets.id })
    .from(assets)
    .where(and(eq(assets.id, assetId), eq(assets.copropertyId, ctx.copropertyId)))
    .limit(1);
  return row !== undefined;
};

let assetLookup: AssetLookup = tableAssetLookup;

/** Registers the asset lookup (M23 wiring, tests). Returns the previous one so callers can restore it. */
export function setAssetLookup(lookup: AssetLookup): AssetLookup {
  const previous = assetLookup;
  assetLookup = lookup;
  return previous;
}

async function assertAssetInTenant(tx: DbTx, ctx: TenantContext, assetId: string): Promise<void> {
  if (!(await assetLookup(tx, ctx, assetId))) throw new InsuranceError("insuranceAssetRefNotFound");
}

function policyValues(input: PolicyInput, pack: InsurancePack, countryCode: string, ctx: TenantContext) {
  return {
    copropertyId: ctx.copropertyId,
    countryCode,
    insurerName: input.insurerName,
    policyNumber: input.policyNumber,
    policyKind: input.policyKind,
    coverageSummary: input.coverageSummary,
    startDate: input.startDate,
    endDate: input.endDate,
    premiumMinor: input.premiumMinor,
    deductibleMinor: input.deductibleMinor,
    currencyCode: pack.currency,
    createdBy: ctx.userId,
  };
}

// ---- queries ----------------------------------------------------------------------------------------------------------------------------------

export async function listPolicies(
  ctx: TenantContext,
  opts: { cursor: string | null; limit: number },
): Promise<{ items: PolicyView[]; nextCursor: string | null }> {
  let key: string[] | null = null;
  if (opts.cursor !== null) {
    key = decodeCursor(opts.cursor, CURSOR_DATE_ID);
    if (!key) throw new InsuranceError("validationFailed", { field: "cursor" });
  }
  return withTenantContext(ctx, async (tx) => {
    const countryCode = await copropertyCountry(tx, ctx.copropertyId);
    const pack = await loadInsurancePack(tx, countryCode);
    const today = localDate(new Date(), pack.timeZone);
    const rows = await tx
      .select()
      .from(insurancePolicies)
      .where(
        and(
          eq(insurancePolicies.copropertyId, ctx.copropertyId),
          key ? sql`(${insurancePolicies.endDate}, ${insurancePolicies.id}) > (${key[0]}::date, ${key[1]}::uuid)` : undefined,
        ),
      )
      .orderBy(asc(insurancePolicies.endDate), asc(insurancePolicies.id))
      .limit(opts.limit + 1);
    const page = rows.slice(0, opts.limit);
    const last = page[page.length - 1];
    return {
      items: page.map((r) => policyView(r, today)),
      nextCursor: rows.length > opts.limit && last ? encodeCursor([last.endDate, last.id]) : null,
    };
  });
}

export async function getPolicy(ctx: TenantContext, id: string): Promise<PolicyDetailView> {
  return withTenantContext(ctx, async (tx) => {
    const countryCode = await copropertyCountry(tx, ctx.copropertyId);
    const pack = await loadInsurancePack(tx, countryCode);
    const today = localDate(new Date(), pack.timeZone);
    const row = await loadPolicy(tx, ctx, id);
    const assets = await tx
      .select({ assetId: insurancePolicyAssets.assetId })
      .from(insurancePolicyAssets)
      .where(and(eq(insurancePolicyAssets.policyId, id), eq(insurancePolicyAssets.copropertyId, ctx.copropertyId)))
      .orderBy(asc(insurancePolicyAssets.assetId));
    const alerts = await tx
      .select({ thresholdDays: insurancePolicyAlerts.thresholdDays, sentAt: insurancePolicyAlerts.sentAt })
      .from(insurancePolicyAlerts)
      .where(and(eq(insurancePolicyAlerts.policyId, id), eq(insurancePolicyAlerts.copropertyId, ctx.copropertyId)))
      .orderBy(asc(insurancePolicyAlerts.thresholdDays));
    return {
      ...policyView(row, today),
      assetIds: assets.map((a) => a.assetId),
      alerts: alerts.map((a) => ({ thresholdDays: a.thresholdDays, sentAt: a.sentAt.toISOString() })),
    };
  });
}

export async function listClaims(
  ctx: TenantContext,
  opts: { policyId: string | null; cursor: string | null; limit: number },
): Promise<{ items: ClaimView[]; nextCursor: string | null }> {
  let key: string[] | null = null;
  if (opts.cursor !== null) {
    key = decodeCursor(opts.cursor, CURSOR_DATE_ID);
    if (!key) throw new InsuranceError("validationFailed", { field: "cursor" });
  }
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select()
      .from(insuranceClaims)
      .where(
        and(
          eq(insuranceClaims.copropertyId, ctx.copropertyId),
          opts.policyId ? eq(insuranceClaims.policyId, opts.policyId) : undefined,
          key ? sql`(${insuranceClaims.occurredOn}, ${insuranceClaims.id}) > (${key[0]}::date, ${key[1]}::uuid)` : undefined,
        ),
      )
      .orderBy(asc(insuranceClaims.occurredOn), asc(insuranceClaims.id))
      .limit(opts.limit + 1);
    const page = rows.slice(0, opts.limit);
    const last = page[page.length - 1];
    return {
      items: page.map(claimView),
      nextCursor: rows.length > opts.limit && last ? encodeCursor([last.occurredOn, last.id]) : null,
    };
  });
}

export async function getClaim(ctx: TenantContext, id: string) {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadClaim(tx, ctx, id);
    const documents = await tx
      .select({ id: insuranceClaimDocuments.id, documentAssetId: insuranceClaimDocuments.documentAssetId, kind: insuranceClaimDocuments.kind })
      .from(insuranceClaimDocuments)
      .where(and(eq(insuranceClaimDocuments.claimId, id), eq(insuranceClaimDocuments.copropertyId, ctx.copropertyId)))
      .orderBy(asc(insuranceClaimDocuments.createdAt));
    const payments = await tx
      .select({
        id: insuranceClaimPayments.id,
        amountMinor: insuranceClaimPayments.amountMinor,
        cumulativeMinor: insuranceClaimPayments.cumulativeMinor,
        createdAt: insuranceClaimPayments.createdAt,
      })
      .from(insuranceClaimPayments)
      .where(and(eq(insuranceClaimPayments.claimId, id), eq(insuranceClaimPayments.copropertyId, ctx.copropertyId)))
      .orderBy(asc(insuranceClaimPayments.createdAt), asc(insuranceClaimPayments.id));
    return {
      ...claimView(row),
      documents,
      payments: payments.map((p) => ({ id: p.id, amountMinor: p.amountMinor, cumulativeMinor: p.cumulativeMinor, createdAt: p.createdAt.toISOString() })),
    };
  });
}

export async function listRiskItems(
  ctx: TenantContext,
  opts: { cursor: string | null; limit: number },
): Promise<{ items: RiskItemView[]; nextCursor: string | null }> {
  let key: string[] | null = null;
  if (opts.cursor !== null) {
    key = decodeCursor(opts.cursor, CURSOR_DATE_ID);
    if (!key) throw new InsuranceError("validationFailed", { field: "cursor" });
  }
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select()
      .from(insuranceRiskItems)
      .where(
        and(
          eq(insuranceRiskItems.copropertyId, ctx.copropertyId),
          key ? sql`(${insuranceRiskItems.reviewDueOn}, ${insuranceRiskItems.id}) > (${key[0]}::date, ${key[1]}::uuid)` : undefined,
        ),
      )
      .orderBy(asc(insuranceRiskItems.reviewDueOn), asc(insuranceRiskItems.id))
      .limit(opts.limit + 1);
    const page = rows.slice(0, opts.limit);
    const last = page[page.length - 1];
    return {
      items: page.map(riskView),
      nextCursor: rows.length > opts.limit && last ? encodeCursor([last.reviewDueOn, last.id]) : null,
    };
  });
}

// ---- policies (§6, RN-1, RN-3, RN-5, RN-9) ---------------------------------------------------------------------------------------------

/**
 * POST /v1/insurance/policies. Idempotency-Key is mandatory (H2). A replay of the same key and body returns the policy created
 * first; a race with the same key waits on the unique key and replays too (M1), never a 500 or a second row.
 */
export async function createPolicy(
  ctx: TenantContext,
  body: Record<string, unknown>,
  idempotencyKeyValue: string | null,
): Promise<WriteResult<PolicyView>> {
  const idempotencyKey = requireKey(idempotencyKeyValue);
  return withTenantContext(ctx, async (tx) => {
    const countryCode = await copropertyCountry(tx, ctx.copropertyId);
    const pack = await loadInsurancePack(tx, countryCode);
    const today = localDate(new Date(), pack.timeZone);
    const hash = fingerprint("policy", canonicalJson(body));
    const prior = await policyByKey(tx, ctx, idempotencyKey);
    if (prior) return { value: policyView(settleReplay(prior, hash), today), replayed: true };
    const parsed = parsePolicyInput(body, pack.policyKinds);
    if (!parsed.ok) throw new InsuranceError("validationFailed", issueField(parsed.issue));
    const input = parsed.value;
    const [row] = await tx
      .insert(insurancePolicies)
      .values({ ...policyValues(input, pack, countryCode, ctx), status: "vigente", idempotencyKey, requestHash: hash })
      .onConflictDoNothing()
      .returning();
    if (!row) {
      const raced = await policyByKey(tx, ctx, idempotencyKey);
      return { value: policyView(settleReplay(raced, hash), today), replayed: true };
    }
    await emit(tx, ctx.copropertyId, countryCode, ctx.userId, { kind: "insurance_policy", id: row.id }, "insurance.policy.created.v1", {
      policy_id: row.id,
    });
    return { value: policyView(row, today), replayed: false };
  });
}

/**
 * POST /v1/insurance/policies/:id/renewals (RN-3). Creates a new policy with renewed_from_policy_id and marks the previous one
 * `renovada`; the previous row is never overwritten. Assets linked to the previous policy are linked to the new one.
 * Idempotency-Key is mandatory (H2). The key is checked before and again under the lock of the previous policy, so a
 * concurrent request with the same key gets the renewal already created (replay), not 409 (M1).
 */
export async function renewPolicy(
  ctx: TenantContext,
  previousId: string,
  body: Record<string, unknown>,
  idempotencyKeyValue: string | null,
): Promise<WriteResult<PolicyView>> {
  const idempotencyKey = requireKey(idempotencyKeyValue);
  return withTenantContext(ctx, async (tx) => {
    const countryCode = await copropertyCountry(tx, ctx.copropertyId);
    const pack = await loadInsurancePack(tx, countryCode);
    const today = localDate(new Date(), pack.timeZone);
    const hash = fingerprint("renewal", previousId, canonicalJson(body));
    // Replay first: the old policy is renovada after the first call, so the status check would refuse a true replay.
    const prior = await policyByKey(tx, ctx, idempotencyKey);
    if (prior) return { value: policyView(settleReplay(prior, hash), today), replayed: true };
    const previous = await loadPolicy(tx, ctx, previousId, { forUpdate: true });
    const raced = await policyByKey(tx, ctx, idempotencyKey);
    if (raced) return { value: policyView(settleReplay(raced, hash), today), replayed: true };
    if (previous.status !== "vigente") throw new InsuranceError("insurancePolicyNotRenewable");
    const parsed = parseRenewalInput(body, pack.policyKinds, previous.endDate);
    if (!parsed.ok) throw new InsuranceError("validationFailed", issueField(parsed.issue));
    const input = parsed.value;
    const [created] = await tx
      .insert(insurancePolicies)
      .values({
        ...policyValues(input, pack, countryCode, ctx),
        status: "vigente",
        renewedFromPolicyId: previousId,
        idempotencyKey,
        requestHash: hash,
      })
      .onConflictDoNothing()
      .returning();
    if (!created) {
      const again = await policyByKey(tx, ctx, idempotencyKey);
      return { value: policyView(settleReplay(again, hash), today), replayed: true };
    }
    // The approval is consumed only after the renewal row exists, so a replayed or conflicting request never uses it.
    await consumeCouncilApproval(tx, ctx, countryCode, input.councilApprovalId, "renewal", previousId);
    const assets = await tx
      .select({ assetId: insurancePolicyAssets.assetId })
      .from(insurancePolicyAssets)
      .where(and(eq(insurancePolicyAssets.policyId, previousId), eq(insurancePolicyAssets.copropertyId, ctx.copropertyId)));
    if (assets.length > 0) {
      await tx.insert(insurancePolicyAssets).values(
        assets.map((a) => ({
          copropertyId: ctx.copropertyId,
          countryCode,
          policyId: created.id,
          assetId: a.assetId,
          createdBy: ctx.userId,
        })),
      );
    }
    await tx.update(insurancePolicies).set({ status: "renovada", updatedAt: sql`now()` }).where(eq(insurancePolicies.id, previousId));
    await emit(tx, ctx.copropertyId, countryCode, ctx.userId, { kind: "insurance_policy", id: created.id }, "insurance.policy.renewed.v1", {
      policy_id: created.id,
      renewed_from_policy_id: previousId,
    });
    return { value: policyView(created, today), replayed: false };
  });
}

/** POST /v1/insurance/policies/:id/cancel. Effective today (local date). Claims that occurred before that date stay covered. */
export async function cancelPolicy(ctx: TenantContext, id: string, councilApprovalId: string): Promise<PolicyView> {
  return withTenantContext(ctx, async (tx) => {
    const countryCode = await copropertyCountry(tx, ctx.copropertyId);
    const pack = await loadInsurancePack(tx, countryCode);
    const today = localDate(new Date(), pack.timeZone);
    const row = await loadPolicy(tx, ctx, id, { forUpdate: true });
    if (row.status !== "vigente") throw new InsuranceError("insurancePolicyNotRenewable");
    await consumeCouncilApproval(tx, ctx, countryCode, councilApprovalId, "cancellation", id);
    const [updated] = await tx
      .update(insurancePolicies)
      .set({ status: "cancelada", cancelledOn: today, updatedAt: sql`now()` })
      .where(eq(insurancePolicies.id, id))
      .returning();
    await emit(tx, ctx.copropertyId, countryCode, ctx.userId, { kind: "insurance_policy", id }, "insurance.policy.cancelled.v1", {
      policy_id: id,
      cancelled_on: today,
    });
    return policyView(updated!, today);
  });
}

/** POST /v1/insurance/policies/:id/assets. The asset must belong to the tenant (H1, see assertAssetInTenant); one link per pair. */
export async function linkPolicyAsset(ctx: TenantContext, policyId: string, assetId: string): Promise<{ policyId: string; assetId: string }> {
  return withTenantContext(ctx, async (tx) => {
    await loadPolicy(tx, ctx, policyId);
    await assertAssetInTenant(tx, ctx, assetId);
    const countryCode = await copropertyCountry(tx, ctx.copropertyId);
    try {
      await tx.insert(insurancePolicyAssets).values({ copropertyId: ctx.copropertyId, countryCode, policyId, assetId, createdBy: ctx.userId });
    } catch (err) {
      if (isUniqueViolation(err)) throw new InsuranceError("duplicateRecord");
      throw err;
    }
    return { policyId, assetId };
  });
}

// ---- claims (§5, RN-4, RN-8) --------------------------------------------------------------------------------------------------------------

/**
 * POST /v1/insurance/claims. RN-4: a policy in force on `occurred_on` must exist in this coproperty, or the answer is 409.
 * This records the claim; it does not decide whether the policy covers it. Idempotency-Key is mandatory (H2) and a race with
 * the same key replays the claim created first (M1).
 */
export async function openClaim(
  ctx: TenantContext,
  body: Record<string, unknown>,
  idempotencyKeyValue: string | null,
): Promise<WriteResult<ClaimView>> {
  const idempotencyKey = requireKey(idempotencyKeyValue);
  return withTenantContext(ctx, async (tx) => {
    const countryCode = await copropertyCountry(tx, ctx.copropertyId);
    const pack = await loadInsurancePack(tx, countryCode);
    const today = localDate(new Date(), pack.timeZone);
    const hash = fingerprint("claim", canonicalJson(body));
    const prior = await claimByKey(tx, ctx, idempotencyKey);
    if (prior) return { value: claimView(settleReplay(prior, hash)), replayed: true };
    const parsed = parseClaimInput(body, today);
    if (!parsed.ok) throw new InsuranceError("validationFailed", issueField(parsed.issue));
    const input = parsed.value;
    const policy = await loadPolicy(tx, ctx, input.policyId);
    if (!policyCoversDate(policy, input.occurredOn)) throw new InsuranceError("insurancePolicyNotInForce");
    if (input.incidentId) {
      const [incident] = await tx
        .select({ id: securityIncident.id })
        .from(securityIncident)
        .where(and(eq(securityIncident.copropertyId, ctx.copropertyId), eq(securityIncident.id, input.incidentId)))
        .limit(1);
      if (!incident) throw new InsuranceError("insuranceIncidentNotFound");
    }
    if (input.assetId) await assertAssetInTenant(tx, ctx, input.assetId);
    const [row] = await tx
      .insert(insuranceClaims)
      .values({
        copropertyId: ctx.copropertyId,
        countryCode,
        policyId: input.policyId,
        incidentId: input.incidentId,
        assetId: input.assetId,
        insurerClaimNumber: input.insurerClaimNumber,
        occurredOn: input.occurredOn,
        description: input.description,
        insurerStatus: "reported",
        amountClaimedMinor: input.amountClaimedMinor,
        createdBy: ctx.userId,
        idempotencyKey,
        requestHash: hash,
      })
      .onConflictDoNothing()
      .returning();
    if (!row) {
      const raced = await claimByKey(tx, ctx, idempotencyKey);
      return { value: claimView(settleReplay(raced, hash)), replayed: true };
    }
    await emit(tx, ctx.copropertyId, countryCode, ctx.userId, { kind: "insurance_claim", id: row.id }, "insurance.claim.opened.v1", {
      claim_id: row.id,
      policy_id: input.policyId,
      incident_id: input.incidentId,
    });
    return { value: claimView(row), replayed: false };
  });
}

/** PATCH /v1/insurance/claims/:id/status: the insurer's reported state. Paid needs the full claimed amount in the ledger. */
export async function changeClaimStatus(
  ctx: TenantContext,
  id: string,
  to: InsuranceClaimStatus,
  insurerClaimNumber: string | null | undefined,
): Promise<ClaimView> {
  return withTenantContext(ctx, async (tx) => {
    const countryCode = await copropertyCountry(tx, ctx.copropertyId);
    const row = await loadClaim(tx, ctx, id, { forUpdate: true });
    const from = row.insurerStatus as InsuranceClaimStatus;
    if (!isManualClaimTarget(to) || !canMoveClaim(from, to)) throw new InsuranceError("insuranceInvalidTransition");
    if (to === "paid" && row.amountPaidMinor !== row.amountClaimedMinor) throw new InsuranceError("insuranceInvalidTransition", { reason: "paid_requires_full_payment" });
    const [updated] = await tx
      .update(insuranceClaims)
      .set({
        insurerStatus: to,
        ...(insurerClaimNumber !== undefined ? { insurerClaimNumber } : {}),
        updatedAt: sql`now()`,
      })
      .where(eq(insuranceClaims.id, id))
      .returning();
    await emit(tx, ctx.copropertyId, countryCode, ctx.userId, { kind: "insurance_claim", id }, "insurance.claim.status_changed.v1", {
      claim_id: id,
      insurer_status: to,
    });
    return claimView(updated!);
  });
}

/**
 * POST /v1/insurance/claims/:id/payments: one ledger row per payment (append-only). Idempotency-Key is mandatory (H2). The
 * claim is locked first, so payments on one claim are serialized and the key check reads a settled ledger (M1). A payment
 * needs a declared payee kind (M2). The claim's amount_paid_minor is the cumulative total, updated in the same transaction
 * (RN-8: integers, no float).
 */
export async function recordClaimPayment(
  ctx: TenantContext,
  id: string,
  amountMinor: number,
  idempotencyKeyValue: string | null,
  bodyFingerprint: string,
): Promise<WriteResult<{ claim: ClaimView; payment: { id: string; amountMinor: number; cumulativeMinor: number } }>> {
  const idempotencyKey = requireKey(idempotencyKeyValue);
  return withTenantContext(ctx, async (tx) => {
    const countryCode = await copropertyCountry(tx, ctx.copropertyId);
    const hash = fingerprint("payment", id, bodyFingerprint);
    const row = await loadClaim(tx, ctx, id, { forUpdate: true });
    const replay = async () => {
      const settled = settleReplay(await paymentByKey(tx, ctx, idempotencyKey), hash);
      const claim = await loadClaim(tx, ctx, settled.claimId);
      return {
        value: { claim: claimView(claim), payment: { id: settled.id, amountMinor: settled.amountMinor, cumulativeMinor: settled.cumulativeMinor } },
        replayed: true,
      };
    };
    if (await paymentByKey(tx, ctx, idempotencyKey)) return replay();
    if (row.payeeKind === null) throw new InsuranceError("insurancePayeeRequired");
    const cumulative = (row.amountPaidMinor ?? 0) + amountMinor;
    const next = statusAfterPayment(row.insurerStatus as InsuranceClaimStatus, row.amountClaimedMinor, cumulative);
    if (!next) throw new InsuranceError("insurancePaymentInvalid");
    const [payment] = await tx
      .insert(insuranceClaimPayments)
      .values({
        copropertyId: ctx.copropertyId,
        countryCode,
        claimId: id,
        amountMinor,
        cumulativeMinor: cumulative,
        createdBy: ctx.userId,
        idempotencyKey,
        requestHash: hash,
      })
      .onConflictDoNothing()
      .returning();
    if (!payment) return replay();
    const [updated] = await tx
      .update(insuranceClaims)
      .set({ amountPaidMinor: cumulative, insurerStatus: next, updatedAt: sql`now()` })
      .where(eq(insuranceClaims.id, id))
      .returning();
    if (next !== row.insurerStatus) {
      await emit(tx, ctx.copropertyId, countryCode, ctx.userId, { kind: "insurance_claim", id }, "insurance.claim.status_changed.v1", {
        claim_id: id,
        insurer_status: next,
      });
    }
    return {
      value: { claim: claimView(updated!), payment: { id: payment.id, amountMinor, cumulativeMinor: cumulative } },
      replayed: false,
    };
  });
}

/** PATCH /v1/insurance/claims/:id/payee: the beneficiary of a payout. Locked once a payment is recorded. */
export async function changeClaimPayee(
  ctx: TenantContext,
  id: string,
  payeeKind: string,
  payeeRef: string | null,
): Promise<ClaimView> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadClaim(tx, ctx, id, { forUpdate: true });
    if ((row.amountPaidMinor ?? 0) > 0) throw new InsuranceError("insuranceClaimPaymentRecorded");
    const [updated] = await tx
      .update(insuranceClaims)
      .set({ payeeKind, payeeRef, updatedAt: sql`now()` })
      .where(eq(insuranceClaims.id, id))
      .returning();
    return claimView(updated!);
  });
}

/** POST /v1/insurance/claims/:id/documents: an M16 document (by asset id) attached to the claim with its role. */
export async function attachClaimDocument(
  ctx: TenantContext,
  claimId: string,
  documentAssetId: string,
  kind: string,
): Promise<{ id: string; documentAssetId: string; kind: string }> {
  return withTenantContext(ctx, async (tx) => {
    await loadClaim(tx, ctx, claimId);
    const [doc] = await tx
      .select({ id: documentAssets.id })
      .from(documentAssets)
      .where(and(eq(documentAssets.id, documentAssetId), eq(documentAssets.copropertyId, ctx.copropertyId), isNull(documentAssets.deletedAt)))
      .limit(1);
    if (!doc) throw new InsuranceError("insuranceAssetNotFound");
    const countryCode = await copropertyCountry(tx, ctx.copropertyId);
    try {
      const [row] = await tx
        .insert(insuranceClaimDocuments)
        .values({ copropertyId: ctx.copropertyId, countryCode, claimId, documentAssetId, kind, createdBy: ctx.userId })
        .returning();
      return { id: row!.id, documentAssetId, kind };
    } catch (err) {
      if (isUniqueViolation(err)) throw new InsuranceError("duplicateRecord");
      throw err;
    }
  });
}

// ---- risk matrix (§4 US-5, §5) -------------------------------------------------------------------------------------------------------------

export async function createRiskItem(ctx: TenantContext, input: RiskInput & { score: number }): Promise<RiskItemView> {
  return withTenantContext(ctx, async (tx) => {
    const countryCode = await copropertyCountry(tx, ctx.copropertyId);
    const [row] = await tx
      .insert(insuranceRiskItems)
      .values({ ...input, copropertyId: ctx.copropertyId, countryCode, createdBy: ctx.userId })
      .returning();
    return riskView(row!);
  });
}

export async function updateRiskItem(ctx: TenantContext, id: string, input: RiskInput & { score: number }): Promise<RiskItemView> {
  return withTenantContext(ctx, async (tx) => {
    const current = await loadRisk(tx, ctx, id);
    // A new review date re-arms risk.review_due; the same date keeps the notified marker.
    const [row] = await tx
      .update(insuranceRiskItems)
      .set({
        area: input.area,
        riskDescription: input.riskDescription,
        probability: input.probability,
        impact: input.impact,
        score: riskScore(input.probability, input.impact),
        mitigationPlan: input.mitigationPlan,
        reviewDueOn: input.reviewDueOn,
        ownerUserId: input.ownerUserId,
        updatedAt: sql`now()`,
      })
      .where(eq(insuranceRiskItems.id, current.id))
      .returning();
    return riskView(row!);
  });
}

// ---- commissions (RN-7, D-2) ---------------------------------------------------------------------------------------------------------

/**
 * D-2 is open: brokerage commission is neither created nor shown (RN-7). The route answers 409 commission_blocked after the
 * caller passes the role check. No table exists for it yet, so nothing can be written even by mistake.
 */
export function commissionBlocked(): never {
  throw new InsuranceError("insuranceCommissionBlocked");
}

// ---- daily job (§7 policy.renewal_due, policy.expired, risk.review_due; RN-2, RN-5) -------------------------------------------------------

export type InsuranceJobReport = {
  copropertyId: string;
  skipped: "jurisdiction_rule_missing" | null;
  alertsEmitted: number;
  expiredEmitted: number;
  reviewDueEmitted: number;
};

/**
 * Runs the daily scan for the given coproperties, one transaction each. Idempotent: alert rows are unique per (policy, threshold),
 * the expiry marker is set once, and the review marker is kept per due date, so a second run over the same day emits nothing.
 * The coproperty list comes from the scheduler; this function never enumerates tenants itself.
 */
export async function runInsuranceDailyJob(now: Date, copropertyIds: readonly string[]): Promise<InsuranceJobReport[]> {
  const reports: InsuranceJobReport[] = [];
  for (const copropertyId of copropertyIds) {
    const scope = { userId: INSURANCE_JOB_ACTOR, copropertyId, managementCompanyId: "" };
    try {
      reports.push(
        await withTenantContext(scope, async (tx) => {
          const countryCode = await copropertyCountry(tx, copropertyId);
          const pack = await loadInsurancePack(tx, countryCode);
          const today = localDate(now, pack.timeZone);
          const report: InsuranceJobReport = { copropertyId, skipped: null, alertsEmitted: 0, expiredEmitted: 0, reviewDueEmitted: 0 };

          // Only policies that can still need an alert or an expiry event: vigente, ending within the window or already past and not yet notified.
          const candidates = await tx
            .select()
            .from(insurancePolicies)
            .where(
              and(
                eq(insurancePolicies.copropertyId, copropertyId),
                eq(insurancePolicies.status, "vigente"),
                sql`${insurancePolicies.endDate} <= ${addDays(today, RENEWAL_WINDOW_DAYS)}`,
                sql`(${insurancePolicies.expiryNotifiedAt} is null or ${insurancePolicies.endDate} >= ${today})`,
              ),
            )
            .orderBy(asc(insurancePolicies.endDate), asc(insurancePolicies.id));

          for (const policy of candidates) {
            const daysLeft = daysBetween(today, policy.endDate);
            if (daysLeft < 0) {
              if (policy.expiryNotifiedAt) continue;
              await tx.update(insurancePolicies).set({ expiryNotifiedAt: now, updatedAt: sql`now()` }).where(eq(insurancePolicies.id, policy.id));
              await emit(tx, copropertyId, countryCode, null, { kind: "insurance_policy", id: policy.id }, "insurance.policy.expired.v1", {
                policy_id: policy.id,
                end_date: policy.endDate,
              });
              report.expiredEmitted += 1;
              continue;
            }
            const threshold = dueAlertThreshold(daysLeft);
            if (threshold === null) continue;
            const inserted = await tx
              .insert(insurancePolicyAlerts)
              .values({ copropertyId, countryCode, policyId: policy.id, thresholdDays: threshold })
              .onConflictDoNothing()
              .returning({ id: insurancePolicyAlerts.id });
            if (inserted.length === 0) continue;
            await emit(tx, copropertyId, countryCode, null, { kind: "insurance_policy", id: policy.id }, "insurance.policy.renewal_due.v1", {
              policy_id: policy.id,
              threshold_days: threshold,
            });
            report.alertsEmitted += 1;
          }

          const reviews = await tx
            .select()
            .from(insuranceRiskItems)
            .where(
              and(
                eq(insuranceRiskItems.copropertyId, copropertyId),
                sql`${insuranceRiskItems.reviewDueOn} <= ${today}`,
                sql`(${insuranceRiskItems.reviewNotifiedFor} is null or ${insuranceRiskItems.reviewNotifiedFor} <> ${insuranceRiskItems.reviewDueOn})`,
              ),
            )
            .orderBy(asc(insuranceRiskItems.reviewDueOn), asc(insuranceRiskItems.id));
          for (const item of reviews) {
            await tx
              .update(insuranceRiskItems)
              .set({ reviewNotifiedFor: item.reviewDueOn, updatedAt: sql`now()` })
              .where(eq(insuranceRiskItems.id, item.id));
            await emit(tx, copropertyId, countryCode, null, { kind: "risk_item", id: item.id }, "insurance.risk.review_due.v1", {
              risk_matrix_item_id: item.id,
              review_due_on: item.reviewDueOn,
            });
            report.reviewDueEmitted += 1;
          }
          return report;
        }),
      );
    } catch (err) {
      if (err instanceof InsuranceError && err.key === "jurisdictionRuleMissing") {
        reports.push({ copropertyId, skipped: "jurisdiction_rule_missing", alertsEmitted: 0, expiredEmitted: 0, reviewDueEmitted: 0 });
        continue;
      }
      throw err;
    }
  }
  return reports;
}
