/**
 * Habilitation state per issuer (M13 FE). Pure; no I/O.
 *
 * The DIAN free invoicer requires, before production (F1 pp. 2, 3, 5, 6, 34):
 *  - the issuer registered in the RUT (for OFE users);
 *  - the "Solución Gratuita" associated as the operating mode for factura electrónica de venta;
 *  - the test set passed: two facturas, one nota débito and one nota crédito, in the habilitación environment.
 * The portal then shows "Aceptado" or "Habilitado", and only then may production documents be issued (F1 p. 34).
 * Test documents have no legal value (F1 pp. 2, 12, 28).
 *
 * Production stays locked until the issuer is habilitado (CEO, 2026-12-11).
 */
import { assertCalendarDate } from "./manual-dian.ts";
import { FiscalProviderError } from "./provider.ts";

/** Status as the operator reads it from the portal. */
export type PortalStatus = "pendiente" | "en_pruebas" | "aceptado" | "habilitado";

export interface TestSetCount {
  invoices: number;
  debitNotes: number;
  creditNotes: number;
}

export interface HabilitationRecord {
  rutRegistered: boolean;
  freeSolutionAssociated: boolean;
  testSet: TestSetCount;
  portalStatus: PortalStatus;
  recordedBy: string;
  recordedOn: string;
}

/** Minimum test set from F1 p. 2. */
export const REQUIRED_TEST_SET: Readonly<TestSetCount> = { invoices: 2, debitNotes: 1, creditNotes: 1 };

const PORTAL_STATUSES: readonly PortalStatus[] = ["pendiente", "en_pruebas", "aceptado", "habilitado"];

export function testSetComplete(testSet: TestSetCount): boolean {
  return (
    testSet.invoices >= REQUIRED_TEST_SET.invoices &&
    testSet.debitNotes >= REQUIRED_TEST_SET.debitNotes &&
    testSet.creditNotes >= REQUIRED_TEST_SET.creditNotes
  );
}

export function assertHabilitationRecord(record: HabilitationRecord): HabilitationRecord {
  if (!PORTAL_STATUSES.includes(record.portalStatus)) {
    throw new FiscalProviderError("portalStatus must be pendiente, en_pruebas, aceptado or habilitado");
  }
  for (const [key, value] of Object.entries(record.testSet)) {
    if (!Number.isInteger(value) || value < 0) {
      throw new FiscalProviderError(`testSet.${key} must be a non-negative integer`);
    }
  }
  if (record.recordedBy.trim().length === 0) throw new FiscalProviderError("recordedBy is required");
  assertCalendarDate(record.recordedOn, "recordedOn");
  return record;
}

/**
 * True only when production may be used: RUT and free solution in place, the portal
 * shows aceptado or habilitado, and the test set is complete. Missing record = false.
 */
export function canUseProduction(record: HabilitationRecord | null): boolean {
  if (record === null) return false;
  if (!record.rutRegistered || !record.freeSolutionAssociated) return false;
  if (record.portalStatus !== "aceptado" && record.portalStatus !== "habilitado") return false;
  return testSetComplete(record.testSet);
}
