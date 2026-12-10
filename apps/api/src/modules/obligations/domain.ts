// M44 Calendario de obligaciones — núcleo de domínio puro (sem I/O, sem país hardcoded).
// Spec: docs/specs/modulos/M44-calendario-obligaciones.md.
//
// Regras de contorno:
// - Datas de calendário (`due_date`) são Date em UTC meia-noite; a string canônica é YYYY-MM-DD.
// - America/Bogota aparece somente em apresentação (formatInstantForBogota), nunca em cálculo.
// - Prazos legais NÃO são calculados aqui (D-6, RN-4): a data entra informada pela administração
//   ou derivada de periodicidade de catálogo validado pelo asesor (Q-1).
// - Todo limiar legal ou de horário chega como parâmetro (vindo de jurisdiction_rule).

export const OBLIGATION_AREAS = ["SST", "DIAN", "SEGURO", "ASCENSOR", "LEGAL"] as const;
export type ObligationArea = (typeof OBLIGATION_AREAS)[number];

export const OBLIGATION_STATUSES = ["pendiente", "vencida", "cumplida"] as const;
export type ObligationStatus = (typeof OBLIGATION_STATUSES)[number];

/** RN-8: CO é o único país aceito nesta spec. */
export const SUPPORTED_COUNTRY_CODE = "CO";

/** Papéis conforme a matriz de atores da spec (seção 3). */
export const ROLE_ADMIN = "admin_ph";
export const ROLE_AGENT = "agent";
export const COUNCIL_ROLES = ["presidente", "consejero", "tesorero", "secretario"] as const;
export const READ_ONLY_ROLES = ["revisor_fiscal", "accountant", "director"] as const;

export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

const DAY_MS = 86_400_000;
const MINUTES_PER_DAY = 1_440;
const MS_PER_MINUTE = 60_000;

// ---- Datas (UTC) ----------------------------------------------------------

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Converte YYYY-MM-DD em Date UTC meia-noite. Rejeita datas inexistentes (ex.: 2026-02-30). */
export function parseCalendarDate(value: string): Date {
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    throw new DomainError("invalid_date", `Data inválida: ${value}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new DomainError("invalid_date", `Data inexistente: ${value}`);
  }
  return date;
}

/** Forma canônica YYYY-MM-DD de um Date UTC de calendário. */
export function formatCalendarDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Dia de calendário UTC (meia-noite) de um instante. */
export function utcDay(instant: Date): Date {
  return new Date(Date.UTC(instant.getUTCFullYear(), instant.getUTCMonth(), instant.getUTCDate()));
}

/** Diferença em dias inteiros de `from` até `to` (ambos meia-noite UTC). */
function dayDifference(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

// ---- Máquina de estados (D-5) ---------------------------------------------

export type ObligationEvent = "mark_overdue" | "close";

const OBLIGATION_TRANSITIONS: Readonly<
  Record<ObligationEvent, { from: readonly ObligationStatus[]; to: ObligationStatus }>
> = {
  mark_overdue: { from: ["pendiente"], to: "vencida" },
  close: { from: ["pendiente", "vencida"], to: "cumplida" },
};

/**
 * Aplica um evento ao estado. `cumplida` é terminal.
 * O fechamento também exige evidência e assinatura: ver `assertCanClose`.
 */
export function transitionObligation(current: ObligationStatus, event: ObligationEvent): ObligationStatus {
  const rule = OBLIGATION_TRANSITIONS[event];
  if (!rule.from.includes(current)) {
    throw new DomainError("invalid_obligation_transition", `Evento ${event} não é válido em ${current}`);
  }
  return rule.to;
}

/** Obrigação pendente com vencimento anterior ao dia de `now` passa a `vencida`; demais estados inalterados. */
export function deriveStatus(current: ObligationStatus, dueDate: Date, now: Date): ObligationStatus {
  if (current === "pendiente" && dayDifference(utcDay(now), dueDate) < 0) {
    return transitionObligation(current, "mark_overdue");
  }
  return current;
}

// ---- Classificação (vencida / próxima) -----------------------------------

export type DeadlineClass = "closed" | "overdue" | "upcoming" | "later";

/**
 * Classifica uma obrigação em relação a `now` (injetado).
 * - `closed`: cumplida.
 * - `overdue`: status vencida, ou vencimento anterior ao dia de `now`.
 * - `upcoming`: vence em até `upcomingWindowDays` dias (inclusive hoje).
 * - `later`: demais casos.
 * `upcomingWindowDays` é parâmetro da apresentação/operação; não é prazo legal.
 */
export function classifyDeadline(params: {
  status: ObligationStatus;
  dueDate: Date;
  now: Date;
  upcomingWindowDays: number;
}): DeadlineClass {
  assertNonNegativeInteger(params.upcomingWindowDays, "invalid_window", "upcomingWindowDays inválido");
  if (params.status === "cumplida") return "closed";
  const days = dayDifference(utcDay(params.now), params.dueDate);
  if (params.status === "vencida" || days < 0) return "overdue";
  if (days <= params.upcomingWindowDays) return "upcoming";
  return "later";
}

// ---- Entrada e cadastro (RN-8, RN-6) --------------------------------------

export type ObligationInput = {
  title: string;
  area: string;
  dueDate: string;
  ownerRole: string;
  councilSignatureRequired: boolean;
  countryCode: string;
  sourceRef?: string | null;
};

/**
 * Valida o cadastro de obrigação: área, data, responsável, país e flag de assinatura.
 * Retorna o `source_ref` normalizado (ou null); a checagem de unicidade deve usar esse valor.
 */
export function assertObligationInput(input: ObligationInput): { sourceRef: string | null } {
  if (!(OBLIGATION_AREAS as readonly string[]).includes(input.area)) {
    throw new DomainError("invalid_obligation_input", "Área de obrigação inválida");
  }
  if (input.title.trim().length === 0) {
    throw new DomainError("invalid_obligation_input", "Título da obrigação é obrigatório");
  }
  if (input.ownerRole.trim().length === 0) {
    throw new DomainError("invalid_obligation_input", "Responsável da obrigação é obrigatório (owner_role)");
  }
  if (typeof input.councilSignatureRequired !== "boolean") {
    throw new DomainError("invalid_obligation_input", "council_signature_required deve ser booleano");
  }
  if (input.countryCode !== SUPPORTED_COUNTRY_CODE) {
    throw new DomainError("unsupported_country", "Somente CO é aceito nesta spec (RN-8)");
  }
  parseCalendarDate(input.dueDate);
  if (input.sourceRef === undefined || input.sourceRef === null) {
    return { sourceRef: null };
  }
  return { sourceRef: buildSourceRef(extractOrigin(input.sourceRef), extractRef(input.sourceRef)) };
}

/**
 * RN-6: origem em `source_ref` no formato `origin:ref`, com origin `policy` (M26) ou `catalog`.
 * Ex.: `policy:pol-123`, `catalog:DIAN-EXOGENA:2027-03-31`.
 */
export function buildSourceRef(origin: "policy" | "catalog", ref: string): string {
  const trimmed = ref.trim();
  if (trimmed.length === 0 || /\s/.test(trimmed) || trimmed.length > 200) {
    throw new DomainError("invalid_source_ref", "Referência de origem inválida");
  }
  return `${origin}:${trimmed}`;
}

function extractOrigin(sourceRef: string): "policy" | "catalog" {
  const separator = sourceRef.indexOf(":");
  const origin = separator === -1 ? "" : sourceRef.slice(0, separator);
  if (origin !== "policy" && origin !== "catalog") {
    throw new DomainError("invalid_source_ref", "Origem de source_ref desconhecida");
  }
  return origin;
}

function extractRef(sourceRef: string): string {
  return sourceRef.slice(sourceRef.indexOf(":") + 1);
}

/** RN-6 / T-2: `source_ref` repetido na mesma copropiedade é recusado (idempotência da origem). */
export function assertUniqueSourceRef(existingSourceRefs: ReadonlySet<string>, sourceRef: string): void {
  if (existingSourceRefs.has(sourceRef)) {
    throw new DomainError("duplicate_source", "Já existe obrigação com esta origem nesta copropiedade");
  }
}

// ---- Recorrência ----------------------------------------------------------

export type Recurrence = {
  unit: "day" | "month" | "year";
  interval: number;
};

/**
 * Próxima ocorrência a partir de uma data já validada no catálogo.
 * A periodicidade (unit/interval) vem do catálogo, não de lei embutida.
 * [PENDENTE-FONTE: periodicidade de cada obrigação validada pelo asesor (Q-1)]
 */
export function nextOccurrence(dueDate: Date, recurrence: Recurrence): Date {
  assertPositiveInteger(recurrence.interval, "invalid_recurrence", "Intervalo de recorrência inválido");
  if (recurrence.unit === "day") {
    return new Date(dueDate.getTime() + recurrence.interval * DAY_MS);
  }
  const months = recurrence.unit === "year" ? recurrence.interval * 12 : recurrence.interval;
  return addMonthsClamped(dueDate, months);
}

/** Soma meses em UTC sem overflow: 31/jan + 1 mês = 28 ou 29/fev. */
function addMonthsClamped(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const targetMonth = date.getUTCMonth() + months;
  const lastDayOfTarget = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, targetMonth, Math.min(date.getUTCDate(), lastDayOfTarget)));
}

// ---- Leitura e filtro por faixa (D-4) -------------------------------------

const READ_ROLES: readonly string[] = [ROLE_ADMIN, ...COUNCIL_ROLES, ...READ_ONLY_ROLES];

/** Matriz seção 3: leitura por admin_ph, consejo, revisor_fiscal, accountant e director (D-4). */
export function assertCanReadCalendar(role: string): void {
  if (!READ_ROLES.includes(role)) {
    throw new DomainError("forbidden_role", "Papel sem leitura do calendário de obligaciones");
  }
}

/** D-4: filtro `from`/`to` inclusivo. `from` não pode ser posterior a `to`. */
export function assertDateRange(from: string, to: string): { from: Date; to: Date } {
  const start = parseCalendarDate(from);
  const end = parseCalendarDate(to);
  if (start.getTime() > end.getTime()) {
    throw new DomainError("invalid_range", "from não pode ser posterior a to");
  }
  return { from: start, to: end };
}

/** Faixa inclusiva por dia de calendário UTC: a hora do vencimento não altera o resultado. */
export function isInDateRange(dueDate: Date, range: { from: Date; to: Date }): boolean {
  const day = utcDay(dueDate).getTime();
  return day >= utcDay(range.from).getTime() && day <= utcDay(range.to).getTime();
}

// ---- Evidência e fechamento (RN-2, RN-3, RN-7) ----------------------------

/** Anexar evidência: somente admin_ph, e só enquanto a obrigação não está cumplida. */
export function assertCanAttachEvidence(params: { role: string; status: ObligationStatus }): void {
  if (params.role === ROLE_AGENT) {
    throw new DomainError("human_only_action", "Agente não anexa nem fecha obrigação (RN-7)");
  }
  if (params.role !== ROLE_ADMIN) {
    throw new DomainError("forbidden_role", "Somente admin_ph anexa evidência");
  }
  if (params.status === "cumplida") {
    throw new DomainError("invalid_obligation_transition", "Obrigação já cumplida");
  }
}

/**
 * Fechamento com guardas, na ordem:
 * 1. agente nunca fecha (RN-7, 403 human_only_action);
 * 2. estado precisa permitir `close` (cumplida é terminal);
 * 3. papel: admin_ph (D-1), ou consejo somente quando council_signature_required = true;
 * 4. evidência obrigatória (RN-2, T-3);
 * 5. assinatura do consejo quando council_signature_required (RN-3, T-4).
 */
export function assertCanClose(params: {
  actorRole: string;
  status: ObligationStatus;
  evidenceDocumentId: string | null;
  councilSignatureRequired: boolean;
  signatureRef: string | null;
}): void {
  if (params.actorRole === ROLE_AGENT) {
    throw new DomainError("human_only_action", "Agente não fecha obrigação (RN-7)");
  }
  transitionObligation(params.status, "close");
  const isCouncil = (COUNCIL_ROLES as readonly string[]).includes(params.actorRole);
  if (params.actorRole !== ROLE_ADMIN && !(isCouncil && params.councilSignatureRequired)) {
    throw new DomainError("forbidden_role", "Papel sem permissão para fechar esta obrigação");
  }
  if (!params.evidenceDocumentId) {
    throw new DomainError("evidence_required", "Fechamento exige evidence_document_id (RN-2)");
  }
  if (params.councilSignatureRequired && !params.signatureRef) {
    throw new DomainError("council_signature_required", "Fechamento exige assinatura do consejo (RN-3)");
  }
}

// ---- Lembretes e franja de contato (RN-5, T-7) ----------------------------

/** Lembrete só para administração e consejo (matriz seção 3; CCO na seção 11). */
export function assertCanReceiveReminder(role: string): void {
  if (role !== ROLE_ADMIN && !(COUNCIL_ROLES as readonly string[]).includes(role)) {
    throw new DomainError("forbidden_role", "Papel não recebe lembretes de obrigação");
  }
}

export type ContactWindow = {
  /** Minuto do dia local (0..1440), início inclusivo. */
  startMinute: number;
  /** Minuto do dia local (0..1440), fim exclusivo. */
  endMinute: number;
  /** Deslocamento local em relação a UTC, em minutos (ex.: Bogota = -300, vindo do pacote de país). */
  utcOffsetMinutes: number;
};

/**
 * Franja de contato (Ley 2300). Os valores vêm do asesor via jurisdiction_rule.
 * [PENDENTE-FONTE: franja horária de contato confirmar em fonte oficial (Q-2, G-LEGAL-COMMS-HORARIO)]
 */
export function isWithinContactWindow(instant: Date, window: ContactWindow): boolean {
  assertValidWindow(window);
  const localMinutes = instant.getTime() / MS_PER_MINUTE + window.utcOffsetMinutes;
  const minuteOfDay = Math.floor(((localMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY);
  return minuteOfDay >= window.startMinute && minuteOfDay < window.endMinute;
}

/** T-7: envio fora da franja é recusado. */
export function assertWithinContactWindow(instant: Date, window: ContactWindow): void {
  if (!isWithinContactWindow(instant, window)) {
    throw new DomainError("outside_contact_window", "Lembrete fora da franja de contato permitida");
  }
}

function assertValidWindow(window: ContactWindow): void {
  const { startMinute, endMinute, utcOffsetMinutes } = window;
  const valid =
    Number.isInteger(startMinute) &&
    Number.isInteger(endMinute) &&
    Number.isInteger(utcOffsetMinutes) &&
    startMinute >= 0 &&
    startMinute < endMinute &&
    endMinute <= MINUTES_PER_DAY &&
    utcOffsetMinutes >= -720 &&
    utcOffsetMinutes <= 840;
  if (!valid) {
    throw new DomainError("invalid_contact_window", "Franja de contato inválida");
  }
}

/**
 * RN-5: dias em que um lembrete deve ser disparado, antes do vencimento.
 * `offsetsDays` vem do catálogo/configuração por tipo (D-3).
 * [PENDENTE-FONTE: número de dias do lembrete confirmar com asesor (Q-2); nenhum valor embutido]
 * Retorna apenas dias ainda não passados; obrigação cumplida não gera lembrete.
 * O horário exato de envio é checado em `assertWithinContactWindow` no momento do disparo.
 */
export function planReminderDays(params: {
  dueDate: Date;
  now: Date;
  status: ObligationStatus;
  offsetsDays: readonly number[];
}): Array<{ offsetDays: number; reminderDay: Date }> {
  for (const offset of params.offsetsDays) {
    assertNonNegativeInteger(offset, "invalid_reminder_offset", "Antecedência de lembrete inválida");
  }
  if (params.status === "cumplida") return [];
  const today = utcDay(params.now);
  const due = utcDay(params.dueDate);
  const plan: Array<{ offsetDays: number; reminderDay: Date }> = [];
  for (const offsetDays of new Set(params.offsetsDays)) {
    const reminderDay = new Date(due.getTime() - offsetDays * DAY_MS);
    if (reminderDay.getTime() >= today.getTime()) {
      plan.push({ offsetDays, reminderDay });
    }
  }
  return plan.sort((a, b) => a.reminderDay.getTime() - b.reminderDay.getTime());
}

// ---- Apresentação (America/Bogota somente aqui) ---------------------------

/** Data de calendário para exibição: formatada em UTC para não deslocar o dia. */
export function formatDueDateForDisplay(dueDate: Date, locale = "es-CO"): string {
  return new Intl.DateTimeFormat(locale, { timeZone: "UTC", dateStyle: "medium" }).format(dueDate);
}

/** Instante (ex.: lembrete) exibido no fuso de Bogota. */
export function formatInstantForBogota(instant: Date, locale = "es-CO"): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(instant);
}

// ---- Validação auxiliar ---------------------------------------------------

function assertNonNegativeInteger(value: number, code: string, message: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new DomainError(code, message);
  }
}

function assertPositiveInteger(value: number, code: string, message: string): void {
  if (!Number.isInteger(value) || value < 1) {
    throw new DomainError(code, message);
  }
}
