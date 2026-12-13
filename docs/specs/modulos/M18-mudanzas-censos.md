---
modulo: M18
estado: planejado
completude: 0
dono: INT
prioridade: P2
---

# M18 — Mudanzas y censos

> **Estado auditado (2026-12-12):** `planejado` · 0% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Zero código na main; núcleo no draft #243. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

- Módulo: M18 · Catálogo: "Mudanzas y censos", prioridade P2 (fonte; não limite), épica E1 ext., superfícies Web + Residente + Campo · Gate: G-LEGAL-OPS.
- Mercado: Colombia (`country_code` = `CO`). Plataforma para qualquer país de LATAM; Brasil fora do sistema (D-O1).
- Status de evidência: `parcial` (PR 1 de mudanza implementado: tabelas, regras, rotas de solicitud, aprobación, rechazo, cancelación y política; sin censo, sin QR, sin check-in/out, sin contratos ni pantallas; ver sección 9).
- Status de preparação: `bloqueado` (D-1 a D-6 pendentes; G-LEGAL-OPS abierto; G-TENANT sem fechamento). Dono: CEO (D-1, D-2, D-3, D-4, D-6); asesor (D-4, D-5).
- Fonte de produto: [modulo-mudanzas-censos.md](../../product/modulo-mudanzas-censos.md) (`status: draft`).

## 1. Escopo

Escopo completo (planejado):
- Solicitud de mudanza de entrada y de salida, com fecha e ventana horária.
- Aprobação ou rechazo pela administración, com comentário, respeitando cupo diario e blackout da copropiedad.
- QR de ingreso para camión, validado em portería via [M3](M3-porteria.md) (M3-2 e M3-7).
- Checklist de salida com paz y salvo de [M8](M8-cartera.md), somente se a política exigir.
- Censo de mascotas, vehículos e ocupación (propietario ou arrendatario), vinculado a unidad de [M1](M1-directorio.md).
- Vínculo com parqueadero para vehículos (ID do módulo pendente: ver D-2).

Fora do sistema: ver seção 14 (cada item com D-n).

## 2. Bloqueios

| Gate | Estado (fonte) | Efeito em M18 | Dono |
|---|---|---|---|
| G-LEGAL-OPS | `abierto` ([critico-consolidado.md:43](../../archive/2026-12/programa/critico-consolidado.md)) | Plantillas de aviso, reglas de multa e cualquier cobrança ligada a mudanza ou mascota só com acta; bloqueia GA de M22 e M25. | Legal + CPO |
| G-TENANT | `abierto` (D-O3 §3; `en progreso` em [critico-consolidado.md:21](../../archive/2026-12/programa/critico-consolidado.md) vs `abierto` em `:327`; D-3) | Tabelas com dado de censo só com RLS por `coproperty_id` e teste de fuga cross-tenant em CI (T-6). | CTO |
| G-DPA-BIO | `abierto` (D-O3 §3; `abierto` em [critico-consolidado.md:71,92,123](../../archive/2026-12/programa/critico-consolidado.md) vs `en progreso` em `:133`; D-4) | Placas, vacunas, fotos de mascota e ocupación são dado pessoal; retenção e base legal pendentes. | Legal + CPO |
| G-HW-OEM | `abierto` (D-O3 §3; `en progreso` em [M3-porteria.md:16](M3-porteria.md); gate sem dossiê datado) | QR de camión (M18-2) não sai de lab sem hardware validado. | CTO |
| G-LEGAL-COBRANZA | `en progreso` (gates) | Checklist de morosidad em salida (M18-3) depende do fluxo de cobrança. | Legal |

G-PAY não bloqueia o escopo: depósito é registro manual (D-6; seção 14).

## 3. Atores, permissões e matriz de partes

Os papéis existem em `apps/api/src/auth/roles.ts` (`:9,11-13,16,18-19`). As permissões de M18 são planejadas.

| Papel (código) | Ação em M18 | Limite |
|---|---|---|
| Residente / copropietario (`residente`, `copropietario`) | Cria solicitud de mudanza; registra censo da própria unidad. | Somente unidad vinculada. |
| Administración (`admin_ph`) | Aprova/rejeita; configura `move_policy`; lê censo. | Dentro da copropiedad (RLS). |
| Consejo (`presidente_consejo`, `consejero`, `tesorero_consejo`) | Lê política de cupos. | Sem dado pessoal de censo (T-5). |
| Portería (`porteria`) | Check-in e check-out por QR. | Não altera solicitud; só registra ingreso e salida. |
| Plataforma (`platform_operator`) | Sem acesso a dado de censo. | Fora de escopo de tenant. |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario (entra/sai) | mudar sem bloqueio arbitrário | solicitar com janela, censo da própria unidad | cupo/blackout da copropiedad, paz y salvo se política exige | própria solicitud | solicitar | depósito/taxa de mudanza só se é cargo do condomínio aprovado (D20) | PQRS/SAC por rechazo |
| Admin_ph | mudanza ordenada | aprovar/rejeitar com comentário, `move_policy`, ler censo | motivo no rechazo, RLS do conjunto | solicitudes e censo | aprovação e política | — | — |
| Consejo | cupo justo | ler política de cupos | sem dado pessoal de censo (T-5) | política agregada | política com admin_ph | — | apontar favoritismo |
| Portería | validar caminhão | check-in/out por QR (M3) | não alterar solicitud | QR e janela | admitir conforme aprovação | — | via admin_ph |
| Empresa de mudanza/transportador | entrar no horário | QR de ingreso vinculado | cumprir janela e cuidado de zonas comuns | confirmação | — | recebe do residente fora do app (D20) | via residente |
| Arrendador/arrendatário | vínculo correto na entrada/saída | censo atualizado | contrato verdadeiro | própria unidad | — | arriendo fora do app (D20) | via SAC |
| Platform_operator | — | sem acesso a censo | break-glass leitura não alcança censo (D16) | nada de tenant | — | — | — |
| Plataforma (GestiaPH) | QR validado só pelo app (D19) | — | censo com minimização de dados | métricas de mudanza | — | custo da operação | — |

## 4. Histórias y reglas

Histórias:
- US-1: Como residente, solicito mudanza de entrada ou salida com fecha e ventana.
- US-2: Como administración, apruebo o rechazo com motivo, dentro da política.
- US-3: Como portería, valido o QR apenas na ventana e uma única vez.
- US-4: Como residente, registro mascotas, vehículos e ocupación da minha unidad.
- US-5: Como consejo, consulto a política de cupos sem dado pessoal.

Regras:
- RN-1 (cupo): solicitud acima de `max_moves_per_day` da copropiedad responde 409 e não cria registro. Valor: `[PENDENTE-ASESOR]` (Q-1).
- RN-2 (blackout): datas em `blackout_dates` não aceitam solicitud. Valor por copropiedad.
- RN-3 (antelación): solicitud com menos dias que `move.lead_time.min_days` responde 422. Valor: `[PENDENTE-ASESOR]` (Q-2).
- RN-4 (QR): QR só é válido dentro da ventana aprovada e fica invalidado no primeiro uso (dois usos = 410).
- RN-5 (paz y salvo na salida): checklist M8 só bloqueia se `require_paz_y_salvo_move_out` = verdadeiro. Default e base legal: `[PENDENTE-ASESOR]` (Q-3).
- RN-6 (placa): placa ativa duplicada na mesma unidad responde 409; a mesma placa em outra unidad é permitida.
- RN-7 (mascota): `pet_max_per_unit` é política por copropiedad. Raça é opcional e não serve para restrição (product: sem exigir raça discriminante).
- RN-8 (isolamento): nenhum registro de mudança ou censo é visível fora da `coproperty_id` (T-6; C-1).
- RN-9 (jurisdição): cupo, antelación, paz y salvo e retenção são lidos de `jurisdiction_rule`/`move_policy` com `source_ref` e `legal_status`; nenhuma constante de país no código.

## 5. Modelo de datos (planejado)

Todas as tabelas têm `coproperty_id` (RLS, ADR-001), `country_code char(2)` e `created_at`. Estado do repo: existem `management_companies`, `coproperties`, `memberships` e, desde `0003`, `unit`, `person`, `unit_membership` (`apps/api/src/db/schema.ts`). M18 não tem tabelas próprias.

`move_request`
| Campo | Tipo | Nulo | PII | Notas |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | RLS |
| country_code | char(2) | não | não | `CO` derivado da copropiedad |
| unit_id | uuid | não | não | FK a `unit` (M1) |
| requested_by_user_id | text | não | não | FK a `user` |
| direction | enum (`in`, `out`) | não | não | |
| status | enum (`requested`, `approved`, `rejected`, `scheduled`, `in_progress`, `completed`) | não | não | máquina de estados do product |
| scheduled_date | date | não | não | |
| window_start, window_end | timestamptz | não | não | ventana do QR |
| truck_plate | text | sim | sim | placa de camión |
| decided_by_user_id | text | sim | não | |
| decision_reason | text | sim | não | |
| access_grant_id | uuid | sim | não | FK a credencial temporal de M3 (planejada) |
| client_event_id | text | sim | não | unique por copropiedad; idempotência |

`move_policy`
| Campo | Tipo | Nulo | PII | Notas |
|---|---|---|---|---|
| coproperty_id, country_code | uuid, char(2) | não | não | |
| max_moves_per_day | int | não | não | RN-1 |
| blackout_dates | date[] | sim | não | RN-2 |
| lead_time_days | int | não | não | RN-3 (`[PENDENTE-ASESOR]`) |
| deposit_required | boolean | não | não | registro manual (D-6) |
| pet_max_per_unit | int | não | não | RN-7 |
| require_paz_y_salvo_move_out | boolean | não | não | RN-5 |
| source_ref | text | sim | não | referência à fonte da regra |

`vehicle_record`: id, coproperty_id, country_code, unit_id, plate (PII, único ativo por unit_id), kind, parking_space_id (sim, FK a M7; D-2), created_at.

`pet_record`: id, coproperty_id, country_code, unit_id, species, breed (opcional, PII), vaccine_ref (PII sensível; retenção D-4), photo_ref (sim; retenção via M34), created_at.

`occupancy_record`: id, coproperty_id, country_code, unit_id, occupancy_type (`propietario` | `arrendatario`), occupant_count (int), updated_at, PII sim.

`jurisdiction_rule` (dado de país, `CO` apenas): `rule_key` (ex.: `move.lead_time.min_days`, `move.paz_y_salvo.required`, `census.retention.photos`), `country_code`, `value`, `source_ref`, `legal_status` (`pendente-asesor` até confirmação). Pacote de país em [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) §4.

## 6. API (planejada)

Todas as rotas são novas. Escritas que alteram cupo ou status exigem `Idempotency-Key`. Erros usam código HTTP e `code` estável.

| Método | Rota | Papel | Idem. | Erros |
|---|---|---|---|---|
| POST | `/v1/move-requests` | residente | sim | 409 `MOVE_QUOTA_EXCEEDED` (RN-1); 409 `MOVE_BLACKOUT` (RN-2); 422 `MOVE_LEAD_TIME` (RN-3) |
| GET | `/v1/move-requests` | residente (próprias), admin_ph, porteria (agendadas) | não | 403 fora de escopo |
| POST | `/v1/move-requests/:id/approve` | admin_ph | sim | 409 `MOVE_INVALID_STATE` |
| POST | `/v1/move-requests/:id/reject` | admin_ph | sim | 409 `MOVE_INVALID_STATE` |
| POST | `/v1/move-requests/:id/check-in` | porteria | sim | 403 `MOVE_WINDOW_CLOSED` (RN-4); 410 `MOVE_QR_CONSUMED` (RN-4) |
| POST | `/v1/move-requests/:id/check-out` | porteria | sim | 409 `MOVE_INVALID_STATE` |
| GET / PUT | `/v1/move-policy` | admin_ph (escrita); consejo (leitura sem PII) | sim (PUT) | 403 |
| POST | `/v1/census/vehicles`, `/v1/census/pets`, `/v1/census/occupancy` | residente (própria unidad) | sim | 409 `PLATE_DUPLICATE_UNIT` (RN-6); 422 validação |
| GET | `/v1/census/*` | admin_ph | não | 403 para consejo |

Contratos em `packages/contracts/src/`: não implementados (planejado).

## 7. Eventos (planejados)

Publicação via outbox conforme [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md).

| Evento | Produtor | Consumidor | Payload (sem PII) |
|---|---|---|---|
| `MoveRequested` | M18 | admin_ph (notificação via M6) | event_id, coproperty_id, country_code, move_request_id, occurred_at |
| `MoveApproved` | M18 | M3 (gera credencial temporal), M6 | idem + window_start, window_end |
| `MoveRejected` | M18 | M6 | idem + reason_code |
| `MoveCompleted` | M18 | M8 (se RN-5 ativa), M14 (KPI-MV-B01) | idem |
| `CensusUpdated` | M18 | M1, M7 | idem + census_type; sem placa nem vacina |

O aviso de `moving_truck` no evento de portaria é descrito em [modulo-control-acceso-hardware.md](../../product/modulo-control-acceso-hardware.md).

## 8. NFR

Específico de Colômbia (não reaproveitável; dado de `jurisdiction_rule` ou pacote CO):
- Valores de cupo, antelación, paz y salvo e retenção de fotos/vacinas: `[PENDENTE-ASESOR]` (Q-1 a Q-4).
- Marco de habeas data (Ley 1581 de 2012) e de propiedad horizontal (Ley 675 de 2001): aplicação ao censo, `[PENDENTE-ASESOR]`.
- Locale `es-CO` e fuso `America/Bogota` (A-10 em multi-pais).

Reaproveitável em qualquer país de LATAM (Brasil fora do sistema, D-O1):
- `country_code` em entidades com regra; RLS por `coproperty_id`; outbox; `Idempotency-Key`; QR com TTL e consumo único; trilha de auditoria.

Transversais:
- Segurança: placas, vacinas, fotos e ocupación são PII; log sem PII; criptografia em trânsito (TLS).
- Multi-tenant: RLS por `coproperty_id` (ADR-001); teste de fuga em CI (G-TENANT).
- Concorrência: cupo diario com restrição atômica (contagem e insert na mesma transação ou unique/lock); sem SLO de latência definido (Q-5).
- Retenção: fotos de mascota vinculadas a M34; prazo `[PENDENTE-ASESOR]` (Q-4).

## 9. Estado real no repo

Verificado lendo os arquivos (2026-12-10). PR 1 (núcleo de mudanza) implementado; o censo é o PR seguinte.

| Item | Evidência | Estado |
|---|---|---|
| Papéis RBAC | `apps/api/src/auth/roles.ts:9,11-13,16,18-19` | real |
| RLS de tenant (base) | `apps/api/src/db/schema.ts`; `apps/api/db/migrations/0001_tenant_rls.sql:1-3` | parcial (G-TENANT) |
| Tabelas base | `apps/api/src/db/schema.ts` (`management_companies`, `coproperties`, `memberships`, `unit`, `person`, `unit_membership`) | real |
| `move_policy` (PK `coproperty_id`; limite NULL = desligado) | [schema.ts:1204-1231](../../../apps/api/src/db/schema.ts); [0114_m18_moves.sql](../../../apps/api/db/migrations/0114_m18_moves.sql) | implementado (sem `deposit_required`, `pet_max_per_unit`, `require_paz_y_salvo_move_out`: fora do PR 1) |
| `move_request` (FK composta a `unit`, `vehicle_plate_hash`, `token_hash`, `client_event_id` único por copropiedad) | [schema.ts:1233-1275](../../../apps/api/src/db/schema.ts); [0114_m18_moves.sql](../../../apps/api/db/migrations/0114_m18_moves.sql) | implementado |
| Tabelas `vehicle_record`, `pet_record`, `occupancy_record`, `jurisdiction_rule` | ausentes em `schema.ts` e em `apps/api/db/migrations/` | não existe (censo e regras de país: PR seguinte) |
| Máquina de estados (`requested` → `approved`/`rejected`; `approved` → `scheduled`; `scheduled` → `in_progress` → `completed`; cancelamento) | [move-rules.ts:74-89](../../../apps/api/src/modules/moves/move-rules.ts) | implementado; `scheduled`, `in_progress` e `completed` sem rota (dependem de M3 e do check-in) |
| Regras puras: cupo, antecedência, bloqueio por data, horário permitido (ordem fixa) | [move-rules.ts:127-165](../../../apps/api/src/modules/moves/move-rules.ts) | implementado |
| Validação de entrada, placa normalizada, HMAC de placa e token de portaria (só hash) | [move-rules.ts:172-240](../../../apps/api/src/modules/moves/move-rules.ts) | implementado |
| Store com `withTenantContext`; cupo sob `FOR UPDATE` na linha de `move_policy`; idempotência por `client_event_id` | [store.ts:196-279](../../../apps/api/src/modules/moves/store.ts) | implementado |
| Eventos `move.move_request.requested/approved/rejected.v1` no event store (mesma transação) | [store.ts:29-31](../../../apps/api/src/modules/moves/store.ts), [store.ts:196-279](../../../apps/api/src/modules/moves/store.ts), [store.ts:310-360](../../../apps/api/src/modules/moves/store.ts) | implementado (sem outbox nem consumidores; cancelamento sem evento) |
| Rotas `/v1/move-requests*` e `/v1/move-policy` | [app.ts:293-300](../../../apps/api/src/app.ts); [handlers.ts:72-170](../../../apps/api/src/modules/moves/handlers.ts) | implementado |
| Variável `MOVE_PLATE_HMAC_KEY` (ausente = placas recusadas com 503) | [env.ts:18](../../../apps/api/src/env.ts), [env.ts:140-142](../../../apps/api/src/env.ts) | implementado |
| Contratos em `packages/contracts/src/` | `packages/contracts/src/moves.ts` (requests, policy, held units) | implementado (censo sem contrato) |
| Portaria: QR, check-in, check-out (M18-2 e M18-3) | sem rota `check-in` ou `check-out`; sem consumo de token | não existe |
| Checklist de paz y salvo (M8) | sem consulta a M8 | não existe |
| Telas web de mudança | `apps/web/src/features/mudanzas/` (`/mudanzas`: solicitar com unidade própria via `GET /v1/move-requests/units`, decidir com token uma vez, política) | implementado (frente C, 2026-12-12; [inventário rotas sem tela](../../engineering/rotas-sem-tela-2026-12-12.md)) |
| Testes | [move-rules.test.ts](../../../apps/api/src/modules/moves/move-rules.test.ts) (23), [moves-rls.test.ts](../../../apps/api/src/modules/moves/moves-rls.test.ts) (9, Postgres), [moves-http.test.ts](../../../apps/api/src/modules/moves/moves-http.test.ts) (47, requer `TEST_DATABASE_URL`: `runInRequestTx` abre transação antes do handler) | implementado |

**Desvios do desenho original (deliberados, PR 1):**
- Códigos de erro em camelCase como em M17 (`quotaExceeded`, `blackoutDate`, `leadTime`), não `MOVE_QUOTA_EXCEEDED`; o `error` HTTP segue o padrão de M17.
- Idempotência por `clientEventId` no corpo, não por cabeçalho `Idempotency-Key`; aprovação e rejeição não são idempotentes por chave.
- Política de cupo, antecedência e bloqueio sem valor padrão: NULL ou vazio significa regra desligada. Não há valor legal em código ([RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]).

**Pendente:**
1. G-TENANT segue `abierto` no gate: há RLS forçado e testes de fuga para `move_policy` e `move_request`, mas o gate ainda exige o fechamento do conjunto de tabelas de censo.
2. Censo de veículos, mascotas e ocupación (PR seguinte, M18-4 e M18-5).
3. QR de ingreso, check-in e check-out por portería (M18-2, G-HW-OEM).
4. Checklist M8 de saída (M18-3, Q-3, G-LEGAL-COBRANZA).
5. Outbox e notificação (M6) para os três eventos.
6. Auditoria de mudanças da política (`PUT /v1/move-policy`) além do campo `updated_by`.

## 10. Testes (T-n)

Os T-n mapeiam os seis critérios de aceite do arquivo anterior (T-1 a T-6) e a cobertura adicional (T-7 a T-9). Todos são determinísticos e isolados.

- T-1 (crit. 1, RN-1): solicitud fora do cupo diario responde 409 e não cria registro; dois pedidos concorrentes com um único lugar: só um passa.
- T-2 (crit. 2, RN-4): QR válido só dentro da ventana; primeiro check-in consome; segundo check-in responde 410.
- T-3 (crit. 3, RN-5): checklist M8 bloqueia saída só quando `require_paz_y_salvo_move_out` = verdadeiro; com a flag falsa, M8 não é consultado.
- T-4 (crit. 4, RN-6): placa duplicada na mesma unidad responde 409; mesma placa em outra unidad é aceita.
- T-5 (crit. 5, RBAC): consejo lê `move-policy` sem campos de PII; leitura de censo responde 403.
- T-6 (crit. 6, RN-8): usuário da copropiedad A não lê solicitud, censo ou política da copropiedad B (depende de G-TENANT, C-1).
- T-7 (RN-2): solicitud em data de blackout é rejeitada.
- T-8 (idempotência): mesma `Idempotency-Key` não cria duas solicitudes.
- T-9 (jurisdição, RN-9): registro criado para copropiedad CO recebe `country_code` = `CO` derivado da copropiedad, não de constante no código.

## 11. Debate y decisiones

Não há debate formal de M18 em `docs/programa/debates/`. A tabela abaixo é simulação da equipe com base no product doc e nas fontes listadas; não é decisão do CEO.

| Papel | Posição (simulação) | Impacto / decisão |
|---|---|---|
| CEO | Fase do módulo e ID M7 precisam de decisão de produto. | Decide D-1 e D-2. `pendente CEO`. |
| CTO | Não criar tabela de censo antes do fechamento de G-TENANT; QR só com lab físico. | D-3; C-1; C-2. |
| SD | Cupo com restrição atômica; idempotência em todas as escritas de estado. | RN-1, T-1, T-8. |
| SA | Integração por eventos (outbox) com M3, M6, M8 e M14; sem chamada direta de dados sensíveis entre módulos. | Seção 7. |
| DP | Placa, vacina, foto e ocupación são dado pessoal; minimizar campos; retenção definida por fonte. | D-4; Q-4. |
| CPO | Fluxo solicitud → aprovação → QR; sem aprovação automática no v1. | Seção 4; US-1, US-2. |
| CFO | Depósito como registro manual, sem causación no v1; se houver cobrança, abrir D-n. | D-6. |
| COO | Ventana e blackout definidos pela administración; portería precisa de lista do dia. | RN-2, RN-4; Q-5. |
| CMO | Sem impacto: M18 não tem canal de marketing; avisos vão por M6 como operação. | — |
| CHRO | Sem impacto: não trata dado de colaborador; acesso de portería já está em M2/roles. | — |
| CCO | Sem impacto: sem oferta comercial própria; vínculo com M14 apenas por KPI. | — |
| CCS | Onboarding de censo inicial por copropiedad; cliente precisa de modelo de importação. | Q-6 (dono CCS). |
| CSO | QR com TTL e consumo atômico; placa e ocupación como PII; log sem PII. | RN-4; R-3. |
| Legal | Cupo, antelación, paz y salvo e retenção sem fonte: `[PENDENTE-ASESOR]`; multa só com acta. | D-5; Q-1 a Q-4; G-LEGAL-OPS. |
| Crítico | Sem fechamento de G-TENANT, o módulo não pode gravar censo; sem base legal, não se define valor. | C-1 a C-5. |

Decisões (D-n):
- D-1 Prioridade do módulo: product (`modulo-mudanzas-censos.md`) põe solicitud, aprovação e QR em P1; catálogo (`catalogo-modulos.md:55`) põe M18 em P2. Fonte de sequência, não limite. Estado: `pendente CEO`. Nenhuma escolha silenciosa.
- D-2 ID M7: catálogo usa M7 para Reservas (linhas 33, 39 e 41, ID repetido); product M18 usa M7 para parqueadero. Resolvido por D-O3 §5: M7 = Reservas; parqueadero perde o ID e recebe novo ID livre (LotFontes). Estado: `resolvido`.
- D-3 G-TENANT: `en progreso` (`critico-consolidado.md:21`) vs `abierto` (`critico-consolidado.md:327`). Resolvido por D-O3 §3: `abierto`.
- D-4 G-DPA-BIO: `abierto` (`critico-consolidado.md:71,92,123`) vs `en progreso` (`critico-consolidado.md:133`). Resolvido por D-O3 §3: `abierto`. Base legal segue em D-5 (`pendente asesor`).
- D-5 Valores legais (cupo, antelación, paz y salvo, retenção): sem fonte no repo. Estado: `pendente asesor`.
- D-6 Depósito: registro manual (product); integração de cobrança fora do módulo (D-10). Estado: `pendente CEO` (confirmar).
- D-7 Paz y salvo automático fora deste módulo (prioridade P3; depende de M8). Dono: CEO. `pendente CEO`.
- D-8 Firma de autorização fora deste módulo (M36; opcional e posterior). Dono: CEO. `pendente CEO`.
- D-9 Comparendos e expedientes: só enlace a M25, sem sanção automática; multa só com acta (G-LEGAL-OPS). Dono: CEO e Legal. `pendente CEO`.
- D-10 Pagamento de depósito online fora deste módulo (M9; registro manual em D-6). Dono: CEO. `pendente CEO`.
- D-11 Biometria e reconhecimento facial fora do sistema (G-DPA-BIO, off por padrão). Dono: CEO e asesor. `pendente CEO`.
- D-12 Apertura remota de portão fora deste módulo (G-HW-OEM). Dono: CEO e CTO. `pendente CEO`.

Críticos (C-n):
- C-1: Nenhuma tabela com dado de censo antes de G-TENANT com teste de fuga em CI (T-6).
- C-2: QR de camión só depois de lab físico (G-HW-OEM).
- C-3: Nenhum valor legal em código; regras em `jurisdiction_rule`.
- C-4: Paz y salvo automático fica na prioridade P3 (D-7).
- C-5: Não criar rota com ID ambíguo (M7) antes de D-2.

## 12. Perguntas abertas

- Q-1 (dono: Legal/asesor + CPO): valor padrão de `max_moves_per_day` e regra de definição por copropiedad.
- Q-2 (dono: asesor + CPO): antelación mínima e blackout padrão.
- Q-3 (dono: Legal): padrão de `require_paz_y_salvo_move_out` e base legal.
- Q-4 (dono: DP + Legal, com M34): retenção de fotos e de referência de vacina.
- Q-5 (dono: CTO + COO): SLO de check-in em portaria.
- Q-6 (dono: CCS): modelo de importação do censo inicial.

## 13. Riscos

1. Vazamento de placa ou ocupación entre copropiedades sem RLS fechado (G-TENANT).
2. Cupo ultrapassado por concorrência (duas solicitudes simultâneas).
3. QR reutilizado no portão (mitigação: TTL e consumo atômico; T-2).
4. Foto de mascota e vacina sem retenção definida (G-DPA-BIO; Q-4).
5. Regra legal de cupo ou paz y salvo aplicada sem asesor (D-5; G-LEGAL-OPS).

## 14. Fora de escopo

- Paz y salvo automático, prioridade P3 e dependência de M8 (D-7).
- Firma de autorização, M36, opcional e posterior (D-8).
- Comparendos e expedientes: somente enlace a M25, sem sanção automática; multa só com acta (D-9).
- Pagamento de depósito online, M9 (D-10; registro manual em D-6).
- Biometria e reconhecimento facial, G-DPA-BIO, off por padrão (D-11).
- Apertura remota de portão, G-HW-OEM (D-12).

## 15. Backlog

- M18-1: `MoveRequest` com solicitud, aprovação e cupo diario, com RLS (E1 ext.; depende de G-TENANT e D-1).
- M18-2: QR de mudança validado em portaria via M3-2 (E1 ext.; depende de M3-2 e G-HW-OEM).
- M18-3: mudança de saída com checklist M8 (E1 ext.; depende de leitura M8, G-LEGAL-COBRANZA e Q-3).
- M18-4: censo de vehículos e mascotas (E2 ext.; depende de M7 parqueadero, D-2, G-DPA-BIO e Q-4).
- M18-5: censo de ocupación vinculado a M1 (E2 ext.; depende de M1).
- M18-6: enlace a comparendo em M25 (E6 ext.; depende de G-LEGAL-OPS).
