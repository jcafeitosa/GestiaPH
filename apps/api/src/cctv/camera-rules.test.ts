// M65 slice 5a: CCTV camera rules. Pure, no database.
import { describe, expect, test } from "bun:test";
import { canManageCameras, isValidRtspUrl, MAX_RTSP_URL_LENGTH, validateCameraInput } from "./camera-rules.ts";

describe("RTSP URL", () => {
  test("accepts rtsp and rtsps with a public host", () => {
    expect(isValidRtspUrl("rtsps://cam.example.com/live")).toBe(true);
    expect(isValidRtspUrl("rtsp://8.8.8.8:554/stream1")).toBe(true);
    expect(isValidRtspUrl("rtsp://user:pass@cam.example.co:8554/stream")).toBe(true);
  });

  test("refuses internal, loopback and cloud-metadata destinations (SSRF, RF-179)", () => {
    for (const url of [
      "rtsp://10.0.0.5:554/stream1",
      "rtsp://192.168.1.50/stream",
      "rtsp://172.16.0.9/stream",
      "rtsp://127.0.0.1/stream",
      "rtsp://localhost/stream",
      "rtsp://cam.local/live",
      "rtsp://printer.lan/stream",
      "rtsp://169.254.169.254/latest/meta-data",
      "rtsp://sre-box/stream",
    ]) {
      expect(isValidRtspUrl(url), url).toBe(false);
    }
  });

  test("refuses obfuscated numeric and mapped-IPv6 destinations", () => {
    for (const url of [
      "rtsp://2130706433/stream", // 127.0.0.1 as one integer
      "rtsp://0x7f000001/stream",
      "rtsp://0177.0.0.1/stream",
      "rtsp://127.1/stream",
      "rtsp://2852039166/stream", // 169.254.169.254 as one integer
      "rtsp://[::ffff:127.0.0.1]/stream",
      "rtsp://[::ffff:7f00:1]/stream",
      "rtsp://[64:ff9b::a9fe:a9fe]/stream", // NAT64 embeds 169.254.169.254
      "rtsp://[::1]/stream",
      "rtsp://[fd00::1]/stream",
      "rtsp://[fe80::1]/stream",
    ]) {
      expect(isValidRtspUrl(url), url).toBe(false);
    }
  });

  test("userinfo cannot disguise the real destination host", () => {
    expect(isValidRtspUrl("rtsp://cam.example.com@127.0.0.1/stream")).toBe(false);
    expect(isValidRtspUrl("rtsp://cam.example.com@169.254.169.254/")).toBe(false);
    expect(isValidRtspUrl("rtsp://user@127.0.0.1@cam.example.com/stream")).toBe(true);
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
    expect(validateCameraInput({ name: " Portón 1 ", kind: "rtsp", rtspUrl: "rtsps://cam.example.co/s" })).toEqual({
      ok: true,
      value: { name: "Portón 1", location: null, kind: "rtsp", rtspUrl: "rtsps://cam.example.co/s" },
    });
    expect(validateCameraInput({ name: "Cam", kind: "rtsp" })).toMatchObject({ ok: false, error: "invalid_rtsp_url" });
    // A private/metadata destination is an invalid RTSP URL, never a stored one (RF-179).
    expect(validateCameraInput({ name: "Cam", kind: "rtsp", rtspUrl: "rtsp://169.254.169.254/x" })).toMatchObject({
      ok: false,
      error: "invalid_rtsp_url",
    });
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
