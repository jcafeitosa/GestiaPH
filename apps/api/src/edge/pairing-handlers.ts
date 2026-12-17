// HTTP layer for edge pairing (ADR-031, M71 P2 slice 2). The announce and status routes are public on purpose: the
// appliance has no account. They are rate limited and expose only hashes' consequences, never a stored secret.
import { Role } from "../auth/roles.ts";
import { errorResponse } from "../tenant/errors.ts";
import { rateLimitIpKey } from "../security/client-ip.ts";
import { clientIp } from "../tenant/audit.ts";
import { requireTenantContext } from "../tenant/guard.ts";
import { FixedWindowLimiter } from "../modules/wifi/rate-limit.ts";
import { normalizePairingCode } from "./enrollment.ts";
import { ingestEdgeEvent } from "./event-ingest.ts";
import {
  announceDevice,
  announceStatus,
  claimPairing,
  EdgeDeviceNameTakenError,
  EdgePairingInvalidError,
} from "./pairing-service.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CLAIM_ROLES: readonly string[] = [Role.ADMIN_PH, Role.PORTERIA];
const INGEST_ROLES: readonly string[] = [Role.ADMIN_PH, Role.PORTERIA];
const MAX_DEVICE_NAME = 80;

/** Per client address: appliances announce once at boot, so a low ceiling stops row flooding. */
export const announceLimiter = new FixedWindowLimiter(10, 60_000);
/** Per appliance poll token. */
export const statusLimiter = new FixedWindowLimiter(60, 60_000);
/** Per user: attempts to guess a code. */
export const claimLimiter = new FixedWindowLimiter(10, 5 * 60_000);
/** Per user: detection events are frequent, but a ceiling stops a tenant user from flooding edge_event. */
export const ingestLimiter = new FixedWindowLimiter(600, 60_000);

/**
 * Trusts X-Real-IP only because the web nginx overwrites it from $remote_addr. X-Forwarded-For is client-controlled and
 * must not pick the bucket. A direct caller to the API port can set X-Real-IP: that is accepted because the dev port is
 * loopback-only and the k8s NetworkPolicy admits only web pods (infra/deploy/base/network-policy.yaml).
 */
function clientAddress(request: Request): string {
  const ip = clientIp(request);
  return ip ? rateLimitIpKey(ip) : "unknown";
}

function tooMany(retryAfter: number): Response {
  const res = errorResponse("edgeRateLimited");
  res.headers.set("retry-after", String(retryAfter));
  return res;
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => undefined);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

export async function handleEdgeAnnounce(request: Request): Promise<Response> {
  const addr = clientAddress(request);
  if (!announceLimiter.allow(addr)) return tooMany(announceLimiter.retryAfterSeconds(addr));
  const body = await readJson(request);
  const deviceKey = typeof body?.device_key === "string" ? body.device_key : "";
  if (!UUID_RE.test(deviceKey)) return errorResponse("validationFailed");
  const result = await announceDevice(deviceKey.toLowerCase());
  return Response.json(
    { code: result.code, poll_token: result.pollToken, expires_at: result.expiresAt.toISOString() },
    { status: 201 },
  );
}

export async function handleEdgeAnnounceStatus(request: Request): Promise<Response> {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (token.length < 40) return errorResponse("unauthenticated");
  if (!statusLimiter.allow(token)) return tooMany(statusLimiter.retryAfterSeconds(token));
  const status = await announceStatus(token);
  if (status.status === "claimed") {
    return Response.json({ status: "claimed", device_id: status.deviceId, coproperty_id: status.copropertyId });
  }
  return Response.json(status);
}

export async function handleClaimEdgePairing(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.some((r) => CLAIM_ROLES.includes(r))) return errorResponse("forbiddenRole");
  if (!claimLimiter.allow(ctxOrErr.userId)) return tooMany(claimLimiter.retryAfterSeconds(ctxOrErr.userId));

  const body = await readJson(request);
  const code = typeof body?.code === "string" ? normalizePairingCode(body.code) : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (code.length !== 8 || name.length === 0 || name.length > MAX_DEVICE_NAME) return errorResponse("validationFailed");
  try {
    const device = await claimPairing(ctxOrErr, { code, name });
    return Response.json({ device }, { status: 201 });
  } catch (err) {
    if (err instanceof EdgePairingInvalidError) return errorResponse("edgePairingInvalid");
    if (err instanceof EdgeDeviceNameTakenError) return errorResponse("edgeDeviceNameTaken");
    throw err;
  }
}

/**
 * Stores one detection event (gp.edge.event.v1) for the authenticated tenant. The coproperty always comes from the
 * authenticated tenant context, never from the body: it is passed as the cert-bound coproperty, so validateEdgeEvent
 * rejects any body naming another tenant. The device must be enrolled in that coproperty (checked in ingest).
 *
 * Trust boundary: device_id comes from the body under a human session. It stands in for the mTLS client-certificate
 * identity that does not exist yet (no cert fingerprint is verified on this path); the only device checks are that the
 * id matches the body and that an enrolled device with that id exists in the tenant. Do not expose this route to
 * device credentials until certificate identity is wired.
 */
export async function handleEdgeEventIngest(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.some((r) => INGEST_ROLES.includes(r))) return errorResponse("forbiddenRole");
  if (!ingestLimiter.allow(ctxOrErr.userId)) return tooMany(ingestLimiter.retryAfterSeconds(ctxOrErr.userId));

  const body = await readJson(request);
  if (!body) return errorResponse("validationFailed");
  const deviceId = typeof body.device_id === "string" ? body.device_id : "";
  const result = await ingestEdgeEvent(ctxOrErr, body, {
    coproperty_id: ctxOrErr.copropertyId,
    device_id: deviceId,
  });
  if (result.status === "stored") {
    return Response.json(
      { status: result.status, event_id: result.eventId, camera_linked: result.cameraLinked },
      { status: 201 },
    );
  }
  if (result.status === "duplicate") {
    return Response.json({ status: result.status, event_id: result.eventId }, { status: 200 });
  }
  const status =
    result.code === "tenant_mismatch" || result.code === "device_not_enrolled"
      ? 403
      : result.code === "device_unknown"
        ? 404
        : 400;
  return Response.json({ code: result.code, error: result.error }, { status });
}
