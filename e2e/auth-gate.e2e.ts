import { expect, test } from "@playwright/test";
import { mockApi } from "./support/api-mock";

// Anonymous visitors to any app route are sent to the single sign-in entry, with no session needed.
const APP_ROUTES = ["/admin", "/plataforma", "/consejo", "/residente"];

for (const route of APP_ROUTES) {
  test(`anónimo que visita ${route} termina en /entrar`, async ({ page }) => {
    await mockApi(page, { account: null });

    await page.goto(route);

    await expect.poll(() => new URL(page.url()).pathname).toBe("/entrar");
    await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeVisible();
  });
}
