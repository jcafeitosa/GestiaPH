// Security alert rules (M65 slice 11): pure validation and role gates for panic and emergency broadcast.
// No I/O here, so the rules are covered by unit tests without a database.

export const ALERT_KINDS = ["panic", "emergency_broadcast"] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

export const MAX_ALERT_MESSAGE_LENGTH = 280;
export const MAX_ALERT_LOCATION_LENGTH = 120;

/** Roles allowed to send an emergency broadcast to the coproperty. Any member may press panic. */
export const BROADCAST_ROLES = ["porteria", "staff", "admin_ph"] as const;

export const ALERT_RAISED = "security.alert.raised.v1";

/** Minimum gap between two panic presses by the same user. Limits rate abuse; each press is still audited. */
export const PANIC_COOLDOWN_SECONDS = 30;

/** True when the last panic by this user is too recent to accept another one. */
export function isPanicInCooldown(lastPanicAt: Date | null, now: Date): boolean {
  if (!lastPanicAt) return false;
  return now.getTime() - lastPanicAt.getTime() < PANIC_COOLDOWN_SECONDS * 1000;
}

export type AlertInput = { kind: AlertKind; message: string | null; location: string | null };

export type AlertValidation = { ok: true; value: AlertInput } | { ok: false; error: string; message: string };

/** Whether the caller's roles allow raising this kind of alert. */
export function canRaiseAlert(kind: AlertKind, roles: readonly string[]): boolean {
  if (kind === "panic") return roles.length > 0;
  return roles.some((r) => (BROADCAST_ROLES as readonly string[]).includes(r));
}

function optionalText(value: unknown, max: number): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > max) return undefined;
  return trimmed;
}

/** Validates the POST /v1/security/alerts body. Broadcasts require a message; panic accepts an optional one. */
export function validateAlertInput(body: unknown): AlertValidation {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "invalid_body", message: "El cuerpo de la solicitud no es válido." };
  }
  const raw = body as Record<string, unknown>;
  if (typeof raw.kind !== "string" || !(ALERT_KINDS as readonly string[]).includes(raw.kind)) {
    return { ok: false, error: "invalid_kind", message: "El tipo de alerta no es válido." };
  }
  const kind = raw.kind as AlertKind;
  const message = optionalText(raw.message, MAX_ALERT_MESSAGE_LENGTH);
  if (message === undefined) {
    return { ok: false, error: "invalid_message", message: "El mensaje no es válido. Máximo 280 caracteres." };
  }
  if (kind === "emergency_broadcast" && message === null) {
    return { ok: false, error: "message_required", message: "Escribe un mensaje para la alerta de emergencia." };
  }
  const location = optionalText(raw.location, MAX_ALERT_LOCATION_LENGTH);
  if (location === undefined) {
    return { ok: false, error: "invalid_location", message: "La ubicación no es válida. Máximo 120 caracteres." };
  }
  return { ok: true, value: { kind, message, location } };
}
