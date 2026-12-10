-- M42 Agent OS core (PR2). Reserved by the CTO as 0093 (when 1798005600000). The main branch ends at 0052, so the
-- journal has an idx gap (53 to 92), the same case as 0056. See docs/programa/migracoes-alocacao.md.
--
-- Tables: agent_mandates, ai_runs, tool_calls, approval_requests, kill_switch. Every table has RLS with FORCE and a
-- policy (tenant tables isolate by coproperty_id; see copropertyIsolation in schema.ts).
--
-- Money: value_limit_minor is the COP minor unit (bigint). cost_micro_usd is micro-USD (bigint, 1e-6 USD).
--
-- Kill switch vocabulary: state is 'active' (M53 "on") or 'released' (M53 "off"). Only active -> released is allowed;
-- engaging again inserts a new row. Releasing requires an approved ApprovalRequest of the same coproperty.
--
-- Append-only and grants:
--   tool_calls: SELECT and INSERT only for gestiaph_app. BEFORE UPDATE OR DELETE and BEFORE TRUNCATE triggers reject
--   every change, also for the owner (as event_store, 0004).
--   ai_runs: INSERT, and UPDATE only of status, cost_micro_usd and ended_at. Trigger applies the transition table
--   ai_run_transition_allowed (the same map as RUN_TRANSITIONS in apps/api/src/modules/ai/state-machine.ts; a test
--   compares both through Postgres). Terminal rows are final.
--   approval_requests: INSERT (pending only), and UPDATE only of status, decided_by_user_id and decided_at. Trigger
--   allows only pending -> approved | rejected | expired; a decided request is immutable.
--   agent_mandates: INSERT, and UPDATE only of status (modules, tools and the value limit do not change; a new mandate
--   replaces the previous one).
--   kill_switch: INSERT (active only), and UPDATE only of state, released_by, released_at and
--   release_approval_request_id. Trigger allows only active -> released, with an approved ApprovalRequest.
--   No table in this migration grants DELETE to gestiaph_app.
--
-- Global kill_switch (coproperty_id null): policy kill_switch_global_read lets every tenant read global rows. Global
-- writes are done only by the gestiaph_platform role (policy kill_switch_platform_write). gestiaph_platform is NOLOGIN
-- and gestiaph_app is not a member, so a tenant request cannot write it. The role is created by
-- infra/postgres/sql/owner-bootstrap.sql (superuser; the owner has no CREATEROLE) and granted to the owner with
-- INHERIT FALSE: the owner must SET ROLE gestiaph_platform to write a global kill switch.
-- A global switch cannot be released yet: releasing needs a cross-tenant approval model (M42 D-3). The CHECK
-- kill_switch_release_check requires coproperty_id for a released row.
--
-- Hashes: lowercase hex sha256 (64 characters). ToolCall hash covers ai_run_id, seq, tool_id, risk_class, input_hash,
-- output_hash and prev_hash (canonical JSON, nextToolCallHash). The first link (seq = 1) has prev_hash NULL.
-- No free text in tool_calls.
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gestiaph_platform') THEN
    RAISE EXCEPTION 'gestiaph_platform missing: run infra/postgres/sql/owner-bootstrap.sql (superuser) before migrating';
  END IF;
END $$;--> statement-breakpoint
CREATE TABLE "agent_mandates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"agent_id" uuid NOT NULL,
	"modules" text[] NOT NULL,
	"tools" text[] NOT NULL,
	"value_limit_minor" bigint NOT NULL,
	"approved_text_ref" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agent_mandates_coproperty_id_id_unique" UNIQUE("coproperty_id","id"),
	CONSTRAINT "agent_mandates_status_check" CHECK ("agent_mandates"."status" in ('active', 'suspended', 'revoked')),
	CONSTRAINT "agent_mandates_value_limit_check" CHECK ("agent_mandates"."value_limit_minor" >= 0)
);
--> statement-breakpoint
ALTER TABLE "agent_mandates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ai_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"mandate_id" uuid NOT NULL,
	"agent_id" uuid NOT NULL,
	"module_code" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"cost_micro_usd" bigint DEFAULT 0 NOT NULL,
	"idempotency_key" text NOT NULL,
	"purpose_code" text NOT NULL,
	"started_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_runs_coproperty_id_id_unique" UNIQUE("coproperty_id","id"),
	CONSTRAINT "ai_runs_idempotency_unique" UNIQUE("coproperty_id","idempotency_key"),
	CONSTRAINT "ai_runs_module_code_check" CHECK ("ai_runs"."module_code" ~ '^[a-z][a-z_]{1,39}$'),
	CONSTRAINT "ai_runs_status_check" CHECK ("ai_runs"."status" in ('queued', 'running', 'awaiting_approval', 'paused', 'completed', 'failed', 'cancelled', 'killed')),
	CONSTRAINT "ai_runs_cost_check" CHECK ("ai_runs"."cost_micro_usd" >= 0),
	CONSTRAINT "ai_runs_purpose_check" CHECK ("ai_runs"."purpose_code" ~ '^[a-z][a-z_]{1,63}$'),
	CONSTRAINT "ai_runs_idempotency_check" CHECK (char_length("ai_runs"."idempotency_key") between 8 and 128),
	CONSTRAINT "ai_runs_ended_only_terminal_check" CHECK ("ai_runs"."ended_at" is null or "ai_runs"."status" in ('completed', 'failed', 'cancelled', 'killed')),
	CONSTRAINT "ai_runs_terminal_has_ended_check" CHECK ("ai_runs"."status" not in ('completed', 'failed', 'cancelled', 'killed') or "ai_runs"."ended_at" is not null)
);
--> statement-breakpoint
ALTER TABLE "ai_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "approval_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"ai_run_id" uuid NOT NULL,
	"tool_call_id" uuid NOT NULL,
	"requested_by_agent_id" uuid NOT NULL,
	"owner_user_id" text NOT NULL,
	"reason_code" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"decided_by_user_id" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approval_requests_coproperty_id_id_unique" UNIQUE("coproperty_id","id"),
	CONSTRAINT "approval_requests_tool_call_unique" UNIQUE("coproperty_id","tool_call_id"),
	CONSTRAINT "approval_requests_reason_code_check" CHECK ("approval_requests"."reason_code" ~ '^[a-z][a-z0-9_]{2,63}$'),
	CONSTRAINT "approval_requests_status_check" CHECK ("approval_requests"."status" in ('pending', 'approved', 'rejected', 'expired')),
	CONSTRAINT "approval_requests_decided_by_check" CHECK (("approval_requests"."decided_by_user_id" is not null) = ("approval_requests"."status" in ('approved', 'rejected'))),
	CONSTRAINT "approval_requests_decided_at_check" CHECK (("approval_requests"."decided_at" is not null) = ("approval_requests"."decided_by_user_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "approval_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kill_switch" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scope" text NOT NULL,
	"coproperty_id" uuid,
	"module_code" text,
	"agent_id" uuid,
	"state" text DEFAULT 'active' NOT NULL,
	"reason_code" text NOT NULL,
	"activated_by" text NOT NULL,
	"activated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"released_by" text,
	"released_at" timestamp with time zone,
	"release_approval_request_id" uuid,
	CONSTRAINT "kill_switch_scope_check" CHECK ("kill_switch"."scope" in ('global', 'tenant', 'module', 'agent')),
	CONSTRAINT "kill_switch_state_check" CHECK ("kill_switch"."state" in ('active', 'released')),
	CONSTRAINT "kill_switch_target_check" CHECK (("kill_switch"."scope" = 'global' and "kill_switch"."coproperty_id" is null and "kill_switch"."module_code" is null and "kill_switch"."agent_id" is null)
        or ("kill_switch"."scope" = 'tenant' and "kill_switch"."coproperty_id" is not null and "kill_switch"."module_code" is null and "kill_switch"."agent_id" is null)
        or ("kill_switch"."scope" = 'module' and "kill_switch"."coproperty_id" is not null and "kill_switch"."module_code" is not null and "kill_switch"."agent_id" is null)
        or ("kill_switch"."scope" = 'agent' and "kill_switch"."coproperty_id" is not null and "kill_switch"."module_code" is null and "kill_switch"."agent_id" is not null)),
	CONSTRAINT "kill_switch_module_code_check" CHECK ("kill_switch"."module_code" is null or "kill_switch"."module_code" ~ '^[a-z][a-z_]{1,39}$'),
	CONSTRAINT "kill_switch_reason_check" CHECK ("kill_switch"."reason_code" ~ '^[a-z][a-z0-9_]{2,63}$'),
	CONSTRAINT "kill_switch_release_check" CHECK (("kill_switch"."state" = 'active' and "kill_switch"."released_at" is null and "kill_switch"."released_by" is null and "kill_switch"."release_approval_request_id" is null)
        or ("kill_switch"."state" = 'released' and "kill_switch"."coproperty_id" is not null and "kill_switch"."released_at" is not null and "kill_switch"."released_by" is not null and "kill_switch"."release_approval_request_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "kill_switch" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "tool_calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"ai_run_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"tool_id" text NOT NULL,
	"risk_class" text NOT NULL,
	"input_hash" text NOT NULL,
	"output_hash" text NOT NULL,
	"prev_hash" text,
	"hash" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tool_calls_coproperty_id_id_unique" UNIQUE("coproperty_id","id"),
	CONSTRAINT "tool_calls_run_seq_unique" UNIQUE("ai_run_id","seq"),
	CONSTRAINT "tool_calls_run_idempotency_unique" UNIQUE("ai_run_id","idempotency_key"),
	CONSTRAINT "tool_calls_seq_check" CHECK ("tool_calls"."seq" >= 1),
	CONSTRAINT "tool_calls_genesis_check" CHECK (("tool_calls"."seq" = 1) = ("tool_calls"."prev_hash" is null)),
	CONSTRAINT "tool_calls_risk_class_check" CHECK ("tool_calls"."risk_class" in ('read', 'draft', 'write', 'escalate')),
	CONSTRAINT "tool_calls_tool_id_check" CHECK (char_length("tool_calls"."tool_id") between 1 and 80 and "tool_calls"."tool_id" ~ '^[a-z][a-z0-9_.]*$'),
	CONSTRAINT "tool_calls_input_hash_check" CHECK ("tool_calls"."input_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "tool_calls_output_hash_check" CHECK ("tool_calls"."output_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "tool_calls_prev_hash_check" CHECK ("tool_calls"."prev_hash" is null or "tool_calls"."prev_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "tool_calls_hash_check" CHECK ("tool_calls"."hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "tool_calls_idempotency_check" CHECK (char_length("tool_calls"."idempotency_key") between 8 and 128)
);
--> statement-breakpoint
ALTER TABLE "tool_calls" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "agent_mandates" ADD CONSTRAINT "agent_mandates_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD CONSTRAINT "ai_runs_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD CONSTRAINT "ai_runs_mandate_fk" FOREIGN KEY ("coproperty_id","mandate_id") REFERENCES "public"."agent_mandates"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_owner_user_id_user_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_decided_by_user_id_user_id_fk" FOREIGN KEY ("decided_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_ai_run_fk" FOREIGN KEY ("coproperty_id","ai_run_id") REFERENCES "public"."ai_runs"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_tool_call_fk" FOREIGN KEY ("coproperty_id","tool_call_id") REFERENCES "public"."tool_calls"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kill_switch" ADD CONSTRAINT "kill_switch_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kill_switch" ADD CONSTRAINT "kill_switch_activated_by_user_id_fk" FOREIGN KEY ("activated_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kill_switch" ADD CONSTRAINT "kill_switch_released_by_user_id_fk" FOREIGN KEY ("released_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kill_switch" ADD CONSTRAINT "kill_switch_release_approval_fk" FOREIGN KEY ("coproperty_id","release_approval_request_id") REFERENCES "public"."approval_requests"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tool_calls" ADD CONSTRAINT "tool_calls_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tool_calls" ADD CONSTRAINT "tool_calls_ai_run_fk" FOREIGN KEY ("coproperty_id","ai_run_id") REFERENCES "public"."ai_runs"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "agent_mandates_active_agent_unique" ON "agent_mandates" USING btree ("agent_id","coproperty_id") WHERE "agent_mandates"."status" = 'active';--> statement-breakpoint
CREATE UNIQUE INDEX "kill_switch_active_target_unique" ON "kill_switch" USING btree ("scope",coalesce("coproperty_id", '00000000-0000-0000-0000-000000000000'::uuid),coalesce("module_code", ''),coalesce("agent_id", '00000000-0000-0000-0000-000000000000'::uuid)) WHERE "kill_switch"."state" = 'active';--> statement-breakpoint
CREATE POLICY "agent_mandates_tenant_isolation" ON "agent_mandates" AS PERMISSIVE FOR ALL TO public USING ("agent_mandates"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("agent_mandates"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "ai_runs_tenant_isolation" ON "ai_runs" AS PERMISSIVE FOR ALL TO public USING ("ai_runs"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("ai_runs"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "approval_requests_tenant_isolation" ON "approval_requests" AS PERMISSIVE FOR ALL TO public USING ("approval_requests"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("approval_requests"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "kill_switch_tenant_isolation" ON "kill_switch" AS PERMISSIVE FOR ALL TO public USING ("kill_switch"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("kill_switch"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "kill_switch_global_read" ON "kill_switch" AS PERMISSIVE FOR SELECT TO public USING ("kill_switch"."scope" = 'global');--> statement-breakpoint
CREATE POLICY "kill_switch_platform_write" ON "kill_switch" AS PERMISSIVE FOR ALL TO "gestiaph_platform" USING ("kill_switch"."scope" = 'global') WITH CHECK ("kill_switch"."scope" = 'global');--> statement-breakpoint
CREATE POLICY "tool_calls_tenant_isolation" ON "tool_calls" AS PERMISSIVE FOR ALL TO public USING ("tool_calls"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("tool_calls"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
ALTER TABLE "agent_mandates" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_runs" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tool_calls" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "approval_requests" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "kill_switch" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- tool_calls: append-only, as event_store (0004). No UPDATE, DELETE or TRUNCATE, not even for the owner.
CREATE OR REPLACE FUNCTION "tool_calls_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'tool_calls is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "tool_calls_append_only" BEFORE UPDATE OR DELETE ON "tool_calls"
  FOR EACH ROW EXECUTE FUNCTION "tool_calls_append_only"();--> statement-breakpoint
CREATE TRIGGER "tool_calls_no_truncate" BEFORE TRUNCATE ON "tool_calls"
  FOR EACH STATEMENT EXECUTE FUNCTION "tool_calls_append_only"();--> statement-breakpoint
-- ai_runs: transition table. Same map as RUN_TRANSITIONS (state-machine.ts); the DB test compares both.
CREATE OR REPLACE FUNCTION "ai_run_transition_allowed"(from_status text, to_status text) RETURNS boolean AS $$
  SELECT CASE from_status
    WHEN 'queued' THEN to_status IN ('running', 'cancelled', 'killed')
    WHEN 'running' THEN to_status IN ('awaiting_approval', 'paused', 'completed', 'failed', 'cancelled', 'killed')
    WHEN 'awaiting_approval' THEN to_status IN ('running', 'cancelled', 'killed')
    WHEN 'paused' THEN to_status IN ('running', 'cancelled', 'killed')
    ELSE false
  END
$$ LANGUAGE sql IMMUTABLE;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "ai_runs_guard_update"() RETURNS trigger AS $$
BEGIN
  IF OLD.status IN ('completed', 'failed', 'cancelled', 'killed') THEN
    RAISE EXCEPTION 'ai_runs: terminal status % is final', OLD.status;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT ai_run_transition_allowed(OLD.status, NEW.status) THEN
    RAISE EXCEPTION 'ai_runs: transition % -> % is not allowed', OLD.status, NEW.status;
  END IF;
  IF (NEW.id, NEW.coproperty_id, NEW.mandate_id, NEW.agent_id, NEW.module_code, NEW.idempotency_key, NEW.purpose_code, NEW.created_at)
     IS DISTINCT FROM (OLD.id, OLD.coproperty_id, OLD.mandate_id, OLD.agent_id, OLD.module_code, OLD.idempotency_key, OLD.purpose_code, OLD.created_at) THEN
    RAISE EXCEPTION 'ai_runs: identity columns are immutable';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "ai_runs_guard_update" BEFORE UPDATE ON "ai_runs"
  FOR EACH ROW EXECUTE FUNCTION "ai_runs_guard_update"();--> statement-breakpoint
-- approval_requests: pending -> approved | rejected | expired only; a decided request is immutable.
CREATE OR REPLACE FUNCTION "approval_requests_guard"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pending' OR NEW.decided_by_user_id IS NOT NULL OR NEW.decided_at IS NOT NULL THEN
      RAISE EXCEPTION 'approval_requests: a request starts pending and undecided';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'approval_requests: a decided request is immutable';
  END IF;
  IF NEW.status NOT IN ('approved', 'rejected', 'expired') THEN
    RAISE EXCEPTION 'approval_requests: pending -> % is not allowed', NEW.status;
  END IF;
  IF (NEW.id, NEW.coproperty_id, NEW.ai_run_id, NEW.tool_call_id, NEW.requested_by_agent_id, NEW.owner_user_id, NEW.reason_code, NEW.due_at, NEW.created_at)
     IS DISTINCT FROM (OLD.id, OLD.coproperty_id, OLD.ai_run_id, OLD.tool_call_id, OLD.requested_by_agent_id, OLD.owner_user_id, OLD.reason_code, OLD.due_at, OLD.created_at) THEN
    RAISE EXCEPTION 'approval_requests: request fields are immutable';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "approval_requests_guard" BEFORE INSERT OR UPDATE ON "approval_requests"
  FOR EACH ROW EXECUTE FUNCTION "approval_requests_guard"();--> statement-breakpoint
-- kill_switch: starts active; active -> released only, and only with an approved ApprovalRequest of the same coproperty.
CREATE OR REPLACE FUNCTION "kill_switch_guard"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.state <> 'active' OR NEW.released_by IS NOT NULL OR NEW.released_at IS NOT NULL
       OR NEW.release_approval_request_id IS NOT NULL THEN
      RAISE EXCEPTION 'kill_switch: a switch starts active; release needs an approved ApprovalRequest';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.state <> 'active' THEN
    RAISE EXCEPTION 'kill_switch: a released switch is final; engage a new row';
  END IF;
  IF NEW.state <> 'released' THEN
    RAISE EXCEPTION 'kill_switch: only active -> released is allowed';
  END IF;
  IF (NEW.id, NEW.scope, NEW.coproperty_id, NEW.module_code, NEW.agent_id, NEW.reason_code, NEW.activated_by, NEW.activated_at)
     IS DISTINCT FROM (OLD.id, OLD.scope, OLD.coproperty_id, OLD.module_code, OLD.agent_id, OLD.reason_code, OLD.activated_by, OLD.activated_at) THEN
    RAISE EXCEPTION 'kill_switch: target and activation fields are immutable';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM approval_requests a
    WHERE a.coproperty_id = NEW.coproperty_id AND a.id = NEW.release_approval_request_id AND a.status = 'approved'
  ) THEN
    RAISE EXCEPTION 'kill_switch: release needs an approved ApprovalRequest of the same coproperty';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "kill_switch_guard" BEFORE INSERT OR UPDATE ON "kill_switch"
  FOR EACH ROW EXECUTE FUNCTION "kill_switch_guard"();--> statement-breakpoint
GRANT SELECT, INSERT ON "agent_mandates" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("status") ON "agent_mandates" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "ai_runs" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("status", "cost_micro_usd", "ended_at") ON "ai_runs" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "tool_calls" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "approval_requests" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("status", "decided_by_user_id", "decided_at") ON "approval_requests" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "kill_switch" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("state", "released_by", "released_at", "release_approval_request_id") ON "kill_switch" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "kill_switch" TO gestiaph_platform;
