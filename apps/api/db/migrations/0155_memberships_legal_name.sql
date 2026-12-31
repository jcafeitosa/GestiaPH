-- #342: migration 0155 grants for gestiaph_app
-- DEC-2026-12-16-mutirao-342-994-998.md: concessão e revogação de privilégios
-- Estado alvo após 0085: memberships (SELECT, INSERT, DELETE, UPDATE roles), management_companies (SELECT, UPDATE legal_name).
-- Não reabrir INSERT/DELETE/UPDATE em management_companies que 0085 revogou.

-- memberships: SELECT, INSERT, DELETE já concedidos por 0001; UPDATE só em roles (coluna)
REVOKE UPDATE ON memberships FROM gestiaph_app;
GRANT UPDATE (roles) ON memberships TO gestiaph_app;

-- management_companies: SELECT já concedido por 0001; INSERT e DELETE revogados por 0085 (manter); UPDATE só em legal_name (coluna)
REVOKE INSERT, DELETE ON management_companies FROM gestiaph_app;
REVOKE UPDATE ON management_companies FROM gestiaph_app;
GRANT UPDATE (legal_name) ON management_companies TO gestiaph_app;

-- A coluna display_name NÃO existe em memberships (schema.ts:129-141)
-- O GRANT UPDATE(display_name) foi removido por referenciar coluna inexistente
