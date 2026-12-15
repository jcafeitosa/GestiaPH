// env.ts validates at import, so each case runs in a child process. The child gets a clean environment (env -i style)
// plus the variables under test; --no-env-file keeps Bun from loading apps/api/.env.
import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";

const apiRoot = resolve(import.meta.dir, "..");
const envModule = resolve(import.meta.dir, "env.ts");

// Everything the HTTP server needs in production, so only the variable under test is missing in each case.
const PRODUCTION_VARS: Record<string, string> = {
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
  VENDOR_BID_SEAL_KEY: Buffer.alloc(32, 3).toString("base64"),
  // Throwaway test keys (32 bytes of base64), not real secrets.
  PORTERIA_DOC_MASTER_KEY: Buffer.alloc(32, 1).toString("base64"),
  WORKER_DOC_MASTER_KEY: Buffer.alloc(32, 2).toString("base64"),
  AI_AGENT_TOKEN_SECRET: "test-agent-token-secret-at-least-32-chars",
};

async function runChild(args: string[], vars: Record<string, string>) {
  const proc = Bun.spawn([process.execPath, "--no-env-file", ...args], {
    cwd: apiRoot,
    env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ...vars },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout: stdout.trim(), stderr, exitCode };
}
function expectRedactedFatalError(stderr: string) {
  const entry = stderr
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line) as Record<string, unknown>;
      } catch {
        return null;
      }
    })
    .find((record) => record?.msg === "uncaught_exception");
  expect(entry).toMatchObject({ msg: "uncaught_exception", error_name: "Error" });
  expect(entry?.error_message).toBeUndefined();
}


function loadEnv(vars: Record<string, string>) {
  return runChild(["-e", `await import(${JSON.stringify(envModule)}); console.log("LOADED");`], vars);
}

describe("APP_ENV and NODE_ENV resolution", () => {
  test("an invalid APP_ENV is refused and names the allowed values", async () => {
    const { exitCode, stderr } = await loadEnv({ APP_ENV: "staging" });
    expect(exitCode).not.toBe(0);
    expect(stderr).toContain("APP_ENV must be one of: development, production (got APP_ENV=staging)");
  });

  test("APP_ENV=test outside bun test is refused", async () => {
    const { exitCode, stderr } = await loadEnv({ APP_ENV: "test", NODE_ENV: "development" });
    expect(exitCode).not.toBe(0);
    expect(stderr).toContain("APP_ENV=test is reserved for bun test");
  });

  test("APP_ENV and NODE_ENV that disagree are refused", async () => {
    const { exitCode, stderr } = await loadEnv({ APP_ENV: "development", NODE_ENV: "production" });
    expect(exitCode).not.toBe(0);
    expect(stderr).toContain("APP_ENV=development conflicts with NODE_ENV=production");
  });

  test("NODE_ENV=test under a development APP_ENV is allowed (bun test)", async () => {
    const { exitCode, stdout } = await loadEnv({ APP_ENV: "development", NODE_ENV: "test" });
    expect(exitCode).toBe(0);
    expect(stdout).toBe("LOADED");
  });

  test("with APP_ENV unset, NODE_ENV is derived from APP_ENV", async () => {
    const script = `const { env } = await import(${JSON.stringify(envModule)}); console.log(env.NODE_ENV);`;
    const { exitCode, stdout } = await runChild(["-e", script], { APP_ENV: "development" });
    expect(exitCode).toBe(0);
    expect(stdout).toBe("development");
  });

  test("NODE_ENV=development without APP_ENV does not enable dev mode", async () => {
    const { exitCode, stderr } = await loadEnv({ NODE_ENV: "development", GESTIAPH_E0_DEV_AUTH: "1" });
    expect(exitCode).not.toBe(0);
    expect(stderr).toContain("got NODE_ENV=production");
  });

  test("with APP_ENV and NODE_ENV unset, production is assumed and DEV_AUTH is refused", async () => {
    const { exitCode, stderr } = await loadEnv({ GESTIAPH_E0_DEV_AUTH: "1" });
    expect(exitCode).not.toBe(0);
    expect(stderr).toContain("GESTIAPH_E0_DEV_AUTH=1 requires NODE_ENV=development or test (got NODE_ENV=production)");
  });
});

describe("production boundaries", () => {
  test("GESTIAPH_E0_DEV_AUTH=1 is refused in production at import", async () => {
    const { exitCode, stderr } = await loadEnv({ ...PRODUCTION_VARS, GESTIAPH_E0_DEV_AUTH: "1" });
    expect(exitCode).not.toBe(0);
    expect(stderr).toContain("GESTIAPH_E0_DEV_AUTH=1 requires NODE_ENV=development or test");
  });

  test("the HTTP server refuses to boot without WEB_ORIGIN in production", async () => {
    const vars = { ...PRODUCTION_VARS };
    delete vars.WEB_ORIGIN;
    const { exitCode, stderr } = await runChild(["src/index.ts"], vars);
    expect(exitCode).not.toBe(0);
    expectRedactedFatalError(stderr);
  });

  test("the HTTP server refuses a localhost public origin in production", async () => {
    const vars = { ...PRODUCTION_VARS, WEB_ORIGIN: "http://localhost:8080" };
    const { exitCode, stderr } = await runChild(["src/index.ts"], vars);
    expect(exitCode).not.toBe(0);
    expectRedactedFatalError(stderr);
  });

  test("the HTTP server refuses a BETTER_AUTH_URL with a path in production", async () => {
    const vars = { ...PRODUCTION_VARS, BETTER_AUTH_URL: "https://app.example.test/api/auth" };
    const { exitCode, stderr } = await runChild(["src/index.ts"], vars);
    expect(exitCode).not.toBe(0);
    expectRedactedFatalError(stderr);
  });

  test("the HTTP server refuses a non-URL public origin in production", async () => {
    const vars = { ...PRODUCTION_VARS, PUBLIC_APP_URL: "app.example.test" };
    const { exitCode, stderr } = await runChild(["src/index.ts"], vars);
    expect(exitCode).not.toBe(0);
    expectRedactedFatalError(stderr);
  });

  test("the HTTP server refuses to boot without a document master key in production", async () => {
    for (const name of ["PORTERIA_DOC_MASTER_KEY", "WORKER_DOC_MASTER_KEY"]) {
      const vars = { ...PRODUCTION_VARS };
      delete vars[name];
      const { exitCode, stderr } = await runChild(["src/index.ts"], vars);
      expect(exitCode).not.toBe(0);
      expectRedactedFatalError(stderr);
    }
  });

  test("a document master key must be 32 bytes of base64, and never echoed", async () => {
    const vars = { ...PRODUCTION_VARS, WORKER_DOC_MASTER_KEY: "too-short-secret" };
    const { exitCode, stderr } = await runChild(["src/index.ts"], vars);
    expect(exitCode).not.toBe(0);
    expectRedactedFatalError(stderr);
    expect(stderr).not.toContain("too-short-secret");
  });

  test("the two document master keys must differ", async () => {
    const same = Buffer.alloc(32, 3).toString("base64");
    const vars = { ...PRODUCTION_VARS, PORTERIA_DOC_MASTER_KEY: same, WORKER_DOC_MASTER_KEY: same };
    const { exitCode, stderr } = await runChild(["src/index.ts"], vars);
    expect(exitCode).not.toBe(0);
    expectRedactedFatalError(stderr);
  });

  test("DB tooling loads in production without WEB_ORIGIN or any HTTP variable", async () => {
    const { exitCode, stdout } = await loadEnv({
      APP_ENV: "production",
      DATABASE_URL: "postgres://gestiaph:x@127.0.0.1:1/gestiaph",
    });
    expect(exitCode).toBe(0);
    expect(stdout).toBe("LOADED");
  });
});

describe("development boot refuses non-local origins (#454)", () => {
  const boot = (vars: Record<string, string>) =>
    runChild(
      ["-e", `const { assertServerEnv } = await import(${JSON.stringify(envModule)}); assertServerEnv(); console.log("BOOTED");`],
      { APP_ENV: "development", ...vars },
    );

  test("a public WEB_ORIGIN in development is refused and names the variable", async () => {
    const { exitCode, stderr } = await boot({ WEB_ORIGIN: "https://app.example.test" });
    expect(exitCode).not.toBe(0);
    expect(stderr).toContain("WEB_ORIGIN must point to a local host in development");
  });

  test("a public API_PUBLIC_URL in development is refused and names the variable", async () => {
    const { exitCode, stderr } = await boot({ API_PUBLIC_URL: "https://api.example.test" });
    expect(exitCode).not.toBe(0);
    expect(stderr).toContain("API_PUBLIC_URL must point to a local host in development");
  });

  test("localhost origins boot in development", async () => {
    const { exitCode, stdout } = await boot({
      WEB_ORIGIN: "http://localhost:8080",
      API_PUBLIC_URL: "http://127.0.0.1:3000",
    });
    expect(exitCode).toBe(0);
    expect(stdout).toBe("BOOTED");
  });

  test.each(["BETTER_AUTH_URL", "PUBLIC_SITE_URL", "PUBLIC_APP_URL"])(
    "a public %s in development is refused and names the variable",
    async (name) => {
      const { exitCode, stderr } = await boot({ [name]: "https://public.example.test" });
      expect(exitCode).not.toBe(0);
      expect(stderr).toContain(`${name} must point to a local host in development`);
    },
  );

  test("bun test stays exempt: APP_ENV=development with NODE_ENV=test boots with example.test origins", async () => {
    const { exitCode, stdout } = await boot({
      NODE_ENV: "test",
      WEB_ORIGIN: "https://app.example.test",
      BETTER_AUTH_URL: "https://api.example.test",
    });
    expect(exitCode).toBe(0);
    expect(stdout).toBe("BOOTED");
  });
});

describe("M43 sealed bids: the master key is required outside development and test", () => {
  test("production boots only with VENDOR_BID_SEAL_KEY (fail closed at startup)", async () => {
    const { VENDOR_BID_SEAL_KEY: _omitted, ...withoutKey } = PRODUCTION_VARS;
    const { exitCode, stderr } = await runChild(["src/index.ts"], withoutKey);
    expect(exitCode).not.toBe(0);
    expectRedactedFatalError(stderr);
  });
});

describe("Wi-Fi guest master keys (RF-180): validated if set, versioned, never echoed", () => {
  const runAssert = (vars: Record<string, string>) =>
    runChild(
      [
        "-e",
        `const { assertWifiGuestMasterKeys } = await import(${JSON.stringify(envModule)}); assertWifiGuestMasterKeys(process.env); console.log("OK");`,
      ],
      vars,
    );

  test("absent keys are fine (guest feature opt-in, widget answers 503)", async () => {
    const { exitCode, stdout } = await runAssert({});
    expect(exitCode).toBe(0);
    expect(stdout).toBe("OK");
  });

  test("a short current or previous key fails fast without echoing the value", async () => {
    const cases: Array<Record<string, string>> = [
      { WIFI_GUEST_MASTER_KEY: "too-short-secret" },
      { WIFI_GUEST_MASTER_KEY_PREVIOUS: "too-short-secret" },
    ];
    for (const vars of cases) {
      const { exitCode, stderr } = await runAssert(vars);
      expect(exitCode).not.toBe(0);
      expect(stderr).toContain("must be at least 32 characters");
      expect(stderr).not.toContain("too-short-secret");
    }
  });

  test("malformed key versions fail fast; well-formed keys and versions pass", async () => {
    const bad = await runAssert({ WIFI_GUEST_MASTER_KEY_VERSION: "soon" });
    expect(bad.exitCode).not.toBe(0);
    expect(bad.stderr).toContain("WIFI_GUEST_MASTER_KEY_VERSION");

    const good = await runAssert({
      WIFI_GUEST_MASTER_KEY: "guest-master-key-at-least-32-characters",
      WIFI_GUEST_MASTER_KEY_VERSION: "2",
      WIFI_GUEST_MASTER_KEY_PREVIOUS: "previous-master-key-at-least-32-chars",
      WIFI_GUEST_MASTER_KEY_PREVIOUS_VERSION: "0",
    });
    expect(good.exitCode).toBe(0);
    expect(good.stdout).toBe("OK");
  });
});

describe("SHUTDOWN_TIMEOUT_MS", () => {
  const readTimeout = (vars: Record<string, string>) =>
    runChild(["-e", `const { env } = await import(${JSON.stringify(envModule)}); console.log(env.SHUTDOWN_TIMEOUT_MS);`], vars);

  test("defaults to 25000 ms when unset", async () => {
    const { exitCode, stdout } = await readTimeout({});
    expect(exitCode).toBe(0);
    expect(stdout).toBe("25000");
  });

  test("accepts a positive integer", async () => {
    const { exitCode, stdout } = await readTimeout({ SHUTDOWN_TIMEOUT_MS: "5000" });
    expect(exitCode).toBe(0);
    expect(stdout).toBe("5000");
  });

  test("refuses zero, negative, fractional and non-numeric values", async () => {
    for (const bad of ["0", "-1", "2.5", "soon"]) {
      const { exitCode, stderr } = await readTimeout({ SHUTDOWN_TIMEOUT_MS: bad });
      expect(exitCode).not.toBe(0);
      expect(stderr).toContain("SHUTDOWN_TIMEOUT_MS must be a positive integer number of milliseconds");
    }
  });
});
