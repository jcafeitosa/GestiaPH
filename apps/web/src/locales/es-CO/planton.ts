// Strings for the on-call contacts screen (M52-14). es-CO, per project rule for end-user text.
export const plantonEs = {
  navLabel: "Plantón",
  title: "Contactos de plantón",
  description:
    "Quién responde fuera del horario de la administración, en orden de escalonamiento. Solo la administración del conjunto puede cambiarlos.",
  readOnlyNote: "Solo lectura: la administración del conjunto gestiona estos contactos.",
  loading: "Cargando contactos…",
  loadError: "No pudimos cargar los contactos. Intenta de nuevo.",
  empty: "Aún no hay contactos de plantón configurados.",
  caption: "Contactos de plantón del conjunto",
  columns: {
    order: "Orden",
    name: "Nombre",
    phone: "Teléfono",
    schedule: "Horario",
    actions: "Acciones",
  },
  formNew: "Nuevo contacto",
  formEdit: "Editar contacto",
  fields: {
    name: "Nombre completo",
    phone: "Teléfono",
    schedule: "Horario de atención",
    order: "Orden de escalonamiento",
  },
  hints: {
    phone: "Solo números, espacios, paréntesis, guiones y un + opcional al inicio.",
  },
  save: "Guardar",
  cancel: "Cancelar",
  edit: "Editar",
  remove: "Eliminar",
  saved: "Contacto guardado.",
  removed: "Contacto eliminado.",
  saveError: "No pudimos guardar el contacto. Revisa los datos e intenta de nuevo.",
  orderTaken: "Ese orden de escalonamiento ya está asignado a otro contacto.",
  removeError: "No pudimos eliminar el contacto. Intenta de nuevo.",
} as const;
