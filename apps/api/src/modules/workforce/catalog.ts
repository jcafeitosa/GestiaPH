// M52 workforce catalog provisioning: the closed spec catalog (2 teams, 12 roles, names in español
// Colombia) every coproperty needs before staff assignments can reference a role. One shared constant
// feeds the demo seed, the backfill CLI and the ensure-on-first-use hook in service.ts, so the lists
// never drift.
//
// Why ensure-on-first-use instead of a creation hook: production has no coproperty creation entry
// point yet. Onboarding `tenant_created` creates only the management_companies shell
// (platform_create_tenant_shell, migration 0095); coproperty rows are written today only by the dev
// seed / test fixtures on the owner connection, and gestiaph_app cannot insert coproperties. When a
// real creation path lands, it should call provisionWorkforceCatalogTx inside its transaction and
// the ensure hook becomes a no-op safety net. Until then the first catalog read or assignment write
// of a tenant provisions the fixed catalog in that same tenant-scoped transaction (gestiaph_app
// already holds INSERT on both tables, migration 0101; RLS WITH CHECK pins rows to the coproperty).
//
// Product gate: do not enable the personal screen in production before the backfill
// (bun run workforce:catalog-backfill <coproperty-id>...) has run for the existing coproperties,
// so no tenant meets an empty catalog if the ensure hook is ever removed.
import { db } from "../../db/client.ts";
import { staffRoleCatalog, staffTeams } from "../../db/schema.ts";
import { enterOwnerTenantScope, type DbTx } from "../../tenant/rls.ts";

export const WORKFORCE_TEAMS = [
  { teamCode: "operativo", nameEs: "Operativo" },
  { teamCode: "administrativo_conjunto", nameEs: "Administrativo del conjunto" },
] as const;

// Role catalog from spec M52 (equipo operativo + equipo administrativo del conjunto).
export const WORKFORCE_ROLES: { roleCode: string; teamCode: string; nameEs: string }[] = [
  { roleCode: "portero", teamCode: "operativo", nameEs: "Portería" },
  { roleCode: "aseadora", teamCode: "operativo", nameEs: "Aseo" },
  { roleCode: "mantenimiento", teamCode: "operativo", nameEs: "Mantenimiento" },
  { roleCode: "jardinero", teamCode: "operativo", nameEs: "Jardinería" },
  { roleCode: "piscinero", teamCode: "operativo", nameEs: "Piscina" },
  { roleCode: "jefe_mantenimiento", teamCode: "operativo", nameEs: "Jefe de mantenimiento" },
  { roleCode: "otro_operativo", teamCode: "operativo", nameEs: "Otros" },
  { roleCode: "atencion_residente", teamCode: "administrativo_conjunto", nameEs: "Atención al residente" },
  { roleCode: "recepcion", teamCode: "administrativo_conjunto", nameEs: "Recepción y secretaría operativa" },
  { roleCode: "contabilidad_apoyo", teamCode: "administrativo_conjunto", nameEs: "Contabilidad de apoyo" },
  { roleCode: "cartera_apoyo", teamCode: "administrativo_conjunto", nameEs: "Cartera de apoyo" },
  { roleCode: "compras_apoyo", teamCode: "administrativo_conjunto", nameEs: "Compras de apoyo" },
];

export type WorkforceCatalogProvision = {
  /** Rows actually inserted by this call (0 when the catalog was already complete). */
  teamsInserted: number;
  rolesInserted: number;
};

/**
 * Inserts any missing catalog rows for one coproperty inside the caller's transaction, which must
 * already carry that coproperty's scope (withTenantContext in the API, enterOwnerTenantScope for
 * the operator backfill and the demo seed). Idempotent: unique (coproperty_id, team_code) and
 * (coproperty_id, role_code) plus onConflictDoNothing make a second run insert nothing. Ids come
 * from the schema defaultRandom(), never the stable demo ids. Teams first: the role catalog
 * references them by (coproperty_id, team_code). Existing rows are left untouched, including a
 * name a tenant may have customized later.
 */
export async function provisionWorkforceCatalogTx(
  tx: DbTx,
  copropertyId: string,
): Promise<WorkforceCatalogProvision> {
  const teams = await tx
    .insert(staffTeams)
    .values(WORKFORCE_TEAMS.map((team) => ({ copropertyId, teamCode: team.teamCode, nameEs: team.nameEs })))
    .onConflictDoNothing()
    .returning({ id: staffTeams.id });
  const roles = await tx
    .insert(staffRoleCatalog)
    .values(
      WORKFORCE_ROLES.map((role) => ({
        copropertyId,
        roleCode: role.roleCode,
        teamCode: role.teamCode,
        nameEs: role.nameEs,
      })),
    )
    .onConflictDoNothing()
    .returning({ id: staffRoleCatalog.id });
  return { teamsInserted: teams.length, rolesInserted: roles.length };
}

/**
 * Operator path for one existing coproperty: owner connection with the coproperty scope set, the
 * same pattern as the vendor bid-integrity job. Not ownerTx: that helper is tests/dev-seed only
 * and refuses production (CISO condition in tenant/owner-write.ts), while this backfill must run
 * in production. The API request path never calls this; it provisions inside withTenantContext.
 */
export function provisionWorkforceCatalog(copropertyId: string): Promise<WorkforceCatalogProvision> {
  return db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, copropertyId);
    return provisionWorkforceCatalogTx(tx, copropertyId);
  });
}

/**
 * One-off backfill for existing coproperties, in the order given. Each coproperty is its own
 * transaction, so one failure does not roll back the others; the error propagates after the
 * remaining coproperties were attempted, naming the ids that failed. Safe to run twice.
 */
export async function backfillWorkforceCatalog(
  copropertyIds: string[],
): Promise<{ copropertyId: string; teamsInserted: number; rolesInserted: number }[]> {
  const results: { copropertyId: string; teamsInserted: number; rolesInserted: number }[] = [];
  const failed: string[] = [];
  for (const copropertyId of copropertyIds) {
    try {
      const provisioned = await provisionWorkforceCatalog(copropertyId);
      results.push({ copropertyId, ...provisioned });
    } catch {
      failed.push(copropertyId);
    }
  }
  if (failed.length > 0) {
    throw new Error(`workforce catalog backfill failed for coproperties: ${failed.join(", ")}`);
  }
  return results;
}
