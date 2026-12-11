import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";

// Shared by the real-backend specs. They run against the scratch database seeded by scripts/e2e-real.sh.

export const PASSWORD = process.env.E2E_REAL_PASSWORD ?? "";

/** Refuses any database that is not a scratch one, because the reset below deletes rows. */
function scratchDatabaseUrl(): string {
  const url = process.env.DATABASE_URL ?? "";
  if (!url) throw new Error("DATABASE_URL is required for the real-backend E2E");
  const name = new URL(url).pathname.replace(/^\//, "");
  const scratch = /_(e2e|scratch|qa)$/.test(name) || process.env.E2E_REAL_ALLOW_DB === "1";
  if (!scratch) {
    throw new Error(`refusing to reset rate_limit on "${name}": use a *_e2e, *_scratch or *_qa database (or E2E_REAL_ALLOW_DB=1)`);
  }
  return url;
}

/** The API limits sign-in to 5 attempts per 900 s per client; each test signs in, so reset the table first. */
export function resetAuthRateLimit(): void {
  execFileSync("psql", [scratchDatabaseUrl(), "-v", "ON_ERROR_STOP=1", "-c", "delete from rate_limit"], { stdio: "inherit" });
}

/** Signs in through the single entry and waits for the app to leave /entrar. 15 s: the first dashboard load is slow. */
export async function signIn(page: Page, email: string, password: string = PASSWORD): Promise<void> {
  await page.goto("/entrar");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).not.toBe("/entrar");
}
