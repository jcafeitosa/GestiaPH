// M33 SAC rules as pure functions: role separation, state machine, escalation, SLA calendar, CSAT and L0 masking.
// No database and no clock. Calendar fixtures use fixed local dates because they are inputs, not "now".
import { describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import {
  addBusinessMinutes,
  canAssignInTier,
  canEscalateFrom,
  canSetPriority,
  nextTierFor,
  SAC_OPENING_PRIORITY,
  canViewTier,
  checkCsat,
  checkEscalation,
  checkSacTransition,
  computeSlaDeadlines,
  deadlinesForTicket,
  isSacPriority,
  isSlaBreached,
  maskDocument,
  maskEmail,
  maskPhone,
  openTierFor,
  resolveCalendar,
  resolveSlaPolicy,
  SAC_ROLE,
  tenantViewableTiers,
  type BusinessCalendar,
  type SacCategory,
  type SacStatus,
  type SlaPolicy,
} from "./sac-policy.ts";

const MIN = 60_000;

// Colombia: UTC-5, no DST. Working days Monday to Friday, 08:00 to 17:00 local.
const CO_CALENDAR: BusinessCalendar = {
  utcOffsetMinutes: -300,
  workingWeekdays: [1, 2, 3, 4, 5],
  workdayStartMinute: 8 * 60,
  workdayEndMinute: 17 * 60,
  holidays: new Set(),
};
// 2026-12-14 is a Monday; 2026-12-10 is a Thursday.
const local = (isoDateTime: string) => new Date(`${isoDateTime}-05:00`);

describe("desk separation and tier visibility (RN-1, RN-2)", () => {
  test("only platform roles see the L0 desk", () => {
    expect(canViewTier([Role.PLATFORM_OPERATOR], "L0")).toBe(true);
    expect(canViewTier([Role.PLATFORM_SUPPORT], "L0")).toBe(true);
    for (const role of [Role.ADMIN_PH, Role.DIRECTOR, Role.STAFF, Role.RESIDENTE, Role.PORTERIA]) {
      expect(canViewTier([role], "L0")).toBe(false);
    }
  });

  test("a residente reaches neither L0 nor L1", () => {
    expect(canViewTier([Role.RESIDENTE], "L0")).toBe(false);
    expect(canViewTier([Role.RESIDENTE], "L1")).toBe(false);
    expect(canViewTier([Role.RESIDENTE], "L2")).toBe(false);
  });

  test("a tenant route never serves L0, even to a membership holding a platform role", () => {
    expect(tenantViewableTiers([Role.PLATFORM_OPERATOR])).toEqual([]);
    expect(tenantViewableTiers([Role.PLATFORM_SUPPORT])).toEqual([]);
    expect(tenantViewableTiers([Role.DIRECTOR])).toEqual(["L1", "L2"]);
    expect(tenantViewableTiers([Role.ADMIN_PH])).toEqual(["L2"]);
    expect(tenantViewableTiers([Role.STAFF, Role.PLATFORM_OPERATOR])).toEqual(["L2"]);
    expect(tenantViewableTiers([Role.RESIDENTE])).toEqual([]);
  });

  test("the L1 queue belongs to director and helpdesk_admin, not to admin_ph", () => {
    expect(canViewTier([Role.DIRECTOR], "L1")).toBe(true);
    expect(canViewTier([SAC_ROLE.HELPDESK_ADMIN], "L1")).toBe(true);
    expect(canViewTier([Role.ADMIN_PH], "L1")).toBe(false);
  });

  test("the L2 queue keeps the read the existing route grants to admin_ph, director and staff", () => {
    expect(canViewTier([Role.ADMIN_PH], "L2")).toBe(true);
    expect(canViewTier([Role.DIRECTOR], "L2")).toBe(true);
    expect(canViewTier([Role.STAFF], "L2")).toBe(true);
    expect(canViewTier([Role.PORTERIA], "L2")).toBe(false);
  });

  test("assignment follows the tier: an L2 agent cannot assign in L1", () => {
    expect(canAssignInTier([SAC_ROLE.SAC_AGENT], "L2")).toBe(true);
    expect(canAssignInTier([SAC_ROLE.SAC_AGENT], "L1")).toBe(false);
    expect(canAssignInTier([Role.STAFF], "L2")).toBe(false);
  });
});

describe("opening tickets and priority (RN-3 to RN-5 context)", () => {
  test("residente and admin_ph open L2 tickets; other roles do not open", () => {
    expect(openTierFor([Role.RESIDENTE])).toBe("L2");
    expect(openTierFor([Role.ADMIN_PH])).toBe("L2");
    expect(openTierFor([Role.DIRECTOR])).toBeNull();
    expect(openTierFor([Role.PLATFORM_OPERATOR])).toBeNull();
  });

  test("a residente cannot set priority; agents of any tier can", () => {
    expect(canSetPriority([Role.RESIDENTE])).toBe(false);
    expect(canSetPriority([Role.STAFF])).toBe(false);
    expect(canSetPriority([Role.ADMIN_PH])).toBe(true);
    expect(canSetPriority([Role.PLATFORM_SUPPORT])).toBe(true);
  });

  test("only P0 to P3 are priorities (the COO SLA matrix scale)", () => {
    expect(["P0", "P1", "P2", "P3"].every(isSacPriority)).toBe(true);
    expect(isSacPriority("P4")).toBe(false);
    expect(isSacPriority("P1 ")).toBe(false);
    expect(isSacPriority(1)).toBe(false);
  });

  test("escalation leaves from worked or escalado tickets only, never from pendiente_cliente, resuelto or cerrado", () => {
    expect(["nuevo", "en_proceso", "escalado"].every((st) => canEscalateFrom(st as SacStatus))).toBe(true);
    expect(["pendiente_cliente", "resuelto", "cerrado"].some((st) => canEscalateFrom(st as SacStatus))).toBe(false);
  });

  test("a ticket opens at P3 and escalates one tier at a time, stopping at L0", () => {
    expect(SAC_OPENING_PRIORITY).toBe("P3");
    expect(nextTierFor("L2")).toBe("L1");
    expect(nextTierFor("L1")).toBe("L0");
    expect(nextTierFor("L0")).toBeNull();
  });
});

describe("ticket state machine", () => {
  test("an agent moves a ticket through the normal path", () => {
    expect(checkSacTransition("nuevo", "en_proceso", "agent")).toEqual({ ok: true });
    expect(checkSacTransition("en_proceso", "resuelto", "agent")).toEqual({ ok: true });
    expect(checkSacTransition("resuelto", "cerrado", "agent")).toEqual({ ok: true });
  });

  test("a status cannot skip its neighbours", () => {
    expect(checkSacTransition("nuevo", "resuelto", "agent")).toEqual({ ok: false, code: "invalid_transition" });
  });

  test("cerrado is terminal", () => {
    expect(checkSacTransition("cerrado", "en_proceso", "agent")).toEqual({ ok: false, code: "invalid_transition" });
  });

  test("a requester answers, confirms or reopens, and cannot resolve its own ticket", () => {
    expect(checkSacTransition("pendiente_cliente", "en_proceso", "requester")).toEqual({ ok: true });
    expect(checkSacTransition("resuelto", "cerrado", "requester")).toEqual({ ok: true });
    expect(checkSacTransition("en_proceso", "resuelto", "requester")).toEqual({ ok: false, code: "forbidden" });
  });
});

describe("escalation between tiers (RN-3, RN-4, RN-5)", () => {
  const l2Category: SacCategory = { id: "cat-l2-billing", tier: "L2", escalableToL0: false };
  const l1Escalable: SacCategory = { id: "cat-dian", tier: "L1", escalableToL0: true };
  const l1Local: SacCategory = { id: "cat-l1-local", tier: "L1", escalableToL0: false };

  test("L2 to L1 with an L2 category by admin_ph is allowed", () => {
    expect(
      checkEscalation({ fromTier: "L2", toTier: "L1", roles: [Role.ADMIN_PH], category: l2Category }),
    ).toEqual({ ok: true });
  });

  test("escalation without a category is rejected", () => {
    expect(checkEscalation({ fromTier: "L2", toTier: "L1", roles: [Role.ADMIN_PH], category: null })).toEqual({
      ok: false,
      code: "category_required",
    });
  });

  test("a category from another tier is rejected", () => {
    expect(
      checkEscalation({ fromTier: "L2", toTier: "L1", roles: [Role.ADMIN_PH], category: l1Escalable }),
    ).toEqual({ ok: false, code: "category_wrong_tier" });
  });

  test("L1 to L0 needs a category flagged escalable to L0", () => {
    expect(
      checkEscalation({ fromTier: "L1", toTier: "L0", roles: [Role.DIRECTOR], category: l1Local }),
    ).toEqual({ ok: false, code: "category_not_escalable" });
    expect(
      checkEscalation({ fromTier: "L1", toTier: "L0", roles: [Role.DIRECTOR], category: l1Escalable }),
    ).toEqual({ ok: true });
  });

  test("tiers cannot be skipped: L2 to L0 is an invalid path", () => {
    expect(
      checkEscalation({ fromTier: "L2", toTier: "L0", roles: [Role.ADMIN_PH], category: l1Escalable }),
    ).toEqual({ ok: false, code: "invalid_path" });
  });

  test("a residente cannot escalate", () => {
    expect(
      checkEscalation({ fromTier: "L2", toTier: "L1", roles: [Role.RESIDENTE], category: l2Category }),
    ).toEqual({ ok: false, code: "forbidden" });
  });

  test("admin_ph cannot escalate L1 to L0: that step belongs to the L1 queue", () => {
    expect(
      checkEscalation({ fromTier: "L1", toTier: "L0", roles: [Role.ADMIN_PH], category: l1Escalable }),
    ).toEqual({ ok: false, code: "forbidden" });
  });
});

describe("SLA policy resolution and business-time calendar (RN-6, RN-7, D-4, D-9)", () => {
  const base = {
    tier: "L2" as const,
    priority: "P2" as const,
    countryCode: "CO",
    firstResponseMinutes: 240,
    resolutionMinutes: 2880,
    calendar: CO_CALENDAR,
  };
  const defaultPolicy: SlaPolicy = { ...base, scopeId: null };
  const scopePolicy: SlaPolicy = { ...base, scopeId: "cop-1", firstResponseMinutes: 60 };

  test("a scope override beats the country default", () => {
    expect(
      resolveSlaPolicy([defaultPolicy, scopePolicy], { tier: "L2", priority: "P2", countryCode: "CO", scopeId: "cop-1" }),
    ).toBe(scopePolicy);
  });

  test("another scope falls back to the country default", () => {
    expect(
      resolveSlaPolicy([defaultPolicy, scopePolicy], { tier: "L2", priority: "P2", countryCode: "CO", scopeId: "cop-2" }),
    ).toBe(defaultPolicy);
  });

  test("a different priority, tier or country matches no policy", () => {
    const policies = [defaultPolicy];
    expect(resolveSlaPolicy(policies, { tier: "L2", priority: "P1", countryCode: "CO", scopeId: "x" })).toBeNull();
    expect(resolveSlaPolicy(policies, { tier: "L1", priority: "P2", countryCode: "CO", scopeId: "x" })).toBeNull();
    expect(resolveSlaPolicy(policies, { tier: "L2", priority: "P2", countryCode: "XX", scopeId: "x" })).toBeNull();
  });

  test("a coproperty calendar wins; the management calendar is the fallback", () => {
    const management: BusinessCalendar = { ...CO_CALENDAR, workdayEndMinute: 12 * 60 };
    expect(resolveCalendar(CO_CALENDAR, management)).toBe(CO_CALENDAR);
    expect(resolveCalendar(null, management)).toBe(management);
    expect(resolveCalendar(null, null)).toBeNull();
  });

  test("minutes count only inside the working window, across the night", () => {
    // Monday 16:00 local, 120 working minutes: 60 left on Monday, then 60 from Tuesday 08:00.
    const due = addBusinessMinutes(local("2026-12-14T16:00:00"), 120, CO_CALENDAR);
    expect(due.getTime()).toBe(local("2026-12-15T09:00:00").getTime());
  });

  test("a Friday afternoon rolls over the weekend", () => {
    // Friday 16:30 local, 60 working minutes: 30 on Friday, then Monday 08:00 to 08:30.
    const due = addBusinessMinutes(local("2026-12-11T16:30:00"), 60, CO_CALENDAR);
    expect(due.getTime()).toBe(local("2026-12-14T08:30:00").getTime());
  });

  test("a start on a non-working day counts from the next working minute", () => {
    // Sunday 10:00 local, 60 working minutes: Monday 08:00 to 09:00.
    const due = addBusinessMinutes(local("2026-12-13T10:00:00"), 60, CO_CALENDAR);
    expect(due.getTime()).toBe(local("2026-12-14T09:00:00").getTime());
  });

  test("a holiday in the calendar moves the deadline past it", () => {
    const withHoliday: BusinessCalendar = { ...CO_CALENDAR, holidays: new Set(["2026-12-14"]) };
    // Friday 16:30 local, 60 working minutes: Monday is a holiday, so Tuesday 08:00 to 08:30.
    const due = addBusinessMinutes(local("2026-12-11T16:30:00"), 60, withHoliday);
    expect(due.getTime()).toBe(local("2026-12-15T08:30:00").getTime());
  });

  test("the offset is applied: 21:00 UTC is 16:00 in Colombia, but 21:00 is closed on a UTC calendar", () => {
    const utcCalendar: BusinessCalendar = { ...CO_CALENDAR, utcOffsetMinutes: 0 };
    // Colombia: 21:00Z is 16:00 local, so 60 minutes end at 17:00 local (22:00Z).
    expect(addBusinessMinutes(new Date("2026-12-14T21:00:00Z"), 60, CO_CALENDAR).toISOString()).toBe(
      "2026-12-14T22:00:00.000Z",
    );
    // Same instant on a UTC calendar: 21:00 is after the 17:00 close, so the work starts Tuesday 08:00Z.
    expect(addBusinessMinutes(new Date("2026-12-14T21:00:00Z"), 60, utcCalendar).toISOString()).toBe(
      "2026-12-15T09:00:00.000Z",
    );
  });

  test("zero minutes returns the start, and negative or fractional minutes are rejected", () => {
    const start = local("2026-12-14T10:00:00");
    expect(addBusinessMinutes(start, 0, CO_CALENDAR).getTime()).toBe(start.getTime());
    expect(() => addBusinessMinutes(start, -1, CO_CALENDAR)).toThrow(RangeError);
    expect(() => addBusinessMinutes(start, 1.5, CO_CALENDAR)).toThrow(RangeError);
  });

  test("a calendar with no working weekday fails instead of looping", () => {
    const closed: BusinessCalendar = { ...CO_CALENDAR, workingWeekdays: [] };
    expect(() => addBusinessMinutes(local("2026-12-14T10:00:00"), 1, closed)).toThrow();
  });

  test("a policy without calendar counts elapsed time", () => {
    const openedAt = local("2026-12-11T16:30:00");
    const { firstResponseDueAt, resolutionDueAt } = computeSlaDeadlines(openedAt, {
      firstResponseMinutes: 60,
      resolutionMinutes: 1440,
      calendar: null,
    });
    expect(firstResponseDueAt.getTime()).toBe(openedAt.getTime() + 60 * MIN);
    expect(resolutionDueAt?.getTime()).toBe(openedAt.getTime() + 1440 * MIN);
  });

  test("no resolution target leaves resolutionDueAt null (L0 P0)", () => {
    const openedAt = local("2026-12-11T16:30:00");
    const { firstResponseDueAt, resolutionDueAt } = computeSlaDeadlines(openedAt, {
      firstResponseMinutes: 15,
      resolutionMinutes: null,
      calendar: null,
    });
    expect(firstResponseDueAt.getTime()).toBe(openedAt.getTime() + 15 * MIN);
    expect(resolutionDueAt).toBeNull();
  });

  test("no matching policy yields no deadline instead of a guessed one", () => {
    const openedAt = local("2026-12-11T16:30:00");
    expect(deadlinesForTicket([], { tier: "L2", priority: "P3", countryCode: "CO", scopeId: "x" }, openedAt)).toEqual({
      firstResponseDueAt: null,
      resolutionDueAt: null,
    });
  });

  test("a Friday 17:30 opening with 60 business minutes is due Monday 08:30 local", () => {
    const openedAt = local("2026-12-11T17:30:00");
    const policy: SlaPolicy = {
      tier: "L0",
      priority: "P1",
      countryCode: "CO",
      scopeId: null,
      firstResponseMinutes: 60,
      resolutionMinutes: 480,
      // The COO matrix window is Mon to Fri 08:00 to 18:00 COT (docs/ops/matriz-sla-canonica.md section 2).
      calendar: { ...CO_CALENDAR, workdayEndMinute: 18 * 60 },
    };
    const { firstResponseDueAt } = deadlinesForTicket([policy], { tier: "L0", priority: "P1", countryCode: "CO", scopeId: "x" }, openedAt);
    expect(firstResponseDueAt?.getTime()).toBe(local("2026-12-14T08:30:00").getTime());
  });

  test("a breach is a milestone completed, or still open, after its due instant", () => {
    const due = local("2026-12-14T10:00:00");
    const now = new Date(due.getTime() + 5 * MIN);
    expect(isSlaBreached(due, now, null)).toBe(true);
    expect(isSlaBreached(due, new Date(due.getTime() - MIN), null)).toBe(false);
    expect(isSlaBreached(due, now, new Date(due.getTime() - MIN))).toBe(false);
  });
});

describe("CSAT (RN-11)", () => {
  test("a response is accepted only once the ticket is closed", () => {
    expect(checkCsat("resuelto", false, 5)).toEqual({ ok: false, code: "not_closed" });
    expect(checkCsat("cerrado", false, 5)).toEqual({ ok: true });
  });

  test("one answer per ticket", () => {
    expect(checkCsat("cerrado", true, 4)).toEqual({ ok: false, code: "already_answered" });
  });

  test("the score is an integer from 1 to 5", () => {
    for (const bad of [0, 6, 3.5, "4", null]) {
      expect(checkCsat("cerrado", false, bad)).toEqual({ ok: false, code: "invalid_score" });
    }
    for (const good of [1, 5]) {
      expect(checkCsat("cerrado", false, good)).toEqual({ ok: true });
    }
  });
});

describe("PII masking on the L0 desk (RN-2)", () => {
  test("phone keeps only the last two digits, ignoring spaces", () => {
    expect(maskPhone("300 123 4567")).toBe(`${"*".repeat(8)}67`);
  });

  test("e-mail keeps the first letter and the domain", () => {
    expect(maskEmail("ana.perez@mail.com")).toBe(`a${"*".repeat(8)}@mail.com`);
  });

  test("document keeps only the last four characters", () => {
    expect(maskDocument("1020304050")).toBe(`${"*".repeat(6)}4050`);
    expect(maskDocument("12")).toBe("**");
  });

  test("a masked value never contains the full original", () => {
    expect(maskPhone("3001234567")).not.toContain("300");
    expect(maskDocument("1020304050")).not.toContain("1020");
  });
});
