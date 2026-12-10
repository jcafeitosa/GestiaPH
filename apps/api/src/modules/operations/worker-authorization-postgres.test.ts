// M72 Postgres adapter against FORCE RLS: cross-tenant reads and writes are refused by the database, the access log is
// append-only for the app role, a repeated client_event_id is refused, the optimistic version is enforced, and the app
// role holds only the minimum privileges. Needs TEST_DATABASE_URL (run from a freshly migrated database).
import { beforeAll, describe, expect, test } from "bun:test";
import { randomBytes, randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { coproperties, managementCompanies, units, user } from "../../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID } from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { createPostgresWorkerAuthorizationRepository } from "./worker-authorization-postgres.ts";
import type { AuthorizationRecord, WorkerRecord } from "./worker-authorization-repository.ts";

const CO_A = randomUUID();
const CO_B = randomUUID();
const UNIT_A = randomUUID();
const USER_A = randomUUID();
const USER_B = randomUUID();

const ctx = (copropertyId: string, userId: string): TenantContext => ({
  userId,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.ADMIN_PH],
});
const ctxA = ctx(CO_A, USER_A);
const ctxB = ctx(CO_B, USER_B);

const lookupKey = () => randomBytes(32).toString("hex");

/** Drizzle wraps driver errors: the Postgres message sits in `cause`. Matches either level. */
async function rejectsWith(promise: Promise<unknown>, pattern: RegExp): Promise<void> {
  try {
    await promise;
  } catch (err) {
    const e = err as Error & { cause?: { message?: string } };
    expect(`${e.message} ${e.cause?.message ?? ""}`).toMatch(pattern);
    return;
  }
  throw new Error("expected the statement to be refused");
}

function workerFixture(): WorkerRecord {
  return {
    id: randomUUID(),
    documentType: "CC",
    documentLookupKey: lookupKey(),
    documentEnc: `sealed-${randomUUID()}`,
    documentKeyVersion: 1,
    firstName: "Ana",
    secondName: null,
    firstSurname: "Prueba",
    secondSurname: null,
    createdAt: new Date(),
  };
}

function authFixture(workerId: string): AuthorizationRecord {
  return {
    id: randomUUID(),
    unitId: UNIT_A,
    workerId,
    requestedByUserId: USER_A,
    serviceType: "domestica",
    validFrom: "2030-06-01",
    validTo: "2030-06-30",
    weekdays: 0b0111110,
    window: { startMinute: 480, endMinute: 1080 },
    approvalMode: "auto",
    status: "approved",
    supplierId: null,
    notes: null,
    decidedBy: null,
    decidedAt: new Date(),
    revokedBy: null,
    revokedAt: null,
    revokeReason: null,
    version: 1,
    createdAt: new Date(),
  };
}

beforeAll(async () => {
  await db
    .insert(managementCompanies)
    .values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." })
    .onConflictDoNothing();
  await db
    .insert(coproperties)
    .values([
      { id: CO_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "M72 A", countryCode: "CO" },
      { id: CO_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "M72 B", countryCode: "CO" },
    ]);
  await db.insert(user).values([
    { id: USER_A, name: "Admin A", email: `${USER_A}@example.test`, createdAt: new Date() },
    { id: USER_B, name: "Admin B", email: `${USER_B}@example.test`, createdAt: new Date() },
  ]);
  await ownerTx(CO_A, (tx) =>
    tx.insert(units).values({
      id: UNIT_A,
      copropertyId: CO_A,
      countryCode: "CO",
      unitCode: `m72-${randomUUID()}`,
      unitType: "apartamento",
      kindCode: "apartamento",
    }),
  );
});

/** Writes one worker, one authorization and one entry in coproperty A. Returns their ids. */
async function seedInA() {
  const w = workerFixture();
  const a = authFixture(w.id);
  await withTenantContext(ctxA, async (tx) => {
    const repo = createPostgresWorkerAuthorizationRepository(tx);
    await repo.insertWorker(CO_A, w);
    await repo.insertAuthorization(CO_A, a);
    await repo.appendAccessEvent(CO_A, {
      id: randomUUID(),
      authorizationId: a.id,
      workerId: w.id,
      kind: "entry",
      reason: null,
      reader: "manual",
      clientEventId: randomUUID(),
      recordedBy: USER_A,
      occurredAt: new Date(),
    });
  });
  return { w, a };
}

describe("M72 adapter: cross-tenant isolation (FORCE RLS, Postgres)", () => {
  test("coproperty B reads none of A's workers, authorizations or log, even when asking with A's id", async () => {
    const { w, a } = await seedInA();
    await withTenantContext(ctxB, async (tx) => {
      const repo = createPostgresWorkerAuthorizationRepository(tx);
      expect(await repo.getWorker(CO_A, w.id)).toBeNull();
      expect(await repo.findWorkerByLookupKey(CO_A, w.documentLookupKey)).toBeNull();
      expect(await repo.getAuthorization(CO_A, a.id)).toBeNull();
      expect(await repo.listAuthorizations(CO_A)).toEqual([]);
      expect(await repo.listAccessEvents(CO_A)).toEqual([]);
    });
  });

  test("coproperty B cannot insert a worker under coproperty A (WITH CHECK)", async () => {
    await rejectsWith(
      withTenantContext(ctxB, (tx) => createPostgresWorkerAuthorizationRepository(tx).insertWorker(CO_A, workerFixture())),
      /row-level security|new row violates/,
    );
  });

  test("coproperty B cannot change A's authorization: the version-checked update touches no row", async () => {
    const { a } = await seedInA();
    const changed = await withTenantContext(ctxB, (tx) =>
      createPostgresWorkerAuthorizationRepository(tx).replaceAuthorization(
        CO_A,
        { ...a, status: "revoked", revokedAt: new Date(), revokedBy: USER_B, revokeReason: "x", version: 2 },
        1,
      ),
    );
    expect(changed).toBe(false);
    const stillApproved = await withTenantContext(ctxA, (tx) =>
      createPostgresWorkerAuthorizationRepository(tx).getAuthorization(CO_A, a.id),
    );
    expect(stillApproved?.status).toBe("approved");
  });

  test("a row copied under another coproperty id is refused at insert (composite unit FK and WITH CHECK)", async () => {
    const foreignUnit = { ...authFixture(workerFixture().id), unitId: randomUUID() };
    await expect(
      withTenantContext(ctxB, async (tx) => {
        const repo = createPostgresWorkerAuthorizationRepository(tx);
        await repo.insertWorker(CO_B, workerFixture());
        await repo.insertAuthorization(CO_B, foreignUnit);
      }),
    ).rejects.toThrow();
  });
});

describe("M72 adapter: append-only access log", () => {
  test("UPDATE and DELETE on worker_access_event fail for the app role", async () => {
    await seedInA();
    await rejectsWith(
      withTenantContext(ctxA, (tx) => tx.execute(sql`update worker_access_event set reason = 'changed'`)),
      /permission denied|append-only/,
    );
    await rejectsWith(
      withTenantContext(ctxA, (tx) => tx.execute(sql`delete from worker_access_event`)),
      /permission denied|append-only/,
    );
  });

  test("the trigger refuses UPDATE, DELETE and TRUNCATE even for the table owner", async () => {
    await seedInA();
    await rejectsWith(ownerTx(CO_A, (tx) => tx.execute(sql`update worker_access_event set reason = 'changed'`)), /append-only/);
    await rejectsWith(ownerTx(CO_A, (tx) => tx.execute(sql`delete from worker_access_event`)), /append-only/);
    await rejectsWith(db.execute(sql`truncate worker_access_event`), /append-only/);
  });

  test("the log is listed in insertion order (seq) per coproperty", async () => {
    const { a, w } = await seedInA();
    await withTenantContext(ctxA, async (tx) => {
      const repo = createPostgresWorkerAuthorizationRepository(tx);
      for (const kind of ["exit", "entry"] as const) {
        await repo.appendAccessEvent(CO_A, {
          id: randomUUID(),
          authorizationId: a.id,
          workerId: w.id,
          kind,
          reason: null,
          reader: null,
          clientEventId: randomUUID(),
          recordedBy: USER_A,
          occurredAt: new Date(),
        });
      }
      const events = await repo.listAccessEvents(CO_A, a.id);
      expect(events.map((e) => e.kind)).toEqual(["entry", "exit", "entry"]);
      const seqs = events.map((e) => e.seq);
      expect([...seqs].sort((x, y) => x - y)).toEqual(seqs);
    });
  });
});

describe("M72 adapter: idempotency and optimistic version", () => {
  test("a repeated client_event_id is refused by the log and found by its id", async () => {
    const { a, w } = await seedInA();
    const clientEventId = randomUUID();
    const first = await withTenantContext(ctxA, (tx) =>
      createPostgresWorkerAuthorizationRepository(tx).appendAccessEvent(CO_A, {
        id: randomUUID(),
        authorizationId: a.id,
        workerId: w.id,
        kind: "entry",
        reason: null,
        reader: "pdf417_cedula",
        clientEventId,
        recordedBy: USER_A,
        occurredAt: new Date(),
      }),
    );
    await rejectsWith(
      withTenantContext(ctxA, (tx) =>
        createPostgresWorkerAuthorizationRepository(tx).appendAccessEvent(CO_A, {
          id: randomUUID(),
          authorizationId: a.id,
          workerId: w.id,
          kind: "entry",
          reason: null,
          reader: "pdf417_cedula",
          clientEventId,
          recordedBy: USER_A,
          occurredAt: new Date(),
        }),
      ),
      /worker_access_event_client_unique|duplicate key/,
    );
    const found = await withTenantContext(ctxA, (tx) =>
      createPostgresWorkerAuthorizationRepository(tx).findAccessEventByClientId(CO_A, clientEventId),
    );
    expect(found?.seq).toBe(first.seq);
  });

  test("replaceAuthorization applies only when the stored version equals the expected one", async () => {
    const { a } = await seedInA();
    const next = { ...a, status: "revoked" as const, revokedAt: new Date(), revokedBy: USER_A, version: 2 };
    const stale = await withTenantContext(ctxA, (tx) =>
      createPostgresWorkerAuthorizationRepository(tx).replaceAuthorization(CO_A, next, 7),
    );
    expect(stale).toBe(false);
    const applied = await withTenantContext(ctxA, (tx) =>
      createPostgresWorkerAuthorizationRepository(tx).replaceAuthorization(CO_A, next, 1),
    );
    expect(applied).toBe(true);
    const again = await withTenantContext(ctxA, (tx) =>
      createPostgresWorkerAuthorizationRepository(tx).replaceAuthorization(CO_A, { ...next, version: 3 }, 1),
    );
    expect(again).toBe(false);
  });

  test("a second active authorization for the same worker and unit is refused by the database", async () => {
    const { a, w } = await seedInA(); // approved, so it is active
    await rejectsWith(
      withTenantContext(ctxA, (tx) =>
        createPostgresWorkerAuthorizationRepository(tx).insertAuthorization(CO_A, { ...authFixture(w.id), id: randomUUID() }),
      ),
      /worker_authorization_one_active_idx|duplicate key/,
    );
    expect(a.status).toBe("approved");
  });
});

describe("M72 adapter: settings and minimum privileges", () => {
  test("settings are absent until set, then upserted for the coproperty", async () => {
    const before = await withTenantContext(ctxB, (tx) => createPostgresWorkerAuthorizationRepository(tx).getSettings(CO_B));
    expect(before).toBeNull();
    await withTenantContext(ctxB, (tx) =>
      createPostgresWorkerAuthorizationRepository(tx).setSettings(CO_B, {
        approvalMode: "admin",
        maxValidityDays: 60,
        exitGraceMinutes: 30,
        timezone: "America/Bogota",
      }),
    );
    await withTenantContext(ctxB, (tx) =>
      createPostgresWorkerAuthorizationRepository(tx).setSettings(CO_B, {
        approvalMode: "auto",
        maxValidityDays: 90,
        exitGraceMinutes: 60,
        timezone: "America/Bogota",
      }),
    );
    const after = await withTenantContext(ctxB, (tx) => createPostgresWorkerAuthorizationRepository(tx).getSettings(CO_B));
    expect(after).toEqual({ approvalMode: "auto", maxValidityDays: 90, exitGraceMinutes: 60, timezone: "America/Bogota" });
  });

  test("the app role has no DELETE or UPDATE on the log, no DELETE anywhere, and column-level UPDATE only", async () => {
    const rows = await db.execute<Record<string, boolean>>(sql`
      select
        has_table_privilege('gestiaph_app', 'worker_access_event', 'UPDATE') as log_update,
        has_table_privilege('gestiaph_app', 'worker_access_event', 'DELETE') as log_delete,
        has_table_privilege('gestiaph_app', 'worker_access_event', 'TRUNCATE') as log_truncate,
        has_table_privilege('gestiaph_app', 'worker', 'UPDATE') as worker_update,
        has_table_privilege('gestiaph_app', 'worker', 'DELETE') as worker_delete,
        has_table_privilege('gestiaph_app', 'worker_authorization', 'DELETE') as auth_delete,
        has_column_privilege('gestiaph_app', 'worker_authorization', 'status', 'UPDATE') as auth_status_update,
        has_column_privilege('gestiaph_app', 'worker_authorization', 'approval_mode', 'UPDATE') as auth_mode_update,
        has_column_privilege('gestiaph_app', 'worker_authorization', 'valid_to', 'UPDATE') as auth_period_update,
        has_column_privilege('gestiaph_app', 'worker_authorization', 'worker_id', 'UPDATE') as auth_worker_update
    `);
    expect(rows[0]).toEqual({
      log_update: false,
      log_delete: false,
      log_truncate: false,
      worker_update: false,
      worker_delete: false,
      auth_delete: false,
      auth_status_update: true,
      auth_mode_update: false,
      auth_period_update: false,
      auth_worker_update: false,
    });
  });
});
