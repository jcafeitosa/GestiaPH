CREATE TABLE "contracts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"vendor_id" uuid NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"sla_text" text,
	"amount_minor" bigint NOT NULL,
	"currency" char(3) DEFAULT 'COP' NOT NULL,
	"document_ref" text,
	"status" text DEFAULT 'vigente' NOT NULL,
	"idempotency_key" text NOT NULL,
	"idempotency_fingerprint" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contracts_idempotency_unique" UNIQUE("coproperty_id","idempotency_key"),
	CONSTRAINT "contracts_dates_check" CHECK ("contracts"."ends_on" >= "contracts"."starts_on"),
	CONSTRAINT "contracts_amount_check" CHECK ("contracts"."amount_minor" >= 0),
	CONSTRAINT "contracts_currency_check" CHECK ("contracts"."currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "contracts_status_check" CHECK ("contracts"."status" in ('vigente', 'vencido', 'terminado'))
);
--> statement-breakpoint
ALTER TABLE "contracts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "vendors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"tax_id_type" text NOT NULL,
	"tax_id" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"contact_name" text,
	"contact_email" text,
	"contact_phone" text,
	"status" text DEFAULT 'active' NOT NULL,
	"status_reason" text,
	"idempotency_key" text NOT NULL,
	"idempotency_fingerprint" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vendors_tax_identity_unique" UNIQUE("coproperty_id","tax_id_type","tax_id"),
	CONSTRAINT "vendors_id_coproperty_uq" UNIQUE("id","coproperty_id"),
	CONSTRAINT "vendors_idempotency_unique" UNIQUE("coproperty_id","idempotency_key"),
	CONSTRAINT "vendors_status_check" CHECK ("vendors"."status" in ('active', 'suspended', 'blocked')),
	CONSTRAINT "vendors_status_reason_check" CHECK ("vendors"."status" = 'active' or ("vendors"."status_reason" is not null and btrim("vendors"."status_reason") <> '')),
	CONSTRAINT "vendors_country_check" CHECK ("vendors"."country_code" ~ '^[A-Z]{2}$'),
	CONSTRAINT "vendors_tax_id_check" CHECK (btrim("vendors"."tax_id") <> ''),
	CONSTRAINT "vendors_name_check" CHECK (btrim("vendors"."name") <> '')
);
--> statement-breakpoint
ALTER TABLE "vendors" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_vendor_same_coproperty_fk" FOREIGN KEY ("vendor_id","coproperty_id") REFERENCES "public"."vendors"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contracts_coproperty_ends_idx" ON "contracts" USING btree ("coproperty_id","ends_on");--> statement-breakpoint
CREATE INDEX "contracts_vendor_idx" ON "contracts" USING btree ("vendor_id");--> statement-breakpoint
CREATE INDEX "vendors_coproperty_status_idx" ON "vendors" USING btree ("coproperty_id","status");--> statement-breakpoint
CREATE INDEX "vendors_coproperty_category_idx" ON "vendors" USING btree ("coproperty_id","category");--> statement-breakpoint
CREATE POLICY "contracts_tenant_isolation" ON "contracts" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("contracts"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("contracts"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "vendors_tenant_isolation" ON "vendors" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("vendors"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("vendors"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- FORCE: the table owner is subject to the tenant policy too (same as every tenant table since migration 0020).
ALTER TABLE "vendors" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contracts" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- Least privilege (no DELETE on either table). Vendor identity (tax_id_type, tax_id, country_code) and the
-- idempotency columns are immutable after insert: the application never updates them.
GRANT SELECT, INSERT ON "vendors" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("name", "category", "contact_name", "contact_email", "contact_phone", "status", "status_reason", "updated_at") ON "vendors" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "contracts" TO gestiaph_app;
