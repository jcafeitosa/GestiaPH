// Pure view-model for the agents pages. No React or router imports, so it is unit-testable with bun test.
import type { AgentDetail, AgentSummary } from "./types.ts";

/** Sub-pages of the directory. */
export type ListOrigin = "personalizado" | "modelo";

/**
 * Sub-page semantics against the real backend: every agent the directory exposes carries a mandate created by
 * this copropiedad's administration, so "personalizado" is the full list. The backend exposes no agent template
 * catalog, so "modelo" is truthfully empty until one exists.
 */
export function filterAgentsByOrigin(
  rows: readonly AgentSummary[],
  origin?: ListOrigin,
): AgentSummary[] {
  return origin === "modelo" ? [] : [...rows];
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
