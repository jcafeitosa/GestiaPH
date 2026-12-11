-- M11 work orders: persistence for work-order-policy.ts and store.ts (D-3, D-6, RN-6, RN-10).
-- Status and assignee already have column-level UPDATE grants (0013 and 0030); this migration adds what is missing:
-- INSERT for creating tasks (D-3), the PQRS link with a per-case uniqueness (RN-10), and the append-only history.

-- 1. PQRS link. Nullable: manual and other tasks have no case. Composite FK to the case of the same coproperty.
ALTER TABLE "work_task" ADD COLUMN "pqrs_id" text;--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_pqrs_fk"
  FOREIGN KEY ("coproperty_id", "pqrs_id") REFERENCES "pqrs"("coproperty_id", "id") ON DELETE restrict;--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_pqrs_link_check"
  CHECK ("pqrs_id" IS NULL OR "source_type" = 'pqrs');--> statement-breakpoint
-- RN-10 backed by the database: at most one task per case under one coproperty.
CREATE UNIQUE INDEX "work_task_pqrs_unique" ON "work_task" ("coproperty_id", "pqrs_id") WHERE "pqrs_id" IS NOT NULL;--> statement-breakpoint

-- 2. Append-only history of work tasks (one row per creation and per status or assignee change).
CREATE TABLE "work_task_event" (
	"seq" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
	"coproperty_id" uuid NOT NULL,
	"work_task_id" text NOT NULL,
	"event_type" text NOT NULL,
	"from_status" text,
	"to_status" text NOT NULL,
	"from_assignee_user_id" text,
	"to_assignee_user_id" text,
	"actor_user_id" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "work_task_event_task_fk" FOREIGN KEY ("coproperty_id", "work_task_id")
		REFERENCES "work_task"("coproperty_id", "id") ON DELETE restrict,
	CONSTRAINT "work_task_event_type_check" CHECK ("event_type" IN ('created', 'status_changed')),
	CONSTRAINT "work_task_event_to_status_check" CHECK ("to_status" IN ('todo', 'in_progress', 'in_review', 'done', 'blocked')),
	CONSTRAINT "work_task_event_from_status_check" CHECK ("from_status" IS NULL OR "from_status" IN ('todo', 'in_progress', 'in_review', 'done', 'blocked'))
);--> statement-breakpoint
ALTER TABLE "work_task_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "work_task_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "work_task_event_tenant_isolation" ON "work_task_event" AS PERMISSIVE FOR ALL TO public
  USING ("work_task_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid)
  WITH CHECK ("work_task_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Append-only: the trigger refuses UPDATE and DELETE for every role, owner included (same pattern as event_store, 0004).
-- TRUNCATE is not row-level, so it is not blocked by the trigger; gestiaph_app does not hold it.
CREATE OR REPLACE FUNCTION "work_task_event_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'work_task_event is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "work_task_event_append_only" BEFORE UPDATE OR DELETE ON "work_task_event"
  FOR EACH ROW EXECUTE FUNCTION "work_task_event_append_only"();--> statement-breakpoint

-- 3. Least privilege for the app role.
-- INSERT creates tasks from PQRS (D-3). Status and assignee updates keep their column grants from 0013 and 0030.
GRANT INSERT ON "work_task" TO "gestiaph_app";--> statement-breakpoint
GRANT SELECT, INSERT ON "work_task_event" TO "gestiaph_app";
