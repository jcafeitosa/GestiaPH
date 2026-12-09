# M5 PQRS: spec técnica
Status: `fixture` (rotas e handlers existem, mas os dados são em memória, sem tabela). Evidência: rotas `apps/api/src/app.ts:142-143`; handlers `apps/api/src/modules/operations/handlers.ts:46` (lista) e `:65` (criação); seed e store `apps/api/src/modules/domain/dev-fixtures.ts:193-203` e `:366-395`. Fixture em memória, sem tabela.
Gates:
- G-LEGAL-PQRS: abierto/en progreso (estado divergente entre tabelas); bloqueia GA E2 (`docs/programa/critico-consolidado.md:30`, `:85`, `:149`).
- G-OPS: en progreso; condiciona E1 (`critico-consolidado.md:33`, `:149`).
- G-TENANT: abierto; bloqueia GA E1–E6.
- G-IA: abierto/en progreso; exige human-in-the-loop para PQRS (`critico-consolidado.md:90`).

Fontes:
- [Matriz de tipos y plazos PQRS](../../product/matriz-pqrs-tipos-plazos.md) (estado `draft_pending_counsel`)
- [Mercado inicial Colombia](../../product/mercado-inicial-colombia.md) (linha M5 do catálogo)
- [Catálogo de módulos](../../programa/catalogo-modulos.md) (M5 = PQRS, P0, E1, UX-D3)

## Escopo
- Entra: radicar PQRS (petición, queja, reclamo, sugerencia, denuncia, etc.), listar, roteamento para M11/M21/M25/M33 a partir de `type_code`.
- Não entra: cálculo de plazos legais (não implementado), notificação ao consejo, respostas assistidas por IA.
- Público: residente e copropietario (criar), administrador e staff (listar), consejo (listar) — ver seção de atores.

## Atores e permissões
- Rotas reais: `apps/api/src/modules/operations/handlers.ts:46` (listar), `:65` (criar).
- Listar: `ADMIN_PH`, `STAFF`, `RESIDENTE`, `COPROPIETARIO`, `PRESIDENTE_CONSEJO`, `CONSEJERO` (`handlers.ts:46-64`).
- Criar: `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO` (`handlers.ts:65-109`).
- RBAC planejado: `legal_tenant` para resolver expedientes; não existe em `apps/api/src/auth/roles.ts`.

## Capacidades
1. Criar PQRS com `subject` de no mínimo 3 caracteres; senão retorna `invalid_subject` (`handlers.ts:65-109`).
2. Normalizar `type_code`; padrão `PQRS-PET` (`apps/api/src/modules/operations/routing.ts:17`).
3. Rotear para módulo: `PQRS-DEN` para M25, demais para M5 (`routing.ts:22`). Assunto de manutenção sugere M11 (`routing.ts`, teste `apps/api/src/modules/e2-operations-slice.test.ts:31-48`).
4. Listar PQRS por `coproperty_id` (`apps/api/src/modules/domain/dev-fixtures.ts:366`).
5. Retornar o registro com `routed_to`, `status` (`open|in_progress|closed`) e `created_at` (`packages/contracts/src/operations.ts:16-28`).
6. Calcular plazo por tipo a partir de matriz configurável. Não implementado.
7. Registrar historial de cambios de estado. Não implementado.

## Modelo de dados
- Fixture: `PqrsRecord` (`apps/api/src/modules/domain/dev-fixtures.ts:41-49`): `id`, `copropertyId`, `subject`, `type_code`, `routed_to`, `status`, `created_at`.
- Sem tabela `pqrs` em `apps/api/src/db/schema.ts` (só `management_companies`, `coproperties`, `memberships`). Sem tabela.
- Não existem campos `response_days_business`, `legal_basis_hint` nem `requires_board_notification` previstos pela matriz de produto.

## API e contratos
- `GET /v1/pqrs` real (`apps/api/src/app.ts:142`).
- `POST /v1/pqrs` real (`apps/api/src/app.ts:143`).
- Contrato: `pqrsSchema` e `pqrsListSchema` em `packages/contracts/src/operations.ts:16-28`.
- Catálogo de endpoints: `apps/api/src/app.ts:85` (`pqrs: "GET|POST /v1/pqrs"`).

## Integrações e eventos
- Não implementado. A especificação de eventos (`docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md`) prevê `domain_event` a partir de PQRS, sem produtor no código.
- Web: `apps/web/src/pages/AdminPage.tsx:17-35` (listar e criar) usa `apps/web/src/api/operations.ts` sem tipos de contrato.

## Estado real no repo (evidência)
- Fixture em memória, sem tabela: seed `pqrs-001` "Ruido en zona común", `PQRS-QUE`, `M5`, `open` (`dev-fixtures.ts:193-203`).
- Teste: residente cria PQRS (`apps/api/src/modules/p0-p1-routes.test.ts:70`). Teste: assunto de manutenção roteia a M11 (`e2-operations-slice.test.ts:31-48`).
- Reset de fixtures mantém só a primeira PQRS (`dev-fixtures.ts:515`).
- Matriz de plazos: `docs/product/matriz-pqrs-tipos-plazos.md` está em `draft_pending_counsel`; o código não tem plazos.

## Critérios de aceite para desenvolvimento
- Teste: `POST /v1/pqrs` com `subject` de 2 caracteres retorna erro `invalid_subject`.
- Teste: tipo `PQRS-DEN` roteia para `M25`; tipo desconhecido cai em `PQRS-PET`.
- Teste: residente não lista PQRS de outra `coproperty_id` (fuga zero).
- Teste: plazo calculado vem da matriz configurada, nunca hardcoded (quando a matriz existir).
- Teste: nenhuma resposta gerada por IA sai sem aprovação humana (G-IA).

## Riscos e dependências
1. Plazos legais não validados por advogado (G-LEGAL-PQRS). Não prometer prazo nem validade jurídica.
2. Dados em memória: perda total a cada reinício; não usar em produção.
3. Roteamento para M25 depende de G-LEGAL-OPS.
4. Sem RLS validado (G-TENANT).
5. Copy de respostas ao residente: sem texto aprovado.

## Fora de escopo nesta fase
- Cálculo automático de plazos, notificação ao consejo, respostas assistidas por IA, anexos.

## Backlog
- M5-1: tabela `pqrs` com RLS e migration. Épica E1. Depende de G-TENANT.
- M5-2: matriz de tipos e plazos configurável por tenant. Épica E1. Depende de G-LEGAL-PQRS.
- M5-3: histórico de estados `pqrs_event`. Épica E1.
- M5-4: contrato completo (plazo, vencimiento, historial) em `packages/contracts/src/operations.ts`. Épica E1.
- M5-5: teste de roteamento M5/M11/M25/M33 e fuga cross-tenant. Épica E1.
- M5-6: review humano antes de qualquer resposta com IA. Épica E6 ext. Depende de G-IA.
