// Conteúdo mínimo de push (RF-178 / #450). Uma notificação transportada não deve conter
// dado sensível (nome, unidade, valor nem placa) no payload nem no transporte.
// Validação pura, sem I/O. Aplique antes de transmitir (WebPushProvider.send).
import type { PushMessage } from "./push-rules.ts";

/** Padrões de dado sensível que nunca devem ser transportados num push (es-CO). */
const NAME_RE = /\b[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+\s[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+\b/;
const UNIT_RE = /\b(apto|apartamento|unidad|casa|torre|bloque)\s*\d{1,4}[A-Za-z]?\b/i;
const VALUE_RE =
  /(\$\s*\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})?)|(\d{1,3}(?:[.,]\d{3})*\s*(?:pesos|cop|usd|dólares|dollars))\b/i;
const PLATE_RE = /\b[A-Za-z]{3}[- ]?\d{3}\b/;

type Sensitive = { re: RegExp; kind: string };

const SENSITIVE: Sensitive[] = [
  { re: NAME_RE, kind: "nome" },
  { re: UNIT_RE, kind: "unidade" },
  { re: VALUE_RE, kind: "valor" },
  { re: PLATE_RE, kind: "placa" },
];

export type PushContentCheck = { ok: true } | { ok: false; kind: string; match: string };

/**
 * Retorna `{ ok: true }` quando a mensagem não expõe dado sensível; caso contrário, qual dado
 * foi exposto (kind) e o trecho correspondente (match). Título, corpo e url são inspecionados.
 */
export function checkPushContent(message: PushMessage): PushContentCheck {
  const text = [message.title, message.body, message.url ?? ""].join(" ");
  for (const { re, kind } of SENSITIVE) {
    const m = text.match(re);
    if (m) return { ok: false, kind, match: m[0] };
  }
  return { ok: true };
}

/** Lança quando o conteúdo não é mínimo: usado pelos pontos de transporte para nunca enviar dado sensível. */
export class PushContentNotMinimalError extends Error {
  constructor(readonly check: PushContentCheck & { ok: false }) {
    super(`push content not minimal: ${check.kind} (${check.match})`);
    this.name = "PushContentNotMinimalError";
  }
}

/** Garante conteúdo mínimo ou lança PushContentNotMinimalError. */
export function ensurePushContentMinimal(message: PushMessage): void {
  const check = checkPushContent(message);
  if (!check.ok) throw new PushContentNotMinimalError(check);
}
