import { and, asc, eq, inArray } from "drizzle-orm";
import { coproperties, persons, units } from "../../db/schema.ts";
import { withTenantContext, type TenantScope } from "../../tenant/rls.ts";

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

async function writeOrDuplicate<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const constraint = uniqueViolationConstraint(err);
    if (constraint) throw new DuplicateRecordError(constraint);
    throw err;
  }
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
export function createUnit(scope: TenantScope, input: CreateUnitInput): Promise<UnitRow> {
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
export function updateUnit(
  scope: TenantScope,
  unitId: string,
  input: UpdateUnitInput,
): Promise<UnitRow | null> {
  const set: Partial<typeof units.$inferInsert> = { updatedAt: new Date() };
  if (input.unitCode !== undefined) set.unitCode = input.unitCode;
  if (input.unitType !== undefined) set.unitType = input.unitType;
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

export type ImportUnitsResult =
  | { ok: true; inserted: number }
  | { ok: false; existingCodes: { row: number; unitCode: string }[] };

/**
 * All-or-nothing import (RN-5). Existing codes are checked inside the same transaction as the
 * insert, so a row that collides with the inventory rejects the whole file without writing.
 */
export function importUnits(
  scope: TenantScope,
  rows: (CreateUnitInput & { row: number })[],
): Promise<ImportUnitsResult> {
  return withTenantContext(scope, async (tx) => {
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
        existingCodes: rows
          .filter((r) => taken.has(r.unitCode))
          .map((r) => ({ row: r.row, unitCode: r.unitCode })),
      };
    }

    await writeOrDuplicate(() =>
      tx.insert(units).values(
        rows.map((r) => ({
          copropertyId: scope.copropertyId,
          countryCode: co.countryCode,
          unitCode: r.unitCode,
          unitType: r.unitType,
          floor: r.floor,
          areaM2: r.areaM2,
        })),
      ),
    );
    return { ok: true as const, inserted: rows.length };
  });
}
