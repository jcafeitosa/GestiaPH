// M3 portería rules as pure functions. Each test fails with a plausible defect if the rule is removed or inverted.
// Times are relative to `now` so no test depends on the calendar date.
import { describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import {
  VISIT_POLICY,
  BIOMETRICS_ENABLED,
  canPreAuthorize,
  canRegisterEntry,
  checkAccessCodeRedeem,
  checkAccessCodeTtl,
  checkAuthorizationWindow,
  checkBiometricEnrolment,
  checkBlock,
  checkClientEventId,
  checkEntry,
  checkReason,
  checkVisitTransition,
  checkWalkInIdentity,
  statusAt,
  walkInIdempotencyKey,
} from "./visitor-policy.ts";

const H = 60 * 60 * 1000;
const now = new Date();
const at = (ms: number) => new Date(now.getTime() + ms);

describe("RN-2: pre-authorization window", () => {
  test("a window whose end is not after its start is invalid", () => {
    expect(checkAuthorizationWindow({ validFrom: at(H), validTo: at(H) }, now)).toEqual({ ok: false, code: "invalid_range" });
    expect(checkAuthorizationWindow({ validFrom: at(2 * H), validTo: at(H) }, now)).toEqual({ ok: false, code: "invalid_range" });
  });
  test("an invalid date is invalid", () => {
    expect(checkAuthorizationWindow({ validFrom: new Date("x"), validTo: at(H) }, now)).toEqual({ ok: false, code: "invalid_range" });
  });
  test("a window that ended at or before now is refused (the end instant itself counts as over)", () => {
    expect(checkAuthorizationWindow({ validFrom: at(-2 * H), validTo: at(-H) }, now)).toEqual({ ok: false, code: "window_in_past" });
    expect(checkAuthorizationWindow({ validFrom: at(-H), validTo: now }, now)).toEqual({ ok: false, code: "window_in_past" });
  });
  test("a window already open (started before now, ends after) is accepted", () => {
    expect(checkAuthorizationWindow({ validFrom: at(-H), validTo: at(H) }, now)).toEqual({ ok: true });
  });
  test("a window longer than the provisional cap is refused; exactly the cap is accepted", () => {
    expect(checkAuthorizationWindow({ validFrom: at(H), validTo: at(VISIT_POLICY.maxAuthorizationMs + H + 1) }, now)).toEqual({
      ok: false,
      code: "too_long",
    });
    expect(checkAuthorizationWindow({ validFrom: at(H), validTo: at(H + VISIT_POLICY.maxAuthorizationMs) }, now)).toEqual({ ok: true });
  });
});

describe("RN-2: automatic expiry", () => {
  test("a planned visit at or after valid_to reads as expired", () => {
    const validTo = at(H);
    expect(statusAt({ status: "planned", validTo }, validTo)).toBe("expired");
    expect(statusAt({ status: "planned", validTo }, at(2 * H))).toBe("expired");
  });
  test("a planned visit before valid_to stays planned", () => {
    expect(statusAt({ status: "planned", validTo: at(H) }, at(H - 1))).toBe("planned");
  });
  test("checked-in and revoked visits do not change with time", () => {
    expect(statusAt({ status: "checked_in", validTo: at(-H) }, now)).toBe("checked_in");
    expect(statusAt({ status: "revoked", validTo: at(-H) }, now)).toBe("revoked");
  });
});

describe("US-3 / T-3: check-in of a pre-registered visit", () => {
  const base = { validFrom: at(-H), validTo: at(H) };
  test("a planned visit inside its window may check in", () => {
    expect(checkEntry({ status: "planned", ...base }, now)).toEqual({ ok: true });
  });
  test("check-in after valid_to answers visit_expired", () => {
    expect(checkEntry({ status: "planned", ...base }, at(H))).toEqual({ ok: false, code: "visit_expired" });
    expect(checkEntry({ status: "planned", ...base }, at(3 * H))).toEqual({ ok: false, code: "visit_expired" });
  });
  test("an already expired visit answers visit_expired even inside the old window", () => {
    expect(checkEntry({ status: "expired", ...base }, now)).toEqual({ ok: false, code: "visit_expired" });
  });
  test("check-in before valid_from is refused", () => {
    expect(checkEntry({ status: "planned", validFrom: at(H), validTo: at(2 * H) }, now)).toEqual({
      ok: false,
      code: "visit_not_yet_valid",
    });
  });
  test("a revoked visit refuses check-in (T-4)", () => {
    expect(checkEntry({ status: "revoked", ...base }, now)).toEqual({ ok: false, code: "visit_not_active" });
  });
  test("a visit already checked in cannot check in twice", () => {
    expect(checkEntry({ status: "checked_in", ...base }, now)).toEqual({ ok: false, code: "visit_not_active" });
  });
});

describe("visit state machine", () => {
  test("the gate checks visitors in and out", () => {
    expect(checkVisitTransition("planned", "checked_in", "porteria")).toEqual({ ok: true });
    expect(checkVisitTransition("checked_in", "checked_out", "porteria")).toEqual({ ok: true });
    expect(checkVisitTransition("planned", "checked_in", "admin")).toEqual({ ok: true });
  });
  test("the host cannot check a visitor in", () => {
    expect(checkVisitTransition("planned", "checked_in", "host")).toEqual({ ok: false, code: "forbidden" });
  });
  test("the host and admin may revoke a planned visit; the gate may not", () => {
    expect(checkVisitTransition("planned", "revoked", "host")).toEqual({ ok: true });
    expect(checkVisitTransition("planned", "revoked", "admin")).toEqual({ ok: true });
    expect(checkVisitTransition("planned", "revoked", "porteria")).toEqual({ ok: false, code: "forbidden" });
  });
  test("only the system expires a visit", () => {
    expect(checkVisitTransition("planned", "expired", "system")).toEqual({ ok: true });
    expect(checkVisitTransition("planned", "expired", "porteria")).toEqual({ ok: false, code: "forbidden" });
  });
  test("terminal states never move again (checked_out, revoked, expired)", () => {
    expect(checkVisitTransition("checked_out", "checked_in", "admin")).toEqual({ ok: false, code: "invalid_transition" });
    expect(checkVisitTransition("revoked", "checked_in", "porteria")).toEqual({ ok: false, code: "invalid_transition" });
    expect(checkVisitTransition("expired", "revoked", "admin")).toEqual({ ok: false, code: "invalid_transition" });
  });
  test("a check-out cannot skip the check-in", () => {
    expect(checkVisitTransition("planned", "checked_out", "porteria")).toEqual({ ok: false, code: "invalid_transition" });
  });
});

describe("RN-3: a reason is required for revocation and remote unlock", () => {
  test("missing, blank or non-string reasons are refused", () => {
    for (const r of [undefined, null, "", "   ", 42]) {
      expect(checkReason(r)).toEqual({ ok: false, code: "reason_required" });
    }
  });
  test("free text is refused: only coded reasons are accepted (CISO review P2)", () => {
    expect(checkReason("Visita no autorizada por el residente")).toEqual({ ok: false, code: "reason_required" });
  });
  test("a coded reason is accepted", () => {
    expect(checkReason("security_incident")).toEqual({ ok: true });
  });
});

describe("RN-1: walk-in identity", () => {
  test("a missing or blank name is refused", () => {
    expect(checkWalkInIdentity({ document_number: "123" })).toEqual({ ok: false, code: "name_required" });
    expect(checkWalkInIdentity({ visitor_name: "  ", document_number: "123" })).toEqual({ ok: false, code: "name_required" });
  });
  test("a missing or blank document is refused as document_required", () => {
    expect(checkWalkInIdentity({ visitor_name: "Ana" })).toEqual({ ok: false, code: "document_required" });
    expect(checkWalkInIdentity({ visitor_name: "Ana", document_number: " . - " })).toEqual({ ok: false, code: "invalid_document_number" });
    expect(checkWalkInIdentity({ visitor_name: "Ana", document_number: "1.020-304 050" })).toEqual({ ok: true });
    expect(checkWalkInIdentity({ visitor_name: "Ana", document_number: "   " })).toEqual({ ok: false, code: "document_required" });
  });
  test("name and document together are accepted", () => {
    expect(checkWalkInIdentity({ visitor_name: "Ana", document_number: "1020304050" })).toEqual({ ok: true });
  });
  test("synthetic intake (#421 minimisation): the document is optional, a sent one must still be well-formed", () => {
    expect(checkWalkInIdentity({ visitor_name: "Ana" }, { documentOptional: true })).toEqual({ ok: true });
    expect(checkWalkInIdentity({ visitor_name: "Ana", document_number: "   " }, { documentOptional: true })).toEqual({ ok: true });
    expect(checkWalkInIdentity({ visitor_name: "Ana", document_number: "12" }, { documentOptional: true })).toEqual({
      ok: false,
      code: "invalid_document_number",
    });
    expect(checkWalkInIdentity({ document_number: "1020304050" }, { documentOptional: true })).toEqual({
      ok: false,
      code: "name_required",
    });
  });
});

describe("blocked visitors", () => {
  test("RN-7 / D-12: a visitor is never blocked for the unit's arrears, even by admin", () => {
    expect(checkBlock("arrears", "admin", "mora")).toEqual({ ok: false, code: "forbidden" });
  });
  test("D-13: the blacklist is not enabled until the legal text exists", () => {
    expect(checkBlock("blacklist", "admin", "motivo")).toEqual({ ok: false, code: "blacklist_not_enabled" });
  });
  test("an admin revocation needs the admin and a reason", () => {
    expect(checkBlock("admin_revocation", "host", "motivo")).toEqual({ ok: false, code: "forbidden" });
    expect(checkBlock("admin_revocation", "admin", "")).toEqual({ ok: false, code: "reason_required" });
    expect(checkBlock("admin_revocation", "admin", "security_incident")).toEqual({ ok: true });
  });
});

describe("who may register an entry and pre-authorize", () => {
  test("portería and admin register entries; staff and residents do not", () => {
    expect(canRegisterEntry([Role.PORTERIA])).toBe(true);
    expect(canRegisterEntry([Role.ADMIN_PH])).toBe(true);
    expect(canRegisterEntry([Role.STAFF])).toBe(false);
    expect(canRegisterEntry([Role.RESIDENTE])).toBe(false);
  });
  test("until the user-to-unit link exists, residents cannot pre-authorize, even for their own unit", () => {
    expect(canPreAuthorize({ roles: [Role.RESIDENTE], hasUnitLink: false, unitIsOwn: true })).toEqual({ ok: false, code: "forbidden" });
    expect(canPreAuthorize({ roles: [Role.COPROPIETARIO], hasUnitLink: false, unitIsOwn: true })).toEqual({ ok: false, code: "forbidden" });
  });
  test("with the link, a resident may pre-authorize only their own unit", () => {
    expect(canPreAuthorize({ roles: [Role.RESIDENTE], hasUnitLink: true, unitIsOwn: true })).toEqual({ ok: true });
    expect(canPreAuthorize({ roles: [Role.RESIDENTE], hasUnitLink: true, unitIsOwn: false })).toEqual({ ok: false, code: "forbidden" });
  });
  test("staff cannot pre-authorize; admin and portería can", () => {
    expect(canPreAuthorize({ roles: [Role.STAFF], hasUnitLink: false, unitIsOwn: false })).toEqual({ ok: false, code: "forbidden" });
    expect(canPreAuthorize({ roles: [Role.ADMIN_PH], hasUnitLink: false, unitIsOwn: false })).toEqual({ ok: true });
    expect(canPreAuthorize({ roles: [Role.PORTERIA], hasUnitLink: false, unitIsOwn: false })).toEqual({ ok: true });
  });
});

describe("RN-5 / D-6: biometrics off by default", () => {
  test("biometrics are disabled in the code", () => {
    expect(BIOMETRICS_ENABLED).toBe(false);
  });
  test("enrolling a template is refused while disabled, and allowed only when enabled", () => {
    expect(checkBiometricEnrolment()).toEqual({ ok: false, code: "biometrics_disabled" });
    expect(checkBiometricEnrolment(true)).toEqual({ ok: true });
  });
});

describe("one-time access codes", () => {
  const expiresAt = at(H);
  test("a fresh code redeems before its expiry", () => {
    expect(checkAccessCodeRedeem({ expiresAt, consumedAt: null, revokedAt: null }, now)).toEqual({ ok: true });
  });
  test("a code expires at its instant", () => {
    expect(checkAccessCodeRedeem({ expiresAt, consumedAt: null, revokedAt: null }, expiresAt)).toEqual({ ok: false, code: "code_expired" });
  });
  test("a consumed code cannot redeem twice", () => {
    expect(checkAccessCodeRedeem({ expiresAt, consumedAt: now, revokedAt: null }, now)).toEqual({ ok: false, code: "code_consumed" });
  });
  test("a revoked code is refused even if unused and in time; revocation is checked first", () => {
    expect(checkAccessCodeRedeem({ expiresAt, consumedAt: null, revokedAt: now }, now)).toEqual({ ok: false, code: "code_revoked" });
    expect(checkAccessCodeRedeem({ expiresAt, consumedAt: now, revokedAt: now }, now)).toEqual({ ok: false, code: "code_revoked" });
  });
  test("the TTL must be positive, finite and within the cap", () => {
    expect(checkAccessCodeTtl(0)).toEqual({ ok: false, code: "invalid_ttl" });
    expect(checkAccessCodeTtl(-H)).toEqual({ ok: false, code: "invalid_ttl" });
    expect(checkAccessCodeTtl(Number.NaN)).toEqual({ ok: false, code: "invalid_ttl" });
    expect(checkAccessCodeTtl(VISIT_POLICY.maxAccessCodeTtlMs + 1)).toEqual({ ok: false, code: "invalid_ttl" });
    expect(checkAccessCodeTtl(VISIT_POLICY.maxAccessCodeTtlMs)).toEqual({ ok: true });
  });
});

describe("offline idempotency for walk-in events", () => {
  const UUID_A = "3f2b8c1e-6a4d-4b7e-9c20-1d5e8f7a9b3c";

  test("client_event_id is optional: absent or null is accepted", () => {
    expect(checkClientEventId(undefined)).toEqual({ ok: true });
    expect(checkClientEventId(null)).toEqual({ ok: true });
  });

  test("a well-formed UUID is accepted in any letter case", () => {
    expect(checkClientEventId(UUID_A)).toEqual({ ok: true });
    expect(checkClientEventId(UUID_A.toUpperCase())).toEqual({ ok: true });
  });

  test("a non-UUID, a number or a UUID with a missing group is refused", () => {
    expect(checkClientEventId("evento-1")).toEqual({ ok: false, code: "invalid_client_event_id" });
    expect(checkClientEventId(42)).toEqual({ ok: false, code: "invalid_client_event_id" });
    expect(checkClientEventId(UUID_A.slice(0, -1))).toEqual({ ok: false, code: "invalid_client_event_id" });
  });

  test("the key is a 64-char hex digest and is stable for the same tenant and event", () => {
    const a = walkInIdempotencyKey({ copropertyId: "copro-1", clientEventId: UUID_A });
    const b = walkInIdempotencyKey({ copropertyId: "copro-1", clientEventId: UUID_A.toUpperCase() });
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).toBe(b);
  });

  test("the same event id under another tenant yields another key (no cross-tenant collision)", () => {
    const one = walkInIdempotencyKey({ copropertyId: "copro-1", clientEventId: UUID_A });
    const two = walkInIdempotencyKey({ copropertyId: "copro-2", clientEventId: UUID_A });
    expect(one).not.toBe(two);
  });

  test("different event ids under the same tenant yield different keys", () => {
    const other = UUID_A.replace("3f2b", "3f2c");
    expect(walkInIdempotencyKey({ copropertyId: "copro-1", clientEventId: UUID_A })).not.toBe(
      walkInIdempotencyKey({ copropertyId: "copro-1", clientEventId: other }),
    );
  });
});
