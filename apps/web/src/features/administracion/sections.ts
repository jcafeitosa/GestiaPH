import { administracionEs } from "@/locales/es-CO/administracion.ts";

const t = administracionEs.sections;

export const administracionSections = [
  { to: "/admin", label: t.resumen },
  { to: "/admin/reservas", label: t.reservas },
  { to: "/admin/tareas", label: t.tareas },
  { to: "/admin/equipo", label: t.equipo },
] as const;
