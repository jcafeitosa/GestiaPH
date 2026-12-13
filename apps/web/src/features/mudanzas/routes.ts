import { Truck } from "lucide-react";
import { mudanzasEs } from "@/locales/es-CO/mudanzas.ts";
import type { FeatureRoute, Role } from "../types.ts";

// M18: residente/copropietario request and cancel; admin_ph decides and writes policy; consejo reads policy.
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
    path: "/mudanzas",
    load: () => import("./pages/MudanzasPage.tsx"),
    access: "app",
    nav: { group: "residente", label: mudanzasEs.nav, icon: Truck, roles: ROLES, order: 3 },
  },
];
