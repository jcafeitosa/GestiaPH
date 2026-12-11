// M36 Firma y aprobaciones — núcleo de domínio puro (sem I/O, sem país hardcoded).
// Limiares legais, quórum por tipo, lista de papéis e regras de alçada chegam como parâmetro.
// Valores marcados [PENDENTE-ASESOR] ou [PENDENTE-FONTE] até fonte oficial verificada
// (spec M36 §4, §12: Q-1 a Q-5; decisões D-2, D-4, D-5, D-6).
// Códigos de erro seguem a spec M36 §6 quando ela os define; os demais estão marcados no próprio código.

import { assertSubjectRef } from "./consumption.ts";

export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

// ---- Enumerações ----------------------------------------------------------

export const APPROVAL_MODES = [
  "SINGLE",
  "DUAL",
  "TRIPLE",
  "BOARD_ALL",
  "BOARD_MAJORITY",
  "BOARD_QUORUM",
] as const;
export type ApprovalMode = (typeof APPROVAL_MODES)[number];

export const SIGNATURE_ORDERS = ["sequential", "parallel", "hybrid"] as const;
export type SignatureOrder = (typeof SIGNATURE_ORDERS)[number];

/** Ordem default aceita na spec (D-3, delegada ao coordenador em 2026-12-10). */
export const DEFAULT_SIGNATURE_ORDER: SignatureOrder = "sequential";

/** Tipos de quórum legados de `approval.quorum` (fixture atual). Contagem vem por mapeamento. */
export const APPROVAL_QUORUMS = ["double", "triple", "plenary"] as const;
export type ApprovalQuorum = (typeof APPROVAL_QUORUMS)[number];

export const VOTE_CHOICES = ["approve", "reject", "abstain"] as const;
export type VoteChoice = (typeof VOTE_CHOICES)[number];

/** Spec M36 §5 e RN-1: `approval_record.status` (pending, approved, rejected). */
export const APPROVAL_STATUSES = ["pending", "approved", "rejected"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

/** Spec M36 §5 (sign_envelope.status) com `partially_signed` e `voided` pedidos no escopo do núcleo. */
export const ENVELOPE_STATUSES = [
  "draft",
  "sent",
  "partially_signed",
  "completed",
  "declined",
  "expired",
  "voided",
] as const;
export type EnvelopeStatus = (typeof ENVELOPE_STATUSES)[number];

export type EnvelopeEvent = "send" | "sign" | "decline" | "void" | "expire" | "complete";

const BOARD_MODES: readonly ApprovalMode[] = ["BOARD_ALL", "BOARD_MAJORITY", "BOARD_QUORUM"];
const FIXED_APPROVER_COUNT: Readonly<Record<"SINGLE" | "DUAL" | "TRIPLE", number>> = {
  SINGLE: 1, // RN-1: 1 aprovação
  DUAL: 2, // RN-1: 2 pessoas distintas
  TRIPLE: 3, // RN-1: 3 pessoas distintas
};

// ---- Utilitários de validação --------------------------------------------

function isBoardMode(mode: ApprovalMode): boolean {
  return BOARD_MODES.includes(mode);
}

function assertMode(mode: string): asserts mode is ApprovalMode {
  if (!(APPROVAL_MODES as readonly string[]).includes(mode)) {
    throw new DomainError("invalid_mode", `Modo de aprovação inválido: ${mode}`);
  }
}

function assertOrder(order: string): asserts order is SignatureOrder {
  if (!(SIGNATURE_ORDERS as readonly string[]).includes(order)) {
    throw new DomainError("invalid_order", `Ordem de assinatura inválida: ${order}`);
  }
}

/** Pessoas distintas com `choice`. Com `scope`, conta só quem estiver nele; os demais são ignorados. */
function countDistinct(votes: readonly ApprovalVote[], choice: VoteChoice, scope?: ReadonlySet<string>): number {
  return new Set(
    votes.filter((v) => v.vote === choice && (scope === undefined || scope.has(v.personId))).map((v) => v.personId),
  ).size;
}

// ---- Criação de fluxo de aprovação ----------------------------------------

/** Valida modo e ordem de um `approval_flow` (422 `invalid_mode` na API). */
export function assertApprovalFlowInput(input: { mode: string; order: string }): void {
  assertMode(input.mode);
  assertOrder(input.order);
}

// ---- Limiar de maioria e quórum ------------------------------------------

/**
 * Razão de aprovação de conselho: aprovações * denominator (>|>=) total * numerator.
 * Ex.: "50%+1" = { numerator: 1, denominator: 2, inclusive: false }.
 * Valores vêm de parâmetro; a regra de quórum da Ley 675 não é codificada aqui [PENDENTE-ASESOR: Q-2].
 */
export type ApprovalRatio = {
  numerator: number;
  denominator: number;
  inclusive: boolean;
};

export function assertApprovalRatio(ratio: ApprovalRatio): void {
  const { numerator, denominator } = ratio;
  const ok =
    Number.isInteger(numerator) &&
    Number.isInteger(denominator) &&
    numerator >= 1 &&
    denominator >= 1 &&
    numerator <= denominator;
  if (!ok) {
    throw new DomainError("invalid_approval_ratio", "Razão de aprovação inválida");
  }
}

function meetsRatio(count: number, total: number, ratio: ApprovalRatio): boolean {
  if (total <= 0) return false;
  const lhs = count * ratio.denominator;
  const rhs = total * ratio.numerator;
  return ratio.inclusive ? lhs >= rhs : lhs > rhs;
}

/**
 * Número de aprovadores distintos exigidos por cada tipo de quórum legado.
 * `map` chega como parâmetro (ex.: vem de jurisdiction_rule ou de quorum_rule jsonb validado).
 */
export type QuorumApproverMap = Readonly<Record<ApprovalQuorum, number>>;

export function requiredApproverCount(quorum: string, map: QuorumApproverMap): number {
  if (!(APPROVAL_QUORUMS as readonly string[]).includes(quorum)) {
    throw new DomainError("invalid_quorum", `Quórum inválido: ${quorum}`);
  }
  const n = map[quorum as ApprovalQuorum];
  if (!Number.isInteger(n) || n < 1) {
    throw new DomainError("invalid_quorum_mapping", `Contagem inválida para o quórum ${quorum}`);
  }
  return n;
}

// ---- Votos (uma vez por votante) ------------------------------------------

export type ApprovalVote = {
  personId: string;
  vote: VoteChoice;
};

export type VoteCandidate = {
  personId: string;
  role: string;
  isAgent: boolean;
  vote: string;
};

/**
 * Política de quem pode votar neste fluxo. Todos os valores vêm de parâmetro:
 * - allowedRoles: papéis com direito de voto (spec §3; lista real em auth/roles.ts).
 * - eligiblePersonIds: elegíveis para modos BOARD_* (vazio é aceito em SINGLE/DUAL/TRIPLE).
 * - drafterPersonId: quem redigiu o fluxo não vota nele (spec §3, mapa §2.15).
 *   null só é aceito com allowNoDrafter: true (fluxo sem redator); caso contrário lança drafter_required.
 */
export type VotingPolicy = {
  allowedRoles: readonly string[];
  eligiblePersonIds: readonly string[];
  drafterPersonId: string | null;
  allowNoDrafter?: boolean;
};

/** Agente não vota, não firma e não corrige voto (RN-8, ADR-019, T-9). Mapeia para 403 forbidden_role. */
export function assertHumanActor(isAgent: boolean): void {
  if (isAgent) {
    throw new DomainError("forbidden_role", "Agente não pode votar nem firmar");
  }
}

/**
 * Registra um voto. Lança:
 * - 409 approval_closed se o fluxo não está pendente;
 * - 403 forbidden_role se o papel não está na lista permitida;
 * - 400 drafter_required se drafterPersonId é null sem allowNoDrafter: true;
 * - 409 drafter_cannot_vote, 403 voter_not_eligible (modos BOARD_*);
 * - 409 already_voted se a mesma pessoa já votou (RN-2, T-2). Voto não é corrigido (spec §3).
 * Retorna a nova lista de votos; não muta a entrada.
 */
export function recordApprovalVote(params: {
  flowStatus: ApprovalStatus;
  mode: ApprovalMode;
  votes: readonly ApprovalVote[];
  candidate: VoteCandidate;
  policy: VotingPolicy;
}): ApprovalVote[] {
  const { flowStatus, mode, votes, candidate, policy } = params;
  assertMode(mode);
  if (policy.drafterPersonId === null && policy.allowNoDrafter !== true) {
    throw new DomainError("drafter_required", "Redator do fluxo não informado; use allowNoDrafter para fluxo sem redator");
  }
  if (flowStatus !== "pending") {
    throw new DomainError("approval_closed", "Fluxo de aprovação já encerrado");
  }
  if (!(VOTE_CHOICES as readonly string[]).includes(candidate.vote)) {
    throw new DomainError("invalid_vote", `Voto inválido: ${candidate.vote}`);
  }
  assertHumanActor(candidate.isAgent);
  if (!policy.allowedRoles.includes(candidate.role)) {
    throw new DomainError("forbidden_role", "Papel sem direito de voto neste fluxo");
  }
  if (policy.drafterPersonId !== null && policy.drafterPersonId === candidate.personId) {
    throw new DomainError("drafter_cannot_vote", "Quem redigiu o fluxo não vota nele");
  }
  if (isBoardMode(mode) && !policy.eligiblePersonIds.includes(candidate.personId)) {
    throw new DomainError("voter_not_eligible", "Pessoa não elegível para este fluxo");
  }
  if (votes.some((v) => v.personId === candidate.personId)) {
    throw new DomainError("already_voted", "Esta pessoa já votou neste fluxo");
  }
  return [...votes, { personId: candidate.personId, vote: candidate.vote as VoteChoice }];
}

// ---- Decisão do fluxo -----------------------------------------------------

export type ApprovalRules = {
  mode: ApprovalMode;
  /**
   * Modos BOARD_*: conjunto de elegíveis (>= 1 distinto). Só votos destas pessoas contam;
   * votos de fora são ignorados. Em SINGLE/DUAL/TRIPLE não filtra (pode ser []).
   */
  eligiblePersonIds: readonly string[];
  /** BOARD_MAJORITY e BOARD_QUORUM: razão de aprovação [PENDENTE-ASESOR: Q-2]. */
  ratio?: ApprovalRatio;
  /** BOARD_QUORUM: resultado de quórum vindo de M10 (booleano). */
  quorumMet?: boolean;
  /** SINGLE/DUAL/TRIPLE: um rechazo encerra o fluxo? Spec silenciosa [PENDENTE-FONTE]. */
  rejectionClosesFlow: boolean;
  /** BOARD_MAJORITY/BOARD_QUORUM: rechazo que torna a razão inalcançável encerra? [PENDENTE-FONTE: Q-5]. */
  rejectionClosesMajority: boolean;
};

/**
 * Decide o status do fluxo a partir dos votos (pura).
 * - SINGLE/DUAL/TRIPLE: aprovado quando as aprovações distintas atingem a contagem fixa (RN-1).
 * - BOARD_ALL: um rechazo encerra como rejected; aprovado quando todos os elegíveis aprovam (RN-1, T-4).
 * - BOARD_MAJORITY: aprovado quando a razão é atingida; rechazo não encerra salvo flag (RN-4, Q-5).
 * - BOARD_QUORUM: como MAJORITY, exigindo quorumMet === true (M10). [PENDENTE-FONTE: Q-2]
 */
export function decideApprovalStatus(rules: ApprovalRules, votes: readonly ApprovalVote[]): ApprovalStatus {
  assertMode(rules.mode);
  const board = isBoardMode(rules.mode);
  const eligible = new Set(rules.eligiblePersonIds);
  // Modos BOARD_*: só votos de elegíveis entram na contagem (votos de fora nunca contam).
  const scope = board ? eligible : undefined;
  const approvals = countDistinct(votes, "approve", scope);
  const rejections = countDistinct(votes, "reject", scope);

  if (!board) {
    const required = FIXED_APPROVER_COUNT[rules.mode as "SINGLE" | "DUAL" | "TRIPLE"];
    if (approvals >= required) return "approved";
    if (rejections > 0 && rules.rejectionClosesFlow) return "rejected";
    return "pending";
  }

  const total = eligible.size;
  if (total < 1) {
    throw new DomainError("invalid_eligible_count", "Modos de conselho exigem ao menos um elegível");
  }

  if (rules.mode === "BOARD_ALL") {
    if (rejections > 0) return "rejected";
    return approvals >= total ? "approved" : "pending";
  }

  if (rules.ratio === undefined) {
    throw new DomainError("ratio_required", "Modo de maioria exige razão de aprovação");
  }
  assertApprovalRatio(rules.ratio);
  if (rules.mode === "BOARD_QUORUM" && rules.quorumMet === undefined) {
    throw new DomainError("quorum_result_required", "BOARD_QUORUM exige resultado de quórum de M10");
  }

  const quorumOk = rules.mode === "BOARD_QUORUM" ? rules.quorumMet === true : true;
  if (quorumOk && meetsRatio(approvals, total, rules.ratio)) return "approved";
  if (rules.rejectionClosesMajority && !meetsRatio(total - rejections, total, rules.ratio)) {
    return "rejected";
  }
  return "pending";
}

// ---- Alçada por valor -----------------------------------------------------

/**
 * Faixa de alçada por valor. Limites e modos são parâmetros [PENDENTE-FONTE]:
 * nenhum valor monetário é codificado no núcleo. `maxAmountMinor` null = sem teto.
 */
export type ApprovalTier = {
  maxAmountMinor: bigint | null;
  currencyCode: string;
  mode: ApprovalMode;
};

/**
 * Escolhe o modo de aprovação pelo valor em `amount_minor`.
 * Faixas de uma mesma moeda devem estar em ordem crescente, com exatamente uma faixa sem teto, por último.
 */
export function selectApprovalMode(params: {
  amountMinor: bigint;
  currencyCode: string;
  tiers: readonly ApprovalTier[];
}): ApprovalMode {
  const { amountMinor, currencyCode, tiers } = params;
  if (amountMinor < 0n) {
    throw new DomainError("invalid_amount", "Valor não pode ser negativo");
  }
  if (!/^[A-Z]{3}$/.test(currencyCode)) {
    throw new DomainError("invalid_currency", "Código de moeda inválido");
  }
  const ofCurrency = tiers.filter((t) => t.currencyCode === currencyCode);
  if (ofCurrency.length === 0) {
    throw new DomainError("no_threshold_for_currency", "Não há alçada para esta moeda");
  }
  for (let i = 0; i < ofCurrency.length; i++) {
    const tier = ofCurrency[i];
    if (tier === undefined) continue;
    const isLast = i === ofCurrency.length - 1;
    if (tier.maxAmountMinor === null) {
      if (!isLast) throw new DomainError("invalid_threshold_tiers", "Faixa sem teto deve ser a última");
      continue;
    }
    if (isLast) throw new DomainError("invalid_threshold_tiers", "A última faixa deve ser sem teto");
    const previous = i > 0 ? ofCurrency[i - 1]?.maxAmountMinor : undefined;
    if (previous !== null && previous !== undefined && tier.maxAmountMinor <= previous) {
      throw new DomainError("invalid_threshold_tiers", "Faixas devem estar em ordem crescente");
    }
  }
  for (const tier of ofCurrency) {
    if (tier.maxAmountMinor === null || amountMinor <= tier.maxAmountMinor) {
      return tier.mode;
    }
  }
  throw new DomainError("invalid_threshold_tiers", "Nenhuma faixa cobre o valor");
}

// ---- Ordem de assinatura --------------------------------------------------

export type EnvelopeSigner = {
  personId: string;
  orderIndex: number;
  signed: boolean;
};

/**
 * Valida signatários: pessoa única por envelope (RN-2), índice inteiro >= 1,
 * e índices distintos em `sequential` (cada signatário tem a sua vez).
 */
export function assertSignerOrder(order: string, signers: readonly EnvelopeSigner[]): void {
  assertOrder(order);
  if (signers.length === 0) {
    throw new DomainError("no_signers", "Envelope sem signatários");
  }
  if (new Set(signers.map((s) => s.personId)).size !== signers.length) {
    throw new DomainError("duplicate_signer", "Mesma pessoa não pode assinar duas vezes (RN-2)");
  }
  for (const s of signers) {
    if (!Number.isInteger(s.orderIndex) || s.orderIndex < 1) {
      throw new DomainError("invalid_signer_order", "Índice de ordem inválido");
    }
  }
  if (order === "sequential" && new Set(signers.map((s) => s.orderIndex)).size !== signers.length) {
    throw new DomainError("invalid_signer_order", "Ordem sequencial exige índices distintos");
  }
}

/**
 * Verifica a vez do signatário (RN-3, T-3).
 * - parallel: todos podem assinar.
 * - sequential e hybrid: o signatário só abre quando todos os de índice menor já assinaram
 *   (em sequential cada índice é uma pessoa; em hybrid cada índice é um grupo paralelo).
 * Lança 409 already_signed, ou signer_turn_not_open [código deste núcleo, não definido na spec].
 */
export function assertSignerTurn(order: string, signers: readonly EnvelopeSigner[], personId: string): void {
  assertOrder(order);
  const signer = signers.find((s) => s.personId === personId);
  if (!signer) {
    throw new DomainError("signer_not_found", "Pessoa não é signatária deste envelope");
  }
  if (signer.signed) {
    throw new DomainError("already_signed", "Esta pessoa já assinou");
  }
  if (order === "parallel") return;
  const blocked = signers.some((s) => s.orderIndex < signer.orderIndex && !s.signed);
  if (blocked) {
    throw new DomainError("signer_turn_not_open", "Ainda não é a vez deste signatário");
  }
}

// ---- Máquina de estados do envelope ---------------------------------------

const TERMINAL_ENVELOPE: readonly EnvelopeStatus[] = ["completed", "declined", "expired", "voided"];

const ENVELOPE_TRANSITIONS: Readonly<Record<EnvelopeEvent, { from: readonly EnvelopeStatus[]; to: EnvelopeStatus }>> = {
  send: { from: ["draft"], to: "sent" },
  sign: { from: ["sent", "partially_signed"], to: "partially_signed" },
  decline: { from: ["sent", "partially_signed"], to: "declined" },
  void: { from: ["draft", "sent", "partially_signed"], to: "voided" },
  expire: { from: ["sent", "partially_signed"], to: "expired" },
  complete: { from: ["partially_signed"], to: "completed" },
};

/** Relógio exigido por sign/decline: `now` atual e prazo `expiresAt` do envelope (RN-5). */
export type EnvelopeClock = { now: Date; expiresAt: Date };

/**
 * Aplica um evento ao envelope. sign e decline exigem `clock`. Erros:
 * - 409 envelope_not_draft para send fora de draft (spec §6);
 * - 409 envelope_closed para sign/decline em estado terminal (RN-5, T-5);
 * - 409 envelope_expired para sign/decline com `now >= expiresAt` em envelope aberto (RN-5);
 * - 409 invalid_envelope_transition nos demais casos.
 */
export function transitionEnvelope(current: EnvelopeStatus, event: "send" | "void" | "expire" | "complete"): EnvelopeStatus;
export function transitionEnvelope(current: EnvelopeStatus, event: "sign" | "decline", clock: EnvelopeClock): EnvelopeStatus;
export function transitionEnvelope(current: EnvelopeStatus, event: EnvelopeEvent, clock?: EnvelopeClock): EnvelopeStatus {
  const rule = ENVELOPE_TRANSITIONS[event];
  const needsClock = event === "sign" || event === "decline";
  if (needsClock && clock === undefined) {
    throw new DomainError("envelope_clock_required", "sign/decline exigem now e expiresAt");
  }
  if (rule.from.includes(current)) {
    if (clock !== undefined && needsClock && clock.now.getTime() >= clock.expiresAt.getTime()) {
      throw new DomainError("envelope_expired", "Envelope expirado; não aceita mais assinaturas");
    }
    return rule.to;
  }
  if (event === "send") {
    throw new DomainError("envelope_not_draft", "Só envelope em draft pode ser enviado");
  }
  if ((event === "sign" || event === "decline") && TERMINAL_ENVELOPE.includes(current)) {
    throw new DomainError("envelope_closed", "Envelope já encerrado");
  }
  throw new DomainError("invalid_envelope_transition", `Evento ${event} não é válido em ${current}`);
}

/**
 * Pré-condições para enviar à firma. `sourceReady` vem do documento de origem
 * (ex.: acta de M10 só após suas próprias pré-condições) [PENDENTE-FONTE].
 * Erros: envelope_not_draft; no_signers / invalid_signer_order / duplicate_signer;
 * source_not_ready; expiry_not_in_future.
 */
export function assertCanSendEnvelope(params: {
  status: EnvelopeStatus;
  order: string;
  signers: readonly EnvelopeSigner[];
  sourceReady: boolean;
  expiresAt: Date;
  now: Date;
}): EnvelopeStatus {
  const { status, order, signers, sourceReady, expiresAt, now } = params;
  const next = transitionEnvelope(status, "send");
  assertSignerOrder(order, signers);
  if (!sourceReady) {
    throw new DomainError("source_not_ready", "Documento de origem não está pronto para firma");
  }
  if (expiresAt.getTime() <= now.getTime()) {
    throw new DomainError("expiry_not_in_future", "Prazo de expiração deve ser futuro");
  }
  return next;
}

/** Criação de envelope: documento bloqueado (409 document_locked) e ordem/signatários válidos. */
export function assertEnvelopeCreation(params: {
  documentLocked: boolean;
  order: string;
  signers: readonly EnvelopeSigner[];
}): void {
  if (params.documentLocked) {
    throw new DomainError("document_locked", "Documento bloqueado para firma");
  }
  assertSignerOrder(params.order, params.signers);
}

/** Expiração: só envelope aberto expira, e somente quando `now` alcança `expiresAt` (RN-5). */
export function expireEnvelopeIfDue(current: EnvelopeStatus, expiresAt: Date, now: Date): EnvelopeStatus {
  if (current !== "sent" && current !== "partially_signed") return current;
  if (now.getTime() < expiresAt.getTime()) return current;
  return transitionEnvelope(current, "expire");
}

/**
 * Conclusão (RN-5): exige todos os signatários assinados e evidência selada.
 * Erros: signers_pending; evidence_not_sealed; invalid_envelope_transition (via transitionEnvelope).
 */
export function completeEnvelope(params: {
  status: EnvelopeStatus;
  signers: readonly EnvelopeSigner[];
  evidenceSealed: boolean;
}): EnvelopeStatus {
  const next = transitionEnvelope(params.status, "complete");
  if (params.signers.length === 0 || !params.signers.every((s) => s.signed)) {
    throw new DomainError("signers_pending", "Nem todos os signatários assinaram");
  }
  if (!params.evidenceSealed) {
    throw new DomainError("evidence_not_sealed", "Evidência ainda não selada");
  }
  return next;
}

// ---- OTP (RN-6, T-6) ------------------------------------------------------

/** Data de expiração do OTP a partir do TTL (parâmetro; o TTL não é codificado). */
export function computeOtpExpiry(issuedAt: Date, ttlSeconds: number): Date {
  if (!Number.isInteger(ttlSeconds) || ttlSeconds < 1) {
    throw new DomainError("invalid_otp_policy", "TTL do OTP inválido");
  }
  return new Date(issuedAt.getTime() + ttlSeconds * 1000);
}

/**
 * Valida o uso do OTP. O caller compara hashes (o núcleo não faz hash nem guarda o código).
 * - usado: 401 otp_invalid (uso único, T-6);
 * - expirado: 410 otp_expired;
 * - tentativas esgotadas: otp_attempts_exceeded [código deste núcleo; limite é parâmetro];
 * - divergente: 401 otp_invalid.
 */
export function assertOtpUsable(params: {
  now: Date;
  expiresAt: Date;
  usedAt: Date | null;
  attempts: number;
  maxAttempts: number;
  matches: boolean;
}): void {
  const { now, expiresAt, usedAt, attempts, maxAttempts, matches } = params;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new DomainError("invalid_otp_policy", "Limite de tentativas inválido");
  }
  if (usedAt !== null) {
    throw new DomainError("otp_invalid", "OTP já utilizado");
  }
  if (now.getTime() >= expiresAt.getTime()) {
    throw new DomainError("otp_expired", "OTP expirado");
  }
  if (attempts >= maxAttempts) {
    throw new DomainError("otp_attempts_exceeded", "Limite de tentativas do OTP atingido");
  }
  if (!matches) {
    throw new DomainError("otp_invalid", "OTP inválido");
  }
}

// ---- Pacote de evidência (RN-11, T-7) -------------------------------------

const SHA256_HEX = /^[0-9a-f]{64}$/;

export type EvidenceSignature = {
  ipHash: string;
  userAgentHash: string;
  signedAt: Date;
  otpHash: string;
};

export type EvidencePackage = {
  originalPdfSha256: string;
  sealedPdfSha256: string;
  signatures: EvidenceSignature[];
};

function assertHash(value: string): void {
  if (!SHA256_HEX.test(value)) {
    throw new DomainError("invalid_hash", "Hash deve ser SHA-256 hexadecimal minúsculo");
  }
}

/**
 * Monta o pacote de evidência (RN-11). Só com envelope `completed` (409 signature_not_completed, spec §6).
 * Entrada não aceita OTP em claro: apenas o hash. Não inclui identificadores de pessoa.
 */
export function buildEvidencePackage(input: {
  status: EnvelopeStatus;
  originalPdfSha256: string;
  sealedPdfSha256: string;
  signatures: readonly EvidenceSignature[];
}): EvidencePackage {
  if (input.status !== "completed") {
    throw new DomainError("signature_not_completed", "Envelope ainda não concluído");
  }
  assertHash(input.originalPdfSha256);
  assertHash(input.sealedPdfSha256);
  if (input.signatures.length === 0) {
    throw new DomainError("no_signatures", "Pacote sem assinaturas");
  }
  for (const s of input.signatures) {
    assertHash(s.ipHash);
    assertHash(s.userAgentHash);
    assertHash(s.otpHash);
  }
  return {
    originalPdfSha256: input.originalPdfSha256,
    sealedPdfSha256: input.sealedPdfSha256,
    // Só campos explícitos (RN-11): nada de spread, para não vazar identificadores de pessoa.
    signatures: input.signatures.map((s) => ({
      ipHash: s.ipHash,
      userAgentHash: s.userAgentHash,
      signedAt: new Date(s.signedAt.getTime()),
      otpHash: s.otpHash,
    })),
  };
}

// ---- Dependências cruzadas e agente ---------------------------------------

/** M32 RN-2 e spec §6: rendição só com M36 concluído (409 signature_not_completed). */
export function assertM36Completed(completed: boolean): void {
  if (!completed) {
    throw new DomainError("signature_not_completed", "Firma M36 não concluída");
  }
}

/**
 * Criação de ApprovalRequest: exige dono (422 owner_required, spec §6; RN-8) e sujeito
 * (subject_type + subject_id, via assertSubjectRef; 422 invalid_subject). Aprovação é consumida
 * uma única vez pelo ato que autoriza (consumption.ts).
 */
export function assertApprovalRequestOwner(input: {
  ownerPersonId: string | null | undefined;
  subjectType: string;
  subjectId: string;
}): void {
  const { ownerPersonId } = input;
  if (ownerPersonId === null || ownerPersonId === undefined || ownerPersonId.trim() === "") {
    throw new DomainError("owner_required", "Solicitação de aprovação exige dono");
  }
  assertSubjectRef({ subjectType: input.subjectType, subjectId: input.subjectId });
}
