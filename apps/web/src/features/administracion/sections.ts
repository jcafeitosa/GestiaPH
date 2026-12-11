import { administracionEs } from "@/locales/es-CO/administracion.ts";
import { plantonEs } from "@/locales/es-CO/planton.ts";

const t = administracionEs.sections;

export const administracionSections = [
  { to: "/admin", label: t.resumen },
  { to: "/admin/reservas", label: t.reservas },
  { to: "/admin/tareas", label: t.tareas },
  { to: "/admin/planton", label: plantonEs.navLabel },
  { to: "/admin/equipo", label: t.equipo },
] as const;
