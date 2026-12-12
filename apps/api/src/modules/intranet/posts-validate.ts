// Pure validation for M69 posts (news, notices, utilities). No database: tested alone.
export const POST_KINDS = ["news", "notice", "utility"] as const;
export const POST_AUDIENCES = ["all", "owners"] as const;
export const POST_STATUSES = ["draft", "published", "archived"] as const;
export type PostKind = (typeof POST_KINDS)[number];
export type PostAudience = (typeof POST_AUDIENCES)[number];
export type PostStatus = (typeof POST_STATUSES)[number];

const TITLE_MAX = 200;
const BODY_MAX = 20000;

export type PostInput = {
  kind: PostKind;
  title: string;
  body: string;
  audience: PostAudience;
  pinned: boolean;
  publish: boolean;
  expiresAt: Date | null;
};
export type PostPatch = Partial<Omit<PostInput, "publish">> & { status?: PostStatus };

function text(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length > 0 && t.length <= max ? t : null;
}
function oneOf<T extends string>(v: unknown, set: readonly T[]): T | null {
  return typeof v === "string" && (set as readonly string[]).includes(v) ? (v as T) : null;
}
function expiry(v: unknown): Date | null | undefined {
  if (v === null) return null;
  if (typeof v !== "string") return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function parsePostInput(body: Record<string, unknown>): PostInput | null {
  const kind = oneOf(body.kind, POST_KINDS);
  const title = text(body.title, TITLE_MAX);
  const content = text(body.body, BODY_MAX);
  if (!kind || !title || !content) return null;
  const audience = body.audience === undefined ? "all" : oneOf(body.audience, POST_AUDIENCES);
  if (!audience) return null;
  if (body.pinned !== undefined && typeof body.pinned !== "boolean") return null;
  if (body.publish !== undefined && typeof body.publish !== "boolean") return null;
  const exp = body.expiresAt === undefined ? null : expiry(body.expiresAt);
  if (exp === undefined) return null;
  return {
    kind,
    title,
    body: content,
    audience,
    pinned: body.pinned === true,
    publish: body.publish === true,
    expiresAt: exp,
  };
}

export function parsePostPatch(body: Record<string, unknown>): PostPatch | null {
  const out: PostPatch = {};
  if (body.kind !== undefined) {
    const v = oneOf(body.kind, POST_KINDS);
    if (!v) return null;
    out.kind = v;
  }
  if (body.title !== undefined) {
    const v = text(body.title, TITLE_MAX);
    if (!v) return null;
    out.title = v;
  }
  if (body.body !== undefined) {
    const v = text(body.body, BODY_MAX);
    if (!v) return null;
    out.body = v;
  }
  if (body.audience !== undefined) {
    const v = oneOf(body.audience, POST_AUDIENCES);
    if (!v) return null;
    out.audience = v;
  }
  if (body.pinned !== undefined) {
    if (typeof body.pinned !== "boolean") return null;
    out.pinned = body.pinned;
  }
  if (body.status !== undefined) {
    const v = oneOf(body.status, POST_STATUSES);
    if (!v) return null;
    out.status = v;
  }
  if (body.expiresAt !== undefined) {
    const v = expiry(body.expiresAt);
    if (v === undefined) return null;
    out.expiresAt = v;
  }
  return Object.keys(out).length > 0 ? out : null;
}
