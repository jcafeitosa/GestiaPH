-- M7 reservas (reserved number 0055, when 1798001800000).
-- The app role changes a reservation only through its status (RN-4b / RN-5 transitions), so the grant is column-level.
GRANT UPDATE ("status") ON "reservation" TO "gestiaph_app";--> statement-breakpoint
-- btree_gist lets a gist EXCLUDE constraint compare the uuid and text columns with "=". Trusted extension (PG 13+).
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
-- RN-2 / D-2 backstop: two blocking reservations (pending or confirmed) of one area cannot overlap in time.
-- The API checks overlap under an advisory lock first; this constraint also holds for any concurrent writer.
-- A violation raises SQLSTATE 23P01 (exclusion_violation), which the store maps to the "overlap" answer.
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_no_overlap" EXCLUDE USING gist (
	"coproperty_id" WITH =,
	"area_id" WITH =,
	tstzrange("starts_at", "ends_at") WITH &&
) WHERE ("reservation"."status" in ('pending', 'confirmed'));
