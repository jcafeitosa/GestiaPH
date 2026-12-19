// M1-8 / T-12 (D-M1-3): admin_ph anonymizes a person's personal data through its own route, with an audit row.
// Needs TEST_DATABASE_URL (scripts/test-db.sh): the route runs in a request transaction before auth, so without a
// database every case answers 500 instead of 401/403/400. Covers the role gate on the route, the effect on the row,
// the audit row with the actor, and that nothing changes without the call.
import { beforeEach, describe, expect, test, beforeAll } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { persons, auditLog } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_USER_ALPHA,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  DEV_USER_MU,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "../../tenant/owner-write.ts";
import { anonymizePerson, createPerson } from "./service.ts";

const PERSON_ID = "6b1f3c2e-9a4d-4e7b-8c1a-2f5d9e0b7a31";
// runInRequestTx opens a transaction before auth (app.ts), so every test in this file needs TEST_DATABASE_URL.
const enabled = Boolean(process.env.TEST_DATABASE_URL);

beforeEach(() => {
  resetDevTenantStore();
});

const app = createApp();

function req(method: string, path: string, user: string | null): Request {
  const headers: Record<string, string> = { "x-coproperty-id": DEV_COPROPERTY_A };
  if (user) headers["x-dev-user-id"] = user;
  return new Request(`http://localhost${path}`, { method, headers });
}

describe.skipIf(!enabled)("M1-8 T-12: anonymize person route, auth and role (Postgres)", () => {
  test("T-12 no dev user header gives 401", async () => {
    const res = await app.handle(req("POST", `/v1/persons/${PERSON_ID}/anonymize`, null));
    expect(res.status).toBe(401);
  });

  test("T-12 director gets 403 forbidden_role", async () => {
    const res = await app.handle(req("POST", `/v1/persons/${PERSON_ID}/anonymize`, DEV_USER_ETA));
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
  });

  test("T-12 consejo gets 403 forbidden_role", async () => {
    const res = await app.handle(req("POST", `/v1/persons/${PERSON_ID}/anonymize`, DEV_USER_GAMMA));
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
  });

  test("T-12 residente gets 403 forbidden_role", async () => {
    const res = await app.handle(req("POST", `/v1/persons/${PERSON_ID}/anonymize`, DEV_USER_ZETA));
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
  });

  test("T-12 copropietario gets 403 forbidden_role", async () => {
    const res = await app.handle(req("POST", `/v1/persons/${PERSON_ID}/anonymize`, DEV_USER_MU));
    expect(res.status).toBe(403);
  });

  test("T-12 admin_ph with a non-UUID id gets 400 before any query", async () => {
    const res = await app.handle(req("POST", "/v1/persons/nao-e-uuid/anonymize", DEV_USER_ALPHA));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("validation_failed");
  });
});

describe.skipIf(!enabled)("M1-8 T-12: anonymize person service and audit (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coId = crypto.randomUUID();
  const userId = `m1t12-${crypto.randomUUID()}`;
  const scope = { userId, copropertyId: coId, managementCompanyId: mcId };
  const RUN = crypto.randomUUID().slice(0, 8);

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: mcId, legalName: "M1 t12 test" });
    await ownerInsertCoproperties([{ id: coId, managementCompanyId: mcId, displayName: "T12", countryCode: "CO" }]);
    await ownerLinkActive(coId, mcId);
  });

  async function rowOf(id: string) {
    const [row] = await ownerTx(coId, (tx) => tx.select().from(persons).where(eq(persons.id, id)));
    return row;
  }

  async function auditRowsFor(entityRef: string) {
    return ownerTx(coId, (tx) =>
      tx
        .select({ action: auditLog.action, actorId: auditLog.actorId, actorType: auditLog.actorType })
        .from(auditLog)
        .where(and(eq(auditLog.copropertyId, coId), eq(auditLog.entityRef, entityRef))),
    );
  }

  test("T-12 anonymizePerson clears document number, email and phone and keeps id, name, type and row", async () => {
    const target = await createPerson(scope, {
      documentType: "CC",
      documentNumber: `T${RUN}-1`,
      fullName: "Persona Prueba Uno",
      email: "uno@example.com",
      phone: "+57 300 000 0001",
    });
    const before = await rowOf(target.id);

    const after = await anonymizePerson(scope, target.id);
    expect(after).not.toBeNull();
    const row = await rowOf(target.id);
    expect(row).toBeDefined();
    expect(row?.id).toBe(before?.id);
    expect(row?.fullName).toBe(before?.fullName);
    expect(row?.documentType).toBe(before?.documentType);
    expect(row?.countryCode).toBe(before?.countryCode);
    expect(row?.copropertyId).toBe(coId);
    expect(row?.documentNumber).toBe(`ANON-${target.id}`);
    expect(row?.documentNumber).not.toBe(`T${RUN}-1`);
    expect(row?.email).toBeNull();
    expect(row?.phone).toBeNull();
  });

  test("T-12 the call writes one person.anonymize audit row attributed to the actor, with no personal data in it", async () => {
    const target = await createPerson(scope, {
      documentType: "CC",
      documentNumber: `T${RUN}-2`,
      fullName: "Persona Prueba Dos",
      email: "dos@example.com",
      phone: "+57 300 000 0002",
    });
    await anonymizePerson(scope, target.id);
    const rows = await auditRowsFor(`person:${target.id}`);
    expect(rows.map((r) => r.action)).toEqual(["person.anonymize"]);
    expect(rows[0]?.actorId).toBe(userId);
    expect(rows[0]?.actorType).toBe("user");
    const serialized = JSON.stringify(await ownerTx(coId, (tx) => tx.select().from(auditLog).where(eq(auditLog.copropertyId, coId))));
    expect(serialized).not.toContain("dos@example.com");
    expect(serialized).not.toContain(`T${RUN}-2`);
  });

  test("T-12 without the call no person changes, and the call leaves other persons untouched", async () => {
    const kept = await createPerson(scope, {
      documentType: "CC",
      documentNumber: `T${RUN}-3`,
      fullName: "Persona Intacta",
      email: "intacta@example.com",
      phone: "+57 300 000 0003",
    });
    const target = await createPerson(scope, {
      documentType: "CC",
      documentNumber: `T${RUN}-4`,
      fullName: "Persona Alvo",
      email: "alvo@example.com",
      phone: "+57 300 000 0004",
    });
    const keptBefore = await rowOf(kept.id);
    const targetBefore = await rowOf(target.id);
    expect(keptBefore?.email).toBe("intacta@example.com");
    expect(targetBefore?.email).toBe("alvo@example.com");

    expect((await rowOf(target.id))?.documentNumber).toBe(`T${RUN}-4`);

    await anonymizePerson(scope, target.id);
    expect(await rowOf(kept.id)).toEqual(keptBefore);
    expect((await rowOf(target.id))?.email).toBeNull();
  });

  test("T-12 cross-tenant: admin of coproperty A cannot anonymize a person of coproperty B", async () => {
    const coB = crypto.randomUUID();
    await ownerInsertCoproperties([{ id: coB, managementCompanyId: mcId, displayName: "T12 B", countryCode: "CO" }]);
    await ownerLinkActive(coB, mcId);
    const personB = await createPerson({ userId, copropertyId: coB, managementCompanyId: mcId }, {
      documentType: "CC",
      documentNumber: `B${RUN}-1`,
      fullName: "Persona de B",
      email: "b@example.com",
      phone: "+57 300 000 0009",
    });
    expect(await anonymizePerson(scope, personB.id)).toBeNull();
    const [rowB] = await ownerTx(coB, (tx) => tx.select().from(persons).where(eq(persons.id, personB.id)));
    expect(rowB?.email).toBe("b@example.com");
    expect(rowB?.documentNumber).toBe(`B${RUN}-1`);
  });

  test("T-12 route cross-tenant: admin_ph of coproperty A gets 404 for a person of coproperty B, B unchanged", async () => {
    const coB = crypto.randomUUID();
    await ownerInsertCoproperties([{ id: coB, managementCompanyId: mcId, displayName: "T12 B route", countryCode: "CO" }]);
    await ownerLinkActive(coB, mcId);
    const personB = await createPerson({ userId, copropertyId: coB, managementCompanyId: mcId }, {
      documentType: "CC",
      documentNumber: `R${RUN}-1`,
      fullName: "Persona de B rota",
      email: "rota-b@example.com",
      phone: "+57 300 000 0010",
    });
    const res = await app.handle(req("POST", `/v1/persons/${personB.id}/anonymize`, DEV_USER_ALPHA));
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: string }).error).toBe("person_not_found");
    const [rowB] = await ownerTx(coB, (tx) => tx.select().from(persons).where(eq(persons.id, personB.id)));
    expect(rowB?.email).toBe("rota-b@example.com");
    expect(rowB?.documentNumber).toBe(`R${RUN}-1`);
  });

  // The service filters by copropertyId in the application (service.ts) and RLS filters by app.coproperty_id. With RLS
  // on, the policy alone already blocks another coproperty's row, so this case turns RLS off for the statement (owner
  // DDL, autocommit, re-enabled in finally) and proves the application filter by itself. Removing the filter makes it fail.
  test("T-12 app filter: with RLS off on person, anonymizePerson of coproperty A leaves a person of coproperty B untouched", async () => {
    const coB = crypto.randomUUID();
    await ownerInsertCoproperties([{ id: coB, managementCompanyId: mcId, displayName: "T12 B filtro", countryCode: "CO" }]);
    await ownerLinkActive(coB, mcId);
    const personB = await createPerson({ userId, copropertyId: coB, managementCompanyId: mcId }, {
      documentType: "CC",
      documentNumber: `F${RUN}-1`,
      fullName: "Persona de B filtro",
      email: "filtro-b@example.com",
      phone: "+57 300 000 0011",
    });
    let result: Awaited<ReturnType<typeof anonymizePerson>> = null;
    await db.execute(sql`ALTER TABLE "person" DISABLE ROW LEVEL SECURITY`);
    try {
      result = await anonymizePerson(scope, personB.id);
    } finally {
      await db.execute(sql`ALTER TABLE "person" ENABLE ROW LEVEL SECURITY`);
    }
    expect(result).toBeNull();
    const [rowB] = await ownerTx(coB, (tx) => tx.select().from(persons).where(eq(persons.id, personB.id)));
    expect(rowB?.email).toBe("filtro-b@example.com");
    expect(rowB?.phone).toBe("+57 300 000 0011");
    expect(rowB?.documentNumber).toBe(`F${RUN}-1`);
    const [rls] = await db.execute(sql`select relrowsecurity, relforcerowsecurity from pg_class where relname = 'person'`);
    expect(rls).toEqual({ relrowsecurity: true, relforcerowsecurity: true });
  });

  test("T-12 a person id outside the coproperty returns null and changes nothing", async () => {
    const missing = crypto.randomUUID();
    expect(await anonymizePerson(scope, missing)).toBeNull();
    expect(await auditRowsFor(`person:${missing}`)).toEqual([]);
  });
});
