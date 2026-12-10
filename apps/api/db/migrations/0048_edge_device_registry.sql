CREATE TABLE "camera" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"camera_key" text NOT NULL,
	"name" text NOT NULL,
	"location" text,
	"purpose" text NOT NULL,
	"zone_key" text,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "camera_id_coproperty_uq" UNIQUE("id","coproperty_id"),
	CONSTRAINT "camera_purpose_check" CHECK ("camera"."purpose" in ('porteria', 'entrada', 'area_comun', 'perimetro', 'otro'))
);
--> statement-breakpoint
ALTER TABLE "camera" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "edge_device" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"name" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"enrollment_code_hash" text,
	"enrollment_expires_at" timestamp with time zone,
	"cert_fingerprint" text,
	"last_heartbeat_at" timestamp with time zone,
	"health" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "edge_device_id_coproperty_uq" UNIQUE("id","coproperty_id"),
	CONSTRAINT "edge_device_status_check" CHECK ("edge_device"."status" in ('pending', 'enrolled', 'disabled'))
);
--> statement-breakpoint
ALTER TABLE "edge_device" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "edge_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"camera_id" uuid,
	"event_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"label" text NOT NULL,
	"score" numeric(4, 3) NOT NULL,
	"plate_hash" text,
	"snapshot_ref" text,
	"occurred_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "edge_event_kind_check" CHECK ("edge_event"."kind" in ('person', 'vehicle', 'lpr', 'perimeter', 'other')),
	CONSTRAINT "edge_event_score_check" CHECK ("edge_event"."score" >= 0 and "edge_event"."score" <= 1)
);
--> statement-breakpoint
ALTER TABLE "edge_event" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "camera" ADD CONSTRAINT "camera_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "camera" ADD CONSTRAINT "camera_device_id_edge_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."edge_device"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "camera" ADD CONSTRAINT "camera_device_same_coproperty_fk" FOREIGN KEY ("device_id","coproperty_id") REFERENCES "public"."edge_device"("id","coproperty_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "edge_device" ADD CONSTRAINT "edge_device_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "edge_event" ADD CONSTRAINT "edge_event_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "edge_event" ADD CONSTRAINT "edge_event_device_id_edge_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."edge_device"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "edge_event" ADD CONSTRAINT "edge_event_camera_id_camera_id_fk" FOREIGN KEY ("camera_id") REFERENCES "public"."camera"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "edge_event" ADD CONSTRAINT "edge_event_device_same_coproperty_fk" FOREIGN KEY ("device_id","coproperty_id") REFERENCES "public"."edge_device"("id","coproperty_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "edge_event" ADD CONSTRAINT "edge_event_camera_same_coproperty_fk" FOREIGN KEY ("camera_id","coproperty_id") REFERENCES "public"."camera"("id","coproperty_id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "camera_device_key_uq" ON "camera" USING btree ("device_id","camera_key");
--> statement-breakpoint
CREATE INDEX "camera_coproperty_idx" ON "camera" USING btree ("coproperty_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "edge_device_coproperty_name_uq" ON "edge_device" USING btree ("coproperty_id","name");
--> statement-breakpoint
CREATE UNIQUE INDEX "edge_device_cert_fingerprint_uq" ON "edge_device" USING btree ("cert_fingerprint");
--> statement-breakpoint
CREATE UNIQUE INDEX "edge_event_coproperty_event_uq" ON "edge_event" USING btree ("coproperty_id","event_id");
--> statement-breakpoint
CREATE INDEX "edge_event_coproperty_occurred_idx" ON "edge_event" USING btree ("coproperty_id","occurred_at");
--> statement-breakpoint
CREATE POLICY "camera_tenant_isolation" ON "camera" AS PERMISSIVE FOR ALL TO public USING ("camera"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("camera"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "edge_device_tenant_isolation" ON "edge_device" AS PERMISSIVE FOR ALL TO public USING ("edge_device"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("edge_device"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "edge_event_tenant_isolation" ON "edge_event" AS PERMISSIVE FOR ALL TO public USING ("edge_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("edge_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "edge_device", "camera", "edge_event" TO gestiaph_app;
--> statement-breakpoint
ALTER TABLE "camera" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "edge_device" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "edge_event" FORCE ROW LEVEL SECURITY;
