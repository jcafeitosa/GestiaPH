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
  /**
   * Consecutives the DIAN rejected. They stay consumed (decision #534: no reuse) and are marked
   * "anulada" with the DIAN reason in the audit trail; the corrected invoice takes the next number.
   */
  anuladas: readonly VoidedNumber[];
}

export interface VoidedNumber {
  prefix: string;
  consecutive: string;
  reason: string;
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
function transitionQueueItem(item: QueueItem, event: QueueEvent): QueueItem {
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
      return {
        ...item,
        state: "a_emitir",
        record: null,
        reason: event.reason,
        anuladas:
          item.record === null
            ? item.anuladas
            : [...item.anuladas, { prefix: item.record.prefix, consecutive: item.record.consecutive, reason: event.reason }],
      };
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

/**
 * Tenant-checked entry point (review-findings #533). An item is only changed by the coproperty that owns it;
 * a mismatch is refused before any state is computed. Production code calls this, not transitionQueueItem.
 */
export function applyQueueEvent(item: QueueItem, event: QueueEvent, tenantId: string): QueueItem {
  if (tenantId.trim().length === 0) throw new FiscalProviderError("tenantId is required");
  if (item.tenantId !== tenantId) throw new FiscalProviderError("queue item belongs to another tenant");
  return transitionQueueItem(item, event);
}

/** Creates a fresh queue item in a_emitir state for a given pre-invoice. */
export function newQueueItem(input: { tenantId: string; issuerNit: string; preInvoice: PreInvoice }): QueueItem {
  return {
    id: crypto.randomUUID(),
    tenantId: input.tenantId,
    issuerNit: input.issuerNit,
    state: "a_emitir",
    preInvoice: input.preInvoice,
    record: null,
    reason: null,
    anuladas: [],
  };
}
