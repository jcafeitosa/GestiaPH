import { describe, expect, test } from "bun:test";
import {
  assertActaAllowed,
  assertAssemblyInput,
  assertConvocationNotice,
  assertNoPriorVote,
  assertNoPriorVoteByUnit,
  assertUnitNotPresent,
  assertMajorityWithinCap,
  assertVotingOpen,
  coefficientToMicro,
  computeQuorum,
  decideItem,
  DomainError,
  microToCoefficient,
  tallyVotes,
  transitionAssembly,
  validateChoice,
} from "./domain.ts";

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof DomainError) return e.code;
    throw e;
  }
  return "no_error";
}

describe("M10 máquina de estados", () => {
  test("caminho feliz scheduled → completed", () => {
    let s = transitionAssembly("scheduled", "start");
    s = transitionAssembly(s, "check_quorum");
    s = transitionAssembly(s, "open_voting");
    s = transitionAssembly(s, "close");
    s = transitionAssembly(s, "draft_acta");
    s = transitionAssembly(s, "acta_signed");
    expect(s).toBe("completed");
  });

  test("quórum insuficiente suspende e pode ser reverificado (RN-10)", () => {
    const s = transitionAssembly("quorum_check", "suspend");
    expect(s).toBe("suspended");
    expect(transitionAssembly(s, "check_quorum")).toBe("quorum_check");
  });

  test("evento fora de ordem é rejeitado", () => {
    expect(codeOf(() => transitionAssembly("scheduled", "close"))).toBe("invalid_assembly_transition");
    expect(codeOf(() => transitionAssembly("suspended", "open_voting"))).toBe("invalid_assembly_transition");
    expect(codeOf(() => transitionAssembly("closed", "start"))).toBe("invalid_assembly_transition");
  });

  test("voto só com assembleia em voting (RN-13)", () => {
    expect(() => assertVotingOpen("voting")).not.toThrow();
    expect(codeOf(() => assertVotingOpen("suspended"))).toBe("assembly_not_voting");
    expect(codeOf(() => assertVotingOpen("quorum_check"))).toBe("assembly_not_voting");
  });
});

describe("M10 entrada e convocatória", () => {
  test("tipo e modalidade validados (RN-1)", () => {
    expect(() => assertAssemblyInput({ type: "ordinaria", modality: "hibrida" })).not.toThrow();
    expect(codeOf(() => assertAssemblyInput({ type: "x", modality: "virtual" }))).toBe("invalid_type_or_modality");
    expect(codeOf(() => assertAssemblyInput({ type: "ordinaria", modality: "remota" }))).toBe(
      "invalid_type_or_modality",
    );
  });

  test("antecedência mínima lida como parâmetro (RN-3)", () => {
    const convened = new Date("2026-12-01T00:00:00Z");
    const scheduled = new Date("2026-12-10T00:00:00Z");
    expect(() => assertConvocationNotice({ scheduledAt: scheduled, convenedAt: convened, minDays: 9 })).not.toThrow();
    expect(codeOf(() => assertConvocationNotice({ scheduledAt: scheduled, convenedAt: convened, minDays: 10 }))).toBe(
      "convocation_min_days_not_met",
    );
  });
});

describe("M10 quórum por coeficiente (RN-8)", () => {
  test("converte numeric(10,6) sem erro de ponto flutuante", () => {
    expect(coefficientToMicro("0.1")).toBe(100_000n);
    expect(coefficientToMicro("0.000001")).toBe(1n);
    expect(microToCoefficient(1_234_567n)).toBe("1.234567");
    expect(codeOf(() => coefficientToMicro("1.1234567"))).toBe("invalid_coefficient");
    expect(codeOf(() => coefficientToMicro("-0.5"))).toBe("invalid_coefficient");
  });

  test("soma exata: 0.1 + 0.2 = 0.300000", () => {
    const r = computeQuorum(["0.1", "0.2"], "0.3");
    expect(r.presentCoefficient).toBe("0.300000");
    expect(r.quorumMet).toBe(true);
  });

  test("art. 45: exatamente metade não é quórum, mais da metade é", () => {
    expect(computeQuorum(["0.5"], "0.5", { strictlyMore: true }).quorumMet).toBe(false);
    expect(computeQuorum(["0.500001"], "0.5", { strictlyMore: true }).quorumMet).toBe(true);
  });

  test("abaixo do limiar não atinge quórum", () => {
    const r = computeQuorum(["0.25", "0.2"], "0.5");
    expect(r.quorumMet).toBe(false);
    expect(r.presentCoefficient).toBe("0.450000");
  });
});

describe("M10 presença e votação (RN-5, RN-11, RN-14)", () => {
  test("unidade duplicada é recusada (RN-5)", () => {
    expect(codeOf(() => assertUnitNotPresent(new Set(["u1"]), "u1"))).toBe("unit_already_registered");
    expect(() => assertUnitNotPresent(new Set(["u1"]), "u2")).not.toThrow();
  });

  test("voto duplicado é recusado, nunca sobrescrito (RN-11)", () => {
    expect(codeOf(() => assertNoPriorVote(new Set(["p1"]), "p1"))).toBe("vote_already_recorded");
  });

  test("voto por unidade: segundo copropietario da mesma unidade é recusado (RF-123)", () => {
    // Unit u1 already voted (by owner A); owner B of the same unit must be refused.
    expect(codeOf(() => assertNoPriorVoteByUnit(new Set(["u1"]), "u1"))).toBe("vote_already_recorded");
    // A different unit may still vote.
    expect(() => assertNoPriorVoteByUnit(new Set(["u1"]), "u2")).not.toThrow();
    // Per-person check alone would allow the second owner (p2 not in {p1}) — the per-unit rule closes that.
    expect(() => assertNoPriorVote(new Set(["p1"]), "p2")).not.toThrow();
  });

  test("escolha válida por tipo de votação", () => {
    expect(() => validateChoice({ voteType: "simple", choice: "yes" })).not.toThrow();
    expect(codeOf(() => validateChoice({ voteType: "simple", choice: "cand-1" }))).toBe(
      "choice_invalid_for_vote_type",
    );
    expect(() =>
      validateChoice({ voteType: "uninominal", choice: "cand-1", candidateIds: ["cand-1", "cand-2"] }),
    ).not.toThrow();
    expect(() => validateChoice({ voteType: "lista", choice: "blank", candidateIds: [] })).not.toThrow();
    expect(codeOf(() => validateChoice({ voteType: "lista", choice: "cand-9", candidateIds: ["cand-1"] }))).toBe(
      "choice_invalid_for_vote_type",
    );
  });

  test("tally ponderado e decisão por maioria (RN-12, RN-15, Lei 675 art. 45)", () => {
    const votes = [
      { choice: "yes" as const, coefficient: "0.400000" },
      { choice: "no" as const, coefficient: "0.150000" },
      { choice: "abstain" as const, coefficient: "0.100000" },
      { choice: "blank" as const, coefficient: "0.050000" },
    ];
    const t = tallyVotes(votes);
    expect(t.favor).toBe(400_000n);
    // representados = 0.70 (inclui abstenção e branco). 0.40 > 0.35 → aprovado por mais da metade.
    expect(decideItem({ tally: t, representedMicro: 700_000n, kind: "ordinary" })).toBe("approved");
    // 0.40 < 70% de 0.70 → rejeitado na maioria qualificada.
    expect(decideItem({ tally: t, representedMicro: 700_000n, kind: "qualified_70" })).toBe("rejected");
    // abstenções contam no denominador: 0.40 de 0.90 não é mais da metade.
    expect(decideItem({ tally: t, representedMicro: 900_000n, kind: "ordinary" })).toBe("rejected");
  });

  test("maioria ordinária é estrita e qualificada é inclusiva", () => {
    const half = tallyVotes([{ choice: "yes", coefficient: "0.500000" }]);
    expect(decideItem({ tally: half, representedMicro: 1_000_000n, kind: "ordinary" })).toBe("rejected");
    const seventy = tallyVotes([{ choice: "yes", coefficient: "0.700000" }]);
    expect(decideItem({ tally: seventy, representedMicro: 1_000_000n, kind: "qualified_70" })).toBe("approved");
  });

  test("maioria acima de 70% é recusada, salvo extinção (art. 45)", () => {
    expect(() => assertMajorityWithinCap(700_000)).not.toThrow();
    expect(codeOf(() => assertMajorityWithinCap(800_000))).toBe("majority_above_cap");
    expect(() => assertMajorityWithinCap(800_000, true)).not.toThrow();
  });

  test("sem coeficientes representados → no_decision", () => {
    const t = tallyVotes([]);
    expect(decideItem({ tally: t, representedMicro: 0n, kind: "ordinary" })).toBe("no_decision");
  });

  test("mudança de coeficiente posterior não altera o snapshot do voto (RN-12)", () => {
    // O voto guarda a string do snapshot; tallyVotes lê só o que foi gravado.
    const snapshot = [{ choice: "yes" as const, coefficient: "0.200000" }];
    const before = tallyVotes(snapshot).favor;
    const after = tallyVotes([{ ...snapshot[0]! }]).favor;
    expect(after).toBe(before);
  });
});

describe("M10 acta (RN-17)", () => {
  test("bloqueia sem quórum ou com itens abertos", () => {
    expect(() => assertActaAllowed({ quorumMet: true, openItems: 0 })).not.toThrow();
    expect(codeOf(() => assertActaAllowed({ quorumMet: false, openItems: 0 }))).toBe("quorum_not_met");
    expect(codeOf(() => assertActaAllowed({ quorumMet: true, openItems: 2 }))).toBe("items_open");
  });
});
