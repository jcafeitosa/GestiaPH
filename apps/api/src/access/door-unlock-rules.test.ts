// Pure rules for POST /v1/access/doors/:id/unlock (M12 PR 1). No database.
import { describe, expect, test } from "bun:test";
import { DOOR_COMMAND_REQUESTED, DOOR_UNLOCK_ROLE, doorCommandStreamId, isUuid, MAX_UNLOCK_REASON_LENGTH, validateIdempotencyKey, validateUnlockInput } from "./door-unlock-rules.ts";
import { EVENT_TYPE_PATTERN } from "../events/event-store.ts";
import { Role, ROLE_LABEL_ES_CO } from "../auth/roles.ts";

describe("unlock role and event contract", () => {
  test("only supervisor_seguridad may unlock, and that id is a canonical role", () => {
    expect(DOOR_UNLOCK_ROLE).toBe("supervisor_seguridad");
    expect(Object.values(Role)).toContain(DOOR_UNLOCK_ROLE);
    expect(ROLE_LABEL_ES_CO.supervisor_seguridad).toBe("Supervisor de seguridad");
  });

  test("the recorded event type follows the <context>.<aggregate>.<fact>.v<n> convention", () => {
    expect(EVENT_TYPE_PATTERN.test(DOOR_COMMAND_REQUESTED)).toBe(true);
    expect(DOOR_COMMAND_REQUESTED).toBe("access.door_command.requested.v1");
  });
});

describe("validateIdempotencyKey", () => {
  test("missing or blank header is rejected as required", () => {
    expect(validateIdempotencyKey(null)).toEqual({ ok: false, error: "idempotency_key_required" });
    expect(validateIdempotencyKey("")).toEqual({ ok: false, error: "idempotency_key_required" });
    expect(validateIdempotencyKey("   ")).toEqual({ ok: false, error: "idempotency_key_required" });
  });

  test("UUIDs and token-like keys are accepted, trimmed", () => {
    expect(validateIdempotencyKey(" 3f1c2a9e-0d4b-4c7a-9b1e-7a2d5f6e8c90 ")).toEqual({
      ok: true,
      value: "3f1c2a9e-0d4b-4c7a-9b1e-7a2d5f6e8c90",
    });
    expect(validateIdempotencyKey("unlock.door_1:retry-2").ok).toBe(true);
  });

  test("keys with spaces, slashes or more than 128 characters are rejected", () => {
    expect(validateIdempotencyKey("a b").ok).toBe(false);
    expect(validateIdempotencyKey("a/b").ok).toBe(false);
    expect(validateIdempotencyKey("x".repeat(129)).ok).toBe(false);
    expect(validateIdempotencyKey("x".repeat(128)).ok).toBe(true);
  });
});

describe("validateUnlockInput", () => {
  test("a reason is mandatory (M12 RN-3)", () => {
    expect(validateUnlockInput({})).toEqual({ ok: false, error: "reason_required" });
    expect(validateUnlockInput({ reason: null })).toEqual({ ok: false, error: "reason_required" });
    expect(validateUnlockInput({ reason: "   " })).toEqual({ ok: false, error: "reason_required" });
  });

  test("reason must be a string within the length limit", () => {
    expect(validateUnlockInput({ reason: 7 })).toEqual({ ok: false, error: "invalid_reason" });
    expect(validateUnlockInput({ reason: "x".repeat(MAX_UNLOCK_REASON_LENGTH + 1) })).toEqual({
      ok: false,
      error: "invalid_reason",
    });
  });

  test("a valid body is trimmed", () => {
    expect(validateUnlockInput({ reason: "  Visitante sin tarjeta  " })).toEqual({
      ok: true,
      value: { reason: "Visitante sin tarjeta" },
    });
  });

  test("non-object bodies are invalid", () => {
    expect(validateUnlockInput(null)).toEqual({ ok: false, error: "invalid_body" });
    expect(validateUnlockInput(["reason"])).toEqual({ ok: false, error: "invalid_body" });
    expect(validateUnlockInput("reason")).toEqual({ ok: false, error: "invalid_body" });
  });
});

describe("doorCommandStreamId and isUuid", () => {
  test("the idempotency key is part of the stream id", () => {
    expect(doorCommandStreamId("abc-1")).toBe("access.door_command:abc-1");
  });

  test("isUuid accepts canonical UUIDs and rejects anything else", () => {
    expect(isUuid("3f1c2a9e-0d4b-4c7a-9b1e-7a2d5f6e8c90")).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid("3f1c2a9e0d4b4c7a9b1e7a2d5f6e8c90")).toBe(false);
    expect(isUuid("")).toBe(false);
  });
});
