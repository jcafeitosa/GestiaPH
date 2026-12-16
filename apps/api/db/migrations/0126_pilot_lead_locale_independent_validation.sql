-- Locale-independent validation for the public pilot lead (issue #678, CISO P1-2 follow-up).
-- Migration 0090 validated the e-mail with [^@[:space:]], whose meaning depends on the database LC_CTYPE:
-- in the C locale it is only ASCII whitespace, so U+0080-U+009F (C1 controls, incl. U+0085 NEL) and the
-- Unicode spaces escaped. The classes below are explicit code points (U&'\xxxx'), never POSIX classes,
-- so the rejection is identical under every locale. Only the validation changes; the rest of the
-- function (rate limit, consent, dedupe) is migration 0090 unchanged.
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
  -- Explicit controls refused in the name/company: C0 except the whitespace U+0009-U+000D (the caller trims it),
  -- DEL and all of C1 (U+007F-U+009F). In the e-mail, nothing below U+0020, no DEL/C1, and no Unicode space
  -- (NBSP, U+1680, U+2000-U+200A, U+2028/U+2029, U+202F, U+205F, U+3000) or U+FEFF anywhere.
  IF char_length(btrim(coalesce(p_name, ''))) NOT BETWEEN 2 AND 200
     OR char_length(btrim(coalesce(p_company, ''))) NOT BETWEEN 2 AND 200
     OR coalesce(p_name, '') ~ U&'[\0001-\0008\000E-\001F\007F-\009F]'
     OR coalesce(p_company, '') ~ U&'[\0001-\0008\000E-\001F\007F-\009F]'
     OR char_length(coalesce(p_email, '')) > 254
     OR coalesce(p_email, '') !~ U&'^[^@\0001-\0020\007F-\009F\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]+@[^@\0001-\0020\007F-\009F\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]+\\.[^@\0001-\0020\007F-\009F\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]+$' THEN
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
    hits = CASE WHEN (now() - r.window_start) > make_interval(secs => c_rate_window) THEN 1 ELSE r.hits + 1 END,
    window_start = CASE WHEN (now() - r.window_start) > make_interval(secs => c_rate_window) THEN now() ELSE r.window_start END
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