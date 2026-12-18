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
  // #867: the atomic area window (migration 0141); all three null blocks no reservation.
  area_id: z.string().nullable().optional(),
  starts_at: z.string().nullable().optional(),
  ends_at: z.string().nullable().optional(),
});

export const workTasksListSchema = z.object({
  items: z.array(workTaskSchema),
});

/**
 * PATCH /v1/workforce/tasks/:id. status is required. assignee_user_id may be sent only by admin_ph or director
 * (staff gets 403 forbidden_role when it is present); null unassigns the task. The optional area window
 * (area_id, starts_at, ends_at, #867) is atomic: send all three to set it, all three null to clear it;
 * an absent field keeps the stored value. An invalid window answers 400 invalid_window, an unknown
 * area 404 unknown_area.
 */
export const workTaskPatchBodySchema = z.object({
  status: z.enum(workTaskStatusValues),
  assignee_user_id: z.string().nullable().optional(),
  area_id: z.string().min(1).nullable().optional(),
  starts_at: z.string().min(1).nullable().optional(),
  ends_at: z.string().min(1).nullable().optional(),
});

export const workTaskResponseSchema = z.object({
  task: workTaskSchema,
});

// M11: create a work task from a PQRS (POST /v1/pqrs/:id/work-task). Priority is required; admin_ph and director only.
// The optional atomic area window (#867) makes the new order block the area from creation.
export const workTaskFromPqrsBodySchema = z.object({
  priority: z.enum(["routine", "high", "emergency"]),
  area_id: z.string().min(1).nullable().optional(),
  starts_at: z.string().min(1).nullable().optional(),
  ends_at: z.string().min(1).nullable().optional(),
});

export const workTaskFromPqrsResponseSchema = z.object({
  task: workTaskSchema,
  created: z.boolean(),
});
