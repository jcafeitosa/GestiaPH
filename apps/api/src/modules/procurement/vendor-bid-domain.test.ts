// M43 domain rules: token lifecycle (RN-1), single-use submission and dual opening (RN-4).
import { describe, expect, test } from "bun:test";
import {
  INVITATION_TTL_MS,
  canSubmitBid,
  checkBidOpening,
  checkInvitation,
  hashInvitationToken,
  isBidClosed,
  issueInvitationToken,
} from "./vendor-bid-domain.ts";

const now = new Date("2026-12-10T12:00:00Z");

describe("vendor invitation token", () => {
  test("issued token expires in 30 days and only its hash is derivable", () => {
    const issued = issueInvitationToken(now);
    expect(issued.expiresAt.getTime() - now.getTime()).toBe(INVITATION_TTL_MS);
    expect(issued.tokenHash).toBe(hashInvitationToken(issued.token));
    expect(issued.tokenHash).not.toContain(issued.token);
    expect(issued.token.length).toBeGreaterThanOrEqual(40);
  });

  test("two issued tokens never collide", () => {
    expect(issueInvitationToken(now).token).not.toBe(issueInvitationToken(now).token);
  });

  test("unknown, used and expired tokens are all reported as distinct states but map to the same caller-facing 404 in the handler", () => {
    expect(checkInvitation(null, now)).toBe("not_found");
    expect(checkInvitation({ expires_at: new Date(now.getTime() + 1000), used_at: now }, now)).toBe("used");
    expect(checkInvitation({ expires_at: new Date(now.getTime() - 1), used_at: null }, now)).toBe("expired");
    expect(checkInvitation({ expires_at: new Date(now.getTime() + 1000), used_at: null }, now)).toBe("ok");
  });

  test("expiry boundary is exclusive: a token expiring exactly now is expired", () => {
    expect(checkInvitation({ expires_at: now, used_at: null }, now)).toBe("expired");
  });
});

describe("bid submission", () => {
  test("a single-use open token can submit once; a used one cannot", () => {
    expect(canSubmitBid({ expires_at: new Date(now.getTime() + 1000), used_at: null }, now)).toBe(true);
    expect(canSubmitBid({ expires_at: new Date(now.getTime() + 1000), used_at: now }, now)).toBe(false);
    expect(canSubmitBid(null, now)).toBe(false);
  });
});

describe("bid opening (dual approval)", () => {
  test("two distinct consejo roles held by two distinct people may open", () => {
    expect(checkBidOpening("presidente_consejo", "secretario_consejo", "user-a", "user-b")).toEqual({ ok: true });
  });

  test("the same role twice is rejected", () => {
    expect(checkBidOpening("presidente_consejo", "presidente_consejo", "user-a", "user-b")).toEqual({
      ok: false,
      error: "dual_approval_required",
    });
  });

  test("one user holding both roles cannot open alone", () => {
    expect(checkBidOpening("presidente_consejo", "secretario_consejo", "user-a", "user-a")).toEqual({
      ok: false,
      error: "dual_approval_required",
    });
  });

  test("a missing user id cannot prove a second person", () => {
    expect(checkBidOpening("presidente_consejo", "secretario_consejo", "user-a", "")).toEqual({
      ok: false,
      error: "dual_approval_required",
    });
  });

  test("roles outside the consejo are rejected", () => {
    expect(checkBidOpening("presidente_consejo", "admin_ph", "user-a", "user-b")).toEqual({
      ok: false,
      error: "forbidden_role",
    });
    expect(checkBidOpening("agent", "secretario_consejo", "user-a", "user-b")).toEqual({
      ok: false,
      error: "forbidden_role",
    });
  });
});

describe("bid window closing (410 after closes_at)", () => {
  const closesAt = new Date("2026-12-31T23:00:00Z");

  test("the instant closes_at itself is still open; one millisecond later the window is closed", () => {
    expect(isBidClosed(closesAt, closesAt)).toBe(false);
    expect(isBidClosed(closesAt, new Date(closesAt.getTime() + 1))).toBe(true);
    expect(isBidClosed(closesAt, new Date(closesAt.getTime() - 1))).toBe(false);
  });
});
