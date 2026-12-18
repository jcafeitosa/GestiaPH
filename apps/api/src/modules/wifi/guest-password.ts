// Senha diária do convidado `gest` (M70 §5.2). Pura e determinística: mesma chave mestra, copropiedad e data local
// produzem sempre a mesma senha, sem estado compartilhado nem persistência. Rotaciona à meia-noite do fuso da copropiedad.
//
// RF-180 (#452): 12 caracteres (~59 bits), chave mestra versionada (`WIFI_GUEST_MASTER_KEY_VERSION`, mínimo de
// 32 caracteres) e janela de rotação: a chave anterior configurada (`..._PREVIOUS`) continua verificando até ser
// removida. A versão 0 reproduz o formato pré-versionamento (`copropiedad|<id>`), para a migração não derrubar
// a senha vigente no meio do dia.
import { createHmac, timingSafeEqual } from "node:crypto";

export const GUEST_USERNAME = "gest";
export const GUEST_PASSWORD_LENGTH = 12;
export const MIN_GUEST_MASTER_KEY_LENGTH = 32;
export const DEFAULT_GUEST_KEY_VERSION = 1;
/** Fuso padrão da jurisdição inicial (CO). Entra como parâmetro, nunca como constante do domínio. */
export const DEFAULT_TIME_ZONE = "America/Bogota";
/** Tolerância após a meia-noite local em que a senha anterior ainda é aceita (M70 §5.2). */
export const GUEST_GRACE_MINUTES = 5;

// Base32 sem caracteres ambíguos (sem 0, O, 1, I, L).
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export type GuestSecretSource = {
  /** Chave mestra do servidor (WIFI_GUEST_MASTER_KEY). Nunca sai do servidor. */
  masterKey: string;
  /** Versão da chave (WIFI_GUEST_MASTER_KEY_VERSION). 0 = formato legado pré-versionamento. */
  keyVersion?: number;
};

/** Uma chave mestra utilizável tem ao menos 32 caracteres; abaixo disso a feature se recusa a operar. */
export function isUsableGuestMasterKey(key: string | null | undefined): key is string {
  return typeof key === "string" && key.length >= MIN_GUEST_MASTER_KEY_LENGTH;
}

/** Parse de versão vindo do ambiente. Fallback quando ausente/vazia; erro claro quando malformada. */
export function parseGuestKeyVersion(raw: string | undefined | null, fallback: number, varName: string): number {
  const trimmed = raw?.trim();
  if (!trimmed) return fallback;
  if (!/^\d+$/.test(trimmed)) throw new Error(`${varName} must be a non-negative integer (got a non-numeric value)`);
  return Number.parseInt(trimmed, 10);
}

function assertUsableVersion(version: number): void {
  if (!Number.isInteger(version) || version < 0) throw new Error("guest master key version must be a non-negative integer");
}

/** Chave específica da copropiedad derivada da mestra, separada por versão (0 = formato legado). */
export function deriveCopropertyGuestKey(masterKey: string, copropertyId: string, keyVersion = DEFAULT_GUEST_KEY_VERSION): Buffer {
  assertUsableVersion(keyVersion);
  const info = keyVersion === 0 ? `copropiedad|${copropertyId}` : `copropiedad|${copropertyId}|v${keyVersion}`;
  return createHmac("sha256", masterKey).update(info).digest();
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
  for (let i = 0; i < GUEST_PASSWORD_LENGTH; i++) out += ALPHABET[(bytes[i] ?? 0) % ALPHABET.length];
  return out;
}

/** Senha do convidado para uma data local, sem nenhuma leitura de estado. */
export function deriveGuestPassword(input: GuestSecretSource & { copropertyId: string; dateKey: string }): string {
  const keyVersion = input.keyVersion ?? DEFAULT_GUEST_KEY_VERSION;
  const key = deriveCopropertyGuestKey(input.masterKey, input.copropertyId, keyVersion);
  const digest = createHmac("sha256", key).update(`${GUEST_USERNAME}|${input.dateKey}`).digest();
  return encode(digest);
}

export type GuestPasswordWindowInput = GuestSecretSource & {
  copropertyId: string;
  now: Date;
  timeZone?: string;
  /** Chave anterior durante a rotação (`WIFI_GUEST_MASTER_KEY_PREVIOUS`). Aceita na verificação; nunca exibida. */
  previousMasterKey?: string;
  /** Versão da chave anterior (`WIFI_GUEST_MASTER_KEY_PREVIOUS_VERSION`). */
  previousKeyVersion?: number;
};

export type GuestPasswordWindow = {
  password: string;
  dateKey: string;
  validUntil: string;
  timeZone: string;
  /** Senha do dia anterior, aceita só nos primeiros minutos após a meia-noite. Null fora dessa janela. */
  previousPassword: string | null;
  /** Senha de hoje sob a chave anterior (janela de rotação). Null quando nenhuma anterior está configurada. */
  previousKeyPassword: string | null;
  /** Senha de ontem sob a chave anterior; aceita só na graça da meia-noite. */
  previousKeyPreviousPassword: string | null;
  /** Versão da chave anterior em uso, ou null sem rotação configurada. */
  previousKeyVersion: number | null;
};

function inGraceWindow(now: Date, timeZone: string): boolean {
  const sinceMidnightMs = now.getTime() - lastLocalMidnight(now, timeZone).getTime();
  return sinceMidnightMs < GUEST_GRACE_MINUTES * 60_000;
}

/** Senha vigente agora, com a janela de tolerância da meia-noite e a janela de rotação da chave anterior. */
export function guestPasswordWindow(input: GuestPasswordWindowInput): GuestPasswordWindow {
  const timeZone = input.timeZone ?? DEFAULT_TIME_ZONE;
  const keyVersion = input.keyVersion ?? DEFAULT_GUEST_KEY_VERSION;
  const dateKey = localDateKey(input.now, timeZone);
  const password = deriveGuestPassword({ masterKey: input.masterKey, keyVersion, copropertyId: input.copropertyId, dateKey });
  const validUntil = nextLocalMidnight(input.now, timeZone);
  const grace = inGraceWindow(input.now, timeZone);
  const yesterday = localDateKey(new Date(input.now.getTime() - DAY_MS), timeZone);
  const previousPassword = grace
    ? deriveGuestPassword({ masterKey: input.masterKey, keyVersion, copropertyId: input.copropertyId, dateKey: yesterday })
    : null;

  let previousKeyPassword: string | null = null;
  let previousKeyPreviousPassword: string | null = null;
  let previousKeyVersion: number | null = null;
  if (input.previousMasterKey) {
    previousKeyVersion = input.previousKeyVersion ?? DEFAULT_GUEST_KEY_VERSION;
    previousKeyPassword = deriveGuestPassword({
      masterKey: input.previousMasterKey,
      keyVersion: previousKeyVersion,
      copropertyId: input.copropertyId,
      dateKey,
    });
    previousKeyPreviousPassword = grace
      ? deriveGuestPassword({
          masterKey: input.previousMasterKey,
          keyVersion: previousKeyVersion,
          copropertyId: input.copropertyId,
          dateKey: yesterday,
        })
      : null;
  }

  return {
    password,
    dateKey,
    validUntil: validUntil.toISOString(),
    timeZone,
    previousPassword,
    previousKeyPassword,
    previousKeyPreviousPassword,
    previousKeyVersion,
  };
}

/**
 * Verifica uma senha de convidado apresentada (caminho RADIUS do `gest`, RF-180): aceita a senha
 * de hoje sob a chave vigente ou a anterior configurada, e a de ontem só na graça da meia-noite.
 * Chave fraca (< 32 caracteres) nunca verifica. Comparação em tempo constante por candidato.
 */
export function verifyGuestPassword(
  input: GuestPasswordWindowInput & { password: string },
): boolean {
  const timeZone = input.timeZone ?? DEFAULT_TIME_ZONE;
  const dateKey = localDateKey(input.now, timeZone);
  const yesterday = localDateKey(new Date(input.now.getTime() - DAY_MS), timeZone);
  const grace = inGraceWindow(input.now, timeZone);
  const accepted: Array<GuestSecretSource> = [];
  if (isUsableGuestMasterKey(input.masterKey)) {
    accepted.push({ masterKey: input.masterKey, keyVersion: input.keyVersion ?? DEFAULT_GUEST_KEY_VERSION });
  }
  if (isUsableGuestMasterKey(input.previousMasterKey)) {
    accepted.push({ masterKey: input.previousMasterKey, keyVersion: input.previousKeyVersion ?? DEFAULT_GUEST_KEY_VERSION });
  }
  const presented = Buffer.from(input.password);
  for (const source of accepted) {
    const candidates = [deriveGuestPassword({ ...source, copropertyId: input.copropertyId, dateKey })];
    if (grace) candidates.push(deriveGuestPassword({ ...source, copropertyId: input.copropertyId, dateKey: yesterday }));
    for (const candidate of candidates) {
      const buf = Buffer.from(candidate);
      if (buf.length === presented.length && timingSafeEqual(buf, presented)) return true;
    }
  }
  return false;
}
