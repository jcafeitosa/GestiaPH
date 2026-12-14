// Walk-in entry on visitor_log (M3, RN-1, RN-6). The document number is sealed at rest (CISO review item 2). Needs
// TEST_DATABASE_URL and the migrations (0124), with no manual grant.
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { visitorLog } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_DELTA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { resetOperationsFixtures } from "./fixture-store.ts";
import { listVisitors } from "./store.ts";
import { openWalkInDocumentNumber, registerWalkIn } from "./porteria-store.ts";
import { DocumentKeyUnavailableError } from "./visitor-document-crypto.ts";

const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_DELTA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.PORTERIA],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);
const DOC = "1020304050";

const app = createApp();

function postWalkIn(body: unknown): Request {
  return new Request("http://localhost/v1/porteria/visits", {
    method: "POST",
    headers: {
      "x-coproperty-id": DEV_COPROPERTY_A,
      "x-dev-user-id": DEV_USER_DELTA,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

beforeEach(async () => {
  resetDevTenantStore();
  await resetOperationsFixtures();
});

describe("walk-in entry on visitor_log", () => {
  test("a walk-in is stored with a trimmed name, an entry instant and a sealed document number", async () => {
    const now = new Date();
    const { row, replayed } = await registerWalkIn(ctxA, {
      visitorName: "  Ana Pérez  ",
      documentType: "CC",
      documentNumber: DOC,
      clientEventId: null,
      now,
    });
    expect(replayed).toBe(false);
    expect(row.id).toMatch(/^vis-/);
    expect(row.visitor_name).toBe("Ana Pérez");
    expect(new Date(row.checked_in_at).getTime()).toBe(now.getTime());
    expect((await listVisitors(ctxA)).map((v) => v.id)).toContain(row.id);

    const [stored] = await withTenantContext(ctxA, (tx) =>
      tx.execute<{ enc: Buffer; doc_type: string }>(
        sql`select document_number_enc as enc, document_type as doc_type from visitor_log where id = ${row.id}`,
      ),
    );
    expect(stored?.doc_type).toBe("CC");
    expect(Buffer.from(stored?.enc ?? "").toString("utf8")).not.toContain(DOC);
    expect(await openWalkInDocumentNumber(ctxA, row.id)).toBe(DOC);
  });

  test("the document is normalised, sealed with a stored key id, and the blind index is the same for two spellings", async () => {
    const { row } = await registerWalkIn(ctxA, {
      visitorName: "Normalizada",
      documentType: "CC",
      documentNumber: "1.020-304 050",
      clientEventId: null,
    });
    expect(await openWalkInDocumentNumber(ctxA, row.id)).toBe(DOC);
    const [stored] = await withTenantContext(ctxA, (tx) =>
      tx.execute<{ enc: Buffer; key_id: string; key_version: number; blind: Buffer }>(
        sql`select document_number_enc as enc, document_number_key_id as key_id,
                   document_number_key_version as key_version, document_blind_index as blind
              from visitor_log where id = ${row.id}`,
      ),
    );
    expect(stored?.key_id).toMatch(/^[0-9a-f]{16}$/);
    expect(stored?.key_version).toBe(1);
    // The envelope names the same key id the row records (format v1: version byte, length, key id).
    expect(Buffer.from(stored?.enc ?? "").subarray(2, 18).toString("ascii")).toBe(stored?.key_id);
    const { row: spelledOut } = await registerWalkIn(ctxA, {
      visitorName: "Otra escritura",
      documentType: "CC",
      documentNumber: DOC,
      clientEventId: null,
    });
    const [other] = await withTenantContext(ctxA, (tx) =>
      tx.execute<{ blind: Buffer }>(sql`select document_blind_index as blind from visitor_log where id = ${spelledOut.id}`),
    );
    expect(Buffer.from(other?.blind ?? "").equals(Buffer.from(stored?.blind ?? ""))).toBe(true);
  });

  test("a repeated client_event_id returns the original entry and writes nothing (RN-6)", async () => {
    const UUID_1 = randomUUID();
    const first = await registerWalkIn(ctxA, {
      visitorName: "Ana",
      documentType: "CC",
      documentNumber: DOC,
      clientEventId: UUID_1,
    });
    const second = await registerWalkIn(ctxA, {
      visitorName: "Ana",
      documentType: "CC",
      documentNumber: DOC,
      clientEventId: UUID_1,
    });
    expect(second.replayed).toBe(true);
    expect(second.row.id).toBe(first.row.id);
    const count = await withTenantContext(ctxA, (tx) =>
      tx.execute<{ n: number }>(sql`select count(*)::int as n from visitor_log where client_event_id = ${UUID_1}`),
    );
    expect(count[0]?.n).toBe(1);
  });

  test("POST /v1/porteria/visits answers 201, then 200 with the same visit for a replayed client_event_id", async () => {
    const body = { visitor_name: "Ana", document_number: DOC, client_event_id: randomUUID() };
    const created = await app.handle(postWalkIn(body));
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as { visit: { id: string } };

    const replay = await app.handle(postWalkIn(body));
    expect(replay.status).toBe(200);
    const replayBody = (await replay.json()) as { visit: { id: string; status: string; kind: string } };
    expect(replayBody.visit.id).toBe(createdBody.visit.id);
    expect(replayBody.visit).toMatchObject({ kind: "walk_in", status: "checked_in" });
  });

  test("POST answers 201 with the walk-in shape and never echoes the document", async () => {
    const res = await app.handle(postWalkIn({ visitor_name: "Ana", document_number: DOC }));
    expect(res.status).toBe(201);
    const text = await res.text();
    expect(JSON.parse(text).visit).toMatchObject({ kind: "walk_in", status: "checked_in", visitor_name: "Ana" });
    expect(text).not.toContain(DOC);
  });

  test("without the document master key the walk-in is refused with 503 and nothing is stored", async () => {
    const saved = process.env.PORTERIA_DOC_MASTER_KEY;
    delete process.env.PORTERIA_DOC_MASTER_KEY;
    try {
      const before = await visitorCount(ctxA);
      const res = await app.handle(postWalkIn({ visitor_name: "Ana", document_number: DOC }));
      expect(res.status).toBe(503);
      expect(await res.json()).toMatchObject({ error: "document_storage_unavailable" });
      expect(await visitorCount(ctxA)).toBe(before);
      await expect(
        registerWalkIn(ctxA, { visitorName: "Ana", documentType: "CC", documentNumber: DOC, clientEventId: null }),
      ).rejects.toBeInstanceOf(DocumentKeyUnavailableError);
    } finally {
      if (saved === undefined) delete process.env.PORTERIA_DOC_MASTER_KEY;
      else process.env.PORTERIA_DOC_MASTER_KEY = saved;
    }
  });

  test("coproperty B does not list or read a walk-in registered under A", async () => {
    const { row } = await registerWalkIn(ctxA, { visitorName: "Luis Gómez", documentType: "CC", documentNumber: DOC, clientEventId: null });
    expect((await listVisitors(ctxB)).map((v) => v.id)).not.toContain(row.id);
    const raw = await withTenantContext(ctxB, (tx) => tx.execute(sql`select id from visitor_log where id = ${row.id}`));
    expect(raw).toHaveLength(0);
    expect(await openWalkInDocumentNumber(ctxB, row.id)).toBeNull();
  });

  test("coproperty B cannot insert a visitor row carrying A's coproperty_id (RLS WITH CHECK)", async () => {
    const err = await withTenantContext(ctxB, (tx) =>
      tx.insert(visitorLog).values({
        id: "vis-cross",
        copropertyId: DEV_COPROPERTY_A,
        visitorName: "Intruso",
        checkedInAt: new Date(),
      }),
    ).then(
      () => null,
      (e: unknown) => e,
    );
    expect(err).not.toBeNull();
    expect(`${String(err)} ${String((err as Error).cause ?? "")}`).toMatch(/row-level security|permission denied/i);
    const rows = await db.execute(sql`select id from visitor_log where id = 'vis-cross'`);
    expect(rows).toHaveLength(0);
  });
});

async function visitorCount(ctx: TenantContext): Promise<number> {
  const rows = await withTenantContext(ctx, (tx) => tx.execute<{ n: number }>(sql`select count(*)::int as n from visitor_log`));
  return rows[0]?.n ?? 0;
}
