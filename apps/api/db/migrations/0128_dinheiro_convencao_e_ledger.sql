-- Money convention (#294, #295): every monetary column is integer minor units.
-- approval and fraud_assessment stored whole COP pesos in amount_cop; the
-- rename carries the unit change, so existing values are converted (x100).
ALTER TABLE "approval" RENAME COLUMN "amount_cop" TO "amount_minor";--> statement-breakpoint
UPDATE "approval" SET "amount_minor" = "amount_minor" * 100 WHERE "amount_minor" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "fraud_assessment" RENAME COLUMN "amount_cop" TO "amount_minor";--> statement-breakpoint
UPDATE "fraud_assessment" SET "amount_minor" = "amount_minor" * 100 WHERE "amount_minor" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_intents" RENAME COLUMN "amount_in_cents" TO "amount_minor";--> statement-breakpoint
CREATE TABLE "billing_charge" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"unit_id" uuid NOT NULL,
	"period" date NOT NULL,
	"concept" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"fund_kind" text NOT NULL,
	"due_date" date NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "billing_charge_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "billing_charge_period_concept_unique" UNIQUE("coproperty_id","unit_id","period","concept"),
	CONSTRAINT "billing_charge_amount_check" CHECK ("billing_charge"."amount_minor" > 0),
	CONSTRAINT "billing_charge_fund_kind_check" CHECK ("billing_charge"."fund_kind" in ('operativo','imprevistos','extraordinario','inversion','estabilizacion')),
	CONSTRAINT "billing_charge_status_check" CHECK ("billing_charge"."status" in ('open','settled','void')),
	CONSTRAINT "billing_charge_country_check" CHECK ("billing_charge"."country_code" ~ '^[A-Z]{2}$')
);
--> statement-breakpoint
ALTER TABLE "billing_charge" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "payment_allocation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"settlement_id" uuid NOT NULL,
	"charge_id" uuid NOT NULL,
	"fund_kind" text NOT NULL,
	"interest_amount_minor" bigint DEFAULT 0 NOT NULL,
	"capital_amount_minor" bigint NOT NULL,
	"amount_minor" bigint NOT NULL,
	"kind" text DEFAULT 'payment' NOT NULL,
	"reversal_of" uuid,
	"reason" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_allocation_settlement_charge_unique" UNIQUE("settlement_id","charge_id"),
	CONSTRAINT "payment_allocation_reversal_unique" UNIQUE("reversal_of"),
	CONSTRAINT "payment_allocation_amount_check" CHECK ("payment_allocation"."amount_minor" > 0),
	CONSTRAINT "payment_allocation_parts_check" CHECK ("payment_allocation"."amount_minor" = "payment_allocation"."interest_amount_minor" + "payment_allocation"."capital_amount_minor"),
	CONSTRAINT "payment_allocation_parts_sign_check" CHECK ("payment_allocation"."interest_amount_minor" >= 0 and "payment_allocation"."capital_amount_minor" >= 0),
	CONSTRAINT "payment_allocation_fund_kind_check" CHECK ("payment_allocation"."fund_kind" in ('operativo','imprevistos','extraordinario','inversion','estabilizacion')),
	CONSTRAINT "payment_allocation_kind_check" CHECK ("payment_allocation"."kind" in ('payment','reversal')),
	CONSTRAINT "payment_allocation_reversal_check" CHECK ("payment_allocation"."kind" = 'payment' or ("payment_allocation"."reversal_of" is not null and length(trim(coalesce("payment_allocation"."reason", ''))) > 0))
);
--> statement-breakpoint
ALTER TABLE "payment_allocation" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "payment_settlement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"payment_intent_id" uuid NOT NULL,
	"wompi_transaction_id" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"unapplied_minor" bigint DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'applied' NOT NULL,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_settlement_transaction_unique" UNIQUE("wompi_transaction_id"),
	CONSTRAINT "payment_settlement_intent_unique" UNIQUE("payment_intent_id"),
	CONSTRAINT "payment_settlement_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "payment_settlement_amount_check" CHECK ("payment_settlement"."amount_minor" > 0),
	CONSTRAINT "payment_settlement_unapplied_check" CHECK ("payment_settlement"."unapplied_minor" >= 0 and "payment_settlement"."unapplied_minor" <= "payment_settlement"."amount_minor"),
	CONSTRAINT "payment_settlement_status_check" CHECK ("payment_settlement"."status" in ('applied','reversed'))
);
--> statement-breakpoint
ALTER TABLE "payment_settlement" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payment_intents" ADD COLUMN "unit_id" uuid;--> statement-breakpoint
ALTER TABLE "billing_charge" ADD CONSTRAINT "billing_charge_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billing_charge" ADD CONSTRAINT "billing_charge_unit_fk" FOREIGN KEY ("unit_id","coproperty_id") REFERENCES "public"."unit"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_settlement_fk" FOREIGN KEY ("settlement_id","coproperty_id") REFERENCES "public"."payment_settlement"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_charge_fk" FOREIGN KEY ("charge_id","coproperty_id") REFERENCES "public"."billing_charge"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_intents" ADD CONSTRAINT "payment_intents_id_coproperty_unique" UNIQUE("id","coproperty_id");--> statement-breakpoint
CREATE INDEX "billing_charge_open_idx" ON "billing_charge" USING btree ("coproperty_id","status","due_date");--> statement-breakpoint
CREATE INDEX "billing_charge_fund_idx" ON "billing_charge" USING btree ("coproperty_id","fund_kind");--> statement-breakpoint
CREATE INDEX "payment_allocation_charge_idx" ON "payment_allocation" USING btree ("charge_id");--> statement-breakpoint
CREATE INDEX "payment_settlement_coproperty_idx" ON "payment_settlement" USING btree ("coproperty_id","applied_at");--> statement-breakpoint
ALTER TABLE "payment_intents" ADD CONSTRAINT "payment_intents_unit_fk" FOREIGN KEY ("unit_id","coproperty_id") REFERENCES "public"."unit"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_settlement" ADD CONSTRAINT "payment_settlement_intent_fk" FOREIGN KEY ("payment_intent_id","coproperty_id") REFERENCES "public"."payment_intents"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "billing_charge_tenant_isolation" ON "billing_charge" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("billing_charge"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("billing_charge"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "payment_allocation_tenant_isolation" ON "payment_allocation" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("payment_allocation"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("payment_allocation"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "payment_settlement_tenant_isolation" ON "payment_settlement" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("payment_settlement"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("payment_settlement"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- platform_invoice, its lines and its credit notes were integer: the ceiling was
-- ~COP 21.4 million per row (#295). bigint removes it; the names follow the same
-- minor-unit convention (#294).
ALTER TABLE "platform_invoice" RENAME COLUMN "subtotal_cents" TO "subtotal_minor";--> statement-breakpoint
ALTER TABLE "platform_invoice" RENAME COLUMN "tax_cents" TO "tax_minor";--> statement-breakpoint
ALTER TABLE "platform_invoice" RENAME COLUMN "total_cents" TO "total_minor";--> statement-breakpoint
ALTER TABLE "platform_invoice" ALTER COLUMN "subtotal_minor" TYPE bigint;--> statement-breakpoint
ALTER TABLE "platform_invoice" ALTER COLUMN "tax_minor" TYPE bigint;--> statement-breakpoint
ALTER TABLE "platform_invoice" ALTER COLUMN "total_minor" TYPE bigint;--> statement-breakpoint
ALTER TABLE "platform_invoice_line" RENAME COLUMN "amount_cents" TO "amount_minor";--> statement-breakpoint
ALTER TABLE "platform_invoice_line" ALTER COLUMN "amount_minor" TYPE bigint;--> statement-breakpoint
ALTER TABLE "platform_credit_note" RENAME COLUMN "amount_cents" TO "amount_minor";--> statement-breakpoint
ALTER TABLE "platform_credit_note" ALTER COLUMN "amount_minor" TYPE bigint;--> statement-breakpoint
ALTER TABLE "platform_opportunity" RENAME COLUMN "amount_cents" TO "amount_minor";--> statement-breakpoint
ALTER TABLE "platform_proposal" RENAME COLUMN "amount_cents" TO "amount_minor";--> statement-breakpoint
-- Tenant tables keep RLS for the owner too (same as payment_intents).
ALTER TABLE "billing_charge" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payment_settlement" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payment_allocation" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- Minimal grants for the application role. The allocation ledger has no UPDATE: it is append-only.
GRANT SELECT, INSERT, UPDATE ON "billing_charge" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "payment_settlement" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "payment_allocation" TO gestiaph_app;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "payment_allocation_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'payment allocation rows are append-only';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "payment_allocation_no_update_delete" BEFORE UPDATE OR DELETE ON "payment_allocation"
  FOR EACH STATEMENT EXECUTE FUNCTION "payment_allocation_append_only"();--> statement-breakpoint
-- M8/#298: late interest is 1.5 x the certified interes bancario corriente and never above usury.
-- No rate is invented: the row is the presence marker until the asesor certifies it, and a missing
-- certified rate makes parsing fail instead of using a default.
INSERT INTO "jurisdiction_rule" ("country_code", "rule_key", "rule_value", "source_ref", "valid_from") VALUES
  ('CO', 'interest.late', '{"annualRateBps":null,"usuryAnnualRateBps":null,"rateBasis":"annual_simple","dayCountBasis":365,"legalBasis":"Ley 675/2001 art. 30: 1.5 x interes bancario corriente certificado por la Superfinanciera","legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'Ley 675/2001 art. 30 (texto lido); taxa e usura certificadas mensalmente pela Superfinanciera: PENDENTE-ASESOR', '2026-12-10'),
  ('CO', 'cartera.funds', '{"package":"CO","fundKinds":["operativo","imprevistos","extraordinario","inversion","estabilizacion"],"pucMappingSource":"chart_of_accounts","legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'docs/specs/modulos/M8-cartera.md §5; M45 §5; M13 RN-27 (#299)', '2026-12-10')
ON CONFLICT DO NOTHING;
