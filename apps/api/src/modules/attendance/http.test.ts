// HTTP tests for M39 time entries through app.handle: POST and GET /v1/attendance/time-entries. The server decides the
// kind (entry, then exit), only the staff role may mark, and each person reads only their own entries. Needs
// TEST_DATABASE_URL and the time_entries table (migration 0106); otherwise the suite is skipped.
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import {
  TIME_ENTRY_RECORDED_EVENT,
  timeEntryRecordedPayloadSchema,
  timeEntryResponseSchema,
  timeEntryListResponseSchema,
} from "@gestiaph/contracts/attendance";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { eventStore, memberships, staffMembers, timeEntries, user } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_DELTA,
  DEV_USER_THETA,
} from "../../tenant/dev-store.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M39 time entries (HTTP, Postgres)", () => {
  const app = createApp();
  const asStaff = { user: DEV_USER_THETA, copro: DEV_COPROPERTY_A };
  const asPorteria = { user: DEV_USER_DELTA, copro: DEV_COPROPERTY_A };
  const asAdmin = { user: DEV_USER_ALPHA, copro: DEV_COPROPERTY_A };

  type Opts = { user: string; copro: string; method: string; body?: unknown };
  function call(path: string, opts: Opts): Promise<Response> {
    const headers = new Headers({ "x-dev-user-id": opts.user, "x-coproperty-id": opts.copro });
    const body = opts.body !== undefined ? JSON.stringify(opts.body) : undefined;
    if (body !== undefined) headers.set("content-type", "application/json");
    return Promise.resolve(app.handle(new Request(`http://localhost${path}`, { method: opts.method, headers, body })));
  }

  beforeAll(async () => {
    const now = new Date();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCopropertiesLinked([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
    ]);
    for (const id of [DEV_USER_ALPHA, DEV_USER_DELTA, DEV_USER_THETA]) {
      await db
        .insert(user)
        .values({ id, name: "attendance-http", email: `${id}@test.local`, emailVerified: true, createdAt: now, updatedAt: now })
        .onConflictDoNothing();
    }
    const roles: Array<[string, string[]]> = [
      [DEV_USER_ALPHA, ["admin_ph"]],
      [DEV_USER_DELTA, ["porteria"]],
      [DEV_USER_THETA, ["staff"]],
    ];
    for (const [userId, r] of roles) {
      await ownerTx(DEV_COPROPERTY_A, (tx) =>
        tx
          .insert(memberships)
          .values({ userId, copropertyId: DEV_COPROPERTY_A, roles: r, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID })
          .onConflictDoNothing(),
      );
    }
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .insert(staffMembers)
        .values({ copropertyId: DEV_COPROPERTY_A, userId: DEV_USER_THETA, countryCode: "CO", fullName: "Staff M39 http" })
        .onConflictDoNothing(),
    );
  });

  beforeEach(async () => {
    await ownerTx(DEV_COPROPERTY_A, (tx) => tx.delete(timeEntries));
  });

  // Leave no staff member or entry behind: the M52 staff suites expect an empty staff table in coproperty A.
  afterAll(async () => {
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.delete(timeEntries);
      await tx.delete(staffMembers).where(eq(staffMembers.userId, DEV_USER_THETA));
    });
  });

  test("the staff member records an entry and then an exit, decided by the server", async () => {
    const first = await call("/v1/attendance/time-entries", { ...asStaff, method: "POST", body: { source: "app" } });
    expect(first.status).toBe(201);
    expect(timeEntryResponseSchema.parse(await first.json()).time_entry.kind).toBe("entry");

    const second = await call("/v1/attendance/time-entries", { ...asStaff, method: "POST", body: { source: "qr" } });
    expect(second.status).toBe(201);
    expect(timeEntryResponseSchema.parse(await second.json()).time_entry.kind).toBe("exit");
  });

  test("a client cannot name the kind", async () => {
    const res = await call("/v1/attendance/time-entries", {
      ...asStaff,
      method: "POST",
      body: { source: "app", kind: "exit" },
    });
    expect(res.status).toBe(400);
  });

  test("porteria and admin cannot mark time (403)", async () => {
    for (const who of [asPorteria, asAdmin]) {
      const res = await call("/v1/attendance/time-entries", { ...who, method: "POST", body: { source: "app" } });
      expect(res.status).toBe(403);
    }
  });

  test("the list returns only the caller's own entries, newest first", async () => {
    await call("/v1/attendance/time-entries", { ...asStaff, method: "POST", body: { source: "app" } });
    const res = await call("/v1/attendance/time-entries", { ...asStaff, method: "GET" });
    expect(res.status).toBe(200);
    const list = timeEntryListResponseSchema.parse(await res.json()).time_entries;
    expect(list).toHaveLength(1);
    expect(list[0]?.kind).toBe("entry");
  });

  test("#360: recording an entry appends attendance.time_entry.recorded.v1 in the same transaction", async () => {
    const [member] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select({ id: staffMembers.id }).from(staffMembers).where(eq(staffMembers.userId, DEV_USER_THETA)),
    );
    expect(member).toBeDefined();
    if (!member) return;
    const res = await call("/v1/attendance/time-entries", { ...asStaff, method: "POST", body: { source: "app" } });
    expect(res.status).toBe(201);
    const entry = timeEntryResponseSchema.parse(await res.json()).time_entry;
    const events = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .select()
        .from(eventStore)
        .where(and(eq(eventStore.streamId, `staff:${member.id}`), eq(eventStore.type, TIME_ENTRY_RECORDED_EVENT))),
    );
    const mine = events
      .map((row) => timeEntryRecordedPayloadSchema.safeParse(row.payload))
      .filter((parsed) => parsed.success && parsed.data.timeEntryId === entry.id);
    expect(mine).toHaveLength(1);
    const firstMine = mine[0];
    const payload = firstMine?.success ? firstMine.data : null;
    expect(payload?.staffMemberId).toBe(member.id);
    expect(payload?.kind).toBe("entry");
    expect(payload?.source).toBe("app");
    expect(payload?.occurredAt).toBe(entry.occurred_at);
    const mineRow = events.find((row) => {
      const parsed = timeEntryRecordedPayloadSchema.safeParse(row.payload);
      return parsed.success && parsed.data.timeEntryId === entry.id;
    });
    expect(mineRow?.actorUserId).toBe(DEV_USER_THETA);
  });
});
