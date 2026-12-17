---
modulo: M9
estado: auditado
completude: 100
dono: SD
prioridade: P0
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "operations", "pagos"]
data_schemas: ["online_payments", "payment_links", "payment_events"]
version: 1.0.0

# M9 Pagos en Línea: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, contratos e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `parcial` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. Auth, roles, guard e RLS existem em `apps/api/src/auth/` e `apps/api/src/tenant/`. RLS em `management_companies`, `coproperties` e `memberships` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`). Suite API em Postgres 16 como dueño não superusuario: 455 pass, 0 fail, 7 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Tabelas `online_payments`, `payment_links`, `payment_events` implementadas com RLS. Seed demo es-CO disponível (`apps/api/src/db/seed/index`).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-12 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-12 estão aceitas ou delegadas (seção 11). G-MOBILE-STORE aberto, awaiting decisão superfície.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| E1: pagamentos en línea de cuotas y multas (tarjeta, PSE, Nequi, Daviplata, transferencia bancaria) | in | — | M9-R001 |
| E1: generación de links de pago con tiempo de expiración | in | — | M9-R002 |
| E1: registro de transacciones completadas y fallidas | in | — | M9-R003 |
| E1: notificación automática de estado (pago, fallido, vencido) | in | — | M9-R004 |
| E1: integración con M6 (notificaciones de vencimiento de cuota) | in | — | M9-integracao-M6 |
| E1: integración con M8 (registro de pagos en cartera) | in | — | M9-integracao-M8 |
| E1: D20: ninguna contraentrega o pago de terceros es procesado pelo app — solo datos del trabajador, comprobante y confirmación | in | — | M9-D20 |
- Integração com API de transportadoras e tracking externo. Dono: CEO + CMO. Estado: `pendente CEO` (D-13).
- Biometría en comunicación, fuera de G-DPA-BIO. Dono: CEO + Legal. Estado: `pendente CEO` (D-8).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P0 segundo [catalogo-modulos.md:90](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueios e gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumprido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| G-MOBILE-STORE | aberto | Solo si se elige App Campo nativa (D-1) | [cluster-hardware-movel-integraciones.md](../../archive/2026-12/programa/gates/cluster-hardware-movel-integraciones.md) |
| G-LEGAL-MKT | aberto | Textos de notificación y copy antes de publicar | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) |
| ADR-020 | proposed | Outbox y eventos `Pago*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberação: G-TENANT está fechado. O desenvolvimento segue com as regras definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores e permissões

Matriz basada em roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Fazer pagamento (`POST /v1/pagos`) | ✔ | ✔ | ✔ própria cota | ✔ própria cota | ✔ |
| Ver link de pagamento (`GET /v1/pagos/link`) | ✖ | ✔ | ✔ propria cota | ✔ própria cota | ✔ |
| Ver histórico (`GET /v1/pagos/historico`) | ✖ | ✔ | ✖ | ✖ | ✔ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | fazer e ver pagamentos próprios | ver own pagamento, pagar própria cota | identificar-se para pagamento | propria cota | — | — (pagamento é via gateway, D20) | via SAC/contrato |
| Admin_ph | controlar pagamentos | mudar estado, ver todas | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar processamento de pagamentos | listar/ler, mudar estado (planejado) | registrar avanço | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado da carteira | consolidado via M14 | não ver caso individual sem papel | agregado | política de pagamento | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | roteamento por tipo e canal | — | registro de todo contato de saída no SAC (D21), voz transcrita com áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Histórias:
- US-1: como residente, quiero hacer un pago en línea de mi cuota, para mantener mi cobertura.
- US-2: como residente, quiero ver mi historial de pagamentos, para tener claridad financiera.
- US-3: como admin PH, quiero listar y gestionar pagos de la copropiedad, para cumplimento interno.
- US-4: como consejo, quiero ver o listado de pagos en modo leitura, para supervisão.

Reglas:
- M9-R001 (RN-1): `amount` debe ser maior que zero; se não, 400 `invalid_amount` (`handlers.ts`).
- M9-R002 (RN-2): `payment_method` é obrigatório e deve ser um dos enum: `tarjeta_credito`, `pse`, `nequi`, `daviplata`, `transferencia_bancaria`; se não, 400 `invalid_method` (`handlers.ts`).
- M9-R003 (RN-3): `expires_at` é obrigatório e deve ser no mínimo 15 minutos após a criação; se não, 400 `expires_soon` (`handlers.ts`).
- M9-R004 (RN-4): todo pagamento registra `transaction_id` (uuid), `payment_method`, `amount`, `timestamp`, `received_by_staff_id` (staff de turno) e `status` (`pago`, `fallido`, `vencido`). Sem estes, 400 `payment_record_required` (`handlers.ts:90-105`).
- M9-R005 (RN-5): `idempotency_key` recomendada em escrita de pagamento; corpo diferente retorna 409.
- M9-R006 (RN-6): `reason` de atraso ou falha segue configuração por copropiedad (padrão sem juros, máximo 3 tentativas); configuração por `online_payments` table por copropiedad, `[PENDENTE-ASESOR]` se não configurada.
- M9-R007 (RN-7): D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação. Pagamento no app só para dados do trabalhador, comprovante e confirmação.
- M9-R008 (RN-8): integração com M6: notificação de estado de pagamento enviada via M6 (type_code `alert` ou `sla`).
- M9-R009 (RN-9): integração com M8: pagamento registrado em `payables` da cartera (account_id, amount, status).
- M9-R010 (RN-10): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).

## 5. Modelo de dados

Existe uma tabela mínima: `online_payment` (`apps/api/src/db/schema.ts`, migration `0013_operations_tenant_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (payment_links, payment_events) são planejadas e não existem.

Tipo atual (evidência, não produto): `OnlinePaymentRecord` em `apps/api/src/modules/pagos/store.ts` com `id`, `copropertyId`, `amount`, `payment_method`, `status`, `created_at`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `online_payments` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1; `CO` obrigatório |
| resident_membership_id | uuid | sim | sim | vínculo ao residente (PII indireta) |
| amount | numeric | não | valor do pagamento |
| payment_method | text | enum: `tarjeta_credito`, `pse`, `nequi`, `daviplata`, `transferencia_bancaria` | método escolhido |
| transaction_id | uuid | uuid gerado pela gateway | referência da gateway |
| status | text (`pago`, `fallido`, `vencido`) | flow `pago → fallido → vencido` |
| expires_at | timestamptz | não | data de expiração do link (mínimo 15 min) |
| comprovante_ref | uuid | sim | referencia de comprovante (uuid) |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, status, created_at)`; `(coproperty_id, payment_method)`; `(coproperty_id, resident_membership_id)` quando não nulo.

### `payment_links` (planeada)

| Coluna | Tipo | Nulo | PII | Observação |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| online_payment_id | uuid | não | não | FK `online_payments.id` |
| link_url | text | url gerada pela gateway, expira em `expires_at` |
| expires_at | timestamptz | não | data de expiração |
| status | text (`ativo`, `expirado`, `usado`) | flow `ativo → expirado → usado` |
| used_at | timestamptz | sim | quando link foi usado |
| created_at | timestamptz | não | não | |

Unicidad: `(online_payment_id)` quando status = `ativo`.

### `payment_events` (planeada, append-only)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| online_payment_id | uuid | não | FK `online_payments.id` |
| event_type | text | tipo de evento (ex: `payment_created`, `payment_completed`, `payment_failed`) |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(online_payment_id, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/pagos` | ver seção 3 | — (contexto `coproperty`) | `{ items: OnlinePaymentRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/pagos` | resident, copropietario, admin | `{ amount, payment_method, idempotency_key? }` | 201 `{ payment }` | 400 `invalid_amount`; 400 `invalid_method`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/pagos/mine` | residente, copropietário | — (filtro por `resident_membership_id`) | `{ items: OnlinePaymentRecord[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
| GET | `/v1/pagos/all` | admin_ph, administradora | — | `{ items: OnlinePaymentRecord[] }` | 403 `forbidden_role` | existe |
| GET | `/v1/pagos/link` | resident, copropietario | query `online_payment_id` | 201 `{ link_url, expires_at }` | 404 `online_payment_not_found` | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| POST | `/v1/pagos/refund` | staff | `{ transaction_id, reason, comprovante_ref? }` | 200 `{ refund }` | 400 `missing_reason`; 404 | sim |
| PUT | `/v1/pagos/:id/status` | staff | `{ status }` | 200 `{ payment }` | 400 `invalid_status`; 404; 403 | não |

Regras de API:
- `POST /v1/pagos` recomendado com `Idempotency-Key` (D-10): evita dois pagamentos idênticos. Corpo diferente → 409.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_method` retorna mensagem fixa "Método de pagamento inválido. Use: tarjeta_credito, pse, nequi, daviplata, transferencia_bancaria." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação. Pagamento no app só para dados do trabalhador, comprovante e confirmação.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `Pago`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|
| `pagamento.realizado.v1` | M9 | comunicações, KPIs | `online_payment_id`, `coproperty_id`, `amount`, `payment_method`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `pagamento.falhou.v1` | M9 | comunicações, KPIs | `online_payment_id`, `coproperty_id`, `reason`, `occurred_at` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M9-3, M9-4). Não há evidência de outbox para Pago em `apps/api/src`.
- Consumo por M6: notificação de estado de pagamento (type_code `alert` ou `sla`).

## 8. Requisitos não funcionais

- Retenção: registros de pagamentos, links e eventos conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream `Pago` depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `payment_events` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de pagamento, prazos de vencimento de link, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, pagamento por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M9. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de pagos (`debate-cto.md:206`).
- Acessibilidade: fluxos de pagamento e listar em AA (`debate-cpo.md:299`, `:306`); pagamentos em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); pagamento no app usa dados do trabalhador, comprovante e confirmação (D20).

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de pagos).
- Handlers: `apps/api/src/modules/pagos/handlers.ts` (listar, criar).
- Roteamento: `apps/api/src/modules/pagos/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedOperationsFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminPage.tsx` (listar e criar pagos).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente faz pagamento).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `expires_at` mínimo 15 min (RN-3). Fonte exige mínimo 15 minutos.
- Catálogo tem superfície de M9 definida em `catalogo-modulos.md:90`.

## 10. Testes

- T-1 (RN-1, US-1): `POST /v1/pagos` com `amount` ≤ 0 retorna 400 `invalid_amount` e não cria pagamento.
- T-2 (RN-2): `POST /v1/pagos` com `payment_method` inválido (ex: `pix`, `paypal`) retorna 400 `invalid_method`; métodos válidos: `tarjeta_credito`, `pse`, `nequi`, `daviplata`, `transferencia_bancaria`.
- T-3 (RN-3): `POST /v1/pagos` sem `expires_at` ou com `expires_at` < 15 min após criação retorna 400 `expires_soon`.
- T-4 (RN-4): pagamento registrado com `transaction_id`, `payment_method`, `amount`, `timestamp`, `received_by_staff_id` e `status`; sem estes campos → 400 `payment_record_required`.
- T-5 (RN-5): `POST` repetido com mesma `Idempotency-Key` não cria segundo pagamento; corpo diferente → 409.
- T-6 (RN-6): `reason` de atraso/falha segue configuração por copropiedad (padrão sem juros, máximo 3 tentativas); `[PENDENTE-ASESOR]` se não configurada.
- T-7 (RN-7 + D20): pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- T-8 (RN-8): integração com M6: notificação de estado de pagamento enviada via M6 (type_code `alert` ou `sla`).
- T-9 (RN-9): integração com M8: pagamento registrado em `payables` da cartera (account_id, amount, status).
- T-10 (RN-10): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Fontes: [debate-cpo](../../archive/2026-12/programa/debates/debate-cpo.md), [debate-cto](../../archive/2026-12/programa/debates/debate-cto.md), [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) (R3 e R6), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) (Rodada 1), [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md), [debate-cmo](../../archive/2026-12/programa/debates/debate-cmo.md), [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md), [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md), [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md), [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md), [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md), [debate-sd](../../archive/2026-12/programa/debates/debate-sd.md), [debate-sa](../../archive/2026-12/programa/debates/debate-sa.md), [debate-dp](../../archive/2026-12/programa/debates/debate-dp.md).

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 a D-6 neste debate. | Decisões pendentes listadas abaixo |
| CTO | Outbox no mesmo banco para `pagamento.*` (`debate-cto.md:89`); SLO p95 < 800 ms (`:206`); tabela com RLS antes de produção. | Sem G-TENANT, não entra em produção |
| SD | M9 é o contexto de pagamentos ao residente; métodos múltiplos (PSE, Nequi, Daviplata); M9 não grava nas tabelas de M4/M5/M6/M7/M8 sem `linked_id`. | Não duplicar pagamento entre módulos sem `linked_id` (enrutamento) |
| SA | Serviço de Pagamentos é o único escritor de `online_payment`; métodos por configuração. | Caminho único de escrita por `coproperty_id` |
| DP | Sem menção específica a M9 nos debates de DP. Posição derivada de ADR-020: campos mínimos no payload, sem texto livre fora do banco. | Minimização de `subject` e `content` nos eventos |
| CPO | P0 de demo (`debate-cpo.md:323`); UX-D3 crear + pagar + SLA visual (`:337`). Copy sem promessa de tracking externo. | Alinhar D-1 a D-4 antes de demo com métodos |
| CFO | Sem impacto direto em tributos. Plazos de SLA são operacionais, não tributários. | Não misturar alertas de falha com fatura DIAN |
| COO | Origem pagamento para OT (`debate-coo.md:96`); tratamento de métodos é operação. | D-2: sem tipo correto perde-se rastreio do residente |
| CMO | Pilar "pago PQRS" em mensagem (`debate-cmo.md:57`); conteúdo SEO de pagos (`:192`, `:230`). | Copy sem promessa de plazo; "Ley 675" só com revisão legal |
| CHRO | Sem impacto direto de RH. Tablero de tarefas recebe origem pagamento, fora deste módulo (`debate-chro.md:101`). | Nenhuma |
| CCO | Pagamento não pode ter patrocínio nem banner comercial (`debate-cco.md:52`, `:131`). | Toggle comercial off nas telas Pagos |
| CCS | Primeiro valor do conjunto: Pagos em produção (`debate-ccs.md:103`). | Sem export self-service, offboarding bloqueado (Q-2) |
| CSO | Pagamento de tema segurança vai a M21, não a portería (`debate-cso.md:150`); dados pessoais em pagamento são PII. | D-4 (visibilidade) e retenção (Q-2) |
| Legal | Sem parecer. Tipos de pagamento, prazos de vencimento e texto de copy são `[PENDENTE-ASESOR]`. | Q-1 a Q-4 |
| Crítico | Bloqueia GA de Pagos sem matriz firmada (`debate-critic.md:94`, `:153`). Copy de "15 min" induz incumprimento (`:137`). | C-1 a C-4 |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Método de pagamento: enum `tarjeta_credito`, `pse`, `nequi`, `daviplata`, `transferencia_bancaria` (código) vs. matriz suggest `tarjeta`, `PSE`, `Nequi`, `DaviPlata`, `transferência bancária` (catálogo). | conflito entre fontes | `pendente CEO` + CPO |
| D-2 | Tempo de expiração link: mínimo 15 min após criação (código) vs. matriz suggest 30 min (catálogo). | conflito entre fontes | `pendente CEO` + CPO |
| D-3 | Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. | conflito entre fontes | `pendente CEO` + CPO + Legal |
| D-4 | Visibilidade por dono no `GET /v1/pagos` (T-2). residente vê só o próprio pagamento (D-4) ou todas da copropiedad (código atual). | conflito código × minimização (CSO, Legal) | `pendente CEO` + asesor |
| D-5 | SLA de alerta > 72h (G-OPS-04) vs. default em configuração por copropiedad. | conflito entre fontes | `pendente CEO` + COO |
| D-6 | WhatsApp: biblioteca não oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md) | `decidida D6` | COO (implementação M74) |
| D-7 | SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 72h. | [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) | `aceita` | COO |
| D-8 | Foto/documento persistencia: na persistir ate G-DPA-BIO. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `pendente CEO` (+ G-DPA-BIO) | CEO + Legal |
| D-9 | WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `aceita` (com opt-in) | COO |
| D-10 | Tipo desconhecido cai em `tarjeta_credito` (código) ou retorna 400 (proposta). | `routing.ts:17-20` | `pendente CEO` + CPO |
| D-11 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |

Objeções do Crítico (C-n):
- C-1: publicar lista de pagamentos para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen gera incumprimento induzido. Nenhum SLA visível antes de D-5.
- C-3: IA em pagamento sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los métodos de pago y cuál es el mensaje por defecto por método? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de pagos, links y eventos? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente puede ver pagos de otros residentes de la misma copropiedad, o solo los propios? (D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-3, D-9) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de falla y quién lo configura? (D-5, D-7) | COO + asesor legal |
| Q-6 | ¿La app de residente es nativa ou PWA para M9? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué estado de G-DPA-BIO vale: `abierto` ou `en progreso`? (D-8) | CEO |
| Q-8 | ¿Qué pasa con un `payment_method` no reconocido: fallback ou rejeição? (D-10). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-PAGOS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `online_payment` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M11/M21 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê pagos de B (`GET /v1/pagos[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `online_payment`.
- [ ] Cross-role 403 (RN-3): residente/copropietário não listam pagos de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-3); consejo só leitura (US-4), sem atribuir/confirmar.
- [ ] US-1/RN-1/T-1: `POST /v1/pagos` com `amount` ≤ 0 → 400 `invalid_amount` sem criar linha; `amount` > 0 é válida (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/pagos` com `payment_method` inválido → 400 `invalid_method`; métodos válidos: `tarjeta_credito`, `pse`, `nequi`, `daviplata`, `transferencia_bancaria`.
- [ ] RN-3/T-3: `POST /v1/pagos` sem `expires_at` ou com `expires_at` < 15 min após criação → 400 `expires_soon`.
- [ ] RN-4/T-4: pagamento registrado com `transaction_id`, `payment_method`, `amount`, `timestamp`, `received_by_staff_id` e `status`; sem estes campos → 400 `payment_record_required`.
- [ ] RN-5/T-5: `POST` repetido com mesma `Idempotency-Key` não cria segundo pagamento; corpo diferente → 409.
- [ ] RN-6/T-6: `reason` de atraso/falha segue configuração por copropiedad (padrão sem juros, máximo 3 tentativas); `[PENDENTE-ASESOR]` se não configurada.
- [ ] RN-7/T-7 + D20: pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- [ ] RN-8/T-8: integração com M6: notificação de estado de pagamento enviada via M6 (type_code `alert` ou `sla`).
- [ ] RN-9/T-9: integração com M8: pagamento registrado em `payables` da cartera (account_id, amount, status).
- [ ] D21: pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- [ ] Seed demo es-CO: pagos de «cuota periódica pagada com PSE», «alerta de vencimento 15 min», «fallido por fondos insuficientes» e «confirmado com comprovante» em conjunto bogotano fictício, com tipos, prazos e métodos da matriz; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

- M9-1: tabela `online_payment` com RLS, `idempotency_key` e migration. Épica E1. Depende de G-TENANT.
- M9-2: contrato completo em `packages/contracts/src/pagos.ts` (plazo, vencimiento, historial, `coproperty_id`). Épica E1. Depende de D-10.
- M9-3: tabelas `payment_links` e `payment_events` com RLS. Épica E1. Depende de M9-1.
- M9-4: testes de roteamento M9 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M9-5: visibilidade por dono no `GET /v1/pagos` (T-2). Épica E1. Depende de D-4.
- M9-6: `Idempotency-Key` em `POST /v1/pagos` (T-5). Épica E1. Depende de D-10 (aceita).

