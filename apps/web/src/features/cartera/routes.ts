import { Wallet } from "lucide-react";
import { carteraEs } from "@/locales/es-CO/cartera.ts";
import type { FeatureRoute, Role } from "../types.ts";

const RESIDENTE: Role[] = ["residente", "copropietario"];

export const routes: FeatureRoute[] = [
  {
    path: "/residente/mi-cuenta",
    load: () => import("./pages/MiCuentaPage.tsx"),
    access: "app",
    nav: { group: "residente", label: carteraEs.nav, icon: Wallet, roles: RESIDENTE, order: 3 },
  },
];
