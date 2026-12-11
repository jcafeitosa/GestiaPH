# Parecer CISO: M24 fatia 1 (proveedores), PR #583

Commit revisado: 73db5180, branch claude/m24-proveedores. Data: 2026-12-11.
Fora de escopo: G-TENANT (RESET ROLE na conexão dona), conhecido.

## Veredito: APROVADO COM CONDIÇÕES

Nenhum vazamento entre tenants encontrado. Nenhum achado bloqueante. As condições são de baixa severidade
e podem ser cumpridas antes do merge ou registradas como dívida com dono.

## Evidência (executada, não só lida)

Banco de teste conectado como gestiaph_owner (não superuser; gestiaph_app tem rolsuper=f, rolbypassrls=f):

- vendors e contracts: relrowsecurity=t e relforcerowsecurity=t.
- Uma policy cada (vendors_tenant_isolation, contracts_tenant_isolation), FOR ALL, USING e WITH CHECK por
  coproperty_id = nullif(current_setting('app.coproperty_id', true), '')::uuid (falha fechada sem contexto).
- Grants de gestiaph_app: vendors SELECT, INSERT e UPDATE só nas colunas name, category, contact_*, status,
  status_reason, updated_at; contracts SELECT, INSERT. Sem DELETE. tax_id, tax_id_type, country_code e colunas de
  idempotência são imutáveis por privilégio, não só por código.
- `REQUIRE_DB=1 bun test` em cross-tenant-probes-proveedores, rls-inventory e modules/proveedores: 219 pass, 0 fail
  (inclui as 4 provas A para B por tabela: leitura, INSERT recusado, UPDATE 0 linhas, DELETE 0 linhas, e inventário
  FORCE/policy/WITH CHECK).

## Verificações pedidas

1. FORCE RLS e policy por coproperty_id: OK (migration 0098, linhas de FORCE e CREATE POLICY; provado acima).
2. Grants mínimos: OK. FK composta contracts(vendor_id, coproperty_id) para vendors(id, coproperty_id) impede
   contrato apontar para fornecedor de outro tenant mesmo pela conexão dona.
3. Escopo do tenant nas queries: OK. Todo método de drizzle-repository.ts roda em withTenantContext e filtra por
   scope.copropertyId (linhas 118, 129, 173, 191, 217, 240, 257, 305); inserts gravam scope.copropertyId
   (linhas 142, 270). O corpo nunca fornece coproperty_id (schemas de entrada não o aceitam; handlers.ts:182, 319).
   O scope vem de requireTenantContext (sessão e membership, roles de membership) e o handler exige path igual
   ao contexto (handlers.ts:116).
4. Unblock: autorizado no servidor duas vezes (handlers.ts:277 pelo gate de roles; use-cases.ts:244 pelo
   VENDOR_UNBLOCK_ROLES, roles da membership, não do cliente). Motivo obrigatório (handlers.ts:285,
   vendors.ts:184), máx. 500. PATCH não consegue sair de blocked (vendors.ts:149). Auditoria: evento
   vendor.status.unblocked.v1 com actor, from, to, reason e idempotency_key gravado na mesma transação do UPDATE
   (drizzle-repository.ts:83-110, 224); UPDATE condicional por status (CAS, linha 217) evita evento duplicado.
5. Idempotência por tenant: OK. UNIQUE(coproperty_id, idempotency_key) em vendors e contracts; lookups filtram por
   coproperty (linhas 129, 257); unblock filtra por coproperty e stream do fornecedor (linhas 240-241).
   Corrida resolvida por releitura por chave no mesmo tenant. Chave igual em outro tenant não colide nem vaza.
6. SQL concatenado: nenhum. Drizzle parametrizado; o único fragmento sql cru (drizzle-repository.ts:243) usa
   parâmetro `${key}`.
7. Mensagens de erro: OK. Textos fixos em MESSAGES (handlers.ts:36-69), sem eco de entrada nem de dados. Erros de
   constraint mapeados por nome, não pela mensagem. Fornecedor de outro tenant e id não-UUID dão o mesmo 404
   (vendor_not_found), via RLS. Path com coproperty diferente do contexto dá 403 genérico, sem revelar existência.

## Achados

| # | Sev. | Onde | Achado |
|---|------|------|--------|
| 1 | Baixa | drizzle-repository.ts:276 | amount_minor é gravado com `Number(bigint)` e a coluna é bigint mode number (schema.ts:1836). O contrato de entrada limita a Number.MAX_SAFE_INTEGER (packages/contracts/src/proveedores.ts:78), então não há perda hoje; o limite é a única defesa e o schema de resposta (linha 92) não o repete. Integridade, não isolamento. |
| 2 | Baixa | use-cases.ts:249, drizzle-repository.ts:240 | A chave de idempotência do unblock é escopada por fornecedor, não por rota/tenant global. A mesma chave usada em dois fornecedores do mesmo tenant não é detectada como reuso. Sem vazamento; só semântica de replay mais fraca que a de create. |
| 3 | Baixa | drizzle-repository.ts:218-223 | PATCH só de campos (sem status) não tem guarda de concorrência; last-writer-wins em name, category e contatos. Sem impacto de segurança. |
| 4 | Info | migration 0098 (policy TO public) | Policy para `public` em vez de gestiaph_app, igual às demais tabelas tenant desde 0020. Aceitável porque os outros roles não têm grant. |
| 5 | Info | contracts | Sem UPDATE para gestiaph_app: contratos são imutáveis na fatia 1 (status vencido/terminado não tem escrita). A prova de probe espera o 42501 de grant. Revisar quando a transição de status de contrato entrar (novo grant por coluna, não UPDATE geral). |
| 6 | Info | PII | vendors guarda contact_email e contact_phone em claro. Cobertos por RLS e retorno só a roles de leitura da matriz. Confirmar com a política de PII/retenção antes de M24-2. |

## Condições

1. Antes do merge: o CI deve rodar `REQUIRE_DB=1` (o guard T-2 do arquivo de probes falha sem banco) e os scanners
   CodeQL e Semgrep do projeto com resultado verde neste commit. Não os executei aqui; exijo o resultado no PR.
2. Achado 1: repetir o teto MAX_SAFE_INTEGER no schema de resposta ou em teste de contrato, ou registrar a dívida.
3. Achado 2: decidir e documentar (spec ou comentário) se o escopo da chave de unblock por fornecedor é intencional.
4. Achados 5 e 6: registrar como pendências de M24-2 (grant por coluna para status de contrato; revisão de PII).

## Memória sugerida (para a sessão principal)

Fonte: execução deste parecer. A prova de RLS deve vir de gestiaph_owner/gestiaph_app; o ambiente de teste em
/tmp/m24env.sh (não impresso) permite rodar `REQUIRE_DB=1 bun test` nos arquivos de tenant e proveedores.
