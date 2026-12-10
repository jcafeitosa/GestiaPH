import { House } from "lucide-react";
import { esCO } from "@/locales/es-CO.ts";
import type { FeatureRoute } from "../types.ts";

export const routes: FeatureRoute[] = [
  {
    path: "/",
    load: () => import("./pages/HomePage.tsx"),
    access: "app",
    nav: { group: "general", label: esCO.nav.home, icon: House, end: true, order: 0 },
  },
];
