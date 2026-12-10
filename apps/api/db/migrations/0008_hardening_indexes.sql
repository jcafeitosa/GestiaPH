-- Hardening of the M1 directorio and event store (review findings). Migrations 0002-0007 are not modified.
-- Every statement is re-runnable: functions are CREATE OR REPLACE, indexes use IF NOT EXISTS, the constraint is dropped and re-added.

-- RN-3: a value write reads the version status under FOR SHARE, so a concurrent publish (which holds
-- FOR UPDATE on the version) cannot flip it to published between the check and the write.
CREATE OR REPLACE FUNCTION "coefficient_value_immutable"() RETURNS trigger AS $$
DECLARE
  s text;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    SELECT status INTO s FROM "coefficient_version" WHERE id = OLD.version_id FOR SHARE;
    -- On a cascade from a deleted parent the row is gone (s IS NULL): allow, the version trigger guards published rows.
    IF s IS NOT NULL AND s IS DISTINCT FROM 'draft' THEN
      RAISE EXCEPTION 'coefficient values of a % version are immutable (RN-3)', s;
    END IF;
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    SELECT status INTO s FROM "coefficient_version" WHERE id = NEW.version_id FOR SHARE;
    IF s IS DISTINCT FROM 'draft' THEN
      RAISE EXCEPTION 'coefficient values can only be added to a draft version (RN-3)';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "coefficient_version_immutable"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'a % coefficient version cannot be deleted (RN-3)', OLD.status;
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status = 'draft' THEN
    IF NEW.status NOT IN ('draft', 'published') THEN
      RAISE EXCEPTION 'draft coefficient version can only be published (RN-3)';
    END IF;
    RETURN NEW;
  END IF;
  IF (NEW.id, NEW.coproperty_id, NEW.country_code, NEW.version, NEW.valid_from)
     IS DISTINCT FROM
     (OLD.id, OLD.coproperty_id, OLD.country_code, OLD.version, OLD.valid_from) THEN
    RAISE EXCEPTION 'published coefficient version is immutable (RN-3)';
  END IF;
  IF OLD.status = 'superseded' AND (NEW.status <> 'superseded' OR NEW.valid_to IS DISTINCT FROM OLD.valid_to) THEN
    RAISE EXCEPTION 'superseded coefficient version is immutable (RN-3)';
  END IF;
  IF OLD.status = 'published' AND (NEW.status NOT IN ('published', 'superseded')
     OR (NEW.status = 'published' AND NEW.valid_to IS DISTINCT FROM OLD.valid_to)) THEN
    RAISE EXCEPTION 'published coefficient version can only be superseded, valid_to frozen (RN-3)';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;--> statement-breakpoint
-- ADR-024 / ADR-020 §3: published_at is set once by the outbox relay and never changed afterwards.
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
  IF OLD.published_at IS NOT NULL AND NEW.published_at IS DISTINCT FROM OLD.published_at THEN
    RAISE EXCEPTION 'event_store is append-only: published_at cannot be changed once set';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;--> statement-breakpoint
-- The roles column is non-empty and validated against the canonical RBAC ids (src/auth/roles.ts).
-- DROP IF EXISTS + ADD (not a guarded ADD) so a database that ran an earlier definition converges to this one.
ALTER TABLE "memberships" DROP CONSTRAINT IF EXISTS "memberships_roles_check";--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_roles_check" CHECK (cardinality("roles") >= 1 AND "roles" <@ ARRAY['platform_operator','director','admin_ph','accountant','presidente_consejo','consejero','tesorero_consejo','secretario_consejo','revisor_fiscal','porteria','staff','residente','copropietario']::text[]);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "coproperties_management_company_id_idx" ON "coproperties" ("management_company_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "person_coproperty_full_name_idx" ON "person" ("coproperty_id", "full_name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "memberships_coproperty_id_idx" ON "memberships" ("coproperty_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "coefficient_value_unit_id_idx" ON "coefficient_value" ("unit_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wompi_webhook_events_transaction_id_idx" ON "wompi_webhook_events" ("transaction_id");--> statement-breakpoint
-- Keyed on seq: the relay reads unpublished rows in seq order. Dropped first because IF NOT EXISTS would keep an index keyed on published_at.
DROP INDEX IF EXISTS "event_store_unpublished_idx";--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "event_store_unpublished_idx" ON "event_store" ("seq") WHERE "published_at" IS NULL;
