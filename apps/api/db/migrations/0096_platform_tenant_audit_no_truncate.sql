-- CISO follow-up on ONB-1 (#276): TRUNCATE bypasses the row-level UPDATE/DELETE trigger, so the audit trail
-- gets a statement-level BEFORE TRUNCATE guard too (same pattern as the M53 trail).
CREATE TRIGGER "platform_tenant_creation_audit_no_truncate" BEFORE TRUNCATE ON "platform_tenant_creation_audit" FOR EACH STATEMENT EXECUTE FUNCTION "platform_tenant_creation_audit_append_only"();
