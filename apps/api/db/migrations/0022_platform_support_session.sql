-- G-PLATFORM-ADMIN (PLAT-16): support sessions enforced in the database.
-- A session is a time-boxed grant from a platform operator or support user to read one coproperty.
-- TTL is at most 4 hours (CHECK), the reason is required (CHECK), and rows are append-only (trigger).
-- Operator and coproperty ids are plain references, without foreign keys: an append-only log must not block
-- deleting a user or a coproperty, and must not be rewritten to do so.
CREATE TABLE "platform_support_session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"operator_user_id" text NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "platform_support_session_reason_check" CHECK (char_length("platform_support_session"."reason") between 10 and 500),
	CONSTRAINT "platform_support_session_ttl_check" CHECK ("platform_support_session"."expires_at" > "platform_support_session"."started_at" and "platform_support_session"."expires_at" <= "platform_support_session"."started_at" + interval '4 hours')
);
--> statement-breakpoint
ALTER TABLE "platform_support_session" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_support_session" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_support_session_operator_select" ON "platform_support_session" AS PERMISSIVE FOR SELECT TO public USING ("platform_support_session"."operator_user_id" = current_setting('app.user_id', true));--> statement-breakpoint
CREATE POLICY "platform_support_session_operator_insert" ON "platform_support_session" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("platform_support_session"."operator_user_id" = current_setting('app.user_id', true));--> statement-breakpoint
-- Append-only: no UPDATE or DELETE, for any role, including the table owner.
CREATE OR REPLACE FUNCTION "platform_support_session_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'platform_support_session is append-only';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "platform_support_session_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_support_session" FOR EACH ROW EXECUTE FUNCTION "platform_support_session_append_only"();--> statement-breakpoint
-- True while the current operator holds an unexpired support session on the coproperty.
CREATE OR REPLACE FUNCTION "platform_support_session_active"(p_coproperty_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM "platform_support_session" s
    WHERE s.coproperty_id = p_coproperty_id
      AND s.operator_user_id = current_setting('app.user_id', true)
      AND s.expires_at > now()
  );
$$;--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_support_session" TO gestiaph_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "platform_support_session_active"(uuid) TO gestiaph_app;
