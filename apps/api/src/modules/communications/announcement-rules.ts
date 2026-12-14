// M6 Comunicaciones PR 1: announcement rules. Pure: no I/O, no database, no clock except the `now` argument.
// Spec M6 §3 (roles), §4 (RN-6, RN-10, RN-12 are out of scope here), §6 (errors). No message is sent in this PR.
import { createHash } from "node:crypto";
import { Role, type RoleId } from "../../auth/roles.ts";

export const ANNOUNCEMENT_LAYERS = ["informativo", "urgente", "crisis", "asamblea", "patrocinio"] as const;
export type AnnouncementLayer = (typeof ANNOUNCEMENT_LAYERS)[number];

/**
 * Layers this PR accepts. `asamblea` belongs to M10 (convocatoria) and `patrocinio` is refused until its own PR
 * (RN-10, default off). Both are kept in the table CHECK so later PRs need no schema change.
 */
export const PR1_LAYERS: readonly AnnouncementLayer[] = ["informativo", "urgente", "crisis"];

/** Only physical-safety emergencies may use the crisis layer (spec M6 §4, PA-75 provisional). */
export const CRISIS_CATEGORIES = ["physical_safety"] as const;
export type CrisisCategory = (typeof CRISIS_CATEGORIES)[number];

export const MAX_TITLE_LENGTH = 160;
export const MAX_BODY_LENGTH = 4000;
export const MAX_JUSTIFICATION_LENGTH = 500;
export const MAX_APPROVER_LENGTH = 128;
export const MAX_TOWER_LENGTH = 40;
export const IDEMPOTENCY_KEY_MIN = 8;
export const IDEMPOTENCY_KEY_MAX = 128;
export const DEFAULT_LIST_LIMIT = 50;
export const MAX_LIST_LIMIT = 100;

// Spec M6 §3: informativo and urgente by admin and council; crisis by admin only (with justification).
export const ANNOUNCE_ROLES: readonly RoleId[] = [Role.ADMIN_PH, Role.PRESIDENTE_CONSEJO];
export const CRISIS_ROLES: readonly RoleId[] = [Role.ADMIN_PH];
// RN-6 approver: a manager of the same coproperty, never the publisher. Who may approve is still PA-75 (Q-2,
// asesor legal + CEO); this list is the provisional engineering rule until that answer exists.
export const CRISIS_APPROVER_ROLES: readonly RoleId[] = [Role.ADMIN_PH, Role.PRESIDENTE_CONSEJO];
// Managers also see unpublished rows. Every other tenant member sees published rows only.
export const MANAGER_READ_ROLES: readonly RoleId[] = [Role.ADMIN_PH, Role.PRESIDENTE_CONSEJO];

export type Audience =
  | { kind: "conjunto" }
  | { kind: "torre"; tower: string }
  | { kind: "unidad"; unitId: string };

export type AnnouncementInput = {
  title: string;
  body: string;
  layer: AnnouncementLayer;
  audience: Audience;
  crisisCategory: CrisisCategory | null;
  justification: string | null;
  /** Crisis only: the user who approved it. Never the publisher (RN-6, migration 0129). */
  approverId: string | null;
};

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };
export type RoleDecision = { ok: true } | { ok: false; error: "forbidden_role" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Validates the body of POST /v1/communications/announcements. Returns a normalized value or a stable error code. */
export function validateAnnouncementInput(body: unknown): ValidationResult<AnnouncementInput> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return { ok: false, error: "invalid_body" };
  const raw = body as Record<string, unknown>;

  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (title.length === 0 || title.length > MAX_TITLE_LENGTH) return { ok: false, error: "invalid_title" };

  const text = typeof raw.body === "string" ? raw.body.trim() : "";
  if (text.length === 0 || text.length > MAX_BODY_LENGTH) return { ok: false, error: "invalid_content" };

  const layer = raw.layer;
  if (!isAnnouncementLayer(layer)) return { ok: false, error: "invalid_layer" };
  if (!PR1_LAYERS.includes(layer)) return { ok: false, error: "layer_not_available" };

  const audience = parseAudience(raw.audience);
  if (!audience) return { ok: false, error: "invalid_audience" };

  if (layer !== "crisis") {
    if (raw.crisisCategory !== undefined && raw.crisisCategory !== null) return { ok: false, error: "invalid_crisis_category" };
    if (raw.justification !== undefined && raw.justification !== null) return { ok: false, error: "justification_not_allowed" };
    if (raw.approverId !== undefined && raw.approverId !== null) return { ok: false, error: "approver_not_allowed" };
    return { ok: true, value: { title, body: text, layer, audience, crisisCategory: null, justification: null, approverId: null } };
  }

  const crisis = crisisRequirements(raw.crisisCategory, raw.justification, raw.approverId);
  if (!crisis.ok) return crisis;
  return {
    ok: true,
    value: {
      title,
      body: text,
      layer,
      audience,
      crisisCategory: crisis.value.category,
      justification: crisis.value.justification,
      approverId: crisis.value.approverId,
    },
  };
}

/**
 * RN-6 (spec M6 §4): crisis needs a physical-safety category, a written justification and a registered
 * approver. The approver is validated as a real identity by the handler (another member of the coproperty
 * holding a CRISIS_APPROVER_ROLES role); here only presence and shape are checked. `created_by` is never
 * used as the approver.
 */
function crisisRequirements(
  category: unknown,
  justification: unknown,
  approver: unknown,
): ValidationResult<{ category: CrisisCategory; justification: string; approverId: string }> {
  if (category === undefined || category === null) return { ok: false, error: "crisis_category_required" };
  if (!isCrisisCategory(category)) return { ok: false, error: "invalid_crisis_category" };
  const reason = typeof justification === "string" ? justification.trim() : "";
  if (reason.length === 0) return { ok: false, error: "justification_required" };
  if (reason.length > MAX_JUSTIFICATION_LENGTH) return { ok: false, error: "justification_too_long" };
  const approverId = typeof approver === "string" ? approver.trim() : "";
  if (approverId.length === 0) return { ok: false, error: "approver_required" };
  if (approverId.length > MAX_APPROVER_LENGTH) return { ok: false, error: "invalid_approver" };
  return { ok: true, value: { category, justification: reason, approverId } };
}

function parseAudience(value: unknown): Audience | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (raw.kind === "conjunto") return { kind: "conjunto" };
  if (raw.kind === "torre") {
    const tower = typeof raw.tower === "string" ? raw.tower.trim() : "";
    if (tower.length === 0 || tower.length > MAX_TOWER_LENGTH) return null;
    return { kind: "torre", tower };
  }
  if (raw.kind === "unidad") {
    if (typeof raw.unitId !== "string" || !UUID_RE.test(raw.unitId)) return null;
    return { kind: "unidad", unitId: raw.unitId };
  }
  return null;
}

function isAnnouncementLayer(value: unknown): value is AnnouncementLayer {
  return typeof value === "string" && (ANNOUNCEMENT_LAYERS as readonly string[]).includes(value);
}

function isCrisisCategory(value: unknown): value is CrisisCategory {
  return typeof value === "string" && (CRISIS_CATEGORIES as readonly string[]).includes(value);
}

/** Role gate for a layer. Any publish needs ANNOUNCE_ROLES; crisis narrows it to CRISIS_ROLES. */
export function decideAnnounceRoles(layer: AnnouncementLayer, roles: readonly RoleId[]): RoleDecision {
  if (!roles.some((r) => ANNOUNCE_ROLES.includes(r))) return { ok: false, error: "forbidden_role" };
  if (layer === "crisis" && !roles.some((r) => CRISIS_ROLES.includes(r))) return { ok: false, error: "forbidden_role" };
  return { ok: true };
}

/** Announcement ids are uuids; anything else cannot name a row and answers 404 before any query. */
export function isAnnouncementId(value: string): boolean {
  return UUID_RE.test(value);
}

/** Managers read unpublished rows; everyone else reads published rows only (spec M6 §3). */
export function canReadUnpublished(roles: readonly RoleId[]): boolean {
  return roles.some((r) => MANAGER_READ_ROLES.includes(r));
}

/** Idempotency-Key: 8 to 128 printable ASCII characters, same rule as the platform billing endpoints. */
export function parseIdempotencyKey(raw: string | null): ValidationResult<string> {
  const key = raw?.trim() ?? "";
  if (key.length < IDEMPOTENCY_KEY_MIN || key.length > IDEMPOTENCY_KEY_MAX || !/^[\x21-\x7e]+$/.test(key)) {
    return { ok: false, error: "idempotency_key_required" };
  }
  return { ok: true, value: key };
}

/**
 * Fingerprint of the normalized input. A replay with the same Idempotency-Key must carry the same fingerprint;
 * otherwise the key was reused for a different announcement (409). Keys are built here in a fixed order.
 */
export function fingerprintAnnouncement(input: AnnouncementInput): string {
  const canonical = JSON.stringify({
    title: input.title,
    body: input.body,
    layer: input.layer,
    audience: input.audience,
    crisisCategory: input.crisisCategory,
    justification: input.justification,
    approverId: input.approverId,
  });
  return createHash("sha256").update(canonical).digest("hex");
}

/** Clamps the list limit: absent means the default; anything outside 1..100 is refused. */
export function parseListLimit(raw: string | null): ValidationResult<number> {
  if (raw === null || raw === "") return { ok: true, value: DEFAULT_LIST_LIMIT };
  if (!/^\d+$/.test(raw)) return { ok: false, error: "invalid_limit" };
  const n = Number(raw);
  if (n < 1 || n > MAX_LIST_LIMIT) return { ok: false, error: "invalid_limit" };
  return { ok: true, value: n };
}
