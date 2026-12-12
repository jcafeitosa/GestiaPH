import { describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import {
  aggregateResults,
  canTransitionPoll,
  decideVote,
  effectiveStatus,
  MIN_RESPONSES_FOR_RESULTS,
  POLL_CLOSE_ROLES,
  POLL_EXPORT_ROLES,
  POLL_MANAGE_ROLES,
  resultsToCsv,
  unitVotable,
  validatePollInput,
  type PollPolicy,
} from "./poll-rules.ts";

const basePolicy: PollPolicy = {
  kind: "votacion_simple",
  oneVotePerUnit: true,
  allowChange: false,
  anonymous: false,
  maxChoices: 1,
  allowResidents: false,
  liveResults: false,
};

const opensAt = new Date("2026-12-10T10:00:00-05:00");
const closesAt = new Date("2026-12-12T18:00:00-05:00");
const during = new Date("2026-12-11T12:00:00-05:00");

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    title: "¿Cambiar el horario de la piscina?",
    kind: "votacion_simple",
    options: ["Sí", "No"],
    opensAt: opensAt.toISOString(),
    closesAt: closesAt.toISOString(),
    ...overrides,
  };
}

describe("validatePollInput", () => {
  test("accepts a simple poll with two options", () => {
    const result = validatePollInput(validBody());
    expect(result.ok).toBe(true);
  });

  test("refuses local times without an offset", () => {
    const result = validatePollInput(validBody({ opensAt: "2026-12-10T10:00:00" }));
    expect(result).toEqual({ ok: false, error: "invalid_dates" });
  });

  test("refuses closes before opens", () => {
    const result = validatePollInput(
      validBody({ opensAt: closesAt.toISOString(), closesAt: opensAt.toISOString() }),
    );
    expect(result).toEqual({ ok: false, error: "closes_before_opens" });
  });

  test("refuses duplicate or empty options and fewer than two", () => {
    expect(validatePollInput(validBody({ options: ["Sí", "Sí"] })).ok).toBe(false);
    expect(validatePollInput(validBody({ options: ["Sí", " "] })).ok).toBe(false);
    expect(validatePollInput(validBody({ options: ["Sí"] })).ok).toBe(false);
  });

  test("likert polls use the fixed 1 to 5 scale and ignore supplied options", () => {
    const result = validatePollInput(validBody({ kind: "likert", options: [] }));
    expect(result.ok && result.value.options).toEqual(["1", "2", "3", "4", "5"]);
  });

  test("multiple choice needs a maxChoices within the option count", () => {
    expect(validatePollInput(validBody({ kind: "votacion_multiple", maxChoices: 3 })).ok).toBe(false);
    expect(validatePollInput(validBody({ kind: "votacion_multiple", maxChoices: 2 })).ok).toBe(true);
  });

  test("defaults: one vote per unit, no change, no residents, no live results", () => {
    const result = validatePollInput(validBody());
    expect(result.ok && result.value.policy).toEqual(basePolicy);
  });
});

describe("canTransitionPoll", () => {
  test("draft to published and published to closed only; closed is final", () => {
    expect(canTransitionPoll("draft", "published")).toBe(true);
    expect(canTransitionPoll("published", "closed")).toBe(true);
    expect(canTransitionPoll("draft", "closed")).toBe(false);
    expect(canTransitionPoll("closed", "published")).toBe(false);
    expect(canTransitionPoll("published", "draft")).toBe(false);
  });
});

describe("decideVote", () => {
  const poll = {
    status: "published" as const,
    opensAt,
    closesAt,
    policy: basePolicy,
    optionIds: ["o1", "o2"],
  };
  const attempt = (over: Partial<Parameters<typeof decideVote>[0]> = {}) => ({
    poll,
    now: during,
    roles: [Role.COPROPIETARIO],
    selectedOptionIds: ["o1"],
    hasExistingVote: false,
    ...over,
  });

  test("accepts one option from a copropietario while open", () => {
    expect(decideVote(attempt())).toEqual({ ok: true });
  });

  test("refuses before opening and after closing", () => {
    expect(decideVote(attempt({ now: new Date("2026-12-10T09:00:00-05:00") }))).toEqual({ ok: false, error: "poll_not_open" });
    expect(decideVote(attempt({ now: new Date("2026-12-13T09:00:00-05:00") }))).toEqual({ ok: false, error: "poll_not_open" });
  });

  test("refuses a second vote per unit unless change is allowed", () => {
    expect(decideVote(attempt({ hasExistingVote: true }))).toEqual({ ok: false, error: "already_voted" });
    const changeable = { ...poll, policy: { ...basePolicy, allowChange: true } };
    expect(decideVote(attempt({ poll: changeable, hasExistingVote: true }))).toEqual({ ok: true });
  });

  test("residents need the poll to allow them", () => {
    expect(decideVote(attempt({ roles: [Role.RESIDENTE] }))).toEqual({ ok: false, error: "forbidden_role" });
    const open = { ...poll, policy: { ...basePolicy, allowResidents: true } };
    expect(decideVote(attempt({ poll: open, roles: [Role.RESIDENTE] }))).toEqual({ ok: true });
  });

  test("refuses unknown, duplicate and too many options", () => {
    expect(decideVote(attempt({ selectedOptionIds: ["x"] }))).toEqual({ ok: false, error: "unknown_option" });
    expect(decideVote(attempt({ selectedOptionIds: ["o1", "o1"] }))).toEqual({ ok: false, error: "duplicate_option" });
    expect(decideVote(attempt({ selectedOptionIds: ["o1", "o2"] }))).toEqual({ ok: false, error: "too_many_choices" });
    expect(decideVote(attempt({ selectedOptionIds: [] }))).toEqual({ ok: false, error: "no_option_selected" });
  });
});

describe("aggregateResults", () => {
  const closedPoll = { status: "closed" as const, opensAt, closesAt, policy: basePolicy };
  const after = new Date("2026-12-13T09:00:00-05:00");

  test("hides results while the poll is open unless live results are on", () => {
    const open = { status: "published" as const, opensAt, closesAt, policy: basePolicy };
    expect(aggregateResults(open, [], 0, during)).toEqual({ visible: false, reason: "not_closed" });
    const live = { ...open, policy: { ...basePolicy, liveResults: true } };
    expect(aggregateResults(live, [{ optionId: "o1", votes: 5 }], 5, during).visible).toBe(true);
  });

  test("a published poll past its deadline counts as closed", () => {
    const pastDeadline = { status: "published" as const, opensAt, closesAt, policy: basePolicy };
    const counts = [
      { optionId: "o1", votes: 3 },
      { optionId: "o2", votes: 0 },
    ];
    expect(aggregateResults(pastDeadline, counts, 3, after).visible).toBe(true);
  });

  test("suppresses everything below the minimum respondent count", () => {
    const counts = [
      { optionId: "o1", votes: 1 },
      { optionId: "o2", votes: 0 },
    ];
    expect(aggregateResults(closedPoll, counts, 1, after)).toEqual({
      visible: true,
      totalResponses: 1,
      suppressed: true,
      options: [
        { optionId: "o1", votes: null },
        { optionId: "o2", votes: null },
      ],
    });
  });

  test("counts respondents (ballots), not selections: one multi-choice voter stays suppressed", () => {
    const multi = { ...closedPoll, policy: { ...basePolicy, kind: "votacion_multiple" as const, maxChoices: 3 } };
    const counts = [
      { optionId: "o1", votes: 1 },
      { optionId: "o2", votes: 1 },
      { optionId: "o3", votes: 1 },
    ];
    expect(aggregateResults(multi, counts, 1, after)).toEqual({
      visible: true,
      totalResponses: 1,
      suppressed: true,
      options: [
        { optionId: "o1", votes: null },
        { optionId: "o2", votes: null },
        { optionId: "o3", votes: null },
      ],
    });
  });

  test("shows options at or above the minimum and merges small ones into others when their sum is large enough", () => {
    const counts = [
      { optionId: "o1", votes: MIN_RESPONSES_FOR_RESULTS + 2 },
      { optionId: "o2", votes: 1 },
      { optionId: "o3", votes: 2 },
    ];
    expect(aggregateResults(closedPoll, counts, 8, after)).toEqual({
      visible: true,
      totalResponses: 8,
      suppressed: true,
      options: [
        { optionId: "o1", votes: MIN_RESPONSES_FOR_RESULTS + 2 },
        { optionId: "others", votes: 3 },
      ],
    });
  });

  test("residual below the minimum withholds every count so it cannot be inferred", () => {
    // o1 = 5 and o2 = 1, so o2 is withheld. The residual (1) is under MIN, so o1 must not be shown either.
    const counts = [
      { optionId: "o1", votes: 5 },
      { optionId: "o2", votes: 1 },
    ];
    expect(aggregateResults(closedPoll, counts, 6, after)).toEqual({
      visible: true,
      totalResponses: 6,
      suppressed: true,
      options: [
        { optionId: "o1", votes: null },
        { optionId: "o2", votes: null },
      ],
    });
  });

  test("shows all options when none is below the minimum", () => {
    const counts = [
      { optionId: "o1", votes: 3 },
      { optionId: "o2", votes: 4 },
    ];
    expect(aggregateResults(closedPoll, counts, 7, after)).toEqual({
      visible: true,
      totalResponses: 7,
      suppressed: false,
      options: [
        { optionId: "o1", votes: 3 },
        { optionId: "o2", votes: 4 },
      ],
    });
  });
});

describe("anonymous policy", () => {
  test("anonymous with allowChange or liveResults is refused as anonymousIncompatible", () => {
    expect(validatePollInput(validBody({ anonymous: true, allowChange: true }))).toEqual({
      ok: false,
      error: "anonymous_incompatible",
    });
    expect(validatePollInput(validBody({ anonymous: true, liveResults: true }))).toEqual({
      ok: false,
      error: "anonymous_incompatible",
    });
  });

  test("anonymous alone is accepted and keeps allowChange false", () => {
    const result = validatePollInput(validBody({ anonymous: true }));
    expect(result.ok && result.value.policy.allowChange).toBe(false);
    expect(result.ok && result.value.policy.anonymous).toBe(true);
  });
});

describe("effectiveStatus", () => {
  test("published becomes closed at the deadline; drafts and closed stay as stored", () => {
    expect(effectiveStatus({ status: "published", closesAt }, during)).toBe("published");
    expect(effectiveStatus({ status: "published", closesAt }, closesAt)).toBe("closed");
    const later = new Date("2026-12-13T09:00:00-05:00");
    expect(effectiveStatus({ status: "published", closesAt }, later)).toBe("closed");
    expect(effectiveStatus({ status: "draft", closesAt }, later)).toBe("draft");
    expect(effectiveStatus({ status: "closed", closesAt }, during)).toBe("closed");
  });
});

describe("unitVotable", () => {
  test("copropietario needs a copropietario membership and the copropietario context role", () => {
    expect(unitVotable("copropietario", [Role.COPROPIETARIO], basePolicy)).toBe(true);
    expect(unitVotable("residente", [Role.COPROPIETARIO], basePolicy)).toBe(false);
    expect(unitVotable("copropietario", [Role.RESIDENTE], { allowResidents: true })).toBe(false);
  });

  test("residente needs a residente membership, the residente role and allowResidents", () => {
    expect(unitVotable("residente", [Role.RESIDENTE], { allowResidents: true })).toBe(true);
    expect(unitVotable("residente", [Role.RESIDENTE], { allowResidents: false })).toBe(false);
    expect(unitVotable("residente", [Role.COPROPIETARIO], { allowResidents: true })).toBe(false);
  });
});

describe("role gates", () => {
  test("close and export are admin only; presidente_consejo may only create and publish", () => {
    expect(POLL_CLOSE_ROLES).toEqual([Role.ADMIN_PH]);
    expect(POLL_EXPORT_ROLES).toEqual([Role.ADMIN_PH]);
    expect(POLL_MANAGE_ROLES).toContain(Role.PRESIDENTE_CONSEJO);
    expect(POLL_CLOSE_ROLES).not.toContain(Role.PRESIDENTE_CONSEJO);
  });
});

describe("resultsToCsv", () => {
  test("writes the header and one row per option, blank when suppressed", () => {
    expect(
      resultsToCsv([
        { label: "Sí", votes: 4 },
        { label: "No", votes: null },
      ]),
    ).toBe("Opción,Votos\r\nSí,4\r\nNo,\r\n");
  });

  test("quotes separators and neutralises formula-like labels", () => {
    const csv = resultsToCsv([
      { label: "a, b", votes: 1 },
      { label: '=HYPERLINK("x")', votes: 2 },
    ]);
    expect(csv).toBe("Opción,Votos\r\n\"a, b\",1\r\n\"'=HYPERLINK(\"\"x\"\")\",2\r\n");
  });
});
