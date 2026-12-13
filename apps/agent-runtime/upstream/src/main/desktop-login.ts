import { randomBytes, timingSafeEqual } from "node:crypto";
import { rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { app, net, shell } from "electron";
import { centralAuthApiUrl, safeStorageCipher } from "./account-service-access";

const PENDING_TTL_MS = 10 * 60_000;
const SESSION_FILE = "gestiaph-session.bin";

let pending: { state: string; expiresAt: number } | null = null;

function webUrl(): string {
  const value = process.env.GESTIAPH_WEB_URL;
  if (value) return value.replace(/\/+$/u, "");
  if (app.isPackaged) throw new Error("GESTIAPH_WEB_URL is required in packaged builds");
  return "http://localhost:5174";
}

function sameState(expected: string, received: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function startDesktopLogin(): Promise<void> {
  const state = randomBytes(32).toString("base64url");
  pending = { state, expiresAt: Date.now() + PENDING_TTL_MS };
  const url = new URL("/desktop-login", webUrl());
  url.searchParams.set("state", state);
  await shell.openExternal(url.href);
}

export async function completeDesktopLogin(input: { code: string; state: string }): Promise<void> {
  const current = pending;
  pending = null;
  if (!current || current.expiresAt < Date.now() || !sameState(current.state, input.state)) {
    throw new Error("desktop login state does not match a pending request");
  }
  const response = await net.fetch(new URL("/api/auth/one-time-token/verify", centralAuthApiUrl()).toString(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token: input.code }),
    credentials: "omit",
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`one-time token verify failed with status ${response.status}`);
  const body = (await response.json()) as { session?: { token?: unknown } };
  const sessionToken = body.session?.token;
  if (typeof sessionToken !== "string" || sessionToken.length === 0) {
    throw new Error("one-time token verify returned no session token");
  }
  const cipher = safeStorageCipher("error.app.macSecureStorageUnavailable");
  if (!cipher.canPersist()) throw new Error("secure storage is unavailable; session not stored");
  const path = join(app.getPath("userData"), SESSION_FILE);
  await writeFile(`${path}.tmp`, cipher.encrypt(sessionToken), { mode: 0o600 });
  await rename(`${path}.tmp`, path);
}
