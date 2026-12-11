// Dev seed: one management company, two coproperties (A, B), two users.
// userA is a member of A only; userB of B only. Idempotent. Run: bun run seed.
// Requires SEED_DEV_PASSWORD (>= 12 chars). Connects with DATABASE_URL (superuser in dev => bypasses RLS for inserts).
import { eq } from "drizzle-orm";
import { auth } from "../auth/auth.ts";
import { db } from "./client.ts";
import { memberships, platformRoleGrants, user } from "./schema.ts";
import { seedApprovalFixtures } from "../modules/governance/store.ts";
import { seedOperationsFixtures } from "../modules/operations/store.ts";
import { DEV_COPROPERTY_A } from "../tenant/dev-store.ts";
import { DEV_NODE_ENVS, env } from "../env.ts";
import { enterOwnerTenantScope } from "../tenant/rls.ts";
import { markDevSeedProcess } from "../tenant/owner-write.ts";
import { resolvePlatformOwner } from "./platform-owner-config.ts";

// Owner helpers (tenant/owner-write.ts) run only from tests and this seed (CISO condition, 2026-12-11).
markDevSeedProcess();
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive } from "../tenant/owner-write.ts";

if (DEV_NODE_ENVS[env.NODE_ENV] !== true) {
  throw new Error(`seed.ts solo corre con NODE_ENV=development o test (actual: ${env.NODE_ENV})`);
}

const envPassword = env.SEED_DEV_PASSWORD;
if (!envPassword || envPassword.length < 12) {
  throw new Error("SEED_DEV_PASSWORD is required (>= 12 chars)");
}

const password: string = envPassword;

const MC_ID = "11111111-1111-4111-8111-111111111111";
const CO_A = "22222222-2222-4222-8222-222222222222";
const CO_B = "33333333-3333-4333-8333-333333333333";

async function ensureUser(email: string, name: string, pass: string = password): Promise<string> {
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  const id = existing?.id ?? (await auth.api.signUpEmail({ body: { email, password: pass, name } })).user.id;
  // Dev seed only: sign-up leaves the account unverified (RN-7 / D-3); the seed verifies its own users.
  await db.update(user).set({ emailVerified: true }).where(eq(user.id, id));
  return id;
}

// Root rows carry their tenant key as their id: under FORCE RLS (migration 0083) each one is written in its own scope.
await ownerInsertManagementCompanies({ id: MC_ID, legalName: "Administradora Dev S.A.S." });
await ownerInsertCoproperties([
  { id: CO_A, managementCompanyId: MC_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
  { id: CO_B, managementCompanyId: MC_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
]);
// The management company's scope needs an ACTIVE link to each coproperty (migration 0085); the owner creates it.
await ownerLinkActive(CO_A, MC_ID);
await ownerLinkActive(CO_B, MC_ID);

const userA = await ensureUser("dev-a@gestiaph.local", "Dev A");
const userB = await ensureUser("dev-b@gestiaph.local", "Dev B");
// CEO 2026-12-10: staff and accountant dev users in copropiedad A, same password as the other seed users.
const userStaff = await ensureUser("dev-staff@gestiaph.local", "Dev Personal");
const userAccountant = await ensureUser("dev-accountant@gestiaph.local", "Dev Contador");

// memberships is forced under RLS (migration 0020): each insert runs inside its own coproperty scope.
for (const row of [
  { userId: userA, copropertyId: CO_A, managementCompanyId: MC_ID, roles: ["copropietario"] },
  { userId: userB, copropertyId: CO_B, managementCompanyId: MC_ID, roles: ["copropietario"] },
  { userId: userStaff, copropertyId: CO_A, managementCompanyId: MC_ID, roles: ["staff"] },
  { userId: userAccountant, copropertyId: CO_A, managementCompanyId: MC_ID, roles: ["accountant"] },
]) {
  await db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, row.copropertyId);
    await tx.insert(memberships).values(row).onConflictDoNothing();
  });
}
// Platform owner (highest platform role, platform_operator) on CO_A as admin_ph. Idempotent. The password comes only
// from PLATFORM_OWNER_PASSWORD in the local .env; without it the owner is skipped with a warning (no default password).
const platformOwner = resolvePlatformOwner({ PLATFORM_OWNER_PASSWORD: process.env.PLATFORM_OWNER_PASSWORD });
if (platformOwner.status === "missing") {
  console.warn("seed: PLATFORM_OWNER_PASSWORD ausente; o owner da plataforma não foi criado.");
} else {
  const ownerId = await ensureUser(platformOwner.email, "Owner GestiaPH", platformOwner.password);
  await db
    .insert(platformRoleGrants)
    .values({ userId: ownerId, role: "platform_operator" })
    .onConflictDoNothing();
  await db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, CO_A);
    await tx
      .insert(memberships)
      .values({ userId: ownerId, copropertyId: CO_A, managementCompanyId: MC_ID, roles: ["admin_ph"] })
      .onConflictDoNothing();
  });
}
await db.transaction((tx) => seedOperationsFixtures(tx, DEV_COPROPERTY_A));
await db.transaction((tx) => seedApprovalFixtures(tx, DEV_COPROPERTY_A));

console.log(JSON.stringify({ managementCompanyId: MC_ID, coproperties: { a: CO_A, b: CO_B }, users: { a: userA, b: userB } }, null, 2));
process.exit(0);
