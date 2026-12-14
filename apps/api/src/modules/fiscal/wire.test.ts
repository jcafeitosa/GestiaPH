// Wire codec of the fiscal queue: money crosses JSON as decimal strings and comes back as bigint.
import { describe, expect, test } from "bun:test";
import { buildPreInvoice } from "./providers/manual-dian.ts";
import type { QueueItem } from "./providers/queue.ts";
import { preInvoiceFromWire, preInvoiceToWire, queueItemToWire } from "./wire.ts";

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
  lines: [
    { description: "Arriendo salón social", quantity: 2, unitCode: "EA", unitPriceMinor: 10_000_000n, taxRateBps: 1900 },
    { description: "Cuota extraordinaria", quantity: 1, unitCode: "EA", unitPriceMinor: 500_000n, taxRateBps: 0 },
  ],
});

describe("fiscal wire codec", () => {
  test("pre-invoice money becomes decimal strings and round-trips to bigint", () => {
    const wire = preInvoiceToWire(pre);
    expect(wire.subtotalMinor).toBe("20500000");
    expect(wire.taxMinor).toBe("3800000");
    expect(wire.totalMinor).toBe("24300000");
    expect(wire.lines[0]?.unitPriceMinor).toBe("10000000");
    expect(wire.lines[0]?.baseMinor).toBe("20000000");
    expect(wire.lines[0]?.taxMinor).toBe("3800000");

    const back = preInvoiceFromWire(wire);
    expect(back.lines[0]?.unitPriceMinor).toBe(10_000_000n);
    expect(back.lines[0]?.baseMinor).toBe(20_000_000n);
    expect(back.subtotalMinor).toBe(20_500_000n);
    expect(back.taxMinor).toBe(3_800_000n);
    expect(back.totalMinor).toBe(24_300_000n);
    expect(back.portalChecklist).toEqual(pre.portalChecklist);
  });

  test("the wire pre-invoice is JSON-serializable (no bigint left)", () => {
    expect(() => JSON.stringify(preInvoiceToWire(pre))).not.toThrow();
  });

  test("queue item keeps state, record, reason and anuladas", () => {
    const item: QueueItem = {
      id: "6d98171e-5f9e-42c6-8cc4-833646db647b",
      tenantId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      issuerNit: "900123456",
      state: "a_emitir",
      preInvoice: pre,
      record: null,
      reason: "Número duplicado",
      anuladas: [{ prefix: "FE", consecutive: "12", reason: "Número duplicado" }],
    };
    const wire = queueItemToWire(item);
    expect(wire.state).toBe("a_emitir");
    expect(wire.reason).toBe("Número duplicado");
    expect(wire.anuladas).toEqual([{ prefix: "FE", consecutive: "12", reason: "Número duplicado" }]);
    expect(wire.preInvoice.totalMinor).toBe("24300000");
    expect(() => JSON.stringify(wire)).not.toThrow();
  });
});
