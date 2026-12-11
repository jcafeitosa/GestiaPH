CREATE TABLE "wifi_event_credential" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"reservation_id" uuid NOT NULL,
	"booker_user_id" text NOT NULL,
	"source_event_id" uuid NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"password_enc" text NOT NULL,
	"max_guests" integer NOT NULL,
	"valid_from" timestamp with time zone NOT NULL,
	"valid_until" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"rotated_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "wifi_event_credential_username_unique" UNIQUE("coproperty_id","username"),
	CONSTRAINT "wifi_event_credential_reservation_unique" UNIQUE("coproperty_id","reservation_id"),
	CONSTRAINT "wifi_event_credential_source_event_unique" UNIQUE("coproperty_id","source_event_id"),
	CONSTRAINT "wifi_event_credential_status_check" CHECK ("wifi_event_credential"."status" in ('active', 'revoked')),
	CONSTRAINT "wifi_event_credential_username_check" CHECK ("wifi_event_credential"."username" ~ '^[a-z0-9._-]{3,32}$'),
	CONSTRAINT "wifi_event_credential_guests_check" CHECK ("wifi_event_credential"."max_guests" between 1 and 5000),
	CONSTRAINT "wifi_event_credential_window_check" CHECK ("wifi_event_credential"."valid_until" > "wifi_event_credential"."valid_from")
);
--> statement-breakpoint
ALTER TABLE "wifi_event_credential" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "wifi_event_credential" ADD CONSTRAINT "wifi_event_credential_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wifi_event_credential" ADD CONSTRAINT "wifi_event_credential_booker_user_id_user_id_fk" FOREIGN KEY ("booker_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "wifi_event_credential_tenant_isolation" ON "wifi_event_credential" AS PERMISSIVE FOR ALL TO public USING ("wifi_event_credential"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("wifi_event_credential"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "wifi_event_credential" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "wifi_event_credential" TO gestiaph_app;
