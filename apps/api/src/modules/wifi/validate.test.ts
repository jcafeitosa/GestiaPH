// M70 §4.1: validação das credenciais de hotspot do residente.
import { describe, expect, test } from "bun:test";
import { parseCredentialInput, validateResidentPassword } from "./validate.ts";

describe("parseCredentialInput", () => {
  test("accepts a valid username and password and lowercases the username", () => {
    const r = parseCredentialInput({ username: " Maria.Lopez-101 ", password: "correct horse 42" });
    expect(r).toEqual({ ok: true, value: { username: "maria.lopez-101", password: "correct horse 42" } });
  });

  test("rejects usernames outside 3 to 32 chars of the allowed set", () => {
    expect(parseCredentialInput({ username: "ab", password: "correct horse 42" })).toEqual({ ok: false, field: "username" });
    expect(parseCredentialInput({ username: "a b c", password: "correct horse 42" })).toEqual({ ok: false, field: "username" });
    expect(parseCredentialInput({ username: "x".repeat(33), password: "correct horse 42" })).toEqual({ ok: false, field: "username" });
  });

  test("RF-180: the guest login `gest` is reserved and never a resident credential", () => {
    expect(parseCredentialInput({ username: "gest", password: "correct horse 42" })).toEqual({ ok: false, field: "username" });
    expect(parseCredentialInput({ username: " GEST ", password: "correct horse 42" })).toEqual({ ok: false, field: "username" });
  });

  test("rejects a password shorter than 12 characters", () => {
    expect(parseCredentialInput({ username: "maria", password: "short-1234" })).toEqual({ ok: false, field: "password" });
  });
});

describe("validateResidentPassword", () => {
  test("rejects surrounding whitespace and common passwords", () => {
    expect(validateResidentPassword(" correct horse 42")).toBe(false);
    expect(validateResidentPassword("password1234")).toBe(false);
  });

  test("rejects non-string and over-long values", () => {
    expect(validateResidentPassword(12345678901234)).toBe(false);
    expect(validateResidentPassword("x".repeat(129))).toBe(false);
  });
});
