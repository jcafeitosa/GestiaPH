import {
  Gauge,
  LifeBuoy,
  Settings2,
  ShieldCheck,
  Store,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "../types.ts";

/**
 * Platform (L0) areas still without a real page. Areas whose module already
 * shipped (clientes, facturacion, ventas, provisionamiento, operaciones) are
 * real routes in routes.ts and must not be duplicated as shells here.
 * Route ids are English identifiers; the path is Spanish, as the shipped routes are.
 * Each area is a shell until its module spec is `pronto`
 * (docs/archive/2026-12/programa/ecosistemas-plataforma-y-clientes.md §5.1).
 */
export type PlataformaArea = {
  path: string;
  label: string;
  description: string;
  module: string;
  icon: LucideIcon;
  roles: readonly Role[];
};

export const PLATAFORMA_AREAS: readonly PlataformaArea[] = [
  { path: "/plataforma/soporte", label: "Soporte", description: "Mesa de soporte de la plataforma y sesiones de soporte auditadas.", module: "M33", icon: LifeBuoy, roles: ["platform_operator", "platform_support"] },
  { path: "/plataforma/cumplimiento", label: "Cumplimiento", description: "Auditoría de la plataforma, pedidos de titulares y retención.", module: "M34", icon: ShieldCheck, roles: ["platform_operator", "platform_compliance"] },
  { path: "/plataforma/observabilidad", label: "Observabilidad", description: "Métricas técnicas y SLA de la plataforma.", module: "M37", icon: Gauge, roles: ["platform_operator"] },
  { path: "/plataforma/marketplace", label: "Marketplace", description: "Administración del marketplace B2B: directorio, anuncios y socios.", module: "M27–M30", icon: Store, roles: ["platform_operator"] },
  { path: "/plataforma/sistema", label: "Sistema", description: "Roles de plataforma, feature flags y metadatos de secretos, sin valores.", module: "M14", icon: Settings2, roles: ["platform_operator"] },
];
