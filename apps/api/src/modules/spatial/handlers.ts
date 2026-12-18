// M67 / ADR-030 S3: HTTP surface for the copropiedad spatial tree. Writes are admin_ph only: the tree
// defines which units and modules exist, so the director (who writes units) does not change it.
import { SPACE_NODE_KINDS } from "../../db/schema.ts";
import { isUuidV4 } from "../../tenant/auth-dev.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { hasAnyRole, hasCouncilShellAccess, Role } from "../../auth/roles.ts";
import { DuplicateRecordError } from "../directorio/service.ts";
import {
  applySpaceTemplate,
  createSpaceNode,
  getConfigurationValidation,
  listSpaceNodes,
  SpaceNodeParentNotFoundError,
  SpaceNodeRuleError,
  SpaceNodeTemplateError,
  type CreateSpaceNodeInput,
} from "./service.ts";
import type { SpaceNodeKind, TypologyId } from "./tree.ts";

const MAX_TEXT = 200;
const MAX_SORT = 10_000;
const TYPOLOGIES: readonly TypologyId[] = ["T1", "T2", "T3"];

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => undefined);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

function text(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length > 0 && t.length <= max ? t : null;
}

function isSpaceNodeKind(v: unknown): v is SpaceNodeKind {
  return typeof v === "string" && (SPACE_NODE_KINDS as readonly string[]).includes(v);
}

function isTypology(v: unknown): v is TypologyId {
  return typeof v === "string" && (TYPOLOGIES as readonly string[]).includes(v);
}

function smallInt(v: unknown, min: number, max: number): number | undefined | null {
  if (v === undefined || v === null) return undefined;
  return Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : null;
}

/** Read: admin_ph, director and consejo of the coproperty. Staff does not see the structure. */
async function readContext(request: Request) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!hasAnyRole(ctxOrErr.roles, [Role.ADMIN_PH, Role.DIRECTOR]) && !hasCouncilShellAccess(ctxOrErr.roles)) {
    return errorResponse("forbiddenRole");
  }
  return ctxOrErr;
}

async function adminContext(request: Request) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.includes(Role.ADMIN_PH)) return errorResponse("forbiddenRole");
  return ctxOrErr;
}

export async function handleListSpaceNodes(request: Request): Promise<Response> {
  const ctxOrErr = await readContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const nodes = await listSpaceNodes(ctxOrErr);
  return Response.json({ nodes });
}

/** GET /v1/space-nodes/validation: server-side checks of the directorio configuration (read: same roles as the tree). */
export async function handleGetConfigurationValidation(request: Request): Promise<Response> {
  const ctxOrErr = await readContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const validation = await getConfigurationValidation(ctxOrErr);
  return Response.json({ validation });
}

export async function handleCreateSpaceNode(request: Request): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  if (!body) return errorResponse("validationFailed");

  const parentId = body.parent_id === undefined || body.parent_id === null ? null : body.parent_id;
  if (parentId !== null && (typeof parentId !== "string" || !isUuidV4(parentId))) {
    return errorResponse("validationFailed");
  }
  const kind = body.kind;
  const code = text(body.code, MAX_TEXT);
  const name = text(body.name, MAX_TEXT);
  const sort = smallInt(body.sort, 0, MAX_SORT);
  if (!isSpaceNodeKind(kind) || !code || !name || sort === null) return errorResponse("validationFailed");

  const input: CreateSpaceNodeInput = { parentId, kind, code, name, sort: sort ?? 0 };
  try {
    const node = await createSpaceNode(ctxOrErr, input);
    return Response.json({ node }, { status: 201 });
  } catch (err) {
    return spaceNodeErrorResponse(err);
  }
}

export async function handleApplySpaceTemplate(request: Request): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  if (!body || !isTypology(body.typology)) return errorResponse("validationFailed");

  const floors = smallInt(body.floors, 1, 60);
  const towers = smallInt(body.towers, 1, 60);
  const blocks = smallInt(body.blocks, 1, 60);
  if (floors === null || towers === null || blocks === null) return errorResponse("validationFailed");

  try {
    const nodes = await applySpaceTemplate(ctxOrErr, body.typology, {
      floors: floors ?? undefined,
      towers: towers ?? undefined,
      blocks: blocks ?? undefined,
    });
    return Response.json({ nodes }, { status: 201 });
  } catch (err) {
    return spaceNodeErrorResponse(err);
  }
}

function spaceNodeErrorResponse(err: unknown): Response {
  if (err instanceof SpaceNodeParentNotFoundError) {
    return Response.json({ error: "space_node_parent_not_found", message: "El nodo padre no existe en esta copropiedad." }, { status: 404 });
  }
  if (err instanceof SpaceNodeRuleError) {
    return Response.json({ error: "space_node_rule_violation", message: "La estructura espacial no cumple las reglas.", reason: err.reason }, { status: 422 });
  }
  if (err instanceof SpaceNodeTemplateError) {
    return Response.json({ error: "space_node_template_conflict", message: "Ya existe una estructura espacial en conflicto.", reason: err.message }, { status: 409 });
  }
  if (err instanceof DuplicateRecordError) {
    return Response.json({ error: "space_node_duplicate", message: "Ya existe un nodo en conflicto.", constraint: err.constraint }, { status: 409 });
  }
  throw err;
}
