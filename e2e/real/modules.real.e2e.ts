import { expect, test } from "@playwright/test";
import { PASSWORD, resetAuthRateLimit, signIn } from "./helpers";

// Module pages in main, per role, against the real API and seeded tenant A (apps/api/src/db/seed.ts). Each journey
// opens a page, waits for the endpoint that page calls (a GET that must answer 2xx), checks the page's own level-1
// heading, and checks that no alert is shown once the page has settled.

test.beforeAll(() => {
  if (!PASSWORD) throw new Error("E2E_REAL_PASSWORD is required (seed password, see scripts/e2e-real.sh)");
});

test.beforeEach(() => resetAuthRateLimit());

const JOURNEYS: { role: string; email: string; path: string; heading: string; endpoint: RegExp }[] = [
  { role: "staff", email: "dev-staff@gestiaph.local", path: "/admin/reservas", heading: "Reservas de zonas comunes", endpoint: /\/v1\/reservations(\?|$)/ },
  { role: "staff", email: "dev-staff@gestiaph.local", path: "/admin/tareas", heading: "Tareas operativas", endpoint: /\/v1\/workforce\/tasks(\?|$)/ },
  { role: "staff", email: "dev-staff@gestiaph.local", path: "/admin/planton", heading: "Contactos de plantón", endpoint: /\/v1\/oncall-contacts(\?|$)/ },
  { role: "accountant", email: "dev-accountant@gestiaph.local", path: "/consejo", heading: "Tablero del consejo", endpoint: /\/v1\/council\/dashboard-summary(\?|$)/ },
  { role: "accountant", email: "dev-accountant@gestiaph.local", path: "/consejo/aprobaciones", heading: "Aprobaciones", endpoint: /\/v1\/governance\/approvals(\?|$)/ },
  { role: "accountant", email: "dev-accountant@gestiaph.local", path: "/consejo/calendario", heading: "Obligaciones", endpoint: /\/v1\/obligations(\?|$)/ },
  { role: "accountant", email: "dev-accountant@gestiaph.local", path: "/consejo/rendicion", heading: "Rendición", endpoint: /\/v1\/governance\/rendicion-status(\?|$)/ },
];

for (const j of JOURNEYS) {
  test(`${j.role} abre ${j.path} con datos reales`, async ({ page }) => {
    await signIn(page, j.email);
    const answered = page.waitForResponse((r) => j.endpoint.test(r.url()) && r.request().method() === "GET", { timeout: 15_000 });
    await page.goto(j.path);
    const response = await answered;
    expect(response.status(), `${j.path} debe responder 2xx`).toBeLessThan(300);
    await expect(page.getByRole("heading", { level: 1, name: j.heading, exact: true })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
}

// The copropietario lands on /residente, which the layout loads from /v1/session/memberships.
test("copropietario abre /residente y ve su copropiedad", async ({ page }) => {
  await signIn(page, "dev-a@gestiaph.local");
  await page.goto("/residente");
  await expect(page.getByRole("heading", { level: 1, name: "Mi copropiedad", exact: true })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

// Denial: accountant is not a reservas role. The page must not fetch the reservations list nor show its heading.
// Current behaviour: the route renders blank (no heading, no alert, no 403 message). Issue #613 tracks the blank pages.
test("accountant no carga /admin/reservas: no pide la lista ni muestra el encabezado", async ({ page }) => {
  await signIn(page, "dev-accountant@gestiaph.local");
  const reservationCalls: string[] = [];
  page.on("request", (r) => { if (/\/v1\/reservations(\?|$)/.test(r.url())) reservationCalls.push(r.url()); });
  await page.goto("/admin/reservas");
  await page.waitForLoadState("networkidle");
  expect(reservationCalls).toEqual([]);
  await expect(page.getByRole("heading", { level: 1, name: "Reservas de zonas comunes", exact: true })).toHaveCount(0);
});
