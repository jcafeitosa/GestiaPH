CREATE TABLE "assembly" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"type" text NOT NULL,
	"modality" text NOT NULL,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"convened_at" timestamp with time zone NOT NULL,
	"created_by_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assembly_coproperty_id_id_unique" UNIQUE("coproperty_id","id"),
	CONSTRAINT "assembly_type_check" CHECK ("assembly"."type" in ('ordinaria', 'extraordinaria')),
	CONSTRAINT "assembly_modality_check" CHECK ("assembly"."modality" in ('presencial', 'virtual', 'hibrida')),
	CONSTRAINT "assembly_status_check" CHECK ("assembly"."status" in ('scheduled', 'live', 'quorum_check', 'suspended', 'voting', 'closed', 'acta_pending', 'completed')),
	CONSTRAINT "assembly_schedule_check" CHECK ("assembly"."scheduled_at" >= "assembly"."convened_at")
);
--> statement-breakpoint
ALTER TABLE "assembly" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "assembly_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"assembly_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"vote_type" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assembly_item_coproperty_id_id_unique" UNIQUE("coproperty_id","id"),
	CONSTRAINT "assembly_item_position_unique" UNIQUE("assembly_id","position"),
	CONSTRAINT "assembly_item_position_check" CHECK ("assembly_item"."position" >= 1),
	CONSTRAINT "assembly_item_title_check" CHECK (char_length(btrim("assembly_item"."title")) between 1 and 500),
	CONSTRAINT "assembly_item_vote_type_check" CHECK ("assembly_item"."vote_type" in ('simple', 'calificada', 'uninominal', 'lista')),
	CONSTRAINT "assembly_item_status_check" CHECK ("assembly_item"."status" in ('pending', 'open', 'closed'))
);
--> statement-breakpoint
ALTER TABLE "assembly_item" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "assembly_vote" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"assembly_item_id" uuid NOT NULL,
	"unit_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"choice" text NOT NULL,
	"coefficient" numeric(10, 6) NOT NULL,
	"coefficient_version_id" uuid NOT NULL,
	"cast_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assembly_vote_item_unit_unique" UNIQUE("coproperty_id","assembly_item_id","unit_id"),
	CONSTRAINT "assembly_vote_choice_check" CHECK ("assembly_vote"."choice" in ('yes', 'no', 'abstain', 'blank')),
	CONSTRAINT "assembly_vote_coefficient_check" CHECK ("assembly_vote"."coefficient" > 0 and "assembly_vote"."coefficient" <= 1)
);
--> statement-breakpoint
ALTER TABLE "assembly_vote" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "assembly" ADD CONSTRAINT "assembly_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assembly_item" ADD CONSTRAINT "assembly_item_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assembly_item" ADD CONSTRAINT "assembly_item_assembly_fk" FOREIGN KEY ("coproperty_id","assembly_id") REFERENCES "public"."assembly"("coproperty_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assembly_vote" ADD CONSTRAINT "assembly_vote_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assembly_vote" ADD CONSTRAINT "assembly_vote_item_fk" FOREIGN KEY ("coproperty_id","assembly_item_id") REFERENCES "public"."assembly_item"("coproperty_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assembly_vote" ADD CONSTRAINT "assembly_vote_unit_fk" FOREIGN KEY ("unit_id","coproperty_id") REFERENCES "public"."unit"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assembly_vote" ADD CONSTRAINT "assembly_vote_person_fk" FOREIGN KEY ("person_id","coproperty_id") REFERENCES "public"."person"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assembly_vote" ADD CONSTRAINT "assembly_vote_coefficient_version_fk" FOREIGN KEY ("coefficient_version_id","coproperty_id") REFERENCES "public"."coefficient_version"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assembly_coproperty_scheduled_idx" ON "assembly" USING btree ("coproperty_id","scheduled_at");--> statement-breakpoint
CREATE INDEX "assembly_item_assembly_idx" ON "assembly_item" USING btree ("coproperty_id","assembly_id");--> statement-breakpoint
CREATE INDEX "assembly_vote_item_idx" ON "assembly_vote" USING btree ("coproperty_id","assembly_item_id");--> statement-breakpoint
CREATE POLICY "assembly_tenant_isolation" ON "assembly" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("assembly"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("assembly"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "assembly_item_tenant_isolation" ON "assembly_item" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("assembly_item"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("assembly_item"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "assembly_vote_tenant_isolation" ON "assembly_vote" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("assembly_vote"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("assembly_vote"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
-- M10 slice M10-1 (#395): FORCE RLS, least-privilege grants and an append-only vote.
-- Rule C (#634): the three policies above are TO gestiaph_app, never public.
ALTER TABLE "assembly" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "assembly_item" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "assembly_vote" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- assembly and its agenda are managed by the assembly flow; votes are never updated or deleted.
-- UPDATE is column-level: only the status changes after creation.
GRANT SELECT, INSERT ON "assembly", "assembly_item" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("status") ON "assembly" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("status") ON "assembly_item" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "assembly_vote" TO gestiaph_app;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "assembly_vote_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'assembly_vote is append-only (M10 RN-11)';
END;
$$;--> statement-breakpoint
-- Statement-level: raises for every role, owner included, even when RLS hides the row.
CREATE TRIGGER "assembly_vote_no_update_delete" BEFORE UPDATE OR DELETE ON "assembly_vote"
  FOR EACH STATEMENT EXECUTE FUNCTION "assembly_vote_guard"();

-- M60 (#400 / RF-128): partial credit notes. The UNIQUE(invoice_id) allowed only one note per invoice,
-- so a partial refund was impossible. Sum(notes) <= invoice.total is enforced by a trigger instead,
-- serialized per invoice with an advisory lock (the app role has no UPDATE on platform_invoice).
ALTER TABLE "platform_credit_note" DROP CONSTRAINT "platform_credit_note_invoice_id_key";--> statement-breakpoint
ALTER TABLE "platform_credit_note" DROP CONSTRAINT "platform_credit_note_amount_check";--> statement-breakpoint
ALTER TABLE "platform_credit_note" ADD CONSTRAINT "platform_credit_note_amount_check" CHECK ("amount_cents" > 0);--> statement-breakpoint
CREATE OR REPLACE FUNCTION "platform_credit_note_total_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  invoice_total integer;
  credited integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.invoice_id::text));
  SELECT total_cents INTO invoice_total FROM platform_invoice WHERE id = NEW.invoice_id;
  IF invoice_total IS NULL THEN
    RAISE EXCEPTION 'platform_invoice % does not exist', NEW.invoice_id USING ERRCODE = '23503';
  END IF;
  SELECT COALESCE(SUM(amount_cents), 0) INTO credited FROM platform_credit_note WHERE invoice_id = NEW.invoice_id;
  IF credited + NEW.amount_cents > invoice_total THEN
    RAISE EXCEPTION 'credit notes of invoice % exceed its total (% + % > %)', NEW.invoice_id, credited, NEW.amount_cents, invoice_total
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "platform_credit_note_total_guard" BEFORE INSERT ON "platform_credit_note"
  FOR EACH ROW EXECUTE FUNCTION "platform_credit_note_total_guard"();
