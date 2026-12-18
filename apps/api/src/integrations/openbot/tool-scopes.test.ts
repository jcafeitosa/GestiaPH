// RF-177 (#449): every agent/MCP tool carries an explicit minimum-privilege scope.
// Unknown tools and callers outside the scope are denied (fail closed).
import { describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import { OPENBOT_TOOL_IDS } from "./tools.ts";
import { TOOL_SCOPES, canInvokeTool, toolScope } from "./tool-scopes.ts";

describe("tool scopes (RF-177)", () => {
  test("every advertised tool has an explicit scope entry", () => {
    for (const id of OPENBOT_TOOL_IDS) {
      expect(toolScope(id), id).toBeDefined();
      expect(TOOL_SCOPES[id]).toBeDefined();
    }
    expect(Object.keys(TOOL_SCOPES).sort()).toEqual([...OPENBOT_TOOL_IDS].sort());
  });

  test("unknown tools are denied for every role set", () => {
    expect(canInvokeTool("gestiaph_delete_everything", [Role.ADMIN_PH])).toBe(false);
    expect(canInvokeTool("", [Role.ADMIN_PH])).toBe(false);
    expect(toolScope("gestiaph_delete_everything")).toBeUndefined();
  });

  test("PQRS read tools require a PQRS-handler role, never a plain resident", () => {
    for (const id of ["gestiaph_list_pqrs_open", "gestiaph_draft_pqrs_reply"] as const) {
      expect(canInvokeTool(id, [Role.ADMIN_PH])).toBe(true);
      expect(canInvokeTool(id, [Role.STAFF])).toBe(true);
      expect(canInvokeTool(id, [Role.RESIDENTE])).toBe(false);
      expect(canInvokeTool(id, [Role.PORTERIA])).toBe(false);
      expect(canInvokeTool(id, [Role.ACCOUNTANT])).toBe(false);
      expect(canInvokeTool(id, [])).toBe(false);
    }
  });

  test("the draft tool is the only write tool and it requires human confirmation", () => {
    const draft = toolScope("gestiaph_draft_pqrs_reply");
    expect(draft?.write).toBe(true);
    expect(draft?.requiresHumanConfirmation).toBe(true);
    for (const id of OPENBOT_TOOL_IDS) {
      if (id === "gestiaph_draft_pqrs_reply") continue;
      expect(toolScope(id)?.write, id).toBe(false);
      expect(toolScope(id)?.requiresHumanConfirmation, id).toBe(false);
    }
  });

  test("portfolio summary is scoped to cartera readers, not to every member", () => {
    expect(canInvokeTool("gestiaph_portfolio_summary", [Role.ACCOUNTANT])).toBe(true);
    expect(canInvokeTool("gestiaph_portfolio_summary", [Role.ADMIN_PH])).toBe(true);
    expect(canInvokeTool("gestiaph_portfolio_summary", [Role.TESORERO_CONSEJO])).toBe(true);
    expect(canInvokeTool("gestiaph_portfolio_summary", [Role.RESIDENTE])).toBe(false);
    expect(canInvokeTool("gestiaph_portfolio_summary", [Role.PORTERIA])).toBe(false);
    expect(canInvokeTool("gestiaph_portfolio_summary", [])).toBe(false);
  });

  test("self-scoped tools accept any tenant member (membership is the gate)", () => {
    for (const id of ["gestiaph_list_coproperties", "gestiaph_open_portal_pin"] as const) {
      expect(canInvokeTool(id, [Role.RESIDENTE])).toBe(true);
      expect(canInvokeTool(id, [Role.PORTERIA])).toBe(true);
    }
  });
});
