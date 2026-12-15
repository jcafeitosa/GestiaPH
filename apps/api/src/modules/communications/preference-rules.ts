// M6 contact preferences (#559, US-4, spec M6 §6): pure validation for PUT /preferences/:channel.
// Persistence lives in store.ts; these rules decide what a channel may record before any query.
export const PREFERENCE_CHANNELS = ["in-app", "push", "email", "whatsapp", "sms"] as const;
export type PreferenceChannel = (typeof PREFERENCE_CHANNELS)[number];

/**
 * Channels this conjunto can record a preference for. `sms` has no provider (G-COMMS-EMAIL-SMS), so it is
 * refused as unavailable. WhatsApp can store opt-in/opt-out, but opting in needs the Habeas data consent
 * (RN-7): sending stays behind G-LEGAL-WHATSAPP.
 */
export const AVAILABLE_CHANNELS: readonly PreferenceChannel[] = ["in-app", "push", "email", "whatsapp"];

export const PREFERENCE_CATEGORIES = ["operativa", "comercial"] as const;
export type PreferenceCategory = (typeof PREFERENCE_CATEGORIES)[number];

/** Every preference written through the API is self-declared; a future channel flow may add other sources. */
export const PREFERENCE_SOURCE = "self_service";

export type PreferenceInput = {
  channel: PreferenceChannel;
  category: PreferenceCategory;
  optIn: boolean;
};

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Path channel: unknown values answer invalid_channel; known but unsupported ones answer channel_not_available. */
export function parsePreferenceChannel(raw: string | undefined): Parsed<PreferenceChannel> {
  const channel = PREFERENCE_CHANNELS.find((c) => c === raw);
  if (!channel) return { ok: false, error: "invalid_channel" };
  if (!AVAILABLE_CHANNELS.includes(channel)) return { ok: false, error: "channel_not_available" };
  return { ok: true, value: channel };
}

/**
 * Body: `category` and `opt_in` are required. WhatsApp opt-in additionally needs `consent: true`
 * (RN-7: no WhatsApp contact without a registered opt-in); opting out never needs consent.
 */
export function validatePreferenceInput(channel: PreferenceChannel, body: unknown): Parsed<PreferenceInput> {
  if (!isRecord(body)) return { ok: false, error: "invalid_preference" };
  const category = PREFERENCE_CATEGORIES.find((c) => c === body.category);
  if (!category) return { ok: false, error: "invalid_category" };
  if (typeof body.opt_in !== "boolean") return { ok: false, error: "invalid_opt_in" };
  if (channel === "whatsapp" && body.opt_in && body.consent !== true) {
    return { ok: false, error: "whatsapp_consent_required" };
  }
  return { ok: true, value: { channel, category, optIn: body.opt_in } };
}
