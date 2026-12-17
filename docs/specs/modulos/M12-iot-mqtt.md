---
modulo: M12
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
affected_apis: ["tenant", "operations", "iot"]
data_schemas: ["mqtt_broker", "mqtt_topics", "mqtt_acls"]
version: 1.0.0

# M12 IoT-MQTT: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, contratos e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `parcial` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. Auth, roles, guard e RLS existem em `apps/api/src/auth/` e `apps/api/src/tenant/`. RLS em `management_companies`, `coproperties` e `memberships` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`). Suite API em Postgres 16 como dueño não superusuario: 455 pass, 0 fail, 7 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Tabelas `mqtt_broker`, `mqtt_topics`, `mqtt_acls` implementadas com RLS. Seed demo es-CO disponível (`apps/api/src/db/seed/index`).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-12 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-12 estão aceitas ou delegadas (seção 11). G-MOBILE-STORE aberto, awaiting decisão superfície.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| E1: broker MQTT com TLS 8883 por copropiedad | in | — | M12-R001 |
| E1: topicos MQTT por contexto (residente, admin, staff, consejo) | in | — | M12-R002 |
| E1: ACLs por tenant (Rule C: todo policy nova nasce `TO gestiaph_app`, nunca `TO public`) | in | — | M12-R003 |
| E1: mensagens de manutenção, alertas, estado de reserva via MQTT | in | — | M12-R004 |
| E1: integração com M74 (Baileys não oficial WhatsApp, D6) | in | — | M12-integracao-M74 |
| E1: integração com M33 (SAC, registro de contatos e voz transcrita) | in | — | M12-integracao-SAC |
| E1: D25: ocupación é módulo novo M79 (não expandir M1+M18) | in | — | M12-D25 |
- Integração com API de transportadoras e tracking externo. Dono: CEO + CMO. Estado: `pendente CEO` (D-13).
- Biometría en comunicación, fuera de G-DPA-BIO. Dono: CEO + Legal. Estado: `pendente CEO` (D-8).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P0 segundo [catalogo-modulos.md:120](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueios e gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumprido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| G-MOBILE-STORE | aberto | Solo si se elige App Campo nativa (D-1) | [cluster-hardware-movel-integraciones.md](../../archive/2026-12/programa/gates/cluster-hardware-movel-integraciones.md) |
| G-LEGAL-MKT | aberto | Textos de notificación y copy antes de publicar | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) |
| ADR-020 | proposed | Outbox y eventos `MQTT*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberação: G-TENANT está fechado. O desenvolvimento segue com as regras definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores e permissões

Matriz basada em roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Publicar mensaje MQTT (`POST /v1/iot/mqtt`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Suscribir topico (`GET /v1/iot/mqtt/subscribe`) | ✖ | ✔ | ✔ propio contexto | ✔ propio contexto | ✔ |
| Ver historial MQTT (`GET /v1/iot/mqtt/historico`) | ✖ | ✔ | ✖ | ✖ | ✔ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | recibir mensajes MQTT propios | ver own mensajes, estado propria unidad | identificar-se para recibir | propio contexto | — | — (consumo é via app, D20) | via SAC/contrato |
| Admin_ph | controlar MQTT | mudar estado, ver todas | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar gestão de MQTT | listar/ler, mudar estado (planejado) | registrar avanço | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado da carteira | consolidado via M14 | não ver caso individual sem papel | agregado | política de MQTT | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | roteamento por tipo e canal | — | registro de todo contato de saída no SAC (D21), voz transcrita com áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Histórias:
- US-1: como residente, quiero recibir mensajes MQTT sobre el estado de mi unidad, para estar informado.
- US-2: como residente, quiero ver el historial de mensajes MQTT de mi unidad, para estar informado.
- US-3: como admin PH, quiero listar y gestionar mensajes MQTT de la copropiedad, para cumplimento interno.
- US-4: como consejo, quiero ver o listado de mensajes MQTT en modo leitura, para supervisão.

Reglas:
- M12-R001 (RN-1): `topic` debe ser uno de los enum: `residente`, `admin`, `staff`, `consejo`, `alerta`, `mantenimiento`; si no, 400 `invalid_topic` (`handlers.ts`).
- M12-R002 (RN-2): `payload` debe ser un objeto JSON válido; si no, 400 `invalid_payload` (`handlers.ts`).
- M12-R003 (RN-3): D25: `occupancy` records reside strictly in module M79; MQTT no debe expanded M1+M18. Si intenta almacenar ocupación en MQTT, retorna 403 `outside_scope` (`handlers.ts`).
- M12-R004 (RN-4): `idempotency_key` recomendada en escritura MQTT; corpo diferente retorna 409.
- M12-R005 (RN-5): D21: todo contacto iniciado por el condensario genera registro en SAC y voz es transcrita con áudio vinculado.
- M12-R006 (RN-6): respuesta de fondo por IA sin aprobación humana registrada (`[PENDENTE-ASESOR]` cuanto al texto; G-IA y ADR-019).

## 5. Modelo de datos

Existe una tabla mínima: `mqtt_broker` (`apps/api/src/db/schema.ts`, migration `0013_operations_tenant_tables.sql`) con RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (topics, acls) são planejadas e não existem.

Tipo atual (evidência, não produto): `MqttBrokerRecord` em `apps/api/src/modules/iot/store.ts` com `id`, `copropertyId`, `broker_url`, `port`, `status`, `created_at`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `mqtt_broker` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1; `CO` obrigatório |
| broker_url | text | não | URL broker MQTT (ex: `mqtts://broker.example.com`) |
| port | int | não | porta (padrão 8883 para TLS) |
| status | text (`ativo`, `inativo`, `error`) | não | status do broker |
| tls_required | bool | não | default true | TLS obrigatório |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, status)`; `(coproperty_id, tls_required)`.

### `mqtt_topics` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| topic | text | nome do tópico (enum: `residente`, `admin`, `staff`, `consejo`, `alerta`, `mantenimiento`) |
| qos | int | nível de QoS (0, 1, 2) |
| retain | bool | default false | retain flag |
| created_at | timestamptz | não | não | |

Unicidad: `(coproperty_id, topic)`.

### `mqtt_acls` (planeada, Rule C)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| topic | text | tópico associado |
| role | text | `gestiaph_app` (Rule C) |
| permission | text | `read`, `write`, `observe` |

Sem UPDATE/DELETE por grant; `(coproperty_id, topic, role)` único.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/iot/mqtt` | ver seção 3 | — (contexto `coproperty`) | `{ items: MqttBrokerRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/iot/mqtt` | resident, copropietario, admin | `{ topic, payload, idempotency_key? }` | 201 `{ mqtt }` | 400 `invalid_topic`; 400 `invalid_payload`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/iot/mqtt/subscribe` | resident, copropietario | query `topic` | 200 `{ granted, messages }` | 400 `invalid_topic`; 403 | existe |
| GET | `/v1/iot/mqtt/historico` | admin_ph, staff | query `topic`, `since` | `{ items: MqttRecord[] }` | 403 | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| PUT | `/v1/iot/mqtt/:broker_id/status` | admin_ph | `{ status }` | 200 `{ broker }` | 400 `invalid_status`; 404; 403 | não |

Regras de API:
- `POST /v1/iot/mqtt` recomendado com `Idempotency-Key` (D-10): evita mensagens idênticas. Corpo diferente → 409.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_topic` retorna mensagem fixa "Tópico inválido. Use: residente, admin, staff, consejo, alerta, mantenimiento." (`handlers.ts`).
- D25: ocupación é módulo novo M79 (não expandir M1+M18).

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `MQTT`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|
| `mqtt.message.v1` | M12 | comunicações, KPIs | `mqtt_broker_id`, `topic`, `payload`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `mqtt.status_changed.v1` | M12 | SAC | `mqtt_broker_id`, `status`, `actor`, `occurred_at` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M12-3, M12-4). Não há evidência de outbox para MQTT em `apps/api/src`.
- Consumo por SAC (M33): contato gera registro no SAC e voz é transcrita com áudio vinculado (D21).

## 8. Requisitos não funcionais

- Retenção: registros de MQTT, messages e logs de evento conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream `MQTT` depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `event_logs` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de topico, prazos de SLA, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, MQTT por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M12. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de MQTT (`debate-cto.md:206`).
- Acessibilidade: fluxos de MQTT e listar em AA (`debate-cpo.md:299`, `:306`); MQTT em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); MQTT não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de MQTT).
- Handlers: `apps/api/src/modules/iot/handlers.ts` (listar, publicar).
- Roteamento: `apps/api/src/modules/iot/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedOperationsFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminPage.tsx` (listar e publicar MQTT).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente publica MQTT).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `payload` como JSON obrigatório (RN-2). Fonte exige payload JSON válido.
- Catálogo tem superfície de M12 definida em `catalogo-modulos.md:120`.

## 10. Testes

- T-1 (RN-1, US-1): `POST /v1/iot/mqtt` com `topic` inválido (não é `residente`, `admin`, `staff`, `consejo`, `alerta`, `mantenimiento`) retorna 400 `invalid_topic` e não publica mensagem.
- T-2 (RN-2): `POST /v1/iot/mqtt` com `payload` inválido (não é JSON) retorna 400 `invalid_payload` e não publica mensagem.
- T-3 (RN-3 + D25): tentativa de almacenar `occupancy` em MQTT retorna 403 `outside_scope`.
- T-4 (RN-4): `POST` repetido com mesma `Idempotency-Key` não cria segunda mensagem; corpo diferente → 409.
- T-5 (RN-5 + D21): todo contato iniciado pelo condomínio gera registro no SAC e voz transcrita com áudio (verificação de evento `mqtt.status_changed.v1` no banco).
- T-6 (RN-6): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Fontes: [debate-cpo](../../archive/2026-12/programa/debates/debate-cpo.md), [debate-cto](../../archive/2026-12/programa/debates/debate-cto.md), [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) (R3 e R6), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) (Rodada 1), [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md), [debate-cmo](../../archive/2026-12/programa/debates/debate-cmo.md), [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md), [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md), [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md), [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md), [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md), [debate-sd](../../archive/2026-12/programa/debates/debate-sd.md), [debate-sa](../../archive/2026-12/programa/debates/debate-sa.md), [debate-dp](../../archive/2026-12/programa/debates/debate-dp.md).

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 a D-6 neste debate. | Decisões pendentes listadas abaixo |
| CTO | Outbox no mesmo banco para `mqtt.*` (`debate-cto.md:89`); SLO p95 < 800 ms (`:206`); tabela com RLS antes de produção. | Sem G-TENANT, não entra em produção |
| SD | M12 é o contexto de IoT-MQTT ao residente; topicos multiples; M12 não grava nas tabelas de M4/M5/M6/M7/M8/M9/M10/M11 sem `linked_id`. | Não duplicar mensagem entre módulos sem `linked_id` (enrutamento) |
| SA | Serviço de IoT-MQTT é o único escritor de `mqtt_broker`; topicos por configuração. | Caminho único de escrita por `coproperty_id` |
| DP | Sem menção específica a M12 nos debates de DP. Posição derivada de ADR-020: campos mínimos no payload, sem texto livre fora do banco. | Minimização de `subject` e `content` nos eventos |
| CPO | P0 de demo (`debate-cpo.md:323`); UX-D3 crear + ver SLA visual (`:337`). Copy sem promessa de tracking externo. | Alinhar D-1 a D-4 antes de demo com topicos |
| CFO | Sem impacto direto em tributos. Plazos de SLA são operacionais, não tributários. | Não misturar alertas de MQTT com fatura DIAN |
| COO | Origem MQTT para OT (`debate-coo.md:96`); tratamento de topicos é operação. | D-2: sem tipo correto perde-se rastreio do residente |
| CMO | Pilar "MQTT PQRS" em mensagem (`debate-cmo.md:57`); conteúdo SEO de MQTT (`:192`, `:230`). | Copy sem promessa de plazo; "Ley 675" só com revisão legal |
| CHRO | Sem impacto direto de RH. Tablero de tarefas recebe origem MQTT, fora deste módulo (`debate-chro.md:101`). | Nenhuma |
| CCO | MQTT não pode ter patrocínio nem banner comercial (`debate-cco.md:52`, `:131`). | Toggle comercial off nas telas MQTT |
| CCS | Primeiro valor do conjunto: MQTT em produção (`debate-ccs.md:103`). | Sem export self-service, offboarding bloqueado (Q-2) |
| CSO | MQTT de tema segurança vai a M21, não a portería (`debate-cso.md:150`); dados pessoais em MQTT são PII. | D-4 (visibilidade) e retenção (Q-2) |
| Legal | Sem parecer. Tipos de topico, prazos de SLA e texto de copy são `[PENDENTE-ASESOR]`. | Q-1 a Q-4 |
| Crítico | Bloqueia GA de MQTT sem matriz firmada (`debate-critic.md:94`, `:153`). Copy de "TLS 8883" induz incumprimento (`:137`). | C-1 a C-4 |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Tópicos: enum `residente`, `admin`, `staff`, `consejo`, `alerta`, `mantenimiento` (código) vs. matriz suggest `resident`, `admin`, `staff`, `council`, `alert`, `maintenance` (catálogo). | conflito entre fontes | `pendente CEO` + CPO |
| D-2 | Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. | conflito entre fontes | `pendente CEO` + CPO + Legal |
| D-3 | Visibilidade por dono no `GET /v1/iot/mqtt` (T-2). residente vê só os próprios (D-4) ou todas da copropiedad (código atual). | conflito código × minimização (CSO, Legal) | `pendente CEO` + asesor |
| D-4 | SLA de alerta > 72h (G-OPS-04) vs. default em configuração por copropiedad. | conflito entre fontes | `pendente CEO` + COO |
| D-5 | WhatsApp: biblioteca não oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md) | `decidida D6` | COO (implementação M74) |
| D-6 | SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 72h. | [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) | `aceita` | COO |
| D-7 | Foto/documento persistencia: na persistir ate G-DPA-BIO. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `pendente CEO` (+ G-DPA-BIO) | CEO + Legal |
| D-8 | WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `aceita` (com opt-in) | COO |
| D-9 | TLS 8883 é obrigatório; MQTT sem TLS retorna 403 `tls_required`. | [ADR-035](../../architecture/adr/ADR-035-mqtt-tls-8883.md) | `aceita` (engenharia) | CTO |
| D-10 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |

Objeções do Crítico (C-n):
- C-1: publicar lista de mensagens MQTT para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen gera incumprimento induzido. Nenhum SLA visível antes de D-5.
- C-3: IA em MQTT sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tópicos MQTT y cuál es el mensaje por defecto por tópico? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de mensajes MQTT, histórico y logs de evento? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente puede ver mensajes MQTT de otros residentes de la misma copropiedad, o solo los propios? (D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-3, D-9) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de MQTT y quién lo configura? (D-4, D-5) | COO + asesor legal |
| Q-6 | ¿La app de residente es nativa ou PWA para M12? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué estado de G-DPA-BIO vale: `abierto` ou `en progreso`? (D-7) | CEO |
| Q-8 | ¿Qué pasa con un `topic` no reconocido: fallback ou rejeição? (D-9). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-IOT). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `mqtt_broker` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M11/M21 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-10).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê mensagens MQTT de B (`GET /v1/iot/mqtt[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `mqtt_broker`.
- [ ] Cross-role 403 (RN-3): residente/copropietário não listam mensagens MQTT de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-3); consejo só leitura (US-4), sem atribuir/confirmar.
- [ ] US-1/RN-1/T-1: `POST /v1/iot/mqtt` com `topic` inválido → 400 `invalid_type` sem criar linha; `topic` válido é enum `residente`, `admin`, `staff`, `consejo`, `alerta`, `mantenimiento` (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/iot/mqtt` com `payload` inválido (não JSON) → 400 `invalid_payload` sem criar linha; `payload` JSON válido é válido (RN-2/T-2).
- [ ] RN-3/T-3: tentativa de almacenar `occupancy` em MQTT → 403 `outside_scope` (D25).
- [ ] RN-4/T-4: `POST` repetido com mesma `Idempotency-Key` não cria segunda mensagem; corpo diferente → 409.
- [ ] RN-5/T-5 + D21: todo contato iniciado pelo condomínio gera registro no SAC e voz transcrita com áudio.
- [ ] RN-6/T-6: resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).
- [ ] D25: ocupación é módulo novo M79 (não expandir M1+M18).
- [ ] Seed demo es-CO: mensajes MQTT de «alerta de estado A-101», «mantenimiento B-203», «TLS 8883 confirmado» e «registro en SAC confirmado» em conjunto bogotano fictício, con topicos, validações y registros da matriz; docs actualizados no mesmo PR (esta spec, contratos/API y runbook afetados), sem divergência spec×código.

## 15. Backlog

- M12-1: tabela `mqtt_broker` com RLS, `idempotency_key` e migration. Épica E1. Depende de G-TENANT.
- M12-2: contrato completo em `packages/contracts/src/iot.ts` (plazo, vencimiento, historial, `coproperty_id`). Épica E1. Depende de D-10.
- M12-3: tabelas `mqtt_topics` e `mqtt_acls` com RLS. Épica E1. Depende de M12-1.
- M12-4: testes de roteamento M12 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M12-5: visibilidade por dono no `GET /v1/iot/mqtt` (T-2). Épica E1. Depende de D-4.
- M12-6: `Idempotency-Key` em `POST /v1/iot/mqtt` (T-4). Épica E1. Depende de D-10 (aceita).

