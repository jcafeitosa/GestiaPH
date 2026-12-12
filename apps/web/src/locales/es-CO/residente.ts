export const residenteEs = {
  nav: {
    group: "Mi copropiedad",
    home: "Radicar PQRS",
    zonas: "Zonas comunes",
  },
  home: {
    title: "Mi copropiedad",
    description: "Radica una PQRS y consulta las zonas comunes disponibles.",
    pqrs: {
      title: "Radicar PQRS",
      description: "Envía una petición, queja, reclamo, denuncia o solicitud de acceso a la administración.",
      typeLabel: "Tipo de PQRS",
      typeOptions: {
        "PQRS-PET": "Petición",
        "PQRS-QUE": "Queja",
        "PQRS-REC": "Reclamo",
        "PQRS-DEN": "Denuncia convivencia",
        "PQRS-ACC": "Acceso / portería",
      },
      subjectLabel: "Asunto",
      subjectHint: "Mínimo 3 caracteres.",
      submit: "Radicar",
      submitPending: "Radicando…",
      submitDone: "PQRS radicada",
      success: (radicadoNumber: number | null) =>
        radicadoNumber === null
          ? "Tu PQRS fue radicada. El número de radicado no está disponible."
          : `Tu PQRS quedó radicada con el número de radicado ${radicadoNumber}. La administración la revisará.`,
    },
    shortcuts: {
      title: "Accesos rápidos",
      zonas: "Ver zonas comunes",
    },
  },
  zonas: {
    title: "Zonas comunes",
    description: "Espacios de la copropiedad disponibles para uso de los residentes.",
    table: {
      caption: "Zonas comunes de la copropiedad",
      name: "Zona",
      capacity: "Capacidad",
      approval: "Aprobación",
      approvalAuto: "Automática",
      approvalManual: "Manual",
    },
    kpi: {
      total: "Zonas registradas",
      manual: "Requieren aprobación",
    },
    empty: "Aún no hay zonas comunes registradas.",
    error: "No pudimos cargar las zonas comunes.",
    retry: "Reintentar",
    forbidden: "No tienes permiso para ver las zonas comunes.",
  },
  errors: {
    unavailable: "Esta función aún no está disponible para tu cuenta.",
    generic: "Ocurrió un error inesperado. Intenta de nuevo.",
  },
} as const;
