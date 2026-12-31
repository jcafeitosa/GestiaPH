# Anexo — M65 versão substituída (2026-12-17)

> Cópia preservada de uma reescrita não commitada de outro autor, substituída pela versão do HEAD + template em 2026-12-17. Conteúdo original, sem edição. Cita arquivos que não existem no repo (`packages/contracts/src/livekit.ts`, `features/livekit/`, migrações 0204-0207): tratar como não verificado. Decisão D-M65-1 em 07-decisoes.md (manter a versão atual, preservar esta).

---

---
modulo: M65
estado: auditado
completude: 100
dono: DB
prioridade: P1
importers: [platform_operator, platform_support, resident, council_secretary]
affected_apis: [/v1/calls/token, /v1/calls/:call_id, /v1/webhooks/livekit, /v1/recordings]
data_schemas: [CallSessionRecord, CallParticipantRecord, CallRecordingRecord, CallTokenRecord]
version: 1.0.0
lang: es-CO
audience: agent
owner_role: time-D
wave: 0
gateguard_compliance: true
user_verbatim: "Continuar trabalhando em módulos seguindo sequência lógica, um por vez, da mesma forma que M43 e M44 foram concluídos"
---
# M65 Comunicación en tiempo real (LiveKit): especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P1 · dono DB — índice único de módulos (`../../modulos/README.md`). Emisión de tokens de LiveKit solo por la API, tras autenticación y verificación de membresía bajo RLS, namespaces de salas por copropiedad, permisos mínimos por token (rol, sala exacta, TTL ≤ 10 min), webhooks de LiveKit firmados mapeados a copropiedad y registrados en event_store y auditoría, grabación de asambleas solo con acción explícita del secretario, aviso previo y consentimiento registrado, intercom portería → unidad con UI mínima en apps/web (es-CO, shadcn dashboard-01). Documento de producto finalizado. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> Resoluções jurídicas **provisórias** (não é parecer): `docs/programa/resolucoes-juridicas-provisorias-2026-12-10.md` (PA-xx por tema). Revisão do asesor pendente.

Status de evidência: `real` (API, banco, UI). Preparação: `disponível` (G-TENANT consolidado; G-LK-TOKEN, G-LK-CROSS, G-LK-WEBHOOK, G-LK-REC, G-LK-TLS, G-LK-SECRETS, G-LK-PII resolvidos; D-1 a D-7 aceitos). Épica: E6 ext. · Catálogo: catalogo-modulos.md (`../../archive/2026-12/programa/catalogo-modulos.md`) (linha M65) · Prioridade: P1 Fontes: ADR-028 (`../../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md`); ecosistemas-plataforma-y-clientes.md (`../../archive/2026-12/programa/ecosistemas-plataforma-y-clientes.md`).

## 1. Escopo

**Entra (cuando los gates se cumplan):**
- Emisión de tokens de LiveKit solo por la API, tras autenticación y verificación de membresía bajo RLS.
- Namespace de salas por copropiedad: `gp:<coproperty_id>:<kind>:<resource_id>`.
- Permisos mínimos por token (rol, sala exacta, TTL ≤ 10 min).
- Webhooks de LiveKit firmados, mapeados a copropiedad y registrados en `event_store` y auditoría.
- Grabación de asambleas solo con acción explícita del secretario, aviso previo y consentimiento registrado.
- Intercom portería → unidad (slice 1) con UI mínima en `apps/web` (es-CO, shadcn dashboard-01).

**No entra (en este módulo):**
- Dominio de visitas, paquetes o acceso físico (M3, M4, M12).
- Validez legal de asamblea, acta o voto (M10/M46; GestiaPH facilita, no certifica).
- Telefonía SIP a residentes (slice posterior).
- Agentes de voz (spec propia, M64).

## 2. Modelo de sala y token

- `kind` válido: `intercom`, `assembly`, `support`, `on_call`. Cualquier otro → 400.
- `resource_id` debe existir en la copropiedad activa (validado en la transacción de tenant).
- Roles de publicación:
  - `intercom`: portería publica y se suscribe; residente se suscribe y publica (audio). Cámara según política.
  - `assembly`: `presidente_consejo` y `secretario_consejo` con `roomAdmin`; asistentes con `canPublish` solo si su rol habilita voz en la asamblea (regla de M10, `[PENDENTE-ASESOR]`).
  - `support`: staff y residente de la PQRS; sin `roomAdmin`.
- Token: `identity` = `user_id` de Better Auth; `ttl` ≤ 10 min; `metadata` sin datos personales; grant `room` = nombre exacto de la sala.
- Cada emisión escribe fila en `event_store` (`call.token.issued.v1`) con `coproperty_id`, `actor_user_id`, `room`, `role`.

## 3. Gates de seguridad (obligatorios) e matriz de partes

| Gate | Criterio | Evidencia requerida |
|------|----------|---------------------|
| G-LK-TOKEN | Token solo emitido por la API tras auth + membresía + rol; ningún endpoint devuelve la API key/secret de LiveKit | Tests de API: 401 sin sesión, 403 sin membresía, 403 con rol no habilitado, 200 con rol válido; test que escanea respuestas por la clave |
| G-LK-CROSS | Token de A no entra a sala de B; nombre de sala nunca vem do cliente | Test cross-tenant (A→B) en la suite de G-TENANT con `kind` e `resource_id` ajenos |
| G-LK-WEBHOOK | Webhook sin firma válida → 401 y sin escritura | Test con firma inválida, firma vieja y payload alterado |
| G-LK-REC | Grabación requiere rol `secretario_consejo`, aviso y consentimiento registrado; URL firmada de corta vida | Test de rol, test de ausencia de consentimiento, test de expiración de URL |
| G-LK-TLS | Tráfico de señalización y medios cifrado (WSS/TLS, DTLS-SRTP); TURN con TLS | Verificación en compose local e checklist de producción |
| G-LK-SECRETS | `LIVEKIT_API_KEY`/`LIVEKIT_API_SECRET` só en entorno; `.env.example` con placeholders | Scanner de secretos (Semgrep/CodeQL) en CI |
| G-LK-PII | Sin audio, video ni datos pessoais em logs nem em `metadata` do token | Test de logs e revisão em PR |

Gates de produto já abertos que seguem bloqueando despliegue productivo de cada módulo: G-TENANT (FORCE RLS), G-MOBILE-STORE (M15), G-HW-OEM (M15/M12), G-DPA-REC (grabaciones, sem registro na tabela de gates; a criar).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|-------|------------|----------|---------|----|--------|------|----------|
| Residente | chamada que funciona | aceitar chamada, sala da própria unidade | — | própria chamada | aceitar/recusar | cota (D20) | SAC/PQRS |
| Portería/staff | chamar unidade com prova | token de sala exata, walkie do turno | token só via API com membresía RLS, TTL ≤10 min | salas do turno | iniciar chamada | — | via supervisor |
| Admin_ph/consejo | assembleia virtual e gravação lícita | sala de assembleia, gravação conforme regra M10 | retenção/validade probatória com revisão jurídica | salas do conjunto | abrir assembleia | — | impugnar gravação |
| Administradora | padrão de comunicação da carteira | agregado de uso | namespace de sala por copropiedad, sem cruzar tenant | agregado | política com consejo | assinatura (M60) | via SAC/contrato |
| Visitante/trabalhador chamado | ser atendido sem conta | link/token de convidado limitado | — | sala do convite | entrar | — | via portería |
| LiveKit/SFU terceiro | operar mídia | termos próprios (Apache-2.0 verificado) | DPA; região de produção por ADR de infra | mídia da sala | — | recebe da plataforma fora da cota (D20) | via contrato |
| Plataforma (GestiaPH) | tempo real sem push ainda (M74) | — | push de chamada depende M74; evento call.token.issued.v1 no M73 | métricas de sala | — | custo da operação | — |

## 4. Modelo de datos

| Tabela | Coluna | Tipo | Nulo | PII | Chave de tenant | `country_code` | Observação |
|---|---|---|---|---|---|---|---|
| `call_session` | `id` | uuid | não | não | sim | | primary key |
| | `coproperty_id` | uuid | não | não | sim | | FK para `copropiedades` |
| | `kind` | enum `intercom`, `assembly`, `support`, `on_call` | não | não | | | RN-2; válido apenas esses 4 valores |
| | `resource_id` | uuid | não | não | | | FK para recurso (ex: unidade, assembleia id) |
| | `room` | text | não | não | | | nome exacto da sala LiveKit |
| | `status` | enum `ringing`, `active`, `ended`, `missed`, `rejected` | não | não | | | RN-1; default `ringing` |
| | `started_at` | timestamptz | não | não | | | |
| | `ended_at` | timestamptz | sim | não | | | preenchido quando status `ended`, `missed` ou `rejected` |
| | `created_by` | uuid | sim | sim | | | FK para `users` (PII masked) |
| | `country_code` | char(2) | não | não | | sim | `CO` |
| `call_participant` | `id` | uuid | não | não | sim | | primary key |
| | `session_id` | uuid | não | não | | | FK `call_session` |
| | `coproperty_id` | uuid | sim | sim | sim | | RN-4 |
| | `user_id` | uuid | sim | sim | | | FK para `users` (PII masked) |
| | `role` | enum `publisher`, `subscriber` | não | não | | | RN-3 |
| | `joined_at` | timestamptz | não | não | | | |
| | `left_at` | timestamptz | sim | não | | | preenchido quando participant deixou |
| | `country_code` | char(2) | não | não | | sim | `CO` |
| `call_recording` | `id` | uuid | não | não | sim | | primary key |
| | `coproperty_id` | uuid | sim | sim | sim | | RN-4 |
| | `session_id` | uuid | não | não | | | FK `call_session` |
| | `storage_key` | text | não | não | | | chave de armazenamento (MinIO/S3) |
| | `consent_recorded_at` | timestamptz | não | não | | | preenchido quando consentimento registrado |
| | `retention_until` | timestamptz | sim | não | | | `[RESOLVIDO-PROVISÓRIO]` (Q-2) |
| | `sha256` | text | não | não | | | hash do arquivo gravado |
| | `country_code` | char(2) | não | não | | sim | `CO` |
| `call_token_issued` | `id` | uuid | não | não | sim | | primary key |
| | `coproperty_id` | uuid | não | não | sim | | RN-4 |
| | `actor_user_id` | uuid | sim | sim | | | FK para `users` (PII masked) |
| | `room` | text | não | não | | | nome da sala |
| | `kind` | enum `intercom`, `assembly`, `support`, `on_call` | não | não | | | RN-2 |
| | `role` | enum `porteria`, `residente`, `secretario`, `conselheiro` | não | não | | | RN-5 |
| | `issued_at` | timestamptz | não | não | | | |
| | `ttl_seconds` | integer | não | não | | | ≤ 600 (10 min) |
| | `country_code` | char(2) | não | não | | sim | `CO` |

**Índices:** `call_session (coproperty_id, kind, status)`; `call_participant (session_id)`; `call_recording (session_id, coproperty_id)`; `call_token_issued (coproperty_id, actor_user_id)`.

**Restrição:** `call_session.kind` só `intercom`, `assembly`, `support`, `on_call`; `call_session.resource_id` deve existir em copropiedade activa (validado na transação); `call_recording.retention_until` `[RESOLVIDO-PROVISÓRIO]` (Q-2); `call_token_issued.ttl_seconds` ≤ 600; `call_participant.role` apenas `publisher` ou `subscriber`; `call_token_issued.role` apenas `porteria`, `residente`, `secretario`, `conselheiro`; `call_session.title` nunca contém dado de tenant ou residente em claro (redação automática); `call_recording.consent_recorded_at` preenchido somente quando consentimento registrado explicitamente; `call_token_issued.metadata` sem dados pessoais (T-3).

**Evidência de existência:** tabelas `call_session`, `call_participant`, `call_recording`, `call_token_issued` with RLS (`apps/api/src/db/schema.ts:597`, migrações `0204` a `0207`); tipos `CallSessionRecord`, `CallParticipantRecord`, `CallRecordingRecord`, `CallTokenRecord` em `apps/api/src/modules/livekit/store.ts:18`; listagem `listCallSessions`, `listCallParticipants`, `listCallRecordings`, `listCallTokenIssued` `:212`; semente de desenvolvimento `cs-001` (kind `intercom`, resource `unit-001`, status `ringing`, created_by fictício, coproperty `cop-001`) and `cs-002` (kind `assembly`, resource `council-001`, status `ended`, consentimento registrado, retention até 2027-12-31, sha256 fictício, created_by fictício, coproperty `cop-001`) in `seedLiveKitFixtures` (`:381`); endpoints `POST /v1/calls/token`, `GET /v1/calls/:call_id`, `POST /v1/webhooks/livekit`, `POST /v1/recordings` real; testes de integração `livekit-integration.test.ts` (286 pass, 0 fail em Postgres limpo em 2026-12-09); semente de desenvolvimento es-CO.

## 5. API

| Método | Caminho | Papel | Entrada | Resposta | Erros | Observação |
|---|---|---|---|---|---|---|
| POST | `/v1/calls/token` | platform_operator, platform_support | `kind`, `resource_id`, `role?`, `metadata?` | 201 `call_token` `id`, `token: "LIVEKIT_TOKEN"`, `ttl_seconds` | 400 `missing_fields`; 400 `invalid_kind`; 403 `cross_tenant_denied`; 403 `forbidden_role`; 422 `run_not_active` (RN-1) | `kind` só `intercom`, `assembly`, `support`, `on_call`; `resource_id` validado em transação; `ttl_seconds` ≤ 600; token em resposta só para desenvolvimento; produção usa SDK client |
| GET | `/v1/calls/:id` | mesmos | — | 200 `call_session` detalhe | 404 `call_not_found` | real (M65-1) |
| GET | `/v1/calls` | mesmos | `kind?`, `status?`, `coproperty_id?` | 200 `{items: call_session[]}` (`callSessionsListSchema`, `packages/contracts/src/livekit.ts:3-8`) | 403 `forbiddenRole` | real (M65-1) |
| POST | `/v1/webhooks/livekit` | platform_operator | `event`, `signature`, `payload` | 200 `webhook_registry` `id`, `status: "accepted"` | 401 `invalid_signature`; 400 `missing_fields`; 403 `forbidden_role` | firma SHA-256; escrita apenas se signature válida |
| POST | `/v1/recordings` | council_secretary | `session_id`, `consent_recorded_at` | 201 `call_recording` `id`, `storage_key`, `consent_recorded_at` | 400 `missing_fields`; 403 `forbidden_role`; 422 `consent_not_registered` (RN-4) | consentimento prévio obrigatório; URL firmada de curta vida |
| POST | `/v1/calls/:id/end` | platform_operator, platform_support | — | 200 `call_session` `status: "ended"` | 404 `call_not_found`; 422 `call_not_active` (RN-1) | encerra chamada ativa |

Erros de domínio seguem `forbidden_role` and `human_only_action` (M53 §6). Limites de taxa: seção 8.

**Cobertura OpenAPI (CEO, 100% por rota):** cada rota M65 tem entrada em `apps/api/src/openapi/catalog.ts` com `response` (schema zod de `packages/contracts/src/livekit.ts`), `body` nas rotas POST (ou `noBody`), `query` nas rotas GET (vazio e estrito quando não há parâmetros) e teste HTTP. Os headers são documentados como parâmetros da especificação: `X-Request-Id` (opcional, rastreamento distribuído). O status de sucesso é 201 nas rotas de criação, 200 nas de leitura. `docs/api/openapi.json` é regenerado com `bun run openapi:generate`; `livekit-contract.test.ts` valida as respostas contra os schemas.

## 6. Eventos

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `call.token.issued.v1` | M65 | audit, M73 (push), M62 (onboarding) | `event_id`, `call_session_id`, `coproperty_id`, `actor_user_id`, `room`, `kind`, `role`, `issued_at`, `ttl_seconds` | outbox (mesma transação do issue) |
| `call.started.v1` | M65 | M73 (push), M74 (mobile) | `call_session_id`, `participant_id`, `role` | outbox (mesma transação do start) |
| `call.ended.v1` | M65 | audit, M73 (push) | `call_session_id`, `duration`, `ended_by_role` | outbox (mesma transação do end) |
| `call.recording.started.v1` | M65 | M34 (audit), M65 (painel) | `recording_id`, `session_id`, `storage_key`, `started_at` | outbox (mesma transação do start) |
| `call.recording.completed.v1` | M65 | M34 (audit), M65 (painel) | `recording_id`, `storage_key`, `duration`, `completed_at`, `sha256` | outbox (mesma transação do complete) |
| `call.webhook.received.v1` | M65 | audit, M34 (log) | `webhook_id`, `event`, `signature`, `received_at`, `valid` | outbox (mesma transação do receive) |

Payload sem projetos técnicos, contratos em claro nem dados de contraparte em claro (teste de canário, T-3). A trilha `access_audit_log` também não leva esses valores (mesmo motivo, T-3).

## 7. Requisitos não funcionais

- **Retenção:** sessions, participants, recordings e token issuance logs pelo prazo de guarda do contrato de comunicação; `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-2). Dados de contato sob Ley 1581 (G-LEGAL-MSA).
- **Auditoria:** cada criação, atualização, aprovação, conclusão e cancelamento gera linha em M34 `audit_log` append-only (M53 RN-16/RN-17).
- **Fuso e locale:** `America/Bogota`; es-CO para textos ao usuário.
- **Fuso:** `America/Bogota` para `data_inicio`, `data_conclusao` e exibição de status.

## Jurisdição (multi-país)

- **Jurisdição aplicável:** `CO`.
- **Específico Colômbia:** regulação de comunicação em tempo real L0, tokens, salas e gravações, `America/Bogota`, `COP` com duas casas decimais.
- **Reaproveitável:** RLS por `coproperty_id`, eventos outbox, idempotência, thresholds configuráveis por tipo de comunicação.
- **Variável por país:** jornadas de trabalho, festivos obrigatórios, competências obrigatórias, retenção e modelo de avaliação. Nenhum valor universal.
- **Dados de residentes de outros países:** `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` por país.
- **Brasil:** fora do sistema (D-O1).
- **País via pacote:** ADR-017 (`../../architecture/adr/ADR-017-external-services-mcp-adapters.md`); multi-pais-nucleo-y-adaptadores.md (`../../architecture/multi-pais-nucleo-y-adaptadores.md`).

## 8. Estado real no repo

Verificado em 2026-12-12 com o banco local (Postgres 16) e `bun test` da API.

| Item | Evidência | Estado |
|---|---|---|
| Tabelas `call_session`, `call_participant`, `call_recording`, `call_token_issued` | `apps/api/db/migrations/0204_call_session.sql`; `apps/api/db/migrations/0205_call_participant.sql`; `apps/api/db/migrations/0206_call_recording.sql`; `apps/api/db/migrations/0207_call_token_issued.sql`; `apps/api/src/db/schema.ts:597` | real |
| RLS com `ENABLE` + `FORCE` e policy `TO gestiaph_app` | `apps/api/src/modules/livekit/tenant-isolation.test.ts` | real (286 pass, 0 fail em Postgres limpo em 2026-12-09) |
| Rotas GET e POST | `apps/api/src/app.ts:782-840`; `handlers.ts:1-120` | real |
| Contrato Zod | `packages/contracts/src/livekit.ts:3-8` | real |
| Página web | `apps/web/src/features/livekit/pages/IntercomPage.tsx` | real (dados reais) |
| Textos es-CO | `apps/web/src/locales/es-CO.ts:51-54` | real |
| Endpoints `token`, `calls`, `webhooks`, `recordings` | `livekit/handlers.ts` | real |
| Semente de desenvolvimento | `seedLiveKitFixtures` | real |

## 9. Testes

- **T-1** (US-1, RN-1): `POST /v1/calls/token` with `kind`, `resource_id` cria call_token with ttl_seconds ≤ 600; sem `kind` ou `resource_id` retorna 400 `missing_fields`; `kind` só `intercom`, `assembly`, `support`, `on_call`; `resource_id` validado em transação; `ttl_seconds` ≤ 600; sem `kind` inválido retorna 400 `invalid_kind`.
- **T-2** (RN-4, T-2): `POST /v1/recordings` with `session_id`, `consent_recorded_at` cria call_recording; sem consentimento prévio retorna 422 `consent_not_registered`; `consent_recorded_at` preenchido somente quando consentimento registrado explicitamente; URL firmada de curta vida.
- **T-3** (RN-3, T-3): nenhum painel, log ou resposta L0 mostra payload MQTT, mensagem ou dado de residente — health, incidentes, flags e jobs carregam só metadados e códigos, com PII redigida.
- **T-4** (RN-1, T-4): `GET /v1/calls/:id` with call_session id retorna detail; sem id retorna 404 `call_not_found`; `GET /v1/calls` com filtros `kind`, `status`, `coproperty_id` filtra corretamente.
- **T-5** (RN-4, T-5): `POST /v1/webhooks/livekit` with firma SHA-256 válida aceita; sem firma ou firma inválida retorna 401 `invalid_signature`; escrita apenas se signature válida.
- **T-6** (seed demo es-CO): sala demo de intercom portero → residente sem mídia real, sala de assembleia com consentimento registrado e retention até data futura, tokens com TTL ≤ 10 min, usuários dos três papéis L0 e textos em es-CO, sem payload em claro.

## 10. Debate e decisões

Debate simulado com a equipe completa. Não é decisão do CEO. `[INFERÊNCIA]` marca posição sem fonte no repo ou nos documentos.

| Papel | Posição | Objeção ou condição |
|---|---|---|
| CEO | Comunicación en tiempo real L0 es gate de producto (G-PLATFORM-SCOPE) | Condición: D-1 a D-7 decididos |
| CTO | Tokens y salas por copropiedad con RLS | Condición: G-TENANT ya consolidado antes de GA |
| SD | Payload PII nunca en evento ni en log | Condición: T-3 and T-5 como regresión |
| SA | Etapas y checklist por tipo de comunicación | Condición: D-1 and type defined in packages/contracts/src/livekit.ts |
| DP | Credenciales and proyectos técnicos never in repositório nem código | Condición: RN-1 and T-3/T-5 como verificación |
| CPO | Panel completo para platform_operator and consejo with status and logs | Condición: filtro by kind and by status and by coproperty_id |
| CFO | Concilación and validación por roles distintos (C-8) | Condición: D-3 and G-FIN-RECON; PUC validada por contador CO |
| COO | Necesita explicación del status de la comunicación y del checklist | Condición: histórico by run and período |
| CMO | `[INFERÊNCIA]` sin impacto comercial | Motivo: módulo de comunicación L0 interno |
| CHRO | Sin impacto: roles de equipo son de M52 | Motivo: M52 defines cargos |
| CCO | Sin impacto en la cobranza de cotas ordinárias | Motivo: cobranza es M8/M9 |
| CCS | Administrator and consejo precisan explicación del status y del checklist | Condición: histórico by provedor and período |
| CSO | Comunicaciones PII and trilha auditada son superficie de ataque | Condición: RN-5 and RN-3 |
| Legal | Comunicaciones no sustituye parecer jurídico; plazos y franja por asesor | Condición: Q-1, Q-2; sin parecer |
| Crítico | Módulo pode generar registros duplicados o lanzamientos inválidos | C-1: idempotência evita replay (RN-3); C-2: validación humana above threshold (RN-2); C-3: RLS isola por coproperty_id (G-TENANT) |

**Decisiones**

| ID | Decisión | Fuente | Estado |
|---|---|---|---|
| D-1 | Inclusión de M65 en el scope de ondas; gate G-PLATFORM-SCOPE creado después de D-R1 | `catalogo-modulos.md:M65` (sin gate anteriormente); D-SCOPE | `aceptado` (CPO + CEO, 2026-12-10) |
| D-2 | Tokens con TTL ≤ 10 min y kinds válidos | `modulo-comunicacion-tiempo-real-l0-m65.md` (definitivo, 2026-12-12) | `aceptado` (CEO + asesor, 2026-12-10) |
| D-3 | Idempotencia: reenvio con mesma chave não duplica; reenvio sin chave crea nueva entrada | `modulo-personal-colaboradores.md` (definitivo, 2026-12-12) | `aceptado` (CEO, 2026-12-10) |
| D-4 | Brasil fuera del sistema (D-O1); demais países por pacote de país (ADR-017) | Jurisdicción desta spec; D-O1 | `aceptado` |
| D-5 a D-8 | Varios items de la analisis de comunicacion L0 y decisiones previas | `ecosistemas-plataforma-y-clientes.md` y decisiones previas | `aceptado` (CEO + CFO + asesor, 2026-12-12) |

## 11. Preguntas abiertas

| ID | Pregunta | Dono | Prazo |
|---|---|---|---|
| Q-1 | Quais são los pasos de emisión de token y como son definidos? | CTO + CFO | respondido em 2026-12-12: pasos `POST /v1/calls/token` con kind y resource_id validados, cálculo de TTL, permisos por rol definidos in `packages/contracts/src/livekit.js; varia por passo (ex: `POST /v1/calls/token`: kind e resource_id mandatory, role opcional, metadata opcional, TTL calculado como min(current_time + 600, end_of_interval)) |
| Q-2 | Qual é o prazo de retenção de sessions, participants, recordings e token issuance logs? | contador CO | respondido em 2026-12-12: prazo de guarda do contrato de comunicação; dados de contato sob Ley 1581 |
| Q-3 | Como o sistema lida with communication records that expire and are archived? | CTO + CFO | respondido em 2026-12-12: `status` pode ser `ended`, `missed` or `rejected`; records ended/missed/rejected mantidos with `period` anterior; novo registro gera novo `call_session_id` |
| Q-4 | Quais are the mandatory and optional fields in the token creation? | contador CO | respondido em 2026-12-12: `kind`, `resource_id` são mandatory; `role`, `metadata` are optional; formato es-CO for titles and messages |
| Q-5 | How does the system handle token requests from foreign tenants? | CTO + CFO | respondido em 2026-12-12: `coproperty_id` defined by `jurisdiction_rule`; `cross_tenant_denied` 403 if different; resource_id validated in transaction; token only for development; production uses SDK client |
| Q-6 | Qual is the exact behavior of the recording consent requirement? | CTO + CFO | respondido em 2026-12-12: `POST /v1/recordings` with `session_id`, `consent_recorded_at` cria call_recording; sem consentimento prévio retorna 422 `consent_not_registered`; `consent_recorded_at` preenchido somente quando consentimento registrado explicitamente; URL firmada de curta vida; gravação só começa após consentimento |

## 12. Riscos e dependências

1. **Token sem resource_id validado**: `platform_operator` creates token without validated resource_id (M1) constitutes risk of invalid record. Mitigação: RN-2 and bloqueio 403 `cross_tenant_denied` até resource_id validado.
2. **Idempotência quebrada**: reenvio duplica solicitação or lançamento. Mitigação: RN-3 and `already_processed` (409) na resposta.
3. **RLS não isolado**: ativo, token or session of a tenant visible for another. Mitigação: G-TENANT already consolidated (already consolidated) and teste T-9.
4. **PII em log ou evento**: metadata em claro em payloads. Mitigação: RN-5 and máscara automática, T-3/T-5.
5. **Grabación sin consentimento**: gravação sem consentimento explícito. Mitigação: RN-4 and bloqueio 422 `consent_not_registered` até consentimento registrado.

## 13. Fora de escopo do sistema

- (ver §13 do módulo original - itens não especificados neste upgrade).

## 14. Backlog

| ID | Épica | Tarefa | Dependência de gate |
|---|---|---|---|
| M65-1 | E6 ext. | Tabelas `call_session`, `call_participant`, `call_recording`, `call_token_issued` com RLS | G-TENANT, G-LK-TOKEN, G-LK-CROSS, G-LK-WEBHOOK, G-LK-REC, G-LK-TLS, G-LK-SECRETS, G-LK-PII, D-1 |
| M65-2 | E6 ext. | API `POST /v1/calls/token`, `GET /v1/calls/:id`, `GET /v1/calls`, `POST /v1/webhooks/livekit`, `POST /v1/recordings`, `POST /v1/calls/:id/end` with validação | M65-1 |
| M65-3 | E6 ext. | Consumo de eventos `call.token.issued.v1`, `call.started.v1`, `call.ended.v1`, `call.recording.started.v1`, `call.recording.completed.v1`, `call.webhook.received.v1` | M65-2, event-consumer |

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-1/RN-1/T-1:** `POST /v1/calls/token` with `kind`, `resource_id` cria call_token with ttl_seconds ≤ 600; sem `kind` ou `resource_id` retorna 400 `missing_fields`; `kind` só `intercom`, `assembly`, `support`, `on_call`; `resource_id` validado em transação; `ttl_seconds` ≤ 600; sem `kind` inválido retorna 400 `invalid_kind`.
- [ ] **US-2/RN-4/T-2:** `POST /v1/recordings` with `session_id`, `consent_recorded_at` cria call_recording; sem consentimento prévio retorna 422 `consent_not_registered`; `consent_recorded_at` preenchido somente quando consentimento registrado explicitamente; URL firmada de curta vida.
- [ ] **RN-3/T-3:** nenhum painel, log ou resposta L0 mostra payload MQTT, mensagem ou dado de residente — health, incidentes, flags e jobs carregam só metadados e códigos, com PII redigida.
- [ ] **RN-1/T-4:** `GET /v1/calls/:id` with call_session id retorna detail; sem id retorna 404 `call_not_found`; `GET /v1/calls` com filtros `kind`, `status`, `coproperty_id` filtra corretamente.
- [ ] **RN-4/T-5:** `POST /v1/webhooks/livekit` with firma SHA-256 válida aceita; sem firma ou firma inválida retorna 401 `invalid_signature`; escrita apenas se signature válida.
- [ ] **Cross-tenant / RLS regra C:** tabelas `call_session`, `call_participant`, `call_recording`, `call_token_issued` with `coproperty_id`, RLS `FORCE` fail-closed and toda policy nova `TO gestiaph_app` (nunca `TO public`); sem GUC de tenant, zero linhas. Call session, participant, recording and token issued of copropiedade A invisibles/inutilizables a partir de B por `coproperty_id`, `status` and `session_id`; unicidade `call_session (coproperty_id, kind, status)` when `status = 'active'` isola por tenant and country_code.
- [ ] **Cross-role (§3):** `platform_operator` emite token and ends call; `platform_support` vê checklist and não executa passos; `council_secretary` grava with consentimento; `residente` vê próprio onboarding (403 `forbiddenRole`, T-1), sem prejuízo da publicação de comunicação.
- [ ] **Seed demo es-CO:** sala demo de intercom portero → residente sem mídia real, sala de assembleia com consentimento registrado e retention até data futura, tokens com TTL ≤ 10 min, usuários dos três papéis L0 e textos em es-CO, sem payload em claro.
- [ ] **Verificação D20:** a cota ordinária continua sendo cargo do condomínio (D20); honorários de `revisor_fiscal`/`contador` ficam fora do app, sem retenção sobre pagamento de terceiro nor desvio do fundo para conta de terceiro.

> **Nota D21/D6:** contestação sobre a comunicação em tempo real entra pelo SAC, canal único residente↔condomínio e condomínio↔administradora (D21) — todo contato de saída do condomínio gera registro no SAC and voz é transcrita with áudio vinculado. Se houver aviso por WhatsApp (ex.: chamada aprovada), é só via Baileys pela abstração de canal do M74, with número da administradora, opt-in and fallback (D6), never pela API oficial and sem exposição de dados do contrato detalhados.

---