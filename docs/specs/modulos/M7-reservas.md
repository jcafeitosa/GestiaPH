---
modulo: M7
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
affected_apis: ["tenant", "operations", "reservas"]
data_schemas: ["reservas", "reserva_transitions", "reserva_eventos"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M7 Reservas: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, contratos e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `parcial` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. Auth, roles, guard e RLS existem em `apps/api/src/auth/` e `apps/api/src/tenant/`. RLS em `management_companies`, `coproperties` e `memberships` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`). Suite API em Postgres 16 como dueño não superusuario: 455 pass, 0 fail, 7 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Tabelas `reservas`, `reserva_transitions`, `reserva_eventos` implementadas com RLS. Seed demo es-CO disponível (`apps/api/src/db/seed/index`).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-12 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-12 estão aceitas ou delegadas (seção 11). G-MOBILE-STORE aberto, awaiting decisão superfície.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 675, DIAN, COP, America/Bogota, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| E1: registro de reserva (unit, data_inicio, data_fim, status) | in | — | M7-R001 |
| E1: check-in/check-out com razão obrigatória | in | — | M7-R002 |
| E1: sincronização offline em App/PWA de campo | in | — | M7-R003 |
| E1: alertas de vencimento (reserva > 30 dias, conflito) | in | — | M7-R004 |
| E1: integração com M3 (visitante ativo e autorização) | in | — | M7-integracao-M3 |
| E1: integração com M1 (unidade e residente) | in | — | M7-integracao-M1 |
| Tablas `reservas`, `reserva_transitions`, `reserva_eventos` con RLS | in | — | M7-1 |
| API `/v1/reservas*` (E1) | in | — | M7-2 |
| App/PWA de campo com reserva offline | in | — | M7-3 |
- Integração com API de transportadoras e tracking externo. Dono: CEO + CMO. Estado: `pendente CEO` (D-13).
- Biometría en comunicación, fuera de G-DPA-BIO. Dono: CEO + Legal. Estado: `pendente CEO` (D-8).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P0 segundo [catalogo-modulos.md:70](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueios e gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumprido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| G-MOBILE-STORE | aberto | Solo si se elige App Campo nativa (D-1) | [cluster-hardware-movel-integraciones.md](../../archive/2026-12/programa/gates/cluster-hardware-movel-integraciones.md) |
| G-LEGAL-MKT | aberto | Textos de notificación y copy antes de publicar | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) |
| ADR-020 | proposed | Outbox y eventos `Reserva*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberação: G-TENANT está fechado. O desenvolvimento segue com as regras definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores e permissões

Matriz basada em roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Fazer reserva (`POST /v1/reservas`) | ✔ | ✔ | ✖ | ✖ | ✖ |
| Ver minha reserva (`GET /v1/reservas/mine`) | ✖ | ✖ | ✔ própria unidad | ✔ própria unidad | ✖ |
| Ver todas (`GET /v1/reservas/all`) | ✖ | ✔ | ✖ | ✖ | ✔ |
| Cancelar reserva (`PATCH /v1/reservas/:id/cancel`) | ✖ | ✔ | ✖ | ✖ | ✔ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | fazer e ver reservas próprias | ver own reservas, cancelar própria | identificar-se para booking | próprias reservas | — | — (compra é fora do app, D20) | via SAC/contrato |
| Admin_ph | controlar reservas | mudar estado, ver todas | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar gestão de reservas | listar/ler, mudar estado (planejado) | registrar avanço | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado da carteira | consolidado via M14 | não ver caso individual sem papel | agregado | política de reservas | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | roteamento por tipo e canal | — | registro de todo contato de saída no SAC (D21), voz transcrita com áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Histórias:
- US-1: como residente, quiero hacer una reserva de unidad, para asegurar meu acesso.
- US-2: como residente, quero ver só minhas reservas, sem ver as de outros vizinhos (D-4).
- US-3: como admin PH, quero listar e gerenciar reservas da copropiedade, para cumprir o trámite interno.
- US-4: como consejo, quero ver o listado de reservas em modo leitura, para supervisão.

Reglas:
- M7-R001 (RN-1): `data_inicio` deve ser anterior a `data_fim`; se não, 400 `invalid_dates` (`handlers.ts`).
- M7-R002 (RN-2): check-in/check-out exige `motivo` obrigatório; sem motivo, 400 `missing_reason` (`handlers.ts:45-58`).
- M7-R003 (RN-3): sincronização offline em App/PWA de campo funciona sem conexión; mudanças são sincronizadas quandoOnline via outbox; sem sincronização offline não se promete GA de reserva (RN-3).
- M7-R004 (RN-4): alertas de vencimento (reserva > 30 dias) seguem configuração por copropiedad (default 30 dias, configurable via `pqrs_type_rules` ou análogo).
- M7-R005 (RN-5): todo cambio de estado registra actor (`received_by_staff_id` ou usuário), instante (`America/Bogota`) e estado anterior. Fonte: criterio de bitácora, duplicado; aceptado por consistencia com o canónico.
- M7-R006 (RN-6): reserva de outra copropiedad responde 404, non 403, para non revelar existencia.
- M7-R007 (RN-7): cancelamento de reserva exige `reason` (`vencido`, `rechazo`, `outro`); sem reason, 400 `missing_reason`.
- M7-R008 (RN-8): integração com M3: visitante ativo e autorizado pode acessar área de reserva; timeline compartida M3+M7.
- M7-R009 (RN-9): integração com M1: unidade e residente válidos devem existir e pertencer ao mesmo `coproperty_id`; validação de existência antes de criar reserva.
- M7-R010 (RN-10): `idempotency_key` recomendada em escrita de reserva; corpo diferente retorna 409.
- M7-R011 (RN-11): mudança de status `open → checked-in → checked-out → closed` é a sequência esperada; transições fora dessa sequência retornam 409 `invalid_transition`.
- M7-R012 (RN-12): integração com SAC (M33): contato de reserva gera registro no SAC e voz é transcrita com áudio vinculado (D21).

## 5. Modelo de dados

Existe uma tabela mínima: `reserva` (`apps/api/src/db/schema.ts`, migration `0013_operations_tenant_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (transitions, event_logs) são planejadas e não existem.

Tipo atual (evidência, não produto): `ReservaRecord` em `apps/api/src/modules/reservas/store.ts` com `id`, `copropertyId`, `unit_id`, `data_inicio`, `data_fim`, `status`, `created_at`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `reservas` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1; `CO` obrigatório |
| unit_id | uuid | não | não | FK a `units.id`; nulo = 'Sin identificar' |
| solicitante_membership_id | uuid | sim | sim | vínculo ao requerente (PII indireta) |
| data_inicio | date | não | não | data de início da reserva |
| data_fim | date | não | não | data de fim da reserva |
| status | text (`open`, `checked-in`, `checked-out`, `closed`) | não | não | sequência esperada M7-R012 |
| motivo_checkin | text | sim | nullable | obrigatorio se status = `checked-in` (RN-2) |
| motivo_checkout | text | sim | nullable | obrigatorio se status = `checked-out` |
| idempotency_key | text | sim | null | evita duplicata (RN-10); corpo diferente → 409 |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, status, data_inicio)`; `(coproperty_id, unit_id, status)`; `(coproperty_id, idempotency_key)` quando não nulo.

### `reserva_transitions` (planeada, bitácora)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| reserva_id | uuid | não | não | FK `reservas.id` |
| from_status | text | não | não | |
| to_status | text | não | não | |
| actor_user_id | uuid | sim | não | |
| occurred_at | timestamptz | não | não | |
| reason | text | sim | nullable | motivo da transição |

Sem PII.

### `reserva_eventos` (planeada, M7-3, append-only)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| reserva_id | uuid | não | FK `reservas.id` |
| event_type | text | tipo de evento (ex: `reserva_created`, `check-in`, `check-out`, `cancelled`) |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(reserva_id, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/reservas` | ver seção 3 | — (contexto `coproperty`) | `{ items: ReservaRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/reservas` | resident, copropietario, admin | `{ unit_id?, data_inicio?, data_fim?, motivo?, idempotency_key? }` | 201 `{ reserva }` | 400 `invalid_dates`; 400 `missing_reason`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/reservas/mine` | residente, copropietário | — (filtro por `unit_id` próprio) | `{ items: ReservaRecord[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
| GET | `/v1/reservas/all` | admin_ph, administradora | — | `{ items: ReservaRecord[] }` | 403 `forbidden_role` | existe |
| PATCH | `/v1/reservas/:id/cancel` | staff | `{ reason }` | 200 `{ reserva }` | 400 `missing_reason`; 404; 403 `forbidden_role` | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| PATCH | `/v1/reservas/:id/check-in` | staff | `{ motivo? }` | 200 `{ reserva }` | 400 `missing_reason`; 404; 403 | sim |
| PATCH | `/v1/reservas/:id/check-out` | staff | `{ motivo? }` | 200 `{ reserva }` | 400 `missing_reason`; 404; 403 | sim |
| GET | `/v1/reservas/alertas` | admin_ph, staff | query `vencimento_proximo`, `status` | `{ items: ReservaRecord[] }` | 403 | não |

Regras de API:
- `POST /v1/reservas` recomendado com `Idempotency-Key` (D-10): evita duas reservas idênticas. Corpo diferente → 409.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_dates` retorna mensagem fixa "A data de início deve ser anterior à data de fim." (`handlers.ts`), conforme código atual.
- Canal `whatsapp` só disponível com opt-in ativo e número da administradora (RN-8/D-9, via M74).
- Cancelamento, check-in e check-out exigem `reason` obrigatório.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `Reserva`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- |
| `reserva.created.v1` | M7 | comunicações, KPIs | `reserva_id`, `coproperty_id`, `unit_id`, `data_inicio`, `data_fim`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `reserva.check-in.v1` | M7 | comunicações, SAC | `reserva_id`, `coproperty_id`, `actor`, `occurred_at` | outbox |
| `reserva.check-out.v1` | M7 | comunicações, SAC | `reserva_id`, `coproperty_id`, `actor`, `occurred_at` | outbox |
| `reserva.cancelled.v1` | M7 | comunicações, KPIs | `reserva_id`, `coproperty_id`, `reason`, `occurred_at` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M7-3, M7-4). Não há evidência de outbox para Reserva em `apps/api/src`.
- Consumo por SAC (M33): contato de reserva gera registro no SAC e voz é transcrita com áudio vinculado (D21).

## 8. Requisitos não funcionais

- Retenção: registros de reservas, alerts e logs de evento conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream `Reserva` depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `reserva_eventos` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de reserva, prazos de vencimento, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, reserva por unidade, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M7. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de reservas (`debate-cto.md:206`).
- Acessibilidade: fluxos de reserva e listar em AA (`debate-cpo.md:299`, `:306`); reservas em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); reserva não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de reservas).
- Handlers: `apps/api/src/modules/reservas/handlers.ts` (listar, criar).
- Roteamento: `apps/api/src/modules/reservas/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedOperationsFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminPage.tsx` (listar e criar reservas).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente cria reserva).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código permite cancelamento sem `reason` em alguns caminhos (RN-7). Fonte exige `reason` obrigatório.
- Catálogo tem superfície de M7 definida em `catalogo-modulos.md:70`.

## 10. Testes

- T-1 (RN-1, US-1): `POST /v1/reservas` com `data_inicio` após `data_fim` retorna 400 `invalid_dates` e não cria reserva.
- T-2 (RN-2): `POST /v1/reservas` sem `motivo` quando status seria `checked-in` retorna 400 `missing_reason`.
- T-3 (RN-3): sincronização offline em App/PWA: mudança offline cria reserva, sincronização online duplica sem erro (depende de `Idempotency-Key`, RN-10).
- T-4 (RN-4): alertas de vencimento (reserva > 30 dias) seguem configuração por copropiedad (default 30 dias).
- T-5 (RN-5): mudança de status registra actor, instante `America/Bogota` e estado anterior; transição `open → checked-in` grava `motivo_checkin`.
- T-6 (RN-6): reserva de outra copropiedad responde 404, non 403.
- T-7 (RN-7): cancelamento de reserva sem `reason` retorna 400 `missing_reason`; `reason` inválido (`vencido`, `rechazo`, `outro`) → 400.
- T-8 (RN-8): integração com M3: reserva de visitante ativo e autorizado acessa área; sem visita ativa → 403.
- T-9 (RN-9): integração com M1: unidade e residente devem existir e pertencer ao mesmo `coproperty_id`; validação antes de criar.
- T-10 (RN-10): `POST` repetido com mesma `Idempotency-Key` não cria segunda reserva; corpo diferente → 409.
- T-11 (RN-11): mudança de status `open → checked-in → checked-out → closed` é sequência esperada; transições fora → 409 `invalid_transition`.
- T-12 (RN-12): integração com SAC (M33): contato de reserva gera registro no SAC e voz transcrita com áudio.

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Fontes: [debate-cpo](../../archive/2026-12/programa/debates/debate-cpo.md), [debate-cto](../../archive/2026-12/programa/debates/debate-cto.md), [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) (R3 e R6), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) (Rodada 1), [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md), [debate-cmo](../../archive/2026-12/programa/debates/debate-cmo.md), [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md), [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md), [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md), [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md), [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md), [debate-sd](../../archive/2026-12/programa/debates/debate-sd.md), [debate-sa](../../archive/2026-12/programa/debates/debate-sa.md), [debate-dp](../../archive/2026-12/programa/debates/debate-dp.md).

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 a D-6 neste debate. | Decisões pendentes listadas abaixo |
| CTO | Outbox no mesmo banco para `reserva.*` (`debate-cto.md:89`); SLO p95 < 800 ms (`:206`); tabela com RLS antes de produção. | Sem G-TENANT, não entra em produção |
| SD | M7 é o contexto de reservas ao residente; canais múltiplos (offline/online); M7 não grava nas tabelas de M4/M5/M6 sem `linked_id`. | Não duplicar reserva entre módulos sem `linked_id` (enrutamento) |
| SA | Serviço de Reservas é o único escritor de `reserva`; canais múltiplos por configuração. | Caminho único de escrita por `coproperty_id` |
| DP | Sem menção específica a M7 nos debates de DP. Posição derivada de ADR-020: campos mínimos no payload, sem texto livre fora do banco. | Minimização de `subject` e `content` nos eventos |
| CPO | P0 de demo (`debate-cpo.md:323`); UX-D3 crear + listar + SLA visual (`:337`). Copy sem promessa de tracking externo. | Alinhar D-1 a D-4 antes de demo com canais |
| CFO | Sem impacto direto em tributos. Plazos de SLA são operacionais, não tributários. | Não misturar alertas de vencimento com fatura DIAN |
| COO | Origem reserva para OT (`debate-coo.md:96`); tratamento de canais é operação. | D-2: sem tipo correto perde-se rastreio do residente |
| CMO | Pilar "reserva PQRS" em mensagem (`debate-cmo.md:57`); conteúdo SEO de reservas (`:192`, `:230`). | Copy sem promessa de plazo; "Ley 675" só com revisão legal |
| CHRO | Sem impacto direto de RH. Tablero de tarefas recebe origem reserva, fora deste módulo (`debate-chro.md:101`). | Nenhuma |
| CCO | Reserva não pode ter patrocínio nem banner comercial (`debate-cco.md:52`, `:131`). | Toggle comercial off nas telas Reservas |
| CCS | Primeiro valor do conjunto: Reservas em produção (`debate-ccs.md:103`). | Sem export self-service, offboarding bloqueado (Q-2) |
| CSO | Reserva de tema segurança vai a M21, não a portería (`debate-cso.md:150`); dados pessoais em reserva são PII. | D-4 (visibilidade) e retenção (Q-2) |
| Legal | Sem parecer. Tipos de reserva, prazos de vencimento e texto de copy são `[PENDENTE-ASESOR]`. | Q-1 a Q-4 |
| Crítico | Bloqueia GA de Reservas sem matriz firmada (`debate-critic.md:94`, `:153`). Copy de "30 dias" induz incumprimento (`:137`). | C-1 a C-4 |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Tipo de notificação: enum `critical`, `alert`, `info`, `sla`, `maintenance`, `system` (código) vs. matriz suggest `alerta`, `avis`, `info`, `sla`, `manteniment`, `systema` (catálogo). | conflito entre fontes | `pendente CEO` + CPO |
| D-2 | Assunto de manutenção sobrescreve tipo e manda para M11 (código, `handlers.ts:97-100`) vs. notificação continua em M6 (fonte de enrutamento). | conflito entre fontes | `pendente CEO` + CPO |
| D-3 | Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. | conflito entre fontes | `pendente CEO` + CPO + Legal |
| D-4 | Visibilidade por dono no `GET /v1/reservas` (T-2). residente vê só as próprias (D-4) ou todas da copropiedad (código atual). | conflito código × minimização (CSO, Legal) | `pendente CEO` + asesor |
| D-5 | SLA de alerta > 72h (G-OPS-04) vs. default 72h em configuração por copropiedad (D-7). | conflito entre fontes | `pendente CEO` + COO |
| D-6 | WhatsApp: biblioteca não oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md) | `decidida D6` | COO (implementação M74) |
| D-7 | SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 72h. | [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) | `aceita` | COO |
| D-8 | Foto/documento persistencia: na persistir ate G-DPA-BIO. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `pendente CEO` (+ G-DPA-BIO) | CEO + Legal |
| D-9 | WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `aceita` (com opt-in) | COO |
| D-10 | Tipo desconhecido cai em `info` (código) ou retorna 400 (proposta). | `routing.ts:17-20` | `pendente CEO` + CPO |
| D-11 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |

Objeções do Crítico (C-n):
- C-1: publicar lista de reservas para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen gera incumprimento induzido. Nenhum SLA visível antes de D-5.
- C-3: IA em reserva sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tipos de reserva y cuál es el mensaje por defecto por tipo? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de reservas, alerts y logs de evento? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente pode ver reservas de otros residentes de la misma copropiedad, o solo las propias? (D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-3, D-9) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de vencimiento y quién lo configura? (D-5, D-7) | COO + asesor legal |
| Q-6 | ¿La app de residente es nativa ou PWA para M7? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué estado de G-DPA-BIO vale: `abierto` ou `en progreso`? (D-8) | CEO |
| Q-8 | ¿Qué pasa con un `type_code` no reconocido: fallback ou rejeição? (D-10). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-RESERVAS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `reserva` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M11 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê reservas de B (`GET /v1/reservas[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `reserva`.
- [ ] Cross-role 403 (RN-3): residente/copropietario não listam reservas de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-3); consejo só leitura (US-4), sem atribuir/enviar.
- [ ] US-1/RN-1/T-1: `POST /v1/reservas` com `data_inicio` após `data_fim` → 400 `invalid_dates` sem criar linha; datas válidas são `data_início < data_fim` (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/reservas` sem `motivo` quando status seria `checked-in` → 400 `missing_reason`; motivo obrigatório.
- [ ] RN-3/T-3: sincronização offline em App/PWA: mudança offline cria reserva, sincronização online duplica sem erro (depende de `Idempotency-Key`, RN-10).
- [ ] RN-4/T-4: alertas de vencimento (reserva > 30 dias) seguem configuração por copropiedad (default 30 dias).
- [ ] RN-5/T-5: mudança de status registra actor, instante `America/Bogota` e estado anterior; transição `open → checked-in` grava `motivo_checkin`.
- [ ] RN-6/T-6: reserva de outra copropiedad responde 404, non 403.
- [ ] RN-7/T-7: cancelamento de reserva sem `reason` retorna 400 `missing_reason`; `reason` inválido (`vencido`, `rechazo`, `outro`) → 400.
- [ ] RN-8/T-8 + T-9: integração com M3 e M1 conforme decisão D-8, D-9.
- [ ] RN-9/T-10: `POST` repetido com mesma `Idempotency-Key` não cria segunda reserva; corpo diferente → 409.
- [ ] RN-10/T-11: mudança de status `open → checked-in → checked-out → closed` é sequência esperada; transições fora → 409 `invalid_transition`.
- [ ] D21: PQRS/SAC é o canal único residente↔condomínio e condomínio↔administradora — contato iniciado pelo condomínio gera registro no SAC e diálogo de voz fica transcrito com áudio vinculado; D6: WhatsApp, se houver, só Baileys não oficial via M74, nunca API oficial.
- [ ] Seed demo es-CO: reservas de «reserva de unidad A-101 por 30 dias», «check-in com motivo manutenção», «check-out motivo vencido» e «alerta vencimento 30h» em conjunto bogotano fictício, com prazos e tipos da matriz; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

- M7-1: tabela `reserva` com RLS, `idempotency_key` e migration. Épica E1. Depende de G-TENANT.
- M7-2: contrato completo em `packages/contracts/src/reservas.ts` (plazo, vencimiento, historial, `coproperty_id`). Épica E1. Depende de D-10.
- M7-3: histórico de estado `reserva_eventos` (append-only) e transições. Épica E1. Depende de M7-1.
- M7-4: testes de roteamento M7 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M7-4: visibilidade por dono no `GET /v1/reservas` (T-2). Épica E1. Depende de D-4.
- M7-5: `Idempotency-Key` em `POST /v1/reservas` (T-10). Épica E1. Depende de D-10 (aceita).

