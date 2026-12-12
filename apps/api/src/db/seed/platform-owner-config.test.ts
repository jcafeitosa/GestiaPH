import { describe, expect, test } from "bun:test";
import { PLATFORM_OWNER_NAME, resolvePlatformOwner } from "./platform-owner-config.ts";

const EMAIL = "owner.test@example.test";
const PASSWORD = "senha-de-teste-longa";

describe("platform owner seed config", () => {
  test("both unset means no owner, and no default is invented", () => {
    expect(resolvePlatformOwner({})).toEqual({ status: "not_configured" });
    expect(resolvePlatformOwner({ PLATFORM_OWNER_EMAIL: "  ", PLATFORM_OWNER_PASSWORD: "" })).toEqual({
      status: "not_configured",
    });
  });

  test("both set and valid returns the owner from the variables", () => {
    expect(resolvePlatformOwner({ PLATFORM_OWNER_EMAIL: EMAIL, PLATFORM_OWNER_PASSWORD: PASSWORD })).toEqual({
      status: "ready",
      email: EMAIL,
      password: PASSWORD,
    });
    expect(PLATFORM_OWNER_NAME).toBe("Owner GestiaPH");
  });

  test("only one of the two set is refused, and the error never echoes a value", () => {
    for (const source of [{ PLATFORM_OWNER_EMAIL: EMAIL }, { PLATFORM_OWNER_PASSWORD: PASSWORD }]) {
      let message = "";
      try {
        resolvePlatformOwner(source);
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain("must be set together");
      expect(message).not.toContain(EMAIL);
      expect(message).not.toContain(PASSWORD);
    }
  });

  test("a short password is refused without echoing it", () => {
    let message = "";
    try {
      resolvePlatformOwner({ PLATFORM_OWNER_EMAIL: EMAIL, PLATFORM_OWNER_PASSWORD: "curta" });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("at least 12 characters");
    expect(message).not.toContain("curta");
  });

  test("an invalid e-mail is refused without echoing it", () => {
    let message = "";
    try {
      resolvePlatformOwner({ PLATFORM_OWNER_EMAIL: "sem-arroba", PLATFORM_OWNER_PASSWORD: PASSWORD });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("not a valid e-mail");
    expect(message).not.toContain("sem-arroba");
  });
});
