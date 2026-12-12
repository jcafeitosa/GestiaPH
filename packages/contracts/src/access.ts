import { z } from "zod";

// M12 control de acceso (PR 1, unlock command). Shapes match apps/api/src/access/door-unlock-handlers.ts.

/** POST /v1/access/doors/:id/unlock. Requires an Idempotency-Key header. The reason is mandatory (RN-3). */
export const doorUnlockBodySchema = z.object({
  reason: z.string().trim().min(1).max(280),
});

/** 201 when the command is queued, 200 on an idempotent replay of the same key. */
export const doorUnlockResponseSchema = z.object({
  command_id: z.string().uuid(),
  status: z.literal("queued"),
});
