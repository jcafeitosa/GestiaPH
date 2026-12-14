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
  // #867: common area blocked by the task and its window; null when the task blocks no area.
  area_id: z.string().nullable(),
  starts_at: z.string().nullable(),
  ends_at: z.string().nullable(),
});

export const workTasksListSchema = z.object({
  items: z.array(workTaskSchema),
});

/**
 * PATCH /v1/workforce/tasks/:id. status is required. assignee_user_id may be sent only by admin_ph or director
 * (staff gets 403 forbidden_role when it is present); null unassigns the task. #867: area_id, starts_at and
 * ends_at travel together (all three, or none); setting them is also a manager act, three nulls clear the
 * reservation blackout the open task writes, and a valid window on an open task blocks reservations (RN-7).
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
export const workTaskFromPqrsBodySchema = z.object({
  priority: z.enum(["routine", "high", "emergency"]),
});

export const workTaskFromPqrsResponseSchema = z.object({
  task: workTaskSchema,
  created: z.boolean(),
});
