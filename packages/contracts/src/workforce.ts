import { z } from "zod";

export const workTaskSchema = z.object({
  id: z.string(),
  copropertyId: z.string().uuid(),
  title: z.string(),
  status: z.enum([
    "todo",
    "in_progress",
    "in_review",
    "done",
    "blocked",
  ]),
  priority: z.enum(["routine", "high", "emergency"]),
  source_type: z.enum(["manual", "pqrs", "mqtt", "inspection", "preventive_plan"]),
  source_id: z.string().nullable(),
  due_at: z.string().nullable(),
});

export const workTasksListSchema = z.object({
  items: z.array(workTaskSchema),
});