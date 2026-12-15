-- RF-027 (#314) + RF-149 (#421): single retention policy + real personal-data intake gate.
-- Aguarda turno (fila, regra 2): fora do journal ate a vez do #905 — NAO aplicar ainda.
-- O prefixo 0153 e provisorio: no turno, renumerar para max(idx)+1 da main (0151 e do #891)
-- e regenerar o snapshot (regra 3). Vermelho de DB/drift neste estado e esperado.
-- Rule C (ADR-001, decision #634): the one new policy is born TO gestiaph_app, never TO public.
-- Drizzle-generated part (schema.ts): retention_policy table, access_audit_log.purged_at,
-- coproperties.real_personal_data_enabled. Hand-written part: default policy rows (period NULL =
-- never purge), FORCE RLS, the append-only guard exception for the purge transition, and the
-- SECURITY DEFINER purge function that anonymises access_audit_log rows in place (never DELETE).
CREATE TABLE "retention_policy" (
	"country_code" char(2) NOT NULL,
	"category" text NOT NULL,
	"legal_basis_ref" text,
	"period_months" integer,
	"trigger_kind" text DEFAULT 'record_age' NOT NULL,
	"action" text DEFAULT 'none' NOT NULL,
	"legal_hold" boolean DEFAULT false NOT NULL,
	"purge_enabled" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "retention_policy_country_code_category_pk" PRIMARY KEY("country_code","category"),
	CONSTRAINT "retention_policy_category_check" CHECK ("retention_policy"."category" in ('access_auth_log','security_audit','visitor_log','staff_member')),
	CONSTRAINT "retention_policy_period_check" CHECK ("retention_policy"."period_months" is null or "retention_policy"."period_months" >= 1),
	CONSTRAINT "retention_policy_basis_check" CHECK ("retention_policy"."period_months" is null or ("retention_policy"."legal_basis_ref" is not null and char_length(btrim("retention_policy"."legal_basis_ref")) > 0)),
	CONSTRAINT "retention_policy_trigger_check" CHECK ("retention_policy"."trigger_kind" in ('record_age','checkout_age','manual_review')),
	CONSTRAINT "retention_policy_action_check" CHECK ("retention_policy"."action" in ('anonymize','crypto_shred','none')),
	CONSTRAINT "retention_policy_action_period_check" CHECK ("retention_policy"."period_months" is null or "retention_policy"."action" <> 'none')
);
--> statement-breakpoint
ALTER TABLE "access_audit_log" ADD COLUMN "purged_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "coproperties" ADD COLUMN "real_personal_data_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Default policies for CO: no period, no legal basis, automatic purge off. The legal opinion may
-- later set period_months + legal_basis_ref + purge_enabled per category; until then nothing purges.
INSERT INTO "retention_policy" ("country_code", "category", "trigger_kind", "action") VALUES
  ('CO', 'access_auth_log', 'record_age', 'anonymize'),
  ('CO', 'security_audit', 'record_age', 'none'),
  ('CO', 'visitor_log', 'checkout_age', 'anonymize'),
  ('CO', 'staff_member', 'manual_review', 'crypto_shred')
ON CONFLICT ("country_code", "category") DO NOTHING;--> statement-breakpoint
ALTER TABLE "retention_policy" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- No FORCE on purpose (jurisdiction_rule precedent, migration 0015): the owner connection writes the
-- seed/ops rows directly and is exempt without FORCE; gestiaph_app stays SELECT-only by grant+policy.
-- Allow-listed in NO_FORCE_EXCEPTIONS / TRUE_POLICY_ALLOW (tenant/rls-inventory.test.ts).
CREATE POLICY "retention_policy_app_read" ON "retention_policy" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (true);--> statement-breakpoint
GRANT SELECT ON "retention_policy" TO gestiaph_app;--> statement-breakpoint
-- access_audit_log guard: append-only as before, except the single purge transition executed by the
-- SECURITY DEFINER function below (GUC app.access_log_purge = 'on'): unpurged -> purged, only
-- user_id / ip_address / details / purged_at may change. DELETE stays refused for every role.
CREATE OR REPLACE FUNCTION "access_audit_log_immutable"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'access_audit_log is append-only: DELETE is not allowed';
  END IF;
  IF current_setting('app.access_log_purge', true) = 'on' THEN
    IF OLD.purged_at IS NULL AND NEW.purged_at IS NOT NULL
      AND (NEW.id, NEW.coproperty_id, NEW.action, NEW.country_code, NEW.occurred_at)
        IS NOT DISTINCT FROM (OLD.id, OLD.coproperty_id, OLD.action, OLD.country_code, OLD.occurred_at) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'access_audit_log purge may only anonymise a row that is not purged yet';
  END IF;
  RAISE EXCEPTION 'access_audit_log is append-only';
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
-- Retention purge for access logs (#314): anonymises user_id, ip_address and details of this
-- tenant's rows at or past the retention interval; the rows stay (action, country, occurred_at).
-- The caller (compliance/retention-store.ts) only invokes this with a complete, enabled policy;
-- the period bounds here are a sanity range, not a legal period. search_path pins pg_temp last.
CREATE OR REPLACE FUNCTION "access_audit_log_purge_expired"(p_coproperty_id uuid, p_retention interval)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  purged integer;
BEGIN
  IF p_coproperty_id IS DISTINCT FROM nullif(current_setting('app.coproperty_id', true), '')::uuid THEN
    RAISE EXCEPTION 'access_audit_log_purge_expired: coproperty does not match the tenant context';
  END IF;
  IF p_retention < interval '1 day' OR p_retention > interval '100 years' THEN
    RAISE EXCEPTION 'access_audit_log_purge_expired: retention out of sane bounds';
  END IF;
  PERFORM set_config('app.access_log_purge', 'on', true);
  UPDATE access_audit_log
     SET user_id = 'purged',
         ip_address = NULL,
         details = NULL,
         purged_at = now()
   WHERE coproperty_id = p_coproperty_id
     AND purged_at IS NULL
     AND occurred_at <= now() - p_retention;
  GET DIAGNOSTICS purged = ROW_COUNT;
  PERFORM set_config('app.access_log_purge', 'off', true);
  RETURN purged;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "access_audit_log_purge_expired"(uuid, interval) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "access_audit_log_purge_expired"(uuid, interval) TO gestiaph_app;
