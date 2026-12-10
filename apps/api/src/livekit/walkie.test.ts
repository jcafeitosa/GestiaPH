import { describe, expect, test } from "bun:test";
import { isWalkieChannel, WALKIE_CHANNELS } from "./walkie.ts";
import { buildRoomName, grantFor, isRoomKind, parseRoomName } from "./rooms.ts";

const COPRO = "11111111-1111-4111-8111-111111111111";

describe("walkie channels (M65 slice 10)", () => {
  test("every fixed channel is a valid walkie room for a coproperty", () => {
    for (const c of WALKIE_CHANNELS) {
      expect(isWalkieChannel(c.id)).toBe(true);
      const room = buildRoomName({ copropertyId: COPRO, kind: "walkie", resourceId: c.id });
      expect(parseRoomName(room)).toEqual({ copropertyId: COPRO, kind: "walkie", resourceId: c.id });
    }
  });

  test("an unknown id is not a channel", () => {
    expect(isWalkieChannel("99999999-9999-4999-8999-999999999999")).toBe(false);
  });

  test("walkie is a room kind", () => {
    expect(isRoomKind("walkie")).toBe(true);
  });

  test("staff roles can talk, residents cannot", () => {
    for (const role of ["porteria", "staff", "admin_ph"]) {
      expect(grantFor("walkie", [role])).toMatchObject({ canPublish: true, canSubscribe: true, roomAdmin: false });
    }
    expect(grantFor("walkie", ["residente"])).toBeNull();
    expect(grantFor("walkie", ["copropietario"])).toBeNull();
  });
});
