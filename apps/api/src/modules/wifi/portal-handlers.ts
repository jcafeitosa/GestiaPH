// Contenido del portal cautivo (M70 §15, D-12). Lo llama el portal del hotspot con las credenciales del NAS. Siempre
// responde 200: sin contenido, con fuente caída o con anuncios desligados el resultado es { banner: null }, de modo que el
// acceso nunca espera ni depende del banner. Un NAS no autenticado recibe 401.
import { authenticateNasRequest } from "./radius-handlers.ts";
import { radiusCopropertyLimiter } from "./rate-limit.ts";
import { selectPortalBanner, type CredentialKind } from "./portal-banner.ts";

const KINDS: readonly CredentialKind[] = ["residente", "convidado", "evento"];
const AREA_RE = /^[A-Za-z0-9._-]{1,64}$/;

export async function handlePortalBanner(request: Request, copropertyId: string): Promise<Response> {
  const unauthorized = () => Response.json({ error: "unauthorized", message: "Credenciales no válidas." }, { status: 401 });
  if (!radiusCopropertyLimiter.allow(`portal|${copropertyId}`)) {
    return Response.json({ banner: null }, { status: 429, headers: { "retry-after": "60" } });
  }
  const auth = await authenticateNasRequest(request, copropertyId);
  if (!auth) return unauthorized();

  const url = new URL(request.url);
  const kindParam = url.searchParams.get("kind") ?? "convidado";
  const kind = KINDS.find((k) => k === kindParam);
  if (!kind) return Response.json({ banner: null });
  const area = url.searchParams.get("area") ?? undefined;
  const banner = await selectPortalBanner({
    copropertyId,
    ...(area && AREA_RE.test(area) ? { areaId: area } : {}),
    now: new Date(),
    credentialKind: kind,
  });
  return Response.json({ banner }, { headers: { "cache-control": "no-store" } });
}
