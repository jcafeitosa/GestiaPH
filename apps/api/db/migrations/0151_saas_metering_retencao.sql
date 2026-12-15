-- 0151: M60 metering (RF-132 / #404) + M13 retention engine (RF-126 / #398).
--
-- saas_plan / saas_subscription / saas_usage_counter: minimum metering model so
-- platform add-ons are cobráveis. A plan has a recurring price in minor units, a
-- subscription gates consumption, and a counter tracks usage against an optional
-- per-period limit. All amounts are bigint minor units; prices are catalog data,
-- never a hard-coded tariff.
--
-- saas_retention_rule / saas_retention_applied: retention engine. A rule is
-- declared (type + rateBps + sourceRef); no tariff or legal base is hard-coded
-- (M13 RN-16, C-1). Every application is persisted with base, withheld amount
-- and source so it is auditable.
//
// Rule C (#634): every policy is TO gestiaph_app, never public. RLS ENABLE + FORCE.
// This is SQL-only (hand-written triggers/grants are not needed here), so there
-- is no .ts schema-only portion beyond schema.ts; the snapshot is regenerated
-- from schema.ts + this migration in the turno.

CREATE TABLE "saas_plan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"price_minor" bigint NOT NULL,
	"currency" char(3) NOT NULL,
	"interval" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saas_plan_code_coproperty_unique" UNIQUE("coproperty_id","code"),
	CONSTRAINT "saas_plan_price_check" CHECK ("saas_plan"."price_minor" >= 0),
	CONSTRAINT "saas_plan_currency_check" CHECK ("saas_plan"."currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "saas_plan_interval_check" CHECK ("saas_plan"."interval" in ('month', 'year'))
);--> statement-breakpoint
ALTER TABLE "saas_plan" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "saas_plan_tenant_isolation" ON "saas_plan" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("saas_plan"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("saas_plan"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "saas_plan" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "saas_plan" TO gestiaph_app;--> statement-breakpoint
ALTER TABLE "saas_plan" ADD CONSTRAINT "saas_plan_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint

CREATE TABLE "saas_subscription" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"status" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saas_subscription_status_check" CHECK ("saas_subscription"."status" in ('active', 'paused', 'canceled'))
);--> statement-breakpoint
ALTER TABLE "saas_subscription" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "saas_subscription_tenant_isolation" ON "saas_subscription" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("saas_subscription"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("saas_subscription"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "saas_subscription" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "saas_subscription" TO gestiaph_app;--> statement-breakpoint
ALTER TABLE "saas_subscription" ADD CONSTRAINT "saas_subscription_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saas_subscription" ADD CONSTRAINT "saas_subscription_plan_id_saas_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."saas_plan"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint

CREATE TABLE "saas_usage_counter" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"metric" text NOT NULL,
	"period" text NOT NULL,
	"value" bigint DEFAULT '0'::bigint NOT NULL,
	"limit" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saas_usage_counter_unique" UNIQUE("coproperty_id","metric","period"),
	CONSTRAINT "saas_usage_counter_value_check" CHECK ("saas_usage_counter"."value" >= 0),
	CONSTRAINT "saas_usage_counter_limit_check" CHECK ("saas_usage_counter"."limit" is null or "saas_usage_counter"."limit" >= 0)
);--> statement-breakpoint
ALTER TABLE "saas_usage_counter" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "saas_usage_counter_tenant_isolation" ON "saas_usage_counter" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("saas_usage_counter"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("saas_usage_counter"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "saas_usage_counter" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "saas_usage_counter" TO gestiaph_app;--> statement-breakpoint
ALTER TABLE "saas_usage_counter" ADD CONSTRAINT "saas_usage_counter_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint

CREATE TABLE "saas_retention_rule" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"type" text NOT NULL,
	"rate_bps" bigint NOT NULL,
	"source_ref" text NOT NULL,
	"country_code" char(2) NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saas_retention_rule_type_coproperty_unique" UNIQUE("coproperty_id","type"),
	CONSTRAINT "saas_retention_rule_rate_check" CHECK ("saas_retention_rule"."rate_bps" >= 0 AND "saas_retention_rule"."rate_bps" <= 10000),
	CONSTRAINT "saas_retention_rule_source_check" CHECK (length("saas_retention_rule"."source_ref") > 0),
	CONSTRAINT "saas_retention_rule_country_check" CHECK ("saas_retention_rule"."country_code" ~ '^[A-Z]{2}$')
);--> statement-breakpoint
ALTER TABLE "saas_retention_rule" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "saas_retention_rule_tenant_isolation" ON "saas_retention_rule" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("saas_retention_rule"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("saas_retention_rule"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "saas_retention_rule" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "saas_retention_rule" TO gestiaph_app;--> statement-breakpoint
ALTER TABLE "saas_retention_rule" ADD CONSTRAINT "saas_retention_rule_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint

CREATE TABLE "saas_retention_applied" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"retention_rule_id" uuid NOT NULL,
	"base_minor" bigint NOT NULL,
	"withheld_minor" bigint NOT NULL,
	"period" text NOT NULL,
	"reference" text,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saas_retention_applied_base_check" CHECK ("saas_retention_applied"."base_minor" >= 0),
	CONSTRAINT "saas_retention_applied_withheld_check" CHECK ("saas_retention_applied"."withheld_minor" >= 0)
);--> statement-breakpoint
ALTER TABLE "saas_retention_applied" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "saas_retention_applied_tenant_isolation" ON "saas_retention_applied" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("saas_retention_applied"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("saas_retention_applied"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "saas_retention_applied" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT ON "saas_retention_applied" TO gestiaph_app;--> statement-breakpoint
ALTER TABLE "saas_retention_applied" ADD CONSTRAINT "saas_retention_applied_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saas_retention_applied" ADD CONSTRAINT "saas_retention_applied_retention_rule_id_saas_retention_rule_id_fk" FOREIGN KEY ("retention_rule_id") REFERENCES "public"."saas_retention_rule"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "saas_retention_applied_rule_idx" ON "saas_retention_applied" USING btree ("coproperty_id","retention_rule_id","period");
