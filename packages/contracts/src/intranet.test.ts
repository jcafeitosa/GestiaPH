import { describe, expect, test } from "bun:test";
import { intranetPostCreateBodySchema, intranetPostPageSchema, intranetPostPatchBodySchema } from "./intranet.ts";

describe("M69 intranet contracts", () => {
  test("a page parses with a null cursor", () => {
    const page = {
      items: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          kind: "news",
          title: "t",
          body: "b",
          audience: "all",
          pinned: false,
          status: "published",
          published_at: "2026-12-10T10:00:00.000Z",
          expires_at: null,
          created_at: "2026-12-10T10:00:00.000Z",
          updated_at: "2026-12-10T10:00:00.000Z",
        },
      ],
      next_cursor: null,
    };
    expect(intranetPostPageSchema.safeParse(page).success).toBe(true);
  });
  test("create and patch bodies reject unknown enums and empty text", () => {
    expect(intranetPostCreateBodySchema.safeParse({ kind: "ad", title: "t", body: "b" }).success).toBe(false);
    expect(intranetPostCreateBodySchema.safeParse({ kind: "news", title: "", body: "b" }).success).toBe(false);
    expect(intranetPostPatchBodySchema.safeParse({ status: "archived" }).success).toBe(true);
    expect(intranetPostPatchBodySchema.safeParse({ status: "gone" }).success).toBe(false);
  });
});
