// Rutas de Wi-Fi de áreas comuns, fatia 1 (M70 §4.2 y §5.2). Residente gerencia só as próprias credenciais.
// Portería e administración leem a senha diária do convidado; a senha nunca é persistida.
import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { Role } from "../../auth/roles.ts";
import { env } from "../../env.ts";
import { currentGuestPassword } from "./guest-service.ts";
import {
  changeResidentPassword,
  createResidentCredential,
  listResidentCredentials,
  revokeResidentCredential,
  WifiCredentialLimitError,
  WifiUsernameTakenError,
} from "./service.ts";
import { parseCredentialInput, validateResidentPassword } from "./validate.ts";
import { DEFAULT_TIME_ZONE } from "./guest-password.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RESIDENT_ROLES: readonly string[] = [Role.RESIDENTE, Role.COPROPIETARIO];
const GUEST_READ_ROLES: readonly string[] = [Role.PORTERIA, Role.ADMIN_PH];

async function residentContext(request: Request) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.some((r) => RESIDENT_ROLES.includes(r))) return errorResponse("forbiddenRole");
  return ctxOrErr;
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => undefined);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

export async function handleListWifiCredentials(request: Request): Promise<Response> {
  const ctxOrErr = await residentContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  return Response.json({ credentials: await listResidentCredentials(ctxOrErr) });
}

export async function handleCreateWifiCredential(request: Request): Promise<Response> {
  const ctxOrErr = await residentContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  const parsed = body ? parseCredentialInput(body) : null;
  if (!parsed) return errorResponse("validationFailed");
  if (!parsed.ok) return errorResponse(parsed.field === "username" ? "wifiUsernameInvalid" : "wifiPasswordInvalid");
  try {
    const credential = await createResidentCredential(ctxOrErr, parsed.value);
    return Response.json({ credential }, { status: 201 });
  } catch (err) {
    if (err instanceof WifiUsernameTakenError) return errorResponse("wifiUsernameTaken");
    if (err instanceof WifiCredentialLimitError) return errorResponse("wifiCredentialLimit");
    throw err;
  }
}

export async function handleChangeWifiPassword(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await residentContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(id)) return errorResponse("wifiCredentialNotFound");
  const body = await readJson(request);
  if (!body || !validateResidentPassword(body.password)) return errorResponse("wifiPasswordInvalid");
  const credential = await changeResidentPassword(ctxOrErr, id, body.password);
  if (!credential) return errorResponse("wifiCredentialNotFound");
  return Response.json({ credential });
}

export async function handleRevokeWifiCredential(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await residentContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(id)) return errorResponse("wifiCredentialNotFound");
  const credential = await revokeResidentCredential(ctxOrErr, id);
  if (!credential) return errorResponse("wifiCredentialNotFound");
  return Response.json({ credential });
}

/** Widget da portaria: senha do dia de `gest`. Sem persistência; a rotação é determinística. */
export async function handleGuestPasswordWidget(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.some((r) => GUEST_READ_ROLES.includes(r))) return errorResponse("forbiddenRole");
  const view = currentGuestPassword({
    masterKey: env.WIFI.WIFI_GUEST_MASTER_KEY ?? null,
    keyVersion: env.WIFI.WIFI_GUEST_MASTER_KEY_VERSION,
    copropertyId: ctxOrErr.copropertyId,
    now: new Date(),
    timeZone: DEFAULT_TIME_ZONE,
  });
  if (!view) return errorResponse("wifiGuestUnavailable");
  return Response.json({ guest: view }, { headers: { "cache-control": "no-store" } });
}
