import {
  Activity,
  Building2,
  Gauge,
  Handshake,
  LifeBuoy,
  Rocket,
  Settings2,
  ShieldCheck,
  Store,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/**
 * Platform (L0) areas. Route ids are English identifiers; the path is Spanish, as the shipped routes are.
 * Each area is a shell until its module spec is `pronto` (docs/programa/ecosistemas-plataforma-y-clientes.md §5.1).
 */
export type PlataformaArea = {
  path: string;
  label: string;
  description: string;
  module: string;
  icon: LucideIcon;
};

export const PLATAFORMA_AREAS: readonly PlataformaArea[] = [
  { path: "/plataforma/administracion", label: "Clientes", description: "Cuentas de administradoras y copropiedades: estado, plan y licencias.", module: "M59", icon: Building2 },
  { path: "/plataforma/finanzas", label: "Finanzas GestiaPH", description: "Facturación de la suscripción, MRR y conciliación de licencias.", module: "M60", icon: Wallet },
  { path: "/plataforma/ventas", label: "Ventas", description: "Leads, pipeline y propuestas de administradoras y copropiedades.", module: "M61", icon: Handshake },
  { path: "/plataforma/onboarding", label: "Onboarding", description: "Provisionamiento de clientes nuevos y checklist de salida a operación.", module: "M62", icon: Rocket },
  { path: "/plataforma/soporte", label: "Soporte", description: "Mesa de soporte de la plataforma y sesiones de soporte auditadas.", module: "M33", icon: LifeBuoy },
  { path: "/plataforma/cumplimiento", label: "Cumplimiento", description: "Auditoría de la plataforma, pedidos de titulares y retención.", module: "M34", icon: ShieldCheck },
  { path: "/plataforma/operaciones", label: "Operaciones", description: "Salud por servicio, incidentes, feature flags y jobs.", module: "M63", icon: Activity },
  { path: "/plataforma/observabilidad", label: "Observabilidad", description: "Métricas técnicas y SLA de la plataforma.", module: "M37", icon: Gauge },
  { path: "/plataforma/marketplace", label: "Marketplace", description: "Administración del marketplace B2B: directorio, anuncios y parceiros.", module: "M27–M30", icon: Store },
  { path: "/plataforma/sistema", label: "Sistema", description: "Papeles de plataforma, feature flags y metadatos de secretos, sin valores.", module: "M14", icon: Settings2 },
];
