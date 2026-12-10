// M67 / ADR-030 S3: spatial tree service against a real Postgres. Runs only when TEST_DATABASE_URL is set.
import { describe, expect, test, beforeAll } from "bun:test";
import { coproperties, managementCompanies } from "../../db/schema.ts";
import { db } from "../../db/client.ts";
import {
  applySpaceTemplate,
  createSpaceNode,
  listSpaceNodes,
  SpaceNodeParentNotFoundError,
  SpaceNodeRuleError,
  SpaceNodeTemplateError,
} from "./service.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("M67 spatial tree service (Postgres)", () => {
  const mcId = crypto.randomUUID();
  const coA = crypto.randomUUID();
  const coB = crypto.randomUUID();
  const ctxA = { userId: `m67s-a-${crypto.randomUUID()}`, copropertyId: coA, managementCompanyId: mcId };
  const ctxB = { userId: `m67s-b-${crypto.randomUUID()}`, copropertyId: coB, managementCompanyId: mcId };
  let foreignTorre = "";

  beforeAll(async () => {
    await db.insert(managementCompanies).values({ id: mcId, legalName: "M67 svc" });
    await db.insert(coproperties).values([
      { id: coA, managementCompanyId: mcId, displayName: "A", countryCode: "CO" },
      { id: coB, managementCompanyId: mcId, displayName: "B", countryCode: "CO" },
    ]);
    const torre = await createSpaceNode(ctxB, { parentId: null, kind: "torre", code: "T1", name: "Torre B", sort: 0 });
    foreignTorre = torre.id;
  });

  test("T2 template creates towers and floors, parents first", async () => {
    const rows = await applySpaceTemplate(ctxA, "T2", { towers: 2, floors: 3 });
    expect(rows.filter((r) => r.kind === "torre")).toHaveLength(2);
    expect(rows.filter((r) => r.kind === "piso")).toHaveLength(6);
    expect((await listSpaceNodes(ctxA)).length).toBe(8);
  });

  test("a second template on a non-empty tree is refused", async () => {
    await expect(applySpaceTemplate(ctxA, "T1", { floors: 1 })).rejects.toBeInstanceOf(SpaceNodeTemplateError);
  });

  test("create under another tenant's node answers not found", async () => {
    await expect(
      createSpaceNode(ctxA, { parentId: foreignTorre, kind: "piso", code: "1", name: "Piso", sort: 0 }),
    ).rejects.toBeInstanceOf(SpaceNodeParentNotFoundError);
  });

  test("a kind outside the parent's allowed children is a rule violation", async () => {
    const torre = (await listSpaceNodes(ctxA)).find((n) => n.kind === "torre");
    expect(torre).toBeDefined();
    await expect(
      createSpaceNode(ctxA, { parentId: torre!.id, kind: "etapa", code: "E1", name: "Etapa", sort: 0 }),
    ).rejects.toBeInstanceOf(SpaceNodeRuleError);
  });

  test("tenant B only sees its own tree", async () => {
    const rows = await listSpaceNodes(ctxB);
    expect(rows.map((r) => r.id)).toEqual([foreignTorre]);
  });
});
