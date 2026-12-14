-- M11/M7 (#867): an active work order with an area window writes a reservation_blackout row with
-- source='work_order' (RN-7, US-6), so creating or confirming a reservation inside the window is
-- refused; concluding the order removes the row. work_task gains the atomic triple (area_id,
-- starts_at, ends_at): all null means the order blocks no reservation (work_task_area_window_check).
-- reservation_blackout.work_task_id links the row to its order: the source-link check keeps admin
-- rows unlinked and work_order rows always linked, and the partial unique index allows at most one
-- work-order blackout per task. Regra C: no new policy in this turn -- the existing
-- reservation_blackout_tenant_isolation and work_task_tenant_isolation policies (TO gestiaph_app,
-- migration 0130/0013) already cover the new columns and rows; the only grants added are the column
-- UPDATE on work_task that PATCH /v1/workforce/tasks needs to set the triple and the column UPDATE
-- on reservation_blackout that the work-order sync needs to move an existing row (least privilege,
-- same pattern as migrations 0013/0030; 0130 granted no UPDATE there). The snapshot is the
-- drizzle-kit snapshot of schema.ts.
ALTER TABLE "reservation_blackout" ADD COLUMN "work_task_id" text;--> statement-breakpoint
ALTER TABLE "work_task" ADD COLUMN "area_id" text;--> statement-breakpoint
ALTER TABLE "work_task" ADD COLUMN "starts_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "work_task" ADD COLUMN "ends_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reservation_blackout" ADD CONSTRAINT "reservation_blackout_work_task_fk" FOREIGN KEY ("coproperty_id","work_task_id") REFERENCES "public"."work_task"("coproperty_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_area_fk" FOREIGN KEY ("coproperty_id","area_id") REFERENCES "public"."common_area"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reservation_blackout_work_task_unique" ON "reservation_blackout" USING btree ("coproperty_id","work_task_id") WHERE "reservation_blackout"."work_task_id" is not null;--> statement-breakpoint
ALTER TABLE "reservation_blackout" ADD CONSTRAINT "reservation_blackout_source_link_check" CHECK (("reservation_blackout"."source" = 'admin' and "reservation_blackout"."work_task_id" is null) or ("reservation_blackout"."source" = 'work_order' and "reservation_blackout"."work_task_id" is not null));--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_area_window_check" CHECK (("work_task"."area_id" is null and "work_task"."starts_at" is null and "work_task"."ends_at" is null) or ("work_task"."area_id" is not null and "work_task"."starts_at" is not null and "work_task"."ends_at" is not null and "work_task"."starts_at" < "work_task"."ends_at"));--> statement-breakpoint
GRANT UPDATE ("area_id", "starts_at", "ends_at") ON "work_task" TO "gestiaph_app";--> statement-breakpoint
GRANT UPDATE ("area_id", "starts_at", "ends_at", "reason") ON "reservation_blackout" TO "gestiaph_app";
