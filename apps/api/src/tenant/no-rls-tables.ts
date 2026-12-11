// Tables with a coproperty_id column that are deliberately WITHOUT row-level security. Shared by the G-TENANT suites
// (rls-inventory.test.ts, cross-tenant-rls.test.ts), which skip these tables in their generic checks. Each entry needs a
// reason. rls-inventory.test.ts checks that each entry still exists with RLS off and no policy, so a stale entry fails.
export const NO_RLS_TENANT_TABLES: Record<string, string> = {
  // Pending-tenant list for the outbox relay (migration 0091). It holds coproperty ids and an identity sequence only. Only
  // the relay list login (gestiaph_relay) can SELECT it, and the list function returns the same ids to that role. FORCE RLS
  // would require a cross-tenant policy for the owner, which is rejected. Writes come only from the event_store triggers
  // (SECURITY DEFINER); gestiaph_relay has no INSERT, UPDATE or DELETE, and gestiaph_app has no privilege at all.
  event_store_pending_tenant:
    "outbox relay pending-tenant list (0091): ids and an identity sequence only, no RLS by design; gestiaph_relay has SELECT only, gestiaph_app has no privilege.",
  // Tenant row lock for the outbox relay (0091). Holds coproperty ids only. No RLS by design; PUBLIC and gestiaph_app have
  // no privilege at all (not even SELECT), so a tenant session cannot read or lock it. Only the SECURITY DEFINER trigger
  // (owner) touches it. Replaces advisory locks, whose keys are visible in pg_locks to every role (CISO, 0091).
  event_store_tenant_lock:
    "outbox relay tenant row lock (0091): coproperty ids only, no RLS by design; no privilege for PUBLIC or gestiaph_app, owner only.",
};
