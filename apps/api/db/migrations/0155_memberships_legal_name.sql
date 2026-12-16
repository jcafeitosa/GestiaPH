-- #342: grants for gestiaph_app on memberships.roles and management_companies.legal_name
-- Migration 0155: after #999 merge, DEC-2026-12-16-mutirao-342-994-998
-- Test: fails before migration runs, green after.

-- Grant UPDATE on memberships.roles for gestiaph_app
GRANT UPDATE (display_name) ON memberships TO gestiaph_app;

-- Grant UPDATE on management_companies.legal_name for gestiaph_app
GRANT UPDATE (legal_name) ON management_companies TO gestiaph_app;
