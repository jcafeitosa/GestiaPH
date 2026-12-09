CREATE TABLE "coefficient_value" (
	"version_id" uuid NOT NULL,
	"unit_id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"value" numeric(10, 6) NOT NULL,
	CONSTRAINT "coefficient_value_version_id_unit_id_pk" PRIMARY KEY("version_id","unit_id"),
	CONSTRAINT "coefficient_value_non_negative" CHECK ("coefficient_value"."value" >= 0)
);
--> statement-breakpoint
ALTER TABLE "coefficient_value" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coefficient_version" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"version" integer NOT NULL,
	"valid_from" date NOT NULL,
	"valid_to" date,
	"status" text DEFAULT 'draft' NOT NULL,
	CONSTRAINT "coefficient_version_coproperty_version_unique" UNIQUE("coproperty_id","version"),
	CONSTRAINT "coefficient_version_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "coefficient_version_status_check" CHECK ("coefficient_version"."status" in ('draft', 'published', 'superseded'))
);
--> statement-breakpoint
ALTER TABLE "coefficient_version" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coproperty_management" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"management_company_id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"status" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "coproperty_management_status_check" CHECK ("coproperty_management"."status" in ('PENDING_ONBOARDING', 'ACTIVE', 'SUSPENDED', 'TRANSFERRING', 'TERMINATED'))
);
--> statement-breakpoint
ALTER TABLE "coproperty_management" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "jurisdiction_rule" (
	"country_code" char(2) NOT NULL,
	"rule_key" text NOT NULL,
	"rule_value" jsonb NOT NULL,
	"source_ref" text NOT NULL,
	"valid_from" date NOT NULL,
	CONSTRAINT "jurisdiction_rule_country_code_rule_key_valid_from_pk" PRIMARY KEY("country_code","rule_key","valid_from"),
	CONSTRAINT "jurisdiction_rule_source_check" CHECK (length("jurisdiction_rule"."source_ref") > 0)
);
--> statement-breakpoint
CREATE TABLE "person" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"document_type" text NOT NULL,
	"document_number" text NOT NULL,
	"full_name" text NOT NULL,
	"email" text,
	"phone" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "person_coproperty_document_unique" UNIQUE("coproperty_id","document_type","document_number"),
	CONSTRAINT "person_id_coproperty_unique" UNIQUE("id","coproperty_id")
);
--> statement-breakpoint
ALTER TABLE "person" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "unit_membership" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"role" text NOT NULL,
	"valid_from" date NOT NULL,
	"valid_to" date,
	CONSTRAINT "unit_membership_role_check" CHECK ("unit_membership"."role" in ('copropietario', 'residente'))
);
--> statement-breakpoint
ALTER TABLE "unit_membership" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "unit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"unit_code" text NOT NULL,
	"unit_type" text NOT NULL,
	"floor" integer,
	"area_m2" numeric(10, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "unit_coproperty_code_unique" UNIQUE("coproperty_id","unit_code"),
	CONSTRAINT "unit_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "unit_type_check" CHECK ("unit"."unit_type" in ('apartamento', 'local', 'parqueadero', 'deposito'))
);
--> statement-breakpoint
ALTER TABLE "unit" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "coproperties" ADD COLUMN "country_code" char(2) DEFAULT 'CO' NOT NULL;--> statement-breakpoint
ALTER TABLE "coproperties" ALTER COLUMN "country_code" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "coefficient_value" ADD CONSTRAINT "coefficient_value_version_fk" FOREIGN KEY ("version_id","coproperty_id") REFERENCES "public"."coefficient_version"("id","coproperty_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coefficient_value" ADD CONSTRAINT "coefficient_value_unit_fk" FOREIGN KEY ("unit_id","coproperty_id") REFERENCES "public"."unit"("id","coproperty_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coefficient_version" ADD CONSTRAINT "coefficient_version_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coproperty_management" ADD CONSTRAINT "coproperty_management_management_company_id_management_companies_id_fk" FOREIGN KEY ("management_company_id") REFERENCES "public"."management_companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coproperty_management" ADD CONSTRAINT "coproperty_management_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person" ADD CONSTRAINT "person_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_membership" ADD CONSTRAINT "unit_membership_unit_fk" FOREIGN KEY ("unit_id","coproperty_id") REFERENCES "public"."unit"("id","coproperty_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_membership" ADD CONSTRAINT "unit_membership_person_fk" FOREIGN KEY ("person_id","coproperty_id") REFERENCES "public"."person"("id","coproperty_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit" ADD CONSTRAINT "unit_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "coproperty_management_one_active" ON "coproperty_management" USING btree ("management_company_id","coproperty_id") WHERE "coproperty_management"."ended_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "unit_membership_one_active_owner" ON "unit_membership" USING btree ("unit_id") WHERE "unit_membership"."role" = 'copropietario' and "unit_membership"."valid_to" is null;--> statement-breakpoint
CREATE INDEX "unit_membership_coproperty_unit_idx" ON "unit_membership" USING btree ("coproperty_id","unit_id");--> statement-breakpoint
CREATE POLICY "coefficient_value_tenant_isolation" ON "coefficient_value" AS PERMISSIVE FOR ALL TO public USING ("coefficient_value"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid) WITH CHECK ("coefficient_value"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "coefficient_version_tenant_isolation" ON "coefficient_version" AS PERMISSIVE FOR ALL TO public USING ("coefficient_version"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid) WITH CHECK ("coefficient_version"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "coproperty_management_tenant_read" ON "coproperty_management" AS PERMISSIVE FOR SELECT TO public USING ("coproperty_management"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid or "coproperty_management"."management_company_id" = current_setting('app.management_company_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "coproperty_management_company_write" ON "coproperty_management" AS PERMISSIVE FOR ALL TO public USING ("coproperty_management"."management_company_id" = current_setting('app.management_company_id', true)::uuid) WITH CHECK ("coproperty_management"."management_company_id" = current_setting('app.management_company_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "person_tenant_isolation" ON "person" AS PERMISSIVE FOR ALL TO public USING ("person"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid) WITH CHECK ("person"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "unit_membership_tenant_isolation" ON "unit_membership" AS PERMISSIVE FOR ALL TO public USING ("unit_membership"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid) WITH CHECK ("unit_membership"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "unit_tenant_isolation" ON "unit" AS PERMISSIVE FOR ALL TO public USING ("unit"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid) WITH CHECK ("unit"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "unit", "person", "unit_membership", "coefficient_version", "coefficient_value", "coproperty_management" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT ON "jurisdiction_rule" TO gestiaph_app;