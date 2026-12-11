-- M60 Facturación y finanzas SaaS (L0): invoices GestiaPH issues to its client accounts.
-- Platform data only. Invoices, lines and credit notes are immutable: a correction is a credit note plus a newer invoice (RN-1).
CREATE TABLE "platform_invoice" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "account_id" uuid NOT NULL REFERENCES "platform_client_account"("id"),
  "number" text NOT NULL UNIQUE,
  "period" text NOT NULL,
  "subtotal_cents" integer NOT NULL,
  "tax_cents" integer NOT NULL,
  "total_cents" integer NOT NULL,
  "currency" text DEFAULT 'COP' NOT NULL,
  "country_code" text NOT NULL,
  "plan_code" text NOT NULL,
  "idempotency_key" text NOT NULL UNIQUE,
  "issued_by" text NOT NULL,
  "issued_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_invoice_period_check" CHECK ("period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  CONSTRAINT "platform_invoice_amounts_check" CHECK ("subtotal_cents" >= 0 AND "tax_cents" >= 0 AND "total_cents" = "subtotal_cents" + "tax_cents"),
  CONSTRAINT "platform_invoice_currency_check" CHECK ("currency" = 'COP'),
  CONSTRAINT "platform_invoice_account_period_unique" UNIQUE ("account_id", "period")
);--> statement-breakpoint
CREATE TABLE "platform_invoice_line" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "invoice_id" uuid NOT NULL REFERENCES "platform_invoice"("id"),
  "description" text NOT NULL,
  "amount_cents" integer NOT NULL,
  CONSTRAINT "platform_invoice_line_amount_check" CHECK ("amount_cents" >= 0)
);--> statement-breakpoint
CREATE TABLE "platform_credit_note" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "invoice_id" uuid NOT NULL UNIQUE REFERENCES "platform_invoice"("id"),
  "amount_cents" integer NOT NULL,
  "reason" text NOT NULL,
  "idempotency_key" text NOT NULL UNIQUE,
  "issued_by" text NOT NULL,
  "issued_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_credit_note_reason_check" CHECK (char_length("reason") between 10 and 500),
  CONSTRAINT "platform_credit_note_amount_check" CHECK ("amount_cents" >= 0)
);--> statement-breakpoint
ALTER TABLE "platform_invoice" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_invoice" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_invoice_line" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_invoice_line" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_credit_note" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_credit_note" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- Reads: finance, operator and compliance (BR-3: support does not read billing).
CREATE POLICY "platform_invoice_billing_select" ON "platform_invoice" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_finance', 'platform_operator', 'platform_compliance')));--> statement-breakpoint
CREATE POLICY "platform_invoice_line_billing_select" ON "platform_invoice_line" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_finance', 'platform_operator', 'platform_compliance')));--> statement-breakpoint
CREATE POLICY "platform_credit_note_billing_select" ON "platform_credit_note" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_finance', 'platform_operator', 'platform_compliance')));--> statement-breakpoint
-- Writes: platform_finance only, and only as the issuing actor.
CREATE POLICY "platform_invoice_finance_insert" ON "platform_invoice" AS PERMISSIVE FOR INSERT TO public WITH CHECK (issued_by = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_finance'));--> statement-breakpoint
CREATE POLICY "platform_invoice_line_finance_insert" ON "platform_invoice_line" AS PERMISSIVE FOR INSERT TO public WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_finance'));--> statement-breakpoint
CREATE POLICY "platform_credit_note_finance_insert" ON "platform_credit_note" AS PERMISSIVE FOR INSERT TO public WITH CHECK (issued_by = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_finance'));--> statement-breakpoint
-- Immutable: statement-level, so it raises for every role, owner included, even when RLS shows no row.
CREATE OR REPLACE FUNCTION "platform_billing_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'platform billing rows are immutable';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "platform_invoice_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_invoice" FOR EACH STATEMENT EXECUTE FUNCTION "platform_billing_append_only"();--> statement-breakpoint
CREATE TRIGGER "platform_invoice_line_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_invoice_line" FOR EACH STATEMENT EXECUTE FUNCTION "platform_billing_append_only"();--> statement-breakpoint
CREATE TRIGGER "platform_credit_note_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_credit_note" FOR EACH STATEMENT EXECUTE FUNCTION "platform_billing_append_only"();--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_invoice", "platform_invoice_line", "platform_credit_note" TO gestiaph_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON "platform_invoice", "platform_invoice_line", "platform_credit_note" FROM gestiaph_app;
