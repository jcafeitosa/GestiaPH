// M11 work task and work order rules as pure functions. No database, no clock access: callers pass `now`.
// Source: docs/specs/modulos/M11-mantenimiento.md. Each decision is marked with its D-n or RN-n.
import type { Window } from "./reservation-policy.ts";
import { workTaskStatusTransitions } from "@gestiaph/contracts/workforce";

export const WORK_TASK_STATUSES = ["todo", "in_progress", "in_review", "done", "blocked"] as const;
export type WorkTaskStatus = (typeof WORK_TASK_STATUSES)[number];

export const WORK_TASK_PRIORITIES = ["routine", "high", "emergency"] as const;
export type WorkTaskPriority = (typeof WORK_TASK_PRIORITIES)[number];

export type WorkTaskPolicyError = "invalid_transition" | "forbidden";
export type WorkTaskPolicyResult = { ok: true } | { ok: false; code: WorkTaskPolicyError };

/**
 * D-1 (resolved, spec section 11.2): five kanban states, which prevail over the three states of debate-cpo and the six
 * states of the old OT spec. RN-6: the matrix is forward-only. Work moves todo -> in_progress -> in_review -> done and
 * can be blocked and unblocked. A done task has no outgoing move: reopening is reserved to the resident within the
 * deadline, with an audit trail, and has no route yet. Same-status writes pass this rule; the store refuses those that
 * do not change the assignee. [DECIDIDO-CEO 2026-12-11, revogable: adopted from the spec/critic recommendation]
 */
const TRANSITIONS: Record<WorkTaskStatus, readonly WorkTaskStatus[]> = workTaskStatusTransitions;

/** RN-6: a status change must follow TRANSITIONS. Same status is allowed. */
export function checkWorkTaskTransition(from: WorkTaskStatus, to: WorkTaskStatus): WorkTaskPolicyResult {
  if (from === to) return { ok: true };
  if (!TRANSITIONS[from].includes(to)) return { ok: false, code: "invalid_transition" };
  return { ok: true };
}

export function isWorkTaskStatus(value: unknown): value is WorkTaskStatus {
  return typeof value === "string" && (WORK_TASK_STATUSES as readonly string[]).includes(value);
}

/**
 * RN-2 / RN-3 and CEO decision 2026-12-10: admin_ph and director change the status of any task and may assign it.
 * Staff changes the status of tasks assigned to it only, and cannot assign (migration 0030). Other roles, porteria
 * included, cannot write. The returned scope tells the store whether to filter by assignee.
 */
export type WorkTaskScope = "any" | "assigned";

export function workTaskScope(
  roles: readonly string[],
  changesAssignee: boolean,
): { ok: true; scope: WorkTaskScope } | { ok: false; code: "forbidden" } {
  const manager = roles.includes("admin_ph") || roles.includes("director");
  if (manager) return { ok: true, scope: "any" };
  if (roles.includes("staff") && !changesAssignee) return { ok: true, scope: "assigned" };
  return { ok: false, code: "forbidden" };
}

/**
 * D-6 (spec status: aceita, delegated to the coordinator): emergency tasks must be answered within 2 h, configurable
 * per coproperty. This is an operational proposal, not a legal rule. Routine and high tasks have no SLA in the spec.
 * [DECIDIDO-CEO 2026-12-10, revogavel]
 */
export const EMERGENCY_RESPONSE_MS = 2 * 60 * 60 * 1000;

/** The response deadline of a task, or null when its priority has no SLA. */
export function slaDueAt(
  priority: WorkTaskPriority,
  reportedAt: Date,
  emergencyWindowMs: number = EMERGENCY_RESPONSE_MS,
): Date | null {
  if (priority !== "emergency") return null;
  return new Date(reportedAt.getTime() + emergencyWindowMs);
}

/** A task is overdue when it has a due time in the past and is not done. */
export function isOverdue(task: { status: WorkTaskStatus; due_at: Date | null }, now: Date): boolean {
  return task.due_at !== null && task.status !== "done" && task.due_at.getTime() < now.getTime();
}

/**
 * D-3 (resolved, spec section 11.2): a PQRS routed to M11 creates a task whose source is the case. The task id is the
 * case id, so a case can produce at most one task (RN-10). The store enforces it with the primary key.
 */
export function pqrsTaskSource(
  pqrs: { id: string; routed_to: string },
): { ok: true; source_type: "pqrs"; source_id: string } | { ok: false; code: "not_maintenance" } {
  if (pqrs.routed_to !== "M11") return { ok: false, code: "not_maintenance" };
  return { ok: true, source_type: "pqrs", source_id: pqrs.id };
}

export type WorkOrderWindow = {
  status: WorkTaskStatus;
  startsAt: Date;
  endsAt: Date;
  /** Common area the work blocks. An order without an area blocks no reservation. */
  areaId: string | null;
};

/**
 * D-12 (decided for #867): the M7 block stays outside M11, but the feed is the table, not a query:
 * while an order with an area window is open, M11 keeps its reservation_blackout row
 * (source='work_order') in sync and removes it on conclude (store.ts). This export remains the
 * pure shape of that rule for the in-memory seam: an order is open while its status is not done
 * and its window has not ended.
 * [DECIDIDO-CEO 2026-12-10, revogavel; wiring decided 2026-12-14, #867]
 */
export function blackoutsForArea(orders: readonly WorkOrderWindow[], areaId: string, now: Date): Window[] {
  return orders
    .filter((o) => o.areaId === areaId && o.status !== "done" && o.endsAt.getTime() > now.getTime())
    .map((o) => ({ startsAt: o.startsAt, endsAt: o.endsAt }));
}

/**
 * #867 (decision D-12): the area a work order blocks is stored on the task itself as an atomic
 * triple (areaId, startsAt, endsAt), migration 0139. All three null means the order blocks no
 * reservation; a complete triple with startsAt < endsAt is the window M11 writes to
 * reservation_blackout (source='work_order') while the order is open. A partial triple, an empty
 * area or an inverted/non-date range is refused before anything is written.
 */
export type WorkOrderWindowTriple = {
  areaId: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
};

export type WorkOrderBlackoutWindow = { areaId: string; startsAt: Date; endsAt: Date };

export type WorkOrderWindowResult =
  | { ok: true; window: WorkOrderBlackoutWindow | null }
  | { ok: false; code: "invalid_window" };

export function checkWorkOrderWindow(triple: WorkOrderWindowTriple): WorkOrderWindowResult {
  const { areaId, startsAt, endsAt } = triple;
  if (areaId === null && startsAt === null && endsAt === null) return { ok: true, window: null };
  if (
    areaId === null ||
    startsAt === null ||
    endsAt === null ||
    areaId.trim().length === 0 ||
    !Number.isFinite(startsAt.getTime()) ||
    !Number.isFinite(endsAt.getTime()) ||
    startsAt.getTime() >= endsAt.getTime()
  ) {
    return { ok: false, code: "invalid_window" };
  }
  return { ok: true, window: { areaId, startsAt, endsAt } };
}

/**
 * The blackout window an order writes while it is open, or null when it blocks nothing: a done
 * order (concluded) or an order without the triple. The stored triple of a done order is kept for
 * history; it simply stops blocking (RN-7).
 */
export function workOrderBlackout(
  task: WorkOrderWindowTriple & { status: WorkTaskStatus },
): WorkOrderBlackoutWindow | null {
  if (task.status === "done") return null;
  const checked = checkWorkOrderWindow(task);
  return checked.ok ? checked.window : null;
}

// Legal: M11 encodes no PQRS response deadline (RN-9, Q-3, D-13). The law and the matrix of PQRS types are with counsel.
// [RESOLVIDO-PROVISORIO, revisao juridica pendente]
