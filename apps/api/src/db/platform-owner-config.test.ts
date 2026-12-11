import { describe, expect, test } from "bun:test";
import { PLATFORM_OWNER_EMAIL, resolvePlatformOwner } from "./platform-owner-config.ts";

describe("platform owner seed config", () => {
  test("missing password skips the owner, with no default password", () => {
    expect(resolvePlatformOwner({})).toEqual({ status: "missing" });
    expect(resolvePlatformOwner({ PLATFORM_OWNER_PASSWORD: "   " })).toEqual({ status: "missing" });
  });

  test("a short password is refused", () => {
    expect(() => resolvePlatformOwner({ PLATFORM_OWNER_PASSWORD: "curta" })).toThrow("pelo menos 12");
  });

  test("the owner e-mail is fixed and the password comes only from the variable", () => {
    const config = resolvePlatformOwner({ PLATFORM_OWNER_PASSWORD: "senha-de-teste-longa" });
    expect(config).toEqual({ status: "ready", email: PLATFORM_OWNER_EMAIL, password: "senha-de-teste-longa" });
    expect(PLATFORM_OWNER_EMAIL).toBe("jcafeitosa@icloud.com");
  });
});
