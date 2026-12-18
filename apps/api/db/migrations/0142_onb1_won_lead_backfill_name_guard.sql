-- ONB-1 follow-up (#677, #678, #679; ADR-050). Two defects closed in the tenant shell:
--
-- 1. NAME GUARD (#677/#678): the refusal class of platform_create_tenant_shell becomes every Cc control except
--    TAB..CR (normalized as whitespace) and every Cf format character, plus the invisible fillers, U+2028/U+2029,
--    U+034F and the tag block. Ranges stay explicit code points, never POSIX classes, so the database locale
--    cannot let C1 controls through. 0104 refused only a sample of Cf (U+206A-U+206F, U+FFF9-U+FFFB, Arabic and
--    musical format controls, Egyptian format controls... slipped through).
--
-- 2. BACKFILL (#679): the 0104 backfill touched zero rows when the migration ran as gestiaph_owner. The three
--    tables are FORCE RLS and every policy predicate keys on the app.user_id GUC, which no migration sets; the
--    owner is NOSUPERUSER NOBYPASSRLS (infra/postgres/sql/owner-bootstrap.sql), so the UPDATE silently matched
--    nothing and legacy accounts kept won_lead_id NULL (tenant_created then fails lead_not_found, by design).
--    The block below grants the owner temporary policies, runs the same backfill (now with a deterministic
--    tie-break on the event id), and drops the policies in the same migration: net-zero surface. Regra C
--    exception, justified here and in the PR: owner policies born TO gestiaph_owner pinned to current_user,
--    because only the migration role (never the API runtime gestiaph_api) may see every platform row at once.
--    Accounts still without a match stay NULL by design (ADR-050); the statement is idempotent (IS NULL guard).

-- onb1-backfill-begin
CREATE POLICY "onb1_backfill_owner_all" ON "platform_outbox_event" AS PERMISSIVE FOR ALL TO gestiaph_owner USING (current_user = 'gestiaph_owner') WITH CHECK (current_user = 'gestiaph_owner');--> statement-breakpoint
CREATE POLICY "onb1_backfill_owner_all" ON "platform_lead" AS PERMISSIVE FOR ALL TO gestiaph_owner USING (current_user = 'gestiaph_owner') WITH CHECK (current_user = 'gestiaph_owner');--> statement-breakpoint
CREATE POLICY "onb1_backfill_owner_all" ON "platform_client_account" AS PERMISSIVE FOR ALL TO gestiaph_owner USING (current_user = 'gestiaph_owner') WITH CHECK (current_user = 'gestiaph_owner');--> statement-breakpoint
WITH raw AS (
  SELECT e.id AS event_id, e.payload ->> 'account_id' AS account_key, e.payload ->> 'lead_id' AS lead_key, e.created_at
  FROM "platform_outbox_event" e
  WHERE e.topic = 'platform.lead.won'
), typed AS (
  SELECT
    CASE WHEN account_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN account_key::uuid END AS account_id,
    CASE WHEN lead_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN lead_key::uuid END AS lead_id,
    created_at,
    event_id
  FROM raw
), picked AS (
  SELECT DISTINCT ON (t.account_id) t.account_id, t.lead_id
  FROM typed t
  JOIN "platform_lead" l ON l.id = t.lead_id AND l.stage = 'won'
  WHERE t.account_id IS NOT NULL
  ORDER BY t.account_id, t.created_at DESC, t.event_id DESC
)
UPDATE "platform_client_account" a
SET "won_lead_id" = p.lead_id
FROM picked p
WHERE a.id = p.account_id
  AND a.kind = 'management_company'
  AND a.won_lead_id IS NULL;--> statement-breakpoint
DROP POLICY "onb1_backfill_owner_all" ON "platform_client_account";--> statement-breakpoint
DROP POLICY "onb1_backfill_owner_all" ON "platform_lead";--> statement-breakpoint
DROP POLICY "onb1_backfill_owner_all" ON "platform_outbox_event";--> statement-breakpoint
-- onb1-backfill-end

CREATE OR REPLACE FUNCTION "platform_create_tenant_shell"(p_account_id uuid, p_legal_name text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  v_user text := current_setting('app.user_id', true);
  v_prev text := coalesce(current_setting('app.management_company_id', true), '');
  v_kind text;
  v_ref uuid;
  v_id uuid;
  v_name text;
BEGIN
  IF v_user IS NULL OR v_user = '' OR NOT EXISTS (
    SELECT 1 FROM platform_role_grant g WHERE g.user_id = v_user AND g.role = 'platform_operator'
  ) THEN
    RAISE EXCEPTION 'platform_operator role required' USING ERRCODE = '42501';
  END IF;
  SELECT kind, ref_id INTO v_kind, v_ref FROM platform_client_account WHERE id = p_account_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'account not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_kind <> 'management_company' THEN
    RAISE EXCEPTION 'account is not a management_company' USING ERRCODE = 'GP001';
  END IF;
  IF v_ref IS NOT NULL THEN
    RETURN v_ref;
  END IF;
  -- Refused before normalization. Explicit code points, not POSIX classes: [[:cntrl:]] and [[:space:]] depend on
  -- the database locale (C1 controls and U+2028/U+2029 are not guaranteed). The class covers every Cc control
  -- except TAB..CR (U+0009-U+000D, whitespace normalized below) and every Cf format character, plus the invisible
  -- fillers (U+115F, U+1160, U+3164, U+FFA0), U+2028, U+2029, U+034F and the tag block (U+E0000-U+E007F).
  -- Variation selectors (U+FE00-U+FE0F, U+E0100-U+E01EF) are combining marks, not format controls: accepted
  -- residual risk, recorded in ADR-050.
  IF coalesce(p_legal_name, '') ~ U&'[\0001-\0008\000E-\001F\007F-\009F\00AD\034F\0600-\0605\061C\06DD\070F\0890-\0891\08E2\115F\1160\180E\200B-\200F\2028\2029\202A-\202E\2060-\2064\2066-\206F\3164\FEFF\FFA0\FFF9-\FFFB]|[\+0E0000-\+0E0001\+0E0020-\+0E007F\+0110BD\+0110CD\+013430-\+01343F\+01BCA0-\+01BCA3\+01D173-\+01D17A]' THEN
    RAISE EXCEPTION 'legal name holds control or bidi characters' USING ERRCODE = '22023';
  END IF;
  -- Collapse first, then trim the ASCII space: no edge whitespace survives, whatever its code point (U+3000, U+1680, NBSP...).
  v_name := btrim(regexp_replace(coalesce(p_legal_name, ''), U&'[ \0009-\000D\00A0\1680\2000-\200A\202F\205F\3000]+', ' ', 'g'), ' ');
  IF char_length(v_name) NOT BETWEEN 2 AND 200 THEN
    RAISE EXCEPTION 'legal name must have 2 to 200 characters' USING ERRCODE = '22023';
  END IF;
  v_id := gen_random_uuid();
  PERFORM set_config('app.management_company_id', v_id::text, true);
  INSERT INTO management_companies (id, legal_name) VALUES (v_id, v_name);
  PERFORM set_config('app.management_company_id', v_prev, true);
  UPDATE platform_client_account SET ref_id = v_id WHERE id = p_account_id;
  INSERT INTO platform_tenant_creation_audit (account_id, management_company_id, actor_id) VALUES (p_account_id, v_id, v_user);
  RETURN v_id;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "platform_create_tenant_shell"(uuid, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "platform_create_tenant_shell"(uuid, text) TO gestiaph_app;
