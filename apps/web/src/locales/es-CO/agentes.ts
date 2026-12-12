export const agentesEs = {
  nav: "Agentes",
  mockNotice:
    "Datos de ejemplo. Esta vista todavía no está conectada al servicio de agentes; los cambios no se guardan.",
  lists: {
    all: {
      title: "Agentes",
      description: "Agentes de la copropiedad, su cargo, su supervisor y su estado.",
      caption: "Agentes de la copropiedad",
    },
    personalizado: {
      title: "Agentes personalizados",
      description: "Agentes creados por la administración para esta copropiedad.",
      caption: "Agentes personalizados de la copropiedad",
    },
    modelo: {
      title: "Modelos de agente",
      description: "Plantillas que sirven de base para crear agentes.",
      caption: "Modelos de agente disponibles",
    },
  },
  table: {
    title: "Listado",
    description: "Solo lectura.",
    empty: "No hay agentes para mostrar.",
    search: "Buscar por nombre o cargo",
    name: "Agente",
    origin: "Origen",
    cargo: "Cargo",
    supervisor: "Supervisor",
    status: "Estado",
    updated: "Actualizado",
  },
  origins: {
    plataforma: "Plataforma",
    personalizado: "Personalizado",
    modelo: "Modelo",
  },
  statuses: {
    activo: "Activo",
    pausado: "Pausado",
    archivado: "Archivado",
  },
  detail: {
    back: "Volver a agentes",
    title: "Detalle del agente",
    origin: "Origen",
    cargo: "Cargo",
    supervisor: "Supervisor",
    status: "Estado",
    updated: "Última actualización",
    scopes: "Alcance",
    noScopes: "Este agente no tiene permisos de alcance registrados.",
    notFoundTitle: "Agente no encontrado",
    notFoundMessage: "El agente no existe o ya no está disponible.",
  },
  loadError: "No pudimos cargar los agentes. Intenta de nuevo.",
  retry: "Reintentar",
} as const;
