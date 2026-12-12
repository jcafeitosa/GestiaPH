-- ONB-1 `tenant_created` (M62). The platform creates only the tenant shell: one management_companies row.
-- gestiaph_app has no INSERT on management_companies (0082), so creation goes through one SECURITY DEFINER function
-- restricted to platform_operator. Every call that creates a shell writes an append-only audit row.
-- Hand-written platform SQL: no drizzle snapshot.
CREATE TABLE "platform_tenant_creation_audit" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "account_id" uuid NOT NULL REFERENCES "platform_client_account"("id"),
  "management_company_id" uuid NOT NULL,
  "actor_id" text NOT NULL,
  "at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_tenant_creation_audit_account_unique" UNIQUE ("account_id")
);--> statement-breakpoint
ALTER TABLE "platform_tenant_creation_audit" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_tenant_creation_audit" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_tenant_creation_audit_select" ON "platform_tenant_creation_audit" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support')));--> statement-breakpoint
CREATE POLICY "platform_tenant_creation_audit_insert" ON "platform_tenant_creation_audit" AS PERMISSIVE FOR INSERT TO public WITH CHECK (actor_id = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
CREATE OR REPLACE FUNCTION "platform_tenant_creation_audit_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'append-only table: % is immutable', TG_TABLE_NAME;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "platform_tenant_creation_audit_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_tenant_creation_audit" FOR EACH STATEMENT EXECUTE FUNCTION "platform_tenant_creation_audit_append_only"();--> statement-breakpoint
GRANT SELECT ON "platform_tenant_creation_audit" TO gestiaph_app;--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE ON "platform_tenant_creation_audit" FROM gestiaph_app;--> statement-breakpoint
-- Creates the shell for a management_company account and links platform_client_account.ref_id. Idempotent: a linked
-- account returns its existing id. The function sets the tenant scope only for the insert and restores the caller's value.
CREATE OR REPLACE FUNCTION "platform_create_tenant_shell"(p_account_id uuid, p_legal_name text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  v_user text := current_setting('app.user_id', true);
  v_prev text := coalesce(current_setting('app.management_company_id', true), '');
  v_kind text;
  v_ref uuid;
  v_id uuid;
  v_name text := btrim(coalesce(p_legal_name, ''));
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
