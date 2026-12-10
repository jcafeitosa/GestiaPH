import { expect, test, type Page } from "@playwright/test";
import {
  blockExternalRequests,
  E2E_EMAIL,
  E2E_PASSWORD,
  mockApi,
  type MockAccount,
} from "./support/api-mock";

async function submitLogin(page: Page, password: string): Promise<void> {
  await page.getByLabel("Correo electrónico").fill(E2E_EMAIL);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

const ADMIN: MockAccount = { roles: ["admin_ph"] };

// Each `next` payload is written raw into the query string, so the browser's own decoding of
// %2F, %0d%0a and friends is part of what is tested. None may leave the app origin.
const REDIRECT_MATRIX: { payload: string; landsOn: string }[] = [
  { payload: "//evil.com", landsOn: "/admin" },
  { payload: "/\\evil.com", landsOn: "/admin" },
  { payload: "https://evil.com", landsOn: "/admin" },
  { payload: "javascript:alert(1)", landsOn: "/admin" },
  { payload: "/%2F%2Fevil.com", landsOn: "/admin" },
  { payload: "/%0d%0a/evil", landsOn: "/admin" },
];

test.describe("open redirect en /entrar?next=", () => {
  for (const { payload, landsOn } of REDIRECT_MATRIX) {
    test(`next=${payload} no sale del origen de la app`, async ({ page, baseURL }) => {
      await mockApi(page, { account: ADMIN });
      const attempted = await blockExternalRequests(page);

      await page.goto(`/entrar?next=${payload}`);
      await submitLogin(page, E2E_PASSWORD);

      await expect.poll(() => new URL(page.url()).pathname).toBe(landsOn);
      expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin);
      expect(attempted).toEqual([]);
    });
  }

  test("next=/admin/reservas válido se respeta tras el login", async ({ page, baseURL }) => {
    await mockApi(page, { account: ADMIN });
    const attempted = await blockExternalRequests(page);

    await page.goto("/entrar?next=/admin/reservas");
    await submitLogin(page, E2E_PASSWORD);

    await expect.poll(() => new URL(page.url()).pathname).toBe("/admin/reservas");
    expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin);
    expect(attempted).toEqual([]);
  });
});

test.describe("deep link anónimo", () => {
  test("/admin/reservas pasa por /entrar?next=%2Fadmin%2Freservas y tras el login aterriza allí", async ({ page }) => {
    await mockApi(page, { account: ADMIN });
    const attempted = await blockExternalRequests(page);

    await page.goto("/admin/reservas");
    await expect.poll(() => {
      const url = new URL(page.url());
      return url.pathname + url.search;
    }).toBe("/entrar?next=%2Fadmin%2Freservas");

    await submitLogin(page, E2E_PASSWORD);

    await expect.poll(() => new URL(page.url()).pathname).toBe("/admin/reservas");
    expect(attempted).toEqual([]);
  });
});

test("contraseña incorrecta muestra un alert", async ({ page }) => {
  await mockApi(page, { account: ADMIN });

  await page.goto("/entrar");
  await submitLogin(page, "clave-equivocada");

  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(alert).toContainText("No pudimos iniciar sesión");
  await expect.poll(() => new URL(page.url()).pathname).toBe("/entrar");
});

// Landing after the single login, with `next` absent: "/" resolves to the role's dashboard.
const LANDINGS: { role: string; account: MockAccount; landsOn: string }[] = [
  { role: "porteria", account: { roles: ["porteria"] }, landsOn: "/porteria" },
  { role: "copropietario", account: { roles: ["copropietario"] }, landsOn: "/residente" },
  { role: "admin_ph", account: { roles: ["admin_ph"] }, landsOn: "/admin" },
  {
    role: "platform_operator (con membresía, 2FA activo)",
    account: { roles: ["admin_ph"], platformOperator: true, twoFactorEnabled: true },
    landsOn: "/plataforma",
  },
];

test.describe("aterrizaje por rol tras el login", () => {
  for (const { role, account, landsOn } of LANDINGS) {
    test(`${role} aterriza en ${landsOn}`, async ({ page }) => {
      await mockApi(page, { account });

      await page.goto("/entrar");
      await submitLogin(page, E2E_PASSWORD);

      await expect.poll(() => new URL(page.url()).pathname).toBe(landsOn);
    });
  }

  test("platform_operator sin 2FA va primero a /cuenta/seguridad", async ({ page }) => {
    await mockApi(page, {
      account: { roles: ["admin_ph"], platformOperator: true, twoFactorEnabled: false },
    });

    await page.goto("/entrar");
    await submitLogin(page, E2E_PASSWORD);

    await expect.poll(() => new URL(page.url()).pathname).toBe("/cuenta/seguridad");
  });

  // CEO decision 2026-12-10 (HomePage.tsx): an operator lands on plataforma with no membership.
  test("platform_operator sin membresía aterriza en /plataforma", async ({ page }) => {
    await mockApi(page, { account: { roles: [], platformOperator: true, twoFactorEnabled: true } });

    await page.goto("/entrar");
    await submitLogin(page, E2E_PASSWORD);

    await expect.poll(() => new URL(page.url()).pathname).toBe("/plataforma");
  });
});
