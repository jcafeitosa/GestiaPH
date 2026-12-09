// Dev seed: fictitious management companies, coproperties, and users with roles.
// Only the identity/tenancy tables exist in the database; PQRS, cartera and pagos are in-memory fixtures.
// Idempotent. Run: bun run seed. Requires SEED_DEV_PASSWORD (>= 12 chars).
// Connects with DATABASE_URL (superuser in dev => bypasses RLS for inserts). Refuses to run in production.
import { eq } from "drizzle-orm";
import { auth } from "../auth/auth.ts";
import { db } from "./client.ts";
import { coproperties, managementCompanies, memberships, user } from "./schema.ts";

if (process.env.NODE_ENV === "production") {
  throw new Error("seed is for development only; refusing to run with NODE_ENV=production");
}

const envPassword = process.env.SEED_DEV_PASSWORD;
if (!envPassword || envPassword.length < 12) {
  throw new Error("SEED_DEV_PASSWORD is required (>= 12 chars)");
}

const password: string = envPassword;

const MC_ID = "11111111-1111-4111-8111-111111111111";
const MC_2_ID = "44444444-4444-4444-8444-444444444444";
const CO_A = "22222222-2222-4222-8222-222222222222";
const CO_B = "33333333-3333-4333-8333-333333333333";
const CO_C = "55555555-5555-4555-8555-555555555555";
const CO_D = "66666666-6666-4666-8666-666666666666";

async function ensureUser(email: string, name: string): Promise<string> {
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  if (existing) return existing.id;
  const res = await auth.api.signUpEmail({ body: { email, password, name } });
  return res.user.id;
}

await db
  .insert(managementCompanies)
  .values([
    { id: MC_ID, legalName: "Administradora Dev S.A.S." },
    { id: MC_2_ID, legalName: "Administración Demo Ltda." },
  ])
  .onConflictDoNothing();

await db
  .insert(coproperties)
  .values([
    { id: CO_A, managementCompanyId: MC_ID, displayName: "Conjunto Dev A" },
    { id: CO_B, managementCompanyId: MC_ID, displayName: "Conjunto Dev B" },
    { id: CO_C, managementCompanyId: MC_2_ID, displayName: "Conjunto Demo Los Almendros" },
    { id: CO_D, managementCompanyId: MC_2_ID, displayName: "Edificio Demo Torre Norte" },
  ])
  .onConflictDoNothing();

const userA = await ensureUser("dev-a@gestiaph.local", "Dev A");
const userB = await ensureUser("dev-b@gestiaph.local", "Dev B");
const adminDev = await ensureUser("admin-dev@gestiaph.local", "Administradora Dev");
const porteria = await ensureUser("porteria-a@gestiaph.local", "Portería Conjunto A");
const contador = await ensureUser("contador@gestiaph.local", "Contador Demo");
const adminDemo = await ensureUser("admin-demo@gestiaph.local", "Administrador Demo");
const residenteC = await ensureUser("residente-c@gestiaph.local", "Residente Los Almendros");

await db
  .insert(memberships)
  .values([
    { userId: userA, copropertyId: CO_A, managementCompanyId: MC_ID, roles: ["copropietario"] },
    { userId: userB, copropertyId: CO_B, managementCompanyId: MC_ID, roles: ["copropietario"] },
    { userId: adminDev, copropertyId: CO_A, managementCompanyId: MC_ID, roles: ["admin_ph"] },
    { userId: adminDev, copropertyId: CO_B, managementCompanyId: MC_ID, roles: ["admin_ph"] },
    { userId: porteria, copropertyId: CO_A, managementCompanyId: MC_ID, roles: ["porteria"] },
    { userId: contador, copropertyId: CO_A, managementCompanyId: MC_ID, roles: ["accountant"] },
    { userId: contador, copropertyId: CO_B, managementCompanyId: MC_ID, roles: ["accountant"] },
    { userId: adminDemo, copropertyId: CO_C, managementCompanyId: MC_2_ID, roles: ["admin_ph"] },
    { userId: adminDemo, copropertyId: CO_D, managementCompanyId: MC_2_ID, roles: ["admin_ph"] },
    { userId: residenteC, copropertyId: CO_C, managementCompanyId: MC_2_ID, roles: ["residente"] },
  ])
  .onConflictDoNothing();

console.log(
  JSON.stringify(
    {
      managementCompanies: { dev: MC_ID, demo: MC_2_ID },
      coproperties: { a: CO_A, b: CO_B, c: CO_C, d: CO_D },
      users: { devA: userA, devB: userB, adminDev, porteria, contador, adminDemo, residenteC },
    },
    null,
    2,
  ),
);
process.exit(0);
