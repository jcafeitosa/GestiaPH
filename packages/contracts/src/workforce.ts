import { z } from "zod";

export const workTaskStatusValues = ["todo", "in_progress", "in_review", "done", "blocked"] as const;
export const workTaskStatusTransitions = {
  todo: ["in_progress", "blocked"],
  in_progress: ["in_review", "done", "blocked"],
  in_review: ["done", "blocked"],
  blocked: ["in_progress"],
  done: [],
} as const satisfies Record<
  (typeof workTaskStatusValues)[number],
  readonly (typeof workTaskStatusValues)[number][]
>;

export const workTaskSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  title: z.string(),
  status: z.enum(workTaskStatusValues),
  priority: z.enum(["routine", "high", "emergency"]),
  source_type: z.enum(["manual", "pqrs", "mqtt", "inspection", "preventive_plan"]),
  source_id: z.string().nullable(),
  due_at: z.string().nullable(),
  assignee_user_id: z.string().nullable(),
  // Migration 0138 (#867): the area and window the order blocks for M7 reservations. All three
  // null when unscheduled; all three set (and mirrored as a source='work_order' blackout while
  // the order is open) otherwise.
  area_id: z.string().nullable(),
  starts_at: z.string().nullable(),
  ends_at: z.string().nullable(),
});

export const workTasksListSchema = z.object({
  items: z.array(workTaskSchema),
});

/**
 * PATCH /v1/workforce/tasks/:id. status is required. assignee_user_id may be sent only by admin_ph or director
 * (staff gets 403 forbidden_role when it is present); null unassigns the task. area_id/starts_at/ends_at
 * (#867) merge over the stored schedule: the merged triple must be all null (clears the block) or fully
 * set with starts_at before ends_at; a partial or inverted window answers 400 invalid_window. Sending
 * any schedule field is a manager act like assigning: staff gets 403 forbidden_role.
 */
export const workTaskPatchBodySchema = z.object({
  status: z.enum(workTaskStatusValues),
  assignee_user_id: z.string().nullable().optional(),
  area_id: z.string().nullable().optional(),
  starts_at: z.string().nullable().optional(),
  ends_at: z.string().nullable().optional(),
});

export const workTaskResponseSchema = z.object({
  task: workTaskSchema,
});

// M11: create a work task from a PQRS (POST /v1/pqrs/:id/work-task). Priority is required; admin_ph and director only.
// The optional schedule (#867) follows the PATCH rule: all null/absent, or area_id with a valid
// starts_at/ends_at window, which blocks reservations of that area while the order is open.
export const workTaskFromPqrsBodySchema = z.object({
  priority: z.enum(["routine", "high", "emergency"]),
  area_id: z.string().nullable().optional(),
  starts_at: z.string().nullable().optional(),
  ends_at: z.string().nullable().optional(),
});

export const workTaskFromPqrsResponseSchema = z.object({
  task: workTaskSchema,
  created: z.boolean(),
});
