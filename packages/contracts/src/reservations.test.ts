import { describe, expect, test } from "bun:test";
import { reservationCreateBodySchema, reservationSchema } from "./reservations.ts";

// #290: unit_id is a uuid column (composite FK unit(id, coproperty_id) since migration 0089), so the
// contract must reject a free-form string instead of letting the handler be the only check.
const UNIT_ID = "11111111-1111-4111-8111-111111111111";

const reservation = {
  id: "22222222-2222-4222-8222-222222222222",
  copropertyId: "33333333-3333-4333-8333-333333333333",
  area_id: "area-bbq",
  unit_id: UNIT_ID,
  starts_at: "2026-12-15T10:00:00.000Z",
  ends_at: "2026-12-15T12:00:00.000Z",
  guest_count: 2,
  status: "pending" as const,
};

describe("reservations contract (#290)", () => {
  test("reservationSchema accepts a uuid unit_id", () => {
    expect(reservationSchema.parse(reservation).unit_id).toBe(UNIT_ID);
  });

  test("reservationSchema rejects a non-uuid unit_id", () => {
    expect(reservationSchema.safeParse({ ...reservation, unit_id: "2001" }).success).toBe(false);
  });

  test("reservationCreateBodySchema accepts a uuid unit_id and rejects a non-uuid one", () => {
    const body = {
      area_id: "area-bbq",
      unit_id: UNIT_ID,
      starts_at: reservation.starts_at,
      ends_at: reservation.ends_at,
      guest_count: 1,
    };
    expect(reservationCreateBodySchema.parse(body).unit_id).toBe(UNIT_ID);
    expect(reservationCreateBodySchema.safeParse({ ...body, unit_id: "unit-1" }).success).toBe(false);
    expect(reservationCreateBodySchema.safeParse({ ...body, unit_id: "" }).success).toBe(false);
  });
});
