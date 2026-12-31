import { test, expect } from "@playwright/test";

test("piloto mostra 30 días sem custo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Piloto de 30 días/ })).toBeVisible();
  await expect(
    page.getByText("El piloto dura 30 días y no tiene costo para las copropiedades que participen.")
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: /60 días sin costo/ })).not.toBeVisible();
});
