-- M11 work orders: persistence for work-order-policy.ts and store.ts (D-3, D-6, RN-6, RN-10).
-- Status and assignee already have column-level UPDATE grants (0013 and 0030); this migration adds what is missing:
-- INSERT for creating tasks (D-3), the PQRS link with a per-case uniqueness (RN-10), and the append-only history.
CREATE TABLE "work_task_event" (
	"seq" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "work_task_event_seq_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"coproperty_id" uuid NOT NULL,
	"work_task_id" text NOT NULL,
	"event_type" text NOT NULL,
	"from_status" text,
	"to_status" text NOT NULL,
	"from_assignee_user_id" text,
	"to_assignee_user_id" text,
	"actor_user_id" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "work_task_event_type_check" CHECK ("work_task_event"."event_type" in ('created', 'status_changed')),
	CONSTRAINT "work_task_event_to_status_check" CHECK ("work_task_event"."to_status" in ('todo', 'in_progress', 'in_review', 'done', 'blocked')),
	CONSTRAINT "work_task_event_from_status_check" CHECK ("work_task_event"."from_status" is null or "work_task_event"."from_status" in ('todo', 'in_progress', 'in_review', 'done', 'blocked'))
);
--> statement-breakpoint
ALTER TABLE "work_task_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "work_task_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "work_task" ADD COLUMN "pqrs_id" text;--> statement-breakpoint
ALTER TABLE "work_task_event" ADD CONSTRAINT "work_task_event_task_fk" FOREIGN KEY ("coproperty_id","work_task_id") REFERENCES "public"."work_task"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_pqrs_fk" FOREIGN KEY ("coproperty_id","pqrs_id") REFERENCES "public"."pqrs"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "work_task_pqrs_unique" ON "work_task" USING btree ("coproperty_id","pqrs_id") WHERE "work_task"."pqrs_id" is not null;--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_pqrs_link_check" CHECK ("work_task"."pqrs_id" is null or "work_task"."source_type" = 'pqrs');--> statement-breakpoint
CREATE POLICY "work_task_event_tenant_isolation" ON "work_task_event" AS PERMISSIVE FOR ALL TO public USING ("work_task_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("work_task_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
-- Append-only: the trigger refuses UPDATE and DELETE for every role, owner included (same pattern as event_store, 0004).
-- TRUNCATE is not row-level, so it is not blocked by the trigger; gestiaph_app does not hold it.
CREATE OR REPLACE FUNCTION "work_task_event_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'work_task_event is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "work_task_event_append_only" BEFORE UPDATE OR DELETE ON "work_task_event"
  FOR EACH ROW EXECUTE FUNCTION "work_task_event_append_only"();--> statement-breakpoint
-- Least privilege for the app role. Status and assignee column grants remain from 0013 and 0030.
GRANT INSERT ON "work_task" TO "gestiaph_app";--> statement-breakpoint
GRANT SELECT, INSERT ON "work_task_event" TO "gestiaph_app";