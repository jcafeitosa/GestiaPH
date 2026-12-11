CREATE TABLE "fiscal_emission_number" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"issuer_nit" text NOT NULL,
	"prefix" text NOT NULL,
	"consecutive" bigint NOT NULL,
	"state" text NOT NULL,
	"cufe" text,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fiscal_emission_number_unique" UNIQUE("coproperty_id","issuer_nit","prefix","consecutive"),
	CONSTRAINT "fiscal_emission_number_state_check" CHECK ("fiscal_emission_number"."state" in ('registrada','anulada')),
	CONSTRAINT "fiscal_emission_number_reason_check" CHECK (("fiscal_emission_number"."state" = 'anulada') = ("fiscal_emission_number"."reason" is not null))
);
--> statement-breakpoint
ALTER TABLE "fiscal_emission_number" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "fiscal_numbering_range" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"issuer_nit" text NOT NULL,
	"prefix" text NOT NULL,
	"range_from" bigint NOT NULL,
	"range_to" bigint NOT NULL,
	"valid_until" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fiscal_numbering_range_unique" UNIQUE("coproperty_id","issuer_nit","prefix","range_from"),
	CONSTRAINT "fiscal_numbering_range_bounds_check" CHECK ("fiscal_numbering_range"."range_from" >= 1 AND "fiscal_numbering_range"."range_to" >= "fiscal_numbering_range"."range_from")
);
--> statement-breakpoint
ALTER TABLE "fiscal_numbering_range" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "fiscal_emission_number" ADD CONSTRAINT "fiscal_emission_number_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fiscal_numbering_range" ADD CONSTRAINT "fiscal_numbering_range_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "fiscal_emission_number_tenant_isolation" ON "fiscal_emission_number" AS PERMISSIVE FOR ALL TO public USING ("fiscal_emission_number"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("fiscal_emission_number"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "fiscal_numbering_range_tenant_isolation" ON "fiscal_numbering_range" AS PERMISSIVE FOR ALL TO public USING ("fiscal_numbering_range"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("fiscal_numbering_range"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
-- M13 fiscal (review-findings #531-#534): FORCE RLS by coproperty_id, and grants to the runtime role.
-- A number is consumed once and is never deleted. The runtime role may only mark a registered number as
-- anulada, with the DIAN reason (decision #534: no reuse).
ALTER TABLE "fiscal_numbering_range" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "fiscal_emission_number" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT ON "fiscal_numbering_range" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "fiscal_emission_number" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("state", "reason") ON "fiscal_emission_number" TO gestiaph_app;

-- CISO P1 (#595): the runtime role may only move a registered number to anulada, once, with its DIAN reason.
-- An anulada number is final (no back to registrada), its reason is immutable, and its identity columns never change.
CREATE OR REPLACE FUNCTION "fiscal_emission_number_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'fiscal_emission_number is never deleted (M13)';
  END IF;
  IF OLD.state = 'anulada' THEN
    RAISE EXCEPTION 'fiscal_emission_number % is anulada and final (M13)', OLD.id;
  END IF;
  IF NEW.state <> 'anulada' THEN
    RAISE EXCEPTION 'fiscal_emission_number % can only move to anulada (M13)', OLD.id;
  END IF;
  IF NEW.reason IS NULL OR length(trim(NEW.reason)) = 0 THEN
    RAISE EXCEPTION 'fiscal_emission_number % needs the DIAN reason to be anulada (M13)', OLD.id;
  END IF;
  IF NEW.id <> OLD.id OR NEW.coproperty_id <> OLD.coproperty_id OR NEW.issuer_nit <> OLD.issuer_nit
     OR NEW.prefix <> OLD.prefix OR NEW.consecutive <> OLD.consecutive OR NEW.cufe IS DISTINCT FROM OLD.cufe
     OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'fiscal_emission_number identity is immutable (M13)';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "fiscal_emission_number_guard" BEFORE UPDATE OR DELETE ON "fiscal_emission_number"
  FOR EACH ROW EXECUTE FUNCTION "fiscal_emission_number_guard"();
