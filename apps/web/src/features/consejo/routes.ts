import { CalendarCheck, ClipboardCheck, FileCheck, LayoutDashboard, Wallet } from "lucide-react";
import { consejoEs } from "@/locales/es-CO/consejo.ts";
import { esCO } from "@/locales/es-CO.ts";
import type { FeatureRoute, Role } from "../types.ts";

const CONSEJO: Role[] = [
  "presidente_consejo",
  "consejero",
  "tesorero_consejo",
  "secretario_consejo",
  "revisor_fiscal",
  "accountant",
  "admin_ph",
];

export const routes: FeatureRoute[] = [
  {
    path: "/consejo",
    load: () => import("./pages/ConsejoPage.tsx"),
    access: "app",
    nav: { group: "consejo", label: esCO.shell.items.consejoSummary, icon: LayoutDashboard, roles: CONSEJO, end: true, order: 0 },
  },
  {
    path: "/contador",
    load: () => import("./pages/ConsejoPage.tsx"),
    access: "app",
    nav: { group: "consejo", label: esCO.shell.roles.accountant, icon: Wallet, roles: ["accountant"], end: true, order: 5 },
  },
  {
    path: "/consejo/aprobaciones",
    load: () => import("./pages/ConsejoAprobacionesPage.tsx"),
    access: "app",
    nav: { group: "consejo", label: esCO.shell.items.aprobaciones, icon: ClipboardCheck, roles: CONSEJO, order: 1 },
  },
  {
    path: "/consejo/calendario",
    load: () => import("./pages/ConsejoCalendarioPage.tsx"),
    access: "app",
    nav: { group: "consejo", label: esCO.shell.items.obligaciones, icon: CalendarCheck, roles: CONSEJO, order: 2 },
  },
  {
    path: "/consejo/rendicion",
    load: () => import("./pages/ConsejoRendicionPage.tsx"),
    access: "app",
    nav: { group: "consejo", label: consejoEs.nav.rendicion, icon: FileCheck, roles: CONSEJO, order: 3 },
  },
  {
    path: "/consejo/finanzas",
    load: () => import("./pages/ConsejoFinanzasPage.tsx"),
    access: "app",
    nav: { group: "finanzas", label: esCO.shell.items.cierreMes, icon: Wallet, roles: CONSEJO, order: 0 },
  },
];
