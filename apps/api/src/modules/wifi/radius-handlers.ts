// Endpoint interno para rlm_rest de FreeRADIUS (M70 fatia 2). Cada NAS llama con su propia API key y su identificador,
// dentro de la URL de su copropiedad. La rota solo es alcanzable desde la red interna (ver spec M70 sección 17).
import { authorizeResidentLogin } from "./radius-authorize.ts";
import { env } from "../../env.ts";
import { parseEncryptionKey } from "./nas-crypto.ts";
import { authenticateNas, resolveCopropertyScope } from "./nas-service.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAS_ID_RE = /^[A-Za-z0-9._-]{1,64}$/;
const REJECT = () => Response.json({ control: { "Auth-Type": "Reject" } }, { status: 401 });

function bearer(request: Request): string | null {
  const h = request.headers.get("authorization");
  if (!h?.startsWith("Bearer ")) return null;
  const token = h.slice(7).trim();
  return token.length >= 40 ? token : null;
}

export async function handleRadiusAuthorize(request: Request, copropertyId: string): Promise<Response> {
  if (!UUID_RE.test(copropertyId)) return REJECT();
  const nasIdentifier = request.headers.get("x-radius-nas") ?? "";
  const apiKey = bearer(request);
  if (!apiKey || !NAS_ID_RE.test(nasIdentifier)) return REJECT();

  const body: unknown = await request.json().catch(() => undefined);
  const b = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const username = typeof b.username === "string" ? b.username : "";
  const password = typeof b.password === "string" ? b.password : "";
  if (!username || !password) return REJECT();

  // Sin clave de cifrado configurada no hay pepper para verificar la API key: se rechaza (fail closed).
  const pepper = parseEncryptionKey(env.WIFI.RADIUS_NAS_SECRET_KEY);
  if (!pepper) return REJECT();

  const scope = await resolveCopropertyScope(copropertyId);
  if (!scope) return REJECT();
  const nas = await authenticateNas({ copropertyId, managementCompanyId: scope.managementCompanyId, nasIdentifier, apiKey, pepper });
  if (!nas) return REJECT();

  const ok = await authorizeResidentLogin({ copropertyId, managementCompanyId: scope.managementCompanyId, username, password });
  if (!ok) return REJECT();
  return Response.json({ control: { "Auth-Type": "Accept" }, reply: {} });
}

