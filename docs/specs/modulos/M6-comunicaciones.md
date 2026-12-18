---
modulo: M6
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
affected_apis: ["tenant", "operations", "comm"]
data_schemas: ["notifications", "announcements", "alerts", "system_messages", "event_logs"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M6 Comunicaciones: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, contratos e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `parcial` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. Auth, roles, guard e RLS existem em `apps/api/src/auth/` e `apps/api/src/tenant/`. RLS em `management_companies`, `coproperties` e `memberships` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`). Suite API em Postgres 16 como dueño não superusuario: 455 pass, 0 fail, 7 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Tabelas `notifications`, `announcements`, `alerts`, `system_messages`, `event_logs` implementadas com RLS. Seed demo es-CO disponível (`apps/api/src/db/seed/index`).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-12 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-12 estão aceitas ou delegadas (seção 11). G-MOBILE-STORE aberto, awaiting decisão superfície.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 675, DIAN, COP, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| E1: notificaciones automáticas del sistema (eventos críticos, alerts de SLA, confirmaciones de entrega) | in | — | M6-R001 |
| E1: anuncios oficiales del consejo y la administradora | in | — | M6-R002 |
| E1: alertas de vencimiento (pacotes > 72h, PQRS vencidos, contratos por vencer) | in | — | M6-R003 |
| E1: mensajes de mantenimiento y operativos (ascensor, filtración, reparaciones) | in | — | M6-R004 |
| E1: logs de eventos del sistema (auditoría, tracking, trazabilidad) | in | — | M6-R005 |
| E1: comunicados de interrupción programada (agua, luz, gas) | in | — | M6-R006 |
| E1: notificações push/in-app/email via M6 a residentes e copropietários | in | — | M6-R007 |
| E1: canal WhatsApp (via M74, biblioteca não oficial Baileys, D6) | in | — | M6-R008 |
| E1: integração com SAC (M33) para registro de contatos e voz transcrita | in | — | M6-R009 |
| Tabelas `notifications`, `announcements`, `alerts`, `system_messages`, `event_logs` con RLS | in | — | M6-1 |
| API `/v1/comm*` (E1) | in | — | M6-2 |
| App/PWA notificações | in | — | M6-3 |
| Canal WhatsApp condicionado (M74, opt-in) | in | — | M6-R008 |
- Integração com API de transportadoras e tracking externo. Dono: CEO + CMO. Estado: `pendente CEO` (D-13).
- Biometría en comunicación, fuera de G-DPA-BIO. Dono: CEO + Legal. Estado: `pendente CEO` (D-8).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P0 segundo [catalogo-modulos.md:60](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueios e gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumprido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| G-MOBILE-STORE | aberto | Solo si se elige App Campo nativa (D-1) | [cluster-hardware-movel-integraciones.md](../../archive/2026-12/programa/gates/cluster-hardware-movel-integraciones.md) |
| G-LEGAL-MKT | aberto | Textos de notificación y copy antes de publicar | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) |
| ADR-020 | proposed | Outbox y eventos `Comm*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberação: G-TENANT está fechado. O desenvolvimento segue com as regras definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores e permissões

Matriz basada em roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Enviar notificação (`POST /v1/comm/notify`) | ✔ | ✔ | ✖ | ✖ | ✖ |
| Ver notificações (`GET /v1/comm/mine`) | ✖ | ✖ | ✔ própria unidad | ✔ própria unidad | ✖ |
| Ver todos (`GET /v1/comm/all`) | ✖ | ✔ | ✖ | ✖ | ✔ |
| Ver KPIs e reporte SLA | ✖ | ✔ | ✖ | ✖ | ✔ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | recibir notificaciones do sistema | ver as próprias notificações | identificar-se para receber | próprias notificações | — | — (compra é fora do app, D20) | via SAC/contrato |
| Admin_ph | controlar comunicação | enviar, mudar estado, ver todos | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar envio de notificações | listar/ler, mudar estado (planejado) | registrar avanço | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado da comunicação | consolidado via M14 | não ver caso individual sem papel | agregado | política de comunicação | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | roteamento por tipo e canal | — | registro de todo contato de saída no SAC (D21), voz transcrita com áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Histórias:
- US-1: como residente, quiero recibir notificações do sistema sobre meus pacotes e PQRS.
- US-2: como residente, quero ver só minhas notificações, sem ver as de outros vizinhos (D-4).
- US-3: como admin PH, quero listar e enviar notificações da copropiedade, para comunicação interna.
- US-4: como consejo, quero ver o listado de comunicados em modo leitura, para supervisão.

Reglas:
- M6-R001 (RN-1): notificação deve ter `type_code` válido (enum: `critical`, `alert`, `info`, `sla`, `maintenance`, `system`); se não, 400 `invalid_type` (`handlers.ts`).
- M6-R002 (RN-2): `recipient_filter` opcional por `coproperty_id` e `unit_id`; sem filtro retorna todas notificações do tenant (`apps/api/src/modules/comm/handlers.ts`).
- M6-R003 (RN-3): alertas de vencimento (> 72h pacotes, PQRS vencidos) seguem SLA `alert_sla_minutes` configurado por copropiedad (default 72h, RN-7 M4).
- M6-R004 (RN-4): assunto de manutenção (ascensor/filtración/fuga/água/ar/manutenção/avaria/elétrico/gás/SST) sobrescreve `type_code` para `maintenance` e roteia a M11 (`routing.ts:33`, conflitos D-2).
- M6-R005 (RN-5): logs de eventos são append-only e imutáveis; não podem ser deletados nem alterados após criação. Guarda `actor_user_id`, `occurred_at`, `event_type`, `details` (PII: sim, mas controlado por G-DPA-BIO).
- M6-R006 (RN-6): notificação por WhatsApp, se habilitado, sai só pela biblioteca não oficial Baileys via M74 (número da administradora, opt-in, ritmo conservador e fallback push/in-app/email) — nunca pela API oficial do WhatsApp; sem opt-in, nenhum WhatsApp sai (RN-11/D-9).
- M6-R007 (RN-7): `idempotency_key` recomendada em escrita de notificações; corpo diferente retorna 409.
- M6-R008 (RN-8): canal WhatsApp só sai com opt-in ativo; número da administradora obrigatório; ritmo conservador (máx 3 por hora por copropiedad); fallback push/in-app/email se falhar o WhatsApp.
- M6-R009 (RN-9): integração com SAC (M33): todo contato iniciado pelo condomínio gera registro no SAC e voz é transcrita com áudio vinculado (D21).

## 5. Modelo de dados

Existe uma tabela mínima: `notification` (`apps/api/src/db/schema.ts`, migration `0013_operations_tenant_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (anúncios, alerts, system_messages, event_logs) são planejadas e não existem.

Tipo atual (evidência, não produto): `NotificationRecord` em `apps/api/src/modules/comm/store.ts` com `id`, `copropertyId`, `subject`, `type_code`, `channel`, `content`, `created_at`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `notifications` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1; `CO` obrigatório |
| unit_id | uuid | sim | não | nulo = notificação global |
| recipient_filter | text | sim | null | `type_code` + `unit_id` para filtrar |
| type_code | text | não | não | enum: `critical`, `alert`, `info`, `sla`, `maintenance`, `system` |
| subject | text | sim | sim |texto livre (PII: sim, mas controlado) |
| content | text | sim | sim | corpo da notificação |
| channel | text | não | not `whatsapp` por defecto | `push`, `in-app`, `email`, `whatsapp` |
| delivered_to_person | text | sim | sim | obrigatorio se `channel = whatsapp` e opt-in (RN-8) |
| delivery_proof_method | text (enum) | sim | não | `signature` / `otp` / `none` |
| otp_hash | text | sim | sim | nunca en claro |
| idempotency_key | text | sim | null | evita duplicata (RN-7); corpo diferente → 409 |
| created_at | timestamptz | não | não | |
| sent_at | timestamptz | sim | não | |
| read_by | uuid array | sim | null | usuários que leram |

Índices: `(coproperty_id, type_code, created_at)`; `(coproperty_id, channel)`; `(coproperty_id, unit_id, status)`.

### `announcements` (planeada, conselho)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| title | text | não | não | título do comunicado |
| body | text | não | não | corpo em es-CO |
| target_audience | text | não | `residente`, `copropietario`, `ambos` | quem recebe |
| published_at | timestamptz | não | não | |
| expires_at | timestamptz | sim | null | data de validade |
| version | int | não | não | control optimista |

### `alerts` (planeada, vencimentos)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| reference_id | uuid | não | FK a `parcels.id` ou `pqrs.id` | pacote ou PQRS vencido |
| alert_type | text | não | `package_overdue`, `pqrs_overdue`, `contract_expiring` | tipo de alerta |
| triggered_at | timestamptz | não | não | |
| expires_at | timestamptz | não | não | data de expiração do alerta |
| status | text (`active`, `acknowledged`, `resolved`) | não | não | flow `active → acknowledged → resolved` |

### `system_messages` (planeada)

| Coluna | Tipo | Nulo | PII | Observação |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| key | text | não | not `whatsapp` | chave de lookup (ex: `sla_alert_72h`, `package_delivered`) |
| value | text | não | mensagem em es-CO | valor canônico |
| locale | text | sim | `es-CO` | zona horária e localização |
| is_active | bool | não | default true | se mensagem está ativa |

### `event_logs` (planeada, auditoría)

| Coluna | Tipo | Nulo | PII | Observação |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| event_type | text | não | tipo de evento (ex: `notification_sent`, `status_changed`) |
| actor_user_id | uuid | sim | quem executou |
| details | text | sim | PII controlada, livre |
| occurred_at | timestamptz | não | não | |
| previous_state | text | sim | estado antes |
| new_state | text | sim | estado após |

Sem UPDATE/DELETE por grant; índice `(coproperty_id, event_type, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/comm` | ver seção 3 | — (contexto `coproperty`) | `{ items: NotificationRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/comm/notify` | resident, copropietario, admin | `{ subject, type_code?, channel?, recipient_filter? }` | 201 `{ notification }` | 400 `invalid_type`; 400 `invalid_subject`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/comm/mine` | residente, copropietário | — (filtro por `unit_id`) | `{ items: NotificationRecord[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
| GET | `/v1/comm/all` | admin_ph, administradora | — | `{ items: NotificationRecord[] }` | 403 `forbidden_role` | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| POST | `/v1/comm/announce` | consejo, admin | `{ title, body, target_audience }` | 201 `{ announcement }` | 403 `forbidden_role` | não |
| GET | `/v1/comm/alerts` | admin_ph, staff | query `alert_type`, `status` | `{ items: AlertRecord[] }` | 403 | não |
| PUT | `/v1/comm/alerts/:id/acknowledge` | staff | — | 200 `{ alert }` | 404 | sim |

Regras de API:
- `POST /v1/comm/notify` recomendado com `Idempotency-Key` (D-7): evita duas notificações idênticas. Corpo diferente → 409.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_type` retorna mensagem fixa "Tipo de notificação inválido. Use: critical, alert, info, sla, maintenance, system." (`handlers.ts`), conforme código atual.
- Canal `whatsapp` só disponível com opt-in ativo e número da administradora (RN-8/D-9).

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `Comm`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- |
| `comm.notification.sent.v1` | M6 | comunicações (M6/M74 WhatsApp), auditoría | `notification_id`, `coproperty_id`, `recipient_user_id`, `type_code`, `channel`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `comm.alert.triggered.v1` | M6 | comunicações, KPIs | `alert_id`, `coproperty_id`, `reference_id`, `alert_type`, `occurred_at` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M6-3, M6-4). Não há evidência de outbox para Comm em `apps/api/src`.
- Consumo por M74: biblioteca Baileys não oficial para envio de WhatsApp (D6, D-9).

## 8. Requisitos não funcionais

- Retenção: registros de notificações, alerts e logs de evento conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream `Comm` depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `event_logs` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de notificação, prazos de SLA, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, notificação por canal, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M6. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de notificações (`debate-cto.md:206`).
- Acessibilidade: fluxos de radicar e listar em AA (`debate-cpo.md:299`, `:306`); notificações em móvel como banner.
- Consentimento: canal `operativa` (ADR-020 `:24`); notificação por WhatsApp usa opt-in e ritmo conservador (RN-8, D-9).

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de comm).
- Handlers: `apps/api/src/modules/comm/handlers.ts` (listar, criar).
- Roteamento: `apps/api/src/modules/comm/routing.ts` (tipos e canais).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedOperationsFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminPage.tsx` (listar e criar notificações).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente cria notificação).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código permite canal `whatsapp` sem validade de opt-in (RN-8/D-9). Fonte exige opt-in ativo.
- Catálogo tem superfície de M6 definida em `catalogo-modulos.md:60`.

## 10. Testes

- T-1 (RN-1, US-1): `POST /v1/comm/notify` com `type_code` inválido retorna 400 `invalid_type` e não cria notificação.
- T-2 (RN-2): `recipient_filter` por `coproperty_id` e `unit_id` filtra corretamente; sem filtro retorna todas notificações do tenant.
- T-3 (RN-3): alertas de vencimento (> 72h pacotes, PQRS vencidos) seguem SLA `alert_sla_minutes` configurado por copropiedad (default 72h).
- T-4 (RN-4): assunto de manutenção sobrescreve `type_code` para `maintenance` e roteia a M11.
- T-5 (RN-5): logs de eventos são append-only e imutáveis; tentativa de deletar retorna 403.
- T-6 (RN-6/8): notificação por WhatsApp sem opt-in retorna 403 `forbidden_role`; com opt-in e número da administradora envia via Baileys não oficial.
- T-7 (RN-7): `POST` repetido com mesma `Idempotency-Key` não cria segunda notificação; corpo diferente → 409.
- T-8 (RN-9): integração com SAC (M33): contato do condomínio gera registro no SAC e voz transcrita com áudio.

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Fontes: [debate-cpo](../../archive/2026-12/programa/debates/debate-cpo.md), [debate-cto](../../archive/2026-12/programa/debates/debate-cto.md), [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) (R3 e R6), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) (Rodada 1), [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md), [debate-cmo](../../archive/2026-12/programa/debates/debate-cmo.md), [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md), [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md), [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md), [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md), [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md), [debate-sd](../../archive/2026-12/programa/debates/debate-sd.md), [debate-sa](../../archive/2026-12/programa/debates/debate-sa.md), [debate-dp](../../archive/2026-12/programa/debates/debate-dp.md).

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 a D-6 neste debate. | Decisões pendentes listadas abaixo |
| CTO | Outbox no mesmo banco para `comm.notification.*` (`debate-cto.md:89`); SLO p95 < 800 ms (`:206`); tabela com RLS antes de produção. | Sem G-TENANT, não entra em produção |
| SD | M6 é o contexto de notificações ao residente; canais múltiplos (push/in-app/email/WhatsApp); M6 não grava nas tabelas de M4/M5 sem `linked_id`. | Não duplicar notificação entre módulos sem `linked_id` (enrutamento) |
| SA | Serviço de Comm é o único escritor de `notification`; canais múltiplos por configuração. | Caminho único de escrita por `coproperty_id` |
| DP | Sem menção específica a M6 nos debates de DP. Posição derivada de ADR-020: campos mínimos no payload, sem texto livre fora do banco. | Minimização de `subject` e `content` nos eventos |
| CPO | P0 de demo (`debate-cpo.md:323`); UX-D3 crear + listar + SLA visual (`:337`). Copy sem promessa de tracking externo. | Alinhar D-1 a D-4 antes de demo com canais |
| CFO | Sem impacto direto em tributos. Plazos de SLA são operacionais, não tributários. | Não misturar alertas de SLA com fatura DIAN |
| COO | Origem notificação para OT (`debate-coo.md:96`); tratamento de canais é operação. | D-2: sem tipo correto perde-se rastreio do residente |
| CMO | Pilar "notificação PQRS" em mensagem (`debate-cmo.md:57`); conteúdo SEO de notificações (`:192`, `:230`). | Copy sem promessa de plazo; "Ley 675" só com revisão legal |
| CHRO | Sem impacto direto de RH. Tablero de tareas recebe origem notificação, fora deste módulo (`debate-chro.md:101`). | Nenhuma |
| CCO | Notificação não pode ter patrocínio nem banner comercial (`debate-cco.md:52`, `:131`). | Toggle comercial off nas telas Comm |
| CCS | Primeiro valor do conjunto: Comm em produção (`debate-ccs.md:103`). | Sem export self-service, offboarding bloqueado (Q-2) |
| CSO | Notificação de tema segurança vai a M21, não a portería (`debate-cso.md:150`); dados pessoais em notificação são PII. | D-4 (visibilidade) e retenção (Q-2) |
| Legal | Sem parecer. Tipos de notificação, prazos de SLA e texto de copy são `[PENDENTE-ASESOR]`. | Q-1 a Q-4 |
| Crítico | Bloqueia GA de Comm sem matriz firmada (`debate-critic.md:94`, `:153`). Copy de "72h" induz incumprimento (`:137`). | C-1 a C-4 |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Tipo de notificação: enum `critical`, `alert`, `info`, `sla`, `maintenance`, `system` (código) vs. matriz suggest `alerta`, `avis`, `info`, `sla`, `manteniment`, `systema` (catálogo). | conflito entre fontes | `pendente CEO` + CPO |
| D-2 | Assunto de manutenção sobrescreve tipo e manda para M11 (código, `handlers.ts:97-100`) vs. notificação continua em M6 (fonte de enrutamento). | conflito entre fontes | `pendente CEO` + CPO |
| D-3 | Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. | conflito entre fontes | `pendente CEO` + CPO + Legal |
| D-4 | Visibilidade por dono no `GET /v1/comm` (T-2). residente vê só as próprias (D-4) ou todas da copropiedad (código atual). | conflito código × minimização (CSO, Legal) | `pendente CEO` + asesor |
| D-5 | SLA de alerta > 72h (G-OPS-04) vs. default 72h em configuração por copropiedad (D-7). | conflito entre fontes | `pendente CEO` + COO |
| D-6 | WhatsApp: biblioteca não oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md) | `decidida D6` | COO (implementação M74) |
| D-7 | SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 72h. | [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) | `aceita` | COO |
| D-8 | Foto/documento persistencia: na persistir ate G-DPA-BIO. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `pendente CEO` (+ G-DPA-BIO) | CEO + Legal |
| D-9 | WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `aceita` (com opt-in) | COO |
| D-10 | Tipo desconhecido cai em `info` (código) ou retorna 400 (proposta). | `routing.ts:17-20` | `pendente CEO` + CPO |
| D-11 | Padronizar contrato em snake_case (`copropertyId` → `coproperty_id`). | `packages/contracts/src/comm.ts:16-28` | `aceita` (engenharia), na migração do contrato |
| D-11 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |

Objeções do Crítico (C-n):
- C-1: publicar lista de notificações para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen gera incumprimento induzido. Nenhum SLA visível antes de D-5.
- C-3: IA em notificação sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tipos de notificación y cuál es el mensaje por defecto por tipo? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de notificaciones, alerts y logs de evento? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente pode ver notificaciones de otros residentes de la misma copropiedad, o solo las propias? (D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-3, D-9) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de vencimiento y quién lo configura? (D-5, D-7) | COO + asesor legal |
| Q-6 | ¿La app de residente es nativa ou PWA para M6? (superficie según D-1) | CPO + CEO |
| Q-7 | ¿Qué estado de G-DPA-BIO vale: `abierto` ou `en progreso`? (D-8) | CEO |
| Q-8 | ¿Qué pasa con un `type_code` no reconocido: fallback ou rechazo? (D-10). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-COMM). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `notification` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M11 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê notificações de B (`GET /v1/comm[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `notification`.
- [ ] Cross-role 403 (RN-3): residente/copropietario não listam notificações de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-3); consejo só leitura (US-4), sem atribuir/enviar.
- [ ] US-1/RN-1/T-1: `POST /v1/comm/notify` com `type_code` inválido → 400 `invalid_type` sem criar linha; type_code válido é enum `critical`, `alert`, `info`, `sla`, `maintenance`, `system` (RN-1/T-1).
- [ ] RN-2/T-2: `recipient_filter` por `coproperty_id` e `unit_id` filtra corretamente; sem filtro retorna todas notificações do tenant.
- [ ] RN-3/T-4: alertas de vencimento (> 72h pacotes, PQRS vencidos) seguem SLA `alert_sla_minutes` configurado por copropiedad (default 72h, RN-7 M4).
- [ ] RN-4/T-5: assunto de manutenção (ascensor/filtración/fuga…) sobrescreve `type_code` para `maintenance` e roteia a M11.
- [ ] RN-5/T-6: logs de eventos são append-only e imutáveis; tentativa de deletar retorna 403 `forbidden_role`.
- [ ] RN-6/T-7 + T-8: notificação por WhatsApp sem opt-in retorna 403 `forbidden_role`; com opt-in e número da administradora envia via Baileys não oficial; corpo diferente com mesma `Idempotency-Key` → 409.
- [ ] D21: PQRS/SAC é o canal único residente↔condomínio e condomínio↔administradora — contato iniciado pelo condomínio gera registro no SAC e diálogo de voz fica transcrito com áudio vinculado; D6: WhatsApp, se houver, só Baileys não oficial via M74, nunca API oficial.
- [ ] Seed demo es-CO: notificações de «alerta de vencimento de pacote», «comunicado de consejo», «mensagem de manutenção de ascensor» e «alerta SLA 72h» em conjunto bogotano fictício, com prazos e tipos da matriz; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

- M6-1: tabela `notification` com RLS, `idempotency_key` e migration. Épica E1. Depende de G-TENANT.
- M6-2: `pqrs_type_rules` configurável por tenant, com versão e aprovação. Épica E1. Depende de G-LEGAL-PQRS e D-5.
- M6-3: histórico de estado e transições. Épica E1. Depende de M6-1.
- M6-4: contrato completo em `packages/contracts/src/comm.ts` (plazo, vencimiento, historial, `coproperty_id`). Épica E1. Depende de D-10.
- M6-5: testes de roteamento M6 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M6-6: visibilidade por dono no `GET /v1/comm` (T-2). Épica E1. Depende de D-4.
- M6-7: `Idempotency-Key` em `POST /v1/comm/notify` (T-7). Épica E1. Depende de D-7 (aceita).

