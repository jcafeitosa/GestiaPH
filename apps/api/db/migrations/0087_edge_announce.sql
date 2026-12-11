CREATE TABLE "edge_announce" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_key" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"poll_token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"claimed_at" timestamp with time zone,
	"bound_coproperty_id" uuid,
	"device_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "edge_announce" ADD CONSTRAINT "edge_announce_bound_coproperty_id_coproperties_id_fk" FOREIGN KEY ("bound_coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "edge_announce" ADD CONSTRAINT "edge_announce_device_id_edge_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."edge_device"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "edge_announce_code_hash_uq" ON "edge_announce" USING btree ("code_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "edge_announce_poll_token_hash_uq" ON "edge_announce" USING btree ("poll_token_hash");--> statement-breakpoint
CREATE INDEX "edge_announce_expires_idx" ON "edge_announce" USING btree ("expires_at");
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "edge_announce" TO gestiaph_app;
