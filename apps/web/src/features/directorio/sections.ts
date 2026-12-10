import { directorioUnidadesEs } from "@/locales/es-CO/directorio-unidades.ts";

const t = directorioUnidadesEs.sections;

export const directorioSections = [
  { to: "/directorio/unidades", label: t.unidades },
  { to: "/directorio/coeficientes", label: t.coeficientes },
  { to: "/directorio/personas", label: t.personas },
  { to: "/directorio/importar", label: t.importar },
] as const;
