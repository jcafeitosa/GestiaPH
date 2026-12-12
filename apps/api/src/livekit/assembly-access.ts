// Assembly token admission (M65 slice 7 hardening). A join token for an assembly room is only issued when the
// assembly exists in the caller's coproperty and the caller is entitled to attend it.
import { and, eq, sql } from "drizzle-orm";
import { persons, unitMemberships } from "../db/schema.ts";
import type { DbTx } from "../tenant/rls.ts";

/** Roles that attend without owning or living in a unit: the administrator and the fiscal reviewer. */
export const NON_UNIT_ASSEMBLY_ROLES = ["admin_ph", "revisor_fiscal"] as const;

/**
 * Existence check for an assembly under the caller's coproperty (RLS scopes the table).
 * FAIL CLOSED: the M10 `assembly` table does not exist yet (spec-only), so no assembly can be proven to exist and no
 * assembly token is issued. Replace the body with a select on that table when the M10 schema lands; the handler and
 * the decision below do not change.
 */
export async function assemblyExists(_tx: DbTx, _assemblyId: string): Promise<boolean> {
  return false;
}

/** The caller holds at least one active unit membership (valid today) in this coproperty. RLS scopes both tables. */
export async function hasAnyActiveUnitMembership(tx: DbTx, userId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: unitMemberships.id })
    .from(unitMemberships)
    .innerJoin(persons, and(eq(persons.id, unitMemberships.personId), eq(persons.copropertyId, unitMemberships.copropertyId)))
    .where(
      and(
        eq(persons.userId, userId),
        sql`${unitMemberships.validFrom} <= current_date`,
        sql`(${unitMemberships.validTo} is null or ${unitMemberships.validTo} >= current_date)`,
      ),
    )
    .limit(1);
  return row !== undefined;
}

export type AssemblyAdmission = { ok: true } | { ok: false; status: 404 | 403; error: "assembly_not_found" | "no_active_unit" };

/** Pure decision, kept apart from the queries so it is unit-tested without a database. */
export function decideAssemblyAdmission(input: {
  assemblyExists: boolean;
  roles: readonly string[];
  hasActiveUnitMembership: boolean;
}): AssemblyAdmission {
  if (!input.assemblyExists) return { ok: false, status: 404, error: "assembly_not_found" };
  const needsUnit = !input.roles.some((r) => (NON_UNIT_ASSEMBLY_ROLES as readonly string[]).includes(r));
  if (needsUnit && !input.hasActiveUnitMembership) return { ok: false, status: 403, error: "no_active_unit" };
  return { ok: true };
}
