-- Least privilege for the runtime role (CTO review, #210). 0001 granted gestiaph_app full DML on the three
-- tenancy anchor tables. The API never deletes from them, never updates management_companies or memberships,
-- and only accepting an invitation inserts a membership. Creating tenants belongs to the platform onboarding
-- flow, which will get its own narrow grant and policy. RLS stays as it is: this removes privileges only.
-- UPDATE on coproperties stays: services lock the row with SELECT ... FOR UPDATE (coefficient versions,
-- directorio), and PostgreSQL requires UPDATE privilege for any row lock. RLS limits it to the scoped coproperty.
REVOKE INSERT, DELETE ON "management_companies", "coproperties" FROM gestiaph_app;--> statement-breakpoint
REVOKE UPDATE ON "management_companies" FROM gestiaph_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON "memberships" FROM gestiaph_app;
