-- M53 council consumption (spec §16 N-8; RN-12; RN-28). One council approval releases at most one held act.
-- PLACEHOLDER NUMBER: 0201 is assigned by hand, like 0200 (see its header). Renumber this file and its journal idx together.
--
-- fraud_council_consumption is the single-consumption record of an M36 approval. Its own unique key on
-- (coproperty_id, council_approval_id) is the guarantee; it does not rely only on fraud_hold_council_approval_unique.
-- The application inserts this row in the same transaction as the hold status change to released, so a failed status
-- update rolls the consumption back too. Append-only: the same trigger function as the other M53 tables (RN-17).

CREATE TABLE "fraud_council_consumption" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"council_approval_id" text NOT NULL,
	"hold_id" uuid NOT NULL,
	"consumed_by_user_id" text NOT NULL,
	"consumed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fraud_council_consumption_approval_unique" UNIQUE("coproperty_id","council_approval_id"),
	CONSTRAINT "fraud_council_consumption_hold_unique" UNIQUE("hold_id"),
	CONSTRAINT "fraud_council_consumption_country_check" CHECK ("fraud_council_consumption"."country_code" ~ '^[A-Z]{2}$')
);
--> statement-breakpoint
ALTER TABLE "fraud_council_consumption" ADD CONSTRAINT "fraud_council_consumption_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_council_consumption" ADD CONSTRAINT "fraud_council_consumption_hold_fk" FOREIGN KEY ("hold_id","coproperty_id") REFERENCES "public"."fraud_hold"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_council_consumption" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "fraud_council_consumption" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "fraud_council_consumption_tenant_isolation" ON "fraud_council_consumption" AS PERMISSIVE FOR ALL TO public USING ("fraud_council_consumption"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("fraud_council_consumption"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE TRIGGER "fraud_council_consumption_no_update" BEFORE UPDATE OR DELETE ON "fraud_council_consumption"
  FOR EACH ROW EXECUTE FUNCTION "fraud_append_only"();--> statement-breakpoint
CREATE TRIGGER "fraud_council_consumption_no_truncate" BEFORE TRUNCATE ON "fraud_council_consumption"
  FOR EACH STATEMENT EXECUTE FUNCTION "fraud_append_only"();--> statement-breakpoint
GRANT SELECT, INSERT ON "fraud_council_consumption" TO gestiaph_app;
