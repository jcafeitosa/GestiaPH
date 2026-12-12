/**
 * "A emitir" queue for the manual-dian provider (M13 FE). Pure state machine; no I/O.
 *
 * States: a_emitir -> registrada -> faturada. Deviations: contingencia (with a
 * reason), cancelada (discarded before the portal). A DIAN rejection sends the item
 * back to a_emitir with a reason and never marks the charge as billed (RN-5).
 * Billing needs the fiscal flag on AND the issuer habilitado (RN-6; habilitacion.ts).
 * Credit and debit notes follow the same flow as invoices.
 */
import { FiscalProviderError, type EmissionRecord, type PreInvoice } from "./provider.ts";

export type QueueState = "a_emitir" | "contingencia" | "registrada" | "faturada" | "cancelada";

export interface QueueItem {
  id: string;
  /** Issuer that owns the item; the queue is per issuer (isolated by tenant). */
  tenantId: string;
  issuerNit: string;
  state: QueueState;
  preInvoice: PreInvoice;
  record: EmissionRecord | null;
  /** Last reason recorded for contingency or rejection. */
  reason: string | null;
}

export type QueueEvent =
  | { type: "register"; record: EmissionRecord }
  | { type: "contingency"; reason: string }
  | { type: "reject"; reason: string }
  | { type: "bill"; fiscalFlagOn: boolean; habilitated: boolean }
  | { type: "cancel" };

const ALLOWED: Readonly<Record<QueueState, readonly QueueEvent["type"][]>> = {
  a_emitir: ["register", "contingency", "cancel"],
  contingencia: ["register", "reject", "cancel"],
  registrada: ["bill", "reject"],
  faturada: [],
  cancelada: [],
};

/** Applies one operator or system event. Throws on an illegal transition; returns a new item. */
export function transitionQueueItem(item: QueueItem, event: QueueEvent): QueueItem {
  if (!ALLOWED[item.state].includes(event.type)) {
    throw new FiscalProviderError(`event ${event.type} is not allowed in state ${item.state}`);
  }
  switch (event.type) {
    case "register":
      return { ...item, state: "registrada", record: event.record, reason: null };
    case "contingency": {
      if (event.reason.trim().length === 0) {
        throw new FiscalProviderError("contingency requires a reason");
      }
      return { ...item, state: "contingencia", reason: event.reason };
    }
    case "reject":
      // RN-5: a rejection returns to the queue; it never bills the charge.
      if (event.reason.trim().length === 0) {
        throw new FiscalProviderError("rejection requires a reason");
      }
      return { ...item, state: "a_emitir", record: null, reason: event.reason };
    case "bill": {
      if (!event.fiscalFlagOn) {
        throw new FiscalProviderError("fiscalFlagOff: production emission is disabled (RN-6)");
      }
      if (!event.habilitated) {
        throw new FiscalProviderError("notHabilitado: the issuer must be aceptado or habilitado in the portal");
      }
      if (item.record === null) {
        throw new FiscalProviderError("bill requires a registered emission (RN-5)");
      }
      return { ...item, state: "faturada", reason: null };
    }
    case "cancel":
      return { ...item, state: "cancelada", reason: null };
  }
}
