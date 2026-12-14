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
  /** Window of the work (migration 0138). Both null when the order is not tied to an area. */
  startsAt: Date | null;
  endsAt: Date | null;
  /** Common area the work blocks. An order without an area blocks no reservation. */
  areaId: string | null;
};

/** The scheduling triple of a work order: area and window together, or everything null (#867). */
export type WorkOrderSchedule = {
  areaId: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
};

/**
 * #867: the blackout window one open work order contributes to reservation_blackout. An order is
 * open while it is not done and its window has not ended (D-12); without an area or a full window
 * it blocks no reservation. M11 writes this window as a source='work_order' row (store sync);
 * M7 then blocks reservations through the table alone.
 */
export function openWorkOrderBlackout(
  order: WorkOrderWindow,
  now: Date,
): (Window & { areaId: string }) | null {
  if (order.status === "done" || order.areaId === null || order.startsAt === null || order.endsAt === null) {
    return null;
  }
  if (order.endsAt.getTime() <= now.getTime()) return null;
  return { areaId: order.areaId, startsAt: order.startsAt, endsAt: order.endsAt };
}

/**
 * #867: merges a schedule patch over the stored triple. A field left undefined keeps the stored
 * value; null clears it. The result is either fully scheduled (area and a finite, non-empty
 * range) or fully null: a partial schedule would block the wrong area or window, so it is refused.
 */
export function resolveWorkOrderSchedule(
  current: WorkOrderSchedule,
  patch: Partial<WorkOrderSchedule>,
): { ok: true; schedule: WorkOrderSchedule } | { ok: false; code: "invalid_window" } {
  const schedule: WorkOrderSchedule = {
    areaId: patch.areaId !== undefined ? patch.areaId : current.areaId,
    startsAt: patch.startsAt !== undefined ? patch.startsAt : current.startsAt,
    endsAt: patch.endsAt !== undefined ? patch.endsAt : current.endsAt,
  };
  const parts = [schedule.areaId, schedule.startsAt, schedule.endsAt];
  if (parts.every((part) => part === null)) return { ok: true, schedule };
  if (parts.some((part) => part === null)) return { ok: false, code: "invalid_window" };
  const startsAt = schedule.startsAt as Date;
  const endsAt = schedule.endsAt as Date;
  if (
    !Number.isFinite(startsAt.getTime()) ||
    !Number.isFinite(endsAt.getTime()) ||
    startsAt.getTime() >= endsAt.getTime()
  ) {
    return { ok: false, code: "invalid_window" };
  }
  return { ok: true, schedule };
}

/**
 * D-12 (spec status: pendente CEO + CPO; spec recommendation: the M7 block and the preventive calendar stay outside M11).
 * M11 only exports the blackout intervals of open work orders for one area. M7 decides how to use them (RN-7, checkBlackout).
 * An order is open while its status is not done and its window has not ended.
 * [DECIDIDO-CEO 2026-12-10, revogavel]
 */
export function blackoutsForArea(orders: readonly WorkOrderWindow[], areaId: string, now: Date): Window[] {
  const windows: Window[] = [];
  for (const order of orders) {
    const open = openWorkOrderBlackout(order, now);
    if (open && open.areaId === areaId) windows.push({ startsAt: open.startsAt, endsAt: open.endsAt });
  }
  return windows;
}

// Legal: M11 encodes no PQRS response deadline (RN-9, Q-3, D-13). The law and the matrix of PQRS types are with counsel.
// [RESOLVIDO-PROVISORIO, revisao juridica pendente]
