// M62 administrator acceptance helpers (#301) without a database: token hashing and the evidence hash.
import { createHash } from "node:crypto";
import { describe, expect, test } from "bun:test";
import { acceptancePayloadHash, hashAdminInvitationToken, newAdminInvitationToken } from "./admin-acceptance.ts";

describe("admin acceptance evidence", () => {
  test("the invitation token hash is SHA-256 and only the hash is stored", () => {
    expect(hashAdminInvitationToken("abc")).toBe(createHash("sha256").update("abc").digest("hex"));
    const { token, tokenHash } = newAdminInvitationToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(tokenHash).toBe(hashAdminInvitationToken(token));
  });

  test("two tokens differ", () => {
    expect(newAdminInvitationToken().tokenHash).not.toBe(newAdminInvitationToken().tokenHash);
  });

  test("the payload hash binds every evidence field", () => {
    const base = {
      tokenHash: "a".repeat(64),
      userId: "user-1",
      email: "admin@example.co",
      termsVersion: "2026-12-14",
      dpaVersion: "2026-12-14",
      ip: "200.1.2.3",
      userAgent: "test-agent",
    };
    const hash = acceptancePayloadHash(base);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(acceptancePayloadHash({ ...base, ip: "200.1.2.4" })).not.toBe(hash);
    expect(acceptancePayloadHash({ ...base, termsVersion: "2025-01-01" })).not.toBe(hash);
    expect(acceptancePayloadHash({ ...base })).toBe(hash);
  });
});
