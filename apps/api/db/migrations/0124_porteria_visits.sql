-- M3 portería (0124). Pre-authorized visits, the append-only visit event log, one-time access codes,
-- and the walk-in document fields on visitor_log. Source: docs/specs/modulos/M3-porteria.md (section 5) and the CISO
-- review docs/seguranca/revisao-privacidade-m3-porteria.md. [RESOLVIDO-PROVISORIO, revisao juridica pendente]
--
-- Privacy by construction: no table here has a column for RH / blood type, minutiae, birth date, photo or a raw scan.
-- The document number is never stored in clear. The application seals it with AES-256-GCM under a per-tenant key
-- (visitor_doc_key, wrapped by a master key held outside the database) and keeps an HMAC blind index beside it.
-- AAD = coproperty_id | row id | column, so a ciphertext copied to another tenant or row does not open.
--
-- Grants are the minimum the application uses: visit_events and visitor_log are append-only for gestiaph_app (no
-- UPDATE except the column that records a state change, no DELETE). The retention purge runs inside a SECURITY DEFINER
-- function that checks the tenant GUC, so the app role never needs UPDATE on the personal columns.

-- Per-tenant data keys. Wrapped by the master key (env PORTERIA_DOC_MASTER_KEY); this table never holds a clear key.
CREATE TABLE "visitor_doc_key" (
	"coproperty_id" uuid NOT NULL,
	"key_version" integer NOT NULL,
	"key_id" text NOT NULL,
	"wrapped_dek" bytea NOT NULL,
	"wrapped_blind_key" bytea NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "visitor_doc_key_pkey" PRIMARY KEY("coproperty_id","key_version"),
	CONSTRAINT "visitor_doc_key_id_unique" UNIQUE("coproperty_id","key_id"),
	CONSTRAINT "visitor_doc_key_version_check" CHECK ("visitor_doc_key"."key_version" >= 1),
	CONSTRAINT "visitor_doc_key_id_check" CHECK ("visitor_doc_key"."key_id" ~ '^[0-9a-f]{16}$')
);--> statement-breakpoint
-- Pre-authorizations (kind pre_registered). A walk-in lives on visitor_log, not here.
CREATE TABLE "visits" (
	"id" uuid DEFAULT gen_random_uuid() PRIMARY KEY NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"unit_id" uuid NOT NULL,
	"host_user_id" text,
	"visitor_name" text,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"valid_from" timestamp with time zone NOT NULL,
	"valid_to" timestamp with time zone NOT NULL,
	"checked_in_at" timestamp with time zone,
	"checked_out_at" timestamp with time zone,
	"client_event_id" uuid,
	"purged_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "visits_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "visits_client_event_unique" UNIQUE("coproperty_id","client_event_id"),
	CONSTRAINT "visits_unit_fk" FOREIGN KEY ("unit_id","coproperty_id") REFERENCES "unit"("id","coproperty_id") ON DELETE restrict,
	CONSTRAINT "visits_range_check" CHECK ("visits"."valid_from" < "visits"."valid_to"),
	CONSTRAINT "visits_kind_check" CHECK ("visits"."kind" in ('pre_registered', 'walk_in')),
	CONSTRAINT "visits_status_check" CHECK ("visits"."status" in ('planned', 'checked_in', 'checked_out', 'expired', 'revoked')),
	CONSTRAINT "visits_country_check" CHECK ("visits"."country_code" ~ '^[A-Z]{2}$'),
	CONSTRAINT "visits_name_check" CHECK ("visits"."visitor_name" IS NOT NULL OR "visits"."purged_at" IS NOT NULL),
	CONSTRAINT "visits_purge_check" CHECK ("visits"."purged_at" IS NULL OR "visits"."visitor_name" IS NULL)
);--> statement-breakpoint
CREATE INDEX "visits_status_valid_to_idx" ON "visits" ("coproperty_id","status","valid_to");--> statement-breakpoint
-- Bitácora de visitas (RN-4): append-only. A correction is a new event, never an UPDATE or DELETE.
CREATE TABLE "visit_events" (
	"id" uuid DEFAULT gen_random_uuid() PRIMARY KEY NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"visit_id" uuid NOT NULL,
	"type" text NOT NULL,
	"actor_user_id" text,
	"reason" text,
	"client_event_id" uuid,
	"occurred_at" timestamp with time zone NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "visit_events_client_event_unique" UNIQUE("coproperty_id","client_event_id"),
	CONSTRAINT "visit_events_visit_fk" FOREIGN KEY ("visit_id","coproperty_id") REFERENCES "visits"("id","coproperty_id") ON DELETE restrict,
	CONSTRAINT "visit_events_type_check" CHECK ("visit_events"."type" in ('created', 'checked_in', 'checked_out', 'revoked', 'expired', 'escalated', 'remote_unlock')),
	CONSTRAINT "visit_events_reason_required_check" CHECK ("visit_events"."type" not in ('revoked', 'remote_unlock') OR "visit_events"."reason" IS NOT NULL),
	CONSTRAINT "visit_events_reason_code_check" CHECK ("visit_events"."reason" IS NULL OR "visit_events"."reason" in ('security_incident', 'resident_request', 'visit_cancelled', 'credential_lost', 'technical_fault', 'emergency_access', 'administrative_decision', 'other'))
);--> statement-breakpoint
CREATE INDEX "visit_events_visit_idx" ON "visit_events" ("coproperty_id","visit_id");--> statement-breakpoint
-- One-time access codes (E2 QR or credential). Only a keyed hash of the code is stored, never the code.
CREATE TABLE "access_codes" (
	"id" uuid DEFAULT gen_random_uuid() PRIMARY KEY NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"visit_id" uuid NOT NULL,
	"code_hash" bytea NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "access_codes_code_unique" UNIQUE("coproperty_id","code_hash"),
	CONSTRAINT "access_codes_visit_fk" FOREIGN KEY ("visit_id","coproperty_id") REFERENCES "visits"("id","coproperty_id") ON DELETE restrict,
	CONSTRAINT "access_codes_country_check" CHECK ("access_codes"."country_code" ~ '^[A-Z]{2}$'),
	CONSTRAINT "access_codes_expiry_check" CHECK ("access_codes"."expires_at" > "access_codes"."created_at")
);--> statement-breakpoint
-- visitor_log extension. Walk-ins keep the name and the entry instant, and gain the encrypted document number, the
-- check-out instant and the offline idempotency key. visitor_name becomes nullable only so a purge can clear it;
-- purged_at marks the anonymised row (the row itself stays for occupancy statistics).
ALTER TABLE "visitor_log" ADD COLUMN "client_event_id" uuid;--> statement-breakpoint
ALTER TABLE "visitor_log" ADD COLUMN "checked_out_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "visitor_log" ADD COLUMN "document_type" text;--> statement-breakpoint
ALTER TABLE "visitor_log" ADD COLUMN "document_number_enc" bytea;--> statement-breakpoint
ALTER TABLE "visitor_log" ADD COLUMN "document_number_key_version" integer;--> statement-breakpoint
ALTER TABLE "visitor_log" ADD COLUMN "document_number_key_id" text;--> statement-breakpoint
ALTER TABLE "visitor_log" ADD COLUMN "document_blind_index" bytea;--> statement-breakpoint
ALTER TABLE "visitor_log" ADD COLUMN "purged_at" timestamp with time zone;--> statement-breakpoint
-- [DECIDIDO-CEO 2026-12-10, revogavel] Unit that receives the walk-in (nullable: rows written before this migration
-- have none) and a short destination note typed at the desk. The destination is free text limited to 80 characters; the app keeps it free of personal data.
ALTER TABLE "visitor_log" ADD COLUMN "unit_id" uuid;--> statement-breakpoint
ALTER TABLE "visitor_log" ADD COLUMN "destination" text;--> statement-breakpoint
ALTER TABLE "visitor_log" ALTER COLUMN "visitor_name" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_client_event_unique" UNIQUE("coproperty_id","client_event_id");--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_unit_fk" FOREIGN KEY ("unit_id","coproperty_id") REFERENCES "unit"("id","coproperty_id") ON DELETE restrict;--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_destination_check" CHECK ("visitor_log"."destination" IS NULL OR char_length("visitor_log"."destination") BETWEEN 1 AND 80);--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_document_type_check" CHECK ("visitor_log"."document_type" IS NULL OR "visitor_log"."document_type" in ('CC'));--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_document_pair_check" CHECK (
	("visitor_log"."document_number_enc" IS NULL) = ("visitor_log"."document_blind_index" IS NULL)
	AND ("visitor_log"."document_number_enc" IS NULL) = ("visitor_log"."document_number_key_version" IS NULL)
	AND ("visitor_log"."document_number_enc" IS NULL) = ("visitor_log"."document_type" IS NULL)
	AND ("visitor_log"."document_number_enc" IS NULL) = ("visitor_log"."document_number_key_id" IS NULL)
);--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_key_id_check" CHECK ("visitor_log"."document_number_key_id" IS NULL OR "visitor_log"."document_number_key_id" ~ '^[0-9a-f]{16}$');--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_name_check" CHECK ("visitor_log"."visitor_name" IS NOT NULL OR "visitor_log"."purged_at" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_purge_check" CHECK (
	"visitor_log"."purged_at" IS NULL
	OR ("visitor_log"."visitor_name" IS NULL AND "visitor_log"."document_type" IS NULL AND "visitor_log"."document_number_enc" IS NULL AND "visitor_log"."document_blind_index" IS NULL AND "visitor_log"."document_number_key_id" IS NULL AND "visitor_log"."destination" IS NULL)
);--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_checkout_check" CHECK ("visitor_log"."checked_out_at" IS NULL OR "visitor_log"."checked_out_at" >= "visitor_log"."checked_in_at");--> statement-breakpoint
CREATE INDEX "visitor_log_blind_index_idx" ON "visitor_log" ("coproperty_id","document_blind_index") WHERE "visitor_log"."document_blind_index" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "visitor_log_checkout_idx" ON "visitor_log" ("coproperty_id","checked_out_at");--> statement-breakpoint
-- Row level security: FORCE on every tenant table, same predicate as 0013.
ALTER TABLE "visitor_doc_key" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "visitor_doc_key" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "visits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "visits" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "visit_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "visit_events" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "access_codes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "access_codes" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "visitor_log" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "visitor_doc_key_tenant_isolation" ON "visitor_doc_key" AS PERMISSIVE FOR ALL TO gestiaph_app USING ("visitor_doc_key"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("visitor_doc_key"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "visits_tenant_isolation" ON "visits" AS PERMISSIVE FOR ALL TO gestiaph_app USING ("visits"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("visits"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "visit_events_tenant_isolation" ON "visit_events" AS PERMISSIVE FOR ALL TO gestiaph_app USING ("visit_events"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("visit_events"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "access_codes_tenant_isolation" ON "access_codes" AS PERMISSIVE FOR ALL TO gestiaph_app USING ("access_codes"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("access_codes"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Append-only guard for the bitácora (RN-4). Applies to the table owner too, not only to the app role.
CREATE OR REPLACE FUNCTION "visit_events_immutable"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'visit_events is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "visit_events_immutable" BEFORE UPDATE OR DELETE ON "visit_events"
  FOR EACH ROW EXECUTE FUNCTION "visit_events_immutable"();--> statement-breakpoint
-- visitor_log guard. DELETE is refused. An UPDATE may only set checked_out_at once, or, inside the purge function
-- (flag app.visitor_log_purge), anonymise a row that is not yet purged.
CREATE OR REPLACE FUNCTION "visitor_log_guard"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'visitor_log is append-only: DELETE is not allowed';
  END IF;
  IF current_setting('app.visitor_log_purge', true) = 'on' THEN
    IF OLD.purged_at IS NULL AND NEW.purged_at IS NOT NULL
      AND (NEW.id, NEW.coproperty_id, NEW.checked_in_at, NEW.checked_out_at, NEW.client_event_id)
        IS NOT DISTINCT FROM (OLD.id, OLD.coproperty_id, OLD.checked_in_at, OLD.checked_out_at, OLD.client_event_id) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'visitor_log purge may only anonymise a row that is not purged yet';
  END IF;
  IF OLD.checked_out_at IS NULL AND NEW.checked_out_at IS NOT NULL AND OLD.purged_at IS NULL
    AND (NEW.id, NEW.coproperty_id, NEW.visitor_name, NEW.checked_in_at, NEW.document_type, NEW.document_number_enc,
         NEW.document_number_key_version, NEW.document_number_key_id, NEW.document_blind_index, NEW.client_event_id, NEW.purged_at,
         NEW.unit_id, NEW.destination)
      IS NOT DISTINCT FROM
        (OLD.id, OLD.coproperty_id, OLD.visitor_name, OLD.checked_in_at, OLD.document_type, OLD.document_number_enc,
         OLD.document_number_key_version, OLD.document_number_key_id, OLD.document_blind_index, OLD.client_event_id, OLD.purged_at,
         OLD.unit_id, OLD.destination) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'visitor_log is append-only: only the check-out instant may be set, once';
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "visitor_log_guard" BEFORE UPDATE OR DELETE ON "visitor_log"
  FOR EACH ROW EXECUTE FUNCTION "visitor_log_guard"();--> statement-breakpoint
-- Retention purge (RN-9, D-7). Default 90 days, configurable 30 to 180 days by the caller. Anonymises the name, the
-- document type, the encrypted number, its key id, the blind index and the destination of walk-ins (visitor_log), and the name of
-- pre-authorized visits (visits). The rows stay for occupancy statistics. Runs as the owner, so it checks the tenant
-- itself: the coproperty argument must be the tenant GUC of the transaction.
-- Criteria (CISO review P1-2: a row without a check-out is not kept forever):
--   visitor_log: checked out more than `retention` ago; or checked in more than `retention` + 24 h ago, never checked out.
--   visits: checked out more than `retention` ago; or checked in more than `retention` + 24 h ago, never checked out;
--   or, for a visit that never entered, valid_to more than `retention` ago.
-- Returns the number of rows anonymised in both tables. search_path lists pg_temp last (no temp-schema shadowing).
CREATE OR REPLACE FUNCTION "visitor_log_purge_expired"(p_coproperty_id uuid, p_retention interval DEFAULT interval '90 days')
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  purged_logs integer;
  purged_visits integer;
BEGIN
  IF p_coproperty_id IS DISTINCT FROM nullif(current_setting('app.coproperty_id', true), '')::uuid THEN
    RAISE EXCEPTION 'visitor_log_purge_expired: coproperty does not match the tenant context';
  END IF;
  IF p_retention < interval '30 days' OR p_retention > interval '180 days' THEN
    RAISE EXCEPTION 'visitor_log_purge_expired: retention must be between 30 and 180 days';
  END IF;
  PERFORM set_config('app.visitor_log_purge', 'on', true);
  UPDATE visitor_log
     SET visitor_name = NULL,
         document_type = NULL,
         document_number_enc = NULL,
         document_number_key_version = NULL,
         document_number_key_id = NULL,
         document_blind_index = NULL,
         destination = NULL,
         purged_at = now()
   WHERE coproperty_id = p_coproperty_id
     AND purged_at IS NULL
     AND (
       (checked_out_at IS NOT NULL AND checked_out_at < now() - p_retention)
       OR (checked_out_at IS NULL AND checked_in_at < now() - (p_retention + interval '24 hours'))
     );
  GET DIAGNOSTICS purged_logs = ROW_COUNT;
  PERFORM set_config('app.visitor_log_purge', 'off', true);

  UPDATE visits
     SET visitor_name = NULL,
         purged_at = now()
   WHERE coproperty_id = p_coproperty_id
     AND purged_at IS NULL
     AND visitor_name IS NOT NULL
     AND (
       (checked_out_at IS NOT NULL AND checked_out_at < now() - p_retention)
       OR (checked_out_at IS NULL AND checked_in_at IS NOT NULL AND checked_in_at < now() - (p_retention + interval '24 hours'))
       OR (checked_in_at IS NULL AND valid_to < now() - p_retention)
     );
  GET DIAGNOSTICS purged_visits = ROW_COUNT;
  RETURN purged_logs + purged_visits;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "visitor_log_purge_expired"(uuid, interval) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "visitor_log_purge_expired"(uuid, interval) TO gestiaph_app;--> statement-breakpoint
-- Minimum grants for gestiaph_app.
GRANT SELECT, INSERT ON "visitor_log" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("checked_out_at") ON "visitor_log" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "visits" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("status", "checked_in_at", "checked_out_at") ON "visits" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "visit_events" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "access_codes" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("consumed_at", "revoked_at") ON "access_codes" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "visitor_doc_key" TO gestiaph_app;
