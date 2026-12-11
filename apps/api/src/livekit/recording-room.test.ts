import { describe, expect, test } from "bun:test";
import { checkRecordingRoom, toHttpHost } from "./recording-room.ts";
import { buildRoomName } from "./rooms.ts";

const COPRO_A = "11111111-1111-4111-8111-111111111111";
const COPRO_B = "22222222-2222-4222-8222-222222222222";
const RES = "33333333-3333-4333-8333-333333333333";

describe("checkRecordingRoom (G-LK-REC)", () => {
  test("accepts an assembly room of the caller's coproperty", () => {
    const room = buildRoomName({ copropertyId: COPRO_A, kind: "assembly", resourceId: RES });
    expect(checkRecordingRoom(room, COPRO_A)).toEqual({ ok: true, resourceId: RES });
  });

  test("refuses an assembly room of another coproperty", () => {
    const room = buildRoomName({ copropertyId: COPRO_B, kind: "assembly", resourceId: RES });
    expect(checkRecordingRoom(room, COPRO_A)).toMatchObject({ ok: false, error: "room_other_coproperty" });
  });

  test("refuses every kind other than assembly", () => {
    const room = buildRoomName({ copropertyId: COPRO_A, kind: "intercom", resourceId: RES });
    expect(checkRecordingRoom(room, COPRO_A)).toMatchObject({ ok: false, error: "kind_not_recordable" });
  });

  test("refuses malformed or non-string rooms", () => {
    expect(checkRecordingRoom("gp:bad", COPRO_A)).toMatchObject({ ok: false, error: "invalid_room" });
    expect(checkRecordingRoom(42, COPRO_A)).toMatchObject({ ok: false, error: "invalid_room" });
    expect(checkRecordingRoom(undefined, COPRO_A)).toMatchObject({ ok: false, error: "invalid_room" });
  });
});

describe("toHttpHost", () => {
  test("maps ws and wss to http and https", () => {
    expect(toHttpHost("ws://localhost:7880")).toBe("http://localhost:7880");
    expect(toHttpHost("wss://lk.example.co")).toBe("https://lk.example.co");
    expect(toHttpHost("https://lk.example.co")).toBe("https://lk.example.co");
  });
});
