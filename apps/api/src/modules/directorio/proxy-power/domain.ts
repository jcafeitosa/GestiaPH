// proxy_power (poder de apoderado) — pure domain core (no I/O, no persistence).
// Validity windows are INCLUSIVE at both ends and compared at Colombia calendar-day
// granularity (America/Bogota, fixed UTC-5, no DST). Legal limits (e.g. units per grantee)
// arrive as parameters; none is hardcoded here.

export type ProxyPowerStatus = "active" | "revoked";

export type ProxyPowerRole = "admin_ph" | (string & {});

export interface ProxyPower {
  id: string;
  copropertyId: string;
  grantorPersonId: string;
  granteePersonId: string;
  unitId: string;
  validFrom: Date;
  validUntil: Date;
  status: ProxyPowerStatus;
  documentRef?: string;
}

export type ProxyPowerInput = Omit<ProxyPower, "id" | "status">;

export interface ProxyPowerActor {
  personId: string;
  role: ProxyPowerRole;
}

export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export interface ProxyPowerLookup {
  copropertyId: string;
  granteePersonId: string;
  unitId: string;
  at: Date;
}

export interface GranteeCapacityQuery {
  copropertyId: string;
  granteePersonId: string;
  /** Unit of the candidate power. */
  unitId: string;
  /** Candidate validity window; checked across its whole span, inclusive at both ends. */
  validFrom: Date;
  validUntil: Date;
  /**
   * Maximum number of distinct units one grantee may represent at any day of the window.
   * [PENDENTE-FONTE: confirm in official source] The legal value is not defined here;
   * the caller must supply it from jurisdiction configuration. Undefined means no limit.
   */
  maxPowersPerGrantee?: number;
}

/** Colombia is fixed UTC-5 with no DST. */
const BOGOTA_OFFSET_MS = 5 * 60 * 60 * 1000;

/**
 * Single day normalizer for every comparison in this module: maps a Date to the epoch ms
 * of its America/Bogota calendar day (shift by -5h, then take the UTC date).
 */
function bogotaDay(date: Date): number {
  const shifted = new Date(date.getTime() - BOGOTA_OFFSET_MS);
  return Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate());
}

function isValidDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

function isBlank(value: unknown): boolean {
  return typeof value !== "string" || value.trim().length === 0;
}

/** Inclusive at both ends, at Bogota day granularity. */
function windowContainsDay(window: Pick<ProxyPower, "validFrom" | "validUntil">, day: number): boolean {
  return bogotaDay(window.validFrom) <= day && day <= bogotaDay(window.validUntil);
}

function windowContains(window: Pick<ProxyPower, "validFrom" | "validUntil">, at: Date): boolean {
  return windowContainsDay(window, bogotaDay(at));
}

function windowsOverlap(a: Pick<ProxyPower, "validFrom" | "validUntil">, b: Pick<ProxyPower, "validFrom" | "validUntil">): boolean {
  return bogotaDay(a.validFrom) <= bogotaDay(b.validUntil) && bogotaDay(b.validFrom) <= bogotaDay(a.validUntil);
}

/** Tenant guard: a record is only visible to the copropertyId it belongs to. */
function belongsTo(power: Pick<ProxyPower, "copropertyId">, copropertyId: string): boolean {
  return power.copropertyId === copropertyId;
}

/** Rejects malformed proxy power input with code `invalid_proxy_power`. */
export function assertValidProxyPowerInput(input: ProxyPowerInput): void {
  const requiredIds = ["copropertyId", "grantorPersonId", "granteePersonId", "unitId"] as const;
  for (const field of requiredIds) {
    if (isBlank(input[field])) {
      throw new DomainError("invalid_proxy_power", `${field} is required`);
    }
  }
  if (!isValidDate(input.validFrom) || !isValidDate(input.validUntil)) {
    throw new DomainError("invalid_proxy_power", "validFrom and validUntil must be valid dates");
  }
  if (bogotaDay(input.validUntil) < bogotaDay(input.validFrom)) {
    throw new DomainError("invalid_proxy_power", "validUntil must not be before validFrom");
  }
  if (input.grantorPersonId === input.granteePersonId) {
    throw new DomainError("invalid_proxy_power", "grantor and grantee must be different persons");
  }
}

/**
 * Returns the single active, non-revoked power for the grantee/unit in this copropertyId
 * whose window contains `at` (inclusive, Bogota day). Returns null when none matches.
 * Throws `proxy_power_ambiguous` if more than one matches (data integrity violation).
 */
export function findActiveProxyPower(powers: readonly ProxyPower[], query: ProxyPowerLookup): ProxyPower | null {
  if (isBlank(query.copropertyId)) {
    throw new DomainError("invalid_proxy_power", "copropertyId is required");
  }
  if (!isValidDate(query.at)) {
    throw new DomainError("invalid_proxy_power", "at must be a valid date");
  }
  const matches = powers.filter(
    (p) =>
      belongsTo(p, query.copropertyId) &&
      p.status === "active" &&
      p.granteePersonId === query.granteePersonId &&
      p.unitId === query.unitId &&
      windowContains(p, query.at),
  );
  if (matches.length > 1) {
    throw new DomainError("proxy_power_ambiguous", "more than one active proxy power matches this lookup");
  }
  return matches[0] ?? null;
}

/**
 * A unit cannot have two overlapping active powers from the same grantor.
 * Only records of the candidate's copropertyId are considered. Touching windows
 * (same boundary day) count as overlapping because ends are inclusive.
 */
export function assertNoOverlap(existing: readonly ProxyPower[], candidate: ProxyPowerInput & { id?: string }): void {
  const conflict = existing.find(
    (p) =>
      p.id !== candidate.id &&
      belongsTo(p, candidate.copropertyId) &&
      p.status === "active" &&
      p.grantorPersonId === candidate.grantorPersonId &&
      p.unitId === candidate.unitId &&
      windowsOverlap(p, candidate),
  );
  if (conflict) {
    throw new DomainError("proxy_power_overlap", `proxy power overlaps existing power ${conflict.id}`);
  }
}

/**
 * Revokes a power by setting its status (never deletes). Returns a new record;
 * the input is not mutated. Records of another copropertyId are rejected as not found.
 * Only the grantor person or a role `admin_ph` may revoke; otherwise `forbidden_role`.
 */
export function revokeProxyPower(power: ProxyPower, copropertyId: string, actor: ProxyPowerActor): ProxyPower {
  if (!belongsTo(power, copropertyId)) {
    throw new DomainError("proxy_power_not_found", "proxy power not found");
  }
  const isGrantor = actor.personId === power.grantorPersonId;
  const isAdminPh = actor.role === "admin_ph";
  if (!isGrantor && !isAdminPh) {
    throw new DomainError("forbidden_role", "only the grantor or admin_ph may revoke this proxy power");
  }
  if (power.status === "revoked") {
    return power;
  }
  return { ...power, status: "revoked" };
}

/**
 * Enforces the optional per-grantee limit on distinct units represented over the candidate's
 * whole validity window. The count is checked at every Bogota day where a candidate-relevant
 * power starts (plus the window start), since the number of distinct units only rises at starts.
 * No-op when `maxPowersPerGrantee` is undefined. Adding power for a unit the grantee already
 * represents does not increase the count and is allowed.
 * Throws `proxy_power_limit_exceeded` when the limit would be exceeded on any day of the window.
 */
export function assertGranteeCapacity(powers: readonly ProxyPower[], query: GranteeCapacityQuery): void {
  const { maxPowersPerGrantee } = query;
  if (maxPowersPerGrantee === undefined) {
    return;
  }
  if (!Number.isInteger(maxPowersPerGrantee) || maxPowersPerGrantee < 1) {
    throw new DomainError("invalid_proxy_power", "maxPowersPerGrantee must be a positive integer");
  }
  if (!isValidDate(query.validFrom) || !isValidDate(query.validUntil)) {
    throw new DomainError("invalid_proxy_power", "validFrom and validUntil must be valid dates");
  }
  if (bogotaDay(query.validUntil) < bogotaDay(query.validFrom)) {
    throw new DomainError("invalid_proxy_power", "validUntil must not be before validFrom");
  }
  const candidate = { validFrom: query.validFrom, validUntil: query.validUntil };
  const windowStart = bogotaDay(query.validFrom);
  const relevant = powers.filter(
    (p) =>
      belongsTo(p, query.copropertyId) &&
      p.status === "active" &&
      p.granteePersonId === query.granteePersonId &&
      windowsOverlap(p, candidate),
  );
  const checkpoints = new Set<number>([windowStart, ...relevant.map((p) => Math.max(bogotaDay(p.validFrom), windowStart))]);
  for (const day of checkpoints) {
    const represented = new Set(relevant.filter((p) => windowContainsDay(p, day)).map((p) => p.unitId));
    represented.add(query.unitId);
    if (represented.size > maxPowersPerGrantee) {
      throw new DomainError("proxy_power_limit_exceeded", "grantee already represents the maximum number of units");
    }
  }
}
