import { describe, expect, test } from "bun:test";
import { normalizeBackupCode, signInOutcome } from "./sign-in-outcome.ts";

describe("signInOutcome", () => {
  test("403 means the email is not verified yet", () => {
    expect(signInOutcome({ error: { status: 403 } })).toEqual({ kind: "unverified" });
  });

  test("any other error stays on the generic message, never a session", () => {
    expect(signInOutcome({ error: { status: 401 } })).toEqual({ kind: "error" });
    expect(signInOutcome({ error: {} })).toEqual({ kind: "error" });
  });

  test("twoFactorRedirect sends the user to the challenge, not to the app", () => {
    expect(signInOutcome({ data: { twoFactorRedirect: true }, error: null })).toEqual({ kind: "second-factor" });
  });

  test("a truthy but non-true redirect flag does not skip the challenge", () => {
    expect(signInOutcome({ data: { twoFactorRedirect: "yes" }, error: null })).toEqual({ kind: "signed-in" });
  });

  test("plain success signs in", () => {
    expect(signInOutcome({ data: { user: {} }, error: null })).toEqual({ kind: "signed-in" });
  });
});

describe("normalizeBackupCode", () => {
  test("drops spaces and dashes and uppercases", () => {
    expect(normalizeBackupCode(" ab12-cd34 ")).toBe("AB12CD34");
  });
});
