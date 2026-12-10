import { Headset } from "lucide-react";
import { plataformaEs } from "@/locales/es-CO/plataforma.ts";
import type { FeatureRoute } from "../types.ts";

export const routes: FeatureRoute[] = [
  {
    path: "/plataforma",
    load: () => import("./pages/PlataformaPage.tsx"),
    access: "app",
    nav: {
      group: "plataforma",
      label: plataformaEs.nav,
      icon: Headset,
      roles: ["platform_operator"],
      order: 1,
    },
  },
];
