import type { FeatureRoute } from "./types.ts";
import { routes as antifraude } from "./antifraude/routes.ts";
import { routes as administracion } from "./administracion/routes.ts";
import { routes as asistencia } from "./asistencia/routes.ts";
import { routes as agentes } from "./agentes/routes.ts";
import { routes as auth } from "./auth/routes.ts";
import { routes as cartera } from "./cartera/routes.ts";
import { routes as comunicaciones } from "./comunicaciones/routes.ts";
import { routes as consejo } from "./consejo/routes.ts";
import { routes as cuenta } from "./cuenta/routes.ts";
import { routes as directorio } from "./directorio/routes.ts";
import { routes as documentos } from "./documentos/routes.ts";
import { routes as encuestas } from "./encuestas/routes.ts";
import { routes as patrimonio } from "./patrimonio/routes.ts";
import { routes as inicio } from "./inicio/routes.ts";
import { routes as intercom } from "./intercom/routes.ts";
import { routes as intranet } from "./intranet/routes.ts";
import { routes as mudanzas } from "./mudanzas/routes.ts";
import { routes as porteria } from "./porteria/routes.ts";
import { routes as plataforma } from "./plataforma/routes.ts";
import { routes as proveedor } from "./proveedor/routes.ts";
import { routes as residente } from "./residente/routes.ts";
import { routes as seguros } from "./seguros/routes.ts";

/** Every route the app serves. App routing, sidebar and breadcrumbs all derive from this list. */
export const featureRoutes: FeatureRoute[] = [
  ...inicio,
  ...comunicaciones,
  ...consejo,
  ...antifraude,
  ...administracion,
  ...asistencia,
  ...agentes,
  ...directorio,
  ...documentos,
  ...patrimonio,
  ...seguros,
  ...porteria,
  ...intercom,
  ...residente,
  ...cartera,
  ...encuestas,
  ...mudanzas,
  ...intranet,
  ...plataforma,
  ...cuenta,
  ...proveedor,
  ...auth,
];
