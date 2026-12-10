import { describe, expect, test } from "bun:test";
import { RedMetrics } from "./red-metrics.ts";
import { findPiiLeaks, redactForLog, redactText } from "./redact.ts";
import { tenantSpanAttributes } from "./span-attributes.ts";

describe("redactForLog (PLAT-20)", () => {
  test("masks personal-data keys whatever their value", () => {
    const out = redactForLog({
      event: "login",
      email: "ana@example.com",
      ip_address: "190.84.12.201",
      "x-real-ip": "10.0.0.7",
      nested: { name: "Ana Pérez", ok: true },
    });
    expect(out).toEqual({
      event: "login",
      email: "[REDACTED]",
      ip_address: "[REDACTED]",
      "x-real-ip": "[REDACTED]",
      nested: { name: "[REDACTED]", ok: true },
    });
  });

  test("scans free text for e-mails, IPv4 and bearer tokens", () => {
    const text = redactText("user juan@mail.co from 186.1.2.3 with Authorization: Bearer abc.def-ghi");
    expect(text).not.toMatch(/juan@mail\.co/);
    expect(text).not.toMatch(/186\.1\.2\.3/);
    expect(text).not.toMatch(/abc\.def-ghi/);
  });

  test("errors keep name and a redacted message", () => {
    const out = redactForLog(new Error("cannot send to ana@example.com"));
    expect(out).toEqual({ name: "Error", message: "cannot send to [REDACTED]" });
  });

  test("serialized output of a noisy payload has no PII leaks", () => {
    const payload = {
      msg: "mail to ana@example.com failed from 10.1.1.1",
      headers: { authorization: "Bearer secret-token-value", "user-agent": "curl/8" },
      users: [{ email: "b@example.com" }, { note: "c@example.com called" }],
      err: new Error("bad host d@example.org"),
    };
    const serialized = JSON.stringify(redactForLog(payload));
    expect(findPiiLeaks(serialized)).toEqual([]);
    expect(serialized).not.toContain("secret-token-value");
  });
});

describe("tenantSpanAttributes (PLAT-21)", () => {
  test("adds gestiaph.coproperty_id for a valid UUID, lowercased", () => {
    expect(tenantSpanAttributes("AAAAAAAA-1111-4111-8111-111111111111")).toEqual({
      "gestiaph.coproperty_id": "aaaaaaaa-1111-4111-8111-111111111111",
    });
  });

  test("adds nothing when the id is missing or malformed", () => {
    expect(tenantSpanAttributes(null)).toEqual({});
    expect(tenantSpanAttributes("not-a-uuid")).toEqual({});
  });
});

describe("RedMetrics (PLAT-22)", () => {
  test("counts requests, 5xx errors and duration per route template", () => {
    const red = new RedMetrics();
    red.record("/v1/platform/coproperties", 200, 12);
    red.record("/v1/platform/coproperties", 500, 40);
    red.record("/health", 200, 1);
    expect(red.snapshot()).toEqual([
      { route: "/health", requests: 1, errors: 0, durationMsTotal: 1, durationMsMax: 1 },
      { route: "/v1/platform/coproperties", requests: 2, errors: 1, durationMsTotal: 52, durationMsMax: 40 },
    ]);
  });
});

describe("M43 B3: vendor-portal paths and tokens never reach the logs", () => {
  test("the public API path keeps its prefix and loses everything after it", () => {
    const out = redactText("GET /v1/public/vendor-bids/demo-token-xyz failed");
    expect(out).not.toContain("demo-token-xyz");
    expect(out).toContain("/v1/public/vendor-bids/");
  });

  test("the web invitation link masks the fragment that carries the token", () => {
    const out = redactText("opened https://app.example.test/proveedor/invitacion#tok-abc_123 today");
    expect(out).not.toContain("tok-abc_123");
    expect(out).toContain("/proveedor/invitacion#");
  });

  test("the X-Vendor-Token header is masked as a sensitive key", () => {
    const out = redactForLog({ headers: { "x-vendor-token": "tok-abc_123" } }) as { headers: Record<string, unknown> };
    expect(JSON.stringify(out)).not.toContain("tok-abc_123");
  });
});
