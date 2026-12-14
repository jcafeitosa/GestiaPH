-- M11/M7 (#867): an open work task that blocks a common area carries its window on work_task
-- (area_id + starts_at/ends_at, always set or cleared together) and owns one
-- reservation_blackout row with source='work_order' (work_task_id links it; deleting the task
-- cascades the row). The task lifecycle writes/removes that row in the same transaction, so
-- planners never see a stale block. work_task UPDATE stays column-scoped (0013/0030 pattern).
ALTER TABLE "reservation_blackout" ADD COLUMN "work_task_id" text;--> statement-breakpoint
ALTER TABLE "work_task" ADD COLUMN "area_id" text;--> statement-breakpoint
ALTER TABLE "work_task" ADD COLUMN "starts_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "work_task" ADD COLUMN "ends_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reservation_blackout" ADD CONSTRAINT "reservation_blackout_work_task_fk" FOREIGN KEY ("coproperty_id","work_task_id") REFERENCES "public"."work_task"("coproperty_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_area_fk" FOREIGN KEY ("coproperty_id","area_id") REFERENCES "public"."common_area"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reservation_blackout_work_order_unique" ON "reservation_blackout" USING btree ("coproperty_id","work_task_id") WHERE "reservation_blackout"."work_task_id" is not null;--> statement-breakpoint
ALTER TABLE "reservation_blackout" ADD CONSTRAINT "reservation_blackout_work_order_link_check" CHECK (("reservation_blackout"."source" = 'work_order') = ("reservation_blackout"."work_task_id" is not null));--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_window_check" CHECK (("work_task"."area_id" is null) = ("work_task"."starts_at" is null) and ("work_task"."starts_at" is null) = ("work_task"."ends_at" is null));--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_window_range_check" CHECK ("work_task"."starts_at" is null or "work_task"."ends_at" > "work_task"."starts_at");
GRANT UPDATE ("area_id", "starts_at", "ends_at") ON "work_task" TO "gestiaph_app";