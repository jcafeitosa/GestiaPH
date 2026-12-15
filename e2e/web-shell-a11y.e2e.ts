import { expect, test } from "@playwright/test";
import { mockApi } from "./support/api-mock";

// RF-103 (#375): a client-side navigation names the new page in the document title and
// moves focus to the content landmark, so keyboard/screen-reader users are not left
// on the sidebar link they activated.
test("navegar en la app actualiza el título y mueve el foco al contenido", async ({ page }) => {
  await mockApi(page, {
    account: { roles: ["admin_ph"], platformOperator: false },
    authenticated: true,
  });

  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Administración" })).toBeVisible();
  const initialTitle = await page.title();
  expect(initialTitle).toContain("GestiaPH");

  await page.locator('a[href="/admin/reservas"]').first().click();

  await expect.poll(() => new URL(page.url()).pathname).toBe("/admin/reservas");
  await expect
    .poll(async () => page.title())
    .not.toBe(initialTitle);
  await expect.poll(async () => page.title()).toContain("GestiaPH");
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id ?? ""))
    .toBe("main-content");
});

// RF-108 (#380): the vendor invitation document carries noindex/nofollow and a
// no-referrer policy (nginx sends the same pair as headers for /proveedor/).
test("la invitación a proveedor no se indexa ni filtra referrer", async ({ page }) => {
  await mockApi(page, { account: null });

  await page.goto("/proveedor/invitacion");

  await expect
    .poll(() => page.locator('meta[name="robots"]').getAttribute("content"))
    .toBe("noindex, nofollow");
  await expect
    .poll(() => page.locator('meta[name="referrer"]').getAttribute("content"))
    .toBe("no-referrer");
});
