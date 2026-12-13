import { Boxes } from "lucide-react";
import { esCO } from "@/locales/es-CO.ts";
import type { FeatureRoute } from "../types.ts";
import { rolesFor } from "./rules.ts";

export const routes: FeatureRoute[] = [
  {
    path: "/patrimonio",
    load: () => import("./pages/PatrimonioPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: esCO.shell.items.patrimonio, icon: Boxes, roles: rolesFor("view"), order: 6 },
  },
  {
    path: "/patrimonio/activos/:id",
    load: () => import("./pages/PatrimonioDetailPage.tsx"),
    access: "app",
  },
  {
    path: "/patrimonio/alertas",
    load: () => import("./pages/PatrimonioAlertasPage.tsx"),
    access: "app",
  },
  {
    path: "/patrimonio/reporte",
    load: () => import("./pages/PatrimonioReportePage.tsx"),
    access: "app",
  },
];
