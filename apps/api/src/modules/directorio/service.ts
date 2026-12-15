import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { coefficientValues, coefficientVersions, coproperties, persons, unitMemberships, units } from "../../db/schema.ts";
import { withTenantContext, type DbTx, type TenantScope } from "../../tenant/rls.ts";
import { MAX_AREA_M2 } from "./onboarding.ts";

export type UnitRow = typeof units.$inferSelect;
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

    return writeOrDuplicate(async () => {
      const [row] = await tx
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
      if (!row) throw new Error("insert returned no row");
      return row;
    });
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
    return row ?? null;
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

export type ImportUnitsOptions = {
  /** Validates and plans without writing (the dry-run of #302). */
  dryRun?: boolean;
  /** Effective date of the draft coefficient version (defaults to today). */
  validFrom?: string;
};

/** What an import would write (dry run) or wrote (real run). */
export type ImportUnitsPlan = {
  units: number;
  persons: number;
  memberships: number;
  coefficientSum: string | null;
  coefficientVersion: number | null;
};

export type ImportUnitsResult =
  | { ok: true; dryRun: boolean; plan: ImportUnitsPlan; coefficientVersionId: string | null }
  | { ok: false; code: "existing_codes"; existingCodes: { row: number; unitCode: string }[] }
  | { ok: false; code: "coefficient_sum"; sum: string };

/**
 * All-or-nothing import (RN-5). Existing codes are checked inside the same transaction as the
 * insert, so a row that collides with the inventory rejects the whole file without writing.
 * #302: owners and residents become person rows plus unit_membership rows, and a complete
 * coefficient column becomes one draft coefficient version (publishing stays a separate act).
 * A dry run performs the same reads and validations and returns the plan without writing.
 */
export async function importUnits(
  scope: TenantScope,
  rows: ImportUnitRow[],
  options: ImportUnitsOptions = {},
): Promise<ImportUnitsResult> {
  for (const r of rows) assertAreaM2(r.areaM2);
  const dryRun = options.dryRun === true;
  const validFrom = options.validFrom ?? new Date().toISOString().slice(0, 10);
  return withTenantContext(scope, async (tx): Promise<ImportUnitsResult> => {
    const [co] = await tx
      .select({ countryCode: coproperties.countryCode })
      .from(coproperties)
      .where(eq(coproperties.id, scope.copropertyId));
    if (!co) throw new CopropertyNotFoundError();

    const codes = rows.map((r) => r.unitCode);
    const existing = await tx
      .select({ unitCode: units.unitCode })
      .from(units)
      .where(and(eq(units.copropertyId, scope.copropertyId), inArray(units.unitCode, codes)));
    if (existing.length > 0) {
      const taken = new Set(existing.map((e) => e.unitCode));
      return {
        ok: false as const,
        code: "existing_codes" as const,
        existingCodes: rows
          .filter((r) => taken.has(r.unitCode))
          .map((r) => ({ row: r.row, unitCode: r.unitCode })),
      };
    }

    // Coefficients are validated as a whole file before any write: a partial or non-100 % set is refused.
    const anyCoefficient = rows.some((r) => r.coefficient != null);
    let coefficientSum: string | null = null;
    if (anyCoefficient) {
      const sum = rows.reduce((acc, r) => acc + Number(r.coefficient), 0);
      coefficientSum = sum.toFixed(6);
      if (Math.abs(sum - 100) > 1e-9) return { ok: false as const, code: "coefficient_sum" as const, sum: coefficientSum };
    }

    const unitIdByCode = new Map<string, string>();
    if (!dryRun) {
      const inserted = await writeOrDuplicate(() =>
        tx
          .insert(units)
          .values(
            rows.map((r) => ({
              copropertyId: scope.copropertyId,
              countryCode: co.countryCode,
              unitCode: r.unitCode,
              unitType: r.unitType,
              kindCode: r.unitType,
              floor: r.floor,
              areaM2: r.areaM2,
            })),
          )
          .returning({ id: units.id, unitCode: units.unitCode }),
      );
      for (const u of inserted) unitIdByCode.set(u.unitCode, u.id);
    }

    // One person per (document type, document) in the file; the first occurrence wins on repeated data.
    const personsByKey = new Map<string, ImportPersonInput>();
    for (const r of rows) {
      for (const p of [r.owner, r.resident]) {
        if (!p) continue;
        const key = `${p.documentType}:${p.documentNumber}`;
        if (!personsByKey.has(key)) personsByKey.set(key, p);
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
      if (dryRun) continue;
      const [created] = await writeOrDuplicate(() =>
        tx
          .insert(persons)
          .values({
            copropertyId: scope.copropertyId,
            countryCode: co.countryCode,
            documentType: person.documentType,
            documentNumber: person.documentNumber,
            fullName: person.fullName,
            email: person.email,
            phone: person.phone,
          })
          .returning({ id: persons.id }),
      );
      if (!created) throw new Error("insert returned no row");
      personIdByKey.set(key, created.id);
    }

    let membershipsToWrite = 0;
    for (const r of rows) {
      membershipsToWrite += (r.owner ? 1 : 0) + (r.resident ? 1 : 0);
    }
    if (!dryRun && membershipsToWrite > 0) {
      await tx.insert(unitMemberships).values(
        rows.flatMap((r) => {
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
        }),
      );
    }

    let coefficientVersionId: string | null = null;
    let coefficientVersion: number | null = null;
    if (anyCoefficient) {
      const [max] = await tx
        .select({ v: sql<number>`coalesce(max(${coefficientVersions.version}), 0)` })
        .from(coefficientVersions)
        .where(eq(coefficientVersions.copropertyId, scope.copropertyId));
      coefficientVersion = Number(max?.v ?? 0) + 1;
      if (!dryRun) {
        const [version] = await tx
          .insert(coefficientVersions)
          .values({
            copropertyId: scope.copropertyId,
            countryCode: co.countryCode,
            version: coefficientVersion,
            validFrom,
            status: "draft",
          })
          .returning();
        if (!version) throw new Error("insert returned no row");
        coefficientVersionId = version.id;
        await tx.insert(coefficientValues).values(
          rows.map((r) => ({
            versionId: version.id,
            unitId: unitIdByCode.get(r.unitCode) ?? "",
            copropertyId: scope.copropertyId,
            value: r.coefficient ?? "0",
          })),
        );
      }
    }

    return {
      ok: true as const,
      dryRun,
      plan: {
        units: rows.length,
        persons: newPersons,
        memberships: membershipsToWrite,
        coefficientSum,
        coefficientVersion,
      },
      coefficientVersionId,
    };
  });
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

/** Creates a draft version. Units must belong to the coproperty; the sum is NOT checked (RN-2 pending Q-2). */
export function createCoefficientVersion(
  scope: TenantScope,
  input: CreateCoefficientVersionInput,
): Promise<{ ok: true; version: CoefficientVersionRow } | { ok: false; unknownUnitIds: string[] }> {
  return withTenantContext(scope, async (tx) => {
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
    if (unknownUnitIds.length > 0) return { ok: false as const, unknownUnitIds };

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
    return row ?? null;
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
