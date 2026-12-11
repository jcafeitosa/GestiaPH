// M69 posts (news, notices, utilities) per coproperty. Every function runs in withTenantContext: RLS limits rows to the
// active coproperty and each change writes an append-only audit row in the same transaction.
import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { intranetPost, intranetPostAudit } from "../../db/schema.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { UUID_RE, decodeCursor, encodeCursor } from "./cursor.ts";

const ISO_MS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
import type { PostAudience, PostInput, PostKind, PostPatch, PostStatus } from "./posts-validate.ts";

export class PostTransitionError extends Error {
  constructor() {
    super("invalid post status transition");
  }
}
export class InvalidCursorError extends Error {
  constructor() {
    super("invalid cursor");
  }
}

export type PostDto = {
  id: string;
  kind: PostKind;
  title: string;
  body: string;
  audience: PostAudience;
  pinned: boolean;
  status: PostStatus;
  published_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
};
export type PostPage = { items: PostDto[]; next_cursor: string | null };

type Stored = typeof intranetPost.$inferSelect;

function toDto(r: Stored): PostDto {
  return {
    id: r.id,
    kind: r.kind as PostKind,
    title: r.title,
    body: r.body,
    audience: r.audience as PostAudience,
    pinned: r.pinned,
    status: r.status as PostStatus,
    published_at: r.publishedAt?.toISOString() ?? null,
    expires_at: r.expiresAt?.toISOString() ?? null,
    created_at: r.createdAt.toISOString(),
    updated_at: r.updatedAt.toISOString(),
  };
}

async function audit(
  tx: DbTx,
  ctx: TenantContext,
  postId: string,
  action: "create" | "update" | "publish" | "archive",
  before: PostDto | null,
  after: PostDto | null,
): Promise<void> {
  await tx.insert(intranetPostAudit).values({
    copropertyId: ctx.copropertyId,
    postId,
    action,
    actorUserId: ctx.userId,
    before,
    after,
  });
}

/** Resident feed: published, unexpired, audience-matched. Pinned first, then newest. Keyset cursor, no offset. */
export function listPostsForReader(
  ctx: TenantContext,
  q: { kind?: PostKind; limit: number; cursor?: string; includeOwnersOnly: boolean },
): Promise<PostPage> {
  return withTenantContext(ctx, async (tx) => {
    const conds = [
      eq(intranetPost.copropertyId, ctx.copropertyId),
      eq(intranetPost.status, "published"),
      or(isNull(intranetPost.expiresAt), gt(intranetPost.expiresAt, sql`now()`)),
    ];
    if (q.kind) conds.push(eq(intranetPost.kind, q.kind));
    if (!q.includeOwnersOnly) conds.push(eq(intranetPost.audience, "all"));
    if (q.cursor) {
      const c = decodeCursor(q.cursor, 3);
      if (!c || typeof c[0] !== "boolean" || typeof c[1] !== "string" || typeof c[2] !== "string" || !ISO_MS_RE.test(c[1]) || !UUID_RE.test(c[2])) {
        throw new InvalidCursorError();
      }
      const at = new Date(c[1]);
      if (Number.isNaN(at.getTime())) throw new InvalidCursorError();
      conds.push(sql`(${intranetPost.pinned}, ${intranetPost.publishedAt}, ${intranetPost.id}) < (${c[0]}, ${at.toISOString()}::timestamptz, ${c[2]}::uuid)`);
    }
    const rows = await tx
      .select()
      .from(intranetPost)
      .where(and(...conds))
      .orderBy(desc(intranetPost.pinned), desc(intranetPost.publishedAt), desc(intranetPost.id))
      .limit(q.limit + 1);
    const page = rows.slice(0, q.limit);
    const last = page[page.length - 1];
    const more = rows.length > q.limit && last?.publishedAt;
    return {
      items: page.map(toDto),
      next_cursor: more && last?.publishedAt ? encodeCursor([last.pinned, last.publishedAt.toISOString(), last.id]) : null,
    };
  });
}

/** Admin list: every status, newest created first. */
export function listPostsForAdmin(
  ctx: TenantContext,
  q: { kind?: PostKind; status?: PostStatus; limit: number; cursor?: string },
): Promise<PostPage> {
  return withTenantContext(ctx, async (tx) => {
    const conds = [eq(intranetPost.copropertyId, ctx.copropertyId)];
    if (q.kind) conds.push(eq(intranetPost.kind, q.kind));
    if (q.status) conds.push(eq(intranetPost.status, q.status));
    if (q.cursor) {
      const c = decodeCursor(q.cursor, 2);
      if (!c || typeof c[0] !== "string" || typeof c[1] !== "string" || !ISO_MS_RE.test(c[0]) || !UUID_RE.test(c[1])) throw new InvalidCursorError();
      const at = new Date(c[0]);
      if (Number.isNaN(at.getTime())) throw new InvalidCursorError();
      conds.push(sql`(${intranetPost.createdAt}, ${intranetPost.id}) < (${at.toISOString()}::timestamptz, ${c[1]}::uuid)`);
    }
    const rows = await tx
      .select()
      .from(intranetPost)
      .where(and(...conds))
      .orderBy(desc(intranetPost.createdAt), desc(intranetPost.id))
      .limit(q.limit + 1);
    const page = rows.slice(0, q.limit);
    const last = page[page.length - 1];
    return {
      items: page.map(toDto),
      next_cursor: rows.length > q.limit && last ? encodeCursor([last.createdAt.toISOString(), last.id]) : null,
    };
  });
}

export function createPost(ctx: TenantContext, input: PostInput): Promise<PostDto> {
  return withTenantContext(ctx, async (tx) => {
    // Dates come from JS (millisecond precision) so keyset cursors round-trip exactly.
    const now = new Date();
    const [row] = await tx
      .insert(intranetPost)
      .values({
        copropertyId: ctx.copropertyId,
        kind: input.kind,
        title: input.title,
        body: input.body,
        audience: input.audience,
        pinned: input.pinned,
        status: input.publish ? "published" : "draft",
        publishedAt: input.publish ? now : null,
        expiresAt: input.expiresAt,
        authorUserId: ctx.userId,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!row) throw new Error("post insert returned no row");
    const dto = toDto(row);
    await audit(tx, ctx, dto.id, input.publish ? "publish" : "create", null, dto);
    return dto;
  });
}

const ALLOWED: Record<PostStatus, readonly PostStatus[]> = {
  draft: ["published", "archived"],
  published: ["archived"],
  archived: [],
};

/** Returns null when the post is not visible in this coproperty. Throws PostTransitionError on a bad transition. */
export function updatePost(ctx: TenantContext, id: string, patch: PostPatch): Promise<PostDto | null> {
  return withTenantContext(ctx, async (tx) => {
    const [current] = await tx
      .select()
      .from(intranetPost)
      .where(and(eq(intranetPost.id, id), eq(intranetPost.copropertyId, ctx.copropertyId)));
    if (!current) return null;
    const now = new Date();
    const set: Partial<typeof intranetPost.$inferInsert> = { updatedAt: now };
    if (patch.kind !== undefined) set.kind = patch.kind;
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.body !== undefined) set.body = patch.body;
    if (patch.audience !== undefined) set.audience = patch.audience;
    if (patch.pinned !== undefined) set.pinned = patch.pinned;
    if (patch.expiresAt !== undefined) set.expiresAt = patch.expiresAt;
    let action: "update" | "publish" | "archive" = "update";
    if (patch.status !== undefined && patch.status !== current.status) {
      if (!ALLOWED[current.status as PostStatus].includes(patch.status)) throw new PostTransitionError();
      set.status = patch.status;
      if (patch.status === "published") {
        set.publishedAt = now;
        action = "publish";
      } else if (patch.status === "archived") action = "archive";
    }
    const publishedAt = set.publishedAt ?? current.publishedAt;
    const expires = set.expiresAt === undefined ? current.expiresAt : set.expiresAt;
    if (expires && publishedAt && expires <= publishedAt) throw new PostTransitionError();
    const [row] = await tx
      .update(intranetPost)
      .set(set)
      .where(and(eq(intranetPost.id, id), eq(intranetPost.copropertyId, ctx.copropertyId)))
      .returning();
    if (!row) throw new Error("post update returned no row");
    const after = toDto(row);
    await audit(tx, ctx, id, action, toDto(current), after);
    return after;
  });
}
