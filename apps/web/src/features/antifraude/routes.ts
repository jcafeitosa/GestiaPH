import { ShieldAlert } from "lucide-react";
import { antifraudeEs } from "@/locales/es-CO/antifraude.ts";
import type { FeatureRoute, Role } from "../types.ts";

// M53: read roles of policy.ts (spec §3.1); release/reject are gated again inside the page.
const ROLES: Role[] = [
  "admin_ph",
  "director",
  "accountant",
  "revisor_fiscal",
  "presidente_consejo",
  "tesorero_consejo",
  "consejero",
  "secretario_consejo",
];

export const routes: FeatureRoute[] = [
  {
    path: "/consejo/retenciones",
    load: () => import("./pages/RetencionesPage.tsx"),
    access: "app",
    nav: { group: "consejo", label: antifraudeEs.nav, icon: ShieldAlert, roles: ROLES, order: 4 },
  },
];
