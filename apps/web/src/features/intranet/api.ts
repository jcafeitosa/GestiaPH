import {
  intranetPostEnvelopeSchema,
  intranetPostPageSchema,
  type IntranetPost,
  type IntranetPostPage,
} from "@gestiaph/contracts/intranet";
import { apiGet, apiPatch, apiPost } from "@/api/client.ts";

export type { IntranetPost, IntranetPostPage };
export type PostKind = IntranetPost["kind"];
export type PostStatus = IntranetPost["status"];

function query(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) search.set(k, v);
  const s = search.toString();
  return s ? `?${s}` : "";
}

/** Resident feed: published posts for the active copropiedad. */
export async function fetchPostsPage(args: { kind?: PostKind; cursor?: string }): Promise<IntranetPostPage> {
  const raw = await apiGet(`/v1/intranet/posts${query({ kind: args.kind, cursor: args.cursor, limit: "20" })}`);
  return intranetPostPageSchema.parse(raw);
}

/** Administration list: every status. */
export async function fetchManagePostsPage(args: { status?: PostStatus; cursor?: string }): Promise<IntranetPostPage> {
  const raw = await apiGet(`/v1/intranet/posts/manage${query({ status: args.status, cursor: args.cursor, limit: "20" })}`);
  return intranetPostPageSchema.parse(raw);
}

export type CreatePostInput = {
  kind: PostKind;
  title: string;
  body: string;
  audience: IntranetPost["audience"];
  pinned: boolean;
  publish: boolean;
};

export async function createPost(input: CreatePostInput): Promise<IntranetPost> {
  return intranetPostEnvelopeSchema.parse(await apiPost("/v1/intranet/posts", input)).post;
}

export async function updatePost(
  id: string,
  patch: { status?: PostStatus; pinned?: boolean },
): Promise<IntranetPost> {
  return intranetPostEnvelopeSchema.parse(await apiPatch(`/v1/intranet/posts/${id}`, patch)).post;
}
