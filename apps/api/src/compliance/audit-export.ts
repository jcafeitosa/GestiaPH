/**
 * Projection for audit_log exports (G-COMPLIANCE-AUDIT, OPS-09 / R34).
 *
 * Exports use an allowlist: any column not listed here never leaves the API. In particular the
 * client IP (`ip_address`, PII) and any e-mail or name are dropped. Tests scan the serialized output.
 */

export const AUDIT_EXPORT_FIELDS = [
  "id",
  "occurredAt",
  "copropertyId",
  "countryCode",
  "action",
  "userId",
] as const;

export type AuditExportField = (typeof AUDIT_EXPORT_FIELDS)[number];

export type AuditExportRow = Record<AuditExportField, string>;

/** Turns a stored audit row into an export row. Unknown or PII columns are discarded. */
export function toAuditExportRow(row: Record<string, unknown>): AuditExportRow {
  const out = {} as Record<AuditExportField, string>;
  for (const field of AUDIT_EXPORT_FIELDS) {
    const value = row[field];
    if (value instanceof Date) out[field] = value.toISOString();
    else out[field] = value === null || value === undefined ? "" : String(value);
  }
  return out;
}

/** Serializes export rows as CSV with a fixed header and no extra columns. */
export function auditExportToCsv(rows: Record<string, unknown>[]): string {
  const header = AUDIT_EXPORT_FIELDS.join(",");
  const lines = rows.map((row) =>
    AUDIT_EXPORT_FIELDS.map((f) => csvCell(toAuditExportRow(row)[f])).join(","),
  );
  return [header, ...lines].join("\n") + "\n";
}

function csvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
