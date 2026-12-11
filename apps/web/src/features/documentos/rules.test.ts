import { describe, expect, test } from "bun:test";
import type { Role } from "../types.ts";
import {
  assetActions,
  canDownloadAsset,
  canRequestSignature,
  canViewAccessLog,
  editableCategories,
  fileProblem,
  hasStaffDocumentAccess,
  normalizeTitle,
  viewableCategories,
} from "./rules.ts";

describe("documentos role matrix", () => {
  test("porteria and staff have no document access", () => {
    expect(hasStaffDocumentAccess(["porteria"])).toBe(false);
    expect(hasStaffDocumentAccess(["staff"])).toBe(false);
  });

  test("only admin_ph and secretario_consejo can edit GOV, and accountant edits FIN only", () => {
    expect(editableCategories(["secretario_consejo"])).toEqual(["GOV", "REG", "PRV", "INS", "SST"]);
    expect(editableCategories(["accountant"])).toEqual(["FIN"]);
    expect(editableCategories(["director"])).toEqual([]);
  });

  test("LEG is visible to director but not to accountant", () => {
    expect(viewableCategories(["director"])).toContain("LEG");
    expect(viewableCategories(["accountant"])).not.toContain("LEG");
  });

  test("access log is restricted to director and revisor_fiscal", () => {
    expect(canViewAccessLog(["director"])).toBe(true);
    expect(canViewAccessLog(["revisor_fiscal"])).toBe(true);
    expect(canViewAccessLog(["admin_ph"])).toBe(false);
    expect(canViewAccessLog(["presidente_consejo"])).toBe(false);
  });

  test("only admin_ph sees the signature tab", () => {
    expect(canRequestSignature(["admin_ph"])).toBe(true);
    expect(canRequestSignature(["director"])).toBe(false);
  });
});

describe("documentos actions", () => {
  const draftGov = { category: "GOV", status: "draft" } as const;

  test("a consejero sees approve only, and it is disabled outside in_review", () => {
    const actions = assetActions(["consejero"], draftGov);
    expect(actions).toEqual([{ action: "approve", enabled: false }]);
    expect(assetActions(["consejero"], { category: "GOV", status: "in_review" })).toEqual([{ action: "approve", enabled: true }]);
  });

  test("secretario sends to review and publishes, but cannot archive", () => {
    const actions = assetActions(["secretario_consejo"], draftGov).map((a) => a.action);
    expect(actions).toContain("submit_review");
    expect(actions).toContain("publish");
    expect(actions).not.toContain("archive");
    expect(actions).not.toContain("approve");
  });

  test("publish is enabled only when approved", () => {
    const approved = assetActions(["admin_ph"], { category: "GOV", status: "approved" }).find((a) => a.action === "publish");
    const draft = assetActions(["admin_ph"], draftGov).find((a) => a.action === "publish");
    expect(approved?.enabled).toBe(true);
    expect(draft?.enabled).toBe(false);
  });

  test("archived assets offer no state actions that the state machine rejects", () => {
    const actions = assetActions(["admin_ph"], { category: "GOV", status: "archived" });
    expect(actions.every((a) => !a.enabled)).toBe(true);
  });

  test("directors cannot upload or edit, but can publish and archive", () => {
    expect(assetActions(["director"], draftGov).map((a) => a.action)).toEqual(["publish", "archive"]);
  });
});

describe("documentos download", () => {
  test("residents download published resident-category assets only", () => {
    const roles: Role[] = ["residente"];
    expect(canDownloadAsset(roles, { category: "REG", status: "published" })).toBe(true);
    expect(canDownloadAsset(roles, { category: "REG", status: "draft" })).toBe(false);
    expect(canDownloadAsset(roles, { category: "LEG", status: "published" })).toBe(false);
  });
});

describe("documentos file and title checks", () => {
  test("rejects empty, oversize and unsupported files", () => {
    expect(fileProblem({ type: "application/pdf", size: 0 })).toBe("empty");
    expect(fileProblem({ type: "application/pdf", size: 26 * 1024 * 1024 })).toBe("too_large");
    expect(fileProblem({ type: "text/plain", size: 10 })).toBe("type");
    expect(fileProblem({ type: "application/pdf", size: 10 })).toBeNull();
  });

  test("normalizes titles and rejects blank or long ones", () => {
    expect(normalizeTitle("  Reglamento   2026 ")).toBe("Reglamento 2026");
    expect(normalizeTitle("   ")).toBeNull();
    expect(normalizeTitle("a".repeat(201))).toBeNull();
  });
});
