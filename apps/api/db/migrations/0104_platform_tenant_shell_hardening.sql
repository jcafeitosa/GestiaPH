-- ONB-1 follow-up (ADR-050, critic P2-2 and P2-4). The legal name comes from a relational link to the won lead,
-- not from the outbox payload, and the function validates the name after normalizing it.

-- P2-4: relational source. Nullable: only management_company accounts won through the sales flow set it.
ALTER TABLE "platform_client_account" ADD COLUMN "won_lead_id" uuid REFERENCES "platform_lead"("id");--> statement-breakpoint
ALTER TABLE "platform_client_account" ADD CONSTRAINT "platform_client_account_won_lead_kind_check"
  CHECK ("won_lead_id" IS NULL OR "kind" = 'management_company');--> statement-breakpoint
-- One lead, one account (CISO P2-3): a won lead cannot seed two shells.
CREATE UNIQUE INDEX "platform_client_account_won_lead_uniq" ON "platform_client_account" ("won_lead_id") WHERE "won_lead_id" IS NOT NULL;--> statement-breakpoint
-- Backfill accounts created before this migration from the won event (CISO condition 1). One lead per account: the most
-- recent won event wins (DISTINCT ON). Ids are checked with a regex inside CASE, so a malformed payload is skipped instead
-- of failing the whole migration at the cast, and a lead that does not exist is skipped by the join.
-- FORCE RLS (issue #679): the three tables' policies require app.user_id = a platform_operator grant, which a migrator
-- session never sets, so the UPDATE silently touched 0 rows (UPDATE 0 in an isolated DB run as gestiaph_owner).
-- RLS is disabled only for this statement, inside the migration transaction, and re-enabled right after (owner-only DDL).
ALTER TABLE "platform_outbox_event" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_lead" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_client_account" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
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
  JOIN "platform_lead" l ON l.id = t.lead_id AND l.stage = 'won'
  WHERE t.account_id IS NOT NULL
  ORDER BY t.account_id, t.created_at DESC
)
UPDATE "platform_client_account" a
SET "won_lead_id" = p.lead_id
FROM picked p
WHERE a.id = p.account_id
  AND a.kind = 'management_company'
  AND a.won_lead_id IS NULL;--> statement-breakpoint
ALTER TABLE "platform_client_account" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_lead" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_outbox_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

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
    RAISE EXCEPTION 'account is not a management_company' USING ERRCODE = 'GP001';
  END IF;
  IF v_ref IS NOT NULL THEN
    RETURN v_ref;
  END IF;
  -- Refused before normalization. Explicit code points, not POSIX classes: [[:cntrl:]] and [[:space:]] depend on the
  -- database locale (C1 controls and U+2028/U+2029 are not guaranteed). The list covers C0/C1 controls, soft hyphen,
  -- Hangul fillers, Arabic letter mark, bidi embeddings/isolates/marks, word joiner and invisible operators, zero-width
  -- space/joiners, U+FEFF, U+180E, U+034F, and the language tag block (U+E0000-U+E007F). This is a SAMPLE of the
  -- format category (Cf), not all of it: variation selectors and other Cf code points are not refused (CISO P2-1, accepted).
  IF coalesce(p_legal_name, '') ~ U&'[\0001-\0008\000E-\001F\007F-\009F\00AD\034F\061C\115F\1160\180E\200B-\200F\202A-\202E\2028\2029\2060-\2069\3164\FEFF\FFA0]|[\+0E0000-\+0E007F]' THEN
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
