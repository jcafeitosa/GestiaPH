CREATE TABLE "fiscal_queue_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"issuer_nit" text NOT NULL,
	"prefix" text NOT NULL,
	"state" text NOT NULL,
	"pre_invoice" jsonb NOT NULL,
	"record" jsonb,
	"reason" text,
	"anuladas" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fiscal_queue_item_state_check" CHECK ("fiscal_queue_item"."state" in ('a_emitir','contingencia','registrada','faturada','cancelada'))
);
--> statement-breakpoint
ALTER TABLE "fiscal_queue_item" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "fiscal_queue_item" ADD CONSTRAINT "fiscal_queue_item_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fiscal_queue_item_issuer_idx" ON "fiscal_queue_item" USING btree ("coproperty_id","issuer_nit","prefix","state");--> statement-breakpoint
CREATE POLICY "fiscal_queue_item_tenant_isolation" ON "fiscal_queue_item" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("fiscal_queue_item"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("fiscal_queue_item"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
-- M13 fiscal queue (review-findings #531, #534): FORCE RLS by coproperty_id and minimal grants to the runtime role.
ALTER TABLE "fiscal_queue_item" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT ON "fiscal_queue_item" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("state", "record", "reason", "anuladas", "updated_at") ON "fiscal_queue_item" TO gestiaph_app;

-- CISO: the item identity and its pre-invoice are immutable, the state machine of
-- modules/fiscal/providers/queue.ts is enforced again in the database, and anuladas only grows:
-- a rejected consecutive stays recorded and is never reused (decision #534).
CREATE OR REPLACE FUNCTION "fiscal_queue_item_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'fiscal_queue_item is never deleted (M13)';
  END IF;
  IF NEW.id <> OLD.id OR NEW.coproperty_id <> OLD.coproperty_id OR NEW.issuer_nit <> OLD.issuer_nit
     OR NEW.prefix <> OLD.prefix OR NEW.pre_invoice IS DISTINCT FROM OLD.pre_invoice
     OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'fiscal_queue_item identity is immutable (M13)';
  END IF;
  IF NEW.state <> OLD.state AND NOT (
       (OLD.state = 'a_emitir' AND NEW.state IN ('contingencia', 'registrada', 'cancelada'))
    OR (OLD.state = 'contingencia' AND NEW.state IN ('a_emitir', 'registrada', 'cancelada'))
    OR (OLD.state = 'registrada' AND NEW.state IN ('a_emitir', 'faturada'))
  ) THEN
    RAISE EXCEPTION 'fiscal_queue_item cannot move from % to % (M13)', OLD.state, NEW.state;
  END IF;
  IF jsonb_array_length(NEW.anuladas) < jsonb_array_length(OLD.anuladas)
     OR NOT (NEW.anuladas @> OLD.anuladas) THEN
    RAISE EXCEPTION 'fiscal_queue_item anuladas is append-only (#534)';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "fiscal_queue_item_guard" BEFORE UPDATE OR DELETE ON "fiscal_queue_item"
  FOR EACH ROW EXECUTE FUNCTION "fiscal_queue_item_guard"();
