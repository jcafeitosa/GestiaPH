// Unit tests of the M26 pure rules (docs/specs/modulos/M26-seguros.md §3, §4, §6, §10 T-1..T-4, T-6, T-8, T-9, T-11).
// No database. Expiry and alert days are checked with a fake clock: instants are converted to calendar dates in America/Bogota
// exactly as the daily job does.
import { describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import {
  addDays,
  canMoveClaim,
  canonicalJson,
  CURSOR_DATE_ID,
  canReadClaims,
  canReadPolicies,
  canReadRiskMatrix,
  canSeeCommissions,
  canWriteInsurance,
  daysBetween,
  decodeCursor,
  dueAlertThreshold,
  encodeCursor,
  hasNoInsuranceAccess,
  isCalendarDate,
  isManualClaimTarget,
  localDate,
  MAX_MINOR_UNITS,
  parseClaimInput,
  parseCancelInput,
  parseMinorUnitExponent,
  parseClaimDocumentInput,
  parsePaymentInput,
  parsePayeeInput,
  parsePolicyInput,
  parseRenewalInput,
  parseRiskInput,
  policyCoversDate,
  policyState,
  RENEWAL_WINDOW_DAYS,
  riskScore,
  statusAfterPayment,
} from "./rules.ts";

const BOGOTA = "America/Bogota";
const KINDS = ["todo_riesgo", "responsabilidad_civil", "ascensor", "directores_administradores", "otros"];
const UUID = "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7c";

function validPolicy(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    insurer_name: "Aseguradora Demo",
    policy_number: "POL-100",
    policy_kind: "todo_riesgo",
    start_date: "2026-01-01",
    end_date: "2026-12-31",
    premium_minor: 125_000_000,
    deductible_minor: 5_000_000,
    ...extra,
  };
}

function issueOf(result: { ok: boolean; issue?: { field: string; reason: string } }) {
  return result.ok ? null : result.issue;
}

describe("M26 calendar dates and the fake clock (America/Bogota)", () => {
  test("isCalendarDate accepts real dates and rejects impossible ones", () => {
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(isCalendarDate("2026-02-30")).toBe(false);
    expect(isCalendarDate("2026-13-01")).toBe(false);
    expect(isCalendarDate("10/12/2026")).toBe(false);
    expect(isCalendarDate(20261210)).toBe(false);
  });

  test("localDate reads the Bogota calendar day, which is UTC-5 with no daylight saving", () => {
    // 04:30 UTC on 11 Dec is 23:30 on 10 Dec in Bogota: the UTC date is already one day ahead.
    expect(localDate(new Date("2026-12-11T04:30:00Z"), BOGOTA)).toBe("2026-12-10");
    expect(localDate(new Date("2026-12-11T05:00:00Z"), BOGOTA)).toBe("2026-12-11");
    expect(localDate(new Date("2026-12-11T04:30:00Z"), "UTC")).toBe("2026-12-11");
  });

  test("daysBetween counts whole calendar days across month, year and leap boundaries", () => {
    expect(daysBetween("2026-12-10", "2026-12-10")).toBe(0);
    expect(daysBetween("2026-12-10", "2027-03-10")).toBe(90);
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
    expect(daysBetween("2026-12-10", "2026-12-09")).toBe(-1);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("M26 expiry state (RN-9, T-4, T-7) with a fake clock", () => {
  const end = "2027-03-10";

  test("a policy far from its end is vigente; 90 days before the end it becomes por_vencer", () => {
    expect(policyState({ status: "vigente", endDate: end }, "2026-12-09")).toBe("vigente"); // 91 days left
    expect(RENEWAL_WINDOW_DAYS).toBe(90);
    expect(policyState({ status: "vigente", endDate: end }, "2026-12-10")).toBe("por_vencer"); // 90 days left: window opens
    expect(policyState({ status: "vigente", endDate: end }, "2026-12-11")).toBe("por_vencer"); // 89 days left
  });

  test("the last day of cover is still por_vencer, the day after end is vencida", () => {
    expect(policyState({ status: "vigente", endDate: end }, end)).toBe("por_vencer");
    expect(policyState({ status: "vigente", endDate: end }, addDays(end, 1))).toBe("vencida");
  });

  test("renovada and cancelada are stored facts and never recomputed from dates", () => {
    expect(policyState({ status: "renovada", endDate: "2020-01-01" }, "2026-12-10")).toBe("renovada");
    expect(policyState({ status: "cancelada", endDate: end }, "2026-12-10")).toBe("cancelada");
  });

  test("dueAlertThreshold fires only inside the window and picks the smallest threshold still ahead", () => {
    expect(dueAlertThreshold(91)).toBeNull();
    expect(dueAlertThreshold(90)).toBe(90);
    expect(dueAlertThreshold(61)).toBe(90);
    expect(dueAlertThreshold(60)).toBe(60);
    expect(dueAlertThreshold(45)).toBe(60);
    expect(dueAlertThreshold(31)).toBe(60);
    expect(dueAlertThreshold(30)).toBe(30);
    expect(dueAlertThreshold(0)).toBe(30);
    expect(dueAlertThreshold(-1)).toBeNull();
  });

  test("a daily job over 120 days emits 90, 60 and 30 exactly once each, on end-90, end-60 and end-30 (Bogota days)", () => {
    // Daily runs at 10:00 Bogota. The per-policy set models the unique (policy, threshold) row (RN-2).
    const emitted: { day: string; threshold: number }[] = [];
    const seen = new Set<number>();
    const policyEnd = "2027-03-10";
    for (let i = 0; i <= 120; i++) {
      const runAt = new Date(`${addDays("2026-11-15", i)}T15:00:00Z`); // 10:00 in Bogota
      const today = localDate(runAt, BOGOTA);
      const threshold = dueAlertThreshold(daysBetween(today, policyEnd));
      if (threshold !== null && !seen.has(threshold)) {
        seen.add(threshold);
        emitted.push({ day: today, threshold });
      }
    }
    expect(emitted).toEqual([
      { day: "2026-12-10", threshold: 90 },
      { day: "2027-01-09", threshold: 60 },
      { day: "2027-02-08", threshold: 30 },
    ]);
  });

  test("a policy registered inside a window gets one alert for the smallest threshold ahead, not the larger ones", () => {
    // Registered on 2027-01-24: 45 days left. The 90 window has passed; 60 is the nearest threshold still ahead.
    const seen: number[] = [];
    for (const day of ["2027-01-24", "2027-01-25", "2027-02-08", "2027-02-09"]) {
      const threshold = dueAlertThreshold(daysBetween(day, "2027-03-10"));
      if (threshold !== null && !seen.includes(threshold)) seen.push(threshold);
    }
    expect(seen).toEqual([60, 30]);
  });

  test("a policy whose window opened by the Bogota date is not expired until the Bogota end day has passed", () => {
    // Wall clock 23:30 on 10 Dec in Bogota (04:30 UTC on 11 Dec): still the last day of cover.
    const today = localDate(new Date("2026-12-11T04:30:00Z"), BOGOTA);
    expect(daysBetween(today, "2026-12-10")).toBe(0);
    expect(policyState({ status: "vigente", endDate: "2026-12-10" }, today)).toBe("por_vencer");
    // 00:30 on 11 Dec in Bogota: vencida, even though UTC was already on the 11th earlier.
    expect(policyState({ status: "vigente", endDate: "2026-12-10" }, localDate(new Date("2026-12-11T05:30:00Z"), BOGOTA))).toBe("vencida");
  });
});

describe("M26 coverage test (RN-4) and claim state machine (RN-8)", () => {
  const policy = { startDate: "2026-01-01", endDate: "2026-12-31", cancelledOn: null as string | null };

  test("start and end are inclusive; a date outside the period is not covered", () => {
    expect(policyCoversDate(policy, "2026-01-01")).toBe(true);
    expect(policyCoversDate(policy, "2026-12-31")).toBe(true);
    expect(policyCoversDate(policy, "2025-12-31")).toBe(false);
    expect(policyCoversDate(policy, "2027-01-01")).toBe(false);
  });

  test("a cancellation is effective on its date: earlier losses stay covered, later ones do not", () => {
    const cancelled = { ...policy, cancelledOn: "2026-06-30" };
    expect(policyCoversDate(cancelled, "2026-06-29")).toBe(true);
    expect(policyCoversDate(cancelled, "2026-06-30")).toBe(false);
  });

  test("claim moves follow the insurer state table; money states are not manual targets", () => {
    expect(canMoveClaim("reported", "under_review")).toBe(true);
    expect(canMoveClaim("under_review", "approved")).toBe(true);
    expect(canMoveClaim("reported", "paid")).toBe(false);
    expect(canMoveClaim("approved", "under_review")).toBe(false);
    expect(canMoveClaim("closed", "reported")).toBe(false);
    expect(canMoveClaim("paid", "closed")).toBe(true);
    expect(isManualClaimTarget("partially_paid")).toBe(false);
    expect(isManualClaimTarget("paid")).toBe(true);
  });

  test("a payment moves an approved claim to partially_paid, and to paid exactly at the claimed total", () => {
    expect(statusAfterPayment("approved", 100, 40)).toBe("partially_paid");
    expect(statusAfterPayment("partially_paid", 100, 100)).toBe("paid");
    expect(statusAfterPayment("approved", 100, 101)).toBeNull(); // overpayment
    expect(statusAfterPayment("approved", 100, 0)).toBeNull();
    expect(statusAfterPayment("reported", 100, 10)).toBeNull(); // not approved yet
  });

  test("amounts are integers of minor units: a float is rejected, the safe maximum is accepted (T-9)", () => {
    expect(issueOf(parsePaymentInput({ amount_minor: 1.5 }))).toEqual({ field: "amount_minor", reason: "must_be_integer" });
    expect(issueOf(parsePaymentInput({ amount_minor: "100" }))).toEqual({ field: "amount_minor", reason: "must_be_integer" });
    expect(issueOf(parsePaymentInput({ amount_minor: 0 }))).toEqual({ field: "amount_minor", reason: "out_of_range" });
    expect(parsePaymentInput({ amount_minor: MAX_MINOR_UNITS })).toEqual({ ok: true, value: { amountMinor: MAX_MINOR_UNITS } });
    expect(issueOf(parsePaymentInput({ amount_minor: MAX_MINOR_UNITS + 2 }))).toEqual({ field: "amount_minor", reason: "must_be_integer" });
  });

  test("the pack's minorUnitExponent is a whole number from 0 to 4; COP declares 2 (one peso is 100 centavos)", () => {
    expect(parseMinorUnitExponent(2)).toBe(2);
    expect(parseMinorUnitExponent(0)).toBe(0);
    expect(parseMinorUnitExponent(undefined)).toBeNull();
    expect(parseMinorUnitExponent("2")).toBeNull();
    expect(parseMinorUnitExponent(2.5)).toBeNull();
    expect(parseMinorUnitExponent(-1)).toBeNull();
    expect(parseMinorUnitExponent(5)).toBeNull();
  });
});

describe("M26 input rules (RN-1, RN-3, RN-6, D-8)", () => {
  test("a complete policy parses, with coverage summary optional and stored as written", () => {
    const parsed = parsePolicyInput(validPolicy(), KINDS);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.coverageSummary).toBeNull();
      expect(parsed.value.premiumMinor).toBe(125_000_000);
    }
    const withSummary = parsePolicyInput(validPolicy({ coverage_summary: "  Resumen registrado por la administración  " }), KINDS);
    expect(withSummary.ok && withSummary.value.coverageSummary).toBe("Resumen registrado por la administración");
  });

  test.each([
    ["insurer_name"],
    ["policy_number"],
    ["policy_kind"],
    ["start_date"],
    ["end_date"],
    ["premium_minor"],
    ["deductible_minor"],
  ])("RN-1 (T-1, T-2): a missing %s is a 400 for that field", (field) => {
    const body = validPolicy();
    delete body[field];
    const issue = issueOf(parsePolicyInput(body, KINDS));
    expect(issue?.field).toBe(field);
  });

  test("RN-1 (T-3): end_date before start_date is rejected on end_date", () => {
    expect(issueOf(parsePolicyInput(validPolicy({ start_date: "2026-06-01", end_date: "2026-05-31" }), KINDS))).toEqual({
      field: "end_date",
      reason: "end_before_start",
    });
  });

  test("a policy kind outside the country package list is refused", () => {
    expect(issueOf(parsePolicyInput(validPolicy({ policy_kind: "vida" }), KINDS))?.reason).toBe("not_allowed");
  });

  test("RN-8: a prima with decimals, a string or a negative value is refused", () => {
    expect(issueOf(parsePolicyInput(validPolicy({ premium_minor: 1000.5 }), KINDS))?.reason).toBe("must_be_integer");
    expect(issueOf(parsePolicyInput(validPolicy({ premium_minor: "1000" }), KINDS))?.reason).toBe("must_be_integer");
    expect(issueOf(parsePolicyInput(validPolicy({ deductible_minor: -1 }), KINDS))?.reason).toBe("out_of_range");
  });

  test("RN-3: a renewal ends after the previous policy and carries the council approval", () => {
    expect(issueOf(parseRenewalInput({ ...validPolicy(), council_approval_id: "apr-1" }, KINDS, "2026-12-31"))).toEqual({
      field: "end_date",
      reason: "not_after_previous",
    });
    const renewed = parseRenewalInput({ ...validPolicy({ end_date: "2027-12-31", start_date: "2027-01-01" }), council_approval_id: "apr-1" }, KINDS, "2026-12-31");
    expect(renewed.ok && renewed.value.councilApprovalId).toBe("apr-1");
    expect(issueOf(parseRenewalInput({ ...validPolicy({ end_date: "2027-12-31" }) }, KINDS, "2026-12-31"))?.field).toBe("council_approval_id");
    expect(issueOf(parseCancelInput({}))?.field).toBe("council_approval_id");
  });

  test("RN-4 input: policy id must be a uuid, occurred_on cannot be in the future, the amount is positive", () => {
    const base = {
      policy_id: UUID,
      occurred_on: "2026-12-09",
      description: "Filtración en sótano",
      amount_claimed_minor: 3_000_000,
    };
    expect(parseClaimInput(base, "2026-12-10").ok).toBe(true);
    expect(issueOf(parseClaimInput({ ...base, policy_id: "no-uuid" }, "2026-12-10"))?.reason).toBe("must_be_uuid");
    expect(issueOf(parseClaimInput({ ...base, occurred_on: "2026-12-11" }, "2026-12-10"))?.reason).toBe("future_date");
    expect(issueOf(parseClaimInput({ ...base, amount_claimed_minor: 0 }, "2026-12-10"))?.reason).toBe("out_of_range");
  });

  test("payee is a kind plus a neutral reference, never a free personal name (Q-3)", () => {
    expect(parsePayeeInput({ payee_kind: "proveedor", payee_ref: "sup-17" }).ok).toBe(true);
    expect(issueOf(parsePayeeInput({ payee_kind: "vecino" }))?.field).toBe("payee_kind");
    expect(issueOf(parsePayeeInput({ payee_kind: "tercero", payee_ref: "x".repeat(65) }))?.field).toBe("payee_ref");
  });

  test("claim document: an M16 asset id and one of the three roles", () => {
    expect(parseClaimDocumentInput({ document_asset_id: UUID, kind: "peritaje" }).ok).toBe(true);
    expect(issueOf(parseClaimDocumentInput({ document_asset_id: UUID, kind: "otro" }))?.field).toBe("kind");
  });

  test("risk matrix: 1 to 5 scale on probability and impact, score stored as their product", () => {
    const base = {
      area: "Ascensores",
      risk_description: "Falla del freno",
      probability: 4,
      impact: 5,
      mitigation_plan: "Mantenimiento semestral certificado",
      review_due_on: "2027-12-10",
      owner_user_id: "00000000-0000-4000-8000-000000000001",
    };
    const parsed = parseRiskInput(base);
    expect(parsed.ok && parsed.value.score).toBe(20);
    expect(riskScore(4, 5)).toBe(20);
    expect(issueOf(parseRiskInput({ ...base, probability: 6 }))).toEqual({ field: "probability", reason: "out_of_scale" });
    expect(issueOf(parseRiskInput({ ...base, impact: 0 }))).toEqual({ field: "impact", reason: "out_of_scale" });
    expect(issueOf(parseRiskInput({ ...base, probability: 2.5 }))?.reason).toBe("must_be_integer");
  });
});

describe("M26 paging and request fingerprints", () => {
  test("cursor round trip keeps the key; a forged or malformed cursor is null", () => {
    const shape = CURSOR_DATE_ID;
    const raw = encodeCursor(["2027-03-10", UUID]);
    expect(decodeCursor(raw, shape)).toEqual(["2027-03-10", UUID]);
    expect(decodeCursor(encodeCursor(["2027-13-40", UUID]), shape)).toBeNull();
    expect(decodeCursor(encodeCursor(["2027-03-10"]), shape)).toBeNull();
    expect(decodeCursor("%%%", shape)).toBeNull();
    expect(decodeCursor("", shape)).toBeNull();
  });

  test("canonicalJson ignores key order, so the same body always hashes the same", () => {
    expect(canonicalJson({ b: 2, a: { d: 1, c: [1, "x"] } })).toBe(canonicalJson({ a: { c: [1, "x"], d: 1 }, b: 2 }));
    expect(canonicalJson({ a: 1 })).not.toBe(canonicalJson({ a: 2 }));
  });
});

describe("M26 role matrix, cell by cell (spec §3)", () => {
  const cells = [
    // [role set, reads policies, writes, reads claims, reads risk matrix]
    [[Role.ADMIN_PH], true, true, true, true],
    [[Role.DIRECTOR], true, true, true, true],
    [[Role.ACCOUNTANT], true, false, false, false],
    [[Role.PRESIDENTE_CONSEJO], true, false, true, true],
    [[Role.CONSEJERO], true, false, true, true],
    [[Role.TESORERO_CONSEJO], true, false, true, true],
    [[Role.SECRETARIO_CONSEJO], true, false, true, true],
    [[Role.REVISOR_FISCAL], true, false, false, true],
    [[Role.PORTERIA], false, false, false, false],
    [[Role.STAFF], false, false, false, false],
    [[Role.RESIDENTE], false, false, false, false],
    [[Role.COPROPIETARIO], false, false, false, false],
  ] as const;

  test.each(cells)("%j", (roles, policies, writes, claims, risk) => {
    const list = [...roles];
    expect(canReadPolicies(list)).toBe(policies);
    expect(canWriteInsurance(list)).toBe(writes);
    expect(canReadClaims(list)).toBe(claims);
    expect(canReadRiskMatrix(list)).toBe(risk);
    expect(canSeeCommissions(list)).toBe(false); // RN-7 / D-2: no role sees commissions yet
    expect(hasNoInsuranceAccess(list)).toBe(!policies && !claims && !risk);
  });

  test("a residente who also holds no other role has no insurance access at all (T-11)", () => {
    expect(hasNoInsuranceAccess(["residente"])).toBe(true);
    expect(hasNoInsuranceAccess([])).toBe(true);
    expect(hasNoInsuranceAccess(["admin_ph"])).toBe(false);
  });
});
