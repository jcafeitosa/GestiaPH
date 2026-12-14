/**
 * M8 cartera routes (#293): the resident sees the account statement of their
 * units, and staff can read one unit. Money is bigint in the database and a
 * decimal string in JSON, never a float.
 */
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { billingCharges, coproperties, paymentAllocations, persons, unitMemberships, units } from "../../db/schema.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { Role, FISCAL_OVERSIGHT_ROLES, hasAnyRole, hasCouncilShellAccess } from "../../auth/roles.ts";
import { agingStatus, daysPastDue } from "./domain/cartera.ts";
import { cappedLateInterest, LateInterestRuleError, type LateInterestRule } from "./domain/late-interest.ts";
import { loadLateInterestRule } from "./service.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";

export interface ChargeStatement {
  id: string;
  period: string;
  concept: string;
  fund_kind: string;
  due_date: string;
  status: string;
  amount_minor: string;
  paid_minor: string;
  outstanding_minor: string;
  accrued_interest_minor: string;
}

export interface AllocationStatement {
  id: string;
  charge_id: string;
  amount_minor: string;
  kind: string;
  created_at: string;
}

export interface AccountStatement {
  unit_id: string;
  as_of: string;
  balance_minor: string;
  aging_status: string;
  /** applied when a certified late-interest rule was used; sin_regla_certificada otherwise. */
  interest_status: "applied" | "sin_regla_certificada";
  charges: ChargeStatement[];
  allocations: AllocationStatement[];
}

function staffCanRead(roles: readonly string[]): boolean {
  return (
    hasCouncilShellAccess(roles) ||
    hasAnyRole(roles, FISCAL_OVERSIGHT_ROLES) ||
    roles.includes(Role.ADMIN_PH) ||
    roles.includes(Role.DIRECTOR) ||
    roles.includes(Role.ACCOUNTANT)
  );
}

/** Units the user is an active member of (person.user_id linked to the session user). */
async function unitsOfUser(tx: DbTx, userId: string): Promise<string[]> {
  const rows = await tx
    .select({ unitId: unitMemberships.unitId })
    .from(unitMemberships)
    .innerJoin(
      persons,
      and(eq(persons.id, unitMemberships.personId), eq(persons.copropertyId, unitMemberships.copropertyId)),
    )
    .where(and(eq(persons.userId, userId), isNull(unitMemberships.validTo)));
  return [...new Set(rows.map((row) => row.unitId))];
}

/** Charges, allocations, balance, late interest and aging of one unit, inside the tenant transaction. */
export async function statementOfUnit(
  tx: DbTx,
  copropertyId: string,
  unitId: string,
  asOf: string,
): Promise<AccountStatement> {
  const [country] = await tx
    .select({ countryCode: coproperties.countryCode })
    .from(coproperties)
    .where(eq(coproperties.id, copropertyId))
    .limit(1);
  if (!country) throw new Error("coproperty not found in tenant scope");
  // A rule without certified rates is not a reason to fail the statement: interest shows zero
  // and the status says why. Any other rule error is a real defect and propagates.
  let lateRule: LateInterestRule | null = null;
  let interestStatus: AccountStatement["interest_status"] = "sin_regla_certificada";
  try {
    lateRule = await loadLateInterestRule(tx, country.countryCode, asOf);
    if (lateRule) interestStatus = "applied";
  } catch (error) {
    if (
      !(error instanceof LateInterestRuleError) ||
      (error.code !== "rate_missing" && error.code !== "usury_missing")
    ) {
      throw error;
    }
  }
  const chargeRows = await tx
    .select({
      id: billingCharges.id,
      period: billingCharges.period,
      concept: billingCharges.concept,
      fundKind: billingCharges.fundKind,
      dueDate: billingCharges.dueDate,
      status: billingCharges.status,
      amountMinor: billingCharges.amountMinor,
    })
    .from(billingCharges)
    .where(eq(billingCharges.unitId, unitId))
    .orderBy(asc(billingCharges.dueDate), asc(billingCharges.id));

  const ids = chargeRows.map((row) => row.id);
  const allocationRows =
    ids.length === 0
      ? []
      : await tx
          .select({
            id: paymentAllocations.id,
            chargeId: paymentAllocations.chargeId,
            amountMinor: paymentAllocations.amountMinor,
            kind: paymentAllocations.kind,
            createdAt: paymentAllocations.createdAt,
          })
          .from(paymentAllocations)
          .where(inArray(paymentAllocations.chargeId, ids))
          .orderBy(asc(paymentAllocations.createdAt), asc(paymentAllocations.id));

  const paidByCharge = new Map<string, bigint>();
  for (const allocation of allocationRows) {
    const signed = allocation.kind === "reversal" ? -allocation.amountMinor : allocation.amountMinor;
    paidByCharge.set(allocation.chargeId, (paidByCharge.get(allocation.chargeId) ?? 0n) + signed);
  }

  const daysByCharge = new Map<string, number>();
  const charges: ChargeStatement[] = chargeRows.map((row) => {
    const paid = paidByCharge.get(row.id) ?? 0n;
    const outstanding = row.amountMinor - paid > 0n ? row.amountMinor - paid : 0n;
    const days = outstanding > 0n && row.status === "open" ? daysPastDue(row.dueDate, asOf) : 0;
    if (outstanding > 0n) daysByCharge.set(row.id, days);
    const interest =
      lateRule && days > 0
        ? cappedLateInterest({ capitalOutstanding: outstanding, daysLate: days, rule: lateRule }).interest
        : 0n;
    return {
      id: row.id,
      period: row.period,
      concept: row.concept,
      fund_kind: row.fundKind,
      due_date: row.dueDate,
      status: row.status,
      amount_minor: row.amountMinor.toString(),
      paid_minor: paid.toString(),
      outstanding_minor: outstanding.toString(),
      accrued_interest_minor: interest.toString(),
    };
  });

  const balance = charges.reduce(
    (sum, charge) => sum + BigInt(charge.outstanding_minor) + BigInt(charge.accrued_interest_minor),
    0n,
  );
  const openDays = [...daysByCharge.values()];
  const oldest = openDays.length === 0 ? 0 : Math.max(...openDays);

  return {
    unit_id: unitId,
    as_of: asOf,
    balance_minor: balance.toString(),
    aging_status: agingStatus(oldest),
    interest_status: interestStatus,
    charges,
    allocations: allocationRows.map((row) => ({
      id: row.id,
      charge_id: row.chargeId,
      amount_minor: row.amountMinor.toString(),
      kind: row.kind,
      created_at: row.createdAt.toISOString(),
    })),
  };
}

/** GET /v1/billing/my-account: statement of every unit the resident belongs to. */
export async function handleMyAccount(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  const asOf = new URL(request.url).searchParams.get("as_of") ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) return errorResponse("validationFailed");
  const units = await withTenantContext(ctx, async (tx) => {
    const unitIds = await unitsOfUser(tx, ctx.userId);
    const statements: AccountStatement[] = [];
    for (const unitId of unitIds) statements.push(await statementOfUnit(tx, ctx.copropertyId, unitId, asOf));
    return statements;
  });
  return Response.json({ units });
}

/** GET /v1/billing/units/:unitId/statement: resident of that unit or staff reader. */
export async function handleUnitStatement(request: Request, unitId: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  const asOf = new URL(request.url).searchParams.get("as_of") ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) return errorResponse("validationFailed");
  const result = await withTenantContext(ctx, async (tx) => {
    if (!staffCanRead(ctx.roles)) {
      const mine = await unitsOfUser(tx, ctx.userId);
      // 403 before any existence check: a resident must not learn whether a foreign unit exists.
      if (!mine.includes(unitId)) return "forbidden" as const;
    }
    const [unit] = await tx
      .select({ id: units.id })
      .from(units)
      .where(and(eq(units.id, unitId), eq(units.copropertyId, ctx.copropertyId)))
      .limit(1);
    if (!unit) return "not_found" as const;
    return statementOfUnit(tx, ctx.copropertyId, unitId, asOf);
  });
  if (result === "forbidden") return errorResponse("forbiddenRole");
  if (result === "not_found") return errorResponse("unitNotFound");
  return Response.json(result);
}
