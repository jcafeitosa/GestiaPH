import type { Page, Route } from "@playwright/test";

/**
 * Deterministic stand-in for the API. Everything apps/web asks for under /api/auth (Better Auth)
 * and /v1 (session, memberships) is answered here; anything else under those prefixes gets a
 * 404 so a missed mock shows up as a failure instead of hitting the Vite proxy (no API runs in E2E).
 */

export const E2E_PASSWORD = "clave-e2e-correcta";
export const E2E_EMAIL = "e2e@example.test";
export const E2E_COPROPERTY_ID = "00000000-0000-4000-8000-0000000000c1";
export const E2E_MANAGEMENT_ID = "00000000-0000-4000-8000-0000000000a1";

export type MockAccount = {
  /** Copropiedad roles held in E2E_COPROPERTY_ID. Empty means no membership. */
  roles: string[];
  platformOperator?: boolean;
  twoFactorEnabled?: boolean;
};

type Options = {
  /** Account that the sign-in endpoint accepts (with E2E_PASSWORD). Null means nobody can sign in. */
  account: MockAccount | null;
  /** Starts with a valid Better Auth session when the route under test requires authentication. */
  authenticated?: boolean;
};

const GET_SESSION = /\/api\/auth\/get-session(\?.*)?$/;
const SIGN_IN_EMAIL = /\/api\/auth\/sign-in\/email(\?.*)?$/;
const MEMBERSHIPS = /\/v1\/session\/memberships(\?.*)?$/;
const ACTIVE_COPROPERTY = /\/v1\/session\/active-coproperty(\?.*)?$/;

function json(route: Route, status: number, body: unknown): Promise<void> {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: body === null ? "null" : JSON.stringify(body),
  });
}

/**
 * Installs the auth and session mocks on `page`. Sign-in flips a flag so the next
 * get-session call reports a live session, the same way the real server would.
 * Call before the first navigation.
 */
export async function mockApi(page: Page, { account, authenticated = false }: Options): Promise<{ signedIn: () => boolean }> {
  let signedIn = authenticated;
  const user = {
    id: "00000000-0000-4000-8000-0000000000b1",
    email: E2E_EMAIL,
    name: "Usuaria E2E",
    emailVerified: true,
    image: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  // Fallbacks first: Playwright matches the most recently registered route first.
  await page.route(/\/api\/auth\//, (route) => json(route, 404, { code: "E2E_NOT_MOCKED", message: "Not mocked" }));
  await page.route(/\/v1\//, (route) => json(route, 404, { error: "not_mocked" }));

  await page.route(GET_SESSION, (route) => {
    if (!signedIn || !account) return json(route, 200, null);
    return json(route, 200, {
      session: {
        id: "e2e-session",
        userId: user.id,
        token: "e2e-session-token",
        expiresAt: "2030-01-01T00:00:00.000Z",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      user,
    });
  });

  await page.route(SIGN_IN_EMAIL, (route) => {
    const body = route.request().postDataJSON() as { email?: string; password?: string };
    if (account && body.email === E2E_EMAIL && body.password === E2E_PASSWORD) {
      signedIn = true;
      return json(route, 200, { redirect: false, token: "e2e-session-token", url: null, user });
    }
    return json(route, 401, { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" });
  });

  await page.route(MEMBERSHIPS, (route) => {
    if (!account) return json(route, 401, { error: "unauthorized" });
    const memberships = account.roles.length
      ? [
          {
            coproperty_id: E2E_COPROPERTY_ID,
            management_company_id: E2E_MANAGEMENT_ID,
            status: "ACTIVE",
            roles: account.roles,
            coproperty_name: "Conjunto E2E",
          },
        ]
      : [];
    return json(route, 200, {
      memberships,
      platform_roles: account.platformOperator ? ["platform_operator"] : [],
      two_factor_enabled: account.twoFactorEnabled ?? false,
    });
  });

  await page.route(ACTIVE_COPROPERTY, (route) =>
    json(route, 200, { coproperty_id: E2E_COPROPERTY_ID }),
  );

  return { signedIn: () => signedIn };
}

/**
 * Aborts every request that leaves the app origin and records its URL. Used by the redirect
 * tests: a successful open redirect would show up here as a request to the attacker host.
 */
export async function blockExternalRequests(page: Page): Promise<string[]> {
  const attempted: string[] = [];
  await page.route(/^https?:\/\/(?!127\.0\.0\.1[:/]|localhost[:/])/, (route) => {
    attempted.push(route.request().url());
    return route.abort();
  });
  return attempted;
}
