// Administración de NAS (M70 fatia 2b). Solo admin_ph. Las credenciales en claro salen una sola vez, en la respuesta.
import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { Role } from "../../auth/roles.ts";
import { env } from "../../env.ts";
import { parseEncryptionKey } from "./nas-crypto.ts";
import { createNasDevice, NasIdentifierTakenError, NasKeyMissingError, rotateNasApiKey, rotateRadiusSecret } from "./nas-service.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAS_ID_RE = /^[A-Za-z0-9._-]{1,64}$/;

function encryptionKey(): Buffer | null {
  return parseEncryptionKey(env.WIFI.RADIUS_NAS_SECRET_KEY);
}

async function adminContext(request: Request) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.includes(Role.ADMIN_PH)) return errorResponse("forbiddenRole");
  return ctxOrErr;
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => undefined);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

export async function handleCreateNasDevice(request: Request): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  const nasIdentifier = typeof body?.nasIdentifier === "string" ? body.nasIdentifier : "";
  const model = body?.model === "mikrotik" || body?.model === "unifi" ? body.model : null;
  if (!NAS_ID_RE.test(nasIdentifier) || !model) return errorResponse("validationFailed");
  try {
    const created = await createNasDevice(ctxOrErr, { nasIdentifier, model }, encryptionKey());
    return Response.json({ nas: created }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    if (err instanceof NasKeyMissingError) return errorResponse("wifiGuestUnavailable");
    if (err instanceof NasIdentifierTakenError) return errorResponse("wifiUsernameTaken");
    throw err;
  }
}

export async function handleRotateNasApiKey(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(id)) return errorResponse("wifiCredentialNotFound");
  try {
    const rotated = await rotateNasApiKey(ctxOrErr, id, encryptionKey());
    if (!rotated) return errorResponse("wifiCredentialNotFound");
    return Response.json({ apiKey: rotated.apiKey }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    if (err instanceof NasKeyMissingError) return errorResponse("wifiCredentialNotFound");
    throw err;
  }
}

export async function handleRotateRadiusSecret(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(id)) return errorResponse("wifiCredentialNotFound");
  try {
    const rotated = await rotateRadiusSecret(ctxOrErr, id, encryptionKey());
    if (!rotated) return errorResponse("wifiCredentialNotFound");
    return Response.json({ radiusSecret: rotated.radiusSecret }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    if (err instanceof NasKeyMissingError) return errorResponse("wifiGuestUnavailable");
    throw err;
  }
}
