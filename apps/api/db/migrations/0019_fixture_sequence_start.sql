-- The dev fixtures in modules/operations/store.ts occupy 001..011 for pqrs, reservation and
-- security_incident, so the generated ids must start at 12. 0013 created these sequences with
-- START WITH 2 for a single fixture row. The reset path (resetOperationsFixtures) already
-- advances them past the fixtures; this aligns fresh databases with that same floor.
ALTER SEQUENCE "pqrs_id_seq" RESTART WITH 12;--> statement-breakpoint
ALTER SEQUENCE "reservation_id_seq" RESTART WITH 12;--> statement-breakpoint
ALTER SEQUENCE "security_incident_id_seq" RESTART WITH 12;