import { describe, expect, test } from "bun:test";
import { decideRecordingStart } from "./recording-policy.ts";

const base = {
  kind: "assembly" as const,
  starterRoles: ["secretario_consejo"],
  participantUserIds: ["u1", "u2"],
  consentedUserIds: new Set(["u1", "u2"]),
};

describe("decideRecordingStart", () => {
  test("the secretary starts a recording when every participant consented", () => {
    expect(decideRecordingStart(base)).toEqual({ allowed: true });
  });

  test("other roles cannot start it, even with full consent", () => {
    for (const role of ["presidente_consejo", "admin_ph", "porteria", "residente"]) {
      expect(decideRecordingStart({ ...base, starterRoles: [role] })).toEqual({ allowed: false, reason: "role_not_allowed" });
    }
  });

  test("a participant without consent blocks the start", () => {
    expect(decideRecordingStart({ ...base, consentedUserIds: new Set(["u1"]) })).toEqual({
      allowed: false,
      reason: "consent_missing",
    });
  });

  test("intercom, walkie and other kinds are never recorded in this slice", () => {
    for (const kind of ["intercom", "support", "on_call"] as const) {
      expect(decideRecordingStart({ ...base, kind })).toEqual({ allowed: false, reason: "kind_not_recordable" });
    }
  });
});
