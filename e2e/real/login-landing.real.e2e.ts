import { expect, test } from "@playwright/test";
import { PASSWORD, resetAuthRateLimit, signIn } from "./helpers";

// Login with the real API and the seeded tenants (apps/api/src/db/seed.ts). Each role lands on its own dashboard.
// Credentials come from the environment (never committed): E2E_REAL_PASSWORD for the seed users,
// E2E_REAL_OWNER_PASSWORD for the optional platform owner created when SEED_OWNER_EMAIL is set.

const OWNER_PASSWORD = process.env.E2E_REAL_OWNER_PASSWORD ?? "";

test.beforeAll(() => {
  if (!PASSWORD) throw new Error("E2E_REAL_PASSWORD is required (seed password, see scripts/e2e-real.sh)");
});

test.beforeEach(() => resetAuthRateLimit());

// Landings observed against the seeded data (dashboardFor in apps/web/src/components/app/nav.ts).
const LANDINGS: { user: string; email: string; landsOn: string }[] = [
  { user: "copropietario de A", email: "dev-a@gestiaph.local", landsOn: "/residente" },
  { user: "copropietario de B", email: "dev-b@gestiaph.local", landsOn: "/residente" },
  { user: "staff de A", email: "dev-staff@gestiaph.local", landsOn: "/admin" },
  // Current behaviour, not a product decision: M53 (#494) put /documentos in the administracion group, which sorts
  // before consejo, and accountant has no HOME_GROUP. Before #494 the accountant landed on /consejo. Issue #612
  // tracks the decision on the intended landing.
  { user: "accountant de A (comportamiento actual, ver #612)", email: "dev-accountant@gestiaph.local", landsOn: "/documentos" },
];

for (const { user, email, landsOn } of LANDINGS) {
  test(`${user} entra y aterriza en ${landsOn}`, async ({ page }) => {
    await signIn(page, email);
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).toBe(landsOn);
  });
}

test("contraseña incorrecta: se queda en /entrar con el mensaje de error", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("Correo electrónico").fill("dev-a@gestiaph.local");
  await page.getByLabel("Contraseña").fill("clave-equivocada-real");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("No pudimos iniciar sesión");
  await expect.poll(() => new URL(page.url()).pathname).toBe("/entrar");
});

test("platform owner sin 2FA va primero a /cuenta/seguridad", async ({ page }) => {
  test.skip(!OWNER_PASSWORD, "E2E_REAL_OWNER_PASSWORD not set: the owner is created only when SEED_OWNER_EMAIL is set");
  await signIn(page, "owner-qa@gestiaph.local", OWNER_PASSWORD);
  await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).toBe("/cuenta/seguridad");
});
