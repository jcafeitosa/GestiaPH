CREATE TABLE "wompi_webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"checksum" text NOT NULL,
	"event" text NOT NULL,
	"transaction_id" text,
	"status" text,
	"payload" jsonb NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wompi_webhook_events_checksum_unique" UNIQUE("checksum")
);
