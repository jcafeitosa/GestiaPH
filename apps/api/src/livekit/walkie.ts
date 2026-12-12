// Walkie-talkie defaults (M65 §8b, slice 10). The channels are rows in walkie_channel, per coproperty. The defaults are
// inserted on first list, and admins add more later. Names shown to users are es-CO.
export const DEFAULT_WALKIE_CHANNELS = [
  { slug: "general", displayName: "General" },
  { slug: "maintenance", displayName: "Mantenimiento" },
  { slug: "cleaning", displayName: "Limpieza" },
  { slug: "security", displayName: "Seguridad" },
  { slug: "porteria", displayName: "Portería" },
] as const;
