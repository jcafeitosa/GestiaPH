// CCTV camera rules (M65 slice 5a). Pure validation only: no I/O, no database, no LiveKit calls.
// An RTSP URL can carry credentials. It is sent once to LiveKit ingress and never stored in our database.

export const CAMERA_KINDS = ["rtsp", "rtmp", "whip"] as const;
export type CameraKind = (typeof CAMERA_KINDS)[number];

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

export type CameraValidation = { ok: true; value: CameraInput } | { ok: false; error: string };

export function canManageCameras(roles: readonly string[]): boolean {
  return roles.some((r) => (CAMERA_MANAGER_ROLES as readonly string[]).includes(r));
}

/** RTSP or RTSPS URL with a host, no whitespace, and a length cap. Credentials are allowed (they go to LiveKit only). */
export function isValidRtspUrl(value: string): boolean {
  if (value.length > MAX_RTSP_URL_LENGTH) return false;
  if (/\s/.test(value)) return false;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  return (parsed.protocol === "rtsp:" || parsed.protocol === "rtsps:") && parsed.hostname.length > 0;
}

/** Validates the POST /v1/cctv/cameras body. RTSP needs a URL; RTMP and WHIP get their keys from LiveKit, so no URL. */
export function validateCameraInput(body: unknown): CameraValidation {
  if (typeof body !== "object" || body === null) return { ok: false, error: "invalidBody" };
  const raw = body as Record<string, unknown>;

  if (typeof raw.name !== "string" || raw.name.trim().length === 0 || raw.name.trim().length > MAX_CAMERA_NAME_LENGTH) {
    return { ok: false, error: "invalidName" };
  }
  if (typeof raw.kind !== "string" || !(CAMERA_KINDS as readonly string[]).includes(raw.kind)) {
    return { ok: false, error: "invalidKind" };
  }
  const kind = raw.kind as CameraKind;

  let location: string | null = null;
  if (raw.location !== undefined && raw.location !== null) {
    if (typeof raw.location !== "string" || raw.location.trim().length > MAX_CAMERA_LOCATION_LENGTH) {
      return { ok: false, error: "invalidLocation" };
    }
    location = raw.location.trim().length > 0 ? raw.location.trim() : null;
  }

  if (kind === "rtsp") {
    if (typeof raw.rtspUrl !== "string" || !isValidRtspUrl(raw.rtspUrl.trim())) {
      return { ok: false, error: "invalidRtspUrl" };
    }
    return { ok: true, value: { name: raw.name.trim(), location, kind, rtspUrl: raw.rtspUrl.trim() } };
  }
  if (raw.rtspUrl !== undefined && raw.rtspUrl !== null) return { ok: false, error: "urlNotAllowedForKind" };
  return { ok: true, value: { name: raw.name.trim(), location, kind, rtspUrl: null } };
}
