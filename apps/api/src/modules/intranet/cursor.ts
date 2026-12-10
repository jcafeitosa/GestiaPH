// Opaque keyset cursors for M69 lists: base64url of a JSON tuple. Invalid input decodes to null (HTTP 400).
export function encodeCursor(parts: readonly (string | number | boolean)[]): string {
  return Buffer.from(JSON.stringify(parts), "utf8").toString("base64url");
}

export function decodeCursor(raw: string, arity: number): (string | number | boolean)[] | null {
  if (raw.length === 0 || raw.length > 400 || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (!Array.isArray(parsed) || parsed.length !== arity) return null;
    if (!parsed.every((p) => typeof p === "string" || typeof p === "number" || typeof p === "boolean")) return null;
    return parsed as (string | number | boolean)[];
  } catch {
    return null;
  }
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Parses `limit` (1..max, default def). Returns null when present but invalid. */
export function parseLimit(raw: string | null, def = 20, max = 50): number | null {
  if (raw === null) return def;
  if (!/^\d{1,3}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 1 && n <= max ? n : null;
}
