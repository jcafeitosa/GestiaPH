// Walkie channel management rules (M65 slice 10). Pure validation and the admin-only gate. No I/O.

export const CHANNEL_MANAGER_ROLES = ["admin_ph"] as const;
export const MAX_CHANNEL_NAME_LENGTH = 60;
/** Lowercase slug: starts with a letter, letters digits and hyphens, 2 to 40 characters. */
const SLUG_RE = /^[a-z][a-z0-9-]{1,39}$/;

export type ChannelInput = { slug: string; displayName: string };
export type ChannelValidation = { ok: true; value: ChannelInput } | { ok: false; error: string };

export function canManageChannels(roles: readonly string[]): boolean {
  return roles.some((r) => (CHANNEL_MANAGER_ROLES as readonly string[]).includes(r));
}

/** Validates the POST /v1/calls/walkie/channels body. The slug is the stable key; the display name is free text. */
export function validateChannelInput(body: unknown): ChannelValidation {
  if (typeof body !== "object" || body === null) return { ok: false, error: "invalid_body" };
  const raw = body as Record<string, unknown>;
  if (typeof raw.slug !== "string" || !SLUG_RE.test(raw.slug)) return { ok: false, error: "invalid_slug" };
  if (typeof raw.displayName !== "string") return { ok: false, error: "invalid_display_name" };
  const displayName = raw.displayName.trim();
  if (displayName.length === 0 || displayName.length > MAX_CHANNEL_NAME_LENGTH) {
    return { ok: false, error: "invalid_display_name" };
  }
  return { ok: true, value: { slug: raw.slug, displayName } };
}

/**
 * Walkie token admission (M65 slice 10). The channel must exist in the caller's coproperty (RLS hides the others, so a
 * foreign channel reads as missing). A channel manager (admin_ph) joins any channel; anyone else needs a membership row.
 */
export function decideWalkieAdmission(input: {
  channelExists: boolean;
  roles: readonly string[];
  isMember: boolean;
}): { ok: true } | { ok: false; status: 404 | 403; error: "channel_not_found" | "not_channel_member" } {
  if (!input.channelExists) return { ok: false, status: 404, error: "channel_not_found" };
  if (canManageChannels(input.roles)) return { ok: true };
  if (!input.isMember) return { ok: false, status: 403, error: "not_channel_member" };
  return { ok: true };
}
