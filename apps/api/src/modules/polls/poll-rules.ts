// M17 Encuestas y votación ligera: pure rules. No I/O, no database, no clock except the `now` argument.
// Legal effect is out of scope: a poll is never an assembly vote (M10). Every poll carries the non-binding disclaimer.
import { Role, type RoleId } from "../../auth/roles.ts";

export const POLL_KINDS = ["sondeo", "votacion_simple", "votacion_multiple", "likert"] as const;
export type PollKind = (typeof POLL_KINDS)[number];

export const POLL_STATUSES = ["draft", "published", "closed"] as const;
export type PollStatus = (typeof POLL_STATUSES)[number];

export const MAX_TITLE_LENGTH = 160;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 12;
export const LIKERT_OPTIONS = ["1", "2", "3", "4", "5"] as const;

/**
 * Minimum number of responses before any aggregate is shown, and minimum count per option.
 * PROVISIONAL: [DECIDIDO-CEO 2026-12-10, revogável] value 3. Legal review pending
 * ([RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]), spec M17 §8.3.
 */
export const MIN_RESPONSES_FOR_RESULTS = 3;

/**
 * Non-binding disclaimer key and text, shown on every poll.
 * PROVISIONAL: [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]. Spec M17 RN-8 requires the exact text
 * from legal (G-LEGAL-ASM); this wording is the placeholder until that review lands.
 */
export const POLL_DISCLAIMER_KEY = "poll.disclaimer.non_binding.v1";
export const POLL_DISCLAIMER_ES_CO =
  "Esta encuesta es no vinculante. No es una votación de asamblea ni produce decisiones de la copropiedad.";

// Roles that may create and publish polls (spec M17 §3). Read by admin, council and voters is per action below.
export const POLL_MANAGE_ROLES: readonly RoleId[] = [Role.ADMIN_PH, Role.PRESIDENTE_CONSEJO];
export const POLL_RESULTS_ROLES: readonly RoleId[] = [
  Role.ADMIN_PH,
  Role.PRESIDENTE_CONSEJO,
  Role.CONSEJERO,
  Role.SECRETARIO_CONSEJO,
  Role.TESORERO_CONSEJO,
];
export const POLL_VOTE_ROLES: readonly RoleId[] = [Role.COPROPIETARIO, Role.RESIDENTE];
// Closing a poll is an admin decision (spec M17 §6). Publish and create stay with POLL_MANAGE_ROLES.
export const POLL_CLOSE_ROLES: readonly RoleId[] = [Role.ADMIN_PH];
// Exporting aggregates to CSV is admin only (spec M17 §6), and only after close.
export const POLL_EXPORT_ROLES: readonly RoleId[] = [Role.ADMIN_PH];

export type PollPolicy = {
  kind: PollKind;
  oneVotePerUnit: boolean;
  allowChange: boolean;
  anonymous: boolean;
  /** Only meaningful for votacion_multiple: maximum options per vote. */
  maxChoices: number;
  /** Residents may vote only when the poll allows it (spec M17 Q-2, default off). */
  allowResidents: boolean;
  /** Live results before close. Default off (RN-5). */
  liveResults: boolean;
};

export type PollInput = {
  title: string;
  kind: PollKind;
  options: string[];
  opensAt: Date;
  closesAt: Date;
  policy: PollPolicy;
};

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function canVoteWithRoles(roles: readonly RoleId[], policy: Pick<PollPolicy, "allowResidents">): boolean {
  if (roles.includes(Role.COPROPIETARIO)) return true;
  return policy.allowResidents && roles.includes(Role.RESIDENTE);
}

/** Validates the body of POST /v1/polls. Returns a normalized value or a stable error code. */
export function validatePollInput(body: unknown): ValidationResult<PollInput> {
  if (typeof body !== "object" || body === null) return { ok: false, error: "invalid_body" };
  const raw = body as Record<string, unknown>;

  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (title.length === 0 || title.length > MAX_TITLE_LENGTH) return { ok: false, error: "invalid_title" };

  const kind = raw.kind;
  if (!isPollKind(kind)) return { ok: false, error: "invalid_kind" };

  const opensAt = parseInstant(raw.opensAt);
  const closesAt = parseInstant(raw.closesAt);
  if (!opensAt || !closesAt) return { ok: false, error: "invalid_dates" };
  if (closesAt.getTime() <= opensAt.getTime()) return { ok: false, error: "closes_before_opens" };

  const options = kind === "likert" ? [...LIKERT_OPTIONS] : normalizeOptions(raw.options);
  if (!options) return { ok: false, error: "invalid_options" };

  const anonymous = raw.anonymous === true;
  const liveResults = raw.liveResults === true;
  // Anonymous ballots are never linked to their receipt, so a change would be unverifiable: refused outright.
  const allowChange = anonymous ? false : raw.allowChange === true;
  if (anonymous && (raw.allowChange === true || liveResults)) return { ok: false, error: "anonymous_incompatible" };
  const allowResidents = raw.allowResidents === true;
  const oneVotePerUnit = raw.oneVotePerUnit !== false; // default true (RN-3)

  let maxChoices = 1;
  if (kind === "votacion_multiple") {
    const requested = raw.maxChoices;
    if (typeof requested !== "number" || !Number.isInteger(requested)) return { ok: false, error: "invalid_max_choices" };
    if (requested < 1 || requested > options.length) return { ok: false, error: "invalid_max_choices" };
    maxChoices = requested;
  }

  return {
    ok: true,
    value: {
      title,
      kind,
      options,
      opensAt,
      closesAt,
      policy: { kind, oneVotePerUnit, allowChange, anonymous, maxChoices, allowResidents, liveResults },
    },
  };
}

function isPollKind(value: unknown): value is PollKind {
  return typeof value === "string" && (POLL_KINDS as readonly string[]).includes(value);
}

function parseInstant(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  // Only ISO-8601 with an explicit offset or Z. Local times are ambiguous across zones and are refused.
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeOptions(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const cleaned = value.map((v) => (typeof v === "string" ? v.trim() : ""));
  if (cleaned.some((v) => v.length === 0 || v.length > MAX_TITLE_LENGTH)) return null;
  if (new Set(cleaned).size !== cleaned.length) return null;
  if (cleaned.length < MIN_OPTIONS || cleaned.length > MAX_OPTIONS) return null;
  return cleaned;
}

/** Status machine: draft → published → closed. Closed is final. */
export function canTransitionPoll(from: PollStatus, to: PollStatus): boolean {
  return (from === "draft" && to === "published") || (from === "published" && to === "closed");
}

export type PollWindow = { status: PollStatus; opensAt: Date; closesAt: Date };

export function isOpenForVotes(poll: PollWindow, now: Date): boolean {
  return poll.status === "published" && now.getTime() >= poll.opensAt.getTime() && now.getTime() < poll.closesAt.getTime();
}

export type VoteDecision = { ok: true } | { ok: false; error: string };

export type VoteAttempt = {
  poll: PollWindow & { policy: PollPolicy; optionIds: readonly string[] };
  now: Date;
  roles: readonly RoleId[];
  selectedOptionIds: readonly string[];
  hasExistingVote: boolean;
};

/** Decides whether a vote is accepted. Pure: the store applies the unique (poll, unit) constraint as the final guard. */
export function decideVote(attempt: VoteAttempt): VoteDecision {
  const { poll, now, roles, selectedOptionIds, hasExistingVote } = attempt;
  if (!isOpenForVotes(poll, now)) return { ok: false, error: "poll_not_open" };
  if (!canVoteWithRoles(roles, poll.policy)) return { ok: false, error: "forbidden_role" };
  if (hasExistingVote && !poll.policy.allowChange) return { ok: false, error: "already_voted" };
  if (selectedOptionIds.length === 0) return { ok: false, error: "no_option_selected" };
  if (new Set(selectedOptionIds).size !== selectedOptionIds.length) return { ok: false, error: "duplicate_option" };
  const known = new Set(poll.optionIds);
  if (selectedOptionIds.some((id) => !known.has(id))) return { ok: false, error: "unknown_option" };

  const limit = poll.policy.kind === "votacion_multiple" ? poll.policy.maxChoices : 1;
  if (selectedOptionIds.length > limit) return { ok: false, error: "too_many_choices" };
  return { ok: true };
}

/**
 * Status as seen at `now`. A published poll whose deadline has passed reads as closed; the stored status is
 * only changed by an explicit close, so no background job is needed.
 */
export function effectiveStatus(poll: { status: PollStatus; closesAt: Date }, now: Date): PollStatus {
  if (poll.status === "published" && now.getTime() >= poll.closesAt.getTime()) return "closed";
  return poll.status;
}

/**
 * Whether a unit may be voted by the caller, from the membership role on that unit AND the context role.
 * copropietario votes only units where the caller holds an active copropietario membership; residente votes
 * only units with an active residente membership, and only when the poll allows residents.
 */
export function unitVotable(
  membershipRole: string,
  roles: readonly RoleId[],
  policy: Pick<PollPolicy, "allowResidents">,
): boolean {
  if (membershipRole === Role.COPROPIETARIO) return roles.includes(Role.COPROPIETARIO);
  if (membershipRole === Role.RESIDENTE) return policy.allowResidents && roles.includes(Role.RESIDENTE);
  return false;
}

export type OptionCount = { optionId: string; votes: number };
export const OTHERS_OPTION_ID = "others";
export type PollResultsView =
  | { visible: false; reason: "not_closed" | "not_public" }
  | {
      visible: true;
      /** Number of ballots (respondents), never the number of selections. */
      totalResponses: number;
      /** True when at least one individual count is withheld or merged. */
      suppressed: boolean;
      options: Array<{ optionId: string; votes: number | null }>;
    };

/**
 * Aggregated results only (RN-5, RN-6). Never returns individual choices.
 * - Fewer than MIN_RESPONSES_FOR_RESULTS respondents: everything is withheld.
 * - Options with fewer than MIN votes are merged into one "others" entry, but only when that merged sum
 *   is itself at least MIN. Otherwise the residual could be inferred, so every count is withheld.
 */
export function aggregateResults(
  poll: PollWindow & { policy: PollPolicy },
  counts: OptionCount[],
  respondents: number,
  now: Date,
): PollResultsView {
  const closed = effectiveStatus(poll, now) === "closed";
  if (!closed && !poll.policy.liveResults) return { visible: false, reason: "not_closed" };

  const withheldAll: PollResultsView = {
    visible: true,
    totalResponses: respondents,
    suppressed: true,
    options: counts.map((c) => ({ optionId: c.optionId, votes: null })),
  };
  if (respondents < MIN_RESPONSES_FOR_RESULTS) return withheldAll;

  const shown = counts.filter((c) => c.votes >= MIN_RESPONSES_FOR_RESULTS);
  const hidden = counts.filter((c) => c.votes < MIN_RESPONSES_FOR_RESULTS);
  const shownOptions = shown.map((c) => ({ optionId: c.optionId, votes: c.votes }));
  if (hidden.length === 0) {
    return { visible: true, totalResponses: respondents, suppressed: false, options: shownOptions };
  }

  const residual = hidden.reduce((sum, c) => sum + c.votes, 0);
  if (residual < MIN_RESPONSES_FOR_RESULTS) return withheldAll;
  return {
    visible: true,
    totalResponses: respondents,
    suppressed: true,
    options: [...shownOptions, { optionId: OTHERS_OPTION_ID, votes: residual }],
  };
}

/** CSV of aggregate rows only. Labels are admin-written, so cells are escaped and formula-like values neutralised. */
export function resultsToCsv(rows: ReadonlyArray<{ label: string; votes: number | null }>): string {
  const lines = ["Opción,Votos", ...rows.map((r) => `${csvCell(r.label)},${r.votes === null ? "" : String(r.votes)}`)];
  return `${lines.join("\r\n")}\r\n`;
}

function csvCell(value: string): string {
  const neutral = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(neutral) || neutral !== value ? `"${neutral.replace(/"/g, '""')}"` : neutral;
}
