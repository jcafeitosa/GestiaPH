// Endpoint interno para rlm_rest de FreeRADIUS (M70 fatia 2). No usa sesión de usuario: exige el secreto compartido
// y un coproperty_id válido en la ruta. Responde en el formato de control de rlm_rest.
import { env } from "../../env.ts";
import { authorizeResidentLogin } from "./radius-authorize.ts";
import { sharedSecretMatches } from "./radius-secret.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function handleRadiusAuthorize(request: Request, copropertyId: string): Promise<Response> {
  const expected = env.WIFI.RADIUS_REST_SECRET;
  if (!expected) return Response.json({ error: "radius_unavailable" }, { status: 503 });
  if (!sharedSecretMatches(request.headers.get("x-radius-shared-secret"), expected)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!UUID_RE.test(copropertyId)) return Response.json({ control: { "Auth-Type": "Reject" } }, { status: 401 });
  const body: unknown = await request.json().catch(() => undefined);
  const b = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const username = typeof b.username === "string" ? b.username : "";
  const password = typeof b.password === "string" ? b.password : "";
  if (!username || !password) return Response.json({ control: { "Auth-Type": "Reject" } }, { status: 401 });
  const ok = await authorizeResidentLogin({ copropertyId, username, password });
  if (!ok) return Response.json({ control: { "Auth-Type": "Reject" } }, { status: 401 });
  return Response.json({ control: { "Auth-Type": "Accept" }, reply: {} });
}
