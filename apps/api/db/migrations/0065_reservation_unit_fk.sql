-- M7 reservas (reserved number 0065, when 1798002800000, after 0055).
-- reservation.unit_id moves from free text to uuid with a composite FK to unit(id, coproperty_id).
-- Rows whose unit_id is not a uuid keep their value in legacy_unit_ref and get unit_id NULL. No row is deleted.
-- This migration reads and writes every tenant row, so FORCE RLS is lifted for the owner during the migration and restored
-- at the end (the owner needs no superuser or BYPASSRLS; SET row_security = off fails for such a role). RLS stays ENABLED.
ALTER TABLE "reservation" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "reservation" ADD COLUMN "legacy_unit_ref" text;--> statement-breakpoint
-- Booker of the reservation (RN-6 created_by_user_id). Plain text, as the other user references in operations tables.
ALTER TABLE "reservation" ADD COLUMN "booked_by_user_id" text;--> statement-breakpoint
UPDATE "reservation" SET "legacy_unit_ref" = "unit_id"
	WHERE "unit_id" !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';--> statement-breakpoint
ALTER TABLE "reservation" ALTER COLUMN "unit_id" DROP NOT NULL;--> statement-breakpoint
-- Safe cast: only rows whose unit_id matches the uuid text form become uuid; the others become NULL (value kept above).
ALTER TABLE "reservation" ALTER COLUMN "unit_id" TYPE uuid USING (
	CASE WHEN "unit_id" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN "unit_id"::uuid END
);--> statement-breakpoint
-- Every row must now carry exactly one of the two values; otherwise abort.
DO $$
DECLARE
	bad bigint;
BEGIN
	SELECT count(*) INTO bad FROM "reservation"
	WHERE ("legacy_unit_ref" IS NULL) = ("unit_id" IS NULL);
	IF bad > 0 THEN
		RAISE EXCEPTION 'reservation unit_id cast: % rows with neither or both of unit_id and legacy_unit_ref', bad;
	END IF;
END $$;--> statement-breakpoint
-- NOT VALID first, so the constraint is enforced for new writes at once. VALIDATE only when no existing row is an orphan;
-- otherwise the constraint stays NOT VALID and the orphans are reported (no row is removed).
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_unit_fk"
	FOREIGN KEY ("unit_id", "coproperty_id") REFERENCES "unit"("id", "coproperty_id") NOT VALID;--> statement-breakpoint
DO $$
BEGIN
	ALTER TABLE "reservation" VALIDATE CONSTRAINT "reservation_unit_fk";
EXCEPTION WHEN foreign_key_violation THEN
	RAISE NOTICE 'reservation_unit_fk stays NOT VALID: some reservation.unit_id has no unit in its coproperty';
END $$;--> statement-breakpoint
CREATE INDEX "reservation_unit_idx" ON "reservation" ("coproperty_id", "unit_id");
--> statement-breakpoint
ALTER TABLE "reservation" FORCE ROW LEVEL SECURITY;
