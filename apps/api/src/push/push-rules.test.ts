// M65 push slice: subscription validation. Pure, no database.
import { describe, expect, test } from "bun:test";
import { isValidPushEndpoint, validatePushSubscription } from "./push-rules.ts";

const KEY_P256DH = "B".repeat(87);
const KEY_AUTH = "A".repeat(22);

describe("push endpoint", () => {
  test("only https endpoints are accepted", () => {
    expect(isValidPushEndpoint("https://push.example.test/send/abc")).toBe(true);
    expect(isValidPushEndpoint("http://push.example.test/send/abc")).toBe(false);
    expect(isValidPushEndpoint("not a url")).toBe(false);
    expect(isValidPushEndpoint("")).toBe(false);
  });
});

describe("push subscription body", () => {
  test("accepts a PushManager subscription JSON", () => {
    expect(
      validatePushSubscription({ endpoint: "https://push.example.test/x", keys: undefined, p256dh: KEY_P256DH, auth: KEY_AUTH }),
    ).toEqual({ ok: true, value: { endpoint: "https://push.example.test/x", p256dh: KEY_P256DH, auth: KEY_AUTH } });
  });

  test("rejects bad keys and a missing endpoint", () => {
    expect(validatePushSubscription({ endpoint: "https://push.example.test/x", p256dh: "short", auth: KEY_AUTH })).toMatchObject({
      ok: false,
      error: "invalid_keys",
    });
    expect(validatePushSubscription({ endpoint: "https://push.example.test/x", p256dh: KEY_P256DH, auth: "bad key!!" })).toMatchObject({
      ok: false,
      error: "invalid_keys",
    });
    expect(validatePushSubscription({ p256dh: KEY_P256DH, auth: KEY_AUTH })).toMatchObject({ ok: false, error: "invalid_endpoint" });
  });
});
