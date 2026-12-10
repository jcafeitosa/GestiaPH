// M69 posts: tenant isolation, audience filtering, lifecycle and cursor pagination (Postgres, RLS). Needs TEST_DATABASE_URL.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { db } from "../../db/client.ts";
import { coproperties, intranetPost, intranetPostAudit, managementCompanies } from "../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { createPost, InvalidCursorError, listPostsForAdmin, listPostsForReader, PostTransitionError, updatePost } from "./posts-service.ts";
import type { PostInput } from "./posts-validate.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const ctxFor = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_ALPHA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: [Role.ADMIN_PH],
});
const ctxA = ctxFor(DEV_COPROPERTY_A);
const ctxB = ctxFor(DEV_COPROPERTY_B);
const base: PostInput = {
  kind: "news",
  title: "Corte de agua",
  body: "Mañana de 8:00 a 12:00.",
  audience: "all",
  pinned: false,
  publish: true,
  expiresAt: null,
};

async function wipe() {
  for (const c of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
    await ownerTx(c, async (tx) => {
      await tx.delete(intranetPostAudit);
      await tx.delete(intranetPost);
    });
  }
}

describe.skipIf(!DB_TESTS)("M69 posts (Postgres, RLS)", () => {
  beforeAll(async () => {
    await db
      .insert(managementCompanies)
      .values({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." })
      .onConflictDoNothing();
    await db
      .insert(coproperties)
      .values([
        { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
        { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      ])
      .onConflictDoNothing();
  });
  beforeEach(wipe);
  afterAll(wipe);

  test("a post published in A is in A's feed and invisible to B", async () => {
    await createPost(ctxA, base);
    expect((await listPostsForReader(ctxA, { limit: 20, includeOwnersOnly: false })).items.map((p) => p.title)).toEqual(["Corte de agua"]);
    expect((await listPostsForReader(ctxB, { limit: 20, includeOwnersOnly: false })).items).toEqual([]);
    expect((await listPostsForAdmin(ctxB, { limit: 20 })).items).toEqual([]);
  });

  test("B cannot update A's post and WITH CHECK refuses an insert naming A from B", async () => {
    const created = await createPost(ctxA, base);
    expect(await updatePost(ctxB, created.id, { pinned: true })).toBeNull();
    await expect(
      withTenantContext(ctxB, (tx) =>
        tx.insert(intranetPost).values({ copropertyId: DEV_COPROPERTY_A, kind: "news", title: "x", body: "y", authorUserId: "u" }),
      ),
    ).rejects.toThrow();
  });

  test("drafts, archived and expired posts never reach the resident feed", async () => {
    await createPost(ctxA, { ...base, title: "borrador", publish: false });
    const archived = await createPost(ctxA, { ...base, title: "archivado" });
    await updatePost(ctxA, archived.id, { status: "archived" });
    await createPost(ctxA, { ...base, title: "vigente", expiresAt: new Date(Date.now() + 3_600_000) });
    const expired = await createPost(ctxA, { ...base, title: "vencido" });
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`update intranet_post set expires_at = now() - interval '1 minute', published_at = now() - interval '1 day' where id = ${expired.id}`),
    );
    const titles = (await listPostsForReader(ctxA, { limit: 20, includeOwnersOnly: false })).items.map((p) => p.title);
    expect(titles).toEqual(["vigente"]);
  });

  test("owners-only posts are hidden unless the reader may see them", async () => {
    await createPost(ctxA, { ...base, title: "para todos" });
    await createPost(ctxA, { ...base, title: "solo propietarios", audience: "owners" });
    const resident = (await listPostsForReader(ctxA, { limit: 20, includeOwnersOnly: false })).items.map((p) => p.title);
    const owner = (await listPostsForReader(ctxA, { limit: 20, includeOwnersOnly: true })).items.map((p) => p.title).sort();
    expect(resident).toEqual(["para todos"]);
    expect(owner).toEqual(["para todos", "solo propietarios"]);
  });

  test("pinned posts come first and the keyset cursor walks every post exactly once", async () => {
    for (let i = 0; i < 5; i++) await createPost(ctxA, { ...base, title: `n${i}`, pinned: i === 1 });
    const seen: string[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 5; page++) {
      const res = await listPostsForReader(ctxA, { limit: 2, includeOwnersOnly: false, cursor });
      seen.push(...res.items.map((p) => p.title));
      if (!res.next_cursor) break;
      cursor = res.next_cursor;
    }
    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5);
    expect(seen[0]).toBe("n1");
  });

  test("crafted cursors are rejected as invalid instead of reaching SQL", async () => {
    const enc = (v: unknown[]) => Buffer.from(JSON.stringify(v)).toString("base64url");
    const bad = [enc([false, "2020-01-01T00:00:00.000Z", "not-a-uuid"]), enc([false, "2020", "00000000-0000-0000-0000-000000000000"])];
    for (const cursor of bad) {
      await expect(listPostsForReader(ctxA, { limit: 2, includeOwnersOnly: false, cursor })).rejects.toBeInstanceOf(InvalidCursorError);
    }
    await expect(listPostsForAdmin(ctxA, { limit: 2, cursor: enc(["2020-01-01T00:00:00.000Z", "nope"]) })).rejects.toBeInstanceOf(InvalidCursorError);
  });

  test("lifecycle: draft to published to archived; invalid transitions are refused; each change is audited", async () => {
    const draft = await createPost(ctxA, { ...base, publish: false });
    const live = await updatePost(ctxA, draft.id, { status: "published" });
    expect(live?.status).toBe("published");
    expect(live?.published_at).not.toBeNull();
    await expect(updatePost(ctxA, draft.id, { status: "draft" })).rejects.toBeInstanceOf(PostTransitionError);
    await updatePost(ctxA, draft.id, { status: "archived" });
    await expect(updatePost(ctxA, draft.id, { status: "published" })).rejects.toBeInstanceOf(PostTransitionError);
    const actions = await withTenantContext(ctxA, (tx) => tx.select({ a: intranetPostAudit.action }).from(intranetPostAudit));
    expect(actions.map((r) => r.a).sort()).toEqual(["archive", "create", "publish"]);
    expect(await withTenantContext(ctxB, (tx) => tx.select().from(intranetPostAudit))).toEqual([]);
  });

  test("the application role cannot rewrite or erase the audit trail", async () => {
    await createPost(ctxA, base);
    await expect(withTenantContext(ctxA, (tx) => tx.execute(sql`update intranet_post_audit set action = 'create'`))).rejects.toThrow();
    await expect(withTenantContext(ctxA, (tx) => tx.execute(sql`delete from intranet_post_audit`))).rejects.toThrow();
    await expect(withTenantContext(ctxA, (tx) => tx.execute(sql`delete from intranet_post`))).rejects.toThrow();
  });
});
