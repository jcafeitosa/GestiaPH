-- M61 public pilot-lead intake (CMO request). The marketing site submits a lead without a platform session.
-- No GUC marker and no general write path: the request role gestiaph_app cannot insert into these tables. The only
-- writer is platform_pilot_lead_submit, a SECURITY DEFINER function owned by the table owner, with EXECUTE granted to
-- gestiaph_app alone. The policies below admit only the definer context (current_user is the table owner).
-- Ley 1581 consent (text and version) is stored with the lead and never rewritten. Rate limiting is per IP hash.
ALTER TABLE "platform_lead" ALTER COLUMN "owner_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "platform_lead" DROP CONSTRAINT "platform_lead_source_check";--> statement-breakpoint
ALTER TABLE "platform_lead" ADD CONSTRAINT "platform_lead_source_check" CHECK ("source" in ('referral', 'website', 'partner', 'event', 'other', 'pilot_form'));--> statement-breakpoint
-- True only when the current role owns the table: inside platform_pilot_lead_submit (SECURITY DEFINER, owner), never for gestiaph_app.
CREATE POLICY "platform_lead_pilot_definer_insert" ON "platform_lead" AS PERMISSIVE FOR INSERT TO public WITH CHECK (
  exists (select 1 from pg_class c where c.oid = 'platform_lead'::regclass and c.relowner = current_user::regrole)
  and "platform_lead"."source" = 'pilot_form'
  and "platform_lead"."stage" = 'new'
  and "platform_lead"."owner_id" is null
);--> statement-breakpoint
-- INSERT ... RETURNING and ON CONFLICT need the row to pass a SELECT policy too. Same definer-only check.
CREATE POLICY "platform_lead_pilot_definer_select" ON "platform_lead" AS PERMISSIVE FOR SELECT TO public USING (
  exists (select 1 from pg_class c where c.oid = 'platform_lead'::regclass and c.relowner = current_user::regrole)
  and "platform_lead"."source" = 'pilot_form'
  and "platform_lead"."stage" = 'new'
  and "platform_lead"."owner_id" is null
);--> statement-breakpoint
CREATE TABLE "platform_lead_consent" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "lead_id" uuid NOT NULL REFERENCES "platform_lead"("id"),
  "consent_text" text NOT NULL,
  "consent_version" text NOT NULL,
  "coproperty_count" integer NOT NULL,
  "ip_hash" text NOT NULL,
  "accepted_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_lead_consent_text_check" CHECK (char_length("consent_text") between 10 and 4000),
  CONSTRAINT "platform_lead_consent_version_check" CHECK (char_length("consent_version") between 1 and 32),
  CONSTRAINT "platform_lead_consent_count_check" CHECK ("coproperty_count" between 1 and 100000),
  CONSTRAINT "platform_lead_consent_lead_unique" UNIQUE ("lead_id")
);--> statement-breakpoint
ALTER TABLE "platform_lead_consent" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_lead_consent" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_lead_consent_definer_insert" ON "platform_lead_consent" AS PERMISSIVE FOR INSERT TO public WITH CHECK (exists (select 1 from pg_class c where c.oid = 'platform_lead_consent'::regclass and c.relowner = current_user::regrole));--> statement-breakpoint
CREATE POLICY "platform_lead_consent_l0_select" ON "platform_lead_consent" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_sales', 'platform_operator', 'platform_compliance')));--> statement-breakpoint
CREATE OR REPLACE FUNCTION "platform_lead_consent_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'append-only table: % is immutable', TG_TABLE_NAME;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "platform_lead_consent_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_lead_consent" FOR EACH STATEMENT EXECUTE FUNCTION "platform_lead_consent_append_only"();--> statement-breakpoint
GRANT SELECT ON "platform_lead_consent" TO gestiaph_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON "platform_lead_consent" FROM gestiaph_app;--> statement-breakpoint
-- Per-IP-hash counters for the public form. Only a salted hash is stored, never the address.
CREATE TABLE "platform_intake_rate" (
  "bucket" text PRIMARY KEY NOT NULL,
  "window_start" timestamp with time zone DEFAULT now() NOT NULL,
  "hits" integer DEFAULT 1 NOT NULL
);--> statement-breakpoint
ALTER TABLE "platform_intake_rate" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_intake_rate" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_intake_rate_definer" ON "platform_intake_rate" AS PERMISSIVE FOR ALL TO public USING (exists (select 1 from pg_class c where c.oid = 'platform_intake_rate'::regclass and c.relowner = current_user::regrole)) WITH CHECK (exists (select 1 from pg_class c where c.oid = 'platform_intake_rate'::regclass and c.relowner = current_user::regrole));--> statement-breakpoint
-- Consent text is server-side, never caller-supplied: the function looks the version up here (Ley 1581 proof).
-- Owner-only: no grant to gestiaph_app. Add a row with a new version when the policy changes; never edit a row in place.
CREATE TABLE "platform_consent_version" (
  "version" text PRIMARY KEY NOT NULL,
  "consent_text" text NOT NULL,
  "published_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_consent_version_version_check" CHECK (char_length("version") between 1 and 32),
  CONSTRAINT "platform_consent_version_text_check" CHECK (char_length("consent_text") between 10 and 4000)
);--> statement-breakpoint
ALTER TABLE "platform_consent_version" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_consent_version" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_consent_version_definer" ON "platform_consent_version" AS PERMISSIVE FOR ALL TO public USING (exists (select 1 from pg_class c where c.oid = 'platform_consent_version'::regclass and c.relowner = current_user::regrole)) WITH CHECK (exists (select 1 from pg_class c where c.oid = 'platform_consent_version'::regclass and c.relowner = current_user::regrole));--> statement-breakpoint
CREATE TRIGGER "platform_consent_version_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_consent_version" FOR EACH STATEMENT EXECUTE FUNCTION "platform_lead_consent_append_only"();--> statement-breakpoint
-- Provisional text until the data policy exists (CMO/legal). Version 'pilot-provisional-1'.
INSERT INTO "platform_consent_version" ("version", "consent_text") VALUES (
  'pilot-provisional-1',
  'Autorizo el tratamiento de mis datos personales para contactarme sobre el piloto de GestiaPH, conforme a la Ley 1581 de 2012. Texto provisional hasta publicar la política de tratamiento.'
);--> statement-breakpoint
-- The one writer for the public form. Constants live in the function: 5 hits per hour per IP hash, and the consent
-- text is read from platform_consent_version. The caller supplies only the lead fields, the consent version key and
-- the IP hash. Returns 'accepted', 'duplicate' or 'rate_limited'. Runs as the owner; the request role has EXECUTE only.
CREATE OR REPLACE FUNCTION "platform_pilot_lead_submit"(
  p_name text, p_email text, p_company text, p_coproperty_count integer,
  p_consent_version text, p_ip_hash text
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  c_rate_max constant integer := 5;
  c_rate_window constant integer := 3600;
  v_hits integer;
  v_lead uuid;
  v_text text;
BEGIN
  IF p_ip_hash IS NULL OR char_length(p_ip_hash) NOT BETWEEN 16 AND 128 THEN
    RAISE EXCEPTION 'invalid ip bucket' USING ERRCODE = '22023';
  END IF;
  IF char_length(btrim(coalesce(p_name, ''))) NOT BETWEEN 2 AND 200
     OR char_length(btrim(coalesce(p_company, ''))) NOT BETWEEN 2 AND 200
     OR char_length(coalesce(p_email, '')) > 254
     OR coalesce(p_email, '') !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'invalid lead fields' USING ERRCODE = '22023';
  END IF;
  IF p_coproperty_count IS NULL OR p_coproperty_count NOT BETWEEN 1 AND 100000 THEN
    RAISE EXCEPTION 'invalid coproperty count' USING ERRCODE = '22023';
  END IF;
  SELECT consent_text INTO v_text FROM platform_consent_version WHERE version = p_consent_version;
  IF v_text IS NULL THEN
    RAISE EXCEPTION 'unknown consent version' USING ERRCODE = '22023';
  END IF;

  INSERT INTO platform_intake_rate AS r (bucket, window_start, hits) VALUES (p_ip_hash, now(), 1)
  ON CONFLICT (bucket) DO UPDATE SET
    hits = CASE WHEN r.window_start < now() - make_interval(secs => c_rate_window) THEN 1 ELSE r.hits + 1 END,
    window_start = CASE WHEN r.window_start < now() - make_interval(secs => c_rate_window) THEN now() ELSE r.window_start END
  RETURNING hits INTO v_hits;
  IF v_hits > c_rate_max THEN
    RETURN 'rate_limited';
  END IF;

  INSERT INTO platform_lead (company_name, contact_name, contact_email, source, stage, owner_id, country_code)
  VALUES (btrim(p_company), btrim(p_name), lower(btrim(p_email)), 'pilot_form', 'new', NULL, 'CO')
  ON CONFLICT (contact_email, company_name) DO NOTHING
  RETURNING id INTO v_lead;
  IF v_lead IS NULL THEN
    RETURN 'duplicate';
  END IF;

  INSERT INTO platform_lead_consent (lead_id, consent_text, consent_version, coproperty_count, ip_hash)
  VALUES (v_lead, v_text, p_consent_version, p_coproperty_count, p_ip_hash);
  RETURN 'accepted';
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "platform_pilot_lead_submit"(text, text, text, integer, text, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "platform_pilot_lead_submit"(text, text, text, integer, text, text) TO gestiaph_app;
