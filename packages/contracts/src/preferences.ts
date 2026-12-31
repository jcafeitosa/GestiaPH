import { z } from "zod";

/**
 * Preferências pessoais da conta (ADR-055 seção 9.1, fatia 1; issue #962). Contrato único: API e web importam daqui.
 * Strict: chave desconhecida vira 400. idioma só aceita es-CO (AGENTS.md: frontend em es-CO).
 * PUT é substituição completa: campo omitido volta ao padrão.
 */
export const preferenciasSchema = z
  .object({
    idioma: z.enum(["es-CO"]).default("es-CO"),
    atajoEnvio: z.enum(["enter", "ctrl-enter"]).default("enter"),
    sonido: z.boolean().default(true),
    notificaciones: z.boolean().default(true),
  })
  .strict();

export type Preferencias = z.infer<typeof preferenciasSchema>;

export const PREFERENCIAS_POR_DEFECTO: Preferencias = preferenciasSchema.parse({});
