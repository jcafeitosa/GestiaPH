export const plataformaEs = {
  nav: "Plataforma",
  page: {
    title: "Plataforma",
    description: "Copropiedades de la plataforma y sesiones de soporte auditadas.",
  },
  kpi: {
    coproperties: "Copropiedades",
    administradoras: "Administradoras",
    administradorasHint: "Empresas administradoras distintas",
    sesiones: "Sesiones de soporte",
    sesionesHint: "Iniciadas en esta visita",
  },
  table: {
    title: "Copropiedades",
    description: "Colombia. Solo lectura.",
    caption: "Copropiedades registradas en la plataforma",
    empty: "No hay copropiedades registradas.",
    name: "Copropiedad",
    country: "País",
    administradora: "Administradora",
    created: "Creada",
    search: "Buscar por nombre o administradora",
  },
  support: {
    title: "Sesión de soporte",
    description: "Acceso temporal y auditado a una copropiedad. Indica el motivo.",
    coproperty: "Copropiedad",
    coPlaceholder: "Selecciona una copropiedad",
    reason: "Motivo",
    reasonHint: "Entre 10 y 500 caracteres. Queda registrado en la auditoría.",
    reasonCount: (count: number) => `${count}/500`,
    reasonTooShort: "El motivo debe tener al menos 10 caracteres.",
    coRequired: "Selecciona una copropiedad.",
    submit: "Iniciar sesión de soporte",
    submitPending: "Registrando…",
    submitDone: "Registrada",
    confirmTitle: "¿Iniciar sesión de soporte?",
    confirmDescription: (name: string) =>
      `Se abrirá una sesión de soporte sobre ${name}. Quedará registrada en la auditoría con tu nombre y el motivo indicado.`,
    confirm: "Iniciar sesión",
    cancel: "Cancelar",
    startedTitle: "Sesión de soporte registrada",
    startedBody: (coproperty: string, operator: string) => `${coproperty}. Operador: ${operator}.`,
  },
  errorCodes: {
    coproperty_not_found: "La copropiedad seleccionada ya no existe.",
    stream_version_conflict: "Otra sesión de soporte se registró al mismo tiempo. Reintenta.",
    invalid_reason: "El motivo debe tener entre 10 y 500 caracteres.",
    invalid_coproperty_id: "Selecciona una copropiedad válida.",
    invalid_body: "La solicitud no es válida. Revisa los datos e intenta de nuevo.",
  },
  loading: "Cargando…",
} as const;

export const proveedorEs = {
  page: {
    title: "Cotización",
    description: "Portal de proveedores para cotizaciones de licitación.",
  },
  notAvailable: "Esta función aún no está disponible. Intenta más tarde.",
  loading: "Cargando cotización…",
  retry: "Reintentar",
} as const;
