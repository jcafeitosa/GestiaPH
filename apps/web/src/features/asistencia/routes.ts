import { Clock } from "lucide-react";
import { asistenciaEs } from "@/locales/es-CO/asistencia.ts";
import type { FeatureRoute } from "../types.ts";

export const routes: FeatureRoute[] = [
  {
    path: "/asistencia",
    load: () => import("./pages/AsistenciaPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: asistenciaEs.nav, icon: Clock, roles: ["staff", "admin_ph"], order: 90 },
  },
];
