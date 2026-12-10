CREATE TABLE "wifi_credential" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"hash_version" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"rotated_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "wifi_credential_username_unique" UNIQUE("coproperty_id","username"),
	CONSTRAINT "wifi_credential_status_check" CHECK ("wifi_credential"."status" in ('active', 'revoked')),
	CONSTRAINT "wifi_credential_username_check" CHECK ("wifi_credential"."username" ~ '^[a-z0-9._-]{3,32}$'),
	CONSTRAINT "wifi_credential_hash_check" CHECK (char_length("wifi_credential"."password_hash") between 20 and 200)
);
--> statement-breakpoint
ALTER TABLE "wifi_credential" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "wifi_credential" ADD CONSTRAINT "wifi_credential_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wifi_credential" ADD CONSTRAINT "wifi_credential_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "wifi_credential_tenant_isolation" ON "wifi_credential" AS PERMISSIVE FOR ALL TO public USING ("wifi_credential"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("wifi_credential"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "wifi_credential" TO gestiaph_app;

--> statement-breakpoint
ALTER TABLE "wifi_credential" FORCE ROW LEVEL SECURITY;
