// M11 work task rules as pure functions. No database. Dates are relative to `now`, never literal calendar dates.
import { describe, expect, test } from "bun:test";
import {
  EMERGENCY_RESPONSE_MS,
  blackoutsForArea,
  checkWorkOrderWindow,
  checkWorkTaskTransition,
  workOrderBlackout,
  isOverdue,
  isWorkTaskStatus,
  pqrsTaskSource,
  slaDueAt,
  workTaskScope,
  WORK_TASK_STATUSES,
  type WorkTaskStatus,
} from "./work-order-policy.ts";

const H = 3_600_000;
const now = new Date(Date.now());
const at = (ms: number) => new Date(now.getTime() + ms);

describe("RN-6 task state machine", () => {
  test("the five kanban states are the only accepted values", () => {
    expect([...WORK_TASK_STATUSES]).toEqual(["todo", "in_progress", "in_review", "done", "blocked"]);
    expect(isWorkTaskStatus("in_review")).toBe(true);
    expect(isWorkTaskStatus("closed")).toBe(false);
    expect(isWorkTaskStatus(undefined)).toBe(false);
  });

  test("the normal flow todo -> in_progress -> in_review -> done is allowed step by step", () => {
    expect(checkWorkTaskTransition("todo", "in_progress").ok).toBe(true);
    expect(checkWorkTaskTransition("in_progress", "in_review").ok).toBe(true);
    expect(checkWorkTaskTransition("in_review", "done").ok).toBe(true);
  });

  test("a todo task cannot jump straight to done", () => {
    expect(checkWorkTaskTransition("todo", "done")).toEqual({ ok: false, code: "invalid_transition" });
  });

  test("a done task has no outgoing move: reopening is not a staff transition (RN-6)", () => {
    for (const to of ["todo", "in_progress", "in_review", "blocked"] as const) {
      expect(checkWorkTaskTransition("done", to)).toEqual({ ok: false, code: "invalid_transition" });
    }
  });

  test("moves backwards are refused: in_review never returns to in_progress, blocked never returns to todo", () => {
    expect(checkWorkTaskTransition("in_review", "in_progress")).toEqual({ ok: false, code: "invalid_transition" });
    expect(checkWorkTaskTransition("blocked", "todo")).toEqual({ ok: false, code: "invalid_transition" });
  });

  test("a blocked task returns only to in_progress, never to done", () => {
    expect(checkWorkTaskTransition("blocked", "in_progress").ok).toBe(true);
    expect(checkWorkTaskTransition("blocked", "done")).toEqual({ ok: false, code: "invalid_transition" });
  });

  test("a same-status write is a no-op, so an assignment with an unchanged status passes", () => {
    for (const s of WORK_TASK_STATUSES as readonly WorkTaskStatus[]) {
      expect(checkWorkTaskTransition(s, s).ok).toBe(true);
    }
  });

  test("exactly the listed moves are allowed, out of all 25 status pairs", () => {
    const allowed: Record<WorkTaskStatus, WorkTaskStatus[]> = {
      todo: ["in_progress", "blocked"],
      in_progress: ["in_review", "done", "blocked"],
      in_review: ["done", "blocked"],
      blocked: ["in_progress"],
      done: [],
    };
    for (const from of WORK_TASK_STATUSES as readonly WorkTaskStatus[]) {
      for (const to of WORK_TASK_STATUSES as readonly WorkTaskStatus[]) {
        const expected = from === to || allowed[from].includes(to);
        expect([from, to, checkWorkTaskTransition(from, to).ok]).toEqual([from, to, expected]);
      }
    }
  });
});

describe("RN-2 / RN-3 who may change a task (CEO 2026-12-10)", () => {
  test("admin_ph and director change any task and may assign it", () => {
    expect(workTaskScope(["admin_ph"], true)).toEqual({ ok: true, scope: "any" });
    expect(workTaskScope(["director"], false)).toEqual({ ok: true, scope: "any" });
    expect(workTaskScope(["director"], true)).toEqual({ ok: true, scope: "any" });
  });

  test("staff changes only its own tasks and cannot assign", () => {
    expect(workTaskScope(["staff"], false)).toEqual({ ok: true, scope: "assigned" });
    expect(workTaskScope(["staff"], true)).toEqual({ ok: false, code: "forbidden" });
  });

  test("porteria, accountant and residentes cannot write, with or without an assignment", () => {
    for (const roles of [["porteria"], ["accountant"], ["residente"], ["copropietario"], []]) {
      expect(workTaskScope(roles, false)).toEqual({ ok: false, code: "forbidden" });
      expect(workTaskScope(roles, true)).toEqual({ ok: false, code: "forbidden" });
    }
  });

  test("a staff user who also holds director is a manager, not limited to assigned tasks", () => {
    expect(workTaskScope(["staff", "director"], true)).toEqual({ ok: true, scope: "any" });
  });
});

describe("priority and SLA (D-6, operational proposal)", () => {
  test("an emergency task is due two hours after it is reported", () => {
    const reported = new Date(now);
    expect(slaDueAt("emergency", reported)?.getTime()).toBe(reported.getTime() + 2 * H);
    expect(EMERGENCY_RESPONSE_MS).toBe(2 * H);
  });

  test("the window is configurable per coproperty", () => {
    const reported = new Date(now);
    expect(slaDueAt("emergency", reported, 30 * 60_000)?.getTime()).toBe(reported.getTime() + 30 * 60_000);
  });

  test("routine and high tasks have no SLA in the spec", () => {
    expect(slaDueAt("routine", now)).toBeNull();
    expect(slaDueAt("high", now)).toBeNull();
  });

  test("a task past its due time is overdue unless it is done", () => {
    expect(isOverdue({ status: "in_progress", due_at: at(-H) }, now)).toBe(true);
    expect(isOverdue({ status: "done", due_at: at(-H) }, now)).toBe(false);
    expect(isOverdue({ status: "todo", due_at: at(H) }, now)).toBe(false);
    expect(isOverdue({ status: "todo", due_at: null }, now)).toBe(false);
  });
});

describe("D-3 PQRS source link (RN-10)", () => {
  test("a PQRS routed to M11 yields a task whose source is the case", () => {
    expect(pqrsTaskSource({ id: "pqrs-007", routed_to: "M11" })).toEqual({
      ok: true,
      source_type: "pqrs",
      source_id: "pqrs-007",
    });
  });

  test("a PQRS routed to any other module yields no task", () => {
    for (const routed_to of ["M5", "M21", "M25", "M33"]) {
      expect(pqrsTaskSource({ id: "pqrs-007", routed_to })).toEqual({ ok: false, code: "not_maintenance" });
    }
  });
});

describe("D-12 blackout export for M7", () => {
  const areaBbq = "area-bbq";
  const win = (startsInH: number, lengthH: number) => ({
    startsAt: at(startsInH * H),
    endsAt: at((startsInH + lengthH) * H),
  });

  test("open orders for the area export their window", () => {
    const orders = [
      { status: "in_progress" as const, areaId: areaBbq, ...win(24, 3) },
      { status: "blocked" as const, areaId: areaBbq, ...win(48, 2) },
    ];
    expect(blackoutsForArea(orders, areaBbq, now)).toEqual([win(24, 3), win(48, 2)]);
  });

  test("a done order blocks nothing", () => {
    const orders = [{ status: "done" as const, areaId: areaBbq, ...win(24, 3) }];
    expect(blackoutsForArea(orders, areaBbq, now)).toEqual([]);
  });

  test("an order whose window already ended blocks nothing", () => {
    const orders = [{ status: "in_progress" as const, areaId: areaBbq, startsAt: at(-5 * H), endsAt: at(-H) }];
    expect(blackoutsForArea(orders, areaBbq, now)).toEqual([]);
  });

  test("orders of another area, or with no area, do not leak into this one", () => {
    const orders = [
      { status: "in_progress" as const, areaId: "area-salon", ...win(24, 3) },
      { status: "in_progress" as const, areaId: null, ...win(24, 3) },
    ];
    expect(blackoutsForArea(orders, areaBbq, now)).toEqual([]);
  });

  test("the export has the Window shape that M7 checkBlackout consumes", () => {
    const [w] = blackoutsForArea([{ status: "todo", areaId: areaBbq, ...win(30, 1) }], areaBbq, now);
    expect(w).toBeDefined();
    expect(Object.keys(w ?? {}).sort()).toEqual(["endsAt", "startsAt"]);
  });
});

// #867: the work_task triple (area_id, starts_at, ends_at) is atomic -- all null blocks nothing,
// a complete valid window blocks the area while the order is not done, anything else is refused.
describe("#867 work order area window (atomic triple)", () => {
  const areaBbq = "area-bbq";
  const win = (startsInH: number, lengthH: number) => ({
    startsAt: at(startsInH * H),
    endsAt: at((startsInH + lengthH) * H),
  });

  test("the all-null triple is valid and blocks nothing", () => {
    const triple = { areaId: null, startsAt: null, endsAt: null };
    expect(checkWorkOrderWindow(triple)).toEqual({ ok: true, window: null });
    expect(workOrderBlackout({ status: "in_progress", ...triple })).toBeNull();
  });

  test("a complete valid window is the blackout of an open order", () => {
    const triple = { areaId: areaBbq, ...win(24, 3) };
    expect(checkWorkOrderWindow(triple)).toEqual({ ok: true, window: triple });
    expect(workOrderBlackout({ status: "todo", ...triple })).toEqual(triple);
    expect(workOrderBlackout({ status: "blocked", ...triple })).toEqual(triple);
  });

  test("a done order keeps its window on the task but exports no blackout", () => {
    const triple = { areaId: areaBbq, ...win(24, 3) };
    expect(workOrderBlackout({ status: "done", ...triple })).toBeNull();
  });

  test("a partial triple is refused, whichever field is missing", () => {
    const full = { areaId: areaBbq, ...win(24, 3) };
    expect(checkWorkOrderWindow({ ...full, areaId: null })).toEqual({ ok: false, code: "invalid_window" });
    expect(checkWorkOrderWindow({ ...full, startsAt: null })).toEqual({ ok: false, code: "invalid_window" });
    expect(checkWorkOrderWindow({ ...full, endsAt: null })).toEqual({ ok: false, code: "invalid_window" });
    expect(checkWorkOrderWindow({ areaId: areaBbq, startsAt: null, endsAt: null })).toEqual({
      ok: false,
      code: "invalid_window",
    });
  });

  test("an empty area, a non-date instant or an inverted range is refused", () => {
    const full = { areaId: areaBbq, ...win(24, 3) };
    expect(checkWorkOrderWindow({ ...full, areaId: "  " })).toEqual({ ok: false, code: "invalid_window" });
    expect(checkWorkOrderWindow({ ...full, startsAt: new Date("nope") })).toEqual({ ok: false, code: "invalid_window" });
    expect(checkWorkOrderWindow({ areaId: areaBbq, startsAt: full.endsAt, endsAt: full.startsAt })).toEqual({
      ok: false,
      code: "invalid_window",
    });
    expect(checkWorkOrderWindow({ areaId: areaBbq, startsAt: full.startsAt, endsAt: full.startsAt })).toEqual({
      ok: false,
      code: "invalid_window",
    });
  });
});
