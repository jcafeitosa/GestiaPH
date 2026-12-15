import { Settings2 } from "lucide-react";
import type { FeatureRoute } from "../types.ts";

// Account security (CEO decision 2026-12-10): any signed-in user enables two-factor auth here, and an
// operator without it is sent here. No nav entry: it is reached from the platform gate, not the sidebar.
// Account settings (ADR-055 section 9.1, fatia 1): personal preferences. Listed in the sidebar footer
// ("ajustes" group, dashboard-01 pattern), visible to every signed-in user.
export const routes: FeatureRoute[] = [
  {
    path: "/cuenta/seguridad",
    load: () => import("./pages/SeguridadPage.tsx"),
    access: "app",
  },
  {
    path: "/cuenta/configuracion",
    load: () => import("./pages/ConfiguracionCuentaPage.tsx"),
    access: "app",
    nav: { group: "ajustes", label: "Configuración", icon: Settings2, order: 0 },
  },
];
