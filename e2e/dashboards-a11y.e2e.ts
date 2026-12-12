import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { mockApi } from "./support/api-mock";

const PLATFORM_COPROPERTIES = {
  country_code: "CO",
  coproperties: [
    {
      id: "00000000-0000-4000-8000-0000000000c1",
      display_name: "Conjunto Cedro",
      country_code: "CO",
      management_company_id: "00000000-0000-4000-8000-0000000000a1",
      created_at: "2026-01-01T00:00:00.000Z",
    },
    {
      id: "00000000-0000-4000-8000-0000000000c2",
      display_name: "Edificio Nogal",
      country_code: "CO",
      management_company_id: "00000000-0000-4000-8000-0000000000a1",
      created_at: "2026-01-02T00:00:00.000Z",
    },
  ],
};

test("el tablero de plataforma conserva sus métricas y pasa axe WCAG 2.1 AA", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  await mockApi(page, {
    account: { roles: [], platformOperator: true, twoFactorEnabled: true },
    authenticated: true,
  });
  await page.route(/\/v1\/platform\/coproperties\?/, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(PLATFORM_COPROPERTIES) }),
  );

  await page.goto("/plataforma");

  await expect(page.getByRole("heading", { level: 1, name: "Plataforma" })).toBeVisible();
  await expect.poll(() => consoleErrors).toEqual([]);
  await expect.poll(() => pageErrors).toEqual([]);
  await expect(page.getByText("Copropiedades", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Administradoras", { exact: true })).toBeVisible();
  await expect(page.getByText("Sesiones de soporte", { exact: true })).toBeVisible();
  await expect(page.getByRole("table").getByText("Conjunto Cedro", { exact: true })).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});
test("el tablero de administración reúne métricas, gráficos y tabla sin errores axe", async ({ page }) => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  await mockApi(page, {
    account: { roles: ["admin_ph"], platformOperator: false },
    authenticated: true,
  });
  await page.route(/\/v1\/pqrs(?:\?.*)?$/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: [
          {
            id: "pqrs-e2e",
            copropertyId: "00000000-0000-4000-8000-0000000000c1",
            radicado_number: 1,
            subject: "Solicitud de mantenimiento",
            type_code: "PQRS-PET",
            routed_to: "M5",
            status: "open",
            created_at: "2026-12-10T14:00:00.000Z",
          },
        ],
      }),
    }),
  );
  await page.route(/\/v1\/sac\/tickets(?:\?.*)?$/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: [
          {
            id: "sac-e2e",
            copropertyId: "00000000-0000-4000-8000-0000000000c1",
            tier: "L2",
            subject: "Consulta de servicio",
            status: "escalated",
          },
        ],
      }),
    }),
  );

  await page.goto("/admin");

  await expect(page.getByRole("heading", { level: 1, name: "Administración" })).toBeVisible();
  await expect(page.getByText("PQRS abiertas", { exact: true })).toBeVisible();
  await expect(page.getByText("PQRS radicadas por día", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tickets SAC por estado" })).toBeVisible();
  await expect(page.getByRole("table").getByText("Solicitud de mantenimiento", { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});
