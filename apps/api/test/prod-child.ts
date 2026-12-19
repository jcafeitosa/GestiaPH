// Probes the API in a child process with production env, for gates that read env.ts at import. The child gets a clean
// environment plus PRODUCTION_VARS, so the dev-auth flag and the bun test runtime marker never leak in.
// The child loads app.ts with a dynamic import on purpose: env.ts reads the environment at import time, so it must be
// evaluated inside the child with production vars, not in this test process.
import { resolve } from "node:path";

const apiRoot = resolve(import.meta.dir, "..");
const appModule = resolve(apiRoot, "src/app.ts");

// Everything the HTTP server needs in production (same set as src/env.test.ts).
export const PRODUCTION_VARS: Record<string, string> = {
  APP_ENV: "production",
  DATABASE_URL: "postgres://gestiaph:x@127.0.0.1:1/gestiaph",
  BETTER_AUTH_URL: "https://api.example.test",
  API_PUBLIC_URL: "https://api.example.test",
  BETTER_AUTH_SECRET: "production-secret-min-32-characters-long",
  WEB_ORIGIN: "https://app.example.test",
  PUBLIC_SITE_URL: "https://example.test",
  PUBLIC_APP_URL: "https://app.example.test",
  GMAIL_USER: "ops@example.test",
  GMAIL_APP_PASSWORD: "app-password",
  EMAIL_FROM: "ops@example.test",
};

export type ProbeRequest = { method?: string; path: string; headers?: Record<string, string> };
export type ProbeResponse = { status: number; body: string; headers: Record<string, string> };

/** Sends each request (unauthenticated) to createApp() in a production child; returns status and body by name. */
export async function probeProductionApp<K extends string>(
  requests: Record<K, ProbeRequest>,
  overrides: Record<string, string> = {},
): Promise<Record<K, ProbeResponse>> {
  const script = `
const { createApp } = await import(${JSON.stringify(appModule)});
const app = createApp();
const out = {};
for (const [name, { method = "GET", path, headers }] of Object.entries(${JSON.stringify(requests)})) {
  const res = await app.handle(new Request("http://localhost" + path, { method, headers }));
  const picked = {};
  for (const h of ["content-type", "x-content-type-options", "x-frame-options", "referrer-policy", "strict-transport-security", "x-request-id"]) {
    const v = res.headers.get(h);
    if (v !== null) picked[h] = v;
  }
  out[name] = { status: res.status, body: await res.text(), headers: picked };
}
console.log(JSON.stringify(out));
`;
  const proc = Bun.spawn([process.execPath, "--no-env-file", "-e", script], {
    cwd: apiRoot,
    env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ...PRODUCTION_VARS, ...overrides },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (exitCode !== 0) throw new Error(`production probe exited ${exitCode}: ${stderr}`);
  return JSON.parse(stdout.trim()) as Record<K, ProbeResponse>;
}
