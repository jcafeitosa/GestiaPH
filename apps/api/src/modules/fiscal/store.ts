// M13 fiscal store: DB persistence for numbering ranges and emission numbers.
// Every statement runs through withTenantContext (FORCE RLS per coproperty_id).
// Unique key: (coproperty_id, issuer_nit, prefix, consecutive) — consumed once, never reused.
// Rejection updates state to 'anulada' with DIAN reason (immutable, trigger-guarded).
import { and, eq, sql } from "drizzle-orm";
import { fiscalEmissionNumber, fiscalNumberingRange } from "../../db/schema.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import type { NumberingRange } from "./providers/provider.ts";
import { canUseProduction } from "./providers/habilitacion.ts";
import { resolveIssuerProvider } from "./providers/registry.ts";

export type StoreResult<T> = { ok: true; value: T } | { ok: false; error: string };

type RangeRow = typeof fiscalNumberingRange.$inferSelect;
type NumberRow = typeof fiscalEmissionNumber.$inferSelect;

/** Issuer config loaded from DB (future issuer_config table). For now derived from active numbering range. */
export interface IssuerConfig {
  issuerScope: "platform" | "administradora" | "condominio";
  tenantId: string;
  issuerNit: string;
  ofeStatus: "ofe" | "no_ofe";
  providerKind: "manual-dian";
  numberingRange: NumberingRange;
  documentLimitPerPeriod: number | null;
  contingencyDeadlineHours: number;
}

export function toNumberingRange(row: RangeRow): NumberingRange {
  return {
    prefix: row.prefix,
    from: row.rangeFrom,
    to: row.rangeTo,
    validUntil: String(row.validUntil).split("T")[0] ?? "",
  };
}

/** Loads the active numbering range for an issuer in the current coproperty. */
export function getActiveNumberingRange(
  ctx: TenantContext,
  issuerNit: string,
  prefix: string,
): Promise<NumberingRange | null> {
  return withTenantContext(ctx, async (tx) => {
    const today = new Date().toISOString().split("T")[0];
    const [row] = await tx
      .select()
      .from(fiscalNumberingRange)
      .where(
        and(
          eq(fiscalNumberingRange.issuerNit, issuerNit),
          eq(fiscalNumberingRange.prefix, prefix),
          sql`${fiscalNumberingRange.validUntil} >= ${today}`,
        ),
      )
      .orderBy(sql`${fiscalNumberingRange.rangeFrom} desc`)
      .limit(1);
    return row ? toNumberingRange(row) : null;
  });
}

/** Loads all consumed consecutives (registrada + anulada) for an issuer/prefix in the coproperty. */
export function getConsumedConsecutives(
  ctx: TenantContext,
  issuerNit: string,
  prefix: string,
): Promise<Set<string>> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select({ consecutive: fiscalEmissionNumber.consecutive })
      .from(fiscalEmissionNumber)
      .where(
        and(
          eq(fiscalEmissionNumber.issuerNit, issuerNit),
          eq(fiscalEmissionNumber.prefix, prefix),
        ),
      );
    const set = new Set<string>();
    for (const r of rows) set.add(r.consecutive.toString());
    return set;
  });
}

/** Atomically claims a consecutive by inserting 'registrada' with CUFE. Fails if already consumed. */
export function claimConsecutive(
  ctx: TenantContext,
  issuerNit: string,
  prefix: string,
  consecutive: string,
  cufe: string,
): Promise<StoreResult<NumberRow>> {
  return withTenantContext(ctx, async (tx) => {
    const consec = BigInt(consecutive);
    // One statement: the unique key (coproperty, issuer, prefix, consecutive) decides the race,
    // so two concurrent registrations of the same number can never both claim it.
    const [row] = await tx
      .insert(fiscalEmissionNumber)
      .values({
        copropertyId: ctx.copropertyId,
        issuerNit,
        prefix,
        consecutive: consec,
        state: "registrada",
        cufe,
      })
      .onConflictDoNothing()
      .returning();
    if (!row) return { ok: false, error: "consecutive already consumed" } as StoreResult<NumberRow>;
    return { ok: true, value: row as NumberRow } as StoreResult<NumberRow>;
  });
}

/** Marks a registered number as 'anulada' with the DIAN reason. Idempotent if already anulada with same reason. */
export function anuladaConsecutive(
  ctx: TenantContext,
  issuerNit: string,
  prefix: string,
  consecutive: string,
  reason: string,
): Promise<StoreResult<NumberRow>> {
  if (reason.trim().length === 0) return Promise.resolve({ ok: false, error: "reason required" } as StoreResult<NumberRow>);
  return withTenantContext(ctx, async (tx) => {
    const consec = BigInt(consecutive);
    const [row] = await tx
      .update(fiscalEmissionNumber)
      .set({ state: "anulada", reason: reason.trim() })
      .where(
        and(
          eq(fiscalEmissionNumber.issuerNit, issuerNit),
          eq(fiscalEmissionNumber.prefix, prefix),
          eq(fiscalEmissionNumber.consecutive, consec),
        ),
      )
      .returning();
    if (!row) return { ok: false, error: "number not found" } as StoreResult<NumberRow>;
    return { ok: true, value: row as NumberRow } as StoreResult<NumberRow>;
  }) as Promise<StoreResult<NumberRow>>;
}

/** Loads issuer config from the active numbering range in the current coproperty. */
export async function loadIssuerConfig(
  ctx: TenantContext,
  issuerNit: string,
  prefix: string,
): Promise<IssuerConfig | null> {
  const range = await getActiveNumberingRange(ctx, issuerNit, prefix);
  if (!range) return null;
  return {
    issuerScope: "condominio",
    tenantId: ctx.copropertyId,
    issuerNit,
    ofeStatus: "ofe",
    providerKind: "manual-dian",
    numberingRange: range,
    documentLimitPerPeriod: null,
    contingencyDeadlineHours: 48,
  };
}

/** The two production locks of RN-6, always decided by the server. */
export interface ProductionLocks {
  fiscalFlagOn: boolean;
  habilitated: boolean;
}

/**
 * Production locks of an issuer. Fails closed: no table stores the per-issuer production flag or the
 * HabilitationRecord yet, so both locks stay shut and nothing is billed. When that source exists, load
 * it here for the tenant and issuer; never take these values from the request.
 */
export function loadProductionLocks(): ProductionLocks {
  return { fiscalFlagOn: false, habilitated: canUseProduction(null) };
}

/** Validates issuer config and returns the provider. */
export function resolveProvider(config: IssuerConfig): ReturnType<typeof resolveIssuerProvider> {
  return resolveIssuerProvider(config);
}