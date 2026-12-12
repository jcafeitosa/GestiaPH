// Rutas del Wi-Fi de evento para quien reservó (M70 §16, D-11): ver sus credenciales activas y regenerar la contraseña.
import { Role } from "../../auth/roles.ts";
import { env } from "../../env.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { listBookerEventCredentials, regenerateEventPassword } from "./event-service.ts";
import { parseEncryptionKey } from "./nas-crypto.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOOKER_ROLES: readonly string[] = [Role.RESIDENTE, Role.COPROPIETARIO];
const NO_STORE = { "cache-control": "no-store" } as const;

async function bookerContext(request: Request) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.some((r) => BOOKER_ROLES.includes(r))) return errorResponse("forbiddenRole");
  return ctxOrErr;
}

export async function handleListEventCredentials(request: Request): Promise<Response> {
  const ctxOrErr = await bookerContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const key = parseEncryptionKey(env.WIFI.RADIUS_NAS_SECRET_KEY);
  if (!key) return errorResponse("wifiGuestUnavailable");
  return Response.json({ credentials: await listBookerEventCredentials(ctxOrErr, key) }, { headers: NO_STORE });
}

export async function handleRegenerateEventPassword(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await bookerContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(id)) return errorResponse("wifiCredentialNotFound");
  const key = parseEncryptionKey(env.WIFI.RADIUS_NAS_SECRET_KEY);
  if (!key) return errorResponse("wifiGuestUnavailable");
  const credential = await regenerateEventPassword(ctxOrErr, id, key);
  if (!credential) return errorResponse("wifiCredentialNotFound");
  return Response.json({ credential }, { headers: NO_STORE });
}
