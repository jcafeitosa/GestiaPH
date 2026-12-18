import { describe, expect, test } from "bun:test";
import {
  intranetEventPatchBodySchema,
  intranetPostCreateBodySchema,
  intranetPostPageSchema,
  intranetPostPatchBodySchema,
  intranetRsvpBodySchema,
} from "./intranet.ts";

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

describe("M69 agenda contracts", () => {
  test("RSVP body accepts only going or not_going", () => {
    expect(intranetRsvpBodySchema.safeParse({ response: "going" }).success).toBe(true);
    expect(intranetRsvpBodySchema.safeParse({ response: "maybe" }).success).toBe(false);
  });
  test("an empty PATCH is refused and cancellation is the only status change", () => {
    expect(intranetEventPatchBodySchema.safeParse({}).success).toBe(false);
    expect(intranetEventPatchBodySchema.safeParse({ status: "cancelled" }).success).toBe(true);
    expect(intranetEventPatchBodySchema.safeParse({ status: "scheduled" }).success).toBe(false);
  });
});
