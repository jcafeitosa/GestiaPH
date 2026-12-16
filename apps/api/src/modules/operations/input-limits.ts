// RF-077 (#359): tipos e limites da entrada de reservas, validados na borda (antes de qualquer acesso ao banco).
import { z } from "zod";

/** Teto de convidados por reserva. A capacidade real de cada zona (common_area.max_occupancy) segue checada na store. */
export const MAX_RESERVATION_GUESTS = 500;
/** Teto de tamanho para identificadores textuais enviados pelo cliente (area_id). */
export const MAX_IDENTIFIER_LENGTH = 100;

export const reservationBodySchema = z.object({
  area_id: z.string().min(1).max(MAX_IDENTIFIER_LENGTH),
  unit_id: z.guid(),
  starts_at: z.iso.datetime({ offset: true }),
  ends_at: z.iso.datetime({ offset: true }),
  guest_count: z.number().int().min(1).max(MAX_RESERVATION_GUESTS),
  motivo: z.unknown().optional(),
});

/** 400 invalid_payload, citing the first field that failed (the module's error shape: { error, message }). */
export function reservationBodyError(error: z.ZodError): Response {
  const field = error.issues[0]?.path.join(".") || "body";
  return Response.json(
    { error: "invalid_payload", message: `Campo de reserva inválido: ${field}.` },
    { status: 400 },
  );
}
