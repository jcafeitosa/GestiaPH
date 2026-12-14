// Web push subscription rules (M65 push slice). Pure validation. No I/O and no push library.
// Web Push (VAPID) is the first provider. FCM and APNs plug in behind PushProvider later.

export const MAX_ENDPOINT_LENGTH = 2048;
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;

export type PushSubscriptionInput = { endpoint: string; p256dh: string; auth: string };
export type PushSubscriptionValidation =
  | { ok: true; value: PushSubscriptionInput }
  | { ok: false; error: string; message: string };

/** Browser push endpoints are https URLs. A plain http or a bare host is refused. */
export function isValidPushEndpoint(value: string): boolean {
  if (value.length === 0 || value.length > MAX_ENDPOINT_LENGTH) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.length > 0;
  } catch {
    return false;
  }
}

/** Validates the body of POST /v1/push/subscriptions, as sent by PushManager.subscribe().toJSON(). */
export function validatePushSubscription(body: unknown): PushSubscriptionValidation {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "invalid_body", message: "El cuerpo de la solicitud no es válido." };
  }
  const raw = body as Record<string, unknown>;
  if (typeof raw.endpoint !== "string" || !isValidPushEndpoint(raw.endpoint)) {
    return { ok: false, error: "invalid_endpoint", message: "El endpoint de notificaciones no es válido. Debe ser una URL https." };
  }
  if (typeof raw.p256dh !== "string" || !BASE64URL_RE.test(raw.p256dh) || raw.p256dh.length < 40) {
    return { ok: false, error: "invalid_keys", message: "Las claves de la suscripción no son válidas." };
  }
  if (typeof raw.auth !== "string" || !BASE64URL_RE.test(raw.auth) || raw.auth.length < 10) {
    return { ok: false, error: "invalid_keys", message: "Las claves de la suscripción no son válidas." };
  }
  return { ok: true, value: { endpoint: raw.endpoint, p256dh: raw.p256dh, auth: raw.auth } };
}

/** Provider seam: Web Push now; FCM and APNs implement the same contract later. */
export type PushMessage = {
  title: string;
  body: string;
  url?: string;
  /**
   * Urgent priority (US-5): `high` asks the provider for priority delivery (web push `urgency: "high"`;
   * FCM/APNs plug in behind the same field later). Absent = normal priority. Providers that cannot
   * honor it still deliver; it is a request, not a guarantee.
   */
  priority?: "normal" | "high";
};
export type PushDeliveryResult = { delivered: boolean; gone: boolean };
export interface PushProvider {
  readonly name: "web-push" | "fcm" | "apns";
  send(subscription: PushSubscriptionInput, message: PushMessage): Promise<PushDeliveryResult>;
}
