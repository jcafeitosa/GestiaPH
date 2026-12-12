import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("public marketing pages", () => {
  test("landing page presents the public site without WCAG A/AA violations", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(/GestiaPH/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es-CO");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    expect(results.violations).toEqual([]);
  });

  test("pilot request form is usable and has no WCAG A/AA violations", async ({ page }) => {
    await page.route("**/v1/public/pilot-leads", (route) =>
      route.fulfill({ status: 202, contentType: "application/json", body: "{}" }),
    );
    await page.goto("/#piloto");

    const form = page.locator("#piloto-form");
    await expect(form).toBeVisible();
    await expect(page.getByLabel("Nombre completo")).toBeVisible();
    await expect(page.getByLabel("Correo electrónico")).toBeVisible();
    await expect(page.getByLabel("Administradora o conjunto")).toBeVisible();
    await expect(page.getByLabel("Número de copropiedades")).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    expect(results.violations).toEqual([]);

    await page.getByLabel("Nombre completo").fill("María Administradora");
    await page.getByLabel("Correo electrónico").fill("maria@example.co");
    await page.getByLabel("Administradora o conjunto").fill("Conjunto Central");
    await page.getByLabel("Número de copropiedades").fill("2");
    await page.getByLabel(/Autorizo a GestiaPH/).check();
    await form.getByRole("button", { name: "Solicitar piloto" }).click();

    await expect(page.getByText("Recibimos su solicitud. Le escribiremos para coordinar el piloto.")).toBeVisible();
  });
});
