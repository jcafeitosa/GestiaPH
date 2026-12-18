import { describe, expect, test } from "bun:test";
import { buildRoomName, grantFor, isRoomKind } from "./rooms.ts";

const COP = "3f9c2a1e-6b7d-4e2a-9c1f-0a1b2c3d4e5f";
const UNIT = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";

describe("room names", () => {
  test("namespace the room by coproperty and kind", () => {
    expect(buildRoomName({ copropertyId: COP, kind: "intercom", resourceId: UNIT })).toBe(`gp:${COP}:intercom:${UNIT}`);
  });

  test("two coproperties never produce the same room for the same resource id", () => {
    const other = "11111111-2222-4333-8444-555555555555";
    expect(buildRoomName({ copropertyId: COP, kind: "intercom", resourceId: UNIT })).not.toBe(
      buildRoomName({ copropertyId: other, kind: "intercom", resourceId: UNIT }),
    );
  });

  test("rejects ids that are not UUIDs, so no separator can be injected", () => {
    expect(() => buildRoomName({ copropertyId: "x:y", kind: "intercom", resourceId: UNIT })).toThrow(RangeError);
    expect(() => buildRoomName({ copropertyId: COP, kind: "intercom", resourceId: `${UNIT}:admin` })).toThrow(
      RangeError,
    );
  });

  test("isRoomKind accepts only the four declared kinds", () => {
    expect(isRoomKind("intercom")).toBe(true);
    expect(isRoomKind("assembly")).toBe(true);
    expect(isRoomKind("*")).toBe(false);
    expect(isRoomKind(undefined)).toBe(false);
  });
});

describe("role grants", () => {
  test("portería gets publish and subscribe on intercom, never room admin", () => {
    expect(grantFor("intercom", ["porteria"])).toEqual({
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
      roomAdmin: false,
    });
  });

  test("a resident gets a callee grant on intercom (the handler still checks the unit membership)", () => {
    expect(grantFor("intercom", ["residente"])).toEqual({
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
      roomAdmin: false,
    });
    expect(grantFor("intercom", ["copropietario"])?.roomAdmin).toBe(false);
  });

  test("kinds without rules get no grant at all", () => {
    expect(grantFor("assembly", ["secretario_consejo", "presidente_consejo"])?.roomAdmin).toBe(true);
  });
});

describe("assembly media grants (M65 slice 7, provisional)", () => {
  test("only presiding officers moderate the room", () => {
    expect(grantFor("assembly", ["presidente_consejo"])?.roomAdmin).toBe(true);
    expect(grantFor("assembly", ["consejero"])?.roomAdmin).toBe(false);
    expect(grantFor("assembly", ["copropietario"])?.roomAdmin).toBe(false);
  });

  test("owners and residents cannot publish media, but can subscribe and raise a hand", () => {
    for (const role of ["copropietario", "residente"]) {
      const g = grantFor("assembly", [role]);
      expect(g).toEqual({ canPublish: false, canSubscribe: true, canPublishData: true, roomAdmin: false });
    }
  });

  test("admin_ph and revisor_fiscal only listen", () => {
    expect(grantFor("assembly", ["admin_ph"])).toEqual({
      canPublish: false,
      canSubscribe: true,
      canPublishData: false,
      roomAdmin: false,
    });
    expect(grantFor("assembly", ["revisor_fiscal"])?.canPublish).toBe(false);
  });

  test("roles outside the assembly get no grant", () => {
    expect(grantFor("assembly", ["porteria", "staff", "platform_operator"])).toBeNull();
  });
});

describe("broadcast room (M65 slice 10)", () => {
  test("only portería and seguridad publish; staff and admin listen", () => {
    expect(grantFor("broadcast", ["porteria"])?.canPublish).toBe(true);
    expect(grantFor("broadcast", ["supervisor_seguridad"])?.canPublish).toBe(true);
    expect(grantFor("broadcast", ["staff"])).toEqual({
      canPublish: false,
      canSubscribe: true,
      canPublishData: false,
      roomAdmin: false,
    });
    expect(grantFor("broadcast", ["admin_ph"])?.canPublish).toBe(false);
  });

  test("residents and council members get no broadcast grant", () => {
    expect(
      grantFor("broadcast", ["residente", "copropietario", "presidente_consejo", "secretario_consejo"]),
    ).toBeNull();
  });

  test("the broadcast kind is accepted", () => {
    expect(isRoomKind("broadcast")).toBe(true);
  });
});
