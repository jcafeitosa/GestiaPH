-- M5 PQRS: per-coproperty radicado number (RN-10) and status changes (RN-6, T-6).
-- radicado_number is assigned by the API under a per-coproperty advisory lock (max + 1); the unique constraint is the
-- backstop. Existing rows are numbered per coproperty in creation order. No response deadline column: the PQRS matrix
-- is draft_pending_counsel (D-5).
ALTER TABLE "pqrs" ADD COLUMN "radicado_number" integer;--> statement-breakpoint
UPDATE "pqrs" p SET "radicado_number" = n.rn
FROM (
	SELECT "coproperty_id", "id", row_number() OVER (PARTITION BY "coproperty_id" ORDER BY "created_at", "id") AS rn
	FROM "pqrs"
) n
WHERE p."coproperty_id" = n."coproperty_id" AND p."id" = n."id";--> statement-breakpoint
ALTER TABLE "pqrs" ALTER COLUMN "radicado_number" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "pqrs" ADD CONSTRAINT "pqrs_radicado_number_check" CHECK ("pqrs"."radicado_number" > 0);--> statement-breakpoint
ALTER TABLE "pqrs" ADD CONSTRAINT "pqrs_coproperty_radicado_unique" UNIQUE("coproperty_id","radicado_number");--> statement-breakpoint
-- The app changes only the status column (and needs a column UPDATE grant for SELECT ... FOR UPDATE). No DELETE.
GRANT UPDATE ("status") ON "pqrs" TO "gestiaph_app";
