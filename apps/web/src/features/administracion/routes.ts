import { CalendarDays, LayoutDashboard, ListChecks, Phone, UserPlus, Users } from "lucide-react";
import { personalEs } from "@/locales/es-CO/personal.ts";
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
    path: "/director",
    load: () => import("./pages/AdminPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: esCO.shell.roles.director, icon: LayoutDashboard, roles: ["director"], end: true, order: 8 },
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
  {
    path: "/admin/personal",
    load: () => import("./personal/pages/PersonalListPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: personalEs.navLabel, icon: Users, roles: ["admin_ph"], order: 5 },
  },
  {
    path: "/admin/personal/nuevo",
    load: () => import("./personal/pages/PersonalNewPage.tsx"),
    access: "app",
  },
  {
    path: "/admin/personal/:id",
    load: () => import("./personal/pages/PersonalDetailPage.tsx"),
    access: "app",
  },
];
