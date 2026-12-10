// M69 posts routes. Readers: residents, owners, council, staff, portería and admin. Writers: admin_ph only.
import { COUNCIL_SHELL_ROLES, Role } from "../../auth/roles.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { parseLimit, UUID_RE } from "./cursor.ts";
import {
  createPost,
  InvalidCursorError,
  listPostsForAdmin,
  listPostsForReader,
  PostTransitionError,
  updatePost,
} from "./posts-service.ts";
import { parsePostInput, parsePostPatch, POST_KINDS, POST_STATUSES, type PostKind, type PostStatus } from "./posts-validate.ts";

export const POST_READ_ROLES: readonly string[] = [
  Role.RESIDENTE,
  Role.COPROPIETARIO,
  Role.ADMIN_PH,
  Role.STAFF,
  Role.PORTERIA,
  ...COUNCIL_SHELL_ROLES,
];
/** Roles that may read owners-only posts (audience = owners). */
const OWNER_AUDIENCE_ROLES: readonly string[] = [Role.COPROPIETARIO, Role.ADMIN_PH, ...COUNCIL_SHELL_ROLES];

async function context(request: Request, allowed: readonly string[]) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.some((r) => allowed.includes(r))) return errorResponse("forbiddenRole");
  return ctxOrErr;
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => undefined);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

function oneOf<T extends string>(v: string | null, set: readonly T[]): T | undefined | null {
  if (v === null) return undefined;
  return (set as readonly string[]).includes(v) ? (v as T) : null;
}

export async function handleListPosts(request: Request): Promise<Response> {
  const ctxOrErr = await context(request, POST_READ_ROLES);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const url = new URL(request.url);
  const kind = oneOf<PostKind>(url.searchParams.get("kind"), POST_KINDS);
  const limit = parseLimit(url.searchParams.get("limit"));
  if (kind === null || limit === null) return errorResponse("validationFailed");
  try {
    const page = await listPostsForReader(ctxOrErr, {
      kind,
      limit,
      cursor: url.searchParams.get("cursor") ?? undefined,
      includeOwnersOnly: ctxOrErr.roles.some((r) => OWNER_AUDIENCE_ROLES.includes(r)),
    });
    return Response.json(page);
  } catch (err) {
    if (err instanceof InvalidCursorError) return errorResponse("validationFailed");
    throw err;
  }
}

export async function handleManagePosts(request: Request): Promise<Response> {
  const ctxOrErr = await context(request, [Role.ADMIN_PH]);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const url = new URL(request.url);
  const kind = oneOf<PostKind>(url.searchParams.get("kind"), POST_KINDS);
  const status = oneOf<PostStatus>(url.searchParams.get("status"), POST_STATUSES);
  const limit = parseLimit(url.searchParams.get("limit"));
  if (kind === null || status === null || limit === null) return errorResponse("validationFailed");
  try {
    const page = await listPostsForAdmin(ctxOrErr, { kind, status, limit, cursor: url.searchParams.get("cursor") ?? undefined });
    return Response.json(page);
  } catch (err) {
    if (err instanceof InvalidCursorError) return errorResponse("validationFailed");
    throw err;
  }
}

export async function handleCreatePost(request: Request): Promise<Response> {
  const ctxOrErr = await context(request, [Role.ADMIN_PH]);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  const input = body ? parsePostInput(body) : null;
  if (!input) return errorResponse("validationFailed");
  if (input.expiresAt && input.publish && input.expiresAt <= new Date()) return errorResponse("validationFailed");
  return Response.json({ post: await createPost(ctxOrErr, input) }, { status: 201 });
}

export async function handleUpdatePost(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await context(request, [Role.ADMIN_PH]);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(id)) return errorResponse("intranetPostNotFound");
  const body = await readJson(request);
  const patch = body ? parsePostPatch(body) : null;
  if (!patch) return errorResponse("validationFailed");
  try {
    const post = await updatePost(ctxOrErr, id, patch);
    if (!post) return errorResponse("intranetPostNotFound");
    return Response.json({ post });
  } catch (err) {
    if (err instanceof PostTransitionError) return errorResponse("intranetPostTransitionInvalid");
    throw err;
  }
}
