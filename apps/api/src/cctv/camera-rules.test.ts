// M65 slice 5a: CCTV camera rules. Pure, no database.
import { describe, expect, test } from "bun:test";
import { canManageCameras, isValidRtspUrl, MAX_RTSP_URL_LENGTH, validateCameraInput } from "./camera-rules.ts";

describe("RTSP URL", () => {
  test("accepts rtsp and rtsps with a host", () => {
    expect(isValidRtspUrl("rtsp://10.0.0.5:554/stream1")).toBe(true);
    expect(isValidRtspUrl("rtsps://cam.local/live")).toBe(true);
  });

  test("rejects other schemes, missing hosts, whitespace and overlong values", () => {
    expect(isValidRtspUrl("http://10.0.0.5/stream")).toBe(false);
    expect(isValidRtspUrl("rtsp:///stream")).toBe(false);
    expect(isValidRtspUrl("rtsp://10.0.0.5/a b")).toBe(false);
    expect(isValidRtspUrl(`rtsp://h/${"a".repeat(MAX_RTSP_URL_LENGTH)}`)).toBe(false);
    expect(isValidRtspUrl("not a url")).toBe(false);
  });
});

describe("camera input", () => {
  test("RTSP needs a URL; the URL is kept for LiveKit only", () => {
    expect(validateCameraInput({ name: " Portón 1 ", kind: "rtsp", rtspUrl: "rtsp://10.0.0.5/s" })).toEqual({
      ok: true,
      value: { name: "Portón 1", location: null, kind: "rtsp", rtspUrl: "rtsp://10.0.0.5/s" },
    });
    expect(validateCameraInput({ name: "Cam", kind: "rtsp" })).toMatchObject({ ok: false, error: "invalid_rtsp_url" });
  });

  test("RTMP and WHIP take no URL", () => {
    expect(validateCameraInput({ name: "Cam", kind: "whip" })).toEqual({
      ok: true,
      value: { name: "Cam", location: null, kind: "whip", rtspUrl: null },
    });
    expect(validateCameraInput({ name: "Cam", kind: "rtmp", rtspUrl: "rtsp://x/y" })).toMatchObject({
      ok: false,
      error: "url_not_allowed_for_kind",
    });
  });

  test("name and kind are required", () => {
    expect(validateCameraInput({ name: "  ", kind: "whip" })).toMatchObject({ ok: false, error: "invalid_name" });
    expect(validateCameraInput({ name: "Cam", kind: "usb" })).toMatchObject({ ok: false, error: "invalid_kind" });
    expect(validateCameraInput(null)).toMatchObject({ ok: false, error: "invalid_body" });
  });
});

describe("camera roles", () => {
  test("staff and admin_ph manage cameras; residents and porteria do not", () => {
    expect(canManageCameras(["staff"])).toBe(true);
    expect(canManageCameras(["admin_ph"])).toBe(true);
    expect(canManageCameras(["residente", "porteria"])).toBe(false);
  });
});
