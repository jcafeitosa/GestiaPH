/**
 * Platform (L0) navigation tree. Routes are English identifiers, labels are es-CO.
 * Each area is a shell until its module spec is `pronto` (see docs/programa/ecosistemas-plataforma-y-clientes.md §5.1).
 */
export type PlatformArea = {
  id: string;
  path: string;
  label: string;
  description: string;
  /** Module spec that owns this area, for the shell's status line. */
  module: string;
};

export const PLATFORM_HOME_PATH = "/plataforma";

export const PLATFORM_AREAS: readonly PlatformArea[] = [
  {
    id: "administracion",
    path: "/plataforma/administracion",
    label: "Clientes",
    description: "Cuentas de administradoras y conjuntos: estado, plan y licencias.",
    module: "M59",
  },
  {
    id: "finanzas",
    path: "/plataforma/finanzas",
    label: "Finanzas GestiaPH",
    description: "Facturación de la suscripción, MRR y conciliación de licencias.",
    module: "M60",
  },
  {
    id: "ventas",
    path: "/plataforma/ventas",
    label: "Ventas",
    description: "Leads, pipeline y propuestas de administradoras y conjuntos.",
    module: "M61",
  },
  {
    id: "onboarding",
    path: "/plataforma/onboarding",
    label: "Onboarding",
    description: "Provisionamiento de clientes nuevos y checklist de salida a operación.",
    module: "M62",
  },
  {
    id: "soporte",
    path: "/plataforma/soporte",
    label: "Soporte",
    description: "Mesa de soporte de la plataforma y sesiones de soporte auditadas.",
    module: "M33",
  },
  {
    id: "cumplimiento",
    path: "/plataforma/cumplimiento",
    label: "Cumplimiento",
    description: "Auditoría de la plataforma, pedidos de titulares y retención.",
    module: "M34",
  },
  {
    id: "operaciones",
    path: "/plataforma/operaciones",
    label: "Operaciones",
    description: "Salud por servicio, incidentes, feature flags y jobs.",
    module: "M63",
  },
  {
    id: "observabilidad",
    path: "/plataforma/observabilidad",
    label: "Observabilidad",
    description: "Métricas técnicas y SLA de la plataforma.",
    module: "M37",
  },
  {
    id: "marketplace",
    path: "/plataforma/marketplace",
    label: "Marketplace",
    description: "Administración del marketplace B2B: diretorio, anuncios y parceiros.",
    module: "M27–M30",
  },
  {
    id: "sistema",
    path: "/plataforma/sistema",
    label: "Sistema",
    description: "Papeles de plataforma, feature flags y metadatos de secretos (sin valores).",
    module: "M14",
  },
];
