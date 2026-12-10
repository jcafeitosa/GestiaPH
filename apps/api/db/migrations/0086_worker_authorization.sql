-- M72 trabajadores por unidad: autorizaciones de trabajadores, documento cifrado y registro de accesos.
-- Spec: docs/specs/propostas/M72-trabajadores-por-unidad.md (seccion 4). Reglas: modules/operations/worker-authorization-*.ts.
-- Sealed document format: "<key_id>:<base64(iv || tag || ciphertext)>" (AES-256-GCM). worker.key_id records the same
-- key_id outside the sealed value, so rotation progress can be queried without opening documents.
-- Privacy (CISO, docs/seguranca/revisao-privacidade-m3-porteria.md): the document number is stored only sealed
-- (AES-256-GCM, AAD = coproperty, row, column) plus an HMAC blind index. No raw scan, RH, biometrics or birth date.
-- [RESOLVIDO-PROVISORIO, revisao juridica pendente] retention (D-7) is enforced by a job, not by this migration.
-- Roles: no change to memberships (CTO migration 0084 owns it). The app role gets the minimum grants listed at the end.

CREATE TABLE "coproperty_worker_settings" (
	"coproperty_id" uuid NOT NULL,
	"approval_mode" text NOT NULL,
	"max_validity_days" integer NOT NULL,
	"exit_grace_minutes" integer NOT NULL,
	"timezone" text DEFAULT 'America/Bogota' NOT NULL,
	CONSTRAINT "coproperty_worker_settings_pkey" PRIMARY KEY("coproperty_id"),
	CONSTRAINT "coproperty_worker_settings_approval_mode_check" CHECK ("coproperty_worker_settings"."approval_mode" in ('auto', 'admin')),
	CONSTRAINT "coproperty_worker_settings_max_validity_check" CHECK ("coproperty_worker_settings"."max_validity_days" between 1 and 365),
	CONSTRAINT "coproperty_worker_settings_grace_check" CHECK ("coproperty_worker_settings"."exit_grace_minutes" between 0 and 720),
	CONSTRAINT "coproperty_worker_settings_timezone_check" CHECK ("coproperty_worker_settings"."timezone" = 'America/Bogota')
);--> statement-breakpoint
ALTER TABLE "coproperty_worker_settings" ADD CONSTRAINT "coproperty_worker_settings_coproperty_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "worker" (
	"id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"document_type" text NOT NULL,
	"document_lookup_key" text NOT NULL,
	"document_enc" text NOT NULL,
	"key_id" text NOT NULL,
	"first_name" text NOT NULL,
	"second_name" text,
	"first_surname" text NOT NULL,
	"second_surname" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "worker_pkey" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "worker_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "worker_document_lookup_unique" UNIQUE("coproperty_id","document_lookup_key"),
	CONSTRAINT "worker_document_type_check" CHECK ("worker"."document_type" in ('CC', 'CE', 'PA')),
	CONSTRAINT "worker_lookup_key_check" CHECK (char_length("worker"."document_lookup_key") = 64),
	CONSTRAINT "worker_key_id_check" CHECK ("worker"."key_id" ~ '^[a-z0-9]{1,16}$'),
	CONSTRAINT "worker_first_name_check" CHECK (char_length("worker"."first_name") between 1 and 60),
	CONSTRAINT "worker_first_surname_check" CHECK (char_length("worker"."first_surname") between 1 and 60)
);--> statement-breakpoint
ALTER TABLE "worker" ADD CONSTRAINT "worker_coproperty_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "worker_authorization" (
	"id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"unit_id" uuid NOT NULL,
	"worker_id" uuid NOT NULL,
	"requested_by_user_id" text NOT NULL,
	"service_type" text NOT NULL,
	"valid_from" date NOT NULL,
	"valid_to" date NOT NULL,
	"weekdays" smallint NOT NULL,
	"window_start" smallint NOT NULL,
	"window_end" smallint NOT NULL,
	"approval_mode" text NOT NULL,
	"status" text NOT NULL,
	"supplier_id" text,
	"notes" text,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"revoked_by" text,
	"revoked_at" timestamp with time zone,
	"revoke_reason" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "worker_authorization_pkey" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "worker_authorization_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "worker_authorization_service_type_check" CHECK ("worker_authorization"."service_type" in ('domestica', 'obrero_reforma', 'tecnico', 'cuidador', 'profesor', 'otro')),
	CONSTRAINT "worker_authorization_period_check" CHECK ("worker_authorization"."valid_to" >= "worker_authorization"."valid_from"),
	CONSTRAINT "worker_authorization_weekdays_check" CHECK ("worker_authorization"."weekdays" between 1 and 127),
	CONSTRAINT "worker_authorization_window_check" CHECK ("worker_authorization"."window_start" between 0 and 1439 AND "worker_authorization"."window_end" between 0 and 1439 AND "worker_authorization"."window_start" <> "worker_authorization"."window_end"),
	CONSTRAINT "worker_authorization_approval_mode_check" CHECK ("worker_authorization"."approval_mode" in ('auto', 'admin')),
	CONSTRAINT "worker_authorization_status_check" CHECK ("worker_authorization"."status" in ('requested', 'approved', 'rejected', 'revoked', 'expired')),
	CONSTRAINT "worker_authorization_decided_check" CHECK ("worker_authorization"."status" not in ('approved', 'rejected') OR "worker_authorization"."decided_at" IS NOT NULL),
	CONSTRAINT "worker_authorization_revoked_check" CHECK ("worker_authorization"."status" <> 'revoked' OR "worker_authorization"."revoked_at" IS NOT NULL),
	CONSTRAINT "worker_authorization_version_check" CHECK ("worker_authorization"."version" >= 1)
);--> statement-breakpoint
ALTER TABLE "worker_authorization" ADD CONSTRAINT "worker_authorization_unit_fk" FOREIGN KEY ("unit_id","coproperty_id") REFERENCES "public"."unit"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worker_authorization" ADD CONSTRAINT "worker_authorization_worker_fk" FOREIGN KEY ("worker_id","coproperty_id") REFERENCES "public"."worker"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worker_authorization" ADD CONSTRAINT "worker_authorization_requested_by_fk" FOREIGN KEY ("requested_by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worker_authorization" ADD CONSTRAINT "worker_authorization_decided_by_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worker_authorization" ADD CONSTRAINT "worker_authorization_revoked_by_fk" FOREIGN KEY ("revoked_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
-- One active (requested or approved) authorization per worker and unit (D-3). The service checks it too; this index
-- closes the race between two concurrent requests.
CREATE UNIQUE INDEX "worker_authorization_one_active_idx" ON "worker_authorization" ("coproperty_id","worker_id","unit_id") WHERE "worker_authorization"."status" in ('requested', 'approved');--> statement-breakpoint
CREATE INDEX "worker_authorization_unit_idx" ON "worker_authorization" ("coproperty_id","unit_id");--> statement-breakpoint
CREATE INDEX "worker_authorization_worker_idx" ON "worker_authorization" ("coproperty_id","worker_id");--> statement-breakpoint
CREATE TABLE "worker_access_event" (
	"seq" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
	"id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"authorization_id" uuid NOT NULL,
	"worker_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"reason" text,
	"reader" text,
	"client_event_id" text,
	"recorded_by" text,
	"occurred_at" timestamp with time zone NOT NULL,
	CONSTRAINT "worker_access_event_pkey" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "worker_access_event_seq_unique" UNIQUE("seq"),
	CONSTRAINT "worker_access_event_client_unique" UNIQUE("coproperty_id","client_event_id"),
	CONSTRAINT "worker_access_event_kind_check" CHECK ("worker_access_event"."kind" in ('entry', 'exit', 'denied', 'override')),
	CONSTRAINT "worker_access_event_reader_check" CHECK ("worker_access_event"."reader" is null or "worker_access_event"."reader" in ('pdf417_cedula', 'mrz_td1', 'manual'))
);--> statement-breakpoint
ALTER TABLE "worker_access_event" ADD CONSTRAINT "worker_access_event_coproperty_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worker_access_event" ADD CONSTRAINT "worker_access_event_authorization_fk" FOREIGN KEY ("authorization_id","coproperty_id") REFERENCES "public"."worker_authorization"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worker_access_event" ADD CONSTRAINT "worker_access_event_worker_fk" FOREIGN KEY ("worker_id","coproperty_id") REFERENCES "public"."worker"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "worker_access_event_authorization_idx" ON "worker_access_event" ("coproperty_id","authorization_id","seq");--> statement-breakpoint
-- Append-only (ADR-024 pattern, as event_store): UPDATE, DELETE and TRUNCATE raise for every role, owner included.
CREATE OR REPLACE FUNCTION "worker_access_event_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'worker_access_event is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "worker_access_event_immutable" BEFORE UPDATE OR DELETE ON "worker_access_event"
  FOR EACH ROW EXECUTE FUNCTION "worker_access_event_append_only"();--> statement-breakpoint
CREATE TRIGGER "worker_access_event_no_truncate" BEFORE TRUNCATE ON "worker_access_event"
  FOR EACH STATEMENT EXECUTE FUNCTION "worker_access_event_append_only"();--> statement-breakpoint
ALTER TABLE "coproperty_worker_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "worker" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "worker_authorization" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "worker_access_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "coproperty_worker_settings" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "worker" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "worker_authorization" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "worker_access_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "coproperty_worker_settings_tenant_isolation" ON "coproperty_worker_settings" AS PERMISSIVE FOR ALL TO public USING ("coproperty_worker_settings"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("coproperty_worker_settings"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "worker_tenant_isolation" ON "worker" AS PERMISSIVE FOR ALL TO public USING ("worker"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("worker"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "worker_authorization_tenant_isolation" ON "worker_authorization" AS PERMISSIVE FOR ALL TO public USING ("worker_authorization"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("worker_authorization"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "worker_access_event_tenant_isolation" ON "worker_access_event" AS PERMISSIVE FOR ALL TO public USING ("worker_access_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("worker_access_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Minimum grants for gestiaph_app. worker and the access log are insert-only; the authorization changes status only
-- (column-level UPDATE, so approval mode, period and schedule cannot be rewritten after the request); settings are
-- read and upserted. No DELETE anywhere and no TRUNCATE.
GRANT SELECT, INSERT ON "worker" TO "gestiaph_app";--> statement-breakpoint
GRANT SELECT, INSERT ON "worker_authorization" TO "gestiaph_app";--> statement-breakpoint
GRANT UPDATE ("status", "decided_by", "decided_at", "revoked_by", "revoked_at", "revoke_reason", "version") ON "worker_authorization" TO "gestiaph_app";--> statement-breakpoint
GRANT SELECT, INSERT ON "worker_access_event" TO "gestiaph_app";--> statement-breakpoint
GRANT SELECT, INSERT ON "coproperty_worker_settings" TO "gestiaph_app";--> statement-breakpoint
GRANT UPDATE ("approval_mode", "max_validity_days", "exit_grace_minutes") ON "coproperty_worker_settings" TO "gestiaph_app";
