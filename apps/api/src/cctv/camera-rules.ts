// CCTV camera rules (M65 slice 5a). Pure validation only: no I/O, no database, no LiveKit calls.
// An RTSP URL can carry credentials. It is sent once to LiveKit ingress and never stored in our database.
// Destination is validated (RF-179): loopback, private, link-local/cloud-metadata and other
// non-public literal hosts are refused, so a manager role cannot steer the ingress into SSRF.

export const CAMERA_KINDS = ["rtsp", "rtmp", "whip"] as const;
export type CameraKind = (typeof CAMERA_KINDS)[number];

import { isInternalHost } from "../security/ssrf-host.ts";

export const MAX_CAMERA_NAME_LENGTH = 80;
export const MAX_CAMERA_LOCATION_LENGTH = 120;
export const MAX_RTSP_URL_LENGTH = 512;

/** Roles that may register and remove cameras. Spec M65 says seguridad; this maps to staff and admin_ph until that role exists. */
export const CAMERA_MANAGER_ROLES = ["staff", "admin_ph"] as const;

export type CameraInput = {
  name: string;
  location: string | null;
  kind: CameraKind;
  rtspUrl: string | null;
};

/** A failed check carries the snake_case code and the es-CO message that the route returns as its error body. */
export type CameraValidation = { ok: true; value: CameraInput } | { ok: false; error: string; message: string };

export function canManageCameras(roles: readonly string[]): boolean {
  return roles.some((r) => (CAMERA_MANAGER_ROLES as readonly string[]).includes(r));
}

/**
 * RTSP or RTSPS URL with a public host, no whitespace, and a length cap. Credentials are allowed
 * (they go to LiveKit only and authenticate the camera), but the destination host itself must be
 * public: private, loopback, link-local/metadata, CGNAT and obfuscated numeric forms are refused
 * (security/ssrf-host.ts). DNS rebinding of a public name is covered by the egress policy of the
 * environment, since the ingress — not this process — resolves the camera host.
 */
export function isValidRtspUrl(value: string): boolean {
  if (value.length > MAX_RTSP_URL_LENGTH) return false;
  if (/\s/.test(value)) return false;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (parsed.protocol !== "rtsp:" && parsed.protocol !== "rtsps:") return false;
  return parsed.hostname.length > 0 && !isInternalHost(parsed.hostname);
}

/** Validates the POST /v1/cctv/cameras body. RTSP needs a URL; RTMP and WHIP get their keys from LiveKit, so no URL. */
export function validateCameraInput(body: unknown): CameraValidation {
  if (typeof body !== "object" || body === null) return { ok: false, error: "invalid_body", message: "El cuerpo de la solicitud no es válido." };
  const raw = body as Record<string, unknown>;

  if (typeof raw.name !== "string" || raw.name.trim().length === 0 || raw.name.trim().length > MAX_CAMERA_NAME_LENGTH) {
    return {
      ok: false,
      error: "invalid_name",
      message: "El nombre de la cámara es obligatorio y no puede superar 80 caracteres.",
    };
  }
  if (typeof raw.kind !== "string" || !(CAMERA_KINDS as readonly string[]).includes(raw.kind)) {
    return { ok: false, error: "invalid_kind", message: "El tipo de cámara no es válido." };
  }
  const kind = raw.kind as CameraKind;

  let location: string | null = null;
  if (raw.location !== undefined && raw.location !== null) {
    if (typeof raw.location !== "string" || raw.location.trim().length > MAX_CAMERA_LOCATION_LENGTH) {
      return { ok: false, error: "invalid_location", message: "La ubicación no es válida. Máximo 120 caracteres." };
    }
    location = raw.location.trim().length > 0 ? raw.location.trim() : null;
  }

  if (kind === "rtsp") {
    if (typeof raw.rtspUrl !== "string" || !isValidRtspUrl(raw.rtspUrl.trim())) {
      return { ok: false, error: "invalid_rtsp_url", message: "La URL RTSP no es válida." };
    }
    return { ok: true, value: { name: raw.name.trim(), location, kind, rtspUrl: raw.rtspUrl.trim() } };
  }
  if (raw.rtspUrl !== undefined && raw.rtspUrl !== null) return {
    ok: false,
    error: "url_not_allowed_for_kind",
    message: "Solo las cámaras RTSP aceptan una URL.",
  };
  return { ok: true, value: { name: raw.name.trim(), location, kind, rtspUrl: null } };
}
