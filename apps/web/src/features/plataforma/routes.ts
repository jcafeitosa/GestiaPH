import { Headset } from "lucide-react";
import { plataformaEs } from "@/locales/es-CO/plataforma.ts";
import type { FeatureRoute } from "../types.ts";
import { PLATAFORMA_AREAS } from "./areas.ts";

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
  // Platform areas: shells until their module is connected. Same role gate as the home page for now;
  // finance, support and compliance roles arrive with PR #102.
  ...PLATAFORMA_AREAS.map((area, index) => ({
    path: area.path,
    load: () => import("./pages/PlataformaAreaPage.tsx"),
    access: "app" as const,
    nav: {
      group: "plataforma" as const,
      label: area.label,
      icon: area.icon,
      roles: ["platform_operator"] as const,
      order: index + 2,
    },
  })),
];
