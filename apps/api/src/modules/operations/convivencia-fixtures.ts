// Postgres fixtures for the M25 convivencia tests. Not a test file: bun test does not collect it.
import { randomUUID } from "node:crypto";
import { expect } from "bun:test";
import { db } from "../../db/client.ts";
import { persons, units, unitMemberships, user } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID } from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { createCalendar } from "./convivencia-calendar.ts";
import { type CountryPack, CO_CONVIVENCIA_PACK } from "./convivencia-jurisdiction.ts";
import { createPostgresCaseRepository } from "./convivencia-pg-repository.ts";
import { createConvivenciaService } from "./convivencia-service.ts";

export { DEV_COPROPERTY_A, DEV_COPROPERTY_B };

/** Wednesday 2026-12-09 10:00 in Bogota (UTC-5): inside the contact window and not a holiday in the empty calendar. */
export const WED_CONTACT_INSTANT = new Date("2026-12-09T15:00:00Z");

/** Pack with a counsel-confirmed cap of 3 monthly dues, for tests that need a fine to be storable. */
export const CAPPED_PACK: CountryPack = { ...CO_CONVIVENCIA_PACK, maxFineMonthlyDues: 3 };

export const ADMIN_USER = "00000000-0000-4000-8000-000000000001";
// Dedicated convivencia resident id, NOT DEV_USER_ZETA (...006): linkResidentToUnit leaves a person row for this
// user in the coproperty, and reusing ZETA collided with the poll/move suites' person insert (person_coproperty_user_unique).
export const RESIDENT_USER = "00000000-0000-4000-8000-0000000000b1";
export const COUNCIL_USER = "00000000-0000-4000-8000-000000000003";

export function tenantCtx(userId: string, copropertyId: string, roles: string[] = []): TenantContext {
  return {
    userId,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId,
    roles: roles as TenantContext["roles"],
  };
}

/** Idempotent: company, both dev coproperties, and the dev users referenced by person.user_id. */
export async function ensureTenants(): Promise<void> {
  // Root rows carry their own tenant key: under FORCE RLS the owner inserts them only in their own scope
  // (ownerInsertManagementCompanies / ownerInsertCoproperties set the matching GUC per row).
  await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
  await ownerInsertCoproperties([
    { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
    { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
  ]);
  await db
    .insert(user)
    .values([
      { id: ADMIN_USER, name: "Admin Dev", email: "convivencia-admin@example.test", createdAt: new Date() },
      { id: RESIDENT_USER, name: "Residente Dev", email: "convivencia-resident@example.test", createdAt: new Date() },
      { id: COUNCIL_USER, name: "Consejo Dev", email: "convivencia-council@example.test", createdAt: new Date() },
    ])
    .onConflictDoNothing();
}

/** A fresh apartment in one coproperty (unit codes are unique per run). */
export async function createUnit(copropertyId: string): Promise<string> {
  const id = randomUUID();
  await ownerTx(copropertyId, (tx) =>
    tx.insert(units).values({
      id,
      copropertyId,
      countryCode: "CO",
      unitCode: `CV-${id.slice(0, 8)}`,
      unitType: "apartamento",
      kindCode: "apartamento",
    }),
  );
  return id;
}

/** Links a resident user to a unit as active residente (person.user_id -> unit_membership), as M1 does. */
export async function linkResidentToUnit(copropertyId: string, userId: string, unitId: string): Promise<void> {
  const personId = randomUUID();
  await ownerTx(copropertyId, async (tx) => {
    await tx.insert(persons).values({
      id: personId,
      copropertyId,
      countryCode: "CO",
      documentType: "CC",
      documentNumber: `CV${personId.replace(/-/g, "").slice(0, 12)}`,
      userId,
      fullName: "Residente Convivencia",
    });
    await tx.insert(unitMemberships).values({
      unitId,
      personId,
      copropertyId,
      role: "residente",
      validFrom: "2026-01-01",
    });
  });
}

/** Service on the Postgres adapter, with a fixed clock and a fixed id source for deterministic tests. */
export function mutableClock(start: Date) {
  let t = start;
  return { now: () => t, set: (d: Date) => { t = d; } };
}

export function pgService(ctx: TenantContext, opts: { clock: () => Date; pack?: CountryPack; newId?: () => string }) {
  const pack = opts.pack ?? CO_CONVIVENCIA_PACK;
  return createConvivenciaService({
    repo: createPostgresCaseRepository(ctx, pack),
    calendar: createCalendar([]),
    pack,
    clock: opts.clock,
    newId: opts.newId ?? (() => randomUUID()),
  });
}

/** Drizzle wraps the Postgres error; the storage message (RLS, trigger, CHECK) is in the cause chain. */
export async function expectDbRefusal(p: Promise<unknown>, pattern: RegExp): Promise<void> {
  let messages = "";
  try {
    await p;
  } catch (err) {
    let cur: unknown = err;
    for (let depth = 0; cur && depth < 6; depth++) {
      messages += `\n${(cur as { message?: string }).message ?? ""}`;
      cur = (cur as { cause?: unknown }).cause;
    }
    expect(messages).toMatch(pattern);
    return;
  }
  throw new Error("expected storage to refuse the write");
}
