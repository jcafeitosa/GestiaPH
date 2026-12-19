import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { coefficientValues, coefficientVersions, coproperties, persons, unitMemberships, units } from "../../db/schema.ts";
import { withTenantContext, type DbTx, type TenantScope } from "../../tenant/rls.ts";
import { appendAuditEntry, loadAuditChainKey } from "../compliance/audit-log.ts";
import { MAX_AREA_M2 } from "./onboarding.ts";

export type UnitRow = typeof units.$inferSelect;

/** M1-RN007: every unit or coefficient write leaves one hash-chained audit row in the same transaction. */
async function auditDirectorio(tx: DbTx, scope: TenantScope, action: string, entityRef: string): Promise<void> {
  await appendAuditEntry(
    tx,
    scope.copropertyId,
    { actorType: "user", actorId: scope.userId, action, entityRef },
    loadAuditChainKey(),
  );
}
export type PersonRow = typeof persons.$inferSelect;

export type Page = { limit: number; offset: number };

export type CreateUnitInput = {
  unitCode: string;
  unitType: string;
  floor: number | null;
  areaM2: string | null;
};

export type CreatePersonInput = {
  documentType: string;
  documentNumber: string;
  fullName: string;
  email: string | null;
  phone: string | null;
};

export type UpdateUnitInput = Partial<CreateUnitInput>;

export class CopropertyNotFoundError extends Error {}

/** Unique constraint violated; `constraint` is the Postgres constraint name. */
export class DuplicateRecordError extends Error {
  constructor(readonly constraint: string) {
    super(`duplicate record: ${constraint}`);
  }
}

/**
 * Walks the cause chain (drizzle wraps driver errors). The `postgres` driver reports the
 * SQLSTATE in `errno` and the constraint in `constraint`; other drivers use `code` and `constraint_name`.
 */
function uniqueViolationConstraint(err: unknown): string | null {
  let cur: unknown = err;
  for (let depth = 0; cur && depth < 5; depth++) {
    const e = cur as {
      code?: unknown;
      errno?: unknown;
      constraint?: unknown;
      constraint_name?: unknown;
      cause?: unknown;
    };
    const sqlstate = e.errno ?? e.code;
    const name = e.constraint ?? e.constraint_name;
    if (sqlstate === "23505" && typeof name === "string") return name;
    cur = e.cause;
  }
  return null;
}

export async function writeOrDuplicate<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const constraint = uniqueViolationConstraint(err);
    if (constraint) throw new DuplicateRecordError(constraint);
    throw err;
  }
}

export class AreaOutOfRangeError extends Error {}

/** area_m2 at or above the column range. Handlers answer 400; the import parser reports the row instead. */
function assertAreaM2(areaM2: string | null | undefined): void {
  if (areaM2 && Number(areaM2) >= MAX_AREA_M2) throw new AreaOutOfRangeError();
}

export function listUnits(scope: TenantScope, page: Page): Promise<UnitRow[]> {
  return withTenantContext(scope, (tx) =>
    tx
      .select()
      .from(units)
      .where(eq(units.copropertyId, scope.copropertyId))
      .orderBy(asc(units.unitCode))
      .limit(page.limit)
      .offset(page.offset),
  );
}

/** country_code comes from the coproperty row, never from the request body. */
export async function createUnit(scope: TenantScope, input: CreateUnitInput): Promise<UnitRow> {
  assertAreaM2(input.areaM2);
  return withTenantContext(scope, async (tx) => {
    const [co] = await tx
      .select({ countryCode: coproperties.countryCode })
      .from(coproperties)
      .where(eq(coproperties.id, scope.copropertyId));
    if (!co) throw new CopropertyNotFoundError();

    const row = await writeOrDuplicate(async () => {
      const [inserted] = await tx
        .insert(units)
        .values({
          copropertyId: scope.copropertyId,
          countryCode: co.countryCode,
          unitCode: input.unitCode,
          unitType: input.unitType,
          kindCode: input.unitType,
          floor: input.floor,
          areaM2: input.areaM2,
        })
        .returning();
      if (!inserted) throw new Error("insert returned no row");
      return inserted;
    });
    await auditDirectorio(tx, scope, "unit.create", `unit:${row.id}`);
    return row;
  });
}

export function listPersons(scope: TenantScope, page: Page): Promise<PersonRow[]> {
  return withTenantContext(scope, (tx) =>
    tx
      .select()
      .from(persons)
      .where(eq(persons.copropertyId, scope.copropertyId))
      .orderBy(asc(persons.fullName))
      .limit(page.limit)
      .offset(page.offset),
  );
}

export function createPerson(scope: TenantScope, input: CreatePersonInput): Promise<PersonRow> {
  return withTenantContext(scope, async (tx) => {
    const [co] = await tx
      .select({ countryCode: coproperties.countryCode })
      .from(coproperties)
      .where(eq(coproperties.id, scope.copropertyId));
    if (!co) throw new CopropertyNotFoundError();

    return writeOrDuplicate(async () => {
      const [row] = await tx
        .insert(persons)
        .values({
          copropertyId: scope.copropertyId,
          countryCode: co.countryCode,
          documentType: input.documentType,
          documentNumber: input.documentNumber,
          fullName: input.fullName,
          email: input.email,
          phone: input.phone,
        })
        .returning();
      if (!row) throw new Error("insert returned no row");
      return row;
    });
  });
}

/**
 * Partial update. Returns null when the unit does not exist in the active coproperty
 * (RLS plus the explicit filter); the caller answers 404 without revealing other tenants.
 */
export async function updateUnit(
  scope: TenantScope,
  unitId: string,
  input: UpdateUnitInput,
): Promise<UnitRow | null> {
  assertAreaM2(input.areaM2);
  const set: Partial<typeof units.$inferInsert> = { updatedAt: new Date() };
  if (input.unitCode !== undefined) set.unitCode = input.unitCode;
  if (input.unitType !== undefined) {
    set.unitType = input.unitType;
    set.kindCode = input.unitType;
  }
  if (input.floor !== undefined) set.floor = input.floor;
  if (input.areaM2 !== undefined) set.areaM2 = input.areaM2;

  return withTenantContext(scope, async (tx) => {
    const [row] = await writeOrDuplicate(() =>
      tx
        .update(units)
        .set(set)
        .where(and(eq(units.id, unitId), eq(units.copropertyId, scope.copropertyId)))
        .returning(),
    );
    if (!row) return null;
    await auditDirectorio(tx, scope, "unit.update", `unit:${row.id}`);
    return row;
  });
}

export type ImportPersonInput = {
  documentType: string;
  documentNumber: string;
  fullName: string;
  email: string | null;
  phone: string | null;
};

export type ImportUnitRow = CreateUnitInput & {
  row: number;
  owner?: ImportPersonInput | null;
  resident?: ImportPersonInput | null;
  coefficient?: string | null;
};

/** One line that was not imported, with why. `line` is the CSV record number (header is 1). */
export type ImportFailedRow = { line: number; reason: string };

export type ImportUnitsOptions = {
  /** Validates and plans without writing (the dry-run of #302). */
  dryRun?: boolean;
  /** Effective date of the draft coefficient version (defaults to today). */
  validFrom?: string;
  /** Lines already rejected by the CSV parser; carried into the summary, never written. */
  failed?: ImportFailedRow[];
};

/** Rows per import transaction (#355): each batch commits on its own, so a large file is never one long tx. */
export const IMPORT_BATCH_SIZE = 200;

/** What an import would write (dry run) or wrote (real run). */
export type ImportUnitsPlan = {
  units: number;
  persons: number;
  memberships: number;
  coefficientSum: string | null;
  coefficientVersion: number | null;
  inserted: number;
  updated: number;
  failed: ImportFailedRow[];
};

export type ImportUnitsResult =
  | {
      ok: true;
      dryRun: boolean;
      plan: ImportUnitsPlan;
      coefficientVersionId: string | null;
      inserted: number;
      updated: number;
      failed: ImportFailedRow[];
    }
  | { ok: false; code: "coefficient_sum"; sum: string };

/**
 * Batched, idempotent import (#355, RF-073): rows are written in batches of IMPORT_BATCH_SIZE,
 * each batch in its own transaction committing partial progress. Units upsert on their natural key
 * (coproperty_id, unit_code), so re-importing the same file updates in place instead of duplicating
 * or rejecting. An invalid line is reported in `failed` and never aborts its batch.
 * #302: owners and residents become person rows plus unit_membership rows, and a complete
 * coefficient column becomes one draft coefficient version (publishing stays a separate act),
 * created only when the whole file imported cleanly.
 * A dry run performs the same reads and validations and returns the plan without writing.
 */
type ImportBatchCounts = { inserted: number; updated: number; persons: number; memberships: number };

/** Deepest message in a driver error chain: drizzle wraps the Postgres refusal. */
function importFailureReason(err: unknown): string {
  let msg = err instanceof Error ? err.message : String(err);
  for (let e: unknown = err instanceof Error ? err.cause : undefined; e instanceof Error; e = e.cause) {
    msg = e.message;
  }
  return msg;
}

/**
 * One import batch in its own transaction: upsert units on (coproperty_id, unit_code),
 * find-or-create the batch persons, and link memberships without duplicating on re-import.
 */
async function importBatch(
  scope: TenantScope,
  countryCode: string,
  batch: ImportUnitRow[],
  validFrom: string,
): Promise<ImportBatchCounts> {
  return withTenantContext(scope, async (tx) => {
    const existing = await tx
      .select({ unitCode: units.unitCode })
      .from(units)
      .where(
        and(
          eq(units.copropertyId, scope.copropertyId),
          inArray(units.unitCode, batch.map((r) => r.unitCode)),
        ),
      );
    const existingCodes = new Set(existing.map((e) => e.unitCode));

    const upserted = await tx
      .insert(units)
      .values(
        batch.map((r) => ({
          copropertyId: scope.copropertyId,
          countryCode,
          unitCode: r.unitCode,
          unitType: r.unitType,
          kindCode: r.unitType,
          floor: r.floor,
          areaM2: r.areaM2,
        })),
      )
      .onConflictDoUpdate({
        target: [units.copropertyId, units.unitCode],
        set: {
          unitType: sql`excluded.unit_type`,
          kindCode: sql`excluded.kind_code`,
          floor: sql`excluded.floor`,
          areaM2: sql`excluded.area_m2`,
          updatedAt: sql`now()`,
        },
      })
      .returning({ id: units.id, unitCode: units.unitCode });
    const unitIdByCode = new Map(upserted.map((u) => [u.unitCode, u.id] as const));
    for (const u of upserted) {
      await auditDirectorio(tx, scope, existingCodes.has(u.unitCode) ? "unit.update" : "unit.create", `unit:${u.id}`);
    }

    // One person per (document type, document) in the batch; the first occurrence wins.
    const personsByKey = new Map<string, ImportPersonInput>();
    for (const r of batch) {
      for (const person of [r.owner, r.resident]) {
        if (!person) continue;
        const key = `${person.documentType}:${person.documentNumber}`;
        if (!personsByKey.has(key)) personsByKey.set(key, person);
      }
    }
    const personIdByKey = new Map<string, string>();
    let newPersons = 0;
    for (const [key, person] of personsByKey) {
      const [found] = await tx
        .select({ id: persons.id })
        .from(persons)
        .where(
          and(
            eq(persons.copropertyId, scope.copropertyId),
            eq(persons.documentType, person.documentType),
            eq(persons.documentNumber, person.documentNumber),
          ),
        )
        .limit(1);
      if (found) {
        personIdByKey.set(key, found.id);
        continue;
      }
      newPersons++;
      const [created] = await tx
        .insert(persons)
        .values({
          copropertyId: scope.copropertyId,
          countryCode,
          documentType: person.documentType,
          documentNumber: person.documentNumber,
          fullName: person.fullName,
          email: person.email,
          phone: person.phone,
        })
        .returning({ id: persons.id });
      if (!created) throw new Error("insert returned no row");
      personIdByKey.set(key, created.id);
    }

    const membershipValues = batch.flatMap((r) => {
      const unitId = unitIdByCode.get(r.unitCode);
      if (!unitId) throw new Error("unit id missing after insert");
      return (["copropietario", "residente"] as const)
        .filter((role) => (role === "copropietario" ? r.owner : r.resident))
        .map((role) => {
          const person = role === "copropietario" ? r.owner : r.resident;
          return {
            unitId,
            personId: personIdByKey.get(`${person?.documentType}:${person?.documentNumber}`) ?? "",
            copropertyId: scope.copropertyId,
            role,
            validFrom,
          };
        });
    });
    let membershipsInserted = 0;
    if (membershipValues.length > 0) {
      // Re-imports must not duplicate links: residents have no unique constraint, so skip links already active.
      const unitIds = [...new Set(membershipValues.map((m) => m.unitId))];
      const existingLinks = await tx
        .select({
          unitId: unitMemberships.unitId,
          personId: unitMemberships.personId,
          role: unitMemberships.role,
        })
        .from(unitMemberships)
        .where(
          and(
            eq(unitMemberships.copropertyId, scope.copropertyId),
            inArray(unitMemberships.unitId, unitIds),
            isNull(unitMemberships.validTo),
          ),
        );
      const existingKeys = new Set(
        existingLinks.map((l) => `${l.unitId}:${l.personId}:${l.role}`),
      );
      const missing = membershipValues.filter(
        (m) => !existingKeys.has(`${m.unitId}:${m.personId}:${m.role}`),
      );
      if (missing.length > 0) {
        await tx.insert(unitMemberships).values(missing).onConflictDoNothing();
        membershipsInserted = missing.length;
      }
    }

    return {
      inserted: batch.filter((r) => !existingCodes.has(r.unitCode)).length,
      updated: batch.filter((r) => existingCodes.has(r.unitCode)).length,
      persons: newPersons,
      memberships: membershipsInserted,
    };
  });
}

export async function importUnits(
  scope: TenantScope,
  rows: ImportUnitRow[],
  options: ImportUnitsOptions = {},
): Promise<ImportUnitsResult> {
  const dryRun = options.dryRun === true;
  const validFrom = options.validFrom ?? new Date().toISOString().slice(0, 10);
  const failed: ImportFailedRow[] = [...(options.failed ?? [])];

  // Per-line validation: a bad line is reported and skipped, never aborts the file.
  const candidates: ImportUnitRow[] = [];
  const seenCodes = new Set<string>();
  for (const r of rows) {
    if (r.areaM2 && Number(r.areaM2) >= MAX_AREA_M2) {
      failed.push({ line: r.row, reason: "area_m2 out of range" });
      continue;
    }
    if (seenCodes.has(r.unitCode)) {
      failed.push({ line: r.row, reason: `duplicate unit_code in file: ${r.unitCode}` });
      continue;
    }
    seenCodes.add(r.unitCode);
    candidates.push(r);
  }

  // Coefficients are validated as a whole candidate set before any write: a partial or non-100 % set is refused.
  // But only on a clean file (#355): with rejected lines the set is incomplete by construction, so the
  // units import in batches without a draft version instead of aborting the whole file.
  const anyCoefficient = candidates.some((r) => r.coefficient != null);
  let coefficientSum: string | null = null;
  if (anyCoefficient) {
    const sum = candidates.reduce((acc, r) => acc + Number(r.coefficient), 0);
    coefficientSum = sum.toFixed(6);
    const allHaveCoefficient = candidates.every((r) => r.coefficient != null);
    if (failed.length === 0 && (!allHaveCoefficient || Math.abs(sum - 100) > 1e-9)) {
      return { ok: false as const, code: "coefficient_sum" as const, sum: coefficientSum };
    }
  }

  const [co] = await withTenantContext(scope, (tx) =>
    tx
      .select({ countryCode: coproperties.countryCode })
      .from(coproperties)
      .where(eq(coproperties.id, scope.copropertyId)),
  );
  if (!co) throw new CopropertyNotFoundError();
  const countryCode = co.countryCode;

  if (dryRun) {
    return withTenantContext(scope, async (tx): Promise<ImportUnitsResult> => {
      const existing =
        candidates.length === 0
          ? []
          : await tx
              .select({ unitCode: units.unitCode })
              .from(units)
              .where(
                and(
                  eq(units.copropertyId, scope.copropertyId),
                  inArray(units.unitCode, candidates.map((r) => r.unitCode)),
                ),
              );
      const existingCodes = new Set(existing.map((e) => e.unitCode));
      const inserted = candidates.filter((r) => !existingCodes.has(r.unitCode)).length;
      const updated = candidates.length - inserted;

      const personsByKey = new Map<string, ImportPersonInput>();
      for (const r of candidates) {
        for (const person of [r.owner, r.resident]) {
          if (!person) continue;
          const key = `${person.documentType}:${person.documentNumber}`;
          if (!personsByKey.has(key)) personsByKey.set(key, person);
        }
      }
      let newPersons = 0;
      for (const person of personsByKey.values()) {
        const [found] = await tx
          .select({ id: persons.id })
          .from(persons)
          .where(
            and(
              eq(persons.copropertyId, scope.copropertyId),
              eq(persons.documentType, person.documentType),
              eq(persons.documentNumber, person.documentNumber),
            ),
          )
          .limit(1);
        if (!found) newPersons++;
      }
      const memberships = candidates.reduce(
        (acc, r) => acc + (r.owner ? 1 : 0) + (r.resident ? 1 : 0),
        0,
      );
      let coefficientVersion: number | null = null;
      if (anyCoefficient) {
        const [max] = await tx
          .select({ v: sql<number>`coalesce(max(${coefficientVersions.version}), 0)` })
          .from(coefficientVersions)
          .where(eq(coefficientVersions.copropertyId, scope.copropertyId));
        coefficientVersion = Number(max?.v ?? 0) + 1;
      }
      return {
        ok: true as const,
        dryRun,
        coefficientVersionId: null,
        inserted,
        updated,
        failed,
        plan: {
          units: candidates.length,
          persons: newPersons,
          memberships,
          coefficientSum,
          coefficientVersion,
          inserted,
          updated,
          failed,
        },
      };
    });
  }

  let inserted = 0;
  let updated = 0;
  let newPersons = 0;
  let membershipsWritten = 0;
  const addCounts = (c: ImportBatchCounts) => {
    inserted += c.inserted;
    updated += c.updated;
    newPersons += c.persons;
    membershipsWritten += c.memberships;
  };
  for (let i = 0; i < candidates.length; i += IMPORT_BATCH_SIZE) {
    const batch = candidates.slice(i, i + IMPORT_BATCH_SIZE);
    try {
      addCounts(await importBatch(scope, countryCode, batch, validFrom));
    } catch {
      // Isolate the offending line(s): retry row by row and keep the rest of the batch.
      for (const r of batch) {
        try {
          addCounts(await importBatch(scope, countryCode, [r], validFrom));
        } catch (err) {
          failed.push({ line: r.row, reason: importFailureReason(err) });
        }
      }
    }
  }
  failed.sort((a, b) => a.line - b.line);

  let coefficientVersionId: string | null = null;
  let coefficientVersion: number | null = null;
  if (anyCoefficient && failed.length === 0 && candidates.length > 0) {
    coefficientVersionId = await withTenantContext(scope, async (tx) => {
      const stored = await tx
        .select({ id: units.id, unitCode: units.unitCode })
        .from(units)
        .where(
          and(
            eq(units.copropertyId, scope.copropertyId),
            inArray(units.unitCode, candidates.map((r) => r.unitCode)),
          ),
        );
      const unitIdByCode = new Map(stored.map((u) => [u.unitCode, u.id] as const));
      // Idempotent re-import: if the latest version already holds this exact set, reuse it.
      const [latest] = await tx
        .select({ id: coefficientVersions.id, version: coefficientVersions.version })
        .from(coefficientVersions)
        .where(eq(coefficientVersions.copropertyId, scope.copropertyId))
        .orderBy(desc(coefficientVersions.version))
        .limit(1);
      if (latest) {
        const latestValues = await tx
          .select({ unitId: coefficientValues.unitId, value: coefficientValues.value })
          .from(coefficientValues)
          .where(eq(coefficientValues.versionId, latest.id));
        const byUnit = new Map(latestValues.map((v) => [v.unitId, v.value] as const));
        const identical =
          byUnit.size === candidates.length &&
          candidates.every((r) => {
            const storedValue = byUnit.get(unitIdByCode.get(r.unitCode) ?? "");
            return storedValue !== undefined && Number(storedValue) === Number(r.coefficient);
          });
        if (identical) {
          coefficientVersion = latest.version;
          return latest.id;
        }
      }
      const [max] = await tx
        .select({ v: sql<number>`coalesce(max(${coefficientVersions.version}), 0)` })
        .from(coefficientVersions)
        .where(eq(coefficientVersions.copropertyId, scope.copropertyId));
      coefficientVersion = Number(max?.v ?? 0) + 1;
      const [version] = await tx
        .insert(coefficientVersions)
        .values({
          copropertyId: scope.copropertyId,
          countryCode,
          version: coefficientVersion,
          validFrom,
          status: "draft",
        })
        .returning();
      if (!version) throw new Error("insert returned no row");
      await tx.insert(coefficientValues).values(
        candidates.map((r) => ({
          versionId: version.id,
          unitId: unitIdByCode.get(r.unitCode) ?? "",
          copropertyId: scope.copropertyId,
          value: r.coefficient ?? "0",
        })),
      );
      await auditDirectorio(tx, scope, "coefficient_version.create", `coefficient_version:${version.id}`);
      return version.id;
    });
  }

  return {
    ok: true as const,
    dryRun,
    coefficientVersionId,
    inserted,
    updated,
    failed,
    plan: {
      units: inserted + updated,
      persons: newPersons,
      memberships: membershipsWritten,
      coefficientSum,
      coefficientVersion,
      inserted,
      updated,
      failed,
    },
  };
}

export type CoefficientVersionRow = typeof coefficientVersions.$inferSelect;
export type CoefficientValueInput = { unitId: string; value: string };
export type CreateCoefficientVersionInput = { validFrom: string; values: CoefficientValueInput[] };

export class VersionNotFoundError extends Error {}
export class VersionAlreadyPublishedError extends Error {}
export class VersionOrderError extends Error {}
export class CoefficientSumError extends Error {}

/** Latest published version: the one in force. Null when none has been published (404 at the route). */
export function getCurrentCoefficients(
  scope: TenantScope,
): Promise<{
  version: CoefficientVersionRow;
  values: { unitId: string; value: string }[];
  sum: string;
} | null> {
  return withTenantContext(scope, async (tx) => {
    const [version] = await tx
      .select()
      .from(coefficientVersions)
      .where(
        and(
          eq(coefficientVersions.copropertyId, scope.copropertyId),
          eq(coefficientVersions.status, "published"),
        ),
      )
      .orderBy(desc(coefficientVersions.version))
      .limit(1);
    if (!version) return null;
    // RF-173 P2-2: one scan of coefficient_value carries both the rows and their sum (window aggregate),
    // instead of a second query that re-reads the same rows just to sum them. The SQL sum keeps the exact
    // numeric text (for example "100.000000") that summing the strings in JS would lose.
    const rows = await tx
      .select({
        unitId: coefficientValues.unitId,
        value: coefficientValues.value,
        sum: sql<string>`coalesce(sum(${coefficientValues.value}) over (), 0)::text`,
      })
      .from(coefficientValues)
      .where(eq(coefficientValues.versionId, version.id));
    const values = rows.map((r) => ({ unitId: r.unitId, value: r.value }));
    return { version, values, sum: rows[0]?.sum ?? "0" };
  });
}

const MICRO_PER_UNIT = 1_000_000n;
const TARGET_SUM_MICRO = 100n * MICRO_PER_UNIT;

/** The only accepted shape of a coefficient value: unsigned decimal, at most 6 places. The route and the service share it. */
export const COEFFICIENT_VALUE_RE = /^\d{1,4}(\.\d{1,6})?$/;

/**
 * Canonical value (COEFFICIENT_VALUE_RE) to integer micro-units: exact, no float. Only called after the format check,
 * so the input has no sign, no spaces and at most 6 places; that is what keeps BigInt from reading "-0", "0x10" or "1 0".
 */
function toMicro(value: string): bigint {
  const [whole = "0", frac = ""] = value.split(".");
  return BigInt(whole) * MICRO_PER_UNIT + BigInt(frac.padEnd(6, "0"));
}

function formatMicro(micro: bigint): string {
  return `${micro / MICRO_PER_UNIT}.${(micro % MICRO_PER_UNIT).toString().padStart(6, "0")}`;
}

/**
 * RN-2 and D-M1-2 on the draft, before any query: a negative or zero coefficient is rejected, and the values must sum
 * to exactly 100 % (no tolerance, D-M1-1). The checks run in this order, before any arithmetic: a sign is read from
 * the trimmed text (so " -1" and " -0.5" cannot hide a minus), then the raw text must match COEFFICIENT_VALUE_RE
 * (so "+5", "100.-5", "0x10" and "1 0" never reach BigInt). Returns the first problem found, or null.
 */
export function findCoefficientValuesProblem(
  values: CoefficientValueInput[],
):
  | { code: "coefficient_negative"; unitIds: string[] }
  | { code: "coefficient_format_invalid"; unitIds: string[] }
  | { code: "coefficient_zero"; unitIds: string[] }
  | { code: "coefficient_sum"; sum: string }
  | null {
  const negativeUnitIds = values.filter((v) => v.value.trim().startsWith("-")).map((v) => v.unitId);
  if (negativeUnitIds.length > 0) return { code: "coefficient_negative", unitIds: negativeUnitIds };
  const malformedUnitIds = values.filter((v) => !COEFFICIENT_VALUE_RE.test(v.value)).map((v) => v.unitId);
  if (malformedUnitIds.length > 0) return { code: "coefficient_format_invalid", unitIds: malformedUnitIds };
  const zeroUnitIds = values.filter((v) => toMicro(v.value) === 0n).map((v) => v.unitId);
  if (zeroUnitIds.length > 0) return { code: "coefficient_zero", unitIds: zeroUnitIds };
  const total = values.reduce((acc, v) => acc + toMicro(v.value), 0n);
  if (total !== TARGET_SUM_MICRO) return { code: "coefficient_sum", sum: formatMicro(total) };
  return null;
}

export type CreateCoefficientVersionResult =
  | { ok: true; version: CoefficientVersionRow }
  | { ok: false; code: "coefficient_negative"; unitIds: string[] }
  | { ok: false; code: "coefficient_format_invalid"; unitIds: string[] }
  | { ok: false; code: "coefficient_zero"; unitIds: string[] }
  | { ok: false; code: "coefficient_sum"; sum: string }
  | { ok: false; code: "unknown_units"; unknownUnitIds: string[] };

/**
 * Creates a draft version. The values must be non-zero and sum to exactly 100 % (checked before any query, so a
 * rejected draft writes nothing). Units must belong to the coproperty.
 */
export function createCoefficientVersion(
  scope: TenantScope,
  input: CreateCoefficientVersionInput,
): Promise<CreateCoefficientVersionResult> {
  const problem = findCoefficientValuesProblem(input.values);
  if (problem) return Promise.resolve({ ok: false as const, ...problem });
  return withTenantContext(scope, async (tx): Promise<CreateCoefficientVersionResult> => {
    const [co] = await tx
      .select({ countryCode: coproperties.countryCode })
      .from(coproperties)
      .where(eq(coproperties.id, scope.copropertyId))
      .for("update");
    if (!co) throw new CopropertyNotFoundError();

    const unitIds = input.values.map((v) => v.unitId);
    const found = await tx
      .select({ id: units.id })
      .from(units)
      .where(and(eq(units.copropertyId, scope.copropertyId), inArray(units.id, unitIds)));
    const foundSet = new Set(found.map((f) => f.id));
    const unknownUnitIds = unitIds.filter((id) => !foundSet.has(id));
    if (unknownUnitIds.length > 0) return { ok: false as const, code: "unknown_units" as const, unknownUnitIds };

    const [max] = await tx
      .select({ v: sql<number>`coalesce(max(${coefficientVersions.version}), 0)` })
      .from(coefficientVersions)
      .where(eq(coefficientVersions.copropertyId, scope.copropertyId));

    const version = await writeOrDuplicate(async () => {
      const [row] = await tx
        .insert(coefficientVersions)
        .values({
          copropertyId: scope.copropertyId,
          countryCode: co.countryCode,
          version: Number(max?.v ?? 0) + 1,
          validFrom: input.validFrom,
          status: "draft",
        })
        .returning();
      if (!row) throw new Error("insert returned no row");
      await tx.insert(coefficientValues).values(
        input.values.map((v) => ({
          versionId: row.id,
          unitId: v.unitId,
          copropertyId: scope.copropertyId,
          value: v.value,
        })),
      );
      return row;
    });
    await auditDirectorio(tx, scope, "coefficient_version.create", `coefficient_version:${version.id}`);
    return { ok: true as const, version };
  });
}

/**
 * Publishes a draft and supersedes the previous published version (RN-3). Published rows are never
 * edited: the only write path to values is createCoefficientVersion on a new draft. Returns null when
 * the version does not exist in this coproperty.
 */
export function publishCoefficientVersion(
  scope: TenantScope,
  versionId: string,
): Promise<CoefficientVersionRow | null> {
  return withTenantContext(scope, async (tx) => {
    // Serializes publishes per coproperty: without it two drafts can both read the same previous
    // version and both end up published.
    const [locked] = await tx
      .select({ id: coproperties.id })
      .from(coproperties)
      .where(eq(coproperties.id, scope.copropertyId))
      .for("update");
    if (!locked) throw new CopropertyNotFoundError();
    const [target] = await tx
      .select()
      .from(coefficientVersions)
      .where(
        and(
          eq(coefficientVersions.id, versionId),
          eq(coefficientVersions.copropertyId, scope.copropertyId),
        ),
      )
      .for("update");
    if (!target) return null;
    if (target.status !== "draft") throw new VersionAlreadyPublishedError();

    const [previous] = await tx
      .select()
      .from(coefficientVersions)
      .where(
        and(
          eq(coefficientVersions.copropertyId, scope.copropertyId),
          eq(coefficientVersions.status, "published"),
        ),
      )
      .for("update");
    if (previous && previous.validFrom >= target.validFrom) throw new VersionOrderError();
    // RN-2: values must sum to exactly 100 %. Exact SQL numeric comparison; no tolerance (tolerance is Q-2, pending).
    const [sumCheck] = await tx
      .select({ ok: sql<number>`(coalesce(sum(${coefficientValues.value}), 0) = 100)::int` })
      .from(coefficientValues)
      .where(eq(coefficientValues.versionId, target.id));
    if (sumCheck?.ok !== 1) throw new CoefficientSumError();

    if (previous) {
      await tx
        .update(coefficientVersions)
        .set({ status: "superseded", validTo: sql`${target.validFrom}::date - 1` })
        .where(eq(coefficientVersions.id, previous.id));
    }
    const [row] = await tx
      .update(coefficientVersions)
      .set({ status: "published" })
      .where(eq(coefficientVersions.id, target.id))
      .returning();
    if (!row) return null;
    await auditDirectorio(tx, scope, "coefficient_version.publish", `coefficient_version:${row.id}`);
    return row;
  });
}

/**
 * M1-B012: the unit list of one coproperty as CSV rows (no contact data). Each export writes one
 * unit.export audit row for the caller, in the same transaction as the read.
 */
export function exportUnits(scope: TenantScope): Promise<UnitRow[]> {
  return withTenantContext(scope, async (tx) => {
    const rows = await tx
      .select()
      .from(units)
      .where(eq(units.copropertyId, scope.copropertyId))
      .orderBy(asc(units.unitCode));
    await auditDirectorio(tx, scope, "unit.export", `coproperty:${scope.copropertyId}`);
    return rows;
  });
}

/**
 * Units the user holds in a coproperty through an active unit_membership (copropietario or residente) of a person linked to
 * the user (M1 user link, person.user_id). Runs inside the caller's tenant transaction.
 */
export async function unitIdsOfUserIn(tx: DbTx, userId: string, copropertyId: string): Promise<string[]> {
  const today = new Date().toISOString().slice(0, 10);
  const rows = await tx
    .select({ unitId: unitMemberships.unitId })
    .from(unitMemberships)
    .innerJoin(
      persons,
      and(eq(persons.id, unitMemberships.personId), eq(persons.copropertyId, unitMemberships.copropertyId)),
    )
    .where(
      and(
        eq(unitMemberships.copropertyId, copropertyId),
        eq(persons.userId, userId),
        inArray(unitMemberships.role, ["copropietario", "residente"]),
        sql`${unitMemberships.validFrom} <= ${today}::date`,
        sql`(${unitMemberships.validTo} is null or ${unitMemberships.validTo} >= ${today}::date)`,
      ),
    );
  return [...new Set(rows.map((r) => r.unitId))];
}

/** Unit ids of a user in a coproperty (own transaction). Used by the reservation handlers. */
export function unitsOfUser(userId: string, copropertyId: string): Promise<string[]> {
  return withTenantContext({ userId, copropertyId, managementCompanyId: "" }, (tx) =>
    unitIdsOfUserIn(tx, userId, copropertyId),
  );
}

/** Unit rows the user holds in a coproperty (M1 link, own transaction). Used by the resident booking screen (GET /v1/units/mine). */
export function listUnitsOfUser(userId: string, copropertyId: string): Promise<UnitRow[]> {
  return withTenantContext({ userId, copropertyId, managementCompanyId: "" }, async (tx) => {
    const ids = await unitIdsOfUserIn(tx, userId, copropertyId);
    if (ids.length === 0) return [];
    return tx
      .select()
      .from(units)
      .where(and(eq(units.copropertyId, copropertyId), inArray(units.id, ids)))
      .orderBy(asc(units.unitCode));
  });
}
