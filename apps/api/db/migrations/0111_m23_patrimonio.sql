CREATE TABLE "asset_activity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"asset_id" uuid NOT NULL,
	"actor_user_id" text NOT NULL,
	"change_type" text NOT NULL,
	"field_name" text,
	"from_value" text,
	"to_value" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asset_activity_change_type_check" CHECK ("asset_activity"."change_type" in ('create','status','location','responsible','value','record','decommission'))
);
--> statement-breakpoint
ALTER TABLE "asset_activity" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "asset_decommission_approval_use" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"approval_id" text NOT NULL,
	"asset_id" uuid NOT NULL,
	"used_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asset_decommission_approval_use_unique" UNIQUE("coproperty_id","approval_id")
);
--> statement-breakpoint
ALTER TABLE "asset_decommission_approval_use" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "asset_document_link" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"asset_id" uuid NOT NULL,
	"document_asset_id" uuid NOT NULL,
	"linked_by" text NOT NULL,
	"linked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"idempotency_key" text,
	"request_hash" char(64),
	"unlinked_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "asset_document_link" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "asset_work_link" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"asset_id" uuid NOT NULL,
	"work_task_id" text NOT NULL,
	"linked_by" text NOT NULL,
	"idempotency_key" text,
	"request_hash" char(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"unlinked_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "asset_work_link" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"asset_code" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"location_zone" text NOT NULL,
	"install_date" date,
	"warranty_until" date,
	"acquisition_value_minor" bigint,
	"useful_life_months" integer,
	"value_ref_minor" bigint,
	"currency_code" char(3),
	"status" text DEFAULT 'operational' NOT NULL,
	"responsible_staff_id" uuid,
	"vendor_id" uuid,
	"status_changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decommissioned_at" timestamp with time zone,
	"decommission_reason" text,
	"decommission_council_approval_id" text,
	"created_by" text NOT NULL,
	"idempotency_key" text,
	"request_hash" char(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assets_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "assets_code_unique" UNIQUE("coproperty_id","asset_code"),
	CONSTRAINT "assets_code_check" CHECK ("assets"."asset_code" ~ '^[A-Z0-9][A-Z0-9-]{1,31}$'),
	CONSTRAINT "assets_name_check" CHECK (char_length("assets"."name") between 1 and 120),
	CONSTRAINT "assets_zone_check" CHECK (char_length("assets"."location_zone") between 1 and 120),
	CONSTRAINT "assets_category_check" CHECK ("assets"."category" in ('vertical_transport','hvac','electrical','hydraulic','pumping','furniture','security_cctv','fencing','gym_equipment','other')),
	CONSTRAINT "assets_status_check" CHECK ("assets"."status" in ('operational','in_maintenance','out_of_service','decommissioned')),
	CONSTRAINT "assets_decommission_consistency_check" CHECK (("assets"."status" = 'decommissioned') = ("assets"."decommissioned_at" is not null)),
	CONSTRAINT "assets_warranty_order_check" CHECK ("assets"."warranty_until" is null or "assets"."install_date" is null or "assets"."warranty_until" >= "assets"."install_date"),
	CONSTRAINT "assets_value_ref_check" CHECK ("assets"."value_ref_minor" is null or "assets"."value_ref_minor" >= 0),
	CONSTRAINT "assets_acquisition_check" CHECK ("assets"."acquisition_value_minor" is null or "assets"."acquisition_value_minor" >= 0),
	CONSTRAINT "assets_useful_life_check" CHECK ("assets"."useful_life_months" is null or "assets"."useful_life_months" between 1 and 1200),
	CONSTRAINT "assets_value_currency_check" CHECK (("assets"."value_ref_minor" is null and "assets"."acquisition_value_minor" is null) or "assets"."currency_code" is not null)
);
--> statement-breakpoint
ALTER TABLE "assets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "asset_activity" ADD CONSTRAINT "asset_activity_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_activity" ADD CONSTRAINT "asset_activity_asset_fk" FOREIGN KEY ("asset_id","coproperty_id") REFERENCES "public"."assets"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_decommission_approval_use" ADD CONSTRAINT "asset_decommission_approval_use_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_decommission_approval_use" ADD CONSTRAINT "asset_decommission_approval_use_asset_fk" FOREIGN KEY ("asset_id","coproperty_id") REFERENCES "public"."assets"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_document_link" ADD CONSTRAINT "asset_document_link_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_document_link" ADD CONSTRAINT "asset_document_link_asset_fk" FOREIGN KEY ("asset_id","coproperty_id") REFERENCES "public"."assets"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_document_link" ADD CONSTRAINT "asset_document_link_document_fk" FOREIGN KEY ("document_asset_id","coproperty_id") REFERENCES "public"."document_asset"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_work_link" ADD CONSTRAINT "asset_work_link_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_work_link" ADD CONSTRAINT "asset_work_link_asset_fk" FOREIGN KEY ("asset_id","coproperty_id") REFERENCES "public"."assets"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_work_link" ADD CONSTRAINT "asset_work_link_task_fk" FOREIGN KEY ("coproperty_id","work_task_id") REFERENCES "public"."work_task"("coproperty_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "asset_activity_asset_idx" ON "asset_activity" USING btree ("coproperty_id","asset_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "asset_document_link_active_unique" ON "asset_document_link" USING btree ("asset_id","document_asset_id") WHERE "asset_document_link"."unlinked_at" is null;--> statement-breakpoint
CREATE INDEX "asset_document_link_asset_idx" ON "asset_document_link" USING btree ("coproperty_id","asset_id");--> statement-breakpoint
CREATE UNIQUE INDEX "asset_document_link_idempotency_unique" ON "asset_document_link" USING btree ("coproperty_id","idempotency_key") WHERE "asset_document_link"."idempotency_key" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "asset_work_link_task_active_unique" ON "asset_work_link" USING btree ("coproperty_id","work_task_id") WHERE "asset_work_link"."unlinked_at" is null;--> statement-breakpoint
CREATE INDEX "asset_work_link_asset_idx" ON "asset_work_link" USING btree ("coproperty_id","asset_id");--> statement-breakpoint
CREATE UNIQUE INDEX "asset_work_link_idempotency_unique" ON "asset_work_link" USING btree ("coproperty_id","idempotency_key") WHERE "asset_work_link"."idempotency_key" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "assets_idempotency_unique" ON "assets" USING btree ("coproperty_id","idempotency_key") WHERE "assets"."idempotency_key" is not null;--> statement-breakpoint
CREATE INDEX "assets_status_idx" ON "assets" USING btree ("coproperty_id","status");--> statement-breakpoint
CREATE INDEX "assets_category_idx" ON "assets" USING btree ("coproperty_id","category");--> statement-breakpoint
CREATE POLICY "asset_activity_tenant_isolation" ON "asset_activity" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("asset_activity"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("asset_activity"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "asset_decommission_approval_use_tenant_isolation" ON "asset_decommission_approval_use" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("asset_decommission_approval_use"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("asset_decommission_approval_use"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "asset_document_link_tenant_isolation" ON "asset_document_link" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("asset_document_link"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("asset_document_link"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "asset_work_link_tenant_isolation" ON "asset_work_link" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("asset_work_link"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("asset_work_link"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "assets_tenant_isolation" ON "assets" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("assets"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("assets"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
-- M23 (docs/specs/modulos/M23-patrimonio.md §5, RN-1): G-TENANT FORCE, grants and append-only history.
-- No DELETE for the app role anywhere: an asset leaves service by status `decommissioned` (RN-3), never by row removal.
ALTER TABLE "assets" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "asset_activity" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "asset_work_link" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "asset_document_link" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "asset_decommission_approval_use" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT ON "assets" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("name", "category", "location_zone", "install_date", "warranty_until", "acquisition_value_minor", "useful_life_months", "value_ref_minor", "currency_code", "status", "responsible_staff_id", "vendor_id", "status_changed_at", "decommissioned_at", "decommission_reason", "decommission_council_approval_id", "updated_at") ON "assets" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "asset_activity" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "asset_work_link" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("unlinked_at") ON "asset_work_link" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "asset_document_link" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("unlinked_at") ON "asset_document_link" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "asset_decommission_approval_use" TO gestiaph_app;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "asset_activity_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'asset_activity is append-only';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "asset_activity_no_update" BEFORE UPDATE OR DELETE ON "asset_activity"
  FOR EACH ROW EXECUTE FUNCTION "asset_activity_append_only"();--> statement-breakpoint
-- M23 L6 / RN-3: `decommissioned` is terminal for every role. The application refuses it too (409), but the database
-- refuses a status edit that leaves it, so no direct SQL can bring a decommissioned asset back into service.
CREATE OR REPLACE FUNCTION "assets_decommissioned_is_terminal"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'decommissioned' AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'asset % is decommissioned: status is terminal', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "assets_decommissioned_terminal" BEFORE UPDATE OF "status" ON "assets"
  FOR EACH ROW EXECUTE FUNCTION "assets_decommissioned_is_terminal"();--> statement-breakpoint
-- Country package for CO (M23 §8). `asset.package` is the presence marker the application checks before it accepts an
-- asset for a country (422 JURISDICTION_RULE_MISSING). Currency comes from this row, never from code (RN-6).
-- Legal values are not invented: decommission approval and inspection requirements stay PENDENTE-ASESOR (Q-4, Q-5).
-- Accounting depreciation is owned by M13 (D-5): its row only points there. [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]
INSERT INTO "jurisdiction_rule" ("country_code", "rule_key", "rule_value", "source_ref", "valid_from") VALUES
  ('CO', 'asset.package', '{"package":"CO","locale":"es-CO","timeZone":"America/Bogota","currency":"COP","legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'docs/specs/modulos/M23-patrimonio.md §8.1, §8.2; Ley 675/2001 basis PENDENTE-ASESOR (Q-5)', '2026-12-10'),
  ('CO', 'asset.decommission_approval', '{"councilConfirmation":"optional_recorded","legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'M23 D-3 (council confirmation optional, recorded); Q-5 PENDENTE-ASESOR', '2026-12-10'),
  ('CO', 'asset.inspection', '{"minimumIntervalMonths":null,"legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'M23 Q-4: PENDENTE-ASESOR', '2026-12-10'),
  ('CO', 'asset.depreciation', '{"owner":"M13","computedInPatrimonio":false,"legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'M23 D-5: depreciation and accounting entry belong to M13 (Q-3 PENDENTE-ASESOR)', '2026-12-10')
ON CONFLICT DO NOTHING;
