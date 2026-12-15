import { describe, expect, test } from "bun:test";
import { auditExportToCsv, toAuditExportRow } from "./audit-export.ts";
import { isPastRetention, retentionExpiresAt } from "./retention.ts";

const IPV4 = /\b(?:\d{1,3}\.){3}\d{1,3}\b/;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

describe("retention (PA-31 provisional)", () => {
  test("access and auth logs expire after 12 months", () => {
    const created = new Date("2026-01-15T10:00:00Z");
    expect(retentionExpiresAt("access_auth_log", created).toISOString()).toBe("2027-01-15T10:00:00.000Z");
    expect(isPastRetention("access_auth_log", created, new Date("2027-01-14T23:59:59Z"))).toBe(false);
    expect(isPastRetention("access_auth_log", created, new Date("2027-01-15T10:00:00Z"))).toBe(true);
  });

  test("security audit records expire after 5 years", () => {
    const created = new Date("2026-01-15T10:00:00Z");
    expect(retentionExpiresAt("security_audit", created).toISOString()).toBe("2031-01-15T10:00:00.000Z");
    expect(isPastRetention("security_audit", created, new Date("2030-12-31T00:00:00Z"))).toBe(false);
  });

  test("reservation motivo expires after 24 months (Law 1581 default)", () => {
    const created = new Date("2026-01-15T10:00:00Z");
    expect(retentionExpiresAt("reservation_motivo", created).toISOString()).toBe("2028-01-15T10:00:00.000Z");
    expect(isPastRetention("reservation_motivo", created, new Date("2028-01-14T23:59:59Z"))).toBe(false);
    expect(isPastRetention("reservation_motivo", created, new Date("2028-01-15T10:00:00Z"))).toBe(true);
  });

  test("default legal basis for reservation_motivo is legitimate_interest", () => {
    const { DEFAULT_LEGAL_BASIS } = require("./retention.ts");
    expect(DEFAULT_LEGAL_BASIS.reservation_motivo).toBe("legitimate_interest");
  });
});

describe("audit export leak test (OPS-09)", () => {
  const storedRow = {
    id: "11111111-1111-4111-8111-111111111111",
    occurredAt: new Date("2026-12-10T12:00:00Z"),
    copropertyId: "22222222-2222-4222-8222-222222222222",
    countryCode: "CO",
    action: "coproperty.switch",
    userId: "33333333-3333-4333-8333-333333333333",
    ipAddress: "190.84.12.201",
    email: "residente@example.com",
    name: "Ana Pérez",
  };

  test("the export row keeps only allowlisted fields", () => {
    const row = toAuditExportRow(storedRow);
    expect(Object.keys(row).sort()).toEqual(
      ["action", "copropertyId", "countryCode", "id", "occurredAt", "userId"].sort(),
    );
  });

  test("CSV output contains no IP, e-mail or name from the stored row", () => {
    const csv = auditExportToCsv([storedRow, { ...storedRow, id: "44444444-4444-4444-8444-444444444444" }]);
    expect(csv).not.toMatch(IPV4);
    expect(csv).not.toMatch(EMAIL);
    expect(csv).not.toContain("Ana Pérez");
    expect(csv).not.toContain("190.84.12.201");
    expect(csv.split("\n")[0]).toBe("id,occurredAt,copropertyId,countryCode,action,userId");
  });

  test("values with commas or quotes are escaped", () => {
    const csv = auditExportToCsv([{ ...storedRow, action: 'a,"b"' }]);
    expect(csv).toContain('"a,""b"""');
  });
});
