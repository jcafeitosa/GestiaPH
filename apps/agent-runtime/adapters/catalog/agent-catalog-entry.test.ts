import { describe, expect, test } from "bun:test";
import { projectAgentCatalogEntry } from "./agent-catalog-entry";

const source = {
  id: "agent-demo-1",
  name: "Asistente de Compras",
  title: "Compras",
  description: "Demo",
  provider: "openai",
  model: "gpt-demo",
  workspacePath: "/private/workspace",
  access: "full",
  threadId: null,
  preview: "hola",
  updatedAt: "2026-05-01T10:00:00.000Z",
  avatarSeed: "seed",
  avatarHue: null,
};

describe("projectAgentCatalogEntry", () => {
  test("projects exactly the four catalog fields plus version", () => {
    expect(projectAgentCatalogEntry(source)).toEqual({
      version: 1,
      id: "agent-demo-1",
      name: "Asistente de Compras",
      title: "Compras",
      updatedAt: "2026-05-01T10:00:00.000Z",
    });
  });

  test("does not forward provider, workspace, access or preview fields", () => {
    const projected = projectAgentCatalogEntry(source);
    expect(Object.keys(projected ?? {}).sort()).toEqual(["id", "name", "title", "updatedAt", "version"]);
    expect(JSON.stringify(projected)).not.toContain("/private/workspace");
    expect(JSON.stringify(projected)).not.toContain("openai");
  });

  test("accepts updatedAt null", () => {
    expect(projectAgentCatalogEntry({ ...source, updatedAt: null })?.updatedAt).toBeNull();
  });

  test("rejects a missing updatedAt", () => {
    const { updatedAt: _omitted, ...withoutUpdatedAt } = source;
    expect(projectAgentCatalogEntry(withoutUpdatedAt)).toBeNull();
  });

  test.each([
    ["id", { id: 7 }],
    ["name", { name: null }],
    ["title", { title: undefined }],
    ["updatedAt", { updatedAt: 1714557600000 }],
  ])("rejects a non-string %s", (_field, override) => {
    expect(projectAgentCatalogEntry({ ...source, ...override })).toBeNull();
  });

  test.each([[null], [undefined], ["agent"], [42], [[source]]])("rejects non-object input %p", (value) => {
    expect(projectAgentCatalogEntry(value)).toBeNull();
  });

  test("does not mutate the source", () => {
    const copy = structuredClone(source);
    projectAgentCatalogEntry(source);
    expect(source).toEqual(copy);
  });
});
