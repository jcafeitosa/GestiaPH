-- M60 FE ledger of the platform issuer (#297): every SaaS invoice and credit note gets a fiscal
-- document row in the same transaction (the production caller in billing-fiscal-queue.ts), prepared
-- through the M13 manual-dian port. Without issuer configuration (env GESTIAPH_FE_*) or customer
-- fiscal document the row stays 'pendente_configuracao' with a stable reason; it is never marked
-- billed without a portal record (M13 RN-5/RN-6). platform_* tables live outside schema.ts
-- (precedent 0039/0138), so the snapshot is a copy of 0138 with the chained prevId.
-- Regra C (#634): every policy below is TO gestiaph_app, never TO public, scoped by the platform
-- role grants of the caller (app.user_id), mirroring platform_invoice.
ALTER TABLE "platform_client_account" ADD COLUMN "tax_id_type" text;--> statement-breakpoint
ALTER TABLE "platform_client_account" ADD COLUMN "tax_id" text;--> statement-breakpoint
ALTER TABLE "platform_client_account" ADD COLUMN "legal_name" text;--> statement-breakpoint
ALTER TABLE "platform_client_account" ADD CONSTRAINT "platform_client_account_tax_pair_check" CHECK (
  ("tax_id_type" is null) = ("tax_id" is null)
  AND ("tax_id_type" is null OR "tax_id_type" in ('NIT', 'CC', 'CE', 'PAS'))
  AND ("tax_id" is null OR char_length(btrim("tax_id")) between 3 and 20)
);--> statement-breakpoint
CREATE TABLE "platform_fiscal_document" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"credit_note_id" uuid,
	"document_type" text NOT NULL,
	"state" text NOT NULL,
	"reason" text,
	"pre_invoice" jsonb,
	"emission_record" jsonb,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_fiscal_document_type_check" CHECK ("platform_fiscal_document"."document_type" in ('factura', 'nota_credito')),
	CONSTRAINT "platform_fiscal_document_state_check" CHECK ("platform_fiscal_document"."state" in ('pendente_configuracao', 'a_emitir', 'registrada', 'faturada', 'anulada')),
	CONSTRAINT "platform_fiscal_document_pair_check" CHECK (
		("document_type" = 'factura' AND "credit_note_id" IS NULL)
		OR ("document_type" = 'nota_credito' AND "credit_note_id" IS NOT NULL)
	),
	CONSTRAINT "platform_fiscal_document_state_payload_check" CHECK (
		("state" = 'pendente_configuracao' AND "pre_invoice" IS NULL AND "emission_record" IS NULL AND "reason" IS NOT NULL)
		OR ("state" = 'a_emitir' AND "pre_invoice" IS NOT NULL AND "emission_record" IS NULL)
		OR ("state" in ('registrada', 'faturada') AND "pre_invoice" IS NOT NULL AND "emission_record" IS NOT NULL)
		OR ("state" = 'anulada' AND "pre_invoice" IS NOT NULL)
	)
);
--> statement-breakpoint
ALTER TABLE "platform_fiscal_document" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_fiscal_document" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_fiscal_document" ADD CONSTRAINT "platform_fiscal_document_invoice_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."platform_invoice"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_fiscal_document" ADD CONSTRAINT "platform_fiscal_document_credit_note_id_fk" FOREIGN KEY ("credit_note_id") REFERENCES "public"."platform_credit_note"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "platform_fiscal_document_invoice_factura_unique" ON "platform_fiscal_document" USING btree ("invoice_id") WHERE "document_type" = 'factura';--> statement-breakpoint
CREATE UNIQUE INDEX "platform_fiscal_document_credit_note_unique" ON "platform_fiscal_document" USING btree ("credit_note_id") WHERE "credit_note_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "platform_fiscal_document_invoice_idx" ON "platform_fiscal_document" USING btree ("invoice_id", "created_at");--> statement-breakpoint
CREATE POLICY "platform_fiscal_document_select" ON "platform_fiscal_document" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_finance', 'platform_operator', 'platform_compliance')));--> statement-breakpoint
CREATE POLICY "platform_fiscal_document_finance_insert" ON "platform_fiscal_document" AS PERMISSIVE FOR INSERT TO gestiaph_app WITH CHECK ("created_by" = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_finance'));--> statement-breakpoint
CREATE POLICY "platform_fiscal_document_finance_update" ON "platform_fiscal_document" AS PERMISSIVE FOR UPDATE TO gestiaph_app USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_finance')) WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_finance'));--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_fiscal_document" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("state", "reason", "pre_invoice", "emission_record", "updated_at") ON "platform_fiscal_document" TO gestiaph_app;--> statement-breakpoint
-- Identity and payload are immutable; only the queue transitions are allowed:
-- pendente_configuracao -> a_emitir (with the pre-invoice), a_emitir -> registrada (with the record).
CREATE OR REPLACE FUNCTION "platform_fiscal_document_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'platform_fiscal_document is never deleted (M60 FE ledger, #297)';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.invoice_id IS DISTINCT FROM OLD.invoice_id
     OR NEW.credit_note_id IS DISTINCT FROM OLD.credit_note_id
     OR NEW.document_type IS DISTINCT FROM OLD.document_type
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'platform_fiscal_document identity is immutable (M60, #297)';
  END IF;
  IF OLD.pre_invoice IS NOT NULL AND NEW.pre_invoice IS DISTINCT FROM OLD.pre_invoice THEN
    RAISE EXCEPTION 'platform_fiscal_document pre_invoice is immutable once prepared (M60, #297)';
  END IF;
  IF OLD.emission_record IS NOT NULL AND NEW.emission_record IS DISTINCT FROM OLD.emission_record THEN
    RAISE EXCEPTION 'platform_fiscal_document emission_record is immutable once registered (M60, #297)';
  END IF;
  IF NEW.state IS DISTINCT FROM OLD.state AND NOT (
       (OLD.state = 'pendente_configuracao' AND NEW.state = 'a_emitir')
    OR (OLD.state = 'a_emitir' AND NEW.state = 'registrada')
  ) THEN
    RAISE EXCEPTION 'platform_fiscal_document cannot move from % to % (M60, #297)', OLD.state, NEW.state;
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "platform_fiscal_document_guard" BEFORE UPDATE OR DELETE ON "platform_fiscal_document"
  FOR EACH ROW EXECUTE FUNCTION "platform_fiscal_document_guard"();
