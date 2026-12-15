/**
 * Proveedores (M24) domain core: pure functions, no I/O, no provider vocabulary.
 *
 * Money and quantities are integer bigint values, never float (M24 RN-6).
 * Thresholds, tax-id types, tolerances and mandatory-document rules are inputs
 * supplied by the country pack or the coproperty, never constants of this file
 * (M24 "Separação Colômbia vs reaproveitável").
 *
 * Decision markers:
 * - [DECIDIDO-CEO 2026-12-10, revogável]: the spec gives a recommendation; it is
 *   followed here.
 * - [PROVISÓRIO, decisão pendente]: the spec leaves the point open; the rule written here is a
 *   provisional default and must be decided before the migration.
 * - [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]: legal point; no number or
 *   rule is invented for it.
 */

export type MoneyMinor = bigint;

export class ProveedoresRuleError extends Error {
  readonly code: ProveedoresErrorCode;

  constructor(code: ProveedoresErrorCode, message: string) {
    super(message);
    this.name = "ProveedoresRuleError";
    this.code = code;
  }
}

export type ProveedoresErrorCode =
  | "INVALID_INPUT"
  | "INVALID_TRANSITION"
  | "REASON_REQUIRED"
  | "UNBLOCK_REASON_REQUIRED"
  | "QUANTITY_EXCEEDS_ORDERED"
  | "INVALID_THRESHOLDS"
  | "TAX_ID_TYPE_NOT_ALLOWED"
  | "APPROVER_NOT_AUTHORIZED";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const CURRENCY_CODE = /^[A-Z]{3}$/;
const TAX_ID = /^[A-Za-z0-9.-]+$/;
const BPS_DENOMINATOR = 10_000n;

/** Parses YYYY-MM-DD and rejects calendar-invalid dates such as 2026-02-31. */
export function parseIsoDate(value: string): number {
  const match = ISO_DATE.exec(value);
  if (!match) {
    throw new ProveedoresRuleError("INVALID_INPUT", `invalid date: ${value}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new ProveedoresRuleError("INVALID_INPUT", `invalid date: ${value}`);
  }
  return ms;
}

function assertBigint(value: unknown, label: string): asserts value is bigint {
  if (typeof value !== "bigint") {
    throw new ProveedoresRuleError("INVALID_INPUT", `${label} must be a bigint`);
  }
}

function assertPositive(value: unknown, label: string): asserts value is bigint {
  assertBigint(value, label);
  if (value <= 0n) {
    throw new ProveedoresRuleError("INVALID_INPUT", `${label} must be > 0`);
  }
}

function assertNonNegative(value: unknown, label: string): asserts value is bigint {
  assertBigint(value, label);
  if (value < 0n) {
    throw new ProveedoresRuleError("INVALID_INPUT", `${label} must be >= 0`);
  }
}

function assertCurrencyCode(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || !CURRENCY_CODE.test(value)) {
    throw new ProveedoresRuleError("INVALID_INPUT", `${label} must be an ISO 4217 style code`);
  }
}

function isOneOf<T extends string>(values: readonly T[], value: string): value is T {
  return (values as readonly string[]).includes(value);
}

// ---------------------------------------------------------------------------
// Vendor onboarding and status
// ---------------------------------------------------------------------------

export const VENDOR_STATUS = {
  DRAFT: "draft",
  PENDING_REVIEW: "pending_review",
  ACTIVE: "active",
  SUSPENDED: "suspended",
  BLOCKED: "blocked",
} as const;
export type VendorStatus = (typeof VENDOR_STATUS)[keyof typeof VENDOR_STATUS];

/**
 * [DECIDIDO-CEO 2026-12-10, revogável] Spec §5 lists only `activo`, `suspendido`, `bloqueado` for the
 * persisted enum. `draft` and `pending_review` come from the onboarding flow
 * requested for this module and have no spec value yet. Reconcile before M24-2.
 */
const VENDOR_STATUSES: readonly VendorStatus[] = Object.values(VENDOR_STATUS);

const VENDOR_TRANSITIONS: Readonly<Record<VendorStatus, readonly VendorStatus[]>> = {
  draft: ["pending_review"],
  pending_review: ["active", "draft"],
  active: ["suspended", "blocked"],
  suspended: ["active", "blocked"],
  // [DECIDIDO-CEO 2026-12-11, revogável] blocked -> active is the only exit from blocked. It is not in this table:
  // it runs only through planVendorUnblock (role admin_ph, mandatory reason), never through planVendorStatusChange.
  blocked: [],
};

/** Maximum length of the reason written with an unblock (CEO 2026-12-11). */
export const UNBLOCK_REASON_MAX_LENGTH = 500;

/** RN-9: suspension and blocking require a reason and produce an audited event. */
const VENDOR_STATUSES_REQUIRING_REASON: readonly VendorStatus[] = ["suspended", "blocked"];

export interface VendorStatusChange {
  status: VendorStatus;
  /** Trimmed reason, or null when the target status does not require one. */
  reason: string | null;
}

/** Validates a vendor status change (RN-9) and returns the normalized result. */
export function planVendorStatusChange(input: {
  from: string;
  to: string;
  reason: string | null | undefined;
}): VendorStatusChange {
  if (!isOneOf(VENDOR_STATUSES, input.from) || !isOneOf(VENDOR_STATUSES, input.to)) {
    throw new ProveedoresRuleError("INVALID_INPUT", "unknown vendor status");
  }
  const from = input.from;
  const to = input.to;
  if (from === VENDOR_STATUS.BLOCKED) {
    // The only exit from blocked is the unblock route (planVendorUnblock), which carries the role and reason rules.
    throw new ProveedoresRuleError("INVALID_TRANSITION", "a blocked vendor leaves blocked only through unblock");
  }
  if (!VENDOR_TRANSITIONS[from].includes(to)) {
    throw new ProveedoresRuleError("INVALID_TRANSITION", `vendor ${from} -> ${to} not allowed`);
  }
  if (VENDOR_STATUSES_REQUIRING_REASON.includes(to)) {
    const reason = (input.reason ?? "").trim();
    if (reason.length === 0) {
      throw new ProveedoresRuleError("REASON_REQUIRED", `a reason is required to set ${to}`);
    }
    return { status: to, reason };
  }
  return { status: to, reason: null };
}

export interface VendorUnblockPlan {
  status: typeof VENDOR_STATUS.ACTIVE;
  /** Trimmed, non-empty reason, at most UNBLOCK_REASON_MAX_LENGTH characters. */
  reason: string;
}

/**
 * blocked -> active, the only allowed exit from blocked (CEO 2026-12-11, revogável). The caller must already have
 * checked the role (admin_ph); this planner checks the state and the mandatory reason. M53 anti-fraud review of
 * unblocks is not built yet and will read the `vendor.status.unblocked.v1` events this planner feeds.
 */
export function planVendorUnblock(input: { from: string; reason: string | null | undefined }): VendorUnblockPlan {
  if (!isOneOf(VENDOR_STATUSES, input.from)) {
    throw new ProveedoresRuleError("INVALID_INPUT", "unknown vendor status");
  }
  if (input.from !== VENDOR_STATUS.BLOCKED) {
    throw new ProveedoresRuleError("INVALID_TRANSITION", `only a blocked vendor can be unblocked, not ${input.from}`);
  }
  const reason = (input.reason ?? "").trim();
  if (reason.length === 0) {
    throw new ProveedoresRuleError("UNBLOCK_REASON_REQUIRED", "a reason is required to unblock a vendor");
  }
  if (reason.length > UNBLOCK_REASON_MAX_LENGTH) {
    throw new ProveedoresRuleError(
      "INVALID_INPUT",
      `reason is longer than ${UNBLOCK_REASON_MAX_LENGTH} characters`,
    );
  }
  return { status: VENDOR_STATUS.ACTIVE, reason };
}

/** Tax identity is `tax_id_type` + `tax_id`, with the type restricted to the country pack (RN-2). */
export interface TaxIdentityInput {
  taxIdType: string;
  taxId: string;
}

/**
 * Checks the tax-id type against the list injected from `country_pack.document_types`
 * and applies only a generic shape check. Check digits and per-country formats
 * belong to the country pack, not to this core.
 */
export function validateTaxIdentity(
  input: TaxIdentityInput,
  allowedTaxIdTypes: readonly string[],
): TaxIdentityInput {
  if (allowedTaxIdTypes.length === 0) {
    throw new ProveedoresRuleError("INVALID_INPUT", "country pack defines no tax id types");
  }
  if (!allowedTaxIdTypes.includes(input.taxIdType)) {
    throw new ProveedoresRuleError(
      "TAX_ID_TYPE_NOT_ALLOWED",
      `tax id type ${input.taxIdType} is not in the country pack`,
    );
  }
  if (typeof input.taxId !== "string") {
    throw new ProveedoresRuleError("INVALID_INPUT", "tax id must be a string");
  }
  const taxId = input.taxId.trim();
  if (!TAX_ID.test(taxId)) {
    throw new ProveedoresRuleError("INVALID_INPUT", "tax id has an invalid shape");
  }
  return { taxIdType: input.taxIdType, taxId };
}

// ---------------------------------------------------------------------------
// Vendor documents and eligibility for new purchase orders
// ---------------------------------------------------------------------------

export interface VendorDocument {
  kind: string;
  /** Expiry as YYYY-MM-DD, or null when the document does not expire. */
  expiresOn: string | null;
  /** Mandatory for this coproperty, as configured by the country pack. */
  mandatory: boolean;
}

export type DocumentExpiryStatus = "no_expiry" | "valid" | "expired";

/**
 * A document is valid through its expiry day (inclusive) and expired from the
 * next day. [DECIDIDO-CEO 2026-12-10, revogável] The spec does not define the boundary day.
 */
export function documentExpiryStatus(
  expiresOn: string | null,
  asOf: string,
): DocumentExpiryStatus {
  const today = parseIsoDate(asOf);
  if (expiresOn === null) return "no_expiry";
  return today > parseIsoDate(expiresOn) ? "expired" : "valid";
}

export type EligibilityBlocker =
  | { code: "VENDOR_NOT_ACTIVE"; status: VendorStatus }
  | { code: "MANDATORY_DOCUMENT_EXPIRED"; documentKind: string };

export interface EligibilityResult {
  eligible: boolean;
  blockers: EligibilityBlocker[];
}

/**
 * Decides whether a vendor may receive a new purchase order (RN-9, and the
 * mandatory-document rule). Only `active` vendors receive orders: RN-9 names
 * `bloqueado` explicitly, and [DECIDIDO-CEO 2026-12-10, revogável] treats `suspended` the same way.
 * `asOf` is the calendar date in the coproperty's timezone (America/Bogota for CO).
 */
export function evaluateVendorEligibility(input: {
  status: string;
  documents: readonly VendorDocument[];
  asOf: string;
}): EligibilityResult {
  if (!isOneOf(VENDOR_STATUSES, input.status)) {
    throw new ProveedoresRuleError("INVALID_INPUT", "unknown vendor status");
  }
  parseIsoDate(input.asOf);
  const blockers: EligibilityBlocker[] = [];
  if (input.status !== VENDOR_STATUS.ACTIVE) {
    blockers.push({ code: "VENDOR_NOT_ACTIVE", status: input.status });
  }
  for (const document of input.documents) {
    if (!document.mandatory) continue;
    if (documentExpiryStatus(document.expiresOn, input.asOf) === "expired") {
      blockers.push({ code: "MANDATORY_DOCUMENT_EXPIRED", documentKind: document.kind });
    }
  }
  return { eligible: blockers.length === 0, blockers };
}

export interface VendorActivationResult {
  eligible: boolean;
  /** Required kinds with no document on file. */
  missingKinds: string[];
  /** Required kinds whose documents are all expired as of `asOf`. */
  expiredKinds: string[];
}

/**
 * Guard for the pending_review -> active transition. The transition table allows
 * it; this guard decides whether it may run. Every kind in `requiredDocumentKinds`
 * (supplied by the country pack or the coproperty) needs at least one document of
 * that kind that is not expired as of `asOf`.
 */
export function canActivateVendor(input: {
  requiredDocumentKinds: readonly string[];
  documents: readonly VendorDocument[];
  asOf: string;
}): VendorActivationResult {
  parseIsoDate(input.asOf);
  const missingKinds: string[] = [];
  const expiredKinds: string[] = [];
  for (const kind of input.requiredDocumentKinds) {
    const ofKind = input.documents.filter((document) => document.kind === kind);
    if (ofKind.length === 0) {
      missingKinds.push(kind);
      continue;
    }
    const hasUsable = ofKind.some(
      (document) => documentExpiryStatus(document.expiresOn, input.asOf) !== "expired",
    );
    if (!hasUsable) expiredKinds.push(kind);
  }
  return {
    eligible: missingKinds.length === 0 && expiredKinds.length === 0,
    missingKinds,
    expiredKinds,
  };
}

// ---------------------------------------------------------------------------
// Purchase orders: state machine and receipts
// ---------------------------------------------------------------------------

export const PURCHASE_ORDER_STATUS = {
  DRAFT: "draft",
  APPROVED: "approved",
  PARTIALLY_RECEIVED: "partially_received",
  RECEIVED: "received",
  CANCELLED: "cancelled",
} as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUS)[keyof typeof PURCHASE_ORDER_STATUS];

const PURCHASE_ORDER_STATUSES: readonly PurchaseOrderStatus[] = Object.values(PURCHASE_ORDER_STATUS);

/**
 * [DECIDIDO-CEO 2026-12-10, revogável] This table implements the state list requested for this module
 * (draft, approved, partially_received, received, cancelled). Spec RN-5 names a
 * different sequence (Borrador, Pendiente aprobación, Aprobada, En ejecución,
 * Recibida, Cerrada | Anulada) and the spec diagram uses `Emitida`; D-2 is open.
 * Do not persist this table before D-2 is decided (R-5).
 *
 * `cancelled` is reachable only before any receipt is recorded: a partially
 * received order is not cancelled here. Both terminal states reject any change,
 * which covers the spec's "Cerrada -> Borrador responds 409" rule.
 */
const PURCHASE_ORDER_TRANSITIONS: Readonly<Record<PurchaseOrderStatus, readonly PurchaseOrderStatus[]>> = {
  draft: ["approved", "cancelled"],
  approved: ["partially_received", "received", "cancelled"],
  partially_received: ["received"],
  received: [],
  cancelled: [],
};

export function assertPurchaseOrderTransition(from: string, to: string): void {
  if (!isOneOf(PURCHASE_ORDER_STATUSES, from) || !isOneOf(PURCHASE_ORDER_STATUSES, to)) {
    throw new ProveedoresRuleError("INVALID_INPUT", "unknown purchase order status");
  }
  if (!PURCHASE_ORDER_TRANSITIONS[from].includes(to)) {
    throw new ProveedoresRuleError(
      "INVALID_TRANSITION",
      `purchase order ${from} -> ${to} not allowed`,
    );
  }
}

export interface ReceiptPlan {
  /** Cumulative received quantity after this receipt. */
  receivedTotal: bigint;
  nextStatus: PurchaseOrderStatus;
}

/**
 * Checks that the cumulative received quantity never exceeds the ordered quantity
 * and returns the next status. Quantities are integer units of measure; a
 * decimal unit of measure must be converted by the caller before this call.
 */
export function planReceipt(input: {
  status: string;
  orderedQty: bigint;
  receivedQty: bigint;
  receivingQty: bigint;
}): ReceiptPlan {
  if (input.status !== PURCHASE_ORDER_STATUS.APPROVED &&
    input.status !== PURCHASE_ORDER_STATUS.PARTIALLY_RECEIVED) {
    throw new ProveedoresRuleError(
      "INVALID_TRANSITION",
      `receipts are not allowed while purchase order is ${input.status}`,
    );
  }
  assertPositive(input.orderedQty, "orderedQty");
  assertNonNegative(input.receivedQty, "receivedQty");
  assertPositive(input.receivingQty, "receivingQty");
  if (input.receivedQty > input.orderedQty) {
    throw new ProveedoresRuleError("INVALID_INPUT", "receivedQty exceeds orderedQty");
  }
  const receivedTotal = input.receivedQty + input.receivingQty;
  if (receivedTotal > input.orderedQty) {
    throw new ProveedoresRuleError(
      "QUANTITY_EXCEEDS_ORDERED",
      "received quantity would exceed the ordered quantity",
    );
  }
  const nextStatus =
    receivedTotal === input.orderedQty
      ? PURCHASE_ORDER_STATUS.RECEIVED
      : PURCHASE_ORDER_STATUS.PARTIALLY_RECEIVED;
  return { receivedTotal, nextStatus };
}

// ---------------------------------------------------------------------------
// Supplier invoice three-way match (purchase order, receipt, invoice)
// ---------------------------------------------------------------------------

export interface ThreeWayMatchInput {
  purchaseOrder: { quantityOrdered: bigint; unitPriceMinor: MoneyMinor; currencyCode: string };
  /** Cumulative received quantity for the same line. */
  receipt: { quantityReceived: bigint };
  /** Quantity already invoiced for the same line by earlier invoices (this invoice excluded). */
  alreadyInvoiced: { quantityInvoiced: bigint };
  invoice: { quantityInvoiced: bigint; amountMinor: MoneyMinor; currencyCode: string };
  /** Tolerance in basis points (1 bps = 0.01%), injected by the coproperty. */
  toleranceBps: bigint;
}

export type ThreeWayMatchIssue =
  | "quantity_exceeds_ordered"
  | "quantity_exceeds_received"
  | "amount_out_of_tolerance";

export interface ThreeWayMatchResult {
  matched: boolean;
  expectedAmountMinor: MoneyMinor;
  differenceMinor: MoneyMinor;
  /** Floor of expected * toleranceBps / 10000. */
  toleranceMinor: MoneyMinor;
  issues: ThreeWayMatchIssue[];
}

/**
 * Matches invoice against purchase order and receipt in bigint. The invoiced
 * amount is compared with unit price times invoiced quantity; the difference
 * must be within the injected tolerance. Quantities are cumulative per line:
 * already-invoiced plus this invoice may not exceed what was ordered or received,
 * which blocks double invoicing of the same receipt. Quantity and amount must be
 * positive, and the invoice currency must equal the order currency. Tolerance is
 * floored, which never widens the accepted band.
 */
export function threeWayMatch(input: ThreeWayMatchInput): ThreeWayMatchResult {
  const { quantityOrdered, unitPriceMinor, currencyCode: orderCurrency } = input.purchaseOrder;
  const { quantityReceived } = input.receipt;
  const { quantityInvoiced, amountMinor, currencyCode: invoiceCurrency } = input.invoice;
  const alreadyInvoicedQty = input.alreadyInvoiced.quantityInvoiced;
  assertPositive(quantityOrdered, "quantityOrdered");
  assertPositive(unitPriceMinor, "unitPriceMinor");
  assertNonNegative(quantityReceived, "quantityReceived");
  assertPositive(quantityInvoiced, "invoice quantityInvoiced");
  assertPositive(amountMinor, "invoice amountMinor");
  assertNonNegative(alreadyInvoicedQty, "alreadyInvoiced quantityInvoiced");
  assertCurrencyCode(orderCurrency, "purchaseOrder currencyCode");
  assertCurrencyCode(invoiceCurrency, "invoice currencyCode");
  if (orderCurrency !== invoiceCurrency) {
    throw new ProveedoresRuleError("INVALID_INPUT", "invoice currency differs from purchase order");
  }
  assertBigint(input.toleranceBps, "toleranceBps");
  if (input.toleranceBps < 0n || input.toleranceBps > BPS_DENOMINATOR) {
    throw new ProveedoresRuleError("INVALID_INPUT", "toleranceBps must be between 0 and 10000");
  }

  const expectedAmountMinor = unitPriceMinor * quantityInvoiced;
  const rawDifference = amountMinor - expectedAmountMinor;
  const differenceMinor = rawDifference < 0n ? -rawDifference : rawDifference;
  const toleranceMinor = (expectedAmountMinor * input.toleranceBps) / BPS_DENOMINATOR;

  const cumulativeInvoiced = alreadyInvoicedQty + quantityInvoiced;
  const issues: ThreeWayMatchIssue[] = [];
  if (cumulativeInvoiced > quantityOrdered) issues.push("quantity_exceeds_ordered");
  if (cumulativeInvoiced > quantityReceived) issues.push("quantity_exceeds_received");
  if (differenceMinor > toleranceMinor) issues.push("amount_out_of_tolerance");

  return {
    matched: issues.length === 0,
    expectedAmountMinor,
    differenceMinor,
    toleranceMinor,
    issues,
  };
}

// ---------------------------------------------------------------------------
// Approval threshold routing
// ---------------------------------------------------------------------------

export type ApprovalLevel = 1 | 2 | 3;
export type ApproverRole = "admin_ph" | "director" | "consejo";

export interface ApprovalThresholds {
  /** Currency of the thresholds, from the country pack (CO: COP). */
  currencyCode: string;
  level1AmountMinor: MoneyMinor;
  level2AmountMinor: MoneyMinor;
}

export interface ApprovalRoute {
  level: ApprovalLevel;
  requiredRole: ApproverRole;
  /** Above threshold 2 a board act is required before the order is approved (RN-4). */
  requiresBoardAct: boolean;
}

/**
 * Validates a threshold version (RN-3 and spec §5: level1 < level2). The values
 * are data from `approval_thresholds`; this function never supplies defaults.
 */
export function validateApprovalThresholds(thresholds: ApprovalThresholds): ApprovalThresholds {
  if (!CURRENCY_CODE.test(thresholds.currencyCode)) {
    throw new ProveedoresRuleError("INVALID_THRESHOLDS", "currencyCode must be ISO 4217 style");
  }
  assertBigint(thresholds.level1AmountMinor, "level1AmountMinor");
  assertBigint(thresholds.level2AmountMinor, "level2AmountMinor");
  if (thresholds.level1AmountMinor <= 0n) {
    throw new ProveedoresRuleError("INVALID_THRESHOLDS", "level1 must be > 0");
  }
  if (thresholds.level1AmountMinor >= thresholds.level2AmountMinor) {
    throw new ProveedoresRuleError("INVALID_THRESHOLDS", "level1 must be below level2");
  }
  return thresholds;
}

/**
 * RN-4 routing: amount <= level1 goes to admin_ph; amount <= level2 goes to
 * director [DECIDIDO-CEO 2026-12-10, revogável: D-3 may introduce a `purchasing` role]; above level2
 * goes to the consejo with a board act (M36).
 */
export function routePurchaseOrderApproval(
  input: { amountMinor: MoneyMinor; currencyCode: string },
  thresholds: ApprovalThresholds,
): ApprovalRoute {
  const valid = validateApprovalThresholds(thresholds);
  assertPositive(input.amountMinor, "amountMinor");
  if (input.currencyCode !== valid.currencyCode) {
    throw new ProveedoresRuleError("INVALID_INPUT", "purchase order currency differs from thresholds");
  }
  if (input.amountMinor <= valid.level1AmountMinor) {
    return { level: 1, requiredRole: "admin_ph", requiresBoardAct: false };
  }
  if (input.amountMinor <= valid.level2AmountMinor) {
    return { level: 2, requiredRole: "director", requiresBoardAct: false };
  }
  return { level: 3, requiredRole: "consejo", requiresBoardAct: true };
}

/**
 * Whether one actor may approve an order at a level. Level 3 needs an attached
 * board act and the presidente_consejo role. [DECIDIDO-CEO 2026-12-10, revogável] Consejo approval is
 * formalized through M36 (BOARD_MAJORITY); this check only gates the act record.
 */
export function canApprovePurchaseOrder(input: {
  level: ApprovalLevel;
  actorRole: string;
  boardActDocumentId: string | null;
}): boolean {
  switch (input.level) {
    case 1:
      return input.actorRole === "admin_ph";
    case 2:
      return input.actorRole === "director";
    case 3:
      return (
        input.actorRole === "presidente_consejo" &&
        input.boardActDocumentId !== null &&
        input.boardActDocumentId.trim().length > 0
      );
  }
}

export interface PurchaseOrderApprovalResult {
  status: typeof PURCHASE_ORDER_STATUS.APPROVED;
  route: ApprovalRoute;
}

/**
 * Approves a purchase order. Checks the draft -> approved transition, routes the
 * amount by threshold, and checks the approver's authority for the routed level.
 * Use this instead of `assertPurchaseOrderTransition` alone when approving; the
 * raw transition table does not check authority.
 */
export function approvePurchaseOrder(
  currentStatus: string,
  amount: { amountMinor: MoneyMinor; currencyCode: string },
  approverRole: string,
  thresholds: ApprovalThresholds,
  boardActDocumentId: string | null = null,
): PurchaseOrderApprovalResult {
  assertPurchaseOrderTransition(currentStatus, PURCHASE_ORDER_STATUS.APPROVED);
  const route = routePurchaseOrderApproval(amount, thresholds);
  if (!canApprovePurchaseOrder({ level: route.level, actorRole: approverRole, boardActDocumentId })) {
    throw new ProveedoresRuleError(
      "APPROVER_NOT_AUTHORIZED",
      `role ${approverRole} may not approve a level ${route.level} order`,
    );
  }
  return { status: PURCHASE_ORDER_STATUS.APPROVED, route };
}
