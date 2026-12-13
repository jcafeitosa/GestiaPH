CREATE TABLE "ai_budget" (
	"coproperty_id" uuid PRIMARY KEY NOT NULL,
	"daily_token_limit" integer,
	"fraud_risk_daily_token_limit" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_budget_limit_check" CHECK ("ai_budget"."daily_token_limit" is null or "ai_budget"."daily_token_limit" >= 0),
	CONSTRAINT "ai_budget_fraud_risk_limit_check" CHECK ("ai_budget"."fraud_risk_daily_token_limit" is null or "ai_budget"."fraud_risk_daily_token_limit" >= 0)
);
--> statement-breakpoint
ALTER TABLE "ai_budget" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ai_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"actor_user_id" text NOT NULL,
	"purpose" text NOT NULL,
	"model_id" text NOT NULL,
	"status" text NOT NULL,
	"prompt_tokens" integer NOT NULL,
	"completion_tokens" integer NOT NULL,
	"input_hash" char(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_run_coproperty_id_unique" UNIQUE("coproperty_id","id"),
	CONSTRAINT "ai_run_purpose_check" CHECK ("ai_run"."purpose" in ('reply', 'classify', 'summarize', 'portero', 'fraud_risk_assessment')),
	CONSTRAINT "ai_run_status_check" CHECK ("ai_run"."status" in ('completed', 'failed')),
	CONSTRAINT "ai_run_tokens_check" CHECK ("ai_run"."prompt_tokens" >= 0 and "ai_run"."completion_tokens" >= 0)
);
--> statement-breakpoint
ALTER TABLE "ai_run" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ai_tool_call" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"ai_run_id" uuid NOT NULL,
	"tool_name" text NOT NULL,
	"status" text NOT NULL,
	"argument_hash" char(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_tool_call_status_check" CHECK ("ai_tool_call"."status" in ('ok', 'denied', 'error'))
);
--> statement-breakpoint
ALTER TABLE "ai_tool_call" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_tool_call" ADD CONSTRAINT "ai_tool_call_run_fk" FOREIGN KEY ("coproperty_id","ai_run_id") REFERENCES "public"."ai_run"("coproperty_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_run_coproperty_created_idx" ON "ai_run" USING btree ("coproperty_id","created_at");--> statement-breakpoint
CREATE INDEX "ai_tool_call_run_idx" ON "ai_tool_call" USING btree ("coproperty_id","ai_run_id");--> statement-breakpoint
CREATE POLICY "ai_budget_tenant_isolation" ON "ai_budget" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("ai_budget"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("ai_budget"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "ai_run_tenant_isolation" ON "ai_run" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("ai_run"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("ai_run"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "ai_tool_call_tenant_isolation" ON "ai_tool_call" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("ai_tool_call"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("ai_tool_call"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
ALTER TABLE "ai_budget" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_run" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_tool_call" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- Append-only (spec M19 T-13): no UPDATE or DELETE grant for the app role, and a trigger that rejects both for every role.
GRANT SELECT, INSERT, UPDATE ON "ai_budget" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "ai_run", "ai_tool_call" TO gestiaph_app;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "ai_append_only_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'append-only table %: % is not allowed (M19 T-13)', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "ai_run_append_only" BEFORE UPDATE OR DELETE ON "ai_run" FOR EACH ROW EXECUTE FUNCTION "ai_append_only_guard"();--> statement-breakpoint
CREATE TRIGGER "ai_tool_call_append_only" BEFORE UPDATE OR DELETE ON "ai_tool_call" FOR EACH ROW EXECUTE FUNCTION "ai_append_only_guard"();
