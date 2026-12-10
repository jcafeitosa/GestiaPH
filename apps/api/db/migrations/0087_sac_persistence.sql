-- M33 SAC persistence: ticket status vocabulary, ticket ownership and SLA fields, and the append-only ticket history.
-- Status values and transitions come from apps/api/src/modules/operations/sac-policy.ts (SAC_STATUSES, checkSacTransition).
-- Existing rows are mapped (open -> nuevo, escalated -> escalado). Migrations run as the table owner; the mapping relies on
-- that owner seeing the rows (superuser or BYPASSRLS, as in 0018). If it cannot see them, the CHECK below fails loudly.

ALTER TABLE "sac_ticket" DROP CONSTRAINT "sac_ticket_status_check";--> statement-breakpoint
UPDATE "sac_ticket" SET "status" = CASE "status" WHEN 'open' THEN 'nuevo' WHEN 'escalated' THEN 'escalado' ELSE "status" END;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD CONSTRAINT "sac_ticket_status_check" CHECK ("sac_ticket"."status" in ('nuevo', 'en_proceso', 'pendiente_cliente', 'escalado', 'resuelto', 'cerrado'));--> statement-breakpoint
-- Ownership and SLA fields (sac-policy.ts: SlaPolicy, computeSlaDeadlines, isSlaBreached). Deadlines stay NULL until the
-- sac_sla_policy source exists; no column default guesses a policy. priority is set by agents only (canSetPriority).
ALTER TABLE "sac_ticket" ADD COLUMN "priority" text;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD CONSTRAINT "sac_ticket_priority_check" CHECK ("sac_ticket"."priority" is null or "sac_ticket"."priority" in ('P1', 'P2', 'P3', 'P4'));--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "requester_user_id" text;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "assignee_user_id" text;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "opened_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "first_response_due_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "resolution_due_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "first_responded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "resolved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD COLUMN "closed_at" timestamp with time zone;--> statement-breakpoint
-- Append-only history of one ticket (RN-4, spec section 5). seq orders the rows; the trigger below rejects UPDATE and DELETE.
CREATE TABLE "sac_ticket_event" (
	"seq" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
	"coproperty_id" uuid NOT NULL,
	"ticket_id" text NOT NULL,
	"action" text NOT NULL,
	"from_status" text,
	"to_status" text,
	"actor_user_id" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sac_ticket_event_action_check" CHECK ("sac_ticket_event"."action" in ('open', 'status', 'assign', 'comment'))
);--> statement-breakpoint
ALTER TABLE "sac_ticket_event" ADD CONSTRAINT "sac_ticket_event_ticket_fk" FOREIGN KEY ("coproperty_id", "ticket_id") REFERENCES "public"."sac_ticket"("coproperty_id", "id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sac_ticket_event_ticket_idx" ON "sac_ticket_event" ("coproperty_id", "ticket_id", "seq");--> statement-breakpoint
ALTER TABLE "sac_ticket_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sac_ticket_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "sac_ticket_event_tenant_isolation" ON "sac_ticket_event" AS PERMISSIVE FOR ALL TO public USING ("sac_ticket_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("sac_ticket_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE OR REPLACE FUNCTION "sac_ticket_event_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'sac_ticket_event is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "sac_ticket_event_append_only" BEFORE UPDATE OR DELETE ON "sac_ticket_event"
  FOR EACH ROW EXECUTE FUNCTION "sac_ticket_event_append_only"();--> statement-breakpoint
-- Least privilege for gestiaph_app: tickets are created and read; only status, assignee and the status-driven timestamps change.
-- No DELETE. Events are inserted and read, never changed.
GRANT SELECT, INSERT ON "sac_ticket" TO "gestiaph_app";--> statement-breakpoint
GRANT UPDATE ("status", "assignee_user_id", "first_responded_at", "resolved_at", "closed_at") ON "sac_ticket" TO "gestiaph_app";--> statement-breakpoint
GRANT SELECT, INSERT ON "sac_ticket_event" TO "gestiaph_app";
