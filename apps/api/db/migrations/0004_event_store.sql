CREATE TABLE "event_store" (
	"seq" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "event_store_seq_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"event_id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"stream_id" text NOT NULL,
	"stream_version" integer NOT NULL,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_user_id" text,
	"correlation_id" uuid,
	"causation_id" uuid,
	"published_at" timestamp with time zone,
	CONSTRAINT "event_store_event_id_unique" UNIQUE("event_id"),
	CONSTRAINT "event_store_stream_version_unique" UNIQUE("coproperty_id","stream_id","stream_version"),
	CONSTRAINT "event_store_stream_version_check" CHECK ("event_store"."stream_version" >= 1),
	CONSTRAINT "event_store_type_check" CHECK ("event_store"."type" ~ '^[a-z][a-z_]*\.[a-z][a-z_]*\.[a-z][a-z_]*\.v[1-9][0-9]*$')
);
--> statement-breakpoint
ALTER TABLE "event_store" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "event_store" ADD CONSTRAINT "event_store_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "event_store_tenant_isolation" ON "event_store" AS PERMISSIVE FOR ALL TO public USING ("event_store"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid) WITH CHECK ("event_store"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid);
--> statement-breakpoint
-- ADR-024: append-only. Only published_at may change after insert (outbox relay, ADR-020 §3).
CREATE OR REPLACE FUNCTION "event_store_immutable"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'event_store is append-only: DELETE is not allowed';
  END IF;
  IF (NEW.seq, NEW.event_id, NEW.coproperty_id, NEW.country_code, NEW.stream_id, NEW.stream_version,
      NEW.type, NEW.payload, NEW.occurred_at, NEW.actor_user_id, NEW.correlation_id, NEW.causation_id)
     IS DISTINCT FROM
     (OLD.seq, OLD.event_id, OLD.coproperty_id, OLD.country_code, OLD.stream_id, OLD.stream_version,
      OLD.type, OLD.payload, OLD.occurred_at, OLD.actor_user_id, OLD.correlation_id, OLD.causation_id)
  THEN
    RAISE EXCEPTION 'event_store is append-only: only published_at may change';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "event_store_immutable" BEFORE UPDATE OR DELETE ON "event_store"
  FOR EACH ROW EXECUTE FUNCTION "event_store_immutable"();--> statement-breakpoint
GRANT SELECT, INSERT ON "event_store" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("published_at") ON "event_store" TO gestiaph_app;