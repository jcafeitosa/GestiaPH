// Typed contract for the agents area. Pages depend only on these types, never on a data source.
// Matrix rows covered by this slice (M64 §16): 3 (/agentes), 4 (/agentes/personalizados), 5 (/agentes/modelos).

export type AgentOrigin = "plataforma" | "personalizado" | "modelo";

export type AgentStatus = "activo" | "pausado" | "archivado";

export type AgentSummary = {
  id: string;
  name: string;
  origin: AgentOrigin;
  status: AgentStatus;
  /** Cargo (job role) the agent holds in the copropiedad, as defined in M52. */
  cargo: string;
  /** Human supervisor who answers for the agent. */
  supervisor: string;
  updatedAt: string;
};

export type AgentDetail = AgentSummary & {
  description: string;
  /** Human-readable list of what the agent may read or do. */
  scopes: string[];
};
