-- M11/M7 work-order blackout link (issue #867; spec M7 US-6/RN-7, M11 D-12): a work order may now
-- carry the common area and window it blocks (work_task.area_id/starts_at/ends_at, all null or all
-- set, starts before ends). While the order is open, store.ts mirrors that window into
-- reservation_blackout as one source='work_order' row linked by work_task_id (partial unique index,
-- FK cascade); done, unscheduled or expired orders have no row. No new policy: reservation_blackout
-- keeps its 0130 tenant policy and SELECT/INSERT/DELETE grants (the sync is delete-then-insert),
-- and work_task already carries its tenant policy from migration 0030/0105. The schedule columns
-- get their own column-level UPDATE grant for gestiaph_app (0013/0030 pattern), without which the
-- tenant transaction (SET LOCAL ROLE gestiaph_app) could not persist a schedule change.
-- The snapshot of this migration is the drizzle-kit snapshot of the whole schema.ts (queue rule 3);
-- the statements below are exactly this turn's changes.
ALTER TABLE "reservation_blackout" ADD COLUMN "work_task_id" text;--> statement-breakpoint
ALTER TABLE "work_task" ADD COLUMN "area_id" text;--> statement-breakpoint
ALTER TABLE "work_task" ADD COLUMN "starts_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "work_task" ADD COLUMN "ends_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reservation_blackout" ADD CONSTRAINT "reservation_blackout_work_task_fk" FOREIGN KEY ("coproperty_id","work_task_id") REFERENCES "public"."work_task"("coproperty_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_area_fk" FOREIGN KEY ("coproperty_id","area_id") REFERENCES "public"."common_area"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reservation_blackout_work_order_unique" ON "reservation_blackout" USING btree ("coproperty_id","work_task_id") WHERE "reservation_blackout"."work_task_id" is not null;--> statement-breakpoint
CREATE INDEX "work_task_area_idx" ON "work_task" USING btree ("coproperty_id","area_id");--> statement-breakpoint
ALTER TABLE "reservation_blackout" ADD CONSTRAINT "reservation_blackout_source_work_task_check" CHECK (("reservation_blackout"."source" = 'work_order') = ("reservation_blackout"."work_task_id" is not null));--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_schedule_check" CHECK (("work_task"."area_id" is null) = ("work_task"."starts_at" is null) and ("work_task"."starts_at" is null) = ("work_task"."ends_at" is null));--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_schedule_range_check" CHECK ("work_task"."starts_at" is null or "work_task"."ends_at" is null or "work_task"."ends_at" > "work_task"."starts_at");--> statement-breakpoint
-- work_task grants are per column (0013 UPDATE(status), 0030 UPDATE(assignee_user_id)): the
-- schedule columns get their own UPDATE grant, matching the sync in store.ts.
GRANT UPDATE ("area_id", "starts_at", "ends_at") ON "work_task" TO "gestiaph_app";