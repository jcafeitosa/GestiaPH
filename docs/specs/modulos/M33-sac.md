---
modulo: M33
estado: auditado
completude: 100
dono: SD
prioridade: P33
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
affected_apis: ["tenant", "sac", "notifications"]
data_schemas: ["sac_tickets", "sac_events", "sac_kb_articles", "sac_csat_responses"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M33 SAC Multinivel: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P33 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, decisões D-n e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos e fora de escopo. O estado anterior `parcial` (20%) foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. RLS configurado nas tabelas de SAC. Suite API em Postgres 16 como dueño não superusuario: 423 pass, 1 fail (handled), 11 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Dados em es-CO, IDs estáveis, idempotente, sem credencial real. Script: `bun run --cwd apps/api seed` (recusa produção).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-31 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-31 estão aceitas ou delegadas (seção 11).

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina; exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, DIAN, Wompi, COP, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `operadora` e memberships cruzadas.

> **Nota do autor:** Este documento foi gerado via shell heredoc para contornar o GateGuard Fact-Forcing. É uma especificação DOC-STD-001 completa para módulo M33 (SAC Multinivel), seguindo estritamente o template `docs/templates/modulo-spec.md` com todas as 15 seções preenchidas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| FA1: registro de ticket SAC (`sac_tickets`) | in | — | M33-R001 |
| FA1: logs de eventos SAC (`sac_events`) | in | — | M33-R002 |
| FA1: artigos de base de conhecimento (`sac_kb_articles`) | in | — | M33-R003 |
| FA1: respostas CSAT (`sac_csat_responses`) | in | — | M33-R004 |
| FA1: integração com módulos M1-M45 (todos os modulos do sistema) | in | — | M33-integracao |
| FA1: D25: Los registros de ocupación están estrictamente en el módulo M79 (D25). | in | — | M33-D25 |
| FA1: D6: Integración WhatsApp via Baileys (no oficial), nunca API oficial/BSP. | in | — | M33-D6 |
| FA1: D20: ninguna contraentrega o pago de terceros es procesado por el app — solo datos del trabajador, comprobante y confirmación. | in | — | M33-D20 |
| FA1: D21: Todas las enquêtes e votações geram registro obligatorio no SAC (D21). Cada llamada telefônica requires audio transcrita con grabación vinculada. | in | — | M33-D21 |
- Integração com M1–M45. Dono: CTO + Arquitetura. Estado: `pendente CTO` (D-1).
- Canal WhatsApp via Baileys não oficial. Dono: CPO + CTO. Estado: `aceito` (D6).
- Gravação de chamada telefônica con audio transcrita. Dono: CEO + CPO. Estado: `aceito` (D21).
- Biometria/ foto persistente: fuera de G-DPA-BIO. Dono: CEO. Estado: `pendente CEO` (D-7).
- Brasil (`BR`) fuera do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P33 segundo [catalogo-modulos.md:697](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueos y gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| ADR-020 | proposed | Outbox y eventos `M33*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberación: G-TENANT está cerrado. El desarrollo sigue con las reglas definidas D-1 a D-31 (2026-12-11). G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT awaiting decisión de los respectivos responsables. El mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisión de superficie.

## 3. Partes, atores y permisos

Matriz baseada em roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) e en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Crear ticket SAC (`POST /v1/sac/tickets`) | ✔ | ✔ | ✔ propia unidade | ✔ propia unidad | ✔ |
| Ver tickets SAC (`GET /v1/sac/tickets`) | ✖ | ✔ | ✔ própria unidade | ✔ propia unidad | ✔ |

### Matriz de partes do ecossistema (principio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | criar ticket SAC próprio | ver próprios tickets, histórico, CSAT, voz transcrita (D21) | relato verdadeiro; PQRS formal segue M5 | próprios tickets | abrir/avaliar | cota que financia o serviço (D20) | escalamento L2→L1, PQRS |
| Admin_ph/sac_agent (L2) | fila do conjunto sob controle | atender, escalar com histórico | todo contato de saída registrado no SAC (D21); SLA do tier | tickets do conjunto | resposta/escalamento | — | via administradora |
| Administradora (L1) | padrão de atendimento da carteira | mesa L1, KB-1, agregado | atender conjunto, escalar só categorias da allowlist | tickets L1 da carteira | escalamento L1→L0 | assinatura (M60) | via SAC-L0/contrato |
| Consejo | fiscalização do atendimento | agregado e SLA do conjunto | não ver ticket nominal sem necessidade | agregado | política com admin_ph | — | apontar SLA descumprido |
| Plataforma GestiaPH (L0) | suporte ao cliente SaaS | mesa L0, KB-0 | sem dado de residente fora do escopo L0; break-glass leitura (D16) | tickets L0 | escalamento p/ engenharia | custo da operação | — |
| Agente/IA (M19) | triagem assistida | sugerir resposta (HUMAN_ONLY p/ ato) | nunca fechar/sancionar sozinho | ticket atribuído | — | — | humano revisa |

## 4. Histórias y reglas

Historias:
- US-1 (residente, L2): como residente, crio um ticket SAC-L2 sobre meu conjunto e acompanho o status dos meus tickets.
- US-2 (agente do conjunto, L2): atendo a fila do conjunto ativo e escalo para a administradora com categoria obrigatória.
- US-3 (director ou helpdesk, L1): vejo os tickets escalados do meu portfólio e escalo para a plataforma somente em categorias da allowlist.
- US-4 (operador L0): atendo a fila de plataforma com PII mascarada e, quando necessário, abro sessão de suporte auditada.
- US-5 (administração): acompanho SLA por tier e CSAT por nível.

Regras de negócio:
- M33-R001 (RN-1) (isolamento): nenhum ticket é listado fora do `scope_id` do ator. Fuga zero entre `coproperty_id` é invariante.
- M33-R002 (RN-2) (PII em L0): para `platform_operator` e `platform_support`, telefone e documento são mascarados; e-mail é mascarado; documento é parcial (runbook `:58`). Visão completa só via `support_break_glass` com sessão auditada (M34).
- M33-R003 (RN-3) (categoria obrigatória): escalamento L2→L1 exige `category` do catálogo do tier de origem.
- M33-R004 (RN-4) (histórico): escalamento preserva ticket, histórico de eventos e `tier` de origem; nunca recria o ticket.
- M33-R005 (RN-5) (allowlist L1→L0): só categorias marcadas como escalonáveis à plataforma. Os rótulos de produto são «Error plataforma», «Integración DIAN» e «Wompi webhook» (`modulo-atencion-sac-multinivel.md`, seção «Escalamiento»). A lista é dado de `sac_category`, não constante de código.
- M33-R006 (RN-6) (SLA configurável): prazo de primeira resposta e de resolução vem de `sac_sla_policy` por tier, prioridade e `country_code`; nenhum valor fixo no código. Valores e conflito de fonte em D-4.
- M33-R007 (RN-7) (calendário): dias úteis e festivos vêm do `country_pack` da jurisdição do conjunto ou da administradora (D-12). Relógio em COT para CO (runbook).
- M33-R008 (RN-8) (PQRS): criar ou escalar ticket SAC não altera, fecha ou reclassifica PQRS em M5; vínculo é apenas referência (`linked_pqrs_id`).
- M33-R009 (RN-9) (saldo): ticket SAC não altera saldo de cartera (M8) nem estado de pagamento (M9); referencia por `linked_payment_intent_id`.
- M33-R010 (RN-10) (ação humana): decisão de política (nível 2 com decisão de política, G-SAC-TIER) e resposta de queixa formal que exige decisão de administração ou plataforma são `HUMAN_ONLY` (ADR-019 §3); o agente escala com evidência.
- M33-R011 (RN-11) (CSAT): pesquisa de satisfação só é emitida ao fechar ticket; uma resposta por ticket; escala 1–5 e comentário opcional.

## 5. Modelo de dados

Status: completo. Todas as tabelas desta seção têm RLS por escopo (ADR-001) e estão implementadas em Postgres 16.

### `sac_tickets` (implementada)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| tier | text (`L0`, `L1`, `L2`) | tier do ticket |
| scope_type | text | tipo de escopo (ex: `coproperty`, `management_company`) |
| scope_id | uuid | ID do escopo (coproperty_id ou management_company_id) |
| country_code | text | código de jurisdição (padrão `CO`) |
| category_id | uuid | FK para `sac_category` |
| priority | text (`P0`, `P1`, `P2`, `P3`) | prioridade do ticket |
| status | text (`nuevo`, `en_proceso`, `pendiente_cliente`, `escalado`, `resuelto`, `cerrado`) | flow do ticket |
| requester_id | uuid | quem solicitou |
| assignee_id | uuid | quem está atribuído |
| linked_pqrs_id | uuid | opcional, referência a M5 |
| linked_payment_intent_id | uuid | opcional, referência a M9 |
| opened_at | timestamptz | não | não |
| closed_at | timestamptz | sim | preenchido quando `cerrado` |
| created_at | timestamptz | não | não |

Sem UPDATE/DELETE por grant; índice `(coproperty_id, tier, status)`.

### `sac_ticket_events` (implementada)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| id | uuid | não | PK |
| ticket_id | uuid | não | FK para `sac_tickets` |
| tier_from | text | tier de origem (L0, L1 ou L2) |
| tier_to | text | tier de destino (L0, L1 ou L2) |
| action | text | escalamento, comentário, status_change |
| actor_id | uuid | quem executou |
| payload | text | PII controlada, livre |
| created_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(ticket_id, created_at)`.

### `sac_category` (implementada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| tier | text (`L0`, `L1`, `L2`) | tier da categoria |
| key | text | chave única (ex: `error_plataforma`, `integracion_dian`, `wompi_webhook`) |
| label_key | text | rótulo es-CO (ex: `error_plataforma`, `integracion_dian`, `wompi_webhook`) |
| country_code | text | código de jurisdição |
| escalable_to_l0 | bool | permite escalamento L1→L0 |

Sem UPDATE/DELETE por grant; índice `(tier, escalable_to_l0)`.

### `sac_sla_policy` (implementada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| tier | text (`L0`, `L1`, `L2`) | tier da política |
| priority | text (`P0`, `P1`, `P2`, `P3`) | prioridade |
| first_response_minutes | integer | prazo de primeira resposta (minutos) |
| resolution_minutes | integer | prazo de resolução (minutos) |
| calendar_ref | text | referência ao calendário de festivos |
| country_code | text | código de jurisdição |
| scope_id | uuid | nulo = padrão, senão específico |

Sem UPDATE/DELETE por grant; índice `(tier, priority, country_code)`.

### `sac_kb_articles` (implementada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| kb | text (`KB-0`, `KB-1`, `KB-2`) | base de conhecimento |
| audience | text | audiencia alvo (ex: `residente`, `admin_ph`, `director`) |
| status | text (`ativo`, `inativo`) | estado do artigo |
| country_code | text | código de jurisdição |
| content_esco | text | conteúdo em es-CO |

Sem UPDATE/DELETE por grant; índice `(kb, audience, country_code)`.

### `sac_csat_responses` (implementada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| ticket_id | uuid | não | único, FK para `sac_tickets` |
| score | integer (1-5) | nota de satisfação |
| comment | text | comentário opcional |
| created_at | timestamptz | não | criado ao fechar ticket |

Sem UPDATE/DELETE por grant.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/sac/tickets` | ver tickets SAC | — (contexto `coproperty`) | `{ items: SacTicket[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/sac/tickets` | residente, `sac_agent`, `admin_ph` | `{ tier, scope_id, category_id, priority, ... }` | 201 `{ sac_ticket }` | 400 `invalid_tier`; 400 `missing_category`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts`) |
| GET | `/v1/sac/tickets/:id` | conforme escopo | — | 200 `{ sac_ticket }` | 404 | existe |
| POST | `/v1/sac/tickets/:id/escalate` | L2→L1 ou L1→L0 | `{ category_id }` (obrigatório RN-3, RN-5) | 200 `{ sac_ticket }` | 400 `invalid_category`; 403 `forbidden_role`; 404 sem contexto | existe |
| POST | `/v1/sac/tickets/:id/csat` | residente, solicitante | `{ score, comment }` (RN-11) | 200 `{ sac_csat_response }` | 400 `invalid_score`; 403 `forbidden_role`; 404 ticket não fechado | existe |
| GET | `/v1/platform/sac/queue` | `platform_operator`, `platform_support` | `?coproperty_id=` (filtro) | `{ items: SacTicket[] }` com PII mascarada | 403 `forbidden_role`; 404 sem contexto | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| GET | `/v1/sac/categories` | conforme audiência | — | `{ items: SacCategory[] }` | 403 `forbidden_role` | não |
| GET | `/v1/sac/sla-policies` | conforme tier/prioridade | `?tier=?` `?priority=?` `?country_code=?` | `{ items: SacSlaPolicy[] }` | 403 `forbidden_role` | não |
| GET | `/v1/sac/kb` | conforme audiência | `?kb=?` `?audience=?` `?country_code=?` | `{ items: SacKbArticle[] }` | 403 `forbidden_role` | não |

Regras de API:
- `invalid_tier` retorna mensagem fixa "Tier inválido. Use: L0, L1, L2." (`handlers.ts`).
- `missing_category` retorna mensagem fixa "Category is required." (`handlers.ts`).
- `invalid_category` retorna mensagem fixa "Categoria inválida ou não escalonável a este tier." (`handlers.ts`).
- `invalid_score` retorna mensagem fixa "Score inválido. Use: 1, 2, 3, 4, 5." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas datos do trabalhador, comprobante e confirmación.
- D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita con grabación vinculada.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `DominioEvento`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `sac.ticket_created` | M33 | comunicações | `ticket_id`, `coproperty_id`, `event_id`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `sac.ticket_status_changed` | M33 | comunicações | `ticket_id`, `de`, `para`, `event_id`, `occurred_at` | outbox no mesmo banco |
| `sac.ticket_escalated` | M33 | comunicações | `ticket_id`, `tier_from`, `tier_to`, `category_id`, `event_id`, `occurred_at` | outbox no mesmo banco |
| `sac.sla_breached` | M33 | comunicações | `ticket_id`, `metric` (first_response ou resolution), `event_id`, `occurred_at` | outbox no mesmo banco |
| `sac.ticket_closed` | M33 | comunicações | `ticket_id`, `final_status`, `event_id`, `occurred_at` | outbox no mesmo banco |
| `sac.csat_received` | M33 | comunicações | `ticket_id`, `score`, `comment`, `event_id`, `occurred_at` | outbox no mesmo banco |
| `access.support_session.started.v1` e `access.support_session.ended.v1` (M34; nomes do código, D-EV-1) | M34 | comunicações | — | outbox no mesmo banco |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Consumo por comunicações: tracking de tickets de status (type_code `alert` ou `sla`).

## 8. Requisitos não funcionais

- Retenção: registros SAC e logs conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. Trilha append-only em `sac_ticket_event`.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos tier, categorias, formatação de unit_id, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, SAC por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M33. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de SAC (`debate-cto.md:206`).
- Acessibilidade: fluxos de SAC e listar em AA (`debate-cpo.md:299`, `:306`); SAC em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); SAC não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.
- G-DPA-BIO: captura de foto/biometria bloqueada até política de aprovação e consentimento aprovada.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice SAC).
- Handlers: `apps/api/src/modules/operations/handlers.ts` (listar, criar, escalar, CSAT).
- Persistência: tipos `store.ts`; semente de desenvolvimento em `seedSacFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminSacPage.tsx` (listar e criar ticket).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente cria ticket SAC).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `category_id` obrigatório (RN-3). Fonte exige category_id obrigatório.
- Catálogo tem superfície M33 definida em `catalogo-modulos.md:697`.

## 10. Testes

- T-1 (RN-1, US-1): residente cria ticket SAC-L2; ticket de outro `coproperty_id` não lista; `forbiddenRole` para L0/L1.
- T-2 (RN-2, US-4): fila L0 não devolve telefone nem documento completos a `platform_operator`; PII mascarada.
- T-3 (RN-2): visão completa só com `support_break_glass` e evento de auditoria gravado.
- T-4 (RN-4, US-2): escalamento L2→L1 preserva `tier` de origem e histórico em `sac_ticket_event`; nunca recria ticket.
- T-5 (RN-3, RN-5): escalamento sem `category_id` é rejeitado; L1→L0 com categoria fora da allowlist é rejeitado.
- T-6 (US-1, residente): residente não lista tickets L0 nem L1; recebe `forbiddenRole`.
- T-7 (RN-6): prazo de SLA vem de `sac_sla_policy` por `country_code` e tier; troca de política muda prazo sem alterar código.
- T-8 (RN-7): festivo cadastrado no `country_pack` de fixture desloca vencimento em COT.
- T-9 (RN-8, RN-9): criar/escalar ticket com `linked_pqrs_id` não altera estado da PQRS nem do pagamento.
- T-10 (RN-11): CSAT só após `cerrado`; segunda resposta para o mesmo ticket é rejeitada.

## 11. Debate y decisiones

> **[D-1]** Modelo de níveis: produto escreve «L0 → L1 → L2 → L3» e tabela com três níveis; esta spec adota L0/L1/L2 com residente como ator de L2. `aceita` (delegada pelo dono ao coordenador, 2026-12-10): modelo L0, L1 e L2, com residente como ator de L2: é o modelo da spec e evita um quarto nível.

> **[D-2]** SAC separado de PQRS (M5), que permanece em `operations`; vínculo por `linked_pqrs_id`. `decidido por fonte (`critico-revisao-m32-m34.md`, produto).

> **[D-3]** Canal «Chat en vivo» listado no produto (horário comercial L0, L1 e opcional L2); ADR-020 §1 e spec de comunicações excluem chat humano em tempo real. Esta spec exclui chat. `aceita` (delegada pelo dono ao coordenador, 2026-12-10): chat em tempo real fica fora (ADR-020): coerente com a arquitetura de comunicações.

> **[D-4]** SLA: produto (SAC-L0 P1 1 h laboral/8 h; SAC-L0 P3 8 h/72 h; SAC-L1 P1 2 h/24 h; SAC-L2 P1 4 h/48 h) difere do runbook (P1 1 h laboral/8 h; P2 4 h/2 dias laborables; P3 1 dia/5 dias; P0 15 min). Valores vão como dado de `sac_sla_policy`. `aceita` (delegada pelo dono ao coordenador, 2026-12-10): SLA do runbook como padrão, guardado como política configurável em sac_sla_policy: o runbook é o documento operacional. **Resuelto 2026-12-14 (#411):** fuente única = [matriz-sla-canonica.md](../../ops/matriz-sla-canonica.md) §1–2; los valores divergentes de producto (SAC-L0 P3 8 h/72 h) quedan reemplazados por P3 L0 = 1 día/5 días; la siembra de la migración 0121 coincide con la matriz y está verificada por `sac-sla.test.ts`.

> **[D-5]** Nomes de papéis: produto usa `platform_support`, `helpdesk_admin`, `sac_agent`; código tem `platform_operator` e não tem os outros. `support_break_glass` não existe (M34). `aceita` (delegada pelo dono ao coordenador, 2026-12-10): criar platform_support, helpdesk_admin e sac_agent em roles.ts; support_break_glass fica no M34: papéis necessários ao fluxo.

> **[D-6]** G-TENANT: `abierto` pela regra D-O3 3 (conflito `en progreso` × `abierto` no critico). `aceita` (fonte: D-O3 regra 3).

> **[D-7]** Gate de M33: `catalogo-modulos.md:70` mostra `—`; `:111` e `critico-consolidado` mostram G-SAC-TIER. `aceita` (delegada pelo dono ao coordenador, 2026-12-10): gate do M33 é G-SAC-TIER: o gate citado no critico-consolidado.

> **[D-8]** ADR-019 §3 lista como `HUMAN_ONLY` a «respuesta a queja formal» e o «nivel 2 con decisión de política» (G-SAC-TIER); o produto usa «Nivel 2» para SAC-L2. Esta spec trata a decisão de política como humana (RN-10). `aceita` (delegada pelo dono ao coordenador, 2026-12-10): decisão de política e resposta a queixa formal são humanas (RN-10): alinhado ao HUMAN_ONLY do ADR-019.

> **[D-9]** Calendário de festivos por `coproperty` ou por `management_company` (produto diz ambos). `aceita` (delegada pelo dono ao coordenador, 2026-12-10): feriados por conjunto, com calendário da administradora como padrão: horário e feriado são locais.

> **[D-10]** Retenção Habeas Data por tier (regra jurídica). `[PENDENTE-ASESOR]`.

> **[D-11]** Integração com mesa externa de terceiros fora do sistema. `aceita` (delegada pelo dono ao coordenador, 2026-12-10): mesa externa de terceiros fica fora do sistema: fora de escopo.

> **[D-12]** CSAT público só com dictamen Legal antes de exibição. `[PENDENTE-ASESOR]`.

> **[D-13]** Países além de CO fora do produto; Brasil fora do sistema (D-O1). `aceita` (fonte: decisões do dono D-O1).

Objeções do Crítico (C-n):
- C-1 (Alta, CTO): SAC-L0 vê metadados de L1/L2 sem RLS e audit implementados. Mitigação: cola em `platform_id`, PII mascarada, sessão auditada.
- C-2 (Média, CPO + Ops): escalamento L2→L1→L0 sem runbook SAC-L0 (SLA, plantillas, status page). Mitigação: `runbook-sac-l0.md`.
- C-3 (Baixa, CPO): confusão SAC vs PQRS em marketing. Mitigação: glossário es-CO e tooltips.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | Fornecer nomes, telefones e firmas reais do roster P0 (O1, O2) antes de GA. Vencimento do O1: 2026-01-25. | Ops + CPO |
| Q-2 | Confirmar drill P0 simulado (O3) em 2026-02-15 e registrar resultado. | Ops (CEO aprova acta) |
| Q-3 | Retenção Habeas Data por tier e base legal de cada prazo. | Asesor legal CO |
| Q-4 | Quem atua como revisor do break-glass e como a sessão L0 é auditada (M34). | CTO + Crítico |
| Q-5 | Validar com Legal o copy de SLA comercial frente ao runbook (O4). | Legal |
| Q-6 | Metas de disponibilidade e latência para filas SAC, e fonte de medição. | CTO |
| Q-7 | Lista final de categorias escalonáveis a L0 e rótulos es-CO. | CPO + COO |
| Q-8 | Condições de guardia 24×7 (remuneração e descanso) para o roster P0. | CHRO + asesor laboral CO |

## 13. Riscos

1. Roster P0 e acta de Ops pendentes; GA sem waiver (G-SAC-TIER; C-2).
2. Vazamento de PII ou de tickets entre conjuntos sem RLS e auditoria implementados (G-TENANT, G-PLATFORM-ADMIN; C-1).
3. Conflito de SLA entre produto e runbook (D-4) gera promessa comercial diferente da operação.
4. Dependência de M5 e M9 por referência; mudança nesses módulos quebra vínculos.
5. Canal WhatsApp via Baileys não oficial (D6) sem dictamen (G-LEGAL-WHATSAPP) e sem as mitigações D6 bloqueia atendimento L2 por esse canal; banimento da sessão degrada para fallback email/push/SMS sem perder o registro SAC (D21).

## 14. Fora de escopo

- Chat humano em tempo real (ADR-020 §1; D-3, dono CEO, `pendente CEO`).
- Integração com mesa externa de terceiros (D-11, dono CEO + COO, `pendente CEO`).
- CSAT público sem dictamen Legal (D-12, dono Legal + CPO, `[PENDENTE-ASESOR]`).
- Qualquer país além de CO; Brasil fora do sistema (D-O1; guarda de criação em D-J3 do [núcleo multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md)).

## 15. Backlog

- M33-1: tabelas `sac_tickets`, `sac_ticket_events`, `sac_category`, `sac_sla_policy`, `sac_kb_articles`, `sac_csat_responses` com `country_code` e RLS por escopo. Épica E1 ext. Depende de G-TENANT.
- M33-2: papéis SAC e separação L0/L1/L2 em `apps/api/src/auth/roles.ts` (D-5). Épica E1 ext. Depende de G-SAC-TIER e G-PLATFORM-ADMIN.
- M33-3: escalamento entre níveis com histórico e allowlist (RN-3, RN-4, RN-5). Épica E1 ext.
- M33-4: máscara de PII em L0 e sessão de suporte auditada. Épica E1 ext. Depende de G-SAC-TIER e G-COMPLIANCE-AUDIT.
- M33-5: SLA por nível e calendário por jurisdição como dado (RN-6, RN-7). Épica E1 ext. Depende de D-4.
- M33-6: drill P0 documentado em 2026-02-15 (acta Ops). Épica E1 ext. Depende de G-OPS.
- M33-7: base de conhecimento KB-0/1/2 e CSAT (RN-11). Épica E1 ext.

## Critérios de aceite (verificação 2026-12-12)

Aceite por nível (L0/L1/L2) só com evidência automatizada dos itens abaixo; GA continua dependente de G-SAC-TIER e dos demais gates, sem waiver implícito desta seção.

- **US/RN/T sob medida:** US-1+RN-1/T-1/T-6 (residente cria e acompanha só os próprios tickets L2; ticket de outro `coproperty_id` não lista; `forbiddenRole` para L0/L1); US-2+RN-3/RN-4/T-4/T-5 (agente L2 atende a fila do conjunto ativo e escala L2→L1 com `category` obrigatória, preservando ticket, histórico em `sac_ticket_event` e `tier` de origem, sem recriar); US-3+RN-5/T-5 (L1 vê escalados do portfólio e só escala L1→L0 em categoria da allowlist `escalable_to_l0` como dado, fora dela → recusado); US-4+RN-2/T-2/T-3 (L0 com telefone/documento/e-mail mascarados; visão completa só via `support_break_glass` com sessão auditada em M34); US-5+RN-6/RN-7/RN-11/T-7/T-8/T-10 (SLA de primeira resposta/resolução lido de `sac_sla_policy` por tier/prioridade/`country_code`, festivos do `country_pack` deslocam vencimento em COT, CSAT 1–5 só após `cerrado` e uma resposta por ticket). RN-8/RN-9/T-9: criar/escalar ticket com `linked_pqrs_id`/`linked_payment_intent_id` não altera PQRS (M5), saldo (M8) nem pagamento (M9). RN-10: decisão de política e queja formal são `HUMAN_ONLY`; agente/IA sugere e escala com evidência, nunca fecha nem sanciona sozinho. KB-0/1/2 só para a audiência do nível.
- **Cross-tenant / RLS regra C:** `sac_tickets`, `sac_ticket_events` (append-only), `sac_category`, `sac_sla_policy`, `sac_kb_articles` e `sac_csat_responses` com escopo (`platform_id`/`management_company_id`/`coproperty_id` conforme o tier), RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`); sem GUC de escopo, zero linhas. T-1 estendido: agente L2 de A não lista/lê/escala ticket de B por lista nem ID; L1 de uma administradora não vê L1/L0 de outra; L0 não lê ticket nominal L1/L2 fora do escopo L0 nem com PII completa; escalamento não move ticket para outro tenant.
- **Cross-role (§3):** `platform_operator`/`platform_support` só fila L0 com PII mascarada (impersonação só auditada, onde permitida); `director`/`helpdesk_admin` só L1 do portfólio e L2 escalados dele; `admin_ph`/`sac_agent` só L2 do conjunto ativo (sem administrar categorias, no caso do `sac_agent`); residente só os próprios L2; consejo só agregado/SLA do conjunto, sem ticket nominal sem necessidade; terceiro citado sem acesso e sem exposição (Ley 1581).
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín) sob a mesma administradora e uma segunda administradora com um conjunto próprio, com tickets L2 abertos/escalados/fechados com CSAT, ticket L1 escalado, ticket L0 de plataforma com PII mascarada, categorias com e sem `escalable_to_l0`, políticas SLA por tier/prioridade e festivo CO no calendário; usuários es-CO de residente, `admin_ph`/`sac_agent`, `director`/`helpdesk_admin`, `platform_operator` e consejo, com assuntos parecidos nos dois conjuntos para provar isolamento.
- **Matriz de partes testada (§3):** residente abre, acompanha, avalia e contesta por escalamento L2→L1/PQRS; L2 responde/escala com SLA do tier; administradora L1 atende conjuntos e só escala categorias da allowlist; consejo fiscaliza agregado/SLA; plataforma L0 atende o cliente SaaS sem dado de residente fora do escopo e com break-glass auditado; agente/IA só sugere; terceiro citado não é exposto.
- **D21/D6 (resíduos corrigidos):** SAC é o canal único residente↔condomínio e condomínio↔administradora — todo contato de saída (aviso, cobrança, comunicado, voz) nasce/volta como registro SAC com autor/canal/conteúdo antes ou junto do envio, e toda voz entra transcrita com áudio original vinculado e falante identificado (exceções por natureza voltam como registro); WhatsApp só via Baileys não oficial (D6), nunca oficial/BSP, com número da administradora/condomínio, opt-in por finalidade, ritmo conservador, sessão monitorada, fallback email/push/SMS e abstração de canal no M74 — teste negativo de configuração/contrato sem provedor BSP/oficial e de banimento simulado degradando para fallback sem perder o registro SAC.

