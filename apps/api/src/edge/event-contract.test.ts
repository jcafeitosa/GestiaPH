import { describe, expect, test } from "bun:test";
import { validateEdgeEvent } from "./event-contract.ts";

const COPROPERTY = "11111111-1111-4111-8111-111111111111";
const DEVICE = "22222222-2222-4222-8222-222222222222";
const OTHER_COPROPERTY = "33333333-3333-4333-8333-333333333333";
const MEDIA_HOST = "media.gestiaph.example";

function base(overrides: Record<string, unknown> = {}) {
  return {
    schema: "gp.edge.event.v1",
    event_id: "44444444-4444-4444-8444-444444444444",
    device_id: DEVICE,
    coproperty_id: COPROPERTY,
    camera_key: "porteria-1",
    zone_key: "entrada",
    kind: "person",
    label: "person",
    score: 0.91,
    plate_hash: null,
    snapshot_ref: "snap/1.jpg",
    clip_ref: null,
    occurred_at: "2026-12-10T17:00:00Z",
    sent_at: "2026-12-10T17:00:02Z",
    ...overrides,
  };
}

describe("gp.edge.event.v1 validation", () => {
  test("accepts a well-formed person event bound to the certificate", () => {
    const r = validateEdgeEvent(base(), COPROPERTY, DEVICE);
    expect(r.ok).toBe(true);
  });

  test("rejects a coproperty_id that differs from the device certificate (tenant isolation)", () => {
    const r = validateEdgeEvent(base({ coproperty_id: OTHER_COPROPERTY }), COPROPERTY, DEVICE);
    expect(r).toEqual({ ok: false, error: "coproperty_id does not match the device certificate" });
  });

  test("refuses an https snapshot_ref whose host embeds a private IPv4 under a wildcard DNS zone (SSRF)", () => {
    for (const ref of [
      "https://127.0.0.1.nip.io/snap/x.jpg",
      "https://169.254.169.254.nip.io/snap/x.jpg",
      "https://127-0-0-1.sslip.io/snap/x.jpg",
      "https://10.0.0.5.xip.io/snap/x.jpg",
    ]) {
      const r = validateEdgeEvent(base({ snapshot_ref: ref }), COPROPERTY, DEVICE);
      expect(r).toEqual({ ok: false, error: "snapshot_ref invalid" });
    }
  });

  test("https snapshot_ref only on a configured media host (allowlist, exact match, GES-83)", () => {
    const hosts = [MEDIA_HOST];
    for (const ref of [`https://${MEDIA_HOST}/snap/1.jpg`, `https://${MEDIA_HOST.toUpperCase()}/snap/1.jpg`]) {
      const r = validateEdgeEvent(base({ snapshot_ref: ref }), COPROPERTY, DEVICE, hosts);
      expect(r.ok).toBe(true);
    }
    for (const ref of [
      "https://vcap.me/snap/x.jpg",
      "https://app.vcap.me/snap/x.jpg",
      "https://lvh.me/snap/x.jpg",
      "https://app.lvh.me/snap/x.jpg",
      "https://localtest.me/snap/x.jpg",
      "https://tenant.localtest.me/snap/x.jpg",
      "https://evil.example/snap/x.jpg",
      `https://${MEDIA_HOST}.evil.example/snap/x.jpg`,
    ]) {
      const r = validateEdgeEvent(base({ snapshot_ref: ref }), COPROPERTY, DEVICE, hosts);
      expect(r).toEqual({ ok: false, error: "snapshot_ref invalid" });
    }
  });

  test("fails closed: with no configured media host every https snapshot_ref is refused", () => {
    const r = validateEdgeEvent(base({ snapshot_ref: `https://${MEDIA_HOST}/snap/1.jpg` }), COPROPERTY, DEVICE, []);
    expect(r).toEqual({ ok: false, error: "snapshot_ref invalid" });
  });

  test("rejects a device_id that differs from the certificate", () => {
    const r = validateEdgeEvent(base({ device_id: OTHER_COPROPERTY }), COPROPERTY, DEVICE);
    expect(r.ok).toBe(false);
  });

  test("refuses a clear-text plate anywhere in the body", () => {
    const r = validateEdgeEvent(base({ kind: "lpr", plate_hash: "abc", plate: "ABC123" }), COPROPERTY, DEVICE);
    expect(r).toEqual({ ok: false, error: "clear-text plate not accepted" });
  });

  test("plate_hash is only allowed for lpr events", () => {
    const r = validateEdgeEvent(base({ kind: "vehicle", plate_hash: "abc" }), COPROPERTY, DEVICE);
    expect(r.ok).toBe(false);
  });

  test("rejects scores outside 0..1 and unknown kinds", () => {
    expect(validateEdgeEvent(base({ score: 1.2 }), COPROPERTY, DEVICE).ok).toBe(false);
    expect(validateEdgeEvent(base({ kind: "face" }), COPROPERTY, DEVICE).ok).toBe(false);
  });

  test("rejects camera keys with path or credential characters", () => {
    const r = validateEdgeEvent(base({ camera_key: "rtsp://user:pass@cam" }), COPROPERTY, DEVICE);
    expect(r.ok).toBe(false);
  });

  test("rejects local times without an offset", () => {
    const r = validateEdgeEvent(base({ occurred_at: "2026-12-10 12:00:00" }), COPROPERTY, DEVICE);
    expect(r.ok).toBe(false);
  });

  test("rejects events dated far in the future", () => {
    const r = validateEdgeEvent(base({ occurred_at: "2026-12-10T19:00:00Z" }), COPROPERTY, DEVICE);
    expect(r).toEqual({ ok: false, error: "occurred_at is in the future" });
  });

  test("normalizes ids to lowercase and timestamps to ISO UTC", () => {
    const r = validateEdgeEvent(
      base({ event_id: "44444444-4444-4444-8444-44444444444A", occurred_at: "2026-12-10T12:00:00-05:00", sent_at: "2026-12-10T12:00:02-05:00" }),
      COPROPERTY,
      DEVICE,
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.event_id).toBe("44444444-4444-4444-8444-44444444444a");
      expect(r.value.occurred_at).toBe("2026-12-10T17:00:00.000Z");
    }
  });
});
