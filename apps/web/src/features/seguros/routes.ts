import { ClipboardList, ShieldCheck } from "lucide-react";
import { esCO } from "@/locales/es-CO.ts";
import type { FeatureRoute, Role } from "../types.ts";

/** Who sees the seguros entry in the sidebar: policy readers (spec §3). Residents, porteria and staff see nothing. */
const SEGUROS_NAV_ROLES: Role[] = ["admin_ph", "director", "accountant", "revisor_fiscal", "presidente_consejo", "consejero", "tesorero_consejo", "secretario_consejo"];

export const routes: FeatureRoute[] = [
  {
    path: "/seguros",
    load: () => import("./pages/SegurosPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: esCO.shell.items.seguros, icon: ShieldCheck, roles: SEGUROS_NAV_ROLES, end: true, order: 6 },
  },
  {
    path: "/seguros/siniestros",
    load: () => import("./pages/SiniestrosPage.tsx"),
    access: "app",
  },
  {
    path: "/seguros/siniestros/:id",
    load: () => import("./pages/SiniestroDetailPage.tsx"),
    access: "app",
  },
  {
    path: "/seguros/matriz-riesgos",
    load: () => import("./pages/MatrizRiesgosPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: esCO.shell.items.riesgos, icon: ClipboardList, roles: ["admin_ph", "director", "revisor_fiscal", "presidente_consejo", "consejero", "tesorero_consejo", "secretario_consejo"], order: 7 },
  },
  {
    path: "/seguros/:id",
    load: () => import("./pages/PolicyDetailPage.tsx"),
    access: "app",
  },
];
