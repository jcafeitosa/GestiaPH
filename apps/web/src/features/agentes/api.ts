import {
  agentMandateListResponseSchema,
  agentMandateResponseSchema,
  type MandateListEntry,
} from "@gestiaph/contracts/agent-os";
import { ApiError, apiGetParsed } from "@/api/client.ts";
import type { AgentDetail, AgentStatus, AgentSummary } from "./types.ts";

// Real authenticated directory: GET /v1/gaos/agents (tenant mandates projection). The client sends the session
// cookie and X-Coproperty-Id; the backend answers 401 without a session and 403 without organization or role.
const STATUS_BY_MANDATE: Record<MandateListEntry["status"], AgentStatus> = {
  active: "activo",
  suspended: "pausado",
  revoked: "archivado",
};

function toSummary(entry: MandateListEntry): AgentSummary {
  return {
    id: entry.agent_id,
    status: STATUS_BY_MANDATE[entry.status],
    modules: entry.modules,
    tools: entry.tools,
    createdAt: entry.created_at,
  };
}

export interface AgentesApi {
  listAgents(): Promise<AgentSummary[]>;
  getAgent(id: string): Promise<AgentDetail | null>;
}

export const agentesApi: AgentesApi = {
  async listAgents() {
    const { agents } = await apiGetParsed("/v1/gaos/agents", agentMandateListResponseSchema);
    return agents.map(toSummary);
  },
  async getAgent(id) {
    try {
      const { agent } = await apiGetParsed(
        `/v1/gaos/agents/${encodeURIComponent(id)}`,
        agentMandateResponseSchema,
      );
      return toSummary(agent);
    } catch (error) {
      // 404 agent_not_found: no mandate for that agent in this copropiedad (another tenant's agent reads the same).
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  },
};
