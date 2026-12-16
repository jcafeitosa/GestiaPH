import { z } from "zod";

/**
 * Envelope versionado de evento de domínio (ADR-020 §3).
 *
 * O tipo do evento é o próprio subject do JetStream:
 * `<contexto>.<agregado>.<fato passado>.v<n>` (ex: `porteria.visit.registered.v1`).
 *
 * O `coproperty_id` viaja no envelope, nunca no subject. O isolamento de tenant
 * vem do RLS no Postgres, não do nome do subject.
 */
export const actorSchema = z.object({
  kind: z.enum(["user", "agent", "system"]),
  id: z.string().trim().min(1),
});

export type Actor = z.infer<typeof actorSchema>;

export const domainEventEnvelopeSchema = z.object({
  event_id: z.string().uuid(),
  type: z
    .string()
    .trim()
    .min(1)
    .regex(
      /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+\.v\d+$/,
      'deve ser "<contexto>.<agregado>.<fato>.v<n>"',
    ),
  coproperty_id: z.string().uuid(),
  occurred_at: z.string().datetime({ offset: true }),
  actor: actorSchema,
  correlation_id: z.string().trim().min(1),
  causation_id: z.string().nullable(),
  payload: z.record(z.string(), z.unknown()),
});

export type DomainEventEnvelope = z.infer<typeof domainEventEnvelopeSchema>;

/** Chave do cabeçalho NATS que carrega o event_id para dedupe do stream. */
export const NATS_MSG_ID_HEADER = "Nats-Msg-Id";

/** Verifica se um envelope é válido antes de gravar em domain_event ou publicar. */
export function parseDomainEventEnvelope(input: unknown): DomainEventEnvelope {
  return domainEventEnvelopeSchema.parse(input);
}
