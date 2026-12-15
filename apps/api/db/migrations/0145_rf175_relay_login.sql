-- RF-175 (#447): tenant outbox relay fetch/mark on its own login (gestiaph_relay, NOBYPASSRLS,
-- RELAY_DATABASE_URL). Until now only the pending-tenant LIST ran as gestiaph_relay (0091); the per-tenant
-- fetch and mark ran on the API pool as gestiaph_app inside withTenantContext (SET LOCAL ROLE gestiaph_app).
-- This migration gives the relay login SELECT and a column-scoped UPDATE(published_at) on event_store,
-- through two policies scoped by the same app.coproperty_id GUC as event_store_tenant_isolation, so the
-- relay process touches exactly one tenant's rows per transaction and cannot insert or delete events.
--
-- Rule C exception, ordered by RF-175 and following the platform-relay precedent (migration 0133): the
-- relay is not a tenant session; it connects as gestiaph_relay itself (no membership in gestiaph_app, so a
-- SET LOCAL ROLE gestiaph_app from that login is impossible), therefore the policies name gestiaph_relay.
-- The tenant predicate is unchanged (coproperty_id = app.coproperty_id). The event_store_immutable trigger
-- (0004) still allows only the published_at change, and the AFTER UPDATE trigger (0091) still maintains
-- event_store_pending_tenant inside the marking transaction's own tenant context, which the relay sets.
--
-- Who marks: the tenant relay process on the relay connection (TenantScopedOutbox in
-- events/event-store-outbox.ts), with a direct UPDATE(published_at) like PlatformOutbox.markPublished.
-- outbox_mark_published (0091) keeps its gestiaph_app EXECUTE grant untouched for any other caller; the
-- relay no longer needs it. gestiaph_app keeps SELECT/INSERT/UPDATE(published_at) with its tenant policy.
GRANT SELECT ON "event_store" TO gestiaph_relay;--> statement-breakpoint
GRANT UPDATE ("published_at") ON "event_store" TO gestiaph_relay;--> statement-breakpoint
CREATE POLICY "event_store_relay_select" ON "event_store" AS PERMISSIVE FOR SELECT TO gestiaph_relay USING ("event_store"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "event_store_relay_update" ON "event_store" AS PERMISSIVE FOR UPDATE TO gestiaph_relay USING ("event_store"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid AND "event_store"."published_at" IS NULL) WITH CHECK ("event_store"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
