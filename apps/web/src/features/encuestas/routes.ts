import { Vote } from "lucide-react";
import { encuestasEs } from "@/locales/es-CO/encuestas.ts";
import type { FeatureRoute, Role } from "../types.ts";

// M17: voters (copropietario/residente) plus managers/results roles (poll-rules.ts in the API).
const ROLES: Role[] = [
  "copropietario",
  "residente",
  "admin_ph",
  "presidente_consejo",
  "consejero",
  "secretario_consejo",
  "tesorero_consejo",
];

export const routes: FeatureRoute[] = [
  {
    path: "/encuestas",
    load: () => import("./pages/EncuestasPage.tsx"),
    access: "app",
    nav: { group: "residente", label: encuestasEs.nav, icon: Vote, roles: ROLES, order: 2 },
  },
];
