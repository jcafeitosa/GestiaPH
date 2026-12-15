import { Bot } from "lucide-react";
import { agentesEs } from "@/locales/es-CO/agentes.ts";
import type { FeatureRoute, Role } from "../types.ts";

// Matches the backend (RUN_READ_ROLES: admin_ph, director). staff is kept out of the nav: the 403 state is
// handled by the page, but surfacing a route that always refuses it is worse than not listing it.
const AGENTES: Role[] = ["admin_ph", "director"];

// Static paths come before /agentes/:agentId so the registry lookup for breadcrumbs and access resolves them first.
export const routes: FeatureRoute[] = [
  {
    path: "/agentes",
    load: () => import("./pages/AgentesPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: agentesEs.nav, icon: Bot, roles: AGENTES, end: true, order: 5 },
  },
  {
    path: "/agentes/personalizados",
    load: () => import("./pages/AgentesPersonalizadosPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: agentesEs.lists.personalizado.title, icon: Bot, roles: AGENTES, order: 6 },
  },
  {
    path: "/agentes/modelos",
    load: () => import("./pages/AgentesModelosPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: agentesEs.lists.modelo.title, icon: Bot, roles: AGENTES, order: 7 },
  },
  {
    path: "/agentes/:agentId",
    load: () => import("./pages/AgentDetailPage.tsx"),
    access: "app",
  },
];
