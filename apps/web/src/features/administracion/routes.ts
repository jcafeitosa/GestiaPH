import { CalendarDays, LayoutDashboard, ListChecks, Phone, UserPlus } from "lucide-react";
import { plantonEs } from "@/locales/es-CO/planton.ts";
import { esCO } from "@/locales/es-CO.ts";
import type { FeatureRoute, Role } from "../types.ts";

const ADMINISTRACION: Role[] = ["admin_ph", "staff", "director"];

export const routes: FeatureRoute[] = [
  {
    path: "/admin",
    load: () => import("./pages/AdminPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: esCO.shell.items.adminSummary, icon: LayoutDashboard, roles: ADMINISTRACION, end: true, order: 0 },
  },
  {
    path: "/admin/reservas",
    load: () => import("./pages/AdminReservasPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: esCO.shell.items.reservas, icon: CalendarDays, roles: ADMINISTRACION, order: 1 },
  },
  {
    path: "/admin/tareas",
    load: () => import("./pages/AdminTareasPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: esCO.shell.items.tareas, icon: ListChecks, roles: ADMINISTRACION, order: 2 },
  },
  {
    path: "/admin/planton",
    load: () => import("./pages/PlantonPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: plantonEs.navLabel, icon: Phone, roles: ["admin_ph", "staff", "porteria", "presidente_consejo", "consejero", "tesorero_consejo", "secretario_consejo"], order: 4 },
  },
  {
    path: "/admin/pqrs/:id",
    load: () => import("./pages/PqrsDetailPage.tsx"),
    access: "app",
  },
  {
    path: "/admin/equipo",
    load: () => import("./pages/EquipoPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: esCO.shell.items.equipo, icon: UserPlus, roles: ["admin_ph"], order: 3 },
  },
];
