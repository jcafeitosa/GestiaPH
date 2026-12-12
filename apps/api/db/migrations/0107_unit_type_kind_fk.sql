-- unit.unit_type references the unit_kind catalog (migration 0107, queue slot after 0106).
-- Pre-check (2026-12-12): the catalog seeded in 0040 contains all five legacy CHECK values
-- (apartamento, casa, local, parqueadero, deposito), so existing rows cannot violate the FK;
-- seed/code only use apartamento/local. No backfill needed.
ALTER TABLE "unit" DROP CONSTRAINT "unit_type_check";--> statement-breakpoint
ALTER TABLE "unit" ADD CONSTRAINT "unit_type_kind_fk" FOREIGN KEY ("unit_type") REFERENCES "public"."unit_kind"("code") ON DELETE no action ON UPDATE no action;
