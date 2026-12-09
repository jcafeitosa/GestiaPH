---
title: ADR-007 — Motor de tiempo laboral Colombia (M39)
status: accepted
locale_engineering: en
last_updated: 2026-12-08
ceo_accepted: 2026-12-08
---

# ADR-007: Colombian labor time calculation engine

## Status

**Accepted** (CEO, `acta-adr-aceite-documental.md`) — parametric rules engine for attendance-derived **novelties** (not payroll settlement). Legal sign-off required (**G-RH-LABORAL**, **G-RH-TIME-ENGINE**).

## Context

GestiaPH **M39** ingests `TimeEntry` from QR, mobile (optional geo), and biometric devices (**M12**). Employers need CST-aligned **hour buckets** and surcharge **codes** for export to payroll systems (Buk, Siigo, etc.) without GestiaPH becoming the legal payroll operator.

Colombian references (product copy cites; engineering stores **versioned rule packs**):

- **CST** — Arts. 158–167 (ordinary/supplementary work), 168 (night surcharge and overtime percentages), 179–181 (weekly rest, Sunday/holiday work).
- **Ley 2101 de 2021** — gradual weekly ordinary hour cap: **46 h** (from 15 Jul 2024), **44 h** (from 15 Jul 2025), **42 h** (from 15 Jul 2026), without salary reduction.
- **Ley 1581 de 2012** — biometric and geo processing (consent gates).

> **Disclaimer:** Percentages and calendars in rule pack `co-labor-2026-01` are documentation defaults; **Legal** must approve before GA marketing.

## Decision

### 1. Separate domains

| Domain | Responsibility |
| --- | --- |
| **Attendance** | Raw punches, shift linkage, device trust, exceptions |
| **Time accounting** | Pair punches → work intervals, breaks, gaps |
| **Labor rules engine** | Classify intervals → ordinary / night / OT / holiday buckets |
| **Novelty export** | Stable codes for payroll adapters |

Payroll **liquidation** (IBC, PILA) stays external.

### 2. Rule pack versioning

```typescript
type LaborRulePackId = "co-labor-2026-01" | string;

type LaborRulePack = {
  id: LaborRulePackId;
  effectiveFrom: string; // ISO date America/Bogota
  timezone: "America/Bogota";
  weeklyOrdinaryMinutes: Record<number, number>; // year -> cap (e.g. 2026 -> 42*60)
  nightWindow: { start: "21:00", end: "06:00" }; // configurable per pack
  surcharges: {
    nightOrdinaryPercent: 35;
    overtimeDayPercent: 25;
    overtimeNightPercent: 75;
    sundayHolidayDayPercent: 75;
    sundayHolidayNightPercent: 110; // verify with Legal for edge combos
  };
  holidayCalendarRef: "co_national" | "tenant_override";
};
```

Engine is **pure function**: `(entries, shifts, holidays, approvals) → TimeLedgerSnapshot`.

### 3. Time windows (default pack)

| Concept | Default rule |
| --- | --- |
| **Ordinary day** | Scheduled within shift; minutes up to daily/weekly caps |
| **Night ordinary** | Minutes inside shift overlapping `nightWindow` → +35 % **novelty code** `RN` |
| **Overtime day** | Minutes beyond daily ordinary or outside shift if **approved** → +25 % `HED` |
| **Overtime night** | OT overlapping night window → +75 % `HEN` |
| **Sunday/holiday** | Minutes on `co_holiday` or Sunday policy → +75 % `DFD` / night variant `DFN` |
| **Compensatory rest** | Employer policy flag: accrue `comp_hours` instead of pay code |

**Pre-approval:** `OvertimePreApproval` (M36) must exist for minutes to enter liquidable OT buckets (configurable strictness: `warn` vs `block`).

### 4. Ley 2101 planning signals

- When scheduling **StaffShift** templates, warn if summed ordinary minutes exceed `weeklyOrdinaryMinutes[currentYear]`.
- Attendance reports show **compliance %** vs legal cap (informational, not legal advice).

### 5. Device trust levels

| `source` | Trust | Use |
| --- | --- | --- |
| `biometric_device` | high | Auto-accept if mapping `device_user_id` → `staff_id` |
| `qr_kiosk` | high | Signed QR + `coproperty_id` |
| `mobile_gps` | medium | Requires active shift + geo consent |
| `manual_adjustment` | low | Supervisor + optional M36; audit mandatory |

### 6. Idempotency

Hardware events keyed by `(coproperty_id, device_id, vendor_event_id)` → one `TimeEntry`. Anti-passback: reject `clock_in` if last open session unless `exception_type = missing_punch`.

### 7. Storage sketch

```
TimeLedgerSnapshot (period, staff_id, employer_nit, rule_pack_id, buckets json, hash)
NoveltyLine (snapshot_id, payroll_code, minutes, amount nullable)
OvertimePreApproval (staff_id, date, minutes_requested, approval_workflow_id, status)
```

RLS: `coproperty_id` for operational rows; L1 aggregates by `management_company_id` + `employer_nit`.

## Consequences

- **Positive:** Single engine for condominio staff and administradora portfolio; testable fixtures per rule pack.
- **Negative:** Legal changes require new packs + migration notes; payroll adapters map codes per partner.
- **Risks:** Misconfigured holidays → wrong surcharges; mitigated by supervisor review UI and immutable audit.

## Gates

| Gate | Criterion |
| --- | --- |
| **G-RH-TIME-ENGINE** | Legal approves default pack + UI disclaimers |
| **G-RH-LABORAL** | No «liquidamos nómina» copy |
| **G-DPA-BIO-STAFF** | Biometric enrolment policy for employees |

## References

- [M39 product spec](../../product/modulo-control-asistencia-ponto-colombia.md)
- [Hardware attendance integration](../../engineering/integracion-reloj-biometrico-asistencia.md)
- [M36 approvals](../../product/modulo-workflows-aprobacion-firma-electronica.md)