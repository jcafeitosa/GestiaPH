import { Building2, Network, Percent, Upload, Users } from "lucide-react";
import { directorioConfiguracionEs } from "@/locales/es-CO/directorio-configuracion.ts";
import { directorioUnidadesEs } from "@/locales/es-CO/directorio-unidades.ts";
import type { FeatureRoute, Role } from "../types.ts";
import { UNIT_IMPORT_ROLES } from "./unit-write.ts";

const t = directorioUnidadesEs.sections;

// Mirrors the backend readContext (apps/api/src/modules/directorio/handlers.ts):
// admin, director and council shell roles only. Fiscal roles get 403 on these reads.
const DIRECTORIO_READ: Role[] = [
  "admin_ph",
  "director",
  "presidente_consejo",
  "consejero",
  "tesorero_consejo",
  "secretario_consejo",
];

// Import is admin_ph only (CTO decision 2026-12-18): the director keeps unit create and update, not import.
const DIRECTORIO_IMPORT: Role[] = [...UNIT_IMPORT_ROLES];
// Units are the one directorio read that staff gets (CEO decision 2026-12-10); persons and coefficients stay out.
const DIRECTORIO_UNIDADES: Role[] = [...DIRECTORIO_READ, "staff"];
const DIRECTORIO_ADMIN: Role[] = ["admin_ph"];

export const routes: FeatureRoute[] = [
  {
    path: "/directorio/unidades",
    load: () => import("./pages/UnidadesPage.tsx").then((m) => ({ default: m.UnidadesPage })),
    access: "app",
    nav: { group: "directorio", label: t.unidades, icon: Building2, roles: DIRECTORIO_UNIDADES, order: 0 },
  },
  {
    path: "/directorio/coeficientes",
    load: () => import("./pages/CoeficientesPage.tsx").then((m) => ({ default: m.CoeficientesPage })),
    access: "app",
    nav: { group: "directorio", label: t.coeficientes, icon: Percent, roles: DIRECTORIO_READ, order: 1 },
  },
  {
    path: "/directorio/personas",
    load: () => import("./pages/PersonasPage.tsx").then((m) => ({ default: m.PersonasPage })),
    access: "app",
    nav: { group: "directorio", label: t.personas, icon: Users, roles: DIRECTORIO_READ, order: 2 },
  },
  {
    path: "/directorio/configuracion",
    load: () => import("./pages/ConfiguracionPage.tsx").then((m) => ({ default: m.ConfiguracionPage })),
    access: "app",
    nav: { group: "directorio", label: directorioConfiguracionEs.section, icon: Network, roles: DIRECTORIO_ADMIN, order: 4 },
  },
  {
    path: "/directorio/importar",
    load: () => import("./pages/ImportarPage.tsx").then((m) => ({ default: m.ImportarPage })),
    access: "app",
    nav: { group: "directorio", label: t.importar, icon: Upload, roles: DIRECTORIO_IMPORT, order: 3 },
  },
];
