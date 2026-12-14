-- #665: the agenda query filters by coproperty_id + ends_at and orders by (starts_at, id); status is not filtered.
-- 0102 created intranet_event_agenda_idx as (coproperty_id, status, starts_at, id), which cannot serve that order.
DROP INDEX "intranet_event_agenda_idx";--> statement-breakpoint
CREATE INDEX "intranet_event_agenda_idx" ON "intranet_event" ("coproperty_id","starts_at","id");
