// Edge detection event contract gp.edge.event.v1 (ADR-031, M71 §5.1). Pure validation: no I/O, no database.
// The plate is never accepted in clear text here: only plate_hash (HMAC computed on the appliance).

export const EDGE_EVENT_SCHEMA = "gp.edge.event.v1" as const;
export const EDGE_EVENT_KINDS = ["person", "vehicle", "lpr", "perimeter", "other"] as const;
export type EdgeEventKind = (typeof EDGE_EVENT_KINDS)[number];

export const MAX_EDGE_LABEL_LENGTH = 64;
export const MAX_CAMERA_KEY_LENGTH = 64;
export const MAX_ZONE_KEY_LENGTH = 64;
export const MAX_SNAPSHOT_REF_LENGTH = 512;
export const MAX_PLATE_HASH_LENGTH = 128;
/** Clock skew tolerated between the appliance and the cloud before an event is rejected as future-dated. */
export const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CAMERA_KEY_RE = /^[a-z0-9][a-z0-9_-]*$/;

export type EdgeEvent = {
  schema: typeof EDGE_EVENT_SCHEMA;
  event_id: string;
  device_id: string;
  coproperty_id: string;
  camera_key: string;
  zone_key: string | null;
  kind: EdgeEventKind;
  label: string;
  score: number;
  plate_hash: string | null;
  snapshot_ref: string | null;
  clip_ref: string | null;
  occurred_at: string;
  sent_at: string;
};

export type EdgeEventValidation = { ok: true; value: EdgeEvent } | { ok: false; error: string };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function optionalString(v: unknown, max: number): string | null | undefined {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string" || v.length > max) return undefined;
  return v;
}

/** Only bucket objects under this prefix may be referenced by snapshot_ref. */
const SNAPSHOT_BUCKET_PREFIX = "snap/";

function parseIpv4(host: string): number[] | null {
  const parts = host.split(".");
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    octets.push(n);
  }
  return octets;
}

function inRange(v: number, lo: number, hi: number): boolean {
  return v - lo >= 0 && hi - v >= 0;
}

function isPrivateOrReservedIpv4(octets: number[]): boolean {
  const a = octets[0] ?? 0;
  const b = octets[1] ?? 0;
  const c = octets[2] ?? 0;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && inRange(b, 64, 127)) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && inRange(b, 16, 31)) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 198 && (inRange(b, 18, 19) || (b === 51 && c === 100))) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true;
  return false;
}

const EMBEDDED_IPV4 = /(^|[.-])\d{1,3}[.-]\d{1,3}[.-]\d{1,3}[.-]\d{1,3}($|[.-])/;

// Public zones that point every name, including any subdomain, at 127.0.0.1 (GES-83, Segurança parecer on #974).
const LOOPBACK_WILDCARD_ZONES = ["lvh.me", "localtest.me"] as const;

function isPublicHost(rawHostname: string): boolean {
  const host = rawHostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost") return false;
  if (host.endsWith(".localhost")) return false;
  if (host.endsWith(".local")) return false;
  if (host.endsWith(".internal")) return false;
  if (host.endsWith(".lan")) return false;
  if (host.endsWith(".home")) return false;
  if (host.endsWith(".home.arpa")) return false;
  const ipv4 = parseIpv4(host);
  if (ipv4 !== null) return !isPrivateOrReservedIpv4(ipv4);
  if (host.includes(":")) {
    if (host.includes(".")) {
      const tail = host.slice(host.lastIndexOf(":") + 1);
      const mapped = parseIpv4(tail);
      if (mapped !== null) return !isPrivateOrReservedIpv4(mapped);
      return false;
    }
    const first = host.split(":")[0] ?? "";
    if (first === "") return false;
    if (first.startsWith("fc") || first.startsWith("fd")) return false;
    if (first.startsWith("fe8") || first.startsWith("fe9")) return false;
    if (first.startsWith("fea") || first.startsWith("feb")) return false;
    if (first.startsWith("ff")) return false;
    if (host.startsWith("2001:db8:")) return false;
    return true;
  }
  if (!host.includes(".")) return false;
  // Wildcard DNS services (nip.io, sslip.io, xip.io) resolve "127.0.0.1.nip.io" to 127.0.0.1, so a name
  // that embeds an IPv4 (dotted or dashed) in any label is refused, whatever the zone is.
  if (EMBEDDED_IPV4.test(host)) return false;
  // Fixed loopback zones (no IP in the name) that resolve to 127.0.0.1 for the zone and every subdomain (GES-83).
  if (LOOPBACK_WILDCARD_ZONES.some((zone) => host === zone || host.endsWith("." + zone))) return false;
  return true;
}

/**
 * snapshot_ref must be an internal bucket path under the allowed prefix, or an https URL on a public host
 * whose path is under the same prefix. Plain http, credentials, non-443 ports, and private, loopback or
 * link-local hosts (including 169.254.169.254 and 127.0.0.1) are rejected, so an event cannot point the
 * cloud at internal services (SSRF). The length limit is enforced by the caller via optionalString.
 */
function isValidSnapshotRef(value: string): boolean {
  if (value.length === 0) return false;
  if (/[\s\\]/.test(value)) return false;
  if (value.startsWith(SNAPSHOT_BUCKET_PREFIX)) {
    if (value.includes("?") || value.includes("#")) return false;
    if (value.endsWith("/")) return false;
    for (const seg of value.split("/")) {
      if (seg === "" || seg === "." || seg === "..") return false;
      let decoded: string;
      try {
        decoded = decodeURIComponent(seg);
      } catch {
        return false;
      }
      if (decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) return false;
    }
    return true;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username !== "" || url.password !== "") return false;
  if (url.port !== "" && url.port !== "443") return false;
  if (!isPublicHost(url.hostname)) return false;
  if (!url.pathname.startsWith("/" + SNAPSHOT_BUCKET_PREFIX)) return false;
  return true;
}

/**
 * Validates one event body. `certCoproperty` is the coproperty_id bound to the appliance's client certificate
 * (M71 §4). A mismatch is rejected: the event is never persisted under another tenant.
 */
export function validateEdgeEvent(input: unknown, certCoproperty: string, certDevice: string): EdgeEventValidation {
  if (!isRecord(input)) return { ok: false, error: "body must be an object" };
  if (input.schema !== EDGE_EVENT_SCHEMA) return { ok: false, error: "unsupported schema" };

  const eventId = input.event_id;
  const deviceId = input.device_id;
  const coproperty = input.coproperty_id;
  if (typeof eventId !== "string" || !UUID_RE.test(eventId)) return { ok: false, error: "event_id invalid" };
  if (typeof deviceId !== "string" || !UUID_RE.test(deviceId)) return { ok: false, error: "device_id invalid" };
  if (typeof coproperty !== "string" || !UUID_RE.test(coproperty)) return { ok: false, error: "coproperty_id invalid" };
  if (coproperty.toLowerCase() !== certCoproperty.toLowerCase()) {
    return { ok: false, error: "coproperty_id does not match the device certificate" };
  }
  if (deviceId.toLowerCase() !== certDevice.toLowerCase()) {
    return { ok: false, error: "device_id does not match the device certificate" };
  }

  const cameraKey = input.camera_key;
  if (typeof cameraKey !== "string" || cameraKey.length > MAX_CAMERA_KEY_LENGTH || !CAMERA_KEY_RE.test(cameraKey)) {
    return { ok: false, error: "camera_key invalid" };
  }
  const zoneKey = optionalString(input.zone_key, MAX_ZONE_KEY_LENGTH);
  if (zoneKey === undefined) return { ok: false, error: "zone_key invalid" };

  const kind = input.kind;
  if (typeof kind !== "string" || !(EDGE_EVENT_KINDS as readonly string[]).includes(kind)) {
    return { ok: false, error: "kind invalid" };
  }

  const label = input.label;
  if (typeof label !== "string" || label.length === 0 || label.length > MAX_EDGE_LABEL_LENGTH) {
    return { ok: false, error: "label invalid" };
  }

  const score = input.score;
  if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 1) {
    return { ok: false, error: "score must be between 0 and 1" };
  }

  // Clear-text plates are refused outright, so a buggy appliance cannot leak them to the cloud.
  if ("plate" in input || "plate_text" in input) return { ok: false, error: "clear-text plate not accepted" };
  const plateHash = optionalString(input.plate_hash, MAX_PLATE_HASH_LENGTH);
  if (plateHash === undefined) return { ok: false, error: "plate_hash invalid" };
  if (kind !== "lpr" && plateHash !== null) return { ok: false, error: "plate_hash only allowed for lpr events" };

  const snapshotRef = optionalString(input.snapshot_ref, MAX_SNAPSHOT_REF_LENGTH);
  if (snapshotRef === undefined) return { ok: false, error: "snapshot_ref invalid" };
  if (snapshotRef !== null && !isValidSnapshotRef(snapshotRef)) return { ok: false, error: "snapshot_ref invalid" };
  const clipRef = optionalString(input.clip_ref, MAX_SNAPSHOT_REF_LENGTH);
  if (clipRef === undefined) return { ok: false, error: "clip_ref invalid" };

  const occurredAt = parseTimestamp(input.occurred_at);
  const sentAt = parseTimestamp(input.sent_at);
  if (occurredAt === null) return { ok: false, error: "occurred_at invalid" };
  if (sentAt === null) return { ok: false, error: "sent_at invalid" };
  if (occurredAt > sentAt + MAX_FUTURE_SKEW_MS) return { ok: false, error: "occurred_at is in the future" };

  return {
    ok: true,
    value: {
      schema: EDGE_EVENT_SCHEMA,
      event_id: eventId.toLowerCase(),
      device_id: deviceId.toLowerCase(),
      coproperty_id: coproperty.toLowerCase(),
      camera_key: cameraKey,
      zone_key: zoneKey,
      kind: kind as EdgeEventKind,
      label,
      score,
      plate_hash: plateHash,
      snapshot_ref: snapshotRef,
      clip_ref: clipRef,
      occurred_at: new Date(occurredAt).toISOString(),
      sent_at: new Date(sentAt).toISOString(),
    },
  };
}

function parseTimestamp(v: unknown): number | null {
  if (typeof v !== "string") return null;
  // RFC 3339 with an explicit offset; reject bare dates and local times.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/.test(v)) return null;
  const ms = Date.parse(v);
  return Number.isNaN(ms) ? null : ms;
}
