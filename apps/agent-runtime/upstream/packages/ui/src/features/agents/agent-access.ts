import type { AppTranslate } from "@gestiaph/i18n";
import type { AgentProfile } from "../../data";

export function agentAccessLockLabel(agent: Pick<AgentProfile, "access">, t: AppTranslate): string {
  return agent.access === "workspace" ? t("agent.access.workspaceOnly") : "";
}
