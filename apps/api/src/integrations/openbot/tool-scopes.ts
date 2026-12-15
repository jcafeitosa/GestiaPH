// RF-177 (#449): minimum-privilege scopes for agent/MCP tools. Every tool the MCP server
// advertises names the roles allowed to invoke it, whether it writes, and whether a human
// must confirm before any effect. The map is a Record over the tool-id union, so adding a
// tool without a scope is a compile error; an unknown tool id at runtime is denied.
import { Role, hasAnyRole } from "../../auth/roles.ts";
import { PQRS_READ_ROLES } from "../../modules/operations/pqrs-read-roles.ts";
import type { OPENBOT_TOOL_IDS } from "./tools.ts";

export type ToolId = (typeof OPENBOT_TOOL_IDS)[number];

export type ToolScope = {
  /** Roles allowed to invoke the tool. Null = any authenticated tenant member (the membership itself is the gate). */
  roles: readonly string[] | null;
  /** True when invoking can change tenant data. Read-only tools stay false. */
  write: boolean;
  /** True when a human must confirm before any effect (the draft tool never sends). */
  requiresHumanConfirmation: boolean;
};

/** Cartera readers (mirror of the REST cartera gate): management, council shell, fiscal oversight. */
const PORTFOLIO_READ_ROLES: readonly string[] = [
  Role.ADMIN_PH,
  Role.DIRECTOR,
  Role.ACCOUNTANT,
  Role.PRESIDENTE_CONSEJO,
  Role.CONSEJERO,
  Role.TESORERO_CONSEJO,
  Role.SECRETARIO_CONSEJO,
  Role.REVISOR_FISCAL,
];

export const TOOL_SCOPES: Record<ToolId, ToolScope> = {
  // Own memberships only (listMembershipsForUser(ctx.userId)): self-scoped, any member.
  gestiaph_list_coproperties: { roles: null, write: false, requiresHumanConfirmation: false },
  // PQRS case list: same handler roles as the REST PQRS reads (shared predicate data).
  gestiaph_list_pqrs_open: { roles: PQRS_READ_ROLES, write: false, requiresHumanConfirmation: false },
  // Cartera summary: financial readers only. Still not implemented (no cartera read model).
  gestiaph_portfolio_summary: { roles: PORTFOLIO_READ_ROLES, write: false, requiresHumanConfirmation: false },
  // Drafts a reply; never sends. The one write-shaped tool, human-confirmed by construction.
  gestiaph_draft_pqrs_reply: { roles: PQRS_READ_ROLES, write: true, requiresHumanConfirmation: true },
  // Returns a portal URL for a module; no tenant data. Any member.
  gestiaph_open_portal_pin: { roles: null, write: false, requiresHumanConfirmation: false },
};

export function toolScope(toolId: string): ToolScope | undefined {
  return (TOOL_SCOPES as Record<string, ToolScope | undefined>)[toolId];
}

/** Fail closed: unknown tool ids and role sets outside the scope are denied. */
export function canInvokeTool(toolId: string, roles: readonly string[]): boolean {
  const scope = toolScope(toolId);
  if (!scope) return false;
  if (scope.roles === null) return true;
  return hasAnyRole(roles, scope.roles);
}
