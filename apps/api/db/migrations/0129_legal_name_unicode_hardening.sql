-- #677 (ONB-1 #524, CISO P1-1/P2-1): widen the legal-name refusal in platform_create_tenant_shell from a sample
-- of the format category to every Cf and Cc code point. 0104 already refused C0/C1, bidi marks/controls, zero-width
-- space/joiners, fillers and the tag block; it still missed Cf code points such as U+0600-U+0605, U+06DD, U+070F,
-- U+0890-U+0891, U+08E2, U+206A-U+206F, U+FFF9-U+FFFB, U+110BD, U+110CD, the Egyptian format controls
-- (U+13430-U+1345F), the shorthand/musical format controls (U+1BCA0-U+1BCA3, U+1D173-U+1D17A) and the language
-- tags (U+E0001, U+E0020-U+E007F). The list below is the union of the Cf/Cc categories across the Unicode version
-- shipped with the test runtime (16) and older ones, as explicit code points: never POSIX classes, whose meaning
-- depends on the database locale. Extras beyond Cf/Cc that render invisible or as blank and can disguise a legal
-- name stay refused: U+2028/U+2029 (Zl/Zp), the Hangul fillers (U+115F, U+1160, U+3164, U+FFA0), U+034F, the
-- variation selectors (U+FE00-U+FE0F) and the whole tag/variation-selector-supplement plane block
-- U+E0000-U+E01EF. Only Cc whitespace (U+0009-U+000D) is exempted here because the normalization below collapses
-- it to a space; U+0000 cannot occur in a Postgres text value. Function body identical to 0104 except the refusal.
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
  IF v_kind IS DISTINCT FROM 'management_company' THEN
    RAISE EXCEPTION 'account is not a management_company' USING ERRCODE = 'GP001';
  END IF;
  IF v_ref IS NOT NULL THEN
    RETURN v_ref;
  END IF;
  IF coalesce(p_legal_name, '') ~ U&'[\0001-\0008\000E-\001F\007F-\009F\00AD\034F\0600-\0605\061C\06DD\070F\0890-\0891\08E2\115F\1160\180E\200B-\200F\2028\2029\202A-\202E\2060-\206F\3164\FE00-\FE0F\FEFF\FFF9-\FFFB\FFA0]|[\+0110BD\+0110CD\+013430-\+01345F\+01BCA0-\+01BCA3\+01D173-\+01D17A\+0E0000-\+0E01EF]' THEN
    RAISE EXCEPTION 'legal name holds control or bidi characters' USING ERRCODE = '22023';
  END IF;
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
$$;
