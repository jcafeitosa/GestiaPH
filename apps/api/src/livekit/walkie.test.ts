import { describe, expect, test } from "bun:test";
import { DEFAULT_WALKIE_CHANNELS } from "./walkie.ts";
import { buildRoomName, grantFor, isRoomKind, parseRoomName } from "./rooms.ts";

const COPRO = "11111111-1111-4111-8111-111111111111";
const CHANNEL = "a0000001-0000-4000-8000-000000000001";

describe("walkie (M65 slice 10)", () => {
  test("default channels have unique slugs and es-CO names", () => {
    const slugs = DEFAULT_WALKIE_CHANNELS.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(DEFAULT_WALKIE_CHANNELS.find((c) => c.slug === "porteria")?.displayName).toBe("Portería");
  });

  test("a channel id forms a walkie room that parses back", () => {
    const room = buildRoomName({ copropertyId: COPRO, kind: "walkie", resourceId: CHANNEL });
    expect(parseRoomName(room)).toEqual({ copropertyId: COPRO, kind: "walkie", resourceId: CHANNEL });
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
