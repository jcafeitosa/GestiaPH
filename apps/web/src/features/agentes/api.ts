import type { AgentDetail, AgentSummary } from "./types.ts";
import { MOCK_AGENTS } from "./mock-data.ts";

// MOCK DATA: the agent runtime API is not in main yet. Every call below returns in-memory fixtures.
// Replace `mockAgentesApi` with real requests once the endpoints exist; pages keep the same types.
// Pages show the example-data notice from view-model.ts while this flag is true.
export const AGENTES_DATA_IS_MOCK = true;

export interface AgentesApi {
  listAgents(): Promise<AgentSummary[]>;
  getAgent(id: string): Promise<AgentDetail | null>;
}

const mockAgentesApi: AgentesApi = {
  async listAgents() {
    return MOCK_AGENTS.map(({ description: _description, scopes: _scopes, ...summary }) => structuredClone(summary));
  },
  async getAgent(id) {
    const found = MOCK_AGENTS.find((agent) => agent.id === id);
    // Return a copy so callers cannot mutate the fixture table.
    return found ? structuredClone(found) : null;
  },
};

export const agentesApi: AgentesApi = mockAgentesApi;
