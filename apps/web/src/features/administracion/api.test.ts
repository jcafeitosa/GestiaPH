import { describe, expect, test } from "bun:test";
import { summarizeBatchInvitations } from "./api.ts";

// RF-117 (#389): the batch-by-unit summary the equipo page shows after inviting whole units.
describe("batch invitation summary", () => {
  test("counts invited, skipped and failed per outcome", () => {
    expect(
      summarizeBatchInvitations([
        { unit_id: "u1", email: "a@test.local", role: "residente", outcome: "invited" },
        { unit_id: "u2", email: "b@test.local", role: "copropietario", outcome: "invited" },
        { unit_id: "u3", email: null, role: "residente", outcome: "skipped", reason: "no_email" },
        { unit_id: "u4", email: "c@test.local", role: "residente", outcome: "failed", reason: "email_failed" },
      ]),
    ).toEqual({ invited: 2, skipped: 1, failed: 1 });
  });

  test("an empty batch counts zero everywhere", () => {
    expect(summarizeBatchInvitations([])).toEqual({ invited: 0, skipped: 0, failed: 0 });
  });
});
