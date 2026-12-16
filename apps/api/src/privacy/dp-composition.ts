// Composição de privacidade diferencial do M66 (RF-178 / #450).
// D-M66-15: ruído diferencial (Laplace, ε = 1 por dia) e piso de k = 5 antes de publicar.
// Aqui: orçamento de ε por dia (contexto). O orçamento diário é respeitado; a
// composição entre dias é acumulada e exposta — não limitada/capada —, conforme achado
// do CISO: "ε=1 por dia não limita a composição entre dias". O total acumulado é o
// sinal auditável da composição.

export type DpContext = string;

const DAILY_EPSILON_BUDGET = 1; // ε por dia

export interface DpDayRecord {
  context: DpContext;
  day: string; // YYYY-MM-DD
  consumed: number;
  budget: number;
  remaining: number;
}

/** Snapshot da composição para um contexto em todos os dias. */
export interface DpCompositionSnapshot {
  context: DpContext;
  days: DpDayRecord[];
  /** Total acumulado entre dias (composição não limitada). */
  totalConsumed: number;
  /** Ainda há orçamento no dia informado? */
  withinDailyBudget: (day: string) => boolean;
}

export interface DpClock {
  now: () => Date;
}

export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export interface DpTracker {
  /**
   * Consome `epsilon` do orçamento diário do (contexto, dia). `ok` quando ainda cabe no
   * orçamento do dia; quando não cabe, nada é consumido e `ok` é falso.
   */
  consume(context: DpContext, epsilon: number, day?: string): {
    ok: boolean;
    consumed: number;
    remaining: number;
    totalConsumed: number;
  };
  /** Orçamento restante no dia para o contexto. */
  remaining(context: DpContext, day?: string): number;
  /** Total acumulado entre dias para o contexto (composição, não limitada). */
  totalConsumed(context: DpContext): number;
  snapshot(context: DpContext): DpCompositionSnapshot;
}

export function createDpTracker(clock: DpClock): DpTracker {
  const records = new Map<string, { day: string; consumed: number }>();
  const key = (context: DpContext, day: string) => `${context}\0${day}`;

  function totalConsumed(context: DpContext): number {
    let total = 0;
    const prefix = `${context}\0`;
    for (const [k, rec] of records) {
      if (k.startsWith(prefix)) total += rec.consumed;
    }
    return total;
  }

  function dayOf(day?: string): string {
    return day ?? utcDay(clock.now());
  }

  return {
    consume(context, epsilon, day) {
      const d = dayOf(day);
      const k = key(context, d);
      const rec = records.get(k) ?? { day: d, consumed: 0 };
      const next = rec.consumed + epsilon;
      if (next > DAILY_EPSILON_BUDGET) {
        return {
          ok: false,
          consumed: rec.consumed,
          remaining: Math.max(DAILY_EPSILON_BUDGET - rec.consumed, 0),
          totalConsumed: totalConsumed(context),
        };
      }
      rec.consumed = next;
      records.set(k, rec);
      return {
        ok: true,
        consumed: rec.consumed,
        remaining: DAILY_EPSILON_BUDGET - rec.consumed,
        totalConsumed: totalConsumed(context),
      };
    },
    remaining(context, day) {
      const rec = records.get(key(context, dayOf(day)));
      return Math.max(DAILY_EPSILON_BUDGET - (rec?.consumed ?? 0), 0);
    },
    totalConsumed,
    snapshot(context) {
      const prefix = `${context}\0`;
      const days: DpDayRecord[] = [];
      let total = 0;
      for (const [k, rec] of records) {
        if (k.startsWith(prefix)) {
          const day = k.slice(k.indexOf("\0") + 1);
          days.push({
            context,
            day,
            consumed: rec.consumed,
            budget: DAILY_EPSILON_BUDGET,
            remaining: DAILY_EPSILON_BUDGET - rec.consumed,
          });
          total += rec.consumed;
        }
      }
      days.sort((a, b) => a.day.localeCompare(b.day));
      return {
        context,
        days,
        totalConsumed: total,
        withinDailyBudget: (day) => this.remaining(context, day) > 0,
      };
    },
  };
}
