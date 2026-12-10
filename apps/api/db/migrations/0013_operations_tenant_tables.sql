-- Operaciones (M5, M7, M11, M21): fixture arrays moved to Postgres, scoped by coproperty_id with RLS.
-- Text ids keep the fixture format; primary key (coproperty_id, id). No FK on coproperty_id, same as approval_vote:
-- dev auth takes copropertyId from the dev store. Generated ids come from sequences; the dev fixture row takes 001.
CREATE SEQUENCE "pqrs_id_seq" START WITH 2;--> statement-breakpoint
CREATE SEQUENCE "reservation_id_seq" START WITH 2;--> statement-breakpoint
CREATE SEQUENCE "security_incident_id_seq" START WITH 2;--> statement-breakpoint
CREATE TABLE "obligation" (
	"id" text NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"title" text NOT NULL,
	"due_date" date NOT NULL,
	"area" text NOT NULL,
	"council_signature_required" boolean NOT NULL,
	CONSTRAINT "obligation_pkey" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "obligation_area_check" CHECK ("obligation"."area" in ('SST', 'DIAN', 'SEGURO', 'ASCENSOR', 'LEGAL'))
);--> statement-breakpoint
CREATE TABLE "pqrs" (
	"id" text DEFAULT 'pqrs-' || lpad(nextval('pqrs_id_seq')::text, 3, '0') NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"subject" text NOT NULL,
	"type_code" text NOT NULL,
	"routed_to" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pqrs_pkey" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "pqrs_routed_to_check" CHECK ("pqrs"."routed_to" in ('M5', 'M11', 'M21', 'M25', 'M33')),
	CONSTRAINT "pqrs_status_check" CHECK ("pqrs"."status" in ('open', 'in_progress', 'closed'))
);--> statement-breakpoint
CREATE TABLE "common_area" (
	"id" text NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"name" text NOT NULL,
	"max_occupancy" integer NOT NULL,
	"approval_mode" text NOT NULL,
	CONSTRAINT "common_area_pkey" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "common_area_approval_mode_check" CHECK ("common_area"."approval_mode" in ('auto', 'manual'))
);--> statement-breakpoint
CREATE TABLE "reservation" (
	"id" text DEFAULT 'res-' || lpad(nextval('reservation_id_seq')::text, 3, '0') NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"area_id" text NOT NULL,
	"unit_id" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"guest_count" integer NOT NULL,
	"status" text NOT NULL,
	CONSTRAINT "reservation_pkey" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "reservation_range_check" CHECK ("reservation"."starts_at" < "reservation"."ends_at"),
	CONSTRAINT "reservation_status_check" CHECK ("reservation"."status" in ('pending', 'confirmed', 'rejected', 'cancelled'))
);--> statement-breakpoint
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_area_fk" FOREIGN KEY ("coproperty_id","area_id") REFERENCES "common_area"("coproperty_id","id") ON DELETE cascade;--> statement-breakpoint
CREATE INDEX "reservation_area_idx" ON "reservation" ("coproperty_id","area_id");--> statement-breakpoint
CREATE TABLE "work_task" (
	"id" text NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"title" text NOT NULL,
	"status" text NOT NULL,
	"priority" text NOT NULL,
	"source_type" text NOT NULL,
	"source_id" text,
	"due_at" timestamp with time zone,
	CONSTRAINT "work_task_pkey" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "work_task_status_check" CHECK ("work_task"."status" in ('todo', 'in_progress', 'in_review', 'done', 'blocked')),
	CONSTRAINT "work_task_priority_check" CHECK ("work_task"."priority" in ('routine', 'high', 'emergency')),
	CONSTRAINT "work_task_source_type_check" CHECK ("work_task"."source_type" in ('manual', 'pqrs', 'mqtt', 'inspection', 'preventive_plan'))
);--> statement-breakpoint
CREATE TABLE "security_incident" (
	"id" text DEFAULT 'inc-' || lpad(nextval('security_incident_id_seq')::text, 3, '0') NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"severity" text NOT NULL,
	"summary" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "security_incident_pkey" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "security_incident_kind_check" CHECK ("security_incident"."kind" in ('novedad', 'incidente', 'hallazgo', 'entrega_turno')),
	CONSTRAINT "security_incident_severity_check" CHECK ("security_incident"."severity" in ('low', 'medium', 'high', 'critical')),
	CONSTRAINT "security_incident_status_check" CHECK ("security_incident"."status" in ('radicado', 'en_investigacion', 'en_tramite', 'cerrado', 'archivado'))
);--> statement-breakpoint
CREATE TABLE "sac_ticket" (
	"id" text NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"tier" text NOT NULL,
	"subject" text NOT NULL,
	"status" text NOT NULL,
	CONSTRAINT "sac_ticket_pkey" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "sac_ticket_tier_check" CHECK ("sac_ticket"."tier" in ('L2')),
	CONSTRAINT "sac_ticket_status_check" CHECK ("sac_ticket"."status" in ('open', 'escalated'))
);--> statement-breakpoint
CREATE TABLE "visitor_log" (
	"id" text NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"visitor_name" text NOT NULL,
	"checked_in_at" timestamp with time zone NOT NULL,
	CONSTRAINT "visitor_log_pkey" PRIMARY KEY("coproperty_id","id")
);--> statement-breakpoint
CREATE TABLE "parcel" (
	"id" text NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"recipient_unit" text NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	CONSTRAINT "parcel_pkey" PRIMARY KEY("coproperty_id","id")
);--> statement-breakpoint
ALTER TABLE "obligation" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pqrs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "common_area" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "reservation" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "work_task" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "security_incident" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sac_ticket" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "visitor_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "parcel" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "obligation_tenant_isolation" ON "obligation" AS PERMISSIVE FOR ALL TO public USING ("obligation"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("obligation"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "pqrs_tenant_isolation" ON "pqrs" AS PERMISSIVE FOR ALL TO public USING ("pqrs"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("pqrs"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "common_area_tenant_isolation" ON "common_area" AS PERMISSIVE FOR ALL TO public USING ("common_area"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("common_area"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "reservation_tenant_isolation" ON "reservation" AS PERMISSIVE FOR ALL TO public USING ("reservation"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("reservation"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "work_task_tenant_isolation" ON "work_task" AS PERMISSIVE FOR ALL TO public USING ("work_task"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("work_task"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "security_incident_tenant_isolation" ON "security_incident" AS PERMISSIVE FOR ALL TO public USING ("security_incident"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("security_incident"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "sac_ticket_tenant_isolation" ON "sac_ticket" AS PERMISSIVE FOR ALL TO public USING ("sac_ticket"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("sac_ticket"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "visitor_log_tenant_isolation" ON "visitor_log" AS PERMISSIVE FOR ALL TO public USING ("visitor_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("visitor_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "parcel_tenant_isolation" ON "parcel" AS PERMISSIVE FOR ALL TO public USING ("parcel"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("parcel"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Least privilege for the app role: the handlers read the catalogue tables, insert generated rows, and change only work_task.status.
GRANT SELECT ON "obligation", "common_area", "sac_ticket", "visitor_log", "parcel" TO "gestiaph_app";--> statement-breakpoint
GRANT SELECT, INSERT ON "pqrs", "reservation", "security_incident" TO "gestiaph_app";--> statement-breakpoint
GRANT SELECT ON "work_task" TO "gestiaph_app";--> statement-breakpoint
GRANT UPDATE ("status") ON "work_task" TO "gestiaph_app";--> statement-breakpoint
GRANT USAGE ON SEQUENCE "pqrs_id_seq", "reservation_id_seq", "security_incident_id_seq" TO "gestiaph_app";
