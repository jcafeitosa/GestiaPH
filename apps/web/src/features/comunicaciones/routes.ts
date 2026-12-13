import { Megaphone } from "lucide-react";
import { comunicacionesEs } from "@/locales/es-CO/comunicaciones.ts";
import type { FeatureRoute } from "../types.ts";

// M6: every tenant member reads published announcements; publishing is gated inside the page (spec §3).
export const routes: FeatureRoute[] = [
  {
    path: "/comunicaciones",
    load: () => import("./pages/ComunicacionesPage.tsx"),
    access: "app",
    nav: { group: "general", label: comunicacionesEs.nav, icon: Megaphone, order: 1 },
  },
];
