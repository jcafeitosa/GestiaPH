import { z } from "zod";

/**
 * Personal preferences of the OpenBot settings tab (ADR-055 section 9.1, fatia 1).
 * Stored on this device until the server table user_preferences ships (migration pending, issue #962).
 * Parsing is strict: anything unknown or out of range falls back to the defaults, never throws.
 */
export const PREFERENCIAS_KEY = "gestiaph.preferencias.v1";

export const preferenciasSchema = z.object({
  idioma: z.enum(["es-CO", "pt-BR"]).default("es-CO"),
  atajoEnvio: z.enum(["enter", "ctrl-enter"]).default("enter"),
  sonido: z.boolean().default(true),
  notificaciones: z.boolean().default(true),
});

export type Preferencias = z.infer<typeof preferenciasSchema>;

export const PREFERENCIAS_POR_DEFECTO: Preferencias = preferenciasSchema.parse({});

/** Reads and validates a raw stored value. Corrupt or missing data yields the defaults. */
export function leerPreferencias(raw: string | null): Preferencias {
  if (raw === null) return PREFERENCIAS_POR_DEFECTO;
  try {
    const parsed = preferenciasSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : PREFERENCIAS_POR_DEFECTO;
  } catch {
    return PREFERENCIAS_POR_DEFECTO;
  }
}

/** Serialises only valid preferences, so the stored value is always readable back. */
export function escribirPreferencias(valor: Preferencias): string {
  return JSON.stringify(preferenciasSchema.parse(valor));
}
