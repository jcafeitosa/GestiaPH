import { z } from "zod";
import { apiGet, apiPost } from "@/api/client.ts";

// M17 Encuestas client. Mirrors apps/api/src/modules/polls (handlers/store):
// list/create/publish/close/vote/results. A poll is never an assembly vote (M10).

export const POLL_KINDS = ["sondeo", "votacion_simple", "votacion_multiple", "likert"] as const;
export type PollKind = (typeof POLL_KINDS)[number];

const pollSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  kind: z.enum(POLL_KINDS),
  status: z.enum(["draft", "published", "closed"]),
  opens_at: z.string(),
  closes_at: z.string(),
  disclaimer_key: z.string(),
  anonymous: z.boolean(),
  options: z.array(z.object({ id: z.string().uuid(), label: z.string(), position: z.number().int() })),
});
export type Poll = z.infer<typeof pollSchema>;

const listSchema = z.object({ items: z.array(pollSchema), disclaimer: z.string() });
const oneSchema = z.object({ poll: pollSchema });

export async function fetchPolls(): Promise<{ items: Poll[]; disclaimer: string }> {
  return listSchema.parse(await apiGet("/v1/polls"));
}

export type CreatePollInput = {
  title: string;
  kind: PollKind;
  options: string[];
  opensAt: string;
  closesAt: string;
  allowResidents: boolean;
  anonymous: boolean;
};

export async function createPoll(input: CreatePollInput): Promise<Poll> {
  const body: Record<string, unknown> = {
    title: input.title,
    kind: input.kind,
    opensAt: input.opensAt,
    closesAt: input.closesAt,
    allowResidents: input.allowResidents,
    anonymous: input.anonymous,
  };
  // Likert options are fixed server-side (1..5); maxChoices only applies to multiple choice.
  if (input.kind !== "likert") body.options = input.options;
  if (input.kind === "votacion_multiple") body.maxChoices = Math.max(1, input.options.length - 1);
  return oneSchema.parse(await apiPost("/v1/polls", body)).poll;
}

export async function publishPoll(id: string): Promise<Poll> {
  return oneSchema.parse(await apiPost(`/v1/polls/${id}/publish`)).poll;
}

export async function closePoll(id: string): Promise<Poll> {
  return oneSchema.parse(await apiPost(`/v1/polls/${id}/close`)).poll;
}

const voteSchema = z.object({ voted: z.boolean(), changed: z.boolean() });

export async function castVote(pollId: string, optionIds: string[]): Promise<{ changed: boolean }> {
  return voteSchema.parse(await apiPost(`/v1/polls/${pollId}/votes`, { optionIds }));
}

const resultsSchema = z.object({
  results: z.union([
    z.object({ visible: z.literal(false), reason: z.enum(["not_closed", "not_public"]) }),
    z.object({
      visible: z.literal(true),
      totalResponses: z.number().int().nonnegative(),
      suppressed: z.boolean(),
      options: z.array(z.object({ optionId: z.string(), votes: z.number().int().nonnegative().nullable() })),
    }),
  ]),
});
export type PollResults = z.infer<typeof resultsSchema>["results"];

export async function fetchPollResults(id: string): Promise<PollResults> {
  return resultsSchema.parse(await apiGet(`/v1/polls/${id}/results`)).results;
}

/** Pure selection rule shared by the page and its tests: single-choice kinds keep at most one. */
export function toggleSelection(kind: PollKind, selected: readonly string[], optionId: string): string[] {
  if (kind !== "votacion_multiple") return [optionId];
  return selected.includes(optionId) ? selected.filter((id) => id !== optionId) : [...selected, optionId];
}

/** Roles per action, mirroring poll-rules.ts in the API. */
export const POLL_MANAGE_ROLES = ["admin_ph", "presidente_consejo"] as const;
export const POLL_RESULTS_ROLES = [
  "admin_ph",
  "presidente_consejo",
  "consejero",
  "secretario_consejo",
  "tesorero_consejo",
] as const;
export const POLL_VOTE_ROLES = ["copropietario", "residente"] as const;

export function pollCapabilities(roles: readonly string[]) {
  const has = (allowed: readonly string[]) => roles.some((r) => allowed.includes(r));
  return {
    canManage: has(POLL_MANAGE_ROLES),
    canClose: roles.includes("admin_ph"),
    canSeeResults: has(POLL_RESULTS_ROLES),
    canVote: has(POLL_VOTE_ROLES),
  };
}
