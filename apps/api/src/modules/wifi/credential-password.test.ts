// M70 §4.1: a senha de residente é guardada como bcrypt e nunca em claro.
import { describe, expect, test } from "bun:test";
import { hashResidentPassword, verifyResidentPassword } from "./credential-password.ts";

describe("resident credential hashing", () => {
  test("stores a bcrypt hash that is not the plaintext and verifies only the right password", async () => {
    const password = "correct horse 42";
    const hash = await hashResidentPassword(password);
    expect(hash).not.toContain(password);
    expect(hash.startsWith("$2")).toBe(true);
    expect(await verifyResidentPassword(password, hash)).toBe(true);
    expect(await verifyResidentPassword("wrong horse 42!", hash)).toBe(false);
  });
});
