// Pure view-model for the agents pages. No React or router imports, so it is unit-testable with bun test.
import { AGENTES_DATA_IS_MOCK } from "./api.ts";
import type { AgentDetail, AgentOrigin, AgentSummary } from "./types.ts";

/** Sub-pages filter by these origins; the platform origin is only visible in the full list. */
export type ListOrigin = Exclude<AgentOrigin, "plataforma">;

/** Single source for the example-data notice. Every page that can show agent data reads this. */
export function showExampleDataNotice(): boolean {
  return AGENTES_DATA_IS_MOCK;
}

export function filterAgentsByOrigin(
  rows: readonly AgentSummary[],
  origin?: ListOrigin,
): AgentSummary[] {
  return origin ? rows.filter((agent) => agent.origin === origin) : [...rows];
}

export type ListQuery = {
  isPending: boolean;
  isError: boolean;
  data: readonly AgentSummary[] | undefined;
};

export type ListState = "loading" | "error" | "empty" | "ready";

export function listState(query: ListQuery, origin?: ListOrigin): ListState {
  if (query.isError) return "error";
  if (query.isPending || query.data === undefined) return "loading";
  return filterAgentsByOrigin(query.data, origin).length === 0 ? "empty" : "ready";
}

export type DetailQuery = {
  isPending: boolean;
  isError: boolean;
  data: AgentDetail | null | undefined;
};

export type DetailState = "loading" | "error" | "not-found" | "ready";

export function detailState(query: DetailQuery): DetailState {
  if (query.isError) return "error";
  if (query.isPending || query.data === undefined) return "loading";
  return query.data === null ? "not-found" : "ready";
}
