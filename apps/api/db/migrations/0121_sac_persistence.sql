-- M33 SAC persistence (0121): ticket status vocabulary, ticket ownership and SLA fields, the append-only ticket history,
-- the SLA policy and the escalation category catalogue.
-- Status values and transitions come from apps/api/src/modules/operations/sac-policy.ts (SAC_STATUSES, checkSacTransition).
-- Existing rows are mapped (open -> nuevo, escalated -> escalado). Migrations run as the table owner; the mapping relies on
-- that owner seeing the rows (superuser or BYPASSRLS, as in 0018). If it cannot see them, the CHECK below fails loudly.

ALTER TABLE "sac_ticket" DROP CONSTRAINT "sac_ticket_status_check";--> statement-breakpoint
UPDATE "sac_ticket" SET "status" = CASE "status" WHEN 'open' THEN 'nuevo' WHEN 'escalated' THEN 'escalado' ELSE "status" END;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD CONSTRAINT "sac_ticket_status_check" CHECK ("sac_ticket"."status" in ('nuevo', 'en_proceso', 'pendiente_cliente', 'escalado', 'resuelto', 'cerrado'));--> statement-breakpoint
-- Tier moves up by escalation (RN-3, RN-4): L2 -> L1 -> L0. The ticket keeps its id; only tier and status move.
ALTER TABLE "sac_ticket" DROP CONSTRAINT "sac_ticket_tier_check";--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD CONSTRAINT "sac_ticket_tier_check" CHECK ("sac_ticket"."tier" in ('L0', 'L1', 'L2'));--> statement-breakpoint
-- Ownership and SLA fields (sac-policy.ts: SlaPolicy, computeSlaDeadlines, isSlaBreached). Priority is P0 to P3 (the
-- COO SLA matrix, docs/ops/matriz-sla-canonica.md section 1). It is set by agents only (canSetPriority).
-- Deadlines come from sac_sla_policy at open, priority change and escalation (store.ts); NULL means no target applies.
ALTER TABLE "sac_ticket" ADD COLUMN "priority" text;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD CONSTRAINT "sac_ticket_priority_check" CHECK ("sac_ticket"."priority" is null or "sac_ticket"."priority" in ('P0', 'P1', 'P2', 'P3'));--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "requester_user_id" text;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "assignee_user_id" text;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "opened_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "first_response_due_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "resolution_due_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "first_responded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "resolved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "closed_at" timestamp with time zone;--> statement-breakpoint
-- Append-only history of one ticket (RN-4, spec section 5). seq orders the rows; the trigger below rejects UPDATE and DELETE.
-- tier_from and tier_to are set by escalation only (RN-4: the origin tier stays in the history).
CREATE TABLE "sac_ticket_event" (
	"seq" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
	"coproperty_id" uuid NOT NULL,
	"ticket_id" text NOT NULL,
	"action" text NOT NULL,
	"from_status" text,
	"to_status" text,
	"tier_from" text,
	"tier_to" text,
	"actor_user_id" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sac_ticket_event_action_check" CHECK ("sac_ticket_event"."action" in ('open', 'status', 'assign', 'comment', 'priority', 'escalate'))
);--> statement-breakpoint
ALTER TABLE "sac_ticket_event" ADD CONSTRAINT "sac_ticket_event_ticket_fk" FOREIGN KEY ("coproperty_id", "ticket_id") REFERENCES "public"."sac_ticket"("coproperty_id", "id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sac_ticket_event_ticket_idx" ON "sac_ticket_event" ("coproperty_id", "ticket_id", "seq");--> statement-breakpoint
ALTER TABLE "sac_ticket_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sac_ticket_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "sac_ticket_event_tenant_isolation" ON "sac_ticket_event" AS PERMISSIVE FOR ALL TO gestiaph_app USING ("sac_ticket_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("sac_ticket_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE OR REPLACE FUNCTION "sac_ticket_event_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'sac_ticket_event is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "sac_ticket_event_append_only" BEFORE UPDATE OR DELETE ON "sac_ticket_event"
  FOR EACH ROW EXECUTE FUNCTION "sac_ticket_event_append_only"();--> statement-breakpoint
-- SLA policy (RN-6, D-4, D-9): one row per tier, priority and country. coproperty_id NULL is the platform default that
-- every tenant reads inside its own transaction (no tenant context, no rows); a coproperty row overrides it for that coproperty only. Only the owner writes the defaults.
-- Values are the COO matrix (docs/ops/matriz-sla-canonica.md section 2), in business minutes unless the calendar is NULL.
-- L1 and L2 rows for P0, P2 and P3 inherit the L0 values, as the matrix says until the administradora configures them.
-- resolution_minutes NULL: no numeric target (L0 P0 is set in the postmortem).
CREATE TABLE "sac_sla_policy" (
	"id" text PRIMARY KEY,
	"coproperty_id" uuid,
	"tier" text NOT NULL,
	"priority" text NOT NULL,
	"country_code" text DEFAULT 'CO' NOT NULL,
	"first_response_minutes" integer NOT NULL,
	"resolution_minutes" integer,
	"calendar" jsonb,
	CONSTRAINT "sac_sla_policy_tier_check" CHECK ("sac_sla_policy"."tier" in ('L0', 'L1', 'L2')),
	CONSTRAINT "sac_sla_policy_priority_check" CHECK ("sac_sla_policy"."priority" in ('P0', 'P1', 'P2', 'P3')),
	CONSTRAINT "sac_sla_policy_minutes_check" CHECK ("sac_sla_policy"."first_response_minutes" >= 0 and ("sac_sla_policy"."resolution_minutes" is null or "sac_sla_policy"."resolution_minutes" >= 0)),
	CONSTRAINT "sac_sla_policy_scope_key" UNIQUE NULLS NOT DISTINCT ("coproperty_id", "tier", "priority", "country_code")
);--> statement-breakpoint
INSERT INTO "sac_sla_policy" ("id", "coproperty_id", "tier", "priority", "country_code", "first_response_minutes", "resolution_minutes", "calendar") VALUES
	('sla-L0-P0', NULL, 'L0', 'P0', 'CO', 15, NULL, NULL),
	('sla-L0-P1', NULL, 'L0', 'P1', 'CO', 60, 480, '{"utcOffsetMinutes": -300, "workingWeekdays": [1, 2, 3, 4, 5], "workdayStartMinute": 480, "workdayEndMinute": 1080, "holidayCountry": "CO"}'),
	('sla-L0-P2', NULL, 'L0', 'P2', 'CO', 240, 1200, '{"utcOffsetMinutes": -300, "workingWeekdays": [1, 2, 3, 4, 5], "workdayStartMinute": 480, "workdayEndMinute": 1080, "holidayCountry": "CO"}'),
	('sla-L0-P3', NULL, 'L0', 'P3', 'CO', 600, 3000, '{"utcOffsetMinutes": -300, "workingWeekdays": [1, 2, 3, 4, 5], "workdayStartMinute": 480, "workdayEndMinute": 1080, "holidayCountry": "CO"}'),
	('sla-L1-P0', NULL, 'L1', 'P0', 'CO', 15, NULL, NULL),
	('sla-L1-P1', NULL, 'L1', 'P1', 'CO', 120, 1440, '{"utcOffsetMinutes": -300, "workingWeekdays": [1, 2, 3, 4, 5], "workdayStartMinute": 480, "workdayEndMinute": 1080, "holidayCountry": "CO"}'),
	('sla-L1-P2', NULL, 'L1', 'P2', 'CO', 240, 1200, '{"utcOffsetMinutes": -300, "workingWeekdays": [1, 2, 3, 4, 5], "workdayStartMinute": 480, "workdayEndMinute": 1080, "holidayCountry": "CO"}'),
	('sla-L1-P3', NULL, 'L1', 'P3', 'CO', 600, 3000, '{"utcOffsetMinutes": -300, "workingWeekdays": [1, 2, 3, 4, 5], "workdayStartMinute": 480, "workdayEndMinute": 1080, "holidayCountry": "CO"}'),
	('sla-L2-P0', NULL, 'L2', 'P0', 'CO', 15, NULL, NULL),
	('sla-L2-P1', NULL, 'L2', 'P1', 'CO', 240, 2880, '{"utcOffsetMinutes": -300, "workingWeekdays": [1, 2, 3, 4, 5], "workdayStartMinute": 480, "workdayEndMinute": 1080, "holidayCountry": "CO"}'),
	('sla-L2-P2', NULL, 'L2', 'P2', 'CO', 240, 1200, '{"utcOffsetMinutes": -300, "workingWeekdays": [1, 2, 3, 4, 5], "workdayStartMinute": 480, "workdayEndMinute": 1080, "holidayCountry": "CO"}'),
	('sla-L2-P3', NULL, 'L2', 'P3', 'CO', 600, 3000, '{"utcOffsetMinutes": -300, "workingWeekdays": [1, 2, 3, 4, 5], "workdayStartMinute": 480, "workdayEndMinute": 1080, "holidayCountry": "CO"}');--> statement-breakpoint
ALTER TABLE "sac_sla_policy" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sac_sla_policy" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "sac_sla_policy_tenant_isolation" ON "sac_sla_policy" AS PERMISSIVE FOR ALL TO gestiaph_app USING (("sac_sla_policy"."coproperty_id" is null and nullif(current_setting('app.coproperty_id', true), '') is not null) or "sac_sla_policy"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("sac_sla_policy"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Escalation catalogue (RN-3, RN-5). escalable_to_l0 is the L1 -> L0 allowlist. Platform defaults have coproperty_id NULL.
-- Only the three product labels named in the spec are seeded; the L2 catalogue is loaded per tenant by operations.
CREATE TABLE "sac_category" (
	"id" text PRIMARY KEY,
	"coproperty_id" uuid,
	"tier" text NOT NULL,
	"key" text NOT NULL,
	"label_key" text NOT NULL,
	"country_code" text DEFAULT 'CO' NOT NULL,
	"escalable_to_l0" boolean DEFAULT false NOT NULL,
	CONSTRAINT "sac_category_tier_check" CHECK ("sac_category"."tier" in ('L0', 'L1', 'L2')),
	CONSTRAINT "sac_category_scope_key" UNIQUE NULLS NOT DISTINCT ("coproperty_id", "tier", "key", "country_code")
);--> statement-breakpoint
INSERT INTO "sac_category" ("id", "coproperty_id", "tier", "key", "label_key", "country_code", "escalable_to_l0") VALUES
	('sacc-L1-error-plataforma', NULL, 'L1', 'error_plataforma', 'sac.category.error_plataforma', 'CO', true),
	('sacc-L1-integracion-dian', NULL, 'L1', 'integracion_dian', 'sac.category.integracion_dian', 'CO', true),
	('sacc-L1-wompi-webhook', NULL, 'L1', 'wompi_webhook', 'sac.category.wompi_webhook', 'CO', true);--> statement-breakpoint
ALTER TABLE "sac_category" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sac_category" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "sac_category_tenant_isolation" ON "sac_category" AS PERMISSIVE FOR ALL TO gestiaph_app USING (("sac_category"."coproperty_id" is null and nullif(current_setting('app.coproperty_id', true), '') is not null) or "sac_category"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("sac_category"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Least privilege for gestiaph_app: tickets are created and read; status, assignee, tier, priority, the deadlines and the
-- status-driven timestamps change (routes: status, assign, priority, escalate). No DELETE. Events are inserted and read, never changed.
-- The SLA policy and the category catalogue are read only: writes come from the owner connection.
GRANT SELECT, INSERT ON "sac_ticket" TO "gestiaph_app";--> statement-breakpoint
GRANT UPDATE ("status", "assignee_user_id", "tier", "priority", "first_response_due_at", "resolution_due_at", "first_responded_at", "resolved_at", "closed_at") ON "sac_ticket" TO "gestiaph_app";--> statement-breakpoint
GRANT SELECT, INSERT ON "sac_ticket_event" TO "gestiaph_app";--> statement-breakpoint
GRANT SELECT ON "sac_sla_policy", "sac_category" TO "gestiaph_app";
