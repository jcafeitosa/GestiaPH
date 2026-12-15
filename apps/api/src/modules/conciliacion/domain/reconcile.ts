/**
 * Conciliación bancaria (M35) domain core: pure functions, no I/O, no provider vocabulary.
 *
 * Amounts are integer minor units as bigint and always positive magnitudes; the
 * sign of a statement line is carried by `direction` (M35 RN-7). Dates are
 * calendar dates (YYYY-MM-DD, America/Bogota for CO) and are validated, never
 * rolled over. Matching layers and tolerances are injected inputs (M35 RN-2):
 * no tolerance default lives here because D-1 / Q-1 are pending the CFO.
 * Bank adapters (OFX, CSV, MCP) map their own shapes to these types in ../adapters.
 */

export type Minor = bigint;
export type Direction = "credit" | "debit";

export interface StatementLine {
  id: string;
  /** Posted date, YYYY-MM-DD. */
  date: string;
  /** Magnitude in minor units, > 0. The sign is given by `direction`. */
  amount: Minor;
  reference: string;
  direction: Direction;
  /** ISO 4217 code (M35 §8). All lines and entries in one run must share it. */
  currency: string;
}

export interface LedgerEntry {
  id: string;
  /** Accounting date, YYYY-MM-DD. */
  date: string;
  /** Magnitude in minor units, > 0. */
  amount: Minor;
  reference: string;
  /**
   * Optional sign. When absent, the entry is treated as a credit everywhere: it matches
   * only credit lines, and it counts as positive in the month-close total. When present
   * it must equal the line direction to match.
   * [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] the sign convention of M13 entries
   * is not in the spec; this is the minimal reading needed to compare totals.
   */
  direction?: Direction;
  currency: string;
}

/**
 * One layer of the matching cascade, evaluated in the order given.
 * A layer never sees entries consumed by an earlier layer.
 */
export interface MatchLayer {
  name: string;
  /** When true, normalized references must be equal and non-empty. */
  matchReference: boolean;
  /** Maximum absolute difference in minor units. 0n means exact. */
  amountTolerance: Minor;
  /** Maximum days between the two dates (inclusive). null means dates are not compared. */
  dateToleranceDays: number | null;
}

export interface Match {
  statementLineId: string;
  ledgerEntryId: string;
  layer: string;
}

/**
 * "no_candidate": no unused ledger entry fits in any layer.
 * "ambiguous": candidates tie for the best rank, or several lines claim the same
 * entry in one layer. Such lines are never auto-matched; they stay for manual review.
 */
export type UnmatchedReason = "no_candidate" | "ambiguous";

export interface UnmatchedLine {
  statementLineId: string;
  reason: UnmatchedReason;
}

export interface ReconciliationResult {
  matches: Match[];
  unmatchedLines: UnmatchedLine[];
  unmatchedLedgerEntryIds: string[];
}

export interface ReconcileInput {
  statementLines: readonly StatementLine[];
  ledgerEntries: readonly LedgerEntry[];
  layers: readonly MatchLayer[];
}

export type MonthCloseBlocker =
  | { code: "no_statement_lines" }
  | { code: "unmatched_statement_line"; statementLineId: string; reason: UnmatchedReason }
  | { code: "unmatched_ledger_entry"; ledgerEntryId: string }
  | { code: "total_difference"; difference: Minor };

/**
 * `closed` is returned only when `blockers` is empty. There is no other path to it.
 * [DECIDIDO-CEO 2026-12-10, revogável] a period with no statement lines is blocked
 * (no bank evidence), and unmatched ledger entries block the close as well as
 * unmatched statement lines. The spec says "zero unmatched lines" without naming the side.
 */
export type MonthCloseEvaluation =
  | { status: "closed"; blockers: [] }
  | { status: "open"; blockers: MonthCloseBlocker[] };

export class ConciliacionRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConciliacionRuleError";
  }
}

const DAY_MS = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const CURRENCY_CODE = /^[A-Z]{3}$/;

/** Parses YYYY-MM-DD and rejects calendar-invalid dates such as 2026-02-31. */
function parseIsoDate(value: unknown, label: string): number {
  if (typeof value !== "string") {
    throw new ConciliacionRuleError(`${label} must be a YYYY-MM-DD string`);
  }
  const match = ISO_DATE.exec(value);
  if (!match) throw new ConciliacionRuleError(`invalid ${label}: ${value}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new ConciliacionRuleError(`invalid ${label}: ${value}`);
  }
  return ms;
}

function assertNonEmptyString(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ConciliacionRuleError(`${label} is required`);
  }
}

function assertBigint(value: unknown, label: string): asserts value is bigint {
  if (typeof value !== "bigint") {
    throw new ConciliacionRuleError(`${label} must be a bigint of minor units`);
  }
}

function assertPositiveAmount(value: unknown, label: string): asserts value is bigint {
  assertBigint(value, label);
  if (value <= 0n) throw new ConciliacionRuleError(`${label} must be > 0`);
}

function assertNonNegativeAmount(value: unknown, label: string): asserts value is bigint {
  assertBigint(value, label);
  if (value < 0n) throw new ConciliacionRuleError(`${label} must be >= 0`);
}

function assertDirection(value: unknown, label: string): asserts value is Direction {
  if (value !== "credit" && value !== "debit") {
    throw new ConciliacionRuleError(`${label} must be "credit" or "debit"`);
  }
}

function assertString(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string") throw new ConciliacionRuleError(`${label} must be a string`);
}

function assertBoolean(value: unknown, label: string): asserts value is boolean {
  if (typeof value !== "boolean") throw new ConciliacionRuleError(`${label} must be a boolean`);
}

function assertCurrency(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || !CURRENCY_CODE.test(value)) {
    throw new ConciliacionRuleError(`${label} must be an ISO 4217 code`);
  }
}

function compareStrings(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function compareBigints(a: bigint, b: bigint): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function absBigint(value: bigint): bigint {
  return value < 0n ? -value : value;
}

/** Collapses case, edge and inner whitespace so that bank and ledger references compare equal. */
function normalizeReference(value: string): string {
  return value.trim().replace(/\s+/g, " ").toUpperCase();
}

function dayDistance(a: string, b: string): number {
  return Math.round(
    Math.abs(parseIsoDate(a, "date") - parseIsoDate(b, "date")) / DAY_MS,
  );
}

function assertUniqueIds(ids: readonly string[], label: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new ConciliacionRuleError(`duplicate ${label} id ${id}`);
    seen.add(id);
  }
}

function compareByDateThenId(a: { date: string; id: string }, b: { date: string; id: string }): number {
  return compareStrings(a.date, b.date) || compareStrings(a.id, b.id);
}

function validateStatementLines(lines: readonly StatementLine[]): StatementLine[] {
  for (const line of lines) {
    assertNonEmptyString(line.id, "statement line");
    assertString(line.reference, `reference of statement line ${line.id}`);
    parseIsoDate(line.date, `date of statement line ${line.id}`);
    assertPositiveAmount(line.amount, `amount of statement line ${line.id}`);
    assertDirection(line.direction, `direction of statement line ${line.id}`);
    assertCurrency(line.currency, `currency of statement line ${line.id}`);
  }
  assertUniqueIds(
    lines.map((line) => line.id),
    "statement line",
  );
  return [...lines].sort(compareByDateThenId);
}

function validateLedgerEntries(entries: readonly LedgerEntry[]): LedgerEntry[] {
  for (const entry of entries) {
    assertNonEmptyString(entry.id, "ledger entry");
    assertString(entry.reference, `reference of ledger entry ${entry.id}`);
    parseIsoDate(entry.date, `date of ledger entry ${entry.id}`);
    assertPositiveAmount(entry.amount, `amount of ledger entry ${entry.id}`);
    if (entry.direction !== undefined) {
      assertDirection(entry.direction, `direction of ledger entry ${entry.id}`);
    }
    assertCurrency(entry.currency, `currency of ledger entry ${entry.id}`);
  }
  assertUniqueIds(
    entries.map((entry) => entry.id),
    "ledger entry",
  );
  return [...entries].sort(compareByDateThenId);
}

function assertSingleCurrency(lines: readonly StatementLine[], entries: readonly LedgerEntry[]): void {
  const codes = new Set<string>([
    ...lines.map((line) => line.currency),
    ...entries.map((entry) => entry.currency),
  ]);
  if (codes.size > 1) {
    throw new ConciliacionRuleError("statement lines and ledger entries must share one currency_code");
  }
}

function validateLayers(layers: readonly MatchLayer[]): MatchLayer[] {
  if (layers.length === 0) throw new ConciliacionRuleError("at least one match layer is required");
  for (const layer of layers) {
    assertNonEmptyString(layer.name, "match layer name");
    assertBoolean(layer.matchReference, `matchReference of layer ${layer.name}`);
    assertNonNegativeAmount(layer.amountTolerance, `amountTolerance of layer ${layer.name}`);
    if (layer.dateToleranceDays !== null) {
      if (!Number.isInteger(layer.dateToleranceDays) || layer.dateToleranceDays < 0) {
        throw new ConciliacionRuleError(`dateToleranceDays of layer ${layer.name} must be an integer >= 0`);
      }
    } else if (!layer.matchReference) {
      throw new ConciliacionRuleError(
        `layer ${layer.name} matches on amount only and needs a dateToleranceDays`,
      );
    }
  }
  return [...layers];
}

interface Candidate {
  entry: LedgerEntry;
  amountDiff: bigint;
  dateDistance: number;
}

/** Returns the candidate for a line in a layer, or null when the entry does not fit. */
function candidateFor(line: StatementLine, entry: LedgerEntry, layer: MatchLayer): Candidate | null {
  // An entry without direction is a credit (see LedgerEntry.direction).
  const entryDirection = entry.direction ?? "credit";
  if (entryDirection !== line.direction) return null;

  const amountDiff = absBigint(line.amount - entry.amount);
  if (amountDiff > layer.amountTolerance) return null;

  if (layer.matchReference) {
    const reference = normalizeReference(line.reference);
    if (reference.length === 0 || reference !== normalizeReference(entry.reference)) return null;
  }

  let dateDistance = 0;
  if (layer.dateToleranceDays !== null) {
    dateDistance = dayDistance(line.date, entry.date);
    if (dateDistance > layer.dateToleranceDays) return null;
  }
  return { entry, amountDiff, dateDistance };
}

/** Lower is better: smallest amount difference, then smallest date distance. */
function compareRank(a: Candidate, b: Candidate): number {
  const byAmount = compareBigints(a.amountDiff, b.amountDiff);
  if (byAmount !== 0) return byAmount;
  return a.dateDistance - b.dateDistance;
}

function compareCandidates(a: Candidate, b: Candidate): number {
  return compareRank(a, b) || compareStrings(a.entry.id, b.entry.id);
}

/**
 * Runs the layers in order and returns deterministic matches. Each line and each
 * ledger entry is used at most once, and an entry consumed by an earlier layer is
 * never offered again. A tie for the best candidate produces no match. So does a
 * contested best entry: if line A's unique best entry X is also among the best
 * candidates of another line B, A is not auto-matched to X and is marked "ambiguous"
 * too. [DECIDIDO-CEO 2026-12-10, revogável] conservative tie rule: a contested entry
 * is never auto-matched in the layer where it is contested.
 * The reason of an unmatched line reflects its last evaluation: "ambiguous" only if
 * it was still ambiguous in the last layer where it was evaluated.
 * Output does not depend on the input order.
 */
export function reconcile(input: ReconcileInput): ReconciliationResult {
  const lines = validateStatementLines(input.statementLines);
  const entries = validateLedgerEntries(input.ledgerEntries);
  assertSingleCurrency(lines, entries);
  const layers = validateLayers(input.layers);

  const matchByLine = new Map<string, Match>();
  const usedEntries = new Set<string>();
  const reasonByLine = new Map<string, UnmatchedReason>();

  for (const layer of layers) {
    /** Entry id -> ids of every line that has the entry among its best candidates. */
    const contenders = new Map<string, Set<string>>();
    const ranked: { lineId: string; best: Candidate; tiedEntryIds: string[] }[] = [];

    for (const line of lines) {
      if (matchByLine.has(line.id)) continue;
      reasonByLine.set(line.id, "no_candidate");

      const candidates: Candidate[] = [];
      for (const entry of entries) {
        if (usedEntries.has(entry.id)) continue;
        const candidate = candidateFor(line, entry, layer);
        if (candidate !== null) candidates.push(candidate);
      }
      candidates.sort(compareCandidates);

      const [best] = candidates;
      if (best === undefined) continue;
      const tiedEntryIds = candidates
        .filter((candidate) => compareRank(best, candidate) === 0)
        .map((candidate) => candidate.entry.id);
      ranked.push({ lineId: line.id, best, tiedEntryIds });
      for (const entryId of tiedEntryIds) {
        const lineIds = contenders.get(entryId) ?? new Set<string>();
        lineIds.add(line.id);
        contenders.set(entryId, lineIds);
      }
    }

    for (const { lineId, best, tiedEntryIds } of ranked) {
      const entryId = best.entry.id;
      const uncontested = tiedEntryIds.length === 1 && contenders.get(entryId)?.size === 1;
      if (!uncontested) {
        reasonByLine.set(lineId, "ambiguous");
        continue;
      }
      matchByLine.set(lineId, { statementLineId: lineId, ledgerEntryId: entryId, layer: layer.name });
      usedEntries.add(entryId);
    }
  }

  const matches: Match[] = [];
  const unmatchedLines: UnmatchedLine[] = [];
  for (const line of lines) {
    const match = matchByLine.get(line.id);
    if (match !== undefined) {
      matches.push(match);
    } else {
      unmatchedLines.push({
        statementLineId: line.id,
        reason: reasonByLine.get(line.id) ?? "no_candidate",
      });
    }
  }

  const unmatchedLedgerEntryIds = entries
    .filter((entry) => !usedEntries.has(entry.id))
    .map((entry) => entry.id);

  return { matches, unmatchedLines, unmatchedLedgerEntryIds };
}

function signedStatementTotal(lines: readonly StatementLine[]): Minor {
  let total = 0n;
  for (const line of lines) {
    total += line.direction === "credit" ? line.amount : -line.amount;
  }
  return total;
}

function signedLedgerTotal(entries: readonly LedgerEntry[]): Minor {
  let total = 0n;
  for (const entry of entries) {
    total += entry.direction === "debit" ? -entry.amount : entry.amount;
  }
  return total;
}

/**
 * Month-close guard (RN-5). Reports `closed` only when reconciliation leaves no
 * unmatched line on either side and the signed statement total equals the signed
 * ledger total. Otherwise it returns every blocker found and never a fabricated status.
 * Invalid input throws; it does not produce a status.
 */
export function evaluateMonthClose(input: ReconcileInput): MonthCloseEvaluation {
  const lines = validateStatementLines(input.statementLines);
  const entries = validateLedgerEntries(input.ledgerEntries);
  const result = reconcile(input);

  const blockers: MonthCloseBlocker[] = [];
  if (lines.length === 0) blockers.push({ code: "no_statement_lines" });
  for (const unmatched of result.unmatchedLines) {
    blockers.push({
      code: "unmatched_statement_line",
      statementLineId: unmatched.statementLineId,
      reason: unmatched.reason,
    });
  }
  for (const ledgerEntryId of result.unmatchedLedgerEntryIds) {
    blockers.push({ code: "unmatched_ledger_entry", ledgerEntryId });
  }

  const difference = signedStatementTotal(lines) - signedLedgerTotal(entries);
  if (difference !== 0n) blockers.push({ code: "total_difference", difference });

  if (blockers.length > 0) return { status: "open", blockers };
  return { status: "closed", blockers: [] };
}

export interface StatementLineIdentity {
  bankConnectionId: string;
  /** Bank transaction id (OFX FITID). Null or blank when the format has none (CSV). */
  fitid: string | null;
  date: string;
  amount: Minor;
  direction: Direction;
  reference: string;
}

/**
 * Import dedupe key (RN-1, M35 §5). With a FITID the key is per connection and FITID,
 * as the spec requires. Without one (CSV) the key is the composite of connection,
 * date, amount, direction and normalized reference. Keys are JSON arrays, so no
 * field value can collide with a delimiter.
 */
export function statementLineDedupeKey(input: StatementLineIdentity): string {
  assertNonEmptyString(input.bankConnectionId, "bank connection id");
  parseIsoDate(input.date, "statement line date");
  assertPositiveAmount(input.amount, "statement line amount");
  assertDirection(input.direction, "statement line direction");
  assertString(input.reference, "statement line reference");

  const fitid = typeof input.fitid === "string" ? input.fitid.trim() : "";
  if (fitid.length > 0) {
    return JSON.stringify(["fitid", input.bankConnectionId, fitid]);
  }
  return JSON.stringify([
    "composite",
    input.bankConnectionId,
    input.date,
    input.amount.toString(),
    input.direction,
    normalizeReference(input.reference),
  ]);
}

/**
 * T-8: a batch that repeats a dedupe key is refused as a whole, so nothing is imported.
 * The error names the index of the repeated line and never the key, which may carry PII.
 */
export function assertUniqueImportBatch(keys: readonly string[]): void {
  const seen = new Set<string>();
  keys.forEach((key, index) => {
    if (seen.has(key)) {
      throw new ConciliacionRuleError(`duplicate statement line in import batch at index ${index}`);
    }
    seen.add(key);
  });
}
