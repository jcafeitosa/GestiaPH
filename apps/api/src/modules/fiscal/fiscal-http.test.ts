// M13 fiscal queue over HTTP (createApp, dev auth headers, real Postgres). Needs TEST_DATABASE_URL.
// Covers review-findings #531 (the HTTP layer is wired to the persisted queue and the state machine) and
// #534 (a DIAN rejection marks the rejected consecutive anulada: it is never reused, the next invoice
// takes the next number, and the fixed "1" bug cannot come back).
import { beforeAll, describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { fiscalEmissionNumber, fiscalNumberingRange } from "../../db/schema.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_BETA,
  DEV_USER_IOTA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";
import { randomUUID } from "node:crypto";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

// Always 9 digits: an unpadded remainder can be shorter and fail the NIT rule (6 to 12 digits).
const NIT = `9${String(Date.now() % 100000000).padStart(8, "0")}`;
const PREFIX = `F${Date.now() % 1000}`;
const EMISOR = `${NIT}-${PREFIX}`;
const ISSUED_ON = "2026-12-01";

function tctx(copropertyId: string): TenantContext {
  return {
    userId: randomUUID(),
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    copropertyId,
    roles: ["accountant"],
  };
}

function call(
  method: string,
  path: string,
  userId: string,
  body?: unknown,
  copropertyId: string = DEV_COPROPERTY_A,
): Promise<Response> {
  const headers: Record<string, string> = {
    "x-coproperty-id": copropertyId,
    "x-dev-user-id": userId,
  };
  if (body !== undefined) headers["content-type"] = "application/json";
  return app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

function preInvoiceBody(overrides: Record<string, unknown> = {}) {
  return {
    documentType: "factura",
    issuerNit: NIT,
    issuerName: "Conjunto Residencial de Prueba",
    customerDocType: "CC",
    customerDocNumber: "1012345678",
    customerName: "Residente de prueba",
    currency: "COP",
    issueDate: ISSUED_ON,
    paymentMeans: "Transferencia bancaria",
    referencedDocument: null,
    lines: [
      { description: "Arriendo salón social", quantity: 1, unitCode: "EA", unitPriceMinor: "15000000", taxRateBps: 1900 },
    ],
    ...overrides,
  };
}

function record(consecutive: string) {
  return {
    prefix: PREFIX,
    consecutive,
    cufe: consecutive.padStart(96, "0"),
    xmlSha256: "a".repeat(64),
    pdfSha256: "b".repeat(64),
    issuedOn: ISSUED_ON,
    operatorUserId: DEV_USER_IOTA,
    contingency: false,
    contingencyReference: null,
  };
}

async function numberRow(consecutive: bigint) {
  return withTenantContext(tctx(DEV_COPROPERTY_A), async (tx) => {
    const [row] = await tx
      .select()
      .from(fiscalEmissionNumber)
      .where(
        and(
          eq(fiscalEmissionNumber.issuerNit, NIT),
          eq(fiscalEmissionNumber.prefix, PREFIX),
          eq(fiscalEmissionNumber.consecutive, consecutive),
        ),
      )
      .limit(1);
    return row;
  });
}

describe.skipIf(!DB_TESTS)("M13 fiscal queue over HTTP (#531, #534)", () => {
  let itemId = "";

  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
      { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
    ]);
    await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
      tx.insert(fiscalNumberingRange).values({
        copropertyId: DEV_COPROPERTY_A,
        issuerNit: NIT,
        prefix: PREFIX,
        rangeFrom: 1n,
        rangeTo: 1000n,
        validUntil: "2027-12-31",
      }),
    );
  });

  test("creates a queue item and lists it (money crosses as decimal strings)", async () => {
    const created = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila`, DEV_USER_IOTA, preInvoiceBody());
    expect(created.status).toBe(201);
    const body = (await created.json()) as {
      item: { id: string; state: string; preInvoice: { totalMinor: string; lines: Array<{ taxMinor: string }> } };
    };
    expect(body.item.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.item.state).toBe("a_emitir");
    expect(body.item.preInvoice.totalMinor).toBe("17850000");
    expect(body.item.preInvoice.lines[0]?.taxMinor).toBe("2850000");
    itemId = body.item.id;

    const list = await call("GET", `/v1/fiscal/emisores/${EMISOR}/fila`, DEV_USER_IOTA);
    expect(list.status).toBe(200);
    const listed = (await list.json()) as { items: Array<{ id: string }> };
    expect(listed.items.map((i) => i.id)).toContain(itemId);
  });

  test("accepts an integer number for money too", async () => {
    const body = preInvoiceBody({
      lines: [{ description: "Cuota", quantity: 1, unitCode: "EA", unitPriceMinor: 500000, taxRateBps: 0 }],
    });
    const created = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila`, DEV_USER_IOTA, body);
    expect(created.status).toBe(201);
    const parsed = (await created.json()) as { item: { preInvoice: { totalMinor: string } } };
    expect(parsed.item.preInvoice.totalMinor).toBe("500000");
  });

  test("a body for another issuer is refused", async () => {
    const created = await call(
      "POST",
      `/v1/fiscal/emisores/${EMISOR}/fila`,
      DEV_USER_IOTA,
      preInvoiceBody({ issuerNit: "800999999" }),
    );
    expect(created.status).toBe(400);
    expect(await created.json()).toMatchObject({ error: "validation_failed" });
  });

  test("notes 403 for a role outside the fiscal matrix", async () => {
    const res = await call("GET", `/v1/fiscal/emisores/${EMISOR}/fila`, DEV_USER_ZETA);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("registers the emission record and marks the item registrada", async () => {
    const res = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${itemId}/registro`, DEV_USER_IOTA, {
      record: record("10"),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { item: { state: string; record: { consecutive: string } | null } };
    expect(body.item.state).toBe("registrada");
    expect(body.item.record?.consecutive).toBe("10");
    expect((await numberRow(10n))?.state).toBe("registrada");
  });

  test("cannot register the same consecutive again (no reuse, #532)", async () => {
    const created = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila`, DEV_USER_IOTA, preInvoiceBody());
    const { item } = (await created.json()) as { item: { id: string } };
    const res = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${item.id}/registro`, DEV_USER_IOTA, {
      record: record("10"),
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "conflict" });
  });

  test("cannot register outside the numbering range", async () => {
    const created = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila`, DEV_USER_IOTA, preInvoiceBody());
    const { item } = (await created.json()) as { item: { id: string } };
    const res = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${item.id}/registro`, DEV_USER_IOTA, {
      record: record("5000"),
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "provider_rejected" });
  });

  test("billing needs the fiscal flag and the issuer habilitado (RN-6)", async () => {
    const off = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${itemId}/faturar`, DEV_USER_IOTA, {
      fiscalFlagOn: false,
      habilitated: true,
    });
    expect(off.status).toBe(409);
    expect(await off.json()).toMatchObject({ error: "fiscal_flag_off" });

    const notHabilitated = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${itemId}/faturar`, DEV_USER_IOTA, {
      fiscalFlagOn: true,
      habilitated: false,
    });
    expect(notHabilitated.status).toBe(409);
    expect(await notHabilitated.json()).toMatchObject({ error: "provider_rejected" });
  });

  test("bills a registered item (faturada is terminal)", async () => {
    const res = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${itemId}/faturar`, DEV_USER_IOTA, {
      fiscalFlagOn: true,
      habilitated: true,
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { item: { state: string } }).item.state).toBe("faturada");

    const again = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${itemId}/event`, DEV_USER_IOTA, {
      type: "cancel",
    });
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ error: "invalid_transition" });
  });

  test("the list filters by state", async () => {
    const billed = await call("GET", `/v1/fiscal/emisores/${EMISOR}/fila?state=faturada`, DEV_USER_IOTA);
    expect(billed.status).toBe(200);
    expect(((await billed.json()) as { items: Array<{ id: string }> }).items.map((i) => i.id)).toContain(itemId);

    const pending = await call("GET", `/v1/fiscal/emisores/${EMISOR}/fila?state=a_emitir`, DEV_USER_IOTA);
    expect(pending.status).toBe(200);
    expect(((await pending.json()) as { items: Array<{ id: string }> }).items.map((i) => i.id)).not.toContain(itemId);

    const invalid = await call("GET", `/v1/fiscal/emisores/${EMISOR}/fila?state=nope`, DEV_USER_IOTA);
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ error: "validation_failed" });
  });

  test("the event route never registers or bills (those routes own the numbering checks)", async () => {
    const created = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila`, DEV_USER_IOTA, preInvoiceBody());
    const { item } = (await created.json()) as { item: { id: string } };

    const viaRegister = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${item.id}/event`, DEV_USER_IOTA, {
      type: "register",
      record: record("30"),
    });
    expect(viaRegister.status).toBe(400);
    expect(await viaRegister.json()).toMatchObject({ error: "validation_failed" });

    const viaBill = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${item.id}/event`, DEV_USER_IOTA, {
      type: "bill",
      fiscalFlagOn: true,
      habilitated: true,
    });
    expect(viaBill.status).toBe(400);
    expect(await viaBill.json()).toMatchObject({ error: "validation_failed" });

    // The refused attempts changed nothing: no number was consumed for the item.
    expect(await numberRow(30n)).toBeUndefined();
  });

  test("a rejection voids the rejected consecutive, never reuses it, and the next invoice takes the next number (#534)", async () => {
    const created = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila`, DEV_USER_IOTA, preInvoiceBody());
    const { item } = (await created.json()) as { item: { id: string } };

    expect(
      (
        await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${item.id}/registro`, DEV_USER_IOTA, {
          record: record("20"),
        })
      ).status,
    ).toBe(200);

    const rejected = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${item.id}/event`, DEV_USER_IOTA, {
      type: "reject",
      reason: "Número duplicado en la DIAN",
    });
    expect(rejected.status).toBe(200);
    const rejectedBody = (await rejected.json()) as {
      item: { state: string; record: unknown; anuladas: Array<{ prefix: string; consecutive: string; reason: string }> };
    };
    expect(rejectedBody.item.state).toBe("a_emitir");
    expect(rejectedBody.item.record).toBeNull();
    expect(rejectedBody.item.anuladas).toEqual([
      { prefix: PREFIX, consecutive: "20", reason: "Número duplicado en la DIAN" },
    ]);

    // The database keeps the rejected number consumed, with the DIAN reason...
    const voided = await numberRow(20n);
    expect(voided?.state).toBe("anulada");
    expect(voided?.reason).toBe("Número duplicado en la DIAN");
    // ...and the old bug (always voiding the fixed consecutive "1") cannot come back.
    expect(await numberRow(1n)).toBeUndefined();

    // ...so registering it again is a conflict.
    const reused = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${item.id}/registro`, DEV_USER_IOTA, {
      record: record("20"),
    });
    expect(reused.status).toBe(409);
    expect(await reused.json()).toMatchObject({ error: "conflict" });

    // The corrected invoice takes the next number and can be billed.
    const next = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${item.id}/registro`, DEV_USER_IOTA, {
      record: record("21"),
    });
    expect(next.status).toBe(200);
    const billed = await call("POST", `/v1/fiscal/emisores/${EMISOR}/fila/${item.id}/faturar`, DEV_USER_IOTA, {
      fiscalFlagOn: true,
      habilitated: true,
    });
    expect(billed.status).toBe(200);
    expect(((await billed.json()) as { item: { state: string } }).item.state).toBe("faturada");
  });

  test("another coproperty cannot see or change the item (#533)", async () => {
    const list = await call("GET", `/v1/fiscal/emisores/${EMISOR}/fila`, DEV_USER_BETA, undefined, DEV_COPROPERTY_B);
    expect(list.status).toBe(200);
    expect(((await list.json()) as { items: unknown[] }).items).toHaveLength(0);

    const event = await call(
      "POST",
      `/v1/fiscal/emisores/${EMISOR}/fila/${itemId}/event`,
      DEV_USER_BETA,
      { type: "cancel" },
      DEV_COPROPERTY_B,
    );
    expect(event.status).toBe(404);
    expect(await event.json()).toMatchObject({ error: "not_found" });
  });
});
