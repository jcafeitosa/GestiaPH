// Reexecuta uma transação inteira quando appendEvents perde a corrida de versão (StreamVersionConflictError).
// `run` deve abrir a transação (withTenantContext) do começo: um INSERT falho aborta a transação inteira, e
// event-store.ts proíbe capturar o erro dentro dela. Outros erros propagam sem repetir.
import { StreamVersionConflictError } from "./event-store.ts";

/** Reexecuções depois da primeira tentativa (ou seja, até 4 tentativas no total). */
export const STREAM_CONFLICT_MAX_RETRIES = 3;
const BACKOFF_MIN_MS = 10;
const BACKOFF_MAX_MS = 50;

export type RetryOutcome<T> = { ok: true; value: T } | { ok: false; conflict: StreamVersionConflictError };

export type RetryOptions = {
  maxRetries?: number;
  /** Injetados em teste para não esperar de verdade. */
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
};

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function retryOnStreamConflict<T>(
  run: () => Promise<T>,
  options: RetryOptions = {},
): Promise<RetryOutcome<T>> {
  const maxRetries = options.maxRetries ?? STREAM_CONFLICT_MAX_RETRIES;
  const sleep = options.sleep ?? defaultSleep;
  const random = options.random ?? Math.random;

  for (let attempt = 0; ; attempt++) {
    try {
      return { ok: true, value: await run() };
    } catch (err) {
      if (!(err instanceof StreamVersionConflictError)) throw err;
      if (attempt >= maxRetries) return { ok: false, conflict: err };
      // Jitter de 10 a 50 ms, para que dois escritores que colidiram não voltem juntos.
      await sleep(BACKOFF_MIN_MS + Math.floor(random() * (BACKOFF_MAX_MS - BACKOFF_MIN_MS + 1)));
    }
  }
}
