import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// Login with the real API and the seeded tenants (apps/api/src/db/seed.ts). Each role lands on its own dashboard.
// Credentials come from the environment (never committed): E2E_REAL_PASSWORD for the seed users,
// E2E_REAL_OWNER_PASSWORD for the optional platform owner created when SEED_OWNER_EMAIL is set.

const PASSWORD = process.env.E2E_REAL_PASSWORD ?? "";
const OWNER_PASSWORD = process.env.E2E_REAL_OWNER_PASSWORD ?? "";

async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/entrar");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

test.beforeAll(() => {
  if (!PASSWORD) throw new Error("E2E_REAL_PASSWORD is required (seed password, see scripts/e2e-real.sh)");
});

// The API limits sign-in to 5 attempts per 900 s per client (AUTH_RATE_LIMIT_RULES). Every test signs in once, so
// this clears the scratch database's rate_limit table before each one. Scratch database only: never point it at a
// shared environment.
test.beforeEach(() => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required to reset the auth rate limit of the scratch database");
  execFileSync("psql", [url, "-v", "ON_ERROR_STOP=1", "-c", "delete from rate_limit"], { stdio: "ignore" });
});

// Landings observed against the seeded data (dashboardFor in apps/web/src/components/app/nav.ts).
const LANDINGS: { user: string; email: string; landsOn: string }[] = [
  { user: "copropietario de A", email: "dev-a@gestiaph.local", landsOn: "/residente" },
  { user: "copropietario de B", email: "dev-b@gestiaph.local", landsOn: "/residente" },
  { user: "staff de A", email: "dev-staff@gestiaph.local", landsOn: "/admin" },
  // Current main lands the accountant on /documentos: M53 (#494) put /documentos in the administracion group, which
  // sorts before consejo, and accountant has no HOME_GROUP. Before #494 it landed on /consejo. Pending product decision.
  { user: "accountant de A", email: "dev-accountant@gestiaph.local", landsOn: "/documentos" },
];

for (const { user, email, landsOn } of LANDINGS) {
  test(`${user} entra y aterriza en ${landsOn}`, async ({ page }) => {
    await signIn(page, email, PASSWORD);
    // The landing waits on the real dashboard data, so allow more than the 5 s default poll.
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).toBe(landsOn);
  });
}

test("contraseña incorrecta: se queda en /entrar con el mensaje de error", async ({ page }) => {
  await signIn(page, "dev-a@gestiaph.local", "clave-equivocada-real");
  await expect(page.getByRole("alert")).toContainText("No pudimos iniciar sesión");
  await expect.poll(() => new URL(page.url()).pathname).toBe("/entrar");
});

test("platform owner sin 2FA va primero a /cuenta/seguridad", async ({ page }) => {
  test.skip(!OWNER_PASSWORD, "E2E_REAL_OWNER_PASSWORD not set: the owner is created only when SEED_OWNER_EMAIL is set");
  await signIn(page, "owner-qa@gestiaph.local", OWNER_PASSWORD);
  await expect.poll(() => new URL(page.url()).pathname).toBe("/cuenta/seguridad");
});
