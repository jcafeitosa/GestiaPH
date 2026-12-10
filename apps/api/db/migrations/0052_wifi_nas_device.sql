CREATE TABLE "wifi_nas_device" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"nas_identifier" text NOT NULL,
	"model" text NOT NULL,
	"api_key_hash" text NOT NULL,
	"api_key_version" integer DEFAULT 1 NOT NULL,
	"radius_secret_enc" text NOT NULL,
	"radius_secret_version" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"rotated_at" timestamp with time zone,
	CONSTRAINT "wifi_nas_device_identifier_unique" UNIQUE("coproperty_id","nas_identifier"),
	CONSTRAINT "wifi_nas_device_model_check" CHECK ("wifi_nas_device"."model" in ('mikrotik', 'unifi')),
	CONSTRAINT "wifi_nas_device_status_check" CHECK ("wifi_nas_device"."status" in ('active', 'disabled')),
	CONSTRAINT "wifi_nas_device_identifier_check" CHECK ("wifi_nas_device"."nas_identifier" ~ '^[A-Za-z0-9._-]{1,64}$')
);
--> statement-breakpoint
ALTER TABLE "wifi_nas_device" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "wifi_nas_device" ADD CONSTRAINT "wifi_nas_device_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "wifi_nas_device_tenant_isolation" ON "wifi_nas_device" AS PERMISSIVE FOR ALL TO public USING ("wifi_nas_device"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("wifi_nas_device"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
ALTER TABLE "wifi_nas_device" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "wifi_nas_device" TO gestiaph_app;
