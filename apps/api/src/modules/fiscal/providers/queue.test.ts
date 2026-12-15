import { describe, expect, test } from "bun:test";
import { FiscalProviderError, type EmissionRecord } from "./provider.ts";
import { buildPreInvoice } from "./manual-dian.ts";
import { applyQueueEvent, type QueueItem } from "./queue.ts";

// Tests go through the tenant-checked path (applyQueueEvent), like production code.
const transitionQueueItem = (item: QueueItem, event: Parameters<typeof applyQueueEvent>[1]) =>
  applyQueueEvent(item, event, item.tenantId);

const pre = buildPreInvoice({
  documentType: "factura",
  issuerNit: "900123456",
  issuerName: "Condominio Torres del Parque",
  customerDocType: "CC",
  customerDocNumber: "1012345678",
  customerName: "Residente",
  currency: "COP",
  issueDate: "2026-12-11",
  paymentMeans: "Transferencia bancaria",
  referencedDocument: null,
  lines: [{ description: "Arriendo salón social", quantity: 1, unitCode: "EA", unitPriceMinor: 10_000_000n, taxRateBps: 1900 }],
});

const record: EmissionRecord = {
  prefix: "CPT",
  consecutive: "12",
  cufe: "d".repeat(96),
  xmlSha256: "e".repeat(64),
  pdfSha256: "f".repeat(64),
  issuedOn: "2026-12-11",
  operatorUserId: "op-7",
  contingency: false,
  contingencyReference: null,
};

const ready = { fiscalFlagOn: true, habilitated: true } as const;

function newItem(): QueueItem {
  return {
    id: "q-1",
    tenantId: "copropiedad-A",
    issuerNit: "900123456",
    state: "a_emitir",
    anuladas: [],
    preInvoice: pre,
    record: null,
    reason: null,
  };
}

describe("queue: happy path a_emitir -> registrada -> faturada", () => {
  test("only a registered emission can be billed, with flag on and issuer habilitado", () => {
    const registered = transitionQueueItem(newItem(), { type: "register", record });
    expect(registered.state).toBe("registrada");
    const billed = transitionQueueItem(registered, { type: "bill", ...ready });
    expect(billed.state).toBe("faturada");
  });

  test("faturada is terminal", () => {
    const billed = transitionQueueItem(transitionQueueItem(newItem(), { type: "register", record }), {
      type: "bill",
      ...ready,
    });
    expect(() => transitionQueueItem(billed, { type: "cancel" })).toThrow(FiscalProviderError);
    expect(() => transitionQueueItem(billed, { type: "reject", reason: "x" })).toThrow(FiscalProviderError);
  });
});

describe("RN-5: no billing without a record", () => {
  test("bill from a_emitir is refused", () => {
    expect(() => transitionQueueItem(newItem(), { type: "bill", ...ready })).toThrow(FiscalProviderError);
  });

  test("bill from contingencia is refused", () => {
    const contingency = transitionQueueItem(newItem(), { type: "contingency", reason: "Caída del portal DIAN" });
    expect(() => transitionQueueItem(contingency, { type: "bill", ...ready })).toThrow(FiscalProviderError);
  });
});

describe("RN-6 and habilitation: production is locked", () => {
  test("flag off blocks billing even with a record", () => {
    const registered = transitionQueueItem(newItem(), { type: "register", record });
    expect(() =>
      transitionQueueItem(registered, { type: "bill", fiscalFlagOn: false, habilitated: true }),
    ).toThrow(/fiscalFlagOff/);
  });

  test("an issuer not habilitado cannot bill even with the flag on", () => {
    const registered = transitionQueueItem(newItem(), { type: "register", record });
    expect(() =>
      transitionQueueItem(registered, { type: "bill", fiscalFlagOn: true, habilitated: false }),
    ).toThrow(/notHabilitado/);
  });
});

describe("rejection returns to the queue and never bills", () => {
  test("registrada -> reject -> a_emitir, record cleared, reason kept", () => {
    const registered = transitionQueueItem(newItem(), { type: "register", record });
    const back = transitionQueueItem(registered, { type: "reject", reason: "Número duplicado" });
    expect(back.state).toBe("a_emitir");
    expect(back.record).toBeNull();
    expect(back.reason).toBe("Número duplicado");
  });

  test("reject requires a reason", () => {
    const registered = transitionQueueItem(newItem(), { type: "register", record });
    expect(() => transitionQueueItem(registered, { type: "reject", reason: " " })).toThrow(FiscalProviderError);
  });
});

describe("contingency and cancel", () => {
  test("contingency requires a reason", () => {
    expect(() => transitionQueueItem(newItem(), { type: "contingency", reason: "" })).toThrow(FiscalProviderError);
  });

  test("contingencia can be registered later with its paper reference", () => {
    const contingency = transitionQueueItem(newItem(), { type: "contingency", reason: "Caída del portal DIAN" });
    expect(contingency.state).toBe("contingencia");
    const registered = transitionQueueItem(contingency, {
      type: "register",
      record: {
        ...record,
        contingency: true,
        contingencyReference: { prefix: "TAL", consecutive: "77", issuedOn: "2026-12-10", cufe: "c".repeat(96) },
      },
    });
    expect(registered.state).toBe("registrada");
  });

  test("cancel discards a pre-invoice only before registration", () => {
    expect(transitionQueueItem(newItem(), { type: "cancel" }).state).toBe("cancelada");
    const registered = transitionQueueItem(newItem(), { type: "register", record });
    expect(() => transitionQueueItem(registered, { type: "cancel" })).toThrow(FiscalProviderError);
  });
});

describe("credit and debit notes follow the same manual flow", () => {
  test("a credit note goes a_emitir -> registrada -> faturada with a CUDE in the record", () => {
    const note = buildPreInvoice({
      documentType: "nota_credito",
      issuerNit: "900123456",
      issuerName: "Condominio Torres del Parque",
      customerDocType: "CC",
      customerDocNumber: "1012345678",
      customerName: "Residente",
      currency: "COP",
      issueDate: "2026-12-11",
      paymentMeans: "Transferencia bancaria",
      referencedDocument: { prefix: "CPT", consecutive: "11", cufe: "c".repeat(96), issuedOn: "2026-12-01" },
      lines: [{ description: "Anulación arriendo", quantity: 1, unitCode: "EA", unitPriceMinor: 10_000_000n, taxRateBps: 1900 }],
    });
    const item: QueueItem = { ...newItem(), id: "q-note", preInvoice: note };
    const registered = transitionQueueItem(item, { type: "register", record: { ...record, consecutive: "13" } });
    expect(transitionQueueItem(registered, { type: "bill", ...ready }).state).toBe("faturada");
  });
});

describe("tenant isolation of the queue (#533)", () => {
  test("applyQueueEvent refuses an event from another coproperty", () => {
    expect(() => applyQueueEvent(newItem(), { type: "cancel" }, "copropiedad-B")).toThrow(FiscalProviderError);
  });

  test("applyQueueEvent applies the event for the owning coproperty", () => {
    expect(applyQueueEvent(newItem(), { type: "cancel" }, "copropiedad-A").state).toBe("cancelada");
  });

  test("applyQueueEvent refuses an empty tenant", () => {
    expect(() => applyQueueEvent(newItem(), { type: "cancel" }, " ")).toThrow(FiscalProviderError);
  });
});

describe("a rejected number is kept as anulada, never reused (#534)", () => {
  test("reject records the DIAN reason on the consumed consecutive", () => {
    const registered = transitionQueueItem(newItem(), { type: "register", record });
    const back = transitionQueueItem(registered, { type: "reject", reason: "Número duplicado" });
    expect(back.anuladas).toEqual([{ prefix: record.prefix, consecutive: record.consecutive, reason: "Número duplicado" }]);
  });

  test("a reject from a_emitir voids nothing", () => {
    const contingency = transitionQueueItem(newItem(), { type: "contingency", reason: "Caída del portal DIAN" });
    const back = transitionQueueItem(contingency, { type: "reject", reason: "x" });
    expect(back.anuladas).toEqual([]);
  });
});
