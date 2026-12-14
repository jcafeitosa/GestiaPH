import { CalendarDays, Home, MapPin } from "lucide-react";
import { residenteEs } from "@/locales/es-CO/residente.ts";
import type { FeatureRoute, Role } from "../types.ts";

const RESIDENTE: Role[] = ["residente", "copropietario"];

export const routes: FeatureRoute[] = [
  {
    path: "/residente",
    load: () => import("./pages/ResidentePage.tsx"),
    access: "app",
    nav: { group: "residente", label: residenteEs.nav.home, icon: Home, roles: RESIDENTE, end: true, order: 0 },
  },
  {
    path: "/residente/zonas",
    load: () => import("./pages/ResidenteZonasPage.tsx"),
    access: "app",
    nav: { group: "residente", label: residenteEs.nav.zonas, icon: MapPin, roles: RESIDENTE, order: 1 },
  },
  {
    path: "/residente/reservas",
    load: () => import("./pages/ResidenteReservasPage.tsx"),
    access: "app",
    nav: { group: "residente", label: residenteEs.nav.reservas, icon: CalendarDays, roles: RESIDENTE, order: 2 },
  },
];
