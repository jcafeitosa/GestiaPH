import { z } from "zod";

/** Encuestas y votación ligera (M17). Shapes match apps/api/src/modules/polls (store.ts, handlers.ts). */

export const POLL_KIND_VALUES = ["sondeo", "votacion_simple", "votacion_multiple", "likert"] as const;
export const POLL_STATUS_VALUES = ["draft", "published", "closed"] as const;

export const pollOptionSchema = z.object({
  id: z.uuid(),
  label: z.string(),
  position: z.number().int().nonnegative(),
});

export const pollSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  kind: z.enum(POLL_KIND_VALUES),
  status: z.enum(POLL_STATUS_VALUES),
  opens_at: z.string(),
  closes_at: z.string(),
  disclaimer_key: z.string(),
  anonymous: z.boolean(),
  options: z.array(pollOptionSchema),
});

/** Every poll response repeats the non-binding disclaimer (spec M17 §6). */
export const pollDisclaimerSchema = z.string().min(1);

export const pollsListSchema = z.object({
  items: z.array(pollSchema),
  disclaimer: pollDisclaimerSchema,
});

/** POST /v1/polls body. Options are required unless the kind is likert (fixed scale). */
export const pollCreateBodySchema = z.object({
  title: z.string().min(1).max(160),
  kind: z.enum(POLL_KIND_VALUES),
  opensAt: z.iso.datetime({ offset: true }),
  closesAt: z.iso.datetime({ offset: true }),
  options: z.array(z.string().min(1)).min(2).max(12).optional(),
  oneVotePerUnit: z.boolean().optional(),
  allowChange: z.boolean().optional(),
  anonymous: z.boolean().optional(),
  maxChoices: z.number().int().min(1).optional(),
  allowResidents: z.boolean().optional(),
  liveResults: z.boolean().optional(),
});

export const pollCreatedSchema = z.object({
  poll: pollSchema,
  disclaimer: pollDisclaimerSchema,
});

export const pollDetailSchema = z.object({
  poll: pollSchema,
});

/** POST /v1/polls/:id/votes body: the chosen option ids and, optionally, the unit they vote for. */
export const pollVoteBodySchema = z.object({
  optionIds: z.array(z.uuid()).min(1),
  unitId: z.uuid().nullable().optional(),
});

/** 201 on the first vote, 200 when an allowed change replaces it (changed: true). */
export const pollVotedSchema = z.object({
  voted: z.literal(true),
  changed: z.boolean(),
});

/** Results stay hidden until close (RN-5) and suppressed below the minimum number of respondents (RN-6). */
export const pollResultsViewSchema = z.union([
  z.object({
    visible: z.literal(false),
    reason: z.enum(["not_closed", "not_public"]),
  }),
  z.object({
    visible: z.literal(true),
    totalResponses: z.number().int().nonnegative(),
    suppressed: z.boolean(),
    options: z.array(
      z.object({
        optionId: z.uuid(),
        votes: z.number().int().nonnegative().nullable(),
      }),
    ),
  }),
]);

export const pollResultsSchema = z.object({
  results: pollResultsViewSchema,
  disclaimer: pollDisclaimerSchema,
});

/** GET /v1/polls/:id/export answers text/csv after close; the schema documents the body as text. */
export const pollExportCsvSchema = z.string();

export type Poll = z.infer<typeof pollSchema>;
