// M34 Compliance — núcleo de domínio puro da trilha de auditoria (sem I/O, sem banco, sem país hardcoded).
// Registro append-only com encadeamento de hash por tenant (coproperty_id). Ver spec M34 RN-5, RN-6, RN-9, T-1, T-2, T-5.
// Nenhum prazo legal é constante aqui: a retenção chega como parâmetro (spec M34 RN-7, D-2 [PENDENTE-ASESOR]).

import { createHash } from "node:crypto";

export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export const AUDIT_ACTOR_TYPES = ["user", "agent", "system"] as const;
export type AuditActorType = (typeof AUDIT_ACTOR_TYPES)[number];

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

/** Hash anterior do primeiro registro de cada tenant. */
export const GENESIS_HASH = "0".repeat(64);

/**
 * Chaves proibidas por padrão no registro de auditoria, em qualquer nível (inclusive dentro de arrays).
 * Comparação ignora caixa, `_` e `-`: `numero_documento`, `numeroDocumento` e `NUMERO-DOCUMENTO` casam.
 * `choice`/`ballot`/`vote*`: escolha de voto nunca em claro (spec M34, M10).
 * Dados pessoais em claro (nombre, documento, contacto, dirección; termos es-CO) ficam de fora (RN-9).
 * A lista do chamador é somada a esta (união): nunca a substitui, para que um parâmetro não abra brecha.
 */
export const DEFAULT_FORBIDDEN_KEYS: readonly string[] = [
  "choice",
  "ballot",
  "vote",
  "votechoice",
  "ballotchoice",
  "nombre",
  "name",
  "documento",
  "numeroDocumento",
  "documentnumber",
  "cedula",
  "correo",
  "email",
  "telefono",
  "phone",
  "celular",
  "nit",
  "direccion",
  "address",
  "ipaddress",
  "password",
  "passwordhash",
  "token",
  "secret",
  "apikey",
];

/** Chaves que colidem com propriedades de Object.prototype: rejeitadas na entrada (reserved_key). */
const RESERVED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

export type AuditEntryInput = {
  tenantId: string;
  actorType: AuditActorType;
  actorId: string | null;
  action: string;
  entityRef: string;
  before?: JsonObject | null;
  after?: JsonObject | null;
  occurredAt: Date;
};

export type AuditEntry = {
  seq: number;
  tenantId: string;
  actorType: AuditActorType;
  actorId: string | null;
  action: string;
  entityRef: string;
  before: JsonObject | null;
  after: JsonObject | null;
  occurredAt: Date;
  prevHash: string;
  hash: string;
};

export type NormalizedAuditInput = Omit<AuditEntryInput, "before" | "after"> & {
  before: JsonObject | null;
  after: JsonObject | null;
};

// ---- Serialização canônica e hash -----------------------------------------

function invalidJson(path: string): DomainError {
  return new DomainError("invalid_json_value", `Value at ${path} is not a plain JSON value`);
}

function canonicalizeValue(value: unknown, path: string, stack: Set<object>): string {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw invalidJson(path);
    return JSON.stringify(value);
  }
  if (typeof value !== "object") throw invalidJson(path);
  if (stack.has(value)) throw invalidJson(path);

  stack.add(value);
  try {
    if (Array.isArray(value)) {
      const items: string[] = [];
      for (let i = 0; i < value.length; i++) {
        items.push(canonicalizeValue(value[i], `${path}[${i}]`, stack));
      }
      return `[${items.join(",")}]`;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) throw invalidJson(path);
    const record = value as Record<string, unknown>;
    const parts = Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalizeValue(record[key], `${path}.${key}`, stack)}`);
    return `{${parts.join(",")}}`;
  } finally {
    stack.delete(value);
  }
}

/** JSON canônico: chaves ordenadas, sem espaços. Rejeita undefined, NaN, Date, bigint, funções e ciclos. */
export function canonicalize(value: unknown): string {
  return canonicalizeValue(value, "$", new Set());
}

export function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

type HashMaterial = Omit<AuditEntry, "hash">;

/** Hash de uma linha: SHA-256 do JSON canônico de todos os campos, incluindo prevHash (spec M34 RN-5). */
export function computeEntryHash(material: HashMaterial): string {
  return sha256Hex(
    canonicalize({
      seq: material.seq,
      tenantId: material.tenantId,
      actorType: material.actorType,
      actorId: material.actorId,
      action: material.action,
      entityRef: material.entityRef,
      before: material.before,
      after: material.after,
      occurredAt: material.occurredAt.toISOString(),
      prevHash: material.prevHash,
    }),
  );
}

// ---- Guarda de campos proibidos -------------------------------------------

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Conjunto normalizado da união: padrão + lista do chamador. Nunca substitui o padrão. */
function deniedKeySet(forbiddenKeys: readonly string[]): ReadonlySet<string> {
  return new Set([...DEFAULT_FORBIDDEN_KEYS, ...forbiddenKeys].map(normalizeKey));
}

type PayloadMatcher = { key?: (key: string) => boolean; text?: (text: string) => boolean };

/** Primeiro caminho (ex.: `$.after.note`) cujo nome de chave ou texto casa com o matcher. Nunca devolve o valor. */
function findInPayload(value: unknown, path: string, matcher: PayloadMatcher): string | null {
  if (typeof value === "string") return matcher.text?.(value) ? path : null;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = findInPayload(value[i], `${path}[${i}]`, matcher);
      if (hit !== null) return hit;
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      const childPath = `${path}.${key}`;
      if (matcher.key?.(key)) return childPath;
      const hit = findInPayload(record[key], childPath, matcher);
      if (hit !== null) return hit;
    }
  }
  return null;
}

function findForbidden(value: unknown, denied: ReadonlySet<string>, path: string): string | null {
  return findInPayload(value, path, { key: (key) => denied.has(normalizeKey(key)) });
}

const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
/** 7+ dígitos, com espaço, parênteses ou hífen opcionais entre eles. Ponto não separa, para preservar decimais. */
const PHONE_PATTERN = /(?<!\d)\+?\d(?:[ ()-]?\d){6,}(?!\d)/;
/** Carimbo ISO inteiro (ex.: 2026-12-01T12:00:00.000Z) não é dado pessoal. */
const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}(?:T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?$/;

/** Texto livre com cara de e-mail ou telefone (RN-9). */
function looksLikePersonalData(text: string): boolean {
  if (ISO_TIMESTAMP_PATTERN.test(text)) return false;
  return EMAIL_PATTERN.test(text) || PHONE_PATTERN.test(text);
}

/** Retorna o caminho do primeiro campo proibido (ex.: `$.after.choice`) ou null. Nunca devolve o valor. */
export function findForbiddenFieldPath(value: unknown, forbiddenKeys: readonly string[] = DEFAULT_FORBIDDEN_KEYS): string | null {
  return findForbidden(value, deniedKeySet(forbiddenKeys), "$");
}

/** Lança DomainError `forbidden_field` se algum campo proibido aparecer em qualquer nível. */
export function assertNoForbiddenFields(
  value: unknown,
  forbiddenKeys: readonly string[] = DEFAULT_FORBIDDEN_KEYS,
  rootPath = "$",
): void {
  const path = findForbidden(value, deniedKeySet(forbiddenKeys), rootPath);
  if (path !== null) {
    throw new DomainError("forbidden_field", `Forbidden field in audit trail: ${path}`);
  }
}

// ---- Validação de entrada --------------------------------------------------

const ACTION_PATTERN = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;

function assertPayload(
  value: JsonObject | null | undefined,
  forbiddenKeys: readonly string[],
  rootPath: string,
): JsonObject | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new DomainError("invalid_json_value", "Audit payload must be a JSON object or null");
  }
  canonicalize(value);
  const reserved = findInPayload(value, rootPath, { key: (key) => RESERVED_KEYS.has(key) });
  if (reserved !== null) {
    throw new DomainError("reserved_key", `Reserved key in audit payload: ${reserved}`);
  }
  assertNoForbiddenFields(value, forbiddenKeys, rootPath);
  const personal = findInPayload(value, rootPath, { text: looksLikePersonalData });
  if (personal !== null) {
    throw new DomainError("forbidden_value", `Personal data pattern in audit payload at ${personal}`);
  }
  return value;
}

/**
 * Valida e normaliza uma entrada antes do append. Rejeita campos proibidos em before/after (RN-9).
 * `forbiddenKeys` vem do chamador; o padrão é DEFAULT_FORBIDDEN_KEYS.
 */
export function validateAuditEntryInput(
  input: AuditEntryInput,
  forbiddenKeys: readonly string[] = DEFAULT_FORBIDDEN_KEYS,
): NormalizedAuditInput {
  if (typeof input.tenantId !== "string" || input.tenantId.trim() === "") {
    throw new DomainError("invalid_tenant", "tenantId is required");
  }
  if (!(AUDIT_ACTOR_TYPES as readonly string[]).includes(input.actorType)) {
    throw new DomainError("invalid_actor", `Unknown actor type: ${String(input.actorType)}`);
  }
  if (input.actorType !== "system" && (typeof input.actorId !== "string" || input.actorId === "")) {
    throw new DomainError("invalid_actor", "user and agent actors require actorId");
  }
  if (typeof input.action !== "string" || !ACTION_PATTERN.test(input.action)) {
    throw new DomainError("invalid_action", "action must be lowercase dotted, e.g. purge.executed");
  }
  if (typeof input.entityRef !== "string" || input.entityRef.trim() === "") {
    throw new DomainError("invalid_entity_ref", "entityRef is required");
  }
  if (!(input.occurredAt instanceof Date) || Number.isNaN(input.occurredAt.getTime())) {
    throw new DomainError("invalid_occurred_at", "occurredAt must be a valid Date");
  }
  return {
    tenantId: input.tenantId,
    actorType: input.actorType,
    actorId: input.actorType === "system" ? (input.actorId ?? null) : input.actorId,
    action: input.action,
    entityRef: input.entityRef,
    before: assertPayload(input.before, forbiddenKeys, "$.before"),
    after: assertPayload(input.after, forbiddenKeys, "$.after"),
    occurredAt: input.occurredAt,
  };
}

/**
 * Acrescenta um registro ao fim da cadeia do tenant. `previous` é o último registro do tenant
 * (null para o primeiro). Não verifica a cadeia inteira: use verifyChain para isso.
 */
export function appendAuditEntry(
  previous: AuditEntry | null,
  input: AuditEntryInput,
  forbiddenKeys: readonly string[] = DEFAULT_FORBIDDEN_KEYS,
): AuditEntry {
  const normalized = validateAuditEntryInput(input, forbiddenKeys);
  if (previous !== null && previous.tenantId !== normalized.tenantId) {
    throw new DomainError("tenant_mismatch", "Audit entry belongs to a different tenant chain");
  }
  const seq = previous === null ? 1 : previous.seq + 1;
  const prevHash = previous === null ? GENESIS_HASH : previous.hash;
  const hash = computeEntryHash({ ...normalized, seq, prevHash });
  return { ...normalized, seq, prevHash, hash };
}

// ---- Verificação da cadeia -------------------------------------------------

export type ChainBreakReason =
  | "tenant_mismatch"
  | "seq_gap"
  | "prev_hash_mismatch"
  | "hash_mismatch"
  | "forbidden_field"
  | "forbidden_value"
  | "reserved_key"
  | "invalid_entry";

export type ChainVerification = { ok: true } | { ok: false; brokenIndex: number; reason: ChainBreakReason };

function verifyLinks(entries: readonly AuditEntry[], denied: ReadonlySet<string> | null): ChainVerification {
  const tenantId = entries[0]?.tenantId;
  let expectedPrev = GENESIS_HASH;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry === undefined) return { ok: false, brokenIndex: i, reason: "invalid_entry" };
    if (entry.tenantId !== tenantId) return { ok: false, brokenIndex: i, reason: "tenant_mismatch" };
    if (entry.seq !== i + 1) return { ok: false, brokenIndex: i, reason: "seq_gap" };
    if (entry.prevHash !== expectedPrev) return { ok: false, brokenIndex: i, reason: "prev_hash_mismatch" };

    let recomputed: string;
    try {
      recomputed = computeEntryHash(entry);
    } catch {
      return { ok: false, brokenIndex: i, reason: "invalid_entry" };
    }
    if (recomputed !== entry.hash) return { ok: false, brokenIndex: i, reason: "hash_mismatch" };

    if (denied !== null) {
      const forbidden = findForbidden(entry.before, denied, "$.before") ?? findForbidden(entry.after, denied, "$.after");
      if (forbidden !== null) return { ok: false, brokenIndex: i, reason: "forbidden_field" };
      const reserved =
        findInPayload(entry.before, "$.before", { key: (key) => RESERVED_KEYS.has(key) }) ??
        findInPayload(entry.after, "$.after", { key: (key) => RESERVED_KEYS.has(key) });
      if (reserved !== null) return { ok: false, brokenIndex: i, reason: "reserved_key" };
      const personal =
        findInPayload(entry.before, "$.before", { text: looksLikePersonalData }) ??
        findInPayload(entry.after, "$.after", { text: looksLikePersonalData });
      if (personal !== null) return { ok: false, brokenIndex: i, reason: "forbidden_value" };
    }
    expectedPrev = entry.hash;
  }
  return { ok: true };
}

/**
 * Verifica a cadeia completa de um tenant, do registro genesis até o último.
 * Devolve o primeiro índice que falha. Uma linha reescrita com hash recalculado quebra no elo seguinte.
 * Remover o último registro não é detectável aqui: ancore `chainHead` fora do banco (spec M34 D-3, M34-7).
 */
export function verifyChain(
  entries: readonly AuditEntry[],
  forbiddenKeys: readonly string[] = DEFAULT_FORBIDDEN_KEYS,
): ChainVerification {
  return verifyLinks(entries, deniedKeySet(forbiddenKeys));
}

// ---- Retenção (parâmetro, nunca constante legal) ---------------------------

/** Os anos de retenção são obrigatórios e vêm de retention_policy. Nenhum valor padrão no código. */
export function assertRetentionYears(years: number): void {
  if (!Number.isInteger(years) || years < 1 || years > 100) {
    throw new DomainError("invalid_retention_years", "Retention years must be an integer between 1 and 100");
  }
}

export function retentionExpiresAt(occurredAt: Date, years: number): Date {
  assertRetentionYears(years);
  const expires = new Date(occurredAt.getTime());
  expires.setUTCFullYear(expires.getUTCFullYear() + years);
  return expires;
}

/** True quando `now` já alcançou o fim da retenção do registro. Purga só é permitida nesse caso. */
export function isPastRetention(occurredAt: Date, now: Date, years: number): boolean {
  return now.getTime() >= retentionExpiresAt(occurredAt, years).getTime();
}

// ---- Exportação para auditor externo (spec M34 RN-9, RN-10, T-5) -----------

export type AuditorExportRow = {
  seq: number;
  actorType: AuditActorType;
  actorRef: string | null;
  action: string;
  entityRef: string;
  occurredAt: string;
  before: JsonObject | null;
  after: JsonObject | null;
  prevHash: string;
  hash: string;
};

export type AuditorExport = {
  tenantId: string | null;
  entryCount: number;
  chainHead: string | null;
  rows: AuditorExportRow[];
};

/**
 * Copia o valor sem campos proibidos e sem textos com cara de e-mail/telefone (ambos removidos).
 * Chaves são gravadas com defineProperty: `out[key] = ...` descartaria silenciosamente `__proto__`.
 */
function redactValue(value: JsonValue, denied: ReadonlySet<string>): JsonValue | undefined {
  if (typeof value === "string") return looksLikePersonalData(value) ? undefined : value;
  if (Array.isArray(value)) {
    const items: JsonValue[] = [];
    for (const item of value) {
      const kept = redactValue(item, denied);
      if (kept !== undefined) items.push(kept);
    }
    return items;
  }
  if (value !== null && typeof value === "object") {
    const out: JsonObject = {};
    for (const key of Object.keys(value).sort()) {
      if (denied.has(normalizeKey(key))) continue;
      const kept = redactValue(value[key] as JsonValue, denied);
      if (kept !== undefined) {
        Object.defineProperty(out, key, { value: kept, enumerable: true, writable: true, configurable: true });
      }
    }
    return out;
  }
  return value;
}

function redactPayload(payload: JsonObject | null, denied: ReadonlySet<string>): JsonObject | null {
  if (payload === null) return null;
  return redactValue(payload, denied) as JsonObject;
}

/**
 * Projeção para o auditor. Antes de projetar, confirma os elos da cadeia (sem a guarda de campos,
 * pois a projeção é quem remove os campos proibidos). actorId vira actorRef (SHA-256), para que
 * a busca por pessoa use hash e o export não contenha o identificador em claro (RN-9).
 * As linhas mantêm prevHash e hash originais para que quem tiver o registro completo confirme a cadeia.
 */
export function buildAuditorExport(
  entries: readonly AuditEntry[],
  forbiddenKeys: readonly string[] = DEFAULT_FORBIDDEN_KEYS,
): AuditorExport {
  const links = verifyLinks(entries, null);
  if (!links.ok) {
    throw new DomainError("audit_chain_broken", `Audit chain broken at index ${links.brokenIndex}: ${links.reason}`);
  }
  const denied = deniedKeySet(forbiddenKeys);
  const rows: AuditorExportRow[] = entries.map((entry) => ({
    seq: entry.seq,
    actorType: entry.actorType,
    actorRef: entry.actorId === null ? null : sha256Hex(`actor:${entry.actorId}`),
    action: entry.action,
    entityRef: entry.entityRef,
    occurredAt: entry.occurredAt.toISOString(),
    before: redactPayload(entry.before, denied),
    after: redactPayload(entry.after, denied),
    prevHash: entry.prevHash,
    hash: entry.hash,
  }));
  const last = entries[entries.length - 1];
  return {
    tenantId: entries[0]?.tenantId ?? null,
    entryCount: rows.length,
    chainHead: last?.hash ?? null,
    rows,
  };
}
