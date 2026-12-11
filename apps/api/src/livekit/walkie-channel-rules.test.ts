// M65 slice 10: walkie channel management rules. Pure, no database.
import { describe, expect, test } from "bun:test";
import { canManageChannels, MAX_CHANNEL_NAME_LENGTH, validateChannelInput } from "./walkie-channel-rules.ts";

describe("walkie channel input", () => {
  test("accepts a lowercase slug and trims the display name", () => {
    expect(validateChannelInput({ slug: "torre-2", displayName: "  Torre 2 " })).toEqual({
      ok: true,
      value: { slug: "torre-2", displayName: "Torre 2" },
    });
  });

  test("rejects bad slugs", () => {
    for (const slug of ["Torre", "2torre", "a", "torre_2", "torre 2", "x".repeat(41)]) {
      expect(validateChannelInput({ slug, displayName: "Canal" })).toEqual({ ok: false, error: "invalid_slug" });
    }
  });

  test("rejects an empty or overlong display name", () => {
    expect(validateChannelInput({ slug: "torre", displayName: "   " })).toEqual({ ok: false, error: "invalid_display_name" });
    expect(validateChannelInput({ slug: "torre", displayName: "x".repeat(MAX_CHANNEL_NAME_LENGTH + 1) })).toEqual({
      ok: false,
      error: "invalid_display_name",
    });
    expect(validateChannelInput(null)).toEqual({ ok: false, error: "invalid_body" });
  });
});

describe("walkie channel management role", () => {
  test("only admin_ph manages channels", () => {
    expect(canManageChannels(["admin_ph"])).toBe(true);
    expect(canManageChannels(["staff", "porteria"])).toBe(false);
  });
});
