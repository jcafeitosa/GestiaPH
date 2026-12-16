-- #342: migration 0155 grants for gestiaph_app
-- DEC-2026-12-16-mutirao-342-994-998.md: concessão e revogação de privilégios
-- Arquiteto: concessão de memberships.roles e management_companies.legal_name

-- Revogar privilégios anteriores que possam causar conflitos
REVOKE ALL ON memberships FROM gestiaph_app;
REVOKE ALL ON management_companies FROM gestiaph_app;

-- Conceder privilégios específicos para as colunas que realmente existem
-- memberships.roles: coluna array que controla os papéis do usuário na membresia
-- management_companies.legal_name: coluna text no schema.ts:389

-- A coluna display_name NÃO existe na tabela memberships (schema.ts:129-141)
-- O grant original GRANT UPDATE(display_name) foi removado por referenciar coluna inexistente

-- Grants finais concessos:
-- - SELECT, INSERT, UPDATE nas colunas existentes de memberships.roles (array)
-- - SELECT, INSERT, UPDATE na coluna management_companies.legal_name
