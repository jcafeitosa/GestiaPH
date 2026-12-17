---
modulo: M33
estado: parcial
completude: 20
dono: SEG
prioridade: P2
---

# M33 SAC multinivel: especificação técnica

> **D21 (2026-12-12):** SAC é o canal único residente↔condomínio e condomínio↔administradora; todo contato de saída gera registro no SAC e toda voz é transcrita com áudio vinculado. Desenho completo: [SAC canal único](../../desenhos/2026-12/sac/README.md). Registro: [decisões D6/D19/D20/D21](../../product/decisoes.md).
>
> **D6 (2026-12-12):** WhatsApp só pela biblioteca não oficial **Baileys**; WhatsApp oficial/BSP está fora do sistema. Risco de banimento assumido, com mitigações obrigatórias: número da administradora/condomínio (nunca pessoal), opt-in por finalidade, ritmo conservador, sessão monitorada, fallback email/push/SMS e abstração de canal no M74. Registro: [decisões D6/D19/D20/D21](../../product/decisoes.md).
>
> **Estado auditado (2026-12-12):** `parcial` · 20% · P2 · dono SEG — [índice único de módulos](../../modulos/README.md). Lista L2 persistida (`sac_ticket` RLS); níveis L0/L1 e canais só spec. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `parcial`. Listagem de tickets (nível L2) persistida em Postgres (migration `apps/api/db/migrations/0013_operations_tenant_tables.sql`, tabela `sac_ticket` com RLS por `coproperty_id`; acesso via `apps/api/src/modules/operations/store.ts` em transação de tenant; isolamento coberto por `apps/api/src/modules/operations/tenant-isolation.test.ts`, verificado em Postgres limpo em 2026-12-09: 286 pass, 0 fail). Seed de desenvolvimento em `seedOperationsFixtures`. Sem as regras de negócio da spec: ver seções 4 e 9.
Status de preparação: `bloqueado` (G-SAC-TIER, G-TENANT, G-OPS e G-PLATFORM-ADMIN abertos; decisões D-1, D-3 a D-13 pendentes).
Jurisdição: `CO`. O núcleo é neutro: nenhuma constante de país no código; SLA, calendário de festivos, categorias de escalamento e regras de retenção entram como dado (`country_code`, `jurisdiction_rule`, `country_pack`). Ver seção 7.

Fontes:
- [Atención SAC multinivel](../../product/modulo-atencion-sac-multinivel.md) (produto, M33: níveis L0/L1/L2, ticket, SLA, escalamento, RLS, gate)
- [Departamento SAC (DPT-18)](../../product/departamento-sac-atencion-cliente.md) (superfícies e atores por nível)
- [Runbook SAC L0](../../ops/runbook-sac-l0.md) (roster P0 24×7, PII em L0, checklist de gate)
- [Acta Ops roster SAC L0](../../ops/acta-ops-sac-l0-roster.md) (acta humana pendente, status `in_progress`)
- [Catálogo de módulos](../../archive/2026-12/programa/catalogo-modulos.md) (M33, linha 70 e épica E1 ext., linha 111)
- [Crítico consolidado](../../archive/2026-12/programa/critico-consolidado.md) (tabela de gates)
- [Revisão Crítico M32–M34](../../archive/2026-12/programa/critico-revisao-m32-m34.md) (achados M33 com owner)
- [Debate CPO M32–M34](../../archive/2026-12/programa/debates/debate-cpo-m32-m34-governanca-ph.md) e [debate CCS](../../archive/2026-12/programa/debates/debate-ccs.md) (rodadas de SAC)
- [ADR-019 operação por agentes](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) (ações `HUMAN_ONLY`)
- [ADR-020 comunicações](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) e [especificação de comunicações §1](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (chat humano fora de escopo)

## 1. Escopo

Entra (planejado):
- Mesa de atendimento em três níveis com um único motor de tickets, SLA e escalamento: SAC-L0 (GestiaPH → administradora e conjunto, cliente percebido «Soporte GestiaPH»), SAC-L1 (administradora → conjuntos, «Mesa [Administradora]»), SAC-L2 (conjunto → residente, «Servicio al residente»). Fonte: produto, seção «Los tres niveles».
- Ticket com `tier`, `scope_id`, `category`, `priority` (P0–P3, taxonomia da [matriz canónica](../../ops/matriz-sla-canonica.md) §1), `sla_policy_id`, `status`, `linked_pqrs_id` (opcional, M5) e `linked_payment_intent_id` (opcional, M9).
- Escalamiento L2→L1, L1→L0 (somente categorias da allowlist) e L0→engenharia, com histórico preservado.
- Isolamento de dados por `platform_id`, `management_company_id` e `coproperty_id` (RLS).
- SLA por tier e prioridade, configurável por política; calendário de festivos por jurisdição.
- Base de conhecimento KB-0, KB-1, KB-2 e CSAT 1–5 ao fechar o ticket.

Não entra nesta spec:
- PQRS formal e seus prazos legais: permanecem em M5 (`operations`). Ticket SAC pode apenas referenciar a PQRS via `linked_pqrs_id`.
- Chat humano em tempo real: fora de escopo de comunicações (ADR-020 §1) e fora desta spec. Ver D-3 sobre o canal «Chat en vivo» listado no produto.
- IA de atendimento e respostas automáticas: M19.
- Envio de mensagens de canal (e-mail, WhatsApp via Baileys não oficial — D6, push): M6/M74 e plataforma de comunicações; o SAC é o registro (D21), o canal é transporte.
- Integração com mesa externa de terceiros (D-11).

Público e atores: `platform_operator` (L0); `director` e `helpdesk_admin` (L1, P-ADM); `admin_ph` e `sac_agent` (L2, P-COP); residente (L2, próprios tickets). Ver seção 3 e D-5.

## 2. Bloqueios

| Gate | Estado (fonte) | Efeito sobre M33 | Dono |
| --- | --- | --- | --- |
| G-SAC-TIER | `en progreso` (`critico-consolidado.md:73`, `:125`) | Bloqueia GA de M33 sem waiver. Cobre matriz de escalamiento, PII mascarada em L0 e retenção por tier. | CPO + CTO |
| G-TENANT | `abierto` (regra D-O3 3; `en progreso` em `critico-consolidado.md:21`, `:80`, `:109`, `:127`; `abierto` em `:327`). Ver D-6. | RLS e teste de fuga entre tenants são pré-requisito de qualquer cola L0/L1/L2 real. | CTO |
| G-OPS | `en progreso` (`critico-consolidado.md:33`) | Condiciona E1 e a cobertura P0 (roster, drill). | Ops |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Papéis L0 separados de L1/L2, sessão de suporte auditada e API `platform/*`. | CTO + Crítico |
| G-COMPLIANCE-AUDIT | `en progreso` (`critico-consolidado.md:79`) | Trilha de auditoria para sessão de suporte (M34). | CPO + Legal |
| G-LEGAL-WHATSAPP | `abierto` (`critico-consolidado.md:51`) | Bloqueia canal WhatsApp via Baileys não oficial (D6; sem WhatsApp oficial/BSP) em SAC-L0, L1 e L2 até as mitigações D6 (número da administradora/condomínio, opt-in, ritmo conservador, sessão monitorada, fallback e abstração M74). | Legal |
| G-LEGAL-PQRS | matriz PQRS em `draft_pending_counsel` | Bloqueia qualquer texto de prazo ou regra de PQRS vinculada ao ticket. | Legal |

Decisão de plantão (2026-12-10): o plantão de atendimento do conjunto é configurado por cada copropiedade como configuração do tenant (nome, telefone, horário e ordem de escalonamento), com a especificação em M52-14. Não há telefone de plantão no repositório. Para incidentes da própria plataforma GestiaPH, Julio é o plantão provisório até existir equipe. O bloqueio de acta humana deixa de valer para o SAC do conjunto. Continua valendo para o SAC-L0 de plataforma até a equipe existir: a acta de designação (`docs/ops/acta-ops-sac-l0-roster.md`, `ROSTER-SAC-L0-v1`) segue em `in_progress`, e o runbook degrada SAC-L0 P0 a P1 sem acta vigente (`runbook-sac-l0.md:19`). Itens O2 (firmas Ops e CPO), O3 (drill P0) e O4 (copy SLA comercial revisado por Legal) seguem abertos.

Catálogo: `catalogo-modulos.md:70` mostra gate `—` para M33; `catalogo-modulos.md:111` e a tabela de gates vinculam M33 a G-SAC-TIER. Ver D-7.

## 3. Atores e permissões e matriz de partes

RBAC real (evidência):
- `GET /v1/sac/tickets` aceita `ADMIN_PH`, `DIRECTOR` e `STAFF` (`apps/api/src/modules/operations/handlers.ts:361`); outros papéis recebem `forbiddenRole`.
- `apps/api/src/auth/roles.ts:6-20` define `platform_operator`, `director`, `admin_ph`, `staff`, `residente` e demais papéis do M2. Não define `sac_agent`, `helpdesk_admin`, `platform_support` nem papel L1 de administradora.

RBAC planejado (produto, `modulo-atencion-sac-multinivel.md`, seção «Roles y permisos»):

| Papel (id em código) | Cola | Permissão |
| --- | --- | --- |
| `platform_operator` (existente) | SAC-L0 | Atende fila L0; impersonação auditada para L1/L2 (M34); vê PII mascarada. |
| `platform_support` (existente desde 0021) | SAC-L0 | Mesma cola que `platform_operator`, sem impersonação. |
| `director` (existente) | SAC-L1 | Fila L1 e leitura de tickets L2 escalados do seu portfólio. |
| `helpdesk_admin` (não existe; D-5) | SAC-L1 | Fila L1 do portfólio da administradora. |
| `admin_ph` (existente) | SAC-L2 | Fila L2 do conjunto ativo. |
| `sac_agent` (não existe) | SAC-L2 | Fila L2 do conjunto ativo, sem administração de categorias. |
| `residente` (existente) | SAC-L2 próprio | Cria e vê apenas os próprios tickets L2; não vê L0 nem L1. |
| `support_break_glass` (existente desde #304, 2026-12-14) | SAC-L0 | Visão completa de PII somente com sessão de suporte break-glass auditada. Ver D-5 e Q-4. |

Regras de isolamento (produto):
- Agente L2 não lista tickets de outro `coproperty_id`.
- Agente L1 não vê tickets L0 de outra administradora.
- Residente não vê tickets L0 nem L1.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | ser ouvido e respondido com SLA | ticket L2, histórico, CSAT, voz transcrita com áudio (D21) | relato verdadeiro; PQRS formal segue M5 | próprios tickets | abrir/avaliar | cota que financia o serviço (D20) | escalamento L2→L1, PQRS |
| Admin_ph/sac_agent (L2) | fila do conjunto sob controle | atender, escalar com histórico | todo contato de saída registrado no SAC (D21); SLA do tier | tickets do conjunto | resposta/escalamento | — | via administradora |
| Administradora (L1) | padrão de atendimento da carteira | mesa L1, KB-1, agregado | atender conjunto, escalar só categorias da allowlist | tickets L1 da carteira | escalamento L1→L0 | assinatura (M60) | via SAC-L0/contrato |
| Consejo | fiscalização do atendimento | agregado e SLA do conjunto | não ver ticket nominal sem necessidade | agregado | política com admin_ph | — | apontar SLA descumprido |
| Plataforma GestiaPH (L0) | suporte ao cliente SaaS | mesa L0, KB-0 | sem dado de residente fora do escopo L0; break-glass leitura (D16) | tickets L0 | escalamento p/ engenharia | custo da operação | — |
| Agente/IA (M19) | triagem assistida | sugerir resposta (HUMAN_ONLY p/ ato) | nunca fechar/sancionar sozinho | ticket atribuído | — | — | humano revisa |
| Terceiro citado no ticket | não ser exposto | habeas data (Ley 1581) | — | — | — | — | via SAC/PQRS |

## 4. Histórias e regras

Histórias:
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
- M33-R010 (RN-10) (ação humana): decisão de política (nível 2 com decisão de política, G-SAC-TIER) e resposta de queja formal que exige decisão de administração ou plataforma são `HUMAN_ONLY` (ADR-019 §3); o agente escala com evidência.
- M33-R011 (RN-11) (CSAT): pesquisa de satisfação só é emitida ao fechar ticket; uma resposta por ticket; escala 1–5 e comentário opcional.

## 5. Modelo de dados

Status: parcial. Existe a tabela `sac_ticket` (`apps/api/src/db/schema.ts:660`, migration `0013_operations_tenant_tables.sql`) com RLS; a 0121 já aceita `tier` L0/L1/L2. As demais tabelas desta seção são planejadas.

Evidência atual (fixture):
- `SacTicket` (`apps/api/src/modules/operations/store.ts:77`) com `tier: "L2"` na criação; leitura por tier desde #304. Prioridade, SLA e histórico existem desde a 0121.
- Semente de desenvolvimento `sac-001` «Demora en respuesta PQRS» em `seedOperationsFixtures` (`store.ts:381`).

Tabelas planejadas (todas com RLS por escopo, ADR-001; entidades com regra ou valor de jurisdição têm `country_code`):

| Tabela | Campos principais | Observação |
| --- | --- | --- |
| `sac_ticket` | `id`, `tier` (L0/L1/L2), `scope_type`, `scope_id`, `country_code`, `category_id`, `priority` (P0–P3), `status`, `sla_policy_id`, `requester_id`, `assignee_id`, `linked_pqrs_id`, `linked_payment_intent_id`, `opened_at`, `closed_at` | `status`: `nuevo`, `en_proceso`, `pendiente_cliente`, `escalado`, `resuelto`, `cerrado`. |
| `sac_ticket_event` | `id`, `ticket_id`, `tier_from`, `tier_to`, `action`, `actor_id`, `payload`, `created_at` | Append-only. Escalamiento grava aqui (RN-4). |
| `sac_category` | `id`, `tier`, `key`, `label_key` (es-CO), `country_code`, `escalable_to_l0` (bool) | Allowlist L1→L0 é este campo (RN-5). |
| `sac_sla_policy` | `id`, `tier`, `priority`, `first_response_minutes`, `resolution_minutes`, `calendar_ref`, `country_code`, `scope_id` (nulo = padrão) | Valores: [matriz canónica](../../ops/matriz-sla-canonica.md) §2; semilla en la migración 0121. |
| `sac_kb_article` | `id`, `kb` (KB-0/1/2), `audience`, `status`, `country_code` | Deflexão no widget antes de criar ticket. |
| `sac_csat_response` | `ticket_id` (único), `score` (1–5), `comment`, `created_at` | RN-11. |
| `jurisdiction_rule` (planejado no núcleo; ver multi-país) | `country_code`, `rule_key` (`sac.retention.<tier>`, `sac.calendar`), `value`, `source_ref`, `status` | Retenção por tier e calendário entram como dado; regra sem fonte fica `[PENDENTE-ASESOR]`. |

Auditoria de sessão de suporte L0 pertence a M34 (`support_session_audit`), não a esta spec.

## 6. API

Real (evidência):
- `GET /v1/sac/tickets` (`apps/api/src/app.ts:197` → `handleListSacTickets`, `apps/api/src/modules/operations/handlers.ts:394`). Retorna `{ items }` lido de `sac_ticket` sob RLS (`listSacTickets`, `store.ts:362`). Aceita `ADMIN_PH`, `DIRECTOR` e `STAFF`.
- Cliente web: `apps/web/src/api/operations.ts:57-58` (`fetchSacTickets`, tipo `unknown[]`, sem contrato) e `apps/web/src/features/administracion/pages/AdminPage.tsx:22-25`, `:70-73`.

Planejado (não implementado; nenhum contrato em `packages/contracts/src/`):

| Método | Rota | Papel | Função |
| --- | --- | --- | --- |
| GET | `/v1/sac/tickets` | L1/L2 conforme escopo | Lista com filtros `tier`, `status`, `priority`. Passa a validar contrato. |
| POST | `/v1/sac/tickets` | residente, `sac_agent`, `admin_ph` | Cria ticket no tier do ator (US-1). |
| GET | `/v1/sac/tickets/:id` | conforme escopo | Detalhe com `sac_ticket_event`. |
| POST | `/v1/sac/tickets/:id/escalate` | L2→L1 ou L1→L0 | Corpo: `category_id` obrigatório (RN-3, RN-5). |
| POST | `/v1/sac/tickets/:id/csat` | residente, solicitante | Resposta CSAT (RN-11). |
| GET | `/v1/platform/sac/queue` | `platform_operator`, `platform_support` | Fila L0 com PII mascarada (RN-2). |
| GET | `/v1/sac/kb` | conforme audiência | Artigos KB-0, KB-1, KB-2. |

Erros: `forbiddenRole` (papel fora da lista), `notFound` para ticket de outro escopo (não revela existência, RN-1).

Implementado em 2026-12-14 (#304):
- `GET /v1/platform/sac/queue?coproperty_id=...` serve a fila **L0** da plataforma somente dentro de uma sessão de suporte ativa (`platform_support_session_active`). PII mascarada; completo só com sessão break-glass e papel `support_break_glass` (cada leitura completa grava `access.break_glass.read.v1`).
- `GET /v1/platform/sac/tickets/:id` lê um ticket L0 dentro da sessão ativa; ticket de outro tier responde 404.
- Separação de tiers: as rotas de tenant só devolvem os tiers que o ator pode ver (`canViewTier`) e nunca L0; a rota de plataforma só L0. Teste de fuga em `apps/api/src/modules/operations/sac-tier-isolation.test.ts`.

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `sac.ticket_created` (tier, scope_id, category_id, priority)
- `sac.ticket_status_changed` (de, para)
- `sac.ticket_escalated` (tier_from, tier_to, category_id)
- `sac.sla_breached` (ticket_id, métrica: primeira resposta ou resolução)
- `sac.ticket_closed` e `sac.csat_received`
- `access.support_session.started.v1` e `access.support_session.ended.v1` (M34; nomes do código, D-EV-1)

Integrações:
- M5 PQRS: referência `linked_pqrs_id`; sem mudança de estado em M5 (RN-8).
- M9 pagos: referência `linked_payment_intent_id` (RN-9).
- M6 notificações e canal: via plataforma de comunicações (ADR-020). Canal WhatsApp é Baileys não oficial (D6; oficial/BSP fora do sistema) e depende de G-LEGAL-WHATSAPP e ADR-010.
- M14 widgets W-SAC-*: métricas de deflexão e SLA.
- M31 traspaso: fila SAC-L1 é transferida no traspaso (`modulo-atencion-sac-multinivel.md`, «Integraciones»).
- M34 auditoria: sessões de suporte L0 e uso de `support_break_glass`.
- DIAN e Wompi: categorias «Integración DIAN» e «Wompi webhook» são apenas dados de categoria; a integração em si está em M13 e M9.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): canal de pagamento, fiscal, documento e banco entram como adaptadores por país. M33 não chama provedor diretamente.

## 8. Requisitos não funcionais

Jurisdição `CO` (fase atual) e reaproveitável LATAM:

| Item | Específico CO | Reaproveitável LATAM |
| --- | --- | --- |
| Calendário de festivos | Dados do `country_pack` CO (RN-7) | Mecanismo de calendário por `country_code` |
| Retenção por tier (Habeas Data) | Regra `sac.retention.<tier>` em CO: `[PENDENTE-ASESOR]` (Q-3; Ley 1581 é citada em ADR-019) | Modelo `jurisdiction_rule` |
| Canal WhatsApp | Baileys não oficial (D6), dependente de G-LEGAL-WHATSAPP (CO); oficial/BSP fora do sistema | Abstração de canal no M74, com fallback email/push/SMS |
| Categorias de escalamento com rótulos fiscais | «Integración DIAN» como dado CO | Catálogo `sac_category` por `country_code` |
| Fuso horário | COT (runbook) | Fuso por `country_pack` |
| Cobertura P0 24×7 e ack ≤ 15 min | Roster e acta CO (`acta-ops-sac-l0-roster.md` §3) | Política de cobertura como dado |
| Escalamento, RLS, SLA, KB, CSAT, PII mascarada | Nenhum | Reaproveitável |

Não funcionais planejados:
- Isolamento: RLS por `scope_id`; teste de fuga cross-tenant como merge blocker (G-TENANT).
- Disponibilidade: fila L0 P0 com cobertura 24×7 (runbook); demais filas conforme SLA configurado. Meta numérica de disponibilidade e latência de API para SAC: Q-6 (dono CTO), sem valor fixo nesta spec.
- Auditoria: trilha append-only em `sac_ticket_event` e em M34.
- Privacidade: PII mascarada em L0 (RN-2); retenção como dado (`jurisdiction_rule`).
- Idioma: rótulos de produto em es-CO; identificadores em inglês; corpo da spec em pt-BR.
- Escala: paginação obrigatória em listagens por escopo.

## 9. Estado real no repo

Evidência verificada (status `fixture`):
- Rota: `apps/api/src/app.ts:86` (índice `sac: "GET /v1/sac/tickets"`) e `:144-145`.
- Handler: `apps/api/src/modules/operations/handlers.ts:355-367`, papéis permitidos na linha 361.
- Persistência: `SacTicket` em `apps/api/src/modules/operations/store.ts:77`; tabela `apps/api/src/db/schema.ts:660`; listagem `:362`; isolamento em `operations/tenant-isolation.test.ts`.
- Tabela: nenhuma (`apps/api/src/db/schema.ts` sem `sac_ticket`).
- Papéis: `apps/api/src/auth/roles.ts:6-20` sem papéis SAC nem L0/L1 separados (apenas `platform_operator`).
- Contrato: nenhum em `packages/contracts/src/`.
- Web: `apps/web/src/api/operations.ts:57-58`, `apps/web/src/features/administracion/pages/AdminPage.tsx:22-25`, `:70-73`.
- Testes: nenhum teste de SAC nas suítes de `apps/api/src`.

Não implementado: criação de ticket, escalamento, SLA, KB, CSAT, PII mascarada, RLS por escopo para SAC, filas L0 e L1, cadastro de categorias e de políticas.

## 10. Testes

Planejados (todos determinísticos, isolados, sem dependência de país real; países de teste usam código sintético com `country_code` de fixture):

| ID | Alvo | Cenário | Defeito plausível coberto |
| --- | --- | --- | --- |
| T-1 | RN-1, US-1 | Ticket de outro `coproperty_id` não aparece em `GET /v1/sac/tickets` | Vazamento entre conjuntos |
| T-2 | RN-2, US-4 | Fila L0 não devolve telefone nem documento completos a `platform_operator` | PII exposta a suporte |
| T-3 | RN-2 | Visão completa só com `support_break_glass` e evento de auditoria gravado | Acesso sem trilha |
| T-4 | RN-4, US-2 | Escalamento L2→L1 preserva `tier` de origem e histórico em `sac_ticket_event` | Perda de histórico |
| T-5 | RN-3, RN-5 | Escalamento sem `category_id` é rejeitado; L1→L0 com categoria fora da allowlist é rejeitado | Escalamento indevido à plataforma |
| T-6 | US-1, residente | Residente não lista tickets L0 nem L1; recebe `forbiddenRole` | Exposição de fila interna |
| T-7 | RN-6 | Prazo de SLA vem de `sac_sla_policy` por `country_code` e tier; troca de política muda prazo sem alterar código | SLA hardcoded |
| T-8 | RN-7 | Festivo cadastrado no `country_pack` de fixture desloca vencimento | Prazo calculado sem calendário |
| T-9 | RN-8, RN-9 | Criar ou escalar ticket com `linked_pqrs_id` não altera estado da PQRS nem do pagamento | Efeito colateral em M5 ou M9 |
| T-10 | RN-11 | CSAT só após `cerrado`; segunda resposta para o mesmo ticket é rejeitada | Pesquisa duplicada ou prematura |

## 11. Debate e decisões

Debate de equipe (simulação, não decisão do CEO). Papéis sem fonte marcam [INFERÊNCIA]. «Sem menção a SAC» significa que a busca por SAC/M33/L0/L1/L2 no arquivo de debate não retornou resultados.

| Papel | Posição | Condição / fonte |
| --- | --- | --- |
| CEO | Pendente de decisão: abertura da GA de M33 e conflitos D-1 a D-10. Nada decidido nesta spec (debate não é decisão do CEO). | Rodada 2 do debate CPO: «R33 doc cerrado; G-SAC-TIER abierto hasta acta». |
| CTO | Tickets em um único motor com RLS por `scope_id`; teste de fuga cross-tenant é merge blocker. | G-TENANT (`critico-consolidado.md`), ADR-001. Owner de G-PLATFORM-ADMIN. |
| SD | Motor de tickets único e fila por tier; evento via outbox. Disponibilidade e latência de API para SAC não definidas. | `debate-sd.md` (NFR SaaS 99,5 % L1/L2 e p95 dashboard): valores não específicos de SAC; Q-6. |
| SA | Três níveis com fluxo de escalamento; L0 não pode vazar tickets entre tenants. | `debate-sa.md` (SAC M33 três níveis; «SAC L0 não vaza tickets entre tenants»). |
| DP | Escalamento como política (strategy) por tier; SLA e categorias como dado, sem `if (tier)` espalhado. | [INFERÊNCIA]. |
| CPO | Três níveis com nomes de cliente percebido; PQRS separada e vinculável; chat ao vivo como canal a decidir. | Rodada 2 e 5 do debate CPO; produto `modulo-atencion-sac-multinivel.md`. Conflito em D-3. |
| CFO | Sem impacto direto em causação ou cartera (RN-9). Ticket de factura SaaS apenas referencia pagamento. | [INFERÊNCIA]; M8, M9 e M13 não tratam SAC. |
| COO | Cobertura P0 24×7 com roster humano; handoff sexta 17:00 COT; sem acta, P0 degrada a P1. | `runbook-sac-l0.md`; `acta-ops-sac-l0-roster.md`. |
| CMO | Glossário es-CO e tooltips para separar SAC de PQRS em comunicação comercial. | `critico-revisao-m32-m34.md` (achado Baixa, owner CPO); copy revisada por CMO [INFERÊNCIA]. |
| CHRO | Roster P0 24×7 implica escala e compensação de guardia; condições trabalhistas CO são [PENDENTE-ASESOR]. | [INFERÊNCIA]; `debate-chro.md` sem menção a SAC. |
| CCO | Sem impacto direto; custo/risco do canal Baileys não oficial (D6) por país entra na operação da administradora; sem BSP/oficial. | [INFERÊNCIA]; `debate-cco-detalle-es-co.md` sem menção a SAC. |
| CCS | Residente abre ticket de mora ligado à unidade; SAC não altera saldo. L0 não vê conteúdo de PQRS. Owner de roster e escalamento. | `debate-ccs.md` (R4: «SAC em runbook-sac-l0; L0 24×7 só plataforma interna»; G-SAC-TIER separado de M31). |
| CSO | PII mascarada em L0; visão completa só com sessão auditada; retenção por tier como dado. | `critico-consolidado.md` (G-PLATFORM-ADMIN, G-COMPLIANCE-AUDIT); [INFERÊNCIA] para o papel. |
| Legal | Retenção Habeas Data por tier e canal WhatsApp: [PENDENTE-ASESOR]. Copy de SLA comercial revisada antes de GA (O4). | `acta-ops-sac-l0-roster.md` §5 (O4); G-LEGAL-WHATSAPP; `debate-legal.md` sem menção a SAC. |
| Crítico | Risco de vazamento entre conjuntos e de L0 ler mora do residente sem auditoria; SLA P0 sem roster real; NO-GO GA sem waiver. | `critico-revisao-m32-m34.md` (M33, Alta e Média); `critico-consolidado.md:125`. |

Decisões e conflitos de fonte:

| ID | Decisão ou conflito | Estado |
| --- | --- | --- |
| D-1 | Modelo de níveis: produto escreve «L0 → L1 → L2 → L3» e tabela com três níveis; esta spec adota L0/L1/L2 com residente como ator de L2. | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): modelo L0, L1 e L2, com residente como ator de L2: é o modelo da spec e evita um quarto nível |
| D-2 | SAC separado de PQRS (M5), que permanece em `operations`; vínculo por `linked_pqrs_id`. | decidido por fonte (`critico-revisao-m32-m34.md`, produto) |
| D-3 | Canal «Chat en vivo» listado no produto (horário comercial L0, L1 e opcional L2); ADR-020 §1 e spec de comunicações excluem chat humano em tempo real. Esta spec exclui chat. | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): chat em tempo real fica fora (ADR-020): coerente com a arquitetura de comunicações |
| D-4 | SLA: produto (SAC-L0 P1 1 h laboral/8 h; SAC-L0 P3 8 h/72 h; SAC-L1 P1 2 h/24 h; SAC-L2 P1 4 h/48 h) difere do runbook (P1 1 h laboral/8 h; P2 4 h/2 dias laborables; P3 1 dia/5 dias; P0 15 min). Valores vão como dado de `sac_sla_policy`. | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): SLA do runbook como padrão, guardado como política configurável em sac_sla_policy: o runbook é o documento operacional. **Resuelto 2026-12-14 (#411):** fuente única = [matriz-sla-canonica.md](../../ops/matriz-sla-canonica.md) §1–2; los valores divergentes de producto (SAC-L0 P3 8 h/72 h) quedan reemplazados por P3 L0 = 1 día/5 días; la siembra de la migración 0121 coincide con la matriz y está verificada por `sac-sla.test.ts` |
| D-5 | Nomes de papéis: produto usa `platform_support`, `helpdesk_admin`, `sac_agent`; código tem `platform_operator` e não tem os outros. `support_break_glass` não existe (M34). | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): criar platform_support, helpdesk_admin e sac_agent em roles.ts; support_break_glass fica no M34: papéis necessários ao fluxo |
| D-6 | G-TENANT: `abierto` pela regra D-O3 3 (conflito `en progreso` × `abierto` no critico). | `aceita` (fonte: D-O3 regra 3) |
| D-7 | Gate de M33: `catalogo-modulos.md:70` mostra `—`; `:111` e `critico-consolidado` mostram G-SAC-TIER. | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): gate do M33 é G-SAC-TIER: o gate citado no critico-consolidado |
| D-8 | ADR-019 §3 lista como `HUMAN_ONLY` a «respuesta a queja formal» e o «nivel 2 con decisión de política» (G-SAC-TIER); o produto usa «Nivel 2» para SAC-L2. Esta spec trata a decisão de política como humana (RN-10). | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): decisão de política e resposta a queixa formal são humanas (RN-10): alinhado ao HUMAN_ONLY do ADR-019 |
| D-9 | Calendário de festivos por `coproperty` ou por `management_company` (produto diz ambos). | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): feriados por conjunto, com calendário da administradora como padrão: horário e feriado são locais |
| D-10 | Retenção Habeas Data por tier (regra jurídica). | `[PENDENTE-ASESOR]` |
| D-11 | Integração com mesa externa de terceiros fora do sistema. | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): mesa externa de terceiros fica fora do sistema: fora de escopo |
| D-12 | CSAT público só com dictamen Legal antes de exibição. | `[PENDENTE-ASESOR]` |
| D-13 | Países além de CO fora do produto; Brasil fora do sistema (D-O1). | `aceita` (fonte: decisões do dono D-O1) |

Críticos (achados com owner, de `critico-revisao-m32-m34.md`):
- C-1 (Alta, CTO): SAC-L0 vê metadados de L1/L2 sem RLS e audit implementados. Mitigação: cola em `platform_id`, PII mascarada, sessão auditada.
- C-2 (Média, CPO + Ops): escalamento L2→L1→L0 sem runbook SAC-L0 (SLA, plantillas, status page). Mitigação: `runbook-sac-l0.md`.
- C-3 (Baixa, CPO): confusão SAC vs PQRS em marketing. Mitigação: glossário es-CO e tooltips.

## 12. Perguntas abertas

| ID | Pergunta | Dono |
| --- | --- | --- |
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

- M33-1: tabela `sac_ticket`, `sac_ticket_event`, `sac_category`, `sac_sla_policy` com `country_code` e RLS por escopo. Épica E1 ext. Depende de G-TENANT.
- M33-2: papéis SAC e separação L0/L1/L2 em `apps/api/src/auth/roles.ts` (D-5). Épica E1 ext. Depende de G-SAC-TIER e G-PLATFORM-ADMIN.
- M33-3: escalamento entre níveis com histórico e allowlist (RN-3, RN-4, RN-5). Épica E1 ext.
- M33-4: máscara de PII em L0 e sessão de suporte auditada. Épica E1 ext. Depende de G-SAC-TIER e G-COMPLIANCE-AUDIT.
- M33-5: SLA por nível e calendário por jurisdição como dado (RN-6, RN-7). Épica E1 ext. Depende de D-4.
- M33-6: drill P0 documentado em 2026-02-15 (acta Ops). Épica E1 ext. Depende de G-OPS.
- M33-7: base de conhecimento KB-0/1/2 e CSAT (RN-11). Épica E1 ext.

## Critérios de aceite (verificação 2026-12-12)

Aceite por nível (L0/L1/L2) só com evidência automatizada dos itens abaixo; GA continua dependente de G-SAC-TIER e dos demais gates, sem waiver implícito desta seção.

- **US/RN/T sob medida:** US-1+RN-1/T-1/T-6 (residente cria e acompanha só os próprios tickets L2; ticket de outro `coproperty_id` não lista; L0/L1 → `forbiddenRole`); US-2+RN-3/RN-4/T-4/T-5 (agente L2 atende a fila do conjunto ativo e escala L2→L1 com `category` obrigatória, preservando ticket, histórico em `sac_ticket_event` e `tier` de origem, sem recriar); US-3+RN-5/T-5 (L1 vê escalados do portfólio e só escala L1→L0 em categoria da allowlist `escalable_to_l0` como dado, fora dela → recusado); US-4+RN-2/T-2/T-3 (L0 com telefone/documento/e-mail mascarados; visão completa só via `support_break_glass` com sessão auditada em M34); US-5+RN-6/RN-7/RN-11/T-7/T-8/T-10 (SLA de primeira resposta/resolução lido de `sac_sla_policy` por tier/prioridade/`country_code`, festivos do `country_pack` deslocam vencimento em COT, CSAT 1–5 só após `cerrado` e uma resposta por ticket). RN-8/RN-9/T-9: criar/escalar ticket com `linked_pqrs_id`/`linked_payment_intent_id` não altera PQRS (M5), saldo (M8) nem pagamento (M9). RN-10: decisão de política e queja formal são `HUMAN_ONLY`; agente/IA sugere e escala com evidência, nunca fecha nem sanciona sozinho. KB-0/1/2 só para a audiência do nível.
- **Cross-tenant / RLS regra C:** `sac_ticket`, `sac_ticket_event` (append-only), `sac_category`, `sac_sla_policy`, `sac_kb_article` e `sac_csat_response` com escopo (`platform_id`/`management_company_id`/`coproperty_id` conforme o tier), RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`); sem GUC de escopo, zero linhas. T-1 estendido: agente L2 de A não lista/lê/escala ticket de B por lista nem ID; L1 de uma administradora não vê L1/L0 de outra; L0 não lê ticket nominal L1/L2 fora do escopo L0 nem com PII completa; escalamento não move ticket para outro tenant.
- **Cross-role (§3):** `platform_operator`/`platform_support` só fila L0 com PII mascarada (impersonação só auditada, onde permitida); `director`/`helpdesk_admin` só L1 do portfólio e L2 escalados dele; `admin_ph`/`sac_agent` só L2 do conjunto ativo (sem administrar categorias, no caso do `sac_agent`); residente só os próprios L2; consejo só agregado/SLA do conjunto, sem ticket nominal sem necessidade; terceiro citado sem acesso e sem exposição (Ley 1581).
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín) sob a mesma administradora e uma segunda administradora com um conjunto próprio, com tickets L2 abertos/escalados/fechados com CSAT, ticket L1 escalado, ticket L0 de plataforma com PII mascarada, categorias com e sem `escalable_to_l0`, políticas SLA por tier/prioridade e festivo CO no calendário; usuários es-CO de residente, `admin_ph`/`sac_agent`, `director`/`helpdesk_admin`, `platform_operator` e consejo, com assuntos parecidos nos dois conjuntos para provar isolamento.
- **Matriz de partes testada (§3):** residente abre, acompanha, avalia e contesta por escalamento L2→L1/PQRS; L2 responde/escala com SLA do tier; administradora L1 atende conjuntos e só escala categorias da allowlist; consejo fiscaliza agregado/SLA; plataforma L0 atende o cliente SaaS sem dado de residente fora do escopo e com break-glass auditado; agente/IA só sugere; terceiro citado não é exposto.
- **D21/D6 (resíduos corrigidos):** SAC é o canal único residente↔condomínio e condomínio↔administradora — todo contato de saída (aviso, cobrança, comunicado, voz) nasce/volta como registro SAC com autor/canal/conteúdo antes ou junto do envio, e toda voz entra transcrita com áudio original vinculado e falante identificado (exceções por natureza voltam como registro); WhatsApp só via Baileys não oficial (D6), nunca oficial/BSP, com número da administradora/condomínio, opt-in por finalidade, ritmo conservador, sessão monitorada, fallback email/push/SMS e abstração de canal no M74 — teste negativo de configuração/contrato sem provedor BSP/oficial e de banimento simulado degradando para fallback sem perder o registro SAC.
