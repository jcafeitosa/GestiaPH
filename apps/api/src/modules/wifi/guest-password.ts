// Senha diária do convidado `gest` (M70 §5.2). Pura e determinística: mesma chave mestra, copropiedad e data local
// produzem sempre a mesma senha, sem estado compartilhado nem persistência. Rotaciona à meia-noite do fuso da copropiedad.
import { createHmac } from "node:crypto";

export const GUEST_USERNAME = "gest";
export const GUEST_PASSWORD_LENGTH = 8;
/** Fuso padrão da jurisdição inicial (CO). Entra como parâmetro, nunca como constante do domínio. */
export const DEFAULT_TIME_ZONE = "America/Bogota";
/** Tolerância após a meia-noite local em que a senha anterior ainda é aceita (M70 §5.2). */
export const GUEST_GRACE_MINUTES = 5;

// Base32 sem caracteres ambíguos (sem 0, O, 1, I, L).
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export type GuestSecretSource = {
  /** Chave mestra do servidor (WIFI_GUEST_MASTER_KEY). Nunca sai do servidor. */
  masterKey: string;
};

/** Chave específica da copropiedad derivada da mestra. */
export function deriveCopropertyGuestKey(masterKey: string, copropertyId: string): Buffer {
  return createHmac("sha256", masterKey).update(`copropiedad|${copropertyId}`).digest();
}

/** Data local `YYYY-MM-DD` no fuso informado. */
export function localDateKey(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Primeiro instante em [lo, hi] cuja data local é a de `hi`. Exige date(lo) != date(hi). Bisseção em ms. */
function firstInstantOfDate(lo: number, hi: number, timeZone: string): Date {
  const target = localDateKey(new Date(hi), timeZone);
  let a = lo;
  let b = hi;
  while (b - a > 1) {
    const mid = Math.floor((a + b) / 2);
    if (localDateKey(new Date(mid), timeZone) === target) b = mid;
    else a = mid;
  }
  return new Date(b);
}

const DAY_MS = 24 * 3600_000;

/** Instante da próxima meia-noite local depois de `now`. */
export function nextLocalMidnight(now: Date, timeZone: string): Date {
  return firstInstantOfDate(now.getTime(), now.getTime() + 25 * 3600_000, timeZone);
}

/** Instante da meia-noite local que começou o dia de `now`. */
export function lastLocalMidnight(now: Date, timeZone: string): Date {
  return firstInstantOfDate(now.getTime() - 25 * 3600_000, now.getTime(), timeZone);
}

function encode(bytes: Buffer): string {
  let out = "";
  for (let i = 0; i < GUEST_PASSWORD_LENGTH; i++) out += ALPHABET[bytes[i]! % ALPHABET.length];
  return out;
}

/** Senha do convidado para uma data local, sem nenhuma leitura de estado. */
export function deriveGuestPassword(input: GuestSecretSource & { copropertyId: string; dateKey: string }): string {
  const key = deriveCopropertyGuestKey(input.masterKey, input.copropertyId);
  const digest = createHmac("sha256", key).update(`${GUEST_USERNAME}|${input.dateKey}`).digest();
  return encode(digest);
}

export type GuestPasswordWindow = {
  password: string;
  dateKey: string;
  validUntil: string;
  timeZone: string;
  /** Senha do dia anterior, aceita só nos primeiros minutos após a meia-noite. Null fora dessa janela. */
  previousPassword: string | null;
};

/** Senha vigente agora, com a janela de tolerância da meia-noite. */
export function guestPasswordWindow(
  input: GuestSecretSource & { copropertyId: string; now: Date; timeZone?: string },
): GuestPasswordWindow {
  const timeZone = input.timeZone ?? DEFAULT_TIME_ZONE;
  const dateKey = localDateKey(input.now, timeZone);
  const password = deriveGuestPassword({ masterKey: input.masterKey, copropertyId: input.copropertyId, dateKey });
  const validUntil = nextLocalMidnight(input.now, timeZone);
  const sinceMidnightMs = input.now.getTime() - lastLocalMidnight(input.now, timeZone).getTime();
  let previousPassword: string | null = null;
  if (sinceMidnightMs < GUEST_GRACE_MINUTES * 60_000) {
    const yesterday = localDateKey(new Date(input.now.getTime() - DAY_MS), timeZone);
    previousPassword = deriveGuestPassword({ masterKey: input.masterKey, copropertyId: input.copropertyId, dateKey: yesterday });
  }
  return { password, dateKey, validUntil: validUntil.toISOString(), timeZone, previousPassword };
}
