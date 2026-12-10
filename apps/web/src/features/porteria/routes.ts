import { DoorOpen, IdCard } from "lucide-react";
import { esCO } from "@/locales/es-CO.ts";
import type { FeatureRoute } from "../types.ts";

export const routes: FeatureRoute[] = [
  {
    path: "/porteria",
    load: () => import("./pages/PorteriaPage.tsx"),
    access: "app",
    nav: { group: "porteria", label: esCO.nav.porteria, icon: DoorOpen, roles: ["porteria", "admin_ph", "staff", "presidente_consejo", "consejero"], order: 0 },
  },
  {
    path: "/porteria/entrada",
    load: () => import("./pages/VisitorEntryPage.tsx"),
    access: "app",
    nav: { group: "porteria", label: esCO.porteria.entryNav, icon: IdCard, roles: ["porteria", "admin_ph"], order: 1 },
  },
];
