// Typed contract for the agents area. Pages depend only on these types, never on a data source.
// Matrix rows covered by this slice (M64 §16): 3 (/agentes), 4 (/agentes/personalizados), 5 (/agentes/modelos).
// Data source: GET /v1/gaos/agents (tenant mandates projection; mandateListEntrySchema in
// @gestiaph/contracts/agent-os). The backend has no agent registry, so there is no name, cargo, supervisor or
// template catalog to show: an agent is its id plus the newest mandate it holds in this copropiedad.

/** Mandate status (active | suspended | revoked) mapped to the web vocabulary in api.ts (M42 RN-11). */
export type AgentStatus = "activo" | "pausado" | "archivado";

export type AgentSummary = {
  id: string;
  status: AgentStatus;
  /** Module codes the newest mandate allows (for example "pqrs"). */
  modules: string[];
  /** Tool codes the newest mandate allows (for example "ledger.read"). */
  tools: string[];
  /** Creation date of the newest mandate (the backend stores no updated_at for mandates). */
  createdAt: string;
};

/** The directory detail is the same projection: the backend exposes no extra per-agent fields. */
export type AgentDetail = AgentSummary;
