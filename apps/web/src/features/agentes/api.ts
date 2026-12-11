import type { AgentDetail, AgentSummary } from "./types.ts";
import { MOCK_AGENTS } from "./mock-data.ts";

// MOCK DATA: the agent runtime API is not in main yet. Every call below returns in-memory fixtures.
// Replace `mockAgentesApi` with real requests once the endpoints exist; pages keep the same types.
export interface AgentesApi {
  listAgents(): Promise<AgentSummary[]>;
  getAgent(id: string): Promise<AgentDetail | null>;
}

export const AGENTES_DATA_IS_MOCK = true;

const mockAgentesApi: AgentesApi = {
  async listAgents() {
    return MOCK_AGENTS.map(({ description: _description, scopes: _scopes, ...summary }) => summary);
  },
  async getAgent(id) {
    return MOCK_AGENTS.find((agent) => agent.id === id) ?? null;
  },
};

export const agentesApi: AgentesApi = mockAgentesApi;
