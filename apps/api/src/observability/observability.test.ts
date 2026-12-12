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

describe("redactForLog keys and IPv6 (PLAT-20, CISO P1 #13)", () => {
  const newKeys = [
    "plate",
    "placa",
    "mac",
    "address",
    "direccion",
    "document",
    "documento",
    "unit",
    "unidad",
    "fullName",
    "displayName",
    "mobile",
    "phone",
  ];

  for (const key of newKeys) {
    test(`masks the personal-data key "${key}" whatever its value`, () => {
      expect(redactForLog({ [key]: "valor sensible" })).toEqual({ [key]: "[REDACTED]" });
    });
  }

  test("matches new keys regardless of case, dashes or underscores", () => {
    const out = redactForLog({ FULL_NAME: "Ana Pérez", "Display-Name": "Ana", Mobile_Phone: "300" });
    expect(out).toEqual({ FULL_NAME: "[REDACTED]", "Display-Name": "[REDACTED]", Mobile_Phone: "300" });
  });

  test("leaves unrelated keys alone", () => {
    expect(redactForLog({ status: "ok", count: 3, label: "torre 2" })).toEqual({
      status: "ok",
      count: 3,
      label: "torre 2",
    });
  });

  test("redacts IPv6 addresses in free text", () => {
    for (const ip of [
      "2001:0db8:85a3:0000:0000:8a2e:0370:7334",
      "2001:db8::1",
      "fe80::1",
      "::1",
      "::ffff:abcd:1",
    ]) {
      const text = redactText(`peer ${ip} rejected`);
      expect(text).not.toContain(ip);
      expect(text).toBe("peer [REDACTED] rejected");
    }
  });

  test("does not mask clock times or identifiers that contain colons", () => {
    expect(redactText("at 10:30:00 in Cache::get")).toBe("at 10:30:00 in Cache::get");
  });

  test("IPv6 inside an error message is redacted and reported by findPiiLeaks", () => {
    const out = redactForLog(new Error("connect to 2001:db8::5 failed"));
    expect(out).toEqual({ name: "Error", message: "connect to [REDACTED] failed" });
    expect(findPiiLeaks("host 2001:db8::5")).toEqual(["2001:db8::5"]);
  });
});

describe("redactForLog visitor and document-scan keys (CISO review M3)", () => {
  test("masks visitor identity and anything a scanned cédula could carry", () => {
    const out = redactForLog({
      visitor_name: "Ana Pérez",
      visitor_document_number: "1020304050",
      bloodType: "O+",
      rh: "+",
      dateOfBirth: "1990-01-01",
      minutiae: "AAAA",
      rawPayload: "PubDSK...",
      mrz: "P<COL...",
      unit_id: "u-1",
    }) as Record<string, unknown>;
    expect(out.unit_id).toBe("u-1");
    for (const k of Object.keys(out).filter((k) => k !== "unit_id")) expect(out[k]).toBe("[REDACTED]");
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

describe("M43 sealed bid keys never reach the logs (CISO P2)", () => {
  test("every spelling of the amount, currency and reference is masked, whatever the value", () => {
    const payload = {
      amount_minor: 912_345_678_901,
      amountMinor: 912_345_678_901,
      currency: "COP",
      document_ref: "CANARY-DOC-REDACT",
      documentRef: "CANARY-DOC-REDACT",
      "document-ref": "CANARY-DOC-REDACT",
      sealedPayloadEnc: "v1:aa:bb:cc",
      sealed_payload_enc: "v1:aa:bb:cc",
    };
    const out = redactForLog(payload) as Record<string, unknown>;
    for (const key of Object.keys(payload)) expect({ key, value: out[key] }).toEqual({ key, value: "[REDACTED]" });
    expect(JSON.stringify(out)).not.toContain("CANARY-DOC-REDACT");
    expect(JSON.stringify(out)).not.toContain("COP");
  });

  test("the masking reaches nested objects and arrays (a request body or an error's details)", () => {
    const out = JSON.stringify(redactForLog({ details: [{ document_ref: "CANARY-DOC-NESTED", currency: "COP" }] }));
    expect(out).not.toContain("CANARY-DOC-NESTED");
    expect(out).not.toContain("COP");
  });
});
