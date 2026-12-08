-- E0 skeleton (ADR-001). Apply with Drizzle/Knex in E0.2 when DATABASE_URL is wired.
-- Domain tables must include coproperty_id UUID NOT NULL unless listed as global.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS management_companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS coproperties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  management_company_id UUID NOT NULL REFERENCES management_companies (id),
  display_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memberships (
  user_id UUID NOT NULL,
  coproperty_id UUID NOT NULL REFERENCES coproperties (id),
  management_company_id UUID NOT NULL REFERENCES management_companies (id),
  roles TEXT[] NOT NULL,
  PRIMARY KEY (user_id, coproperty_id)
);

ALTER TABLE coproperties ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;

CREATE POLICY coproperties_tenant_isolation ON coproperties
  USING (id = current_setting('app.coproperty_id', true)::uuid);

CREATE POLICY memberships_tenant_isolation ON memberships
  USING (coproperty_id = current_setting('app.coproperty_id', true)::uuid);