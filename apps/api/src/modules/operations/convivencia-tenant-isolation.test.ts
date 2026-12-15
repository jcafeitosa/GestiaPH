// M25 convivencia: cross-tenant isolation on Postgres (FORCE RLS). Coproperty B cannot read, change or insert
// coproperty A's cases, hearings, descargos, decisions or audit events, and a case cannot point at another
// coproperty's unit. Needs TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { convivenciaCase, convivenciaDescargo, convivenciaEvent, convivenciaHearing } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B } from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { CO_CONVIVENCIA_PACK } from "./convivencia-jurisdiction.ts";
import { createPostgresCaseRepository } from "./convivencia-pg-repository.ts";
import { unitsOfUser } from "../directorio/service.ts";
import {
  ADMIN_USER,
  createUnit,
  ensureTenants,
  expectDbRefusal,
  linkResidentToUnit,
  RESIDENT_USER,
  mutableClock,
  pgService,
  tenantCtx,
  WED_CONTACT_INSTANT,
} from "./convivencia-fixtures.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const ctxA = tenantCtx(ADMIN_USER, DEV_COPROPERTY_A, ["admin_ph"]);
const ctxB = tenantCtx(ADMIN_USER, DEV_COPROPERTY_B, ["admin_ph"]);

let unitA: string;
let unitB: string;
let caseA: string;

beforeAll(async () => {
  if (!DB_TESTS) return;
  await ensureTenants();
  unitA = await createUnit(DEV_COPROPERTY_A);
  unitB = await createUnit(DEV_COPROPERTY_B);

  const clk = mutableClock(WED_CONTACT_INSTANT);
  const svcA = pgService(ctxA, { clock: clk.now });
  const opened = await svcA.openCase(DEV_COPROPERTY_A, { role: "admin_ph" }, {
    affectedUnitId: unitA,
    origin: "manual",
    typeCode: "RUIDO",
    terms: { descargosBusinessDays: 5, appealBusinessDays: 10 },
  });
  if (!opened.ok) throw new Error(`fixture open failed: ${opened.code}`);
  caseA = opened.value.id;
  await svcA.notify(DEV_COPROPERTY_A, caseA, { role: "admin_ph" }, {
    recipientUnitId: unitA,
    facts: "Hechos de prueba.",
    norm: "Reglamento, art. 1",
    deliveredAt: WED_CONTACT_INSTANT,
  });
  clk.set(new Date(WED_CONTACT_INSTANT.getTime() + 86_400_000));
  const sub = await svcA.submitDescargos(DEV_COPROPERTY_A, caseA, { role: "afectado", unitId: unitA }, {
    text: "Descargo de prueba.",
    attachmentRefs: [],
    submittedAt: clk.now(),
  });
  if (!sub.ok) throw new Error(`fixture descargos failed: ${sub.code}`);
});

describe.skipIf(!DB_TESTS)("M25 convivencia: coproperty B cannot see coproperty A's case", () => {
  test("the service reports A's case as not found from B, never as forbidden", async () => {
    const svcB = pgService(ctxB, { clock: () => WED_CONTACT_INSTANT });
    expect(await svcB.get(DEV_COPROPERTY_B, caseA)).toBeNull();
    expect(await svcB.events(DEV_COPROPERTY_B, caseA)).toEqual([]);
    expect(await svcB.close(DEV_COPROPERTY_B, caseA, { role: "admin_ph" }, { at: WED_CONTACT_INSTANT })).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(
      await svcB.notify(DEV_COPROPERTY_B, caseA, { role: "admin_ph" }, {
        recipientUnitId: unitA,
        facts: "x",
        norm: "y",
        deliveredAt: WED_CONTACT_INSTANT,
      }),
    ).toEqual({ ok: false, code: "not_found" });
  });

  test("a read under B's tenant context returns no rows for A's case, hearing, descargos or events", async () => {
    const counts = await withTenantContext(ctxB, async (tx) => ({
      cases: (await tx.select().from(convivenciaCase).where(eq(convivenciaCase.id, caseA))).length,
      hearings: (await tx.select().from(convivenciaHearing).where(eq(convivenciaHearing.caseId, caseA))).length,
      descargos: (await tx.select().from(convivenciaDescargo).where(eq(convivenciaDescargo.caseId, caseA))).length,
      events: (await tx.select().from(convivenciaEvent).where(eq(convivenciaEvent.caseId, caseA))).length,
    }));
    expect(counts).toEqual({ cases: 0, hearings: 0, descargos: 0, events: 0 });
  });

  test("the repository bound to B refuses a call that names A as coproperty", async () => {
    const repoB = createPostgresCaseRepository(ctxB, CO_CONVIVENCIA_PACK);
    await expect(repoB.get(DEV_COPROPERTY_A, caseA)).rejects.toThrow(/does not match the tenant context/);
  });

  test("A still sees its own case, descargo and event", async () => {
    const svcA = pgService(ctxA, { clock: () => WED_CONTACT_INSTANT });
    const state = await svcA.get(DEV_COPROPERTY_A, caseA);
    expect(state?.descargos.length).toBe(1);
    expect((await svcA.events(DEV_COPROPERTY_A, caseA)).map((e) => e.action)).toEqual([
      "open",
      "notify",
      "submit_descargos",
    ]);
  });
});

describe.skipIf(!DB_TESTS)("M25 convivencia: coproperty B cannot write A's rows", () => {
  test("WITH CHECK rejects inserting a case under A's coproperty from B's context", async () => {
    await expectDbRefusal(
      withTenantContext(ctxB, (tx) =>
        tx.insert(convivenciaCase).values({
          id: crypto.randomUUID(),
          copropertyId: DEV_COPROPERTY_A,
          countryCode: "CO",
          affectedUnitId: unitA,
          origin: "manual",
          typeCode: "RUIDO",
          descargosBusinessDays: 5,
          appealBusinessDays: 10,
          openedAt: WED_CONTACT_INSTANT,
          status: "reported",
          outcome: null,
          version: 1,
        }),
      ),
      /row-level security/,
    );
  });

  test("B cannot append an audit event to A's case", async () => {
    await expectDbRefusal(
      withTenantContext(ctxB, (tx) =>
        tx.insert(convivenciaEvent).values({
          caseId: caseA,
          copropertyId: DEV_COPROPERTY_A,
          seq: 99,
          action: "close",
          fromStatus: "notified",
          toStatus: "closed",
          actorRole: "admin_ph",
          occurredAt: WED_CONTACT_INSTANT,
        }),
      ),
      /row-level security/,
    );
  });

  test("B cannot change A's case status (the update matches no row under B)", async () => {
    const updated = await withTenantContext(ctxB, (tx) =>
      tx
        .update(convivenciaCase)
        .set({ status: "closed", outcome: "archived", version: 99 })
        .where(eq(convivenciaCase.id, caseA))
        .returning({ id: convivenciaCase.id }),
    );
    expect(updated).toEqual([]);
    const state = await createPostgresCaseRepository(ctxA, CO_CONVIVENCIA_PACK).get(
      DEV_COPROPERTY_A,
      caseA,
    );
    expect(state?.status).toBe("notified");
    expect(state?.version).toBe(3);
  });

  test("B cannot hide or rewrite A's descargo through the app role", async () => {
    await expectDbRefusal(
      withTenantContext(ctxB, (tx) => tx.execute(sql`delete from convivencia_descargo where case_id = ${caseA}`)),
      /permission denied/,
    );
  });
});

describe.skipIf(!DB_TESTS)("M25 convivencia: a case cannot point at another coproperty's unit", () => {
  test("the composite foreign key refuses a unit that belongs to B when opening in A", async () => {
    const svcA = pgService(ctxA, { clock: () => WED_CONTACT_INSTANT });
    await expect(
      svcA.openCase(DEV_COPROPERTY_A, { role: "admin_ph" }, {
        affectedUnitId: unitB,
        origin: "manual",
        typeCode: "RUIDO",
        terms: { descargosBusinessDays: 5, appealBusinessDays: 10 },
      }),
    ).rejects.toThrow();
  });
});

describe.skipIf(!DB_TESTS)("M25 convivencia: the resident-to-unit link is tenant scoped", () => {
  test("a resident linked to a unit in A sees it in A and nothing in B", async () => {
    const unit = await createUnit(DEV_COPROPERTY_A);
    await linkResidentToUnit(DEV_COPROPERTY_A, RESIDENT_USER, unit);
    expect(await unitsOfUser(RESIDENT_USER, DEV_COPROPERTY_A)).toContain(unit);
    expect(await unitsOfUser(RESIDENT_USER, DEV_COPROPERTY_B)).toEqual([]);
  });

  test("a user with no link gets no units", async () => {
    expect(await unitsOfUser(ADMIN_USER, DEV_COPROPERTY_A)).toEqual([]);
  });
});
