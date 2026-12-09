# M31 Cambio de administradora (traspaso): spec técnica
Status: `spec-only`. Evidência: não há rota, job, tabela `migration_admin_request` nem fixture de traspaso. Existe apenas a base de dados que o traspaso usaria: `coproperties.managementCompanyId` NOT NULL (`apps/api/src/db/schema.ts:33-35`; `apps/api/db/migrations/0000_better_auth_core.sql:3`) e RLS por `app.management_company_id` (`apps/api/src/tenant/rls.ts:41`). Nenhuma rotina altera esse vínculo.
Gates:
- G-MIGRATION-ADMIN: divergente no `docs/programa/critico-consolidado.md`: `en progreso` (linha 69) vs `abierto` (linha 122). Bloqueia GA de M31. Falta dictamen Legal L1–L4.
- G-FISC: `en progreso` (linha 31): corte fiscal e facturación electrónica.
- G-LEGAL-OPS: aberto (linha 43): plazo de lectura post-corte e promessa de «cero pérdida de datos».
- G-CAMBIO-VINCULOS: `propuesto`: é sobre contador e abogado, não sobre administradora. Não confundir.
Fontes: [modulo-cambio-administradora](../../product/modulo-cambio-administradora.md), [catalogo-modulos](../../programa/catalogo-modulos.md) (linha 68 define M31 = cambio de administradora; linhas 220 e 284 definem M31 = transferências e conciliação; ver Riscos), [blueprint-tenant-rls](../../architecture/blueprint-tenant-rls.md), [modulo-cambio-contador-abogado](../../product/modulo-cambio-contador-abogado.md).

## Escopo
Entra: traspaso de uma copropiedad (`coproperty_id` estável) de uma administradora saliente para uma entrante, com consentimento tripartito, máquina de estados, migração de dados de 7 itens, corte fiscal em T0, troca de titular Wompi e cutover de `management_company_id`.
Não entra: mudança de `coproperty_id` (fusão de conjuntos); migração entre regiões ou shards; automação judicial ou notarial; facturación electrónica (fora do núcleo v1).
Público: P-ADM (copropiedad), administradoras saliente e entrante (L1/L2), P-CON, consejo (fase 2). Shell: `/admin`, `/director`, DB-D.

## Atores e permissões
- Papéis reais: `director`, `admin_ph`, `accountant`, `presidente_consejo` (`apps/api/src/auth/roles.ts:6-19`). Não há papel «administradora saliente» ou «entrante» no código.
- RBAC real: nenhum para M31. O vínculo de administradora é único por conjunto (`coproperties.managementCompanyId`, `schema.ts:33`); o RLS usa `app.management_company_id` (`rls.ts:41`).
- Planejado: copropiedad inicia (sem acesso a dados da administradora); saliente confirma e tem leitura pós-corte; entrante aceita após convite. Permissões de cada parte definidas no doc, não no código.

## Capacidades (testáveis)
1. Criar solicitud M31 em `draft` e enviar a `pendiente_saliente` e `pendiente_entrante`.
2. Exigir os três consentimentos com timestamp, usuário, IP e versão de termos; sem os três, o caso fica em `BLOCKED_CONSENT` e não avança.
3. Exportar inventario de 7 itens (unidades e coeficientes; copropietarios; PQRS; cartera a T0; documentos; usuarios de portería; IoT) com hash.
4. Fechar período fiscal em T0 (`fiscal_period.closed_at = T0`) sob workflow Legal+CFO.
5. Trocar titular Wompi sem recriar `coproperty_id`, com webhook idempotente.
6. Executar cutover atômico: atualizar `coproperty.management_company_id`, revogar memberships da saliente, ativar entrante, passar saliente a leitura.
7. Gravar histórico em `coproperty_management_history` com `old_management_company_id`, `new_management_company_id`, `cutover_at`, `actor_user_id`.
8. Modo de manutenção residente durante `en_migración`.

## Modelo de dados
- Real: `coproperties.managementCompanyId` NOT NULL (`apps/api/src/db/schema.ts:33-35`; `apps/api/db/migrations/0000_better_auth_core.sql:3`). Contradiz o doc, que diz «nullable só em P-AUTO» (`modulo-cambio-administradora.md`, bloco «Modelo de datos»). Decidir antes de codificar.
- Real: `managementCompanies` (`schema.ts:11-27`), `memberships` com `managementCompanyId` (`schema.ts:50-70`).
- Planejado, sem tabela: `migration_admin_request`, `coproperty_management_history`, `user_coproperty_membership`.

## API e contratos
Não implementado. Nenhuma rota `/v1/admin-transfer*` ou `administradora_transfer` em `apps/api/src/app.ts`. Sem contrato em `packages/contracts/src/`.

## Integrações e eventos
- M28 (diretório de administradoras licenciadas): não implementado.
- M38 (Google Workspace, revogação de tokens): não implementado.
- M12 (credenciais MQTT, reprovisionamento): não implementado.
- Wompi: webhook e titular em `apps/api/src/wompi/webhook.ts` existem para o conjunto, mas não há troca de titular.
- M36 (firma tripartita): não implementado.
- M34 (auditoria imutável do traspaso): não implementado.
- Eventos planejados: `admin_transfer.consent_recorded`, `admin_transfer.cutover_completed`, `admin_transfer.cancelled`.

## Estado real no repo (evidência)
- `apps/api/src/db/schema.ts:29-48`: `coproperties` com `management_company_id` NOT NULL e policy RLS `coproperties_tenant_isolation`.
- `apps/api/src/tenant/rls.ts:41`: `app.management_company_id` é setado no contexto de transação.
- `apps/api/src/tenant/dev-store.ts:4,17-47`: única administradora de fixture (`DEV_MANAGEMENT_COMPANY_ID`).
- Nenhum handler de traspaso, nenhuma migração de dados, nenhum teste.

## Critérios de aceite para desenvolvimento
1. Cutover negado sem os três consentimentos: teste de estado `BLOCKED_CONSENT`.
2. Após cutover, a saliente não lê nem escreve o `coproperty_id`: teste de RLS com `app.management_company_id` da saliente.
3. Após cutover, a entrante lê e escreve: teste positivo.
4. Histórico grava `old` e `new`: teste de linha em `coproperty_management_history`.
5. Falha antes do commit reverte tudo: teste de transação atômica.
6. Falha após commit não faz rollback automático (decisão do doc): teste que documenta o estado e aciona playbook manual.
7. `unit_id` e `coproperty_id` não mudam: teste de identidade.

## Riscos e dependências (máx 5)
1. «Cero pérdida de datos» sem dictamen (G-LEGAL-OPS, G-FISC). Não prometer.
2. Divergência de identidade do módulo: M31 = traspaso (`catalogo-modulos.md:68`) vs M31 = transferências e conciliação (linhas 220 e 284). Decidir antes de planejar.
3. Divergência de prazos no doc: co-visibilidade da saliente de 30 dias (lectura post-corte) vs máx 7 dias (`modulo-cambio-administradora.md`, «Ventana M31 — saliente») vs hypercare de 14 dias. Escolher um e registrar.
4. Dependência de M38, M12, M28 e Wompi; sem eles o cutover completo não é possível.
5. Dois admins com escrita simultânea: exige lock e janela `en_migración`, ainda não implementados.

## Fora de escopo nesta fase
Fusão de conjuntos (troca de `coproperty_id`); migração entre regiões; automação judicial ou notarial; faturação electrónica; rollback automático após commit.

## Backlog (IDs `M31-<n>`)
- M31-1: decisão de identidade do módulo e de nulabilidade de `management_company_id`. E1 ext. Bloqueante.
- M31-2: modelo `migration_admin_request` e `coproperty_management_history` com RLS. E1 ext. G-MIGRATION-ADMIN.
- M31-3: máquina de estados e consentimentos tripartitos com evidência. E1 ext. G-MIGRATION-ADMIN, G-LEGAL-OPS.
- M31-4: exportação do inventario de 7 itens com hash. E1 ext. Depende de M1 e M8.
- M31-5: corte fiscal em T0 e bloqueio de asientos. E4 ext. G-FISC.
- M31-6: troca de titular Wompi sem recriar `coproperty_id`. E4 ext. Depende de wompi/webhook.ts.
- M31-7: cutover atômico de `management_company_id` com teste de RLS. E4 ext. G-MIGRATION-ADMIN.
