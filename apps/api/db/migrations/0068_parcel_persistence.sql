-- M4 Paquetería: custody state, carrier data and idempotent registration on the parcel table, plus the append-only
-- parcel_event history (spec M4 sections 4-5, RN-2, RN-3, RN-12, D-11). Reserved number 0068 (docs/programa/migracoes-alocacao.md).
-- parcel.unit_id is a uuid reference: composite FK (unit_id, coproperty_id) -> unit(id, coproperty_id), so a parcel can only
-- point at a unit of its own coproperty. NULL unit_id = unidad sin identificar (RN-6) and is not visible to residents.
-- recipient_unit stays as the human label the portería types; it is not a key.
-- delivered_to is personal data (RN-9): it never goes into parcel_event, and no event payload carries it.

ALTER TABLE "parcel" ADD COLUMN "unit_id" uuid;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "carrier" text;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "tracking" text;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "status" text DEFAULT 'received' NOT NULL;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "notified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "delivered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "delivered_to" text;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "delivery_proof_method" text;--> statement-breakpoint
ALTER TABLE "parcel" ADD COLUMN "client_event_id" uuid;--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_unit_fk" FOREIGN KEY ("unit_id", "coproperty_id") REFERENCES "unit"("id", "coproperty_id");--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_client_event_unique" UNIQUE ("coproperty_id", "client_event_id");--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_status_check" CHECK ("parcel"."status" in ('received', 'notified', 'delivered', 'returned'));--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_delivery_proof_method_check" CHECK ("parcel"."delivery_proof_method" is null or "parcel"."delivery_proof_method" in ('otp', 'signature'));--> statement-breakpoint
-- RN-3: a delivered parcel always carries the recipient's name, the delivery time and one proof method.
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_delivered_proof_check" CHECK ("parcel"."status" <> 'delivered' OR ("parcel"."delivered_at" is not null AND "parcel"."delivered_to" is not null AND "parcel"."delivery_proof_method" is not null));--> statement-breakpoint
CREATE INDEX "parcel_unit_status_idx" ON "parcel" ("coproperty_id", "unit_id", "status");--> statement-breakpoint
CREATE INDEX "parcel_status_received_idx" ON "parcel" ("coproperty_id", "status", "received_at");--> statement-breakpoint

-- RN-2: only the canonical transitions exist. The application also does a compare-and-set on status; this trigger is the
-- backstop for any writer that holds the UPDATE grant.
CREATE OR REPLACE FUNCTION "parcel_status_transition_guard"() RETURNS trigger AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
       (OLD.status = 'received' AND NEW.status = 'notified')
    OR (OLD.status = 'notified' AND NEW.status IN ('delivered', 'returned'))
  ) THEN
    RAISE EXCEPTION 'parcel: invalid status transition % -> %', OLD.status, NEW.status USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "parcel_status_transition_guard" BEFORE UPDATE OF "status" ON "parcel"
  FOR EACH ROW EXECUTE FUNCTION "parcel_status_transition_guard"();--> statement-breakpoint

CREATE TABLE "parcel_event" (
	"seq" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
	"coproperty_id" uuid NOT NULL,
	"parcel_id" text NOT NULL,
	"from_status" text,
	"to_status" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "parcel_event_to_status_check" CHECK ("parcel_event"."to_status" in ('received', 'notified', 'delivered', 'returned')),
	CONSTRAINT "parcel_event_from_status_check" CHECK ("parcel_event"."from_status" is null or "parcel_event"."from_status" in ('received', 'notified', 'delivered', 'returned'))
);--> statement-breakpoint
-- No FK to parcel on purpose: the history is an audit ledger that outlives its row, and the append-only trigger refuses the
-- cascaded DELETE an FK would need. The app never deletes parcels (no DELETE grant), so the reference is stable.
CREATE INDEX "parcel_event_parcel_idx" ON "parcel_event" ("coproperty_id", "parcel_id", "seq");--> statement-breakpoint
ALTER TABLE "parcel_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "parcel_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "parcel_event_tenant_isolation" ON "parcel_event" AS PERMISSIVE FOR ALL TO public USING ("parcel_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("parcel_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint

-- Append-only history: UPDATE and DELETE raise for every role, including the owner (same guard as event_store, migration 0004).
CREATE OR REPLACE FUNCTION "parcel_event_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'parcel_event is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "parcel_event_append_only" BEFORE UPDATE OR DELETE ON "parcel_event"
  FOR EACH ROW EXECUTE FUNCTION "parcel_event_append_only"();--> statement-breakpoint

-- Least privilege. Registration inserts a parcel and its first event; custody moves change only the status fields.
-- No DELETE, no TRUNCATE, and no UPDATE on identity columns (id, coproperty_id, recipient_unit, received_at, unit_id, carrier, tracking, client_event_id).
GRANT INSERT ON "parcel" TO "gestiaph_app";--> statement-breakpoint
GRANT UPDATE ("status", "notified_at", "delivered_at", "delivered_to", "delivery_proof_method") ON "parcel" TO "gestiaph_app";--> statement-breakpoint
GRANT SELECT, INSERT ON "parcel_event" TO "gestiaph_app";
