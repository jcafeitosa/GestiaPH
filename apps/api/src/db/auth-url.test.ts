import { describe, expect, test } from "bun:test";
import { resolveAuthDatabaseUrl } from "./auth-url.ts";

const AUTH = "postgres://gestiaph_auth:x@db.test:5432/gestiaph";
const TEST_AUTH = "postgres://gestiaph_auth:y@127.0.0.1:5433/gestiaph_test";

describe("auth database URL (identity pool)", () => {
  test("production reads AUTH_DATABASE_URL", () => {
    expect(resolveAuthDatabaseUrl({ testRuntime: false, authUrl: AUTH, testAuthUrl: "" })).toBe(AUTH);
  });

  test("bun test reads TEST_AUTH_DATABASE_URL, not AUTH_DATABASE_URL", () => {
    expect(resolveAuthDatabaseUrl({ testRuntime: true, authUrl: AUTH, testAuthUrl: TEST_AUTH })).toBe(TEST_AUTH);
  });

  test("production without AUTH_DATABASE_URL fails explicitly and never falls back to the business pool", () => {
    expect(() => resolveAuthDatabaseUrl({ testRuntime: false, authUrl: "", testAuthUrl: TEST_AUTH })).toThrow(
      "AUTH_DATABASE_URL is not set: identity cannot authenticate without the gestiaph_auth pool",
    );
  });

  test("bun test without TEST_AUTH_DATABASE_URL fails explicitly, not on the business URL", () => {
    expect(() => resolveAuthDatabaseUrl({ testRuntime: true, authUrl: AUTH, testAuthUrl: "" })).toThrow(
      "TEST_AUTH_DATABASE_URL is not set",
    );
  });
});
