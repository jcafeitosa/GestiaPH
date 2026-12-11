import { expect, test, type Page } from "@playwright/test";

// Module pages in main, per role, against the real API and the seeded tenant A (apps/api/src/db/seed.ts).
// Each journey opens a page, waits for the endpoint the page calls, and checks that it answered 2xx, that the
// heading renders, and that no alert is shown. Credentials come from the environment (E2E_REAL_PASSWORD).

const PASSWORD = process.env.E2E_REAL_PASSWORD ?? "";

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto("/entrar");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect.poll(() => new URL(page.url()).pathname).not.toBe("/entrar");
}

// Resets the auth rate limit before each test, as login.real.e2e.ts does (5 sign-ins per 900 s per client).
test.beforeEach(async () => {
  const { execFileSync } = await import("node:child_process");
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required to reset the auth rate limit of the scratch database");
  execFileSync("psql", [url, "-v", "ON_ERROR_STOP=1", "-c", "delete from rate_limit"], { stdio: "ignore" });
});

test.beforeAll(() => {
  if (!PASSWORD) throw new Error("E2E_REAL_PASSWORD is required (seed password, see scripts/e2e-real.sh)");
});

// role, email, page, heading, endpoint the page must call successfully
const JOURNEYS: { role: string; email: string; path: string; heading: string; endpoint: RegExp }[] = [
  { role: "staff", email: "dev-staff@gestiaph.local", path: "/admin/reservas", heading: "Reservas de zonas comunes", endpoint: /\/v1\/reservations/ },
  { role: "staff", email: "dev-staff@gestiaph.local", path: "/admin/tareas", heading: "Tareas operativas", endpoint: /\/v1\/workforce\/tasks/ },
  { role: "staff", email: "dev-staff@gestiaph.local", path: "/admin/planton", heading: "Contactos de plantón", endpoint: /\/v1\/oncall-contacts/ },
  { role: "accountant", email: "dev-accountant@gestiaph.local", path: "/consejo", heading: "Tablero del consejo", endpoint: /\/v1\/council\/dashboard-summary/ },
  { role: "accountant", email: "dev-accountant@gestiaph.local", path: "/consejo/aprobaciones", heading: "Aprobaciones", endpoint: /\/v1\/governance\/approvals/ },
  { role: "accountant", email: "dev-accountant@gestiaph.local", path: "/consejo/calendario", heading: "Obligaciones", endpoint: /\/v1\/obligations/ },
  { role: "accountant", email: "dev-accountant@gestiaph.local", path: "/consejo/rendicion", heading: "Rendición", endpoint: /\/v1\/governance\/rendicion-status/ },
  { role: "copropietario", email: "dev-a@gestiaph.local", path: "/residente", heading: "Mi copropiedad", endpoint: /\/v1\/session\/memberships/ },
];

for (const j of JOURNEYS) {
  test(`${j.role} abre ${j.path} con datos reales`, async ({ page }) => {
    await signIn(page, j.email);
    const answered = page.waitForResponse((r) => j.endpoint.test(r.url()) && r.request().method() === "GET");
    await page.goto(j.path);
    const response = await answered;
    expect(response.status(), `${j.path} debe responder 2xx`).toBeLessThan(300);
    await expect(page.getByRole("heading", { name: j.heading }).first()).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
}
