// Pure projection of one agent into the catalog read shape, version 1.
// Source shape: AgentSummary in packages/contracts/src/ipc-agents.ts (d97af057).
// Only the four fields below cross this boundary; every other field of the
// source (provider, model, settings, workspacePath, preview, ...) is dropped.
// Access (org/user) is not part of the payload; the authenticated caller scopes it.

export const AGENT_CATALOG_ENTRY_VERSION = 1 as const;

export interface AgentCatalogEntryV1 {
  readonly version: typeof AGENT_CATALOG_ENTRY_VERSION;
  readonly id: string;
  readonly name: string;
  readonly title: string;
  readonly updatedAt: string | null;
}

export function projectAgentCatalogEntry(value: unknown): AgentCatalogEntryV1 | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const { id, name, title, updatedAt } = source;
  if (typeof id !== "string") return null;
  if (typeof name !== "string") return null;
  if (typeof title !== "string") return null;
  if (updatedAt !== null && typeof updatedAt !== "string") return null;
  return { version: AGENT_CATALOG_ENTRY_VERSION, id, name, title, updatedAt };
}
