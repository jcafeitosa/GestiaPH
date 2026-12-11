-- ONB-1 follow-up (ADR-050, critic P2-2 and P2-4). The legal name comes from a relational link to the won lead,
-- not from the outbox payload, and the function validates the name after normalizing it.

-- P2-4: relational source. Nullable: only management_company accounts won through the sales flow set it.
ALTER TABLE "platform_client_account" ADD COLUMN "won_lead_id" uuid REFERENCES "platform_lead"("id");--> statement-breakpoint
ALTER TABLE "platform_client_account" ADD CONSTRAINT "platform_client_account_won_lead_kind_check"
  CHECK ("won_lead_id" IS NULL OR "kind" = 'management_company');--> statement-breakpoint
-- Backfill accounts created before this migration from the won event (CISO condition 1). One lead per account: the most
-- recent won event wins (DISTINCT ON). Ids are checked with a regex inside CASE, so a malformed payload is skipped instead
-- of failing the whole migration at the cast, and a lead that does not exist is skipped by the join.
WITH raw AS (
  SELECT e.payload ->> 'account_id' AS account_key, e.payload ->> 'lead_id' AS lead_key, e.created_at
  FROM "platform_outbox_event" e
  WHERE e.topic = 'platform.lead.won'
), typed AS (
  SELECT
    CASE WHEN account_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN account_key::uuid END AS account_id,
    CASE WHEN lead_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN lead_key::uuid END AS lead_id,
    created_at
  FROM raw
), picked AS (
  SELECT DISTINCT ON (t.account_id) t.account_id, t.lead_id
  FROM typed t
  JOIN "platform_lead" l ON l.id = t.lead_id
  WHERE t.account_id IS NOT NULL
  ORDER BY t.account_id, t.created_at DESC
)
UPDATE "platform_client_account" a
SET "won_lead_id" = p.lead_id
FROM picked p
WHERE a.id = p.account_id
  AND a.kind = 'management_company'
  AND a.won_lead_id IS NULL;--> statement-breakpoint

-- P2-2: btrim() removes only U+0020 in Postgres, while JS trim() removes tabs, NBSP and line breaks. The name is
-- normalized here (edges trimmed on all whitespace, inner runs collapsed to one space) and then rejected when it
-- holds control characters or bidi/zero-width marks, which can disguise a name in every screen of the tenant.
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
    RAISE EXCEPTION 'account is not a management_company' USING ERRCODE = '22023';
  END IF;
  IF v_ref IS NOT NULL THEN
    RETURN v_ref;
  END IF;
  -- Bidi, zero-width and line/paragraph separators are refused before normalization: [[:space:]] would turn U+2028/U+2029 into a plain space.
  IF coalesce(p_legal_name, '') ~ U&'[\200B-\200F\202A-\202E\2066-\2069\FEFF\2028\2029]' THEN
    RAISE EXCEPTION 'legal name holds control or bidi characters' USING ERRCODE = '22023';
  END IF;
  v_name := regexp_replace(btrim(coalesce(p_legal_name, ''), E' \t\r\n\f' || U&'\00A0'), '[[:space:]]+', ' ', 'g');
  IF char_length(v_name) NOT BETWEEN 2 AND 200 THEN
    RAISE EXCEPTION 'legal name must have 2 to 200 characters' USING ERRCODE = '22023';
  END IF;
  IF v_name ~ '[[:cntrl:]]' THEN
    RAISE EXCEPTION 'legal name holds control or bidi characters' USING ERRCODE = '22023';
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
