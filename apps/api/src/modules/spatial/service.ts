// M67 / ADR-030 S3: persistence for the copropiedad spatial tree. Every read and write runs inside
// withTenantContext, so RLS (FORCE, by coproperty_id) is the enforcement; the WHERE clauses are
// defence in depth. Rules come from tree.ts; this module only loads, validates and inserts.
import { and, asc, eq } from "drizzle-orm";
import { spaceNodes } from "../../db/schema.ts";
import { withTenantContext, type DbTx, type TenantScope } from "../../tenant/rls.ts";
import { writeOrDuplicate } from "../directorio/service.ts";
import {
  buildTemplatePlan,
  hasDuplicateSiblingCodes,
  ROOT,
  validateNodeInsert,
  type NodeCheck,
  type SpaceNodeKind,
  type TypologyId,
} from "./tree.ts";

export type SpaceNodeRow = typeof spaceNodes.$inferSelect;

export class SpaceNodeParentNotFoundError extends Error {}
export class SpaceNodeRuleError extends Error {
  constructor(readonly reason: Exclude<NodeCheck, { ok: true }>["reason"]) {
    super(`space node rule: ${reason}`);
  }
}
export class SpaceNodeTemplateError extends Error {}

export type CreateSpaceNodeInput = {
  parentId: string | null;
  kind: SpaceNodeKind;
  code: string;
  name: string;
  sort: number;
};

export function listSpaceNodes(scope: TenantScope): Promise<SpaceNodeRow[]> {
  return withTenantContext(scope, (tx) =>
    tx
      .select()
      .from(spaceNodes)
      .where(eq(spaceNodes.copropertyId, scope.copropertyId))
      .orderBy(asc(spaceNodes.depth), asc(spaceNodes.sort), asc(spaceNodes.code)),
  );
}

export function createSpaceNode(scope: TenantScope, input: CreateSpaceNodeInput): Promise<SpaceNodeRow> {
  return withTenantContext(scope, async (tx) => {
    const parent = await loadParent(tx, scope.copropertyId, input.parentId);
    const check = validateNodeInsert({
      parentKind: parent.kind,
      parentDepth: parent.depth,
      kind: input.kind,
      code: input.code,
      name: input.name,
    });
    if (!check.ok) throw new SpaceNodeRuleError(check.reason);
    return writeOrDuplicate(async () => {
      const [row] = await tx
        .insert(spaceNodes)
        .values({
          copropertyId: scope.copropertyId,
          parentId: input.parentId,
          kind: input.kind,
          code: input.code.trim(),
          name: input.name.trim(),
          depth: check.depth,
          sort: input.sort,
        })
        .returning();
      if (!row) throw new Error("space_node insert returned no row");
      return row;
    });
  });
}

/** Inserts a typology template (T1–T3) in one transaction, parents before children. */
export function applySpaceTemplate(
  scope: TenantScope,
  typology: TypologyId,
  params: { floors?: number; towers?: number; blocks?: number },
): Promise<SpaceNodeRow[]> {
  const plan = buildTemplatePlan(typology, params);
  if (hasDuplicateSiblingCodes(plan)) throw new SpaceNodeTemplateError("duplicate_sibling_codes");
  return withTenantContext(scope, async (tx) => {
    const existing = await tx
      .select({ id: spaceNodes.id })
      .from(spaceNodes)
      .where(eq(spaceNodes.copropertyId, scope.copropertyId))
      .limit(1);
    if (existing.length > 0) throw new SpaceNodeTemplateError("tree_not_empty");

    const idByKey = new Map<string, string>();
    const rows: SpaceNodeRow[] = [];
    for (const node of plan) {
      const parentId = node.parentKey === null ? null : (idByKey.get(node.parentKey) ?? null);
      const parent = await loadParent(tx, scope.copropertyId, parentId);
      const check = validateNodeInsert({
        parentKind: parent.kind,
        parentDepth: parent.depth,
        kind: node.kind,
        code: node.code,
        name: node.name,
      });
      if (!check.ok) throw new SpaceNodeRuleError(check.reason);
      const [row] = await tx
        .insert(spaceNodes)
        .values({
          copropertyId: scope.copropertyId,
          parentId,
          kind: node.kind,
          code: node.code,
          name: node.name,
          depth: check.depth,
          sort: rows.length,
        })
        .returning();
      if (!row) throw new Error("space_node insert returned no row");
      idByKey.set(node.key, row.id);
      rows.push(row);
    }
    return rows;
  });
}

async function loadParent(
  tx: DbTx,
  copropertyId: string,
  parentId: string | null,
): Promise<{ kind: SpaceNodeKind | typeof ROOT; depth: number }> {
  if (parentId === null) return { kind: ROOT, depth: 0 };
  const [parent] = await tx
    .select({ kind: spaceNodes.kind, depth: spaceNodes.depth })
    .from(spaceNodes)
    .where(and(eq(spaceNodes.id, parentId), eq(spaceNodes.copropertyId, copropertyId)));
  if (!parent) throw new SpaceNodeParentNotFoundError();
  return { kind: parent.kind as SpaceNodeKind, depth: parent.depth };
}
