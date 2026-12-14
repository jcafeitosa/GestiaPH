CREATE TABLE "parcel_event" (
	"seq" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "parcel_event_seq_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"coproperty_id" uuid NOT NULL,
	"parcel_id" text NOT NULL,
	"from_status" text,
	"to_status" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"client_event_id" uuid,
	"reason" text,
	CONSTRAINT "parcel_event_client_event_unique" UNIQUE("coproperty_id","client_event_id"),
	CONSTRAINT "parcel_event_to_status_check" CHECK ("parcel_event"."to_status" in ('received', 'notified', 'delivered', 'returned')),
	CONSTRAINT "parcel_event_from_status_check" CHECK ("parcel_event"."from_status" is null or "parcel_event"."from_status" in ('received', 'notified', 'delivered', 'returned')),
	CONSTRAINT "parcel_event_reason_check" CHECK ("parcel_event"."reason" is null or "parcel_event"."reason" in ('plazo_vencido', 'rechazo', 'otro')),
	CONSTRAINT "parcel_event_return_reason_check" CHECK (("parcel_event"."to_status" = 'returned') = ("parcel_event"."reason" is not null))
);
--> statement-breakpoint
ALTER TABLE "parcel_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "unit_id" uuid;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "carrier" text;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "tracking" text;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "status" text DEFAULT 'received' NOT NULL;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "notified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "delivered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "delivered_to_person" text;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "delivery_proof_method" text;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "signature_ref" text;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "otp_hash" text;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "otp_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "otp_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "client_event_id" uuid;--> statement-breakpoint
CREATE INDEX "parcel_event_parcel_idx" ON "parcel_event" USING btree ("coproperty_id","parcel_id","seq");--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_unit_fk" FOREIGN KEY ("unit_id","coproperty_id") REFERENCES "public"."unit"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "parcel_unit_status_idx" ON "parcel" USING btree ("coproperty_id","unit_id","status");--> statement-breakpoint
CREATE INDEX "parcel_status_received_idx" ON "parcel" USING btree ("coproperty_id","status","received_at");--> statement-breakpoint
CREATE INDEX "visitor_log_blind_index_idx" ON "visitor_log" USING btree ("coproperty_id","document_blind_index") WHERE "visitor_log"."document_blind_index" is not null;--> statement-breakpoint
CREATE INDEX "visitor_log_checkout_idx" ON "visitor_log" USING btree ("coproperty_id","checked_out_at");--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_client_event_unique" UNIQUE("coproperty_id","client_event_id");--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_status_check" CHECK ("parcel"."status" in ('received', 'notified', 'delivered', 'returned'));--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_delivery_proof_method_check" CHECK ("parcel"."delivery_proof_method" is null or "parcel"."delivery_proof_method" in ('otp', 'signature'));--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_delivered_proof_check" CHECK ("parcel"."status" <> 'delivered' or ("parcel"."delivered_at" is not null and "parcel"."delivered_to_person" is not null and "parcel"."delivery_proof_method" is not null));--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_signature_ref_check" CHECK (("parcel"."signature_ref" is null or "parcel"."delivery_proof_method" = 'signature') and ("parcel"."status" <> 'delivered' or "parcel"."delivery_proof_method" <> 'signature' or "parcel"."signature_ref" is not null));--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_otp_pair_check" CHECK (("parcel"."otp_hash" is null) = ("parcel"."otp_expires_at" is null));--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_otp_required_check" CHECK ("parcel"."status" = 'received' or "parcel"."otp_hash" is not null);--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_otp_attempts_check" CHECK ("parcel"."otp_attempts" >= 0);--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_key_id_check" CHECK ("visitor_log"."document_number_key_id" is null or "visitor_log"."document_number_key_id" ~ '^[0-9a-f]{16}$');--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_name_check" CHECK ("visitor_log"."visitor_name" is not null or "visitor_log"."purged_at" is not null);--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_purge_check" CHECK ("visitor_log"."purged_at" is null or ("visitor_log"."visitor_name" is null and "visitor_log"."document_type" is null and "visitor_log"."document_number_enc" is null and "visitor_log"."document_blind_index" is null and "visitor_log"."document_number_key_id" is null and "visitor_log"."destination" is null));--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_checkout_check" CHECK ("visitor_log"."checked_out_at" is null or "visitor_log"."checked_out_at" >= "visitor_log"."checked_in_at");--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_document_type_check" CHECK ("visitor_log"."document_type" is null or "visitor_log"."document_type" in ('CC'));--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_document_pair_check" CHECK (("visitor_log"."document_number_enc" is null) = ("visitor_log"."document_blind_index" is null) and ("visitor_log"."document_number_enc" is null) = ("visitor_log"."document_number_key_version" is null) and ("visitor_log"."document_number_enc" is null) = ("visitor_log"."document_type" is null) and ("visitor_log"."document_number_enc" is null) = ("visitor_log"."document_number_key_id" is null));