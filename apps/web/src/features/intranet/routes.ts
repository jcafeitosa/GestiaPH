import { CalendarDays, Megaphone, Newspaper, Store } from "lucide-react";
import { intranetEs } from "@/locales/es-CO/intranet.ts";
import type { FeatureRoute, Role } from "../types.ts";

const RESIDENTE: Role[] = ["residente", "copropietario"];

export const routes: FeatureRoute[] = [
  {
    path: "/residente/novedades",
    load: () => import("./pages/IntranetNovedadesPage.tsx"),
    access: "app",
    nav: { group: "residente", label: intranetEs.nav.novedades, icon: Newspaper, roles: RESIDENTE, order: 2 },
  },
  {
    path: "/residente/prestadores",
    load: () => import("./pages/IntranetProveedoresPage.tsx"),
    access: "app",
    nav: { group: "residente", label: intranetEs.nav.proveedores, icon: Store, roles: RESIDENTE, order: 3 },
  },
  {
    path: "/residente/agenda",
    load: () => import("./pages/IntranetAgendaPage.tsx"),
    access: "app",
    nav: { group: "residente", label: intranetEs.nav.agenda, icon: CalendarDays, roles: RESIDENTE, order: 4 },
  },
  {
    path: "/admin/intranet/agenda",
    load: () => import("./pages/AdminAgendaPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: intranetEs.nav.adminAgenda, icon: CalendarDays, roles: ["admin_ph"], order: 6 },
  },
  { path: "/residente/prestadores/:profileId", load: () => import("./pages/IntranetProveedorFichaPage.tsx"), access: "app" },
  {
    path: "/admin/intranet",
    load: () => import("./pages/AdminIntranetPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: intranetEs.nav.admin, icon: Megaphone, roles: ["admin_ph"], order: 5 },
  },
];
