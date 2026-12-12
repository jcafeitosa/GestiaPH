import { describe, expect, test } from "bun:test";
import { vitrineContactRequestBodySchema, vitrineProfessionalPageSchema, vitrineReviewPageSchema } from "./vitrine.ts";

const id = "11111111-1111-4111-8111-111111111111";

describe("M27 vitrine F5 contract (consumer side)", () => {
  test("professional page with a null rating and cursor parses", () => {
    const page = vitrineProfessionalPageSchema.parse({
      items: [{ profile_id: id, display_name: "A", category_code: "plomeria", area_code: null, aggregate_rating: null, review_count: 0, recommending_count: 0, badge_code: null }],
      next_cursor: null,
    });
    expect(page.items).toHaveLength(1);
  });
  test("review rating must be 1..5", () => {
    const review = { id, profile_id: id, rating: 6, body: "x", service_kind: null, service_month: null, created_at: "2026-01-01T00:00:00Z", author_label: "verified_resident" };
    expect(vitrineReviewPageSchema.safeParse({ items: [review], next_cursor: null }).success).toBe(false);
  });
  test("contact request enums are closed", () => {
    expect(vitrineContactRequestBodySchema.safeParse({ channel: "service", origin: "intranet_ficha" }).success).toBe(true);
    expect(vitrineContactRequestBodySchema.safeParse({ channel: "phone", origin: "intranet_ficha" }).success).toBe(false);
  });
});
