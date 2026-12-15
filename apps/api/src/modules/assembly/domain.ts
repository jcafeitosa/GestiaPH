// M10 Asambleas — núcleo de domínio puro (sem I/O, sem país hardcoded).
// Todos os limiares legais chegam como parâmetro lido de jurisdiction_rule.
// Valores marcados [PENDENTE-ASESOR] até fonte verificada (ver spec M10 §4, §8).

export const ASSEMBLY_TYPES = ["ordinaria", "extraordinaria"] as const;
export type AssemblyType = (typeof ASSEMBLY_TYPES)[number];

export const ASSEMBLY_MODALITIES = ["presencial", "virtual", "hibrida"] as const;
export type AssemblyModality = (typeof ASSEMBLY_MODALITIES)[number];

export const ASSEMBLY_STATUSES = [
  "scheduled",
  "live",
  "quorum_check",
  "suspended",
  "voting",
  "closed",
  "acta_pending",
  "completed",
] as const;
export type AssemblyStatus = (typeof ASSEMBLY_STATUSES)[number];

export const VOTE_TYPES = ["simple", "calificada", "uninominal", "lista"] as const;
export type VoteType = (typeof VOTE_TYPES)[number];

export const BALLOT_CHOICES = ["yes", "no", "abstain", "blank"] as const;
export type BallotChoice = (typeof BALLOT_CHOICES)[number];

export type ItemResultDecision = "approved" | "rejected" | "no_decision";

export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

// ---- Estado da assembleia -------------------------------------------------

export type AssemblyEvent =
  | "start" // scheduled -> live
  | "check_quorum" // live | suspended | voting -> quorum_check
  | "open_voting" // quorum_check -> voting (quórum atendido)
  | "suspend" // quorum_check -> suspended (quórum insuficiente)
  | "close" // voting -> closed
  | "draft_acta" // closed -> acta_pending
  | "acta_signed"; // acta_pending -> completed

const TRANSITIONS: Readonly<Record<AssemblyEvent, { from: readonly AssemblyStatus[]; to: AssemblyStatus }>> = {
  start: { from: ["scheduled"], to: "live" },
  check_quorum: { from: ["live", "suspended", "voting"], to: "quorum_check" },
  open_voting: { from: ["quorum_check"], to: "voting" },
  suspend: { from: ["quorum_check"], to: "suspended" },
  close: { from: ["voting"], to: "closed" },
  draft_acta: { from: ["closed"], to: "acta_pending" },
  acta_signed: { from: ["acta_pending"], to: "completed" },
};

/** Aplica um evento ao estado. Lança DomainError 409 `invalid_assembly_transition` se não permitido. */
export function transitionAssembly(current: AssemblyStatus, event: AssemblyEvent): AssemblyStatus {
  const rule = TRANSITIONS[event];
  if (!rule.from.includes(current)) {
    throw new DomainError("invalid_assembly_transition", `Evento ${event} não é válido em ${current}`);
  }
  return rule.to;
}

/** Voto só é aceito com a assembleia em `voting` (RN-13). */
export function assertVotingOpen(status: AssemblyStatus): void {
  if (status !== "voting") {
    throw new DomainError("assembly_not_voting", "A votação só está aberta em estado voting");
  }
}

// ---- Convocatória (RN-1 a RN-3) -------------------------------------------

export function assertAssemblyInput(input: { type: string; modality: string }): void {
  if (!(ASSEMBLY_TYPES as readonly string[]).includes(input.type)) {
    throw new DomainError("invalid_type_or_modality", "Tipo de assembleia inválido");
  }
  if (!(ASSEMBLY_MODALITIES as readonly string[]).includes(input.modality)) {
    throw new DomainError("invalid_type_or_modality", "Modalidade de assembleia inválida");
  }
}

/**
 * RN-3: a convocatória precisa ser enviada com antecedência mínima.
 * `minDays` vem de jurisdiction_rule('convocation.min_days') [PENDENTE-ASESOR].
 */
export function assertConvocationNotice(params: { scheduledAt: Date; convenedAt: Date; minDays: number }): void {
  const msPerDay = 86_400_000;
  const elapsedDays = (params.scheduledAt.getTime() - params.convenedAt.getTime()) / msPerDay;
  if (elapsedDays < params.minDays) {
    throw new DomainError("convocation_min_days_not_met", "Antecedência mínima da convocatória não atendida");
  }
}

// ---- Coeficientes em aritmética inteira (RN-8) -----------------------------
// numeric(10,6) é guardado como string; a soma usa micro-unidades (1e-6) em bigint,
// evitando erro de ponto flutuante.

const COEF_PATTERN = /^\d{1,4}(\.\d{1,6})?$/;
export const COEF_SCALE = 1_000_000n;

export function coefficientToMicro(value: string): bigint {
  if (!COEF_PATTERN.test(value)) {
    throw new DomainError("invalid_coefficient", `Coeficiente inválido: ${value}`);
  }
  const [whole = "0", frac = ""] = value.split(".");
  return BigInt(whole) * COEF_SCALE + BigInt(frac.padEnd(6, "0"));
}

export function microToCoefficient(micro: bigint): string {
  const whole = micro / COEF_SCALE;
  const frac = (micro % COEF_SCALE).toString().padStart(6, "0");
  return `${whole}.${frac}`;
}

export type QuorumResult = {
  presentCoefficient: string;
  requiredCoefficient: string;
  quorumMet: boolean;
};

/**
 * RN-8/RN-9/RN-10. `requiredCoefficient` vem de jurisdiction_rule('quorum.required_coefficient').
 * Lei 675 art. 45: quórum = "más de la mitad" dos coeficientes → required "0.500000" com strictlyMore=true
 * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]. Segunda convocatória (art. 41) sem mínimo de coeficiente: tratada na fatia M10-2.
 */
export function computeQuorum(
  presentCoefficients: readonly string[],
  requiredCoefficient: string,
  options: { strictlyMore?: boolean } = {},
): QuorumResult {
  const present = presentCoefficients.reduce((acc, c) => acc + coefficientToMicro(c), 0n);
  const required = coefficientToMicro(requiredCoefficient);
  return {
    presentCoefficient: microToCoefficient(present),
    requiredCoefficient: microToCoefficient(required),
    quorumMet: options.strictlyMore ? present > required : present >= required,
  };
}

// ---- Presença (RN-5) ------------------------------------------------------

export function assertUnitNotPresent(registeredUnitIds: ReadonlySet<string>, unitId: string): void {
  if (registeredUnitIds.has(unitId)) {
    throw new DomainError("unit_already_registered", "A unidade já tem presença registrada nesta assembleia");
  }
}

// ---- Votação (RN-11, RN-14) -----------------------------------------------

/** Valida a escolha conforme o tipo de votação. */
export function validateChoice(params: {
  voteType: VoteType;
  choice: string;
  candidateIds?: readonly string[];
}): void {
  if (params.voteType === "simple" || params.voteType === "calificada") {
    if (!(BALLOT_CHOICES as readonly string[]).includes(params.choice)) {
      throw new DomainError("choice_invalid_for_vote_type", "Escolha inválida para votação sim/não");
    }
    return;
  }
  // uninominal / lista: escolhe candidato, ou abstenção/branco
  if (params.choice === "abstain" || params.choice === "blank") return;
  if (!params.candidateIds?.includes(params.choice)) {
    throw new DomainError("choice_invalid_for_vote_type", "Candidato inexistente para este item");
  }
}

/** RN-11: um voto por (item, pessoa). Repetição é erro, nunca sobrescrita. */
export function assertNoPriorVote(votedPersonIds: ReadonlySet<string>, personId: string): void {
  if (votedPersonIds.has(personId)) {
    throw new DomainError("vote_already_recorded", "Esta pessoa já votou neste item");
  }
}

/**
 * RF-123 / M10 D-3: voto por unidade. Dois copropietarios da mesma unidade não votam duas vezes
 * no mesmo item; a unidade já votada recusa o segundo voto (qualquer pessoa).
 */
export function assertNoPriorVoteByUnit(votedUnitIds: ReadonlySet<string>, unitId: string): void {
  if (votedUnitIds.has(unitId)) {
    throw new DomainError("vote_already_recorded", "Esta unidade já votou neste item");
  }
}

export type Tally = { favor: bigint; against: bigint; abstain: bigint; blank: bigint };

/** Soma os votos ponderados por coeficiente (micro-unidades). */
export function tallyVotes(votes: ReadonlyArray<{ choice: BallotChoice; coefficient: string }>): Tally {
  const t: Tally = { favor: 0n, against: 0n, abstain: 0n, blank: 0n };
  for (const v of votes) {
    const w = coefficientToMicro(v.coefficient);
    if (v.choice === "yes") t.favor += w;
    else if (v.choice === "no") t.against += w;
    else if (v.choice === "abstain") t.abstain += w;
    else t.blank += w;
  }
  return t;
}

/**
 * Limiares de maioria (Ley 675 de 2001, arts. 45 e 46) — [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente].
 * - decisão ordinária: mais da metade (mitad más uno) dos coeficientes representados (art. 45) → 500_000 ppm, estrito.
 * - decisões do art. 46: 70% dos coeficientes de copropiedad → 700_000 ppm, inclusivo.
 * - art. 45: nenhuma maioria exigida pode superar 70%, exceto extinção da propiedad horizontal.
 * Fonte: texto da Lei 675 de 2001 (minambiente.gov.co, cópia oficial). Valores parametrizáveis via jurisdiction_rule.
 */
export const MAJORITY_CAP_PPM = 700_000;

export type MajorityKind = "ordinary" | "qualified_70";

export const MAJORITY_PPM: Readonly<Record<MajorityKind, { ppm: number; inclusive: boolean }>> = {
  ordinary: { ppm: 500_000, inclusive: false },
  qualified_70: { ppm: 700_000, inclusive: true },
};

/**
 * Decide um item. O denominador é o total de coeficientes REPRESENTADOS na sessão,
 * incluindo abstenções e votos em branco (art. 45: "voto favorable ... de los coeficientes representados").
 * `representedMicro` = soma dos coeficientes presentes (micro-unidades).
 * Sem coeficientes representados → no_decision.
 */
export function decideItem(params: {
  tally: Tally;
  representedMicro: bigint;
  kind: MajorityKind;
}): ItemResultDecision {
  if (params.representedMicro === 0n) return "no_decision";
  const { ppm, inclusive } = MAJORITY_PPM[params.kind];
  const lhs = params.tally.favor * 1_000_000n;
  const rhs = BigInt(ppm) * params.representedMicro;
  const ok = inclusive ? lhs >= rhs : lhs > rhs;
  return ok ? "approved" : "rejected";
}

/** Garante que nenhuma maioria passe do teto de 70% (art. 45), salvo extinção. */
export function assertMajorityWithinCap(ppm: number, isExtinction = false): void {
  if (!isExtinction && ppm > MAJORITY_CAP_PPM) {
    throw new DomainError("majority_above_cap", "Maioria acima de 70% não é permitida pela Lei 675");
  }
}

// ---- Acta (RN-17) ---------------------------------------------------------

export function assertActaAllowed(params: { quorumMet: boolean; openItems: number }): void {
  if (!params.quorumMet) {
    throw new DomainError("quorum_not_met", "A acta só pode ser gerada com quórum atendido");
  }
  if (params.openItems > 0) {
    throw new DomainError("items_open", "Há itens sem fechamento");
  }
}
