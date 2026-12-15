import { describe, expect, test } from "bun:test";
import {
  assertApprovalFlowInput,
  assertApprovalRequestOwner,
  assertCanSendEnvelope,
  assertEnvelopeCreation,
  assertHumanActor,
  assertM36Completed,
  assertOtpUsable,
  assertSignerOrder,
  assertSignerTurn,
  buildEvidencePackage,
  completeEnvelope,
  computeOtpExpiry,
  decideApprovalStatus,
  DomainError,
  expireEnvelopeIfDue,
  recordApprovalVote,
  requiredApproverCount,
  selectApprovalMode,
  transitionEnvelope,
  type ApprovalRules,
  type ApprovalVote,
  type EnvelopeSigner,
  type VotingPolicy,
} from "./domain.ts";

// Fixtures de teste: papéis, pessoas e limiares são dados de teste, não regras de lei.
const ROLES = ["presidente_consejo", "consejero", "tesorero_consejo"] as const;
const policy: VotingPolicy = {
  allowedRoles: ROLES,
  eligiblePersonIds: ["p1", "p2", "p3", "p4"],
  drafterPersonId: null,
  allowNoDrafter: true,
};
const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);
const HASH_C = "c".repeat(64);
const NOW = new Date("2026-12-10T12:00:00Z");
const LATER = new Date("2026-12-20T12:00:00Z");
const EARLIER = new Date("2026-12-01T12:00:00Z");
const CLOCK = { now: NOW, expiresAt: LATER };

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof DomainError) return e.code;
    throw e;
  }
  return "no_error";
}

function vote(personId: string, choice: "approve" | "reject" | "abstain" = "approve"): ApprovalVote {
  return { personId, vote: choice };
}

function cast(votes: ApprovalVote[], personId: string, role = "consejero", isAgent = false, choice = "approve") {
  return recordApprovalVote({
    flowStatus: "pending",
    mode: "DUAL",
    votes,
    candidate: { personId, role, isAgent, vote: choice },
    policy,
  });
}

const signers = (order: number[], signedIds: string[] = []): EnvelopeSigner[] =>
  order.map((orderIndex, i) => ({
    personId: `s${i + 1}`,
    orderIndex,
    signed: signedIds.includes(`s${i + 1}`),
  }));

describe("M36 modos de aprovação (RN-1)", () => {
  const fixed = (mode: "SINGLE" | "DUAL" | "TRIPLE"): ApprovalRules => ({
    mode,
    eligiblePersonIds: [],
    rejectionClosesFlow: false,
    rejectionClosesMajority: false,
  });

  test("SINGLE conclui com 1 aprovação; DUAL exige 2 pessoas distintas (T-1)", () => {
    expect(decideApprovalStatus(fixed("SINGLE"), [vote("p1")])).toBe("approved");
    expect(decideApprovalStatus(fixed("DUAL"), [vote("p1")])).toBe("pending");
    expect(decideApprovalStatus(fixed("DUAL"), [vote("p1"), vote("p2")])).toBe("approved");
  });

  test("TRIPLE exige 3 pessoas distintas", () => {
    expect(decideApprovalStatus(fixed("TRIPLE"), [vote("p1"), vote("p2")])).toBe("pending");
    expect(decideApprovalStatus(fixed("TRIPLE"), [vote("p1"), vote("p2"), vote("p3")])).toBe("approved");
  });

  test("rechazo em modo fixo só encerra se a regra vier como parâmetro", () => {
    const votes = [vote("p1", "reject")];
    expect(decideApprovalStatus(fixed("DUAL"), votes)).toBe("pending");
    expect(decideApprovalStatus({ ...fixed("DUAL"), rejectionClosesFlow: true }, votes)).toBe("rejected");
  });

  test("BOARD_ALL: todos os elegíveis aprovam; um rechazo encerra como rejected (T-4)", () => {
    const rules: ApprovalRules = {
      mode: "BOARD_ALL",
      eligiblePersonIds: ["p1", "p2", "p3"],
      rejectionClosesFlow: false,
      rejectionClosesMajority: false,
    };
    expect(decideApprovalStatus(rules, [vote("p1"), vote("p2")])).toBe("pending");
    expect(decideApprovalStatus(rules, [vote("p1"), vote("p2"), vote("p3")])).toBe("approved");
    expect(decideApprovalStatus(rules, [vote("p1"), vote("p2", "reject")])).toBe("rejected");
  });

  test("BOARD_ALL: votos de fora dos elegíveis não contam nem para aprovar nem para rejeitar", () => {
    const rules: ApprovalRules = {
      mode: "BOARD_ALL",
      eligiblePersonIds: ["p1", "p2", "p3"],
      rejectionClosesFlow: false,
      rejectionClosesMajority: false,
    };
    // 2 elegíveis + 1 de fora: não atinge os 3 elegíveis.
    expect(decideApprovalStatus(rules, [vote("p1"), vote("p2"), vote("outsider")])).toBe("pending");
    // Rechazo de fora não encerra o fluxo.
    expect(decideApprovalStatus(rules, [vote("p1"), vote("p2"), vote("outsider", "reject")])).toBe("pending");
  });

  test("BOARD_MAJORITY com 50%+1 (strict) e 2/3 (inclusive) como parâmetros", () => {
    const half: ApprovalRules = {
      mode: "BOARD_MAJORITY",
      eligiblePersonIds: ["p1", "p2", "p3", "p4"],
      ratio: { numerator: 1, denominator: 2, inclusive: false },
      rejectionClosesFlow: false,
      rejectionClosesMajority: false,
    };
    expect(decideApprovalStatus(half, [vote("p1"), vote("p2")])).toBe("pending");
    expect(decideApprovalStatus(half, [vote("p1"), vote("p2"), vote("p3")])).toBe("approved");

    const twoThirds: ApprovalRules = {
      ...half,
      ratio: { numerator: 2, denominator: 3, inclusive: true },
    };
    expect(decideApprovalStatus(twoThirds, [vote("p1"), vote("p2")])).toBe("pending");
    expect(decideApprovalStatus(twoThirds, [vote("p1"), vote("p2"), vote("p3")])).toBe("approved");
  });

  test("BOARD_MAJORITY: votos de fora dos elegíveis não atingem a razão", () => {
    const half: ApprovalRules = {
      mode: "BOARD_MAJORITY",
      eligiblePersonIds: ["p1", "p2", "p3", "p4"],
      ratio: { numerator: 1, denominator: 2, inclusive: false },
      rejectionClosesFlow: false,
      rejectionClosesMajority: false,
    };
    expect(decideApprovalStatus(half, [vote("p1"), vote("p2"), vote("x1"), vote("x2")])).toBe("pending");
  });

  test("BOARD_MAJORITY: rechazo parcial não encerra por padrão (RN-4, Q-5)", () => {
    const rules: ApprovalRules = {
      mode: "BOARD_MAJORITY",
      eligiblePersonIds: ["p1", "p2", "p3"],
      ratio: { numerator: 1, denominator: 2, inclusive: false },
      rejectionClosesFlow: false,
      rejectionClosesMajority: false,
    };
    expect(decideApprovalStatus(rules, [vote("p1", "reject")])).toBe("pending");
    expect(decideApprovalStatus({ ...rules, rejectionClosesMajority: true }, [vote("p1", "reject"), vote("p2", "reject")])).toBe(
      "rejected",
    );
  });

  test("BOARD_QUORUM só aprova com quórum de M10 atendido", () => {
    const base: ApprovalRules = {
      mode: "BOARD_QUORUM",
      eligiblePersonIds: ["p1", "p2"],
      ratio: { numerator: 1, denominator: 2, inclusive: false },
      rejectionClosesFlow: false,
      rejectionClosesMajority: false,
      quorumMet: false,
    };
    const both = [vote("p1"), vote("p2")];
    expect(decideApprovalStatus(base, both)).toBe("pending");
    expect(decideApprovalStatus({ ...base, quorumMet: true }, both)).toBe("approved");
    expect(codeOf(() => decideApprovalStatus({ ...base, quorumMet: undefined }, both))).toBe("quorum_result_required");
  });

  test("modos de conselho exigem elegíveis e razão", () => {
    expect(
      codeOf(() =>
        decideApprovalStatus(
          { mode: "BOARD_ALL", eligiblePersonIds: [], rejectionClosesFlow: false, rejectionClosesMajority: false },
          [],
        ),
      ),
    ).toBe("invalid_eligible_count");
    expect(
      codeOf(() =>
        decideApprovalStatus(
          {
            mode: "BOARD_MAJORITY",
            eligiblePersonIds: ["p1", "p2", "p3"],
            rejectionClosesFlow: false,
            rejectionClosesMajority: false,
          },
          [],
        ),
      ),
    ).toBe("ratio_required");
    expect(
      codeOf(() =>
        decideApprovalStatus(
          {
            mode: "BOARD_MAJORITY",
            eligiblePersonIds: ["p1", "p2", "p3"],
            ratio: { numerator: 3, denominator: 2, inclusive: false },
            rejectionClosesFlow: false,
            rejectionClosesMajority: false,
          },
          [],
        ),
      ),
    ).toBe("invalid_approval_ratio");
  });

  test("modo fora da lista é rejeitado com invalid_mode (422)", () => {
    expect(codeOf(() => assertApprovalFlowInput({ mode: "MAJORITY", order: "sequential" }))).toBe("invalid_mode");
    expect(codeOf(() => assertApprovalFlowInput({ mode: "DUAL", order: "random" }))).toBe("invalid_order");
    expect(() => assertApprovalFlowInput({ mode: "DUAL", order: "hybrid" })).not.toThrow();
  });
});

describe("M36 quórum legado (contagem por mapeamento)", () => {
  const map = { double: 2, triple: 3, plenary: 5 } as const;

  test("cada tipo de quórum vem do mapeamento recebido", () => {
    expect(requiredApproverCount("double", map)).toBe(2);
    expect(requiredApproverCount("triple", map)).toBe(3);
    expect(requiredApproverCount("plenary", { ...map, plenary: 7 })).toBe(7);
  });

  test("tipo ou contagem inválidos são rejeitados", () => {
    expect(codeOf(() => requiredApproverCount("single", map))).toBe("invalid_quorum");
    expect(codeOf(() => requiredApproverCount("double", { ...map, double: 0 }))).toBe("invalid_quorum_mapping");
    expect(codeOf(() => requiredApproverCount("double", { ...map, double: 1.5 }))).toBe("invalid_quorum_mapping");
  });
});

describe("M36 votos (RN-2, T-2, RN-12)", () => {
  test("voto válido é acrescentado sem mutar a lista de entrada", () => {
    const before: ApprovalVote[] = [];
    const after = cast(before, "p1");
    expect(after).toEqual([vote("p1")]);
    expect(before).toHaveLength(0);
  });

  test("mesma pessoa votando de novo recebe already_voted e não conta duas vezes (T-2)", () => {
    const first = cast([], "p1");
    expect(codeOf(() => cast(first, "p1"))).toBe("already_voted");
  });

  test("papel fora da lista permitida é 403 forbidden_role", () => {
    expect(codeOf(() => cast([], "p1", "secretario_consejo"))).toBe("forbidden_role");
  });

  test("agente não vota (T-9, RN-8)", () => {
    expect(codeOf(() => cast([], "p1", "consejero", true))).toBe("forbidden_role");
    expect(codeOf(() => assertHumanActor(true))).toBe("forbidden_role");
    expect(() => assertHumanActor(false)).not.toThrow();
  });

  test("quem redigiu o fluxo não vota nele (mapa §2.15)", () => {
    const drafted = { ...policy, drafterPersonId: "p1" };
    expect(
      codeOf(() =>
        recordApprovalVote({
          flowStatus: "pending",
          mode: "DUAL",
          votes: [],
          candidate: { personId: "p1", role: "consejero", isAgent: false, vote: "approve" },
          policy: drafted,
        }),
      ),
    ).toBe("drafter_cannot_vote");
  });

  test("drafterPersonId null sem allowNoDrafter é recusado com drafter_required (não desliga o bloqueio)", () => {
    const unflagged: VotingPolicy = {
      allowedRoles: ROLES,
      eligiblePersonIds: ["p1", "p2", "p3", "p4"],
      drafterPersonId: null,
    };
    expect(
      codeOf(() =>
        recordApprovalVote({
          flowStatus: "pending",
          mode: "DUAL",
          votes: [],
          candidate: { personId: "p1", role: "consejero", isAgent: false, vote: "approve" },
          policy: unflagged,
        }),
      ),
    ).toBe("drafter_required");
    expect(
      codeOf(() =>
        recordApprovalVote({
          flowStatus: "pending",
          mode: "DUAL",
          votes: [],
          candidate: { personId: "p1", role: "consejero", isAgent: false, vote: "approve" },
          policy: { ...unflagged, allowNoDrafter: true },
        }),
      ),
    ).toBe("no_error");
  });

  test("em modo de conselho, votante fora dos elegíveis é recusado", () => {
    expect(
      codeOf(() =>
        recordApprovalVote({
          flowStatus: "pending",
          mode: "BOARD_ALL",
          votes: [],
          candidate: { personId: "outsider", role: "consejero", isAgent: false, vote: "approve" },
          policy,
        }),
      ),
    ).toBe("voter_not_eligible");
  });

  test("fluxo já encerrado não aceita voto; voto inválido é recusado", () => {
    expect(
      codeOf(() =>
        recordApprovalVote({
          flowStatus: "approved",
          mode: "DUAL",
          votes: [],
          candidate: { personId: "p1", role: "consejero", isAgent: false, vote: "approve" },
          policy,
        }),
      ),
    ).toBe("approval_closed");
    expect(codeOf(() => cast([], "p1", "consejero", false, "maybe"))).toBe("invalid_vote");
  });

  test("ApprovalRequest exige dono (422 owner_required)", () => {
    const subject = { subjectType: "asset", subjectId: "a1" };
    expect(codeOf(() => assertApprovalRequestOwner({ ownerPersonId: null, ...subject }))).toBe("owner_required");
    expect(codeOf(() => assertApprovalRequestOwner({ ownerPersonId: "  ", ...subject }))).toBe("owner_required");
    expect(() => assertApprovalRequestOwner({ ownerPersonId: "p9", ...subject })).not.toThrow();
  });

  test("ApprovalRequest exige sujeito (422 invalid_subject, RN consumo único)", () => {
    expect(codeOf(() => assertApprovalRequestOwner({ ownerPersonId: "p9", subjectType: "", subjectId: "a1" }))).toBe(
      "invalid_subject",
    );
    expect(codeOf(() => assertApprovalRequestOwner({ ownerPersonId: "p9", subjectType: "asset", subjectId: " " }))).toBe(
      "invalid_subject",
    );
  });
});

describe("M36 alçada por valor (parâmetro, sem valor legal codificado)", () => {
  // Limiares de teste; não são valores legais.
  const tiers = [
    { maxAmountMinor: 1_000n, currencyCode: "XYZ", mode: "SINGLE" as const },
    { maxAmountMinor: 5_000n, currencyCode: "XYZ", mode: "DUAL" as const },
    { maxAmountMinor: null, currencyCode: "XYZ", mode: "BOARD_ALL" as const },
  ];

  test("escolhe o modo pela primeira faixa que cobre o valor", () => {
    expect(selectApprovalMode({ amountMinor: 0n, currencyCode: "XYZ", tiers })).toBe("SINGLE");
    expect(selectApprovalMode({ amountMinor: 1_000n, currencyCode: "XYZ", tiers })).toBe("SINGLE");
    expect(selectApprovalMode({ amountMinor: 1_001n, currencyCode: "XYZ", tiers })).toBe("DUAL");
    expect(selectApprovalMode({ amountMinor: 9_999_999n, currencyCode: "XYZ", tiers })).toBe("BOARD_ALL");
  });

  test("moeda sem faixa, valor negativo e faixas mal ordenadas são rejeitados", () => {
    expect(codeOf(() => selectApprovalMode({ amountMinor: 1n, currencyCode: "ABC", tiers }))).toBe(
      "no_threshold_for_currency",
    );
    expect(codeOf(() => selectApprovalMode({ amountMinor: -1n, currencyCode: "XYZ", tiers }))).toBe("invalid_amount");
    expect(codeOf(() => selectApprovalMode({ amountMinor: 1n, currencyCode: "xyz", tiers }))).toBe("invalid_currency");
    const unsorted = [
      { maxAmountMinor: 5_000n, currencyCode: "XYZ", mode: "DUAL" as const },
      { maxAmountMinor: 1_000n, currencyCode: "XYZ", mode: "SINGLE" as const },
      { maxAmountMinor: null, currencyCode: "XYZ", mode: "BOARD_ALL" as const },
    ];
    expect(codeOf(() => selectApprovalMode({ amountMinor: 1n, currencyCode: "XYZ", tiers: unsorted }))).toBe(
      "invalid_threshold_tiers",
    );
  });
});

describe("M36 ordem de assinatura (RN-3, T-3)", () => {
  test("sequential: signatário N só abre quando N-1 assinou (T-3)", () => {
    const list = signers([1, 2, 3]);
    expect(() => assertSignerTurn("sequential", list, "s1")).not.toThrow();
    expect(codeOf(() => assertSignerTurn("sequential", list, "s2"))).toBe("signer_turn_not_open");
    const after = signers([1, 2, 3], ["s1"]);
    expect(() => assertSignerTurn("sequential", after, "s2")).not.toThrow();
    expect(codeOf(() => assertSignerTurn("sequential", after, "s3"))).toBe("signer_turn_not_open");
  });

  test("parallel: todos podem assinar ao mesmo tempo", () => {
    const list = signers([1, 1, 1]);
    expect(() => assertSignerTurn("parallel", list, "s3")).not.toThrow();
  });

  test("hybrid: grupos sequenciais com etapas paralelas dentro", () => {
    const list = signers([1, 1, 2]);
    expect(() => assertSignerTurn("hybrid", list, "s2")).not.toThrow();
    expect(codeOf(() => assertSignerTurn("hybrid", list, "s3"))).toBe("signer_turn_not_open");
    const done = signers([1, 1, 2], ["s1", "s2"]);
    expect(() => assertSignerTurn("hybrid", done, "s3")).not.toThrow();
  });

  test("já assinado, desconhecido e ordem sequencial sem índices distintos", () => {
    expect(codeOf(() => assertSignerTurn("parallel", signers([1, 1], ["s1"]), "s1"))).toBe("already_signed");
    expect(codeOf(() => assertSignerTurn("parallel", signers([1, 1]), "ghost"))).toBe("signer_not_found");
    expect(codeOf(() => assertSignerOrder("sequential", signers([1, 1])))).toBe("invalid_signer_order");
    expect(codeOf(() => assertSignerOrder("parallel", []))).toBe("no_signers");
    const dup: EnvelopeSigner[] = [
      { personId: "same", orderIndex: 1, signed: false },
      { personId: "same", orderIndex: 2, signed: false },
    ];
    expect(codeOf(() => assertSignerOrder("sequential", dup))).toBe("duplicate_signer");
  });
});

describe("M36 máquina de estados do envelope (RN-5, T-5)", () => {
  test("caminho feliz draft → sent → partially_signed → completed", () => {
    let s = assertCanSendEnvelope({
      status: "draft",
      order: "sequential",
      signers: signers([1, 2]),
      sourceReady: true,
      expiresAt: LATER,
      now: NOW,
    });
    expect(s).toBe("sent");
    s = transitionEnvelope(s, "sign", CLOCK);
    expect(s).toBe("partially_signed");
    const done = signers([1, 2], ["s1", "s2"]);
    expect(completeEnvelope({ status: s, signers: done, evidenceSealed: true })).toBe("completed");
  });

  test("assinatura após completed, declined ou expired recebe envelope_closed (T-5)", () => {
    expect(codeOf(() => transitionEnvelope("completed", "sign", CLOCK))).toBe("envelope_closed");
    expect(codeOf(() => transitionEnvelope("declined", "sign", CLOCK))).toBe("envelope_closed");
    expect(codeOf(() => transitionEnvelope("expired", "sign", CLOCK))).toBe("envelope_closed");
    expect(codeOf(() => transitionEnvelope("voided", "decline", CLOCK))).toBe("envelope_closed");
  });

  test("sign/decline em envelope aberto mas após expiresAt recebem envelope_expired (RN-5)", () => {
    const past = { now: NOW, expiresAt: EARLIER };
    expect(codeOf(() => transitionEnvelope("sent", "sign", past))).toBe("envelope_expired");
    expect(codeOf(() => transitionEnvelope("partially_signed", "sign", past))).toBe("envelope_expired");
    expect(codeOf(() => transitionEnvelope("sent", "decline", past))).toBe("envelope_expired");
    // Limite: now == expiresAt já está expirado (mesma regra de expireEnvelopeIfDue).
    expect(codeOf(() => transitionEnvelope("sent", "sign", { now: NOW, expiresAt: NOW }))).toBe("envelope_expired");
    // Dentro do prazo continua aceitando.
    expect(transitionEnvelope("sent", "sign", CLOCK)).toBe("partially_signed");
  });

  test("sign/decline sem relógio são recusados em tempo de execução", () => {
    const untyped = transitionEnvelope as unknown as (current: string, event: string) => string;
    expect(codeOf(() => untyped("sent", "sign"))).toBe("envelope_clock_required");
    expect(codeOf(() => untyped("sent", "decline"))).toBe("envelope_clock_required");
  });

  test("envio só a partir de draft (envelope_not_draft) e cancelamento (voided) a partir de aberto", () => {
    expect(codeOf(() => transitionEnvelope("sent", "send"))).toBe("envelope_not_draft");
    expect(transitionEnvelope("draft", "void")).toBe("voided");
    expect(transitionEnvelope("partially_signed", "decline", CLOCK)).toBe("declined");
    expect(codeOf(() => transitionEnvelope("draft", "complete"))).toBe("invalid_envelope_transition");
  });

  test("conclusão exige todos assinados e evidência selada (RN-5)", () => {
    expect(codeOf(() => completeEnvelope({ status: "partially_signed", signers: signers([1, 2], ["s1"]), evidenceSealed: true }))).toBe(
      "signers_pending",
    );
    expect(codeOf(() => completeEnvelope({ status: "partially_signed", signers: signers([1, 2], ["s1", "s2"]), evidenceSealed: false }))).toBe(
      "evidence_not_sealed",
    );
  });

  test("expiração só ocorre com envelope aberto e prazo alcançado", () => {
    expect(expireEnvelopeIfDue("sent", EARLIER, NOW)).toBe("expired");
    expect(expireEnvelopeIfDue("sent", LATER, NOW)).toBe("sent");
    expect(expireEnvelopeIfDue("completed", EARLIER, NOW)).toBe("completed");
  });

  test("envio: pré-condições de documento, signatários, origem e prazo", () => {
    const base = { status: "draft" as const, order: "sequential", signers: signers([1, 2]), sourceReady: true, expiresAt: LATER, now: NOW };
    expect(codeOf(() => assertCanSendEnvelope({ ...base, sourceReady: false }))).toBe("source_not_ready");
    expect(codeOf(() => assertCanSendEnvelope({ ...base, expiresAt: EARLIER }))).toBe("expiry_not_in_future");
    expect(codeOf(() => assertCanSendEnvelope({ ...base, status: "sent" }))).toBe("envelope_not_draft");
  });

  test("criação: documento bloqueado é 409 document_locked", () => {
    expect(codeOf(() => assertEnvelopeCreation({ documentLocked: true, order: "parallel", signers: signers([1, 1]) }))).toBe(
      "document_locked",
    );
    expect(() => assertEnvelopeCreation({ documentLocked: false, order: "parallel", signers: signers([1, 1]) })).not.toThrow();
  });
});

describe("M36 OTP (RN-6, T-6)", () => {
  const base = {
    now: NOW,
    expiresAt: LATER,
    usedAt: null,
    attempts: 0,
    maxAttempts: 3,
    matches: true,
  };

  test("OTP válido e não usado é aceito", () => {
    expect(() => assertOtpUsable(base)).not.toThrow();
  });

  test("OTP já usado recebe otp_invalid (401) (T-6)", () => {
    expect(codeOf(() => assertOtpUsable({ ...base, usedAt: EARLIER }))).toBe("otp_invalid");
  });

  test("OTP expirado recebe otp_expired (410) (T-6)", () => {
    expect(codeOf(() => assertOtpUsable({ ...base, expiresAt: EARLIER }))).toBe("otp_expired");
  });

  test("divergente e tentativas esgotadas são recusados", () => {
    expect(codeOf(() => assertOtpUsable({ ...base, matches: false }))).toBe("otp_invalid");
    expect(codeOf(() => assertOtpUsable({ ...base, attempts: 3 }))).toBe("otp_attempts_exceeded");
    expect(codeOf(() => assertOtpUsable({ ...base, maxAttempts: 0 }))).toBe("invalid_otp_policy");
  });

  test("expiração calcula a partir do TTL recebido", () => {
    const issued = new Date("2026-12-10T12:00:00Z");
    expect(computeOtpExpiry(issued, 300).toISOString()).toBe("2026-12-10T12:05:00.000Z");
    expect(codeOf(() => computeOtpExpiry(issued, 0))).toBe("invalid_otp_policy");
  });
});

describe("M36 pacote de evidência (RN-11, T-7, T-8)", () => {
  const sig = { ipHash: HASH_B, userAgentHash: HASH_C, signedAt: NOW, otpHash: HASH_A };

  test("pacote contém os dois hashes de PDF, IP, UA, timestamp e hash do OTP", () => {
    const pkg = buildEvidencePackage({
      status: "completed",
      originalPdfSha256: HASH_A,
      sealedPdfSha256: HASH_B,
      signatures: [sig],
    });
    expect(pkg.originalPdfSha256).toBe(HASH_A);
    expect(pkg.sealedPdfSha256).toBe(HASH_B);
    expect(pkg.signatures[0]).toMatchObject({ ipHash: HASH_B, userAgentHash: HASH_C, otpHash: HASH_A });
    expect(pkg.signatures[0]?.signedAt.getTime()).toBe(NOW.getTime());
  });

  test("pacote não aceita hash mal formado e não inclui OTP em claro", () => {
    const pkg = buildEvidencePackage({
      status: "completed",
      originalPdfSha256: HASH_A,
      sealedPdfSha256: HASH_B,
      signatures: [sig],
    });
    expect(JSON.stringify(pkg)).not.toContain("123456");
    expect(
      codeOf(() =>
        buildEvidencePackage({
          status: "completed",
          originalPdfSha256: "ABC",
          sealedPdfSha256: HASH_B,
          signatures: [sig],
        }),
      ),
    ).toBe("invalid_hash");
  });

  test("pacote copia só campos explícitos: identificador de pessoa não vaza (RN-11)", () => {
    // Objeto com campo extra (ex.: vindo de M36 com personId); não é literal, então passa pelo tipo.
    const leaky = { ...sig, personId: "person-xyz-123" };
    const pkg = buildEvidencePackage({
      status: "completed",
      originalPdfSha256: HASH_A,
      sealedPdfSha256: HASH_B,
      signatures: [leaky],
    });
    expect(Object.keys(pkg.signatures[0] ?? {}).sort()).toEqual(["ipHash", "otpHash", "signedAt", "userAgentHash"]);
    expect(JSON.stringify(pkg)).not.toContain("person-xyz-123");
  });

  test("pacote só existe com envelope concluído (409 signature_not_completed)", () => {
    expect(
      codeOf(() =>
        buildEvidencePackage({
          status: "partially_signed",
          originalPdfSha256: HASH_A,
          sealedPdfSha256: HASH_B,
          signatures: [sig],
        }),
      ),
    ).toBe("signature_not_completed");
  });

  test("rendição M32 exige M36 concluído (RN-9, T-8)", () => {
    expect(codeOf(() => assertM36Completed(false))).toBe("signature_not_completed");
    expect(() => assertM36Completed(true)).not.toThrow();
  });
});
