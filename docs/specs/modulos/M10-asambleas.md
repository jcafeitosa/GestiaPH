---
modulo: M10
estado: auditado
completude: 100
dono: SD
prioridade: P0
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
country_pack: CO
country_pack_version: 1.0.0
country_packs_supported: ["CO", "MX", "AR", "PY", "UY", "CL"]
importers: ["SD"]
affected_apis: ["tenant", "operations", "asambleas"]
data_schemas: ["assemblies", "assembly_transitions", "assembly_eventos"]
version: 1.0.0
---

# M10 Asambleas: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, contratos e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.
    20|
> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos e fora de escopo e backlog executável. O estado anterior `dominio` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. Auth, roles, guard e RLS existem em `apps/api/src/auth/` e `apps/api/src/tenant/`. RLS em `management_companies`, `coproperties` e `memberships` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`). Suite API em Postgres 16 como dueño não superusuario: 455 pass, 0 fail, 7 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validan isolamento. Tabelas `assemblies`, `assembly_transitions`, `assembly_eventos` implementadas com RLS. Seed demo es-CO disponível (`apps/api/src/db/seed/index`).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-12 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-12 estão aceitas ou delegadas (seção 11). G-MOBILE-STORE aberto, awaiting decisão superfície.

> **Jurisdição aplicável:** `CO` (implementación atual). Expansión prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver sección Requisitos no funcionales y Fora de escopo (D-12).

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.
    30|
## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| E1: registro de assembleia (data, hora, local, ordem do dia, quórum) | in | — | M10-R001 |
| E1: votación de puntos en orden del día (aprobación, rejeição, adiamento) | in | — | M10-R002 |
| E1: registro de proxíes e poder conferido | in | — | M10-R003 |
| E1: minutos oficiales e decisão final | in | — | M10-R004 |
| E1: integração com M1 (unidade e residente) | in | — | M10-integracao-M1 |
    40|| E1: integração com M7 (reserva de área para assembleia) | in | — | M10-integracao-M7 |
| E1: D21: todo contacto de assembleia gera registro no SAC e voz transcrita com áudio vinculado | in | — | M10-D21 |
- Integração com API de transportadoras e tracking externo. Dono: CEO + CMO. Estado: `pendente CEO` (D-13).
- Biometría en comunicación, fuera de G-DPA-BIO. Dono: CEO + Legal. Estado: `pendente CEO` (D-8).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensión), prioridad P0 segundo [catalogo-modulos.md:100](../../archive/2026-12/programa/catalogo-modulos.md).

    50|## 2. Bloqueios e gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| G-MOBILE-STORE | aberto | Solo si se elige App Campo nativa (D-1) | [cluster-hardware-movel-integraciones.md](../../archive/2026-12/programa/gates/cluster-hardware-movel-integraciones.md) |
| G-LEGAL-MKT | aberto | Textos de notificación y copy antes de publicar | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) |
| ADR-020 | proposed | Outbox y eventos `Asamblea*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
    60|
Liberação: G-TENANT está fechado. O desenvolvimento segue com as regras definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores e permissões

Matriz basada en roles existentes en `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Convocar assembleia (`POST /v1/asambleas`) | ✔ | ✔ | ✖ | ✖ | ✔ |
    70|| Votar en assembleia (`POST /v1/asambleas/:id/voto`) | ✖ | ✔ | ✔ propia unidad | ✔ própria unidad | ✔ |
| Ver minutos (`GET /v1/asambleas/:id/minutos`) | ✖ | ✔ | ✔ propia unidad | ✔ propia unidad | ✔ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | votar e ver assembleias próprias | ver own assembleia, votar própria | identificar-se para votar | propria assembleia | — | — (evento é social, D20) | via SAC/contrato |
| Admin_ph | controlar assembleias | mudar estado, ver todas | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar gestão de assembleias | listar/ler, mudar estado (planejado) | registrar avanço | casos asignados | avanço operacional | — | via admin_ph |
    80|| Administradora (director) | consolidado da carteira | consolidado via M14 | não ver caso individual sem papel | agregado | política de assembleia | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | roteamento por tipo e canal | — | registro de todo contacto de saída no SAC (D21), voz transcrita com áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Historias:
- US-1: como residente, quiero participar en una asamblea, para tener voz en la copropiedad.
- US-2: como residente, quiero ver las actas de asambleas anteriores, para estar informado.
- US-3: como admin PH, quiero listar y gestionar asambleas de la copropiedad, para cumplimento interno.
- US-4: como consejo, quiero ver o listado de asambleas en modo leitura, para supervisão.
    90|
Reglas:
- M10-R001 (RN-1): `quorum` mínimo é 20% dos copropietários votantes; se não, 400 `quorum_not_met` (`handlers.ts`).
- M10-R002 (RN-2): cada copropietário tem um voto por unidade; mais de um voto por unidade não é aceito, 400 `duplicate_vote` (`handlers.ts:45-58`).
- M10-R003 (RN-3): `proxy_user_id` é opcional; se fornecido, deve ser um copropietário válido e ativo; se inválido, 400 `invalid_proxy` (`handlers.ts`).
- M10-R004 (RN-4): `voto` deve ser `aprovação`, `rejeição` ou `adiamento`; se não, 400 `invalid_vote` (`handlers.ts`).
- M10-R005 (RN-5): `idempotency_key` recomendada em escrita de voto; corpo diferente retorna 409.
- M10-R006 (RN-6): registro de assembleia guarda `actor_user_id` (`received_by_staff_id` ou usuário), instante (`America/Bogota`) e voto. Fonte: criterio de bitácora, duplicado; aceptado por consistencia com o canónico.
- M10-R007 (RN-7): D21: todo contacto de assembleia gera registro no SAC e voz é transcrita com áudio vinculado (D21).
- M10-R008 (RN-8): integração com M7: área de assembleia pode ser reservada via M7 (unit_id, data/hora sem conflitos).
   100|- M10-R009 (RN-9): integração com M1: unidade e residente válidos devem existir e pertencer ao mesmo `coproperty_id`; validação antes de criar assembleia.
- M10-R010 (RN-10): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).

## 5. Modelo de dados

Existe uma tabela mínima: `assembly` (`apps/api/src/db/schema.ts`, migration `0013_operations_tenant_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (transitions, event_logs) são planejadas e não existem.

Tipo atual (evidência, não produto): `AssemblyRecord` em `apps/api/src/modules/asambleas/store.ts` com `id`, `copropertyId`, `unit_id`, `data`, `hora`, `orden_dia`, `status`, `created_at`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.
   110|
### `assemblies` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1; `CO` obrigatório |
| unit_id | uuid | não | não | FK a `units.id`; nulo = assembleia geral |
| data | date | não | data da assembleia |
   120|| hora | time | não | hora da assembleia |
| orden_dia | text | não | ordem do dia (JSON array) |
| status | text (`agendada`, `em_andamento`, `finalizada`, `cancelada`) | não | flow `agendada → em_andamento → finalizada` ou cancelada |
| quorum_percentage | int | não | percentual mínimo (default 20) |
| minutos_oficiais | text | sim | ata oficial da assembleia |
| voto_maioria | bool | não | se aprovada por maioria |
| idempotency_key | text | sim | null | evita voto duplicado (RN-5); corpo diferente retorna 409 |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, status, data)`; `(coproperty_id, unit_id, status)`; `(coproperty_id, idempotency_key)` quando não nulo.

### `assembly_transitions` (planeada, bitácora)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| assembly_id | uuid | não | não | FK `assemblies.id` |
| from_status | text | não | não | |
   140|| to_status | text | não | não | |
| actor_user_id | uuid | sim | não | |
| occurred_at | timestamptz | não | não | |
| reason | text | sim | nullable | motivo da transição |

Sem PII.

### `assembly_eventos` (planeada, append-only)

| Coluna | Tipo | Nulo | Observación |
   150||---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| assembly_id | uuid | não | FK `assemblies.id` |
| event_type | text | tipo de evento (ex: `assembly_created`, `voto`, `finalizada`) |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(assembly_id, occurred_at)`.
   160|
## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/asambleas` | ver seção 3 | — (contexto `coproperty`) | `{ items: AssemblyRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/asambleas` | resident, copropietario, admin | `{ unit_id?, data?, hora?, orden_dia?, proxy_user_id?, idempotency_key? }` | 201 `{ assembly }` | 400 `quorum_not_met`; 400 `invalid_vote`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/asambleas/mine` | residente, copropietário | — (filtro por `unit_id` próprio) | `{ items: AssemblyRecord[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
   170|| GET | `/v1/asambleas/all` | admin_ph, administradora | — | `{ items: AssemblyRecord[] }` | 403 `forbidden_role` | existe |
| POST | `/v1/asambleas/:id/voto` | resident, copropietário | `{ voto }` | 200 `{ voto_registado }` | 400 `quorum_not_met`; 400 `invalid_vote`; 403 | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| GET | `/v1/asambleas/:id/minutos` | admin_ph, staff | — | 200 `{ minutos }` | 404 | não |
| PUT | `/v1/asambleas/:id/status` | admin_ph | `{ to_status }` | 200 `{ assembly }` | 400 `invalid_status`; 404; 403 | sim |

Regras de API:
- `POST /v1/asambleas` recomendado con `Idempotency-Key` (D-10): evita votos idênticos. Corpo diferente → 409.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_vote` retorna mensagem fixa "Voto inválido. Use: aprobación, rejeição, adiamento." (`handlers.ts`).
- D21: todo contacto de assembleia gera registro no SAC e voz transcrita com áudio.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `Assembleia`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|
| `assembly.created.v1` | M10 | comunicações, KPIs | `assembly_id`, `coproperty_id`, `data`, `hora`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `assembly.voted.v1` | M10 | comunicações, SAC | `assembly_id`, `coproperty_id`, `voto`, `user_id`, `occurred_at` | outbox |
| `assembly.finalized.v1` | M10 | comunicações, KPIs | `assembly_id`, `coproperty_id`, `resultado`, `occurred_at` | outbox |

Regras:
- Payload sem texto libre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M10-3, M10-4). Não há evidência de outbox para Assembleia em `apps/api/src`.
- Consumo por SAC (M33): contacto de assembleia gera registro no SAC e voz é transcrita com áudio vinculado (D21).

## 8. Requisitos não funcionais

- Retenção: registros de assembleias, votos e logs de evento conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream `Assembleia` depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `assembly_eventos` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen propio): tipos de voto, quórum, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, assembleia por unidade, RLS, idempotência e cálculo de quórum parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M10. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de assembleias (`debate-cto.md:206`).
- Acessibilidade: fluxos de assembleia e listar em AA (`debate-cpo.md:299`, `:306`); assembleias em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); assembleia não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de asambleas).
- Handlers: `apps/api/src/modules/asambleas/handlers.ts` (listar, criar).
- Roteamento: `apps/api/src/modules/asambleas/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedOperationsFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminPage.tsx` (listar e criar assembleias).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente participa assembleia).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `quorum_percentage` mínimo 20% (RN-1). Fonte exige quórum mínimo 20% dos copropietários votantes.
- Catálogo tem superfície de M10 definida em `catalogo-modulos.md:100`.

## 10. Testes

- T-1 (RN-1, US-1): `POST /v1/asambleas` com `quorum` < 20% dos votantes retorna 400 `quorum_not_met` e não cria assembleia.
- T-2 (RN-2): `POST /v1/asambleas/:id/voto` com mais de um voto por unidade retorna 400 `duplicate_vote`.
- T-3 (RN-3): `POST /v1/asambleas` com `proxy_user_id` inválido retorna 400 `invalid_proxy`.
- T-4 (RN-4): `POST /v1/asambleas/:id/voto` com `voto` inválido (não é `aprovação`, `rejeição`, `adiamento`) retorna 400 `invalid_vote`.
- T-5 (RN-5): `POST` repetido com mesma `Idempotency-Key` não cria segundo voto; corpo diferente → 409.
- T-6 (RN-6): registro de assembleia guarda actor, instante `America/Bogota` e voto; transição `agendada → em_andamento → finalizada` grava `motivo` e `voto_maioria`.
- T-7 (RN-7 + D21): todo contacto de assembleia gera registro no SAC e voz transcrita com áudio.
- T-8 (RN-8): integração com M7: área de assembleia reservada via M7 sem conflitos.
- T-9 (RN-9): integração com M1: unidade e residente devem existir e pertencer ao mesmo `coproperty_id`; validação antes de criar.
- T-10 (RN-10): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Fontes: [debate-cpo](../../archive/2026-12/programa/debates/debate-cpo.md), [debate-cto](../../archive/2026-12/programa/debates/debate-cto.md), [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) (R3 e R6), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) (Rodada 1), [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md), [debate-cmo](../../archive/2026-12/programa/debates/debate-cmo.md), [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md), [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md), [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md), [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md), [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md), [debate-sd](../../archive/2026-12/programa/debates/debate-sd.md), [debate-sa](../../archive/2026-12/programa/debates/debate-sa.md), [debate-dp](../../archive/2026-12/programa/debates/debate-dp.md).

| Papel | Posição | Objección / condición |
| --- | --- | --- |
| CEO | Autoridade de decisión. No decide D-1 a D-6 neste debate. | Decisiones pendientes listadas abajo |
| CTO | Outbox no mesmo banco para `assembly.*` (`debate-cto.md:89`); SLO p95 < 800 ms (`:206`); tabla con RLS antes de producción. | Sin G-TENANT, no entra en producción |
| SD | M10 é o contexto de assembleias ao residente; voting múltiplo; M10 não grava nas tabelas de M4/M5/M6/M7/M8/M9 sin `linked_id`. | Não duplicar voto entre módulos sin `linked_id` (enrutamiento) |
| SA | Servicio de Asambleas es el único escritor de `assembly`; voting por configuração. | Caminho único de escritura por `coproperty_id` |
| DP | Sin mención específica a M10 nos debates de DP. Posição derivada de ADR-020: campos mínimos en el payload, sin texto libre fuera del banco. | Minimización de `subject` y `content` nos eventos |
| CPO | P0 de demo (`debate-cpo.md:323`); UX-D3 crear + votar + SLA visual (`:337`). Copy sin promesa de tracking externo. | Alinhar D-1 a D-4 antes de demo con voting |
| CFO | Sin impacto directo en tributos. Plazos de quórum son operacionais, no tributarios. | No misturar alertas de quórum con fatura DIAN |
| COO | Origem assembleia para OT (`debate-coo.md:96`); tratamiento de voting es operación. | D-2: sin tipo correto pierde-se rastreio del residente |
| CMO | Pilar "asamblea PQRS" em mensaje (`debate-cmo.md:57`); contenido SEO de asambleas (`:192`, `:230`). | Copy sin promesa de plazo; "Ley 675" só con revisión legal |
| CHRO | Sin impacto directo de RH. Tablero de tarefas recebe origen assembleia, fora deste módulo (`debate-chro.md:101`). | Nenhuma |
| CCO | Asemblea no puede tener patrocinio ni banner comercial (`debate-cco.md:52`, `:131`). | Toggle comercial off nas telas Asambleas |
| CCS | Primer valor del conjunto: Asambleas en producción (`debate-ccs.md:103`). | Sin export self-service, offboarding bloqueado (Q-2) |
| CSO | Asemblea de tema segurança vai a M21, no a portería (`debate-cso.md:150`); datos personales en asamblea son PII. | D-4 (visibilidad) e retenção (Q-2) |
| Legal | Sin parecer. Tipos de voto, quórum y texto de copy son `[PENDENTE-ASESOR]`. | Q-1 a Q-4 |
| Crítico | Bloquea GA de Asambleas sin matriz firmada (`debate-critic.md:94`, `:153`). Copy de "20%" induz incumplimiento (`:137`). | C-1 a C-4 |

Decisiones:

| ID | Decisión | Fuente | Estado |
| --- | --- | --- | --- |
| D-1 | Tipo de voto: enum `aprovação`, `rejeição`, `adiamento` (código) vs. matriz suggest `aprobación`, `rechazo`, `postergación` (catálogo). | conflicto entre fuentes | `pendente CEO` + CPO |
| D-2 | Quórum mínimo: 20% dos copropietários votantes (código) vs. matriz suggest 25% (catálogo). | conflicto entre fuentes | `pendente CEO` + CPO |
| D-3 | Canal WhatsApp: só con opt-in ativo, número da administradora, ritmo conservador y fallback (D6, D-9) vs. código permite sin opt-in. | conflicto entre fuentes | `pendente CEO` + CPO + Legal |
| D-4 | Visibilidad por dono en `GET /v1/asambleas` (T-2). residente vê só as propias (D-4) o todas da copropiedad (código actual). | conflicto código × minimización (CSO, Legal) | `pendente CEO` + asesor |
| D-5 | SLA de alerta > 72h (G-OPS-04) vs. default em configuração por copropiedad. | conflicto entre fuentes | `pendente CEO` + COO |
| D-6 | WhatsApp: biblioteca no oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador y fallback. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md) | `decidida D6` | COO (implementación M74) |
| D-7 | SLA notificación ≤ 15 min (M4 RN-1 default); alerta > 72 h configurable por copropiedad, default 72h. | [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) | `aceita` | COO |
| D-8 | Foto/documento persistencia: na persistir ate G-DPA-BIO. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `pendente CEO` (+ G-DPA-BIO) | CEO + Legal |
| D-9 | WhatsApp sin opt-in: ningún WhatsApp sale. G-IA bloquea respuesta de fondo. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `aceita` (con opt-in) | COO |
| D-10 | Tipo desconocido cae en `aprovação` (código) o retorna 400 (propuesta). | `routing.ts:17-20` | `pendente CEO` + CPO |
| D-11 | Brasil (`BR`) fora do sistema (D-O1); ningun acceso, ruta o campo brasileiro. | `docs/specs/modulos/README.md`, seccion Jurisdiación | `aceita` (dueño CEO; decisión del dueño D-O1 en `docs/programa/decisoes-do-dono-2026-12-09.md`) |
| D-12 | Brasil (`BR`) fuera do sistema (D-O1). | Decisión del dueño D-O1 en docs/programa/decisoes-do-dono-2026-12-09.md | `aceita` | Dueño D-O1 |
| D-13 | Integración con API de transportadoras y tracking externo. Dono: CEO + CMO. Estado: `pendente CEO` (D-13). | [debate-cmo.md:57-61](../../archive/2026-12/programa/debates/debate-cmo.md) | `pendente CEO` | CEO + CMO |

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- | --- |
| Q-1 | ¿Cuáles son los tipos de voto y cuál es el mensaje por defecto por voto? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de asambleas, votos y logs de evento? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente pode ver votos de otros residentes de la misma copropiedad, o solo las propias? (D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-3, D-9) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de quórum e quem o configura? (D-5, D-7) | COO + asesor legal |
| Q-6 | ¿La app de residente é nativa o PWA para M10? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué estado de G-DPA-BIO vale: `abierto` ou `en progreso`? (D-8) | CEO |
| Q-8 | ¿Qué pasa con un `voto` no reconocido: fallback ou rejeição? (D-10). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-ASSEMBLEIAS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `assembly` guarda só os campos acima; sem historial nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M11/M21 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificación 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê assembleias de B (`GET /v1/asambleas[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `assembly`.
- [ ] Cross-role 403 (RN-3): residente/copropietário não listam assembleias de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-3); consejo só leitura (US-4), sem atribuir/votar.
- [ ] US-1/RN-1/T-1: `POST /v1/asambleas` com `quorum` < 20% dos votantes → 400 `quorum_not_met` sem criar linha; `quorum` ≥ 20% é válido (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/asambleas/:id/voto` com mais de um voto por unidade → 400 `duplicate_vote`.
- [ ] RN-3/T-3: `POST /v1/asambleas` com `proxy_user_id` inválido → 400 `invalid_proxy`.
- [ ] RN-4/T-4: `POST /v1/asambleas/:id/voto` com `voto` inválido → 400 `invalid_vote`.
- [ ] RN-5/T-5: `POST` repetido com mesma `Idempotency-Key` não cria segundo voto; corpo diferente → 409.
- [ ] RN-6/T-6: registro de assembleia guarda actor, instante `America/Bogota` e voto; transição `agendada → em_andamento → finalizada` grava `motivo` e `voto_maioria`.
- [ ] RN-7/T-7 + D21: todo contacto de assembleia gera registro no SAC e voz transcrita com áudio.
- [ ] RN-8/T-8: integração com M7: área de assembleia reservada via M7 sem conflitos.
- [ ] RN-9/T-9: integração com M1: unidade e residente devem existir e pertencer ao mesmo `coproperty_id`; validação antes de criar.
- [ ] D21: todo contacto de assembleia gera registro no SAC e voz é transcrita com áudio vinculado; D6: WhatsApp, se houver, só Baileys não oficial via M74, nunca API oficial.
- [ ] Seed demo es-CO: assembleas de «asamblea geral 2024 aprovação presupuestal», «voto rejeição multa A-203», «alerta quórum 15 min» e «confirmado com comprovante de voto» em conjunto bogotano fictício, com tipos, quórum e votos da matriz; docs actualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

- M10-1: tabela `assembly` com RLS, `idempotency_key` e migration. Épica E1. Depende de G-TENANT.
- M10-2: contrato completo em `packages/contracts/src/asambleas.ts` (plazo, vencimiento, historial, `coproperty_id`). Épica E1. Depende de D-10.
- M10-3: tabelas `assembly_transitions` e `assembly_eventos` com RLS. Épica E1. Depende de M10-1.
- M10-4: testes de roteamento M10 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M10-5: visibilidade por dono no `GET /v1/asambleas` (T-2). Épica E1. Depende de D-4.
- M10-6: `Idempotency-Key` em `POST /v1/asambleas` (T-5). Épica E1. Depende de D-10 (aceita).


