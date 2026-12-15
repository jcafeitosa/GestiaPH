// Endpoint interno para rlm_rest de FreeRADIUS (M70 fatia 2). Cada NAS llama con su propia API key y su identificador,
// dentro de la URL de su copropiedad. La rota solo es alcanzable desde la red interna (ver spec M70 sección 17).
import { radiusCopropertyLimiter, radiusUserLimiter } from "./rate-limit.ts";
import { authorizeWifiLogin } from "./radius-authorize.ts";
import { authenticateNas, resolveCopropertyScope } from "./nas-service.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAS_ID_RE = /^[A-Za-z0-9._-]{1,64}$/;
// rlm_rest wire shape (RF-180, proven against FreeRADIUS 3.2.11): responses are flat
// `control:<attr>` keys with structured values; the nested `{control:{...}}` form is ignored
// by the daemon ("Value key missing"). Status codes also drive the decision (200/401).
const REJECT = () => Response.json({ "control:Auth-Type": { value: ["Reject"] } }, { status: 401 });

const TOO_MANY = (retryAfter: number) =>
  Response.json({ "control:Auth-Type": { value: ["Reject"] } }, { status: 429, headers: { "retry-after": String(retryAfter) } });

/** Reads a string field in plain shape or in rlm_rest structured shape (`{value: [string]}`). */
function restStringField(b: Record<string, unknown>, plain: string, restName: string): string {
  const direct = b[plain];
  if (typeof direct === "string") return direct;
  const structured = b[restName];
  if (structured && typeof structured === "object") {
    const value = (structured as { value?: unknown }).value;
    if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  }
  return "";
}

function bearer(request: Request): string | null {
  const h = request.headers.get("authorization");
  if (!h?.startsWith("Bearer ")) return null;
  const token = h.slice(7).trim();
  return token.length >= 40 ? token : null;
}

/** Autentica la petición de un NAS (URL de copropiedad + x-radius-nas + API key). Reutilizable por otras rutas internas. */
export async function authenticateNasRequest(
  request: Request,
  copropertyId: string,
): Promise<{ managementCompanyId: string } | null> {
  if (!UUID_RE.test(copropertyId)) return null;
  const nasIdentifier = request.headers.get("x-radius-nas") ?? "";
  const apiKey = bearer(request);
  if (!apiKey || !NAS_ID_RE.test(nasIdentifier)) return null;
  const scope = await resolveCopropertyScope(copropertyId);
  if (!scope) return null;
  const nas = await authenticateNas({ copropertyId, managementCompanyId: scope.managementCompanyId, nasIdentifier, apiKey });
  return nas ? { managementCompanyId: scope.managementCompanyId } : null;
}

export async function handleRadiusAuthorize(request: Request, copropertyId: string): Promise<Response> {
  if (!UUID_RE.test(copropertyId)) return REJECT();
  if (!radiusCopropertyLimiter.allow(copropertyId)) return TOO_MANY(radiusCopropertyLimiter.retryAfterSeconds(copropertyId));
  const nasIdentifier = request.headers.get("x-radius-nas") ?? "";
  const apiKey = bearer(request);
  if (!apiKey || !NAS_ID_RE.test(nasIdentifier)) return REJECT();

  const body: unknown = await request.json().catch(() => undefined);
  const b = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  // The daemon sends rlm_rest's structured JSON encoding
  // (`{"User-Name": {"type": "string", "value": ["..."]}, ...}`); direct callers may send the
  // plain `{username, password}` shape. Both are read here; anything else is empty (refused).
  const username = restStringField(b, "username", "User-Name");
  const password = restStringField(b, "password", "User-Password");
  if (!username || !password) return REJECT();

  const scope = await resolveCopropertyScope(copropertyId);
  if (!scope) return REJECT();
  const nas = await authenticateNas({ copropertyId, managementCompanyId: scope.managementCompanyId, nasIdentifier, apiKey });
  if (!nas) return REJECT();

  // Solo un NAS autenticado consume el límite por usuario: un tercero sin API key no puede bloquear a un residente.
  const userKey = `${copropertyId}|${username.toLowerCase()}`;
  if (!radiusUserLimiter.allow(userKey)) return TOO_MANY(radiusUserLimiter.retryAfterSeconds(userKey));

  const decision = await authorizeWifiLogin({ copropertyId, managementCompanyId: scope.managementCompanyId, username, password });
  if (!decision.accept) return REJECT();
  // Wi-Fi de evento: el daemon limita las sesiones simultáneas del usuario a la ocupación máxima del espacio.
  const acceptBody: Record<string, { value: Array<string | number> }> = {
    "control:Auth-Type": { value: ["Accept"] },
  };
  if (decision.simultaneousUse) acceptBody["control:Simultaneous-Use"] = { value: [decision.simultaneousUse] };
  return Response.json(acceptBody);
}

