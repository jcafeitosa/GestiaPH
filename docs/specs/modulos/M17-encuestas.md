---
modulo: M17
estado: parcial
completude: 55
dono: INT
prioridade: P2
---

# M17 — Encuestas y votación ligera

> **Estado auditado (2026-12-12):** `parcial` · 55% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Backend real: 4 tabelas (0053), 8 rotas, eventos; telas/resultados incompletos. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> Estado de preparación: **bloqueado** (G-LEGAL-ASM y G-TENANT abiertos; disclaimer depende de Legal). Dueño: CEO (D-1 a D-9, Q-1, Q-2, Q-8); asesor legal (Q-3 a Q-7); CTO (Q-9).
> Estado de evidencia: **parcial** (backend implementado: reglas, store, handlers, tablas `poll`/`poll_option`/`poll_vote`/`poll_ballot`, rutas `/v1/polls*` incluida la exportación, y eventos `poll.poll.published.v1` / `poll.poll.closed.v1` en el event store; sin contratos, sin UI web, sin aviso por M6 ni recordatorio 24 h). Detalle en §9.
> Jurisdicción: **CO**. Locale `es-CO`, zona horaria `America/Bogota`.
> Fuente de producto: [modulo-encuestas-votacion-ligera.md](../../product/modulo-encuestas-votacion-ligera.md) (estado draft).

## 1. Escopo

M17 permite a administración y consejo consultar a residentes y copropietarios mediante sondeos y votaciones simples fuera de asamblea. Cubre creación, publicación, voto único por unidad, cierre por fecha y resultados agregados.

Límite de efecto: quórum legal, acta y decisiones de asamblea pertenecen a M10 (ver sección 14, D-6). M17 no sustituye a M10 y no produce efectos de asamblea. Referencia: [M10-asambleas.md](M10-asambleas.md).

Motivación: DPT-12 asigna «Encuestas sin quórum legal» a M17 ([departamento-gobierno-asambleas.md](../../product/departamento-gobierno-asambleas.md)); el playbook de crisis usa M17 para encuesta post-crisis ([playbook-comunicacion-crisis-ph.md:25,71](../../ops/playbook-comunicacion-crisis-ph.md)).

## 2. Bloqueos

| ID | Bloqueo | Estado | Dono | Efeito em M17 |
| --- | --- | --- | --- | --- |
| G-LEGAL-ASM | Fronteira com asamblea; copy «no vinculante»; proibido «votación oficial asamblea» | `abierto` (D-O3 §3; `en progreso` em critico-consolidado.md:29,132 vs `abierto` em :84,111) | Legal + CPO | Bloqueia GA e publicação de copy |
| G-TENANT | Isolamento de tenant e RLS em novas tablas | `abierto` (D-O3 §3; `en progreso` em critico-consolidado.md:21; 127 vs `abierto` em :327) | CTO | Bloqueia modelo de dados |
| G-LEGAL-COMMS-HORARIO | Horário de push/recordatorio além de cobrança (Ley 2300) | `abierto` (critico-consolidado.md:77) | Legal | Bloqueia recordatorio 24 h |
| G-COMMS-PLATFORM | Plataforma de comunicações (ADR-020) | `propuesto` (critico-consolidado.md:75) | CTO | Bloqueia envio por M6 |
| G-COMMS-RETENCION | Retenção de mensagens/eventos | `abierto` (critico-consolidado.md:78) | Legal + CTO | Bloqueia retenção de respostas |
| G-LEGAL-OPS | Revisão de texto de crise (CR-04/CR-05) | `abierto` (critico-consolidado.md:43) | Legal + CPO | Bloqueia encuesta post-crisis |
| G-LEGAL-MKT | Copy de marketing sobre votación (honestidad vs ConjuntosApp) | `abierto` (D-O3 §3; `en progreso` em critico-consolidado.md:27,129 vs `abierto` em :82,110) | CMO + Legal ext. | Bloqueia promessa comercial |

Ver também [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) e [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md).

## 3. Atores, permissões e matriz de partes

| Papel (code id) | Ação permitida em M17 | Observação |
| --- | --- | --- |
| `admin_ph` | Criar, publicar, cerrar, exportar | Produto: fluxo admin ([product](../../product/modulo-encuestas-votacion-ligera.md)) |
| `presidente_consejo` | Criar, publicar, ver resultados | Conforme personas RBAC; ver Q-8 |
| `consejero` | Votar; ver resultados | Conforme [personas-consejo-roles-rbac.md:19](../../product/personas-consejo-roles-rbac.md) «voto M10/M17»; ver D-3 |
| `secretario_consejo`, `tesorero_consejo` | Ver resultados | Lectura |
| `copropietario` | Votar (unidad) | Voto único por unidad (CO default) |
| `residente` | Votar si política lo permite | Política por encuesta; ver Q-2 |
| `revisor_fiscal`, `porteria`, `staff` | Sem acesso | Não listados no produto |
| `platform_operator`, `director` | Sem acesso ao conteúdo de tenant | Suporte apenas via fluxo de auditoria |

Papéis reais: [roles.ts:6-19](../../../apps/api/src/auth/roles.ts).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Copropietario | opinar com voto único por unidad | votar e ver resultado agregado | um voto por unidad (CO) | resultado agregado | voto de encuesta | — | PQRS/SAC sobre resultado |
| Residente | ser ouvido | votar se política da encuesta permite (Q-2) | — | resultado agregado | voto se habilitado | — | PQRS/SAC |
| Admin_ph | consultar sem asamblea | criar, publicar, cerrar, exportar | encuesta não substitui M10 nem produz efeito de asamblea (D-6) | respostas agregadas | criação e fechamento | — | — |
| Presidente_consejo | consultar governança | criar, publicar, ver resultados | idem limite M10 | agregado | criação | — | — |
| Consejo (consejero/secretario/tesorero) | acompanhar consulta | votar (consejero), ver resultados | não transformar encuesta em decisão legal | agregado | voto próprio | — | apontar uso indevido |
| Revisor_fiscal/portería/staff | — | sem acesso | — | nada | — | — | — |
| Director/platform_operator | — | sem acesso ao conteúdo de tenant | suporte só via auditoria, break-glass leitura (D16) | nada de tenant | — | — | — |
| Plataforma (GestiaPH) | voto único íntegro | — | resultado só agregado, sem voto nominal exposto | métricas de participação | — | custo da operação | — |

## 4. Requisitos de usuário e regras

### 4.1 Historias de usuario

| ID | Historia | Crit. |
| --- | --- | --- |
| US-1 | Como admin, quiero crear un sondeo con opciones y fechas de apertura/cierre para consultar a la copropiedad. | RN-1, RN-2 |
| US-2 | Como copropietario, quiero votar una vez por mi unidad antes del cierre. | RN-3, RN-4 |
| US-3 | Como consejero, quiero ver el resultado agregado tras el cierre. | RN-5 |
| US-4 | Como admin, quiero exportar el resultado (PDF/CSV) sin datos personales. | RN-6 |
| US-5 | Como residente, quiero recibir aviso de la encuesta por los canales de la plataforma (push/in-app/email vía M6/M74; WhatsApp solo por Baileys no oficial, D6, nunca API oficial). | RN-7 |

### 4.2 Reglas de negocio

| ID | Regra | Fonte |
| --- | --- | --- |
| RN-1 | Tipos: sondeo, votación simple, votación múltiple (límite configurable), escala Likert 1–5 agregada. | [product](../../product/modulo-encuestas-votacion-ligera.md) |
| RN-2 | `opens_at` y `closes_at` en `America/Bogota`; cierre automático por fecha y cierre manual por admin. | product |
| RN-3 | Voto único por unidad (`one_vote_per_unit`, default CO PH); política configurable por encuesta. | product; D-3 |
| RN-4 | Cambio de voto hasta el cierre solo si `allow_change: true`. Por defecto no. | product; D-4 |
| RN-5 | Resultado visible tras cierre (o en vivo según config); nunca presentado como resultado de asamblea. | product; G-LEGAL-ASM |
| RN-6 | Exportación sin PII; modo anónimo no registra voto individual en auditoría. | product; Q-6 |
| RN-7 | Recordatorio y push pasan por M6 y por horario (ver §8). | ADR-020 |
| RN-8 | Disclaimer «no vinculante» obligatorio en toda encuesta. Texto exacto: `[PENDENTE-ASESOR]`. | G-LEGAL-ASM |

## 5. Modelo de datos (planeado)

Tablas implementadas en [schema.ts:1102-1199](../../../apps/api/src/db/schema.ts) (`poll`, `poll_option`, `poll_vote`, `poll_ballot`) y en la migración [0053_m17_polls.sql](../../../apps/api/db/migrations/0053_m17_polls.sql) (número asignado por CTO, 71 líneas). Las cuatro tienen RLS forzada por `coproperty_id` ([0001_tenant_rls.sql](../../../apps/api/db/migrations/0001_tenant_rls.sql)). `jurisdiction_rule` **no existe**.

| Tabla | Estado | Campos (código) | Notas |
| --- | --- | --- | --- |
| `poll` | implementada | `id`, `coproperty_id`, `title`, `kind`, `status`, `opens_at`, `closes_at`, `disclaimer_key`, `one_vote_per_unit`, `allow_change`, `anonymous`, `max_choices`, `allow_residents`, `live_results`, `created_by`, `created_at`, `published_at`, `closed_at` | `status` ∈ `draft`/`published`/`closed` (schema.ts:1126). Sin `country_code` (planeado, no hecho). `one_vote_per_unit` se guarda pero no lo lee la regla (ver §9). |
| `poll_option` | implementada | `id`, `coproperty_id`, `poll_id`, `label`, `position` | `UNIQUE(poll_id, position)` |
| `poll_vote` | implementada (recibo) | `id`, `coproperty_id`, `poll_id`, `unit_id`, `voter_person_id` (nullable), `submitted_at` | `UNIQUE(poll_id, unit_id)` (schema.ts:1171). Ya no guarda `option_ids` (schema.ts:1157-1177). |
| `poll_ballot` | implementada (papeleta) | `id`, `coproperty_id`, `poll_id`, `receipt_id` (nullable, sin FK), `option_ids` (`uuid[]`) | Sin unidad ni marca de tiempo. Índice `poll_ballot_poll_idx`. Schema.ts:1181-1199. |
| `jurisdiction_rule` | planeada | — | Regla legal como dato; sin constante de país en código |

**Separación recibo / papeleta (implementada).**
- `poll_vote` es el **recibo**: `unit_id`, `voter_person_id` (nullable), `submitted_at`. Prueba que la unidad votó y cuándo. No guarda opciones.
- `poll_ballot` guarda solo `option_ids`, sin `unit_id` ni marca de tiempo.
- Voto no anónimo: la papeleta conserva `receipt_id` apuntando al recibo, y así un cambio de voto reemplaza la papeleta existente.
- Voto anónimo: `voter_person_id` queda en null y `receipt_id` en null. La papeleta no tiene a qué volver, por lo que no puede vincularse a la unidad.
- Estado en código: `castVote` ([store.ts:250-336](../../../apps/api/src/modules/polls/store.ts)) inserta el recibo en [store.ts:314-325](../../../apps/api/src/modules/polls/store.ts) con `ON CONFLICT DO NOTHING` y la papeleta en [store.ts:328-333](../../../apps/api/src/modules/polls/store.ts), con `receiptId: row.anonymous ? null : receipt.id`.
- Cambio de voto ([store.ts:298-312](../../../apps/api/src/modules/polls/store.ts)): actualiza `submitted_at` del recibo y `option_ids` de la papeleta ligada.

Nota: el borrador de producto usa `PollResponse` (`poll_id`, `voter_person_id?`, `unit_id`, `option_ids`, `submitted_at`) — diferente de `poll_vote` aquí. Ver D-2.

## 6. API (planeada)

Rutas implementadas en [app.ts:276-283](../../../apps/api/src/app.ts) (8 rutas), handlers en [handlers.ts](../../../apps/api/src/modules/polls/handlers.ts). Roles según constantes en [poll-rules.ts:33-45](../../../apps/api/src/modules/polls/poll-rules.ts).

| Método | Ruta | Rol (código) | Nota |
| --- | --- | --- | --- |
| POST | `/v1/polls` | `POLL_MANAGE_ROLES`: admin_ph, presidente_consejo (handlers.ts:75) | crea borrador con opciones y disclaimer (handlers.ts:72-82) |
| GET | `/v1/polls` | gestores, consejo, votantes (handlers.ts:87) | votantes no ven borradores (handlers.ts:92-94) |
| GET | `/v1/polls/:id` | igual que la lista (handlers.ts:141) | borrador oculto a no gestores (handlers.ts:147) |
| POST | `/v1/polls/:id/publish` | admin_ph, presidente_consejo (handlers.ts:115) | transición draft → published; agrega `poll.poll.published.v1` al event store (store.ts:181-193); aviso por M6 **no implementado** |
| POST | `/v1/polls/:id/votes` | copropietario; residente solo si `allow_residents` (poll-rules.ts:71-74) | voto único por unidad activa; la unidad se resuelve por membresía y rol (ver §5 y abajo); `changed` si reemplaza (handlers.ts:135) |
| POST | `/v1/polls/:id/close` | **solo admin_ph** (`POLL_CLOSE_ROLES`, poll-rules.ts:43; handlers.ts:117) | cierre manual; agrega `poll.poll.closed.v1` al event store con conteo de respondientes (store.ts:181-193) |
| GET | `/v1/polls/:id/results` | consejo y admin (handlers.ts:154) | solo agregado; no visible antes de cierre salvo `live_results`; supresión por respondientes y fusión de opciones pequeñas (poll-rules.ts:225-257) |
| GET | `/v1/polls/:id/export` | **solo admin_ph** (`POLL_EXPORT_ROLES`, poll-rules.ts:45; handlers.ts:161-176) | CSV de agregados solo tras cierre (store.ts:367-383; 409 `pollNotClosed` antes); sin unidad ni persona; `Content-Type: text/csv` |

Elegibilidad de unidad para votar (store.ts:220-243, `resolveUnit`; consulta de membresías en store.ts:262-272): se usan las membresías activas (`valid_to` null) del votante. Una unidad cuenta solo si `unitVotable` (poll-rules.ts:196-204) combina el rol de membresía (`copropietario` o `residente`) con el rol de contexto. Si hay más de una unidad elegible y el cliente no indica `unitId`, responde `unitRequired` (store.ts:241).

Escrituras de voto no mueven dinero, por lo que `Idempotency-Key` no es obligatorio; se recomienda para reintentos de red. Decisión en Q-9.

## 7. Eventos

Publicación y cierre se registran en el event store dentro de la misma transacción del cambio de estado ([store.ts:155-196](../../../apps/api/src/modules/polls/store.ts), `appendEvents` en store.ts:181-193). Los nombres siguen el patrón `<context>.<aggregate>.<fact>.v<n>` de ADR-020 ([ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md), [spec](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md)); las constantes están en store.ts:27-28. Los payloads llevan solo identificadores y conteos, nunca datos de voto. La entrega por outbox a consumidores es pendiente (G-COMMS-PLATFORM).

| Evento | Productor | Consumidor | Estado |
| --- | --- | --- | --- |
| `poll.poll.published.v1` | M17 (store.ts:27) | M6 (push), M14 | implementado en event store; entrega a consumidores pendiente |
| `poll.poll.closed.v1` | M17 (store.ts:28) | M6, M34 (log sin voto individual) | implementado en event store; entrega a consumidores pendiente |
| `poll.results.published.v1` | M17 | M32 (transparencia, solo agregado; Q-6) | planeado, sin código |

## 8. Requisitos no funcionales

### 8.1 Específico de Colombia (CO)

- Ley 675 (asamblea y quórum): fuera de M17; regla en `jurisdiction_rule`, `[PENDENTE-ASESOR]`.
- Ley 2300 (horario de contacto): recordatorio 24 h antes de cierre sujeto a horario; ver G-LEGAL-COMMS-HORARIO y Q-4.
- Ley 1581 (datos personales): voto y `voter_person_id` son datos personales; retención y base legal `[PENDENTE-ASESOR]`; Q-5.
- `America/Bogota`, locale `es-CO`, moneda no aplica.
- Retención de encuestas y respuestas: `[PENDENTE-ASESOR]`.

### 8.2 Reaproveitable (cualquier país LATAM; Brasil fora do sistema, D-O1)

- Modelo de encuesta, opciones, voto único por unidad, cierre por fecha, resultado agregado.
- Reglas de horario, disclaimer y retención como `jurisdiction_rule` por `country_code`.
- Sin constante de país en el código propuesto.

### 8.3 Generales

- Auditoría de publicación, cierre y exportación.
- Tenant por `coproperty_id` en todas las tablas.
- Resultados agregados con mínimo de respuestas: `[PENDENTE-ASESOR]`.

## 9. Estado real (evidencia)

Verificado leyendo los archivos (líneas al 2026-12-10).

| Elemento | Evidencia (archivo:líneas) | Estado |
| --- | --- | --- |
| Rutas `/v1/polls*` (8 rutas, incluida export) | [app.ts:276-283](../../../apps/api/src/app.ts) | implementado |
| Reglas puras: tipos, estados, validación, política de voto, agregado, CSV | [poll-rules.ts:5-269](../../../apps/api/src/modules/polls/poll-rules.ts) | implementado |
| Constante de supresión (3) y disclaimer provisional | [poll-rules.ts:21](../../../apps/api/src/modules/polls/poll-rules.ts), [poll-rules.ts:28-30](../../../apps/api/src/modules/polls/poll-rules.ts) | provisional |
| Validación de anónimo (fuerza sin cambio y sin resultados en vivo, por rechazo) | [poll-rules.ts:95-99](../../../apps/api/src/modules/polls/poll-rules.ts); mensaje [handlers.ts:35-38](../../../apps/api/src/modules/polls/handlers.ts) | implementado |
| Roles por acción (gestión, resultados, voto, cierre, export) | [poll-rules.ts:33-45](../../../apps/api/src/modules/polls/poll-rules.ts); [handlers.ts:75, 87, 115, 117, 141, 154, 165](../../../apps/api/src/modules/polls/handlers.ts) | implementado |
| Store con `withTenantContext`; transiciones con lock; voto solo en unidad elegible del votante | [store.ts:155-204](../../../apps/api/src/modules/polls/store.ts) (transiciones y eventos); [store.ts:220-243](../../../apps/api/src/modules/polls/store.ts) (unidad) | implementado |
| Voto, recibo y papeleta | [store.ts:250-336](../../../apps/api/src/modules/polls/store.ts) | implementado |
| Agregado de resultados y supresión | [store.ts:339-362](../../../apps/api/src/modules/polls/store.ts); [poll-rules.ts:225-257](../../../apps/api/src/modules/polls/poll-rules.ts) | implementado |
| Export CSV de agregados | [store.ts:364-383](../../../apps/api/src/modules/polls/store.ts); [poll-rules.ts:259-268](../../../apps/api/src/modules/polls/poll-rules.ts); [handlers.ts:161-176](../../../apps/api/src/modules/polls/handlers.ts) | implementado |
| Handlers HTTP y mensajes es-CO | [handlers.ts:27-176](../../../apps/api/src/modules/polls/handlers.ts) | implementado |
| Eventos `poll.poll.published.v1` / `poll.poll.closed.v1` en event store | [store.ts:27-28](../../../apps/api/src/modules/polls/store.ts), [store.ts:181-193](../../../apps/api/src/modules/polls/store.ts) | implementado (sin outbox ni consumidores) |
| Tablas `poll`, `poll_option`, `poll_vote`, `poll_ballot` | [schema.ts:1102-1199](../../../apps/api/src/db/schema.ts) | implementado |
| Migración | [0053_m17_polls.sql:1-71](../../../apps/api/db/migrations/0053_m17_polls.sql) | implementado |
| Tests | [poll-rules.test.ts](../../../apps/api/src/modules/polls/poll-rules.test.ts), [polls-http.test.ts](../../../apps/api/src/modules/polls/polls-http.test.ts), [polls-rls.test.ts](../../../apps/api/src/modules/polls/polls-rls.test.ts) (RLS requiere Postgres; `skipIf`) | implementado |
| Contratos | sin resultados en `packages/contracts/src` | no implementado |
| UI web `/encuestas` (votar, crear/publicar/cerrar, resultados por rol) | `apps/web/src/features/encuestas/` | implementado (2026-12-12, frente Onda 1) |
| Votación de aprobaciones | [governance/store.ts:71](../../../apps/api/src/modules/governance/store.ts) `castApprovalVote` (M36, con identidad y registro propio) | fuera de M17 |

**Gaps verificados en el código (no cubiertos por la spec):**
- `consejero` figura como votante en §3, pero `POLL_VOTE_ROLES` solo incluye `copropietario` y `residente` (poll-rules.ts:41). Divergencia abierta con D-3.
- `one_vote_per_unit` se guarda (poll-rules.ts:101; store.ts:102; schema.ts:1113) pero `decideVote` (poll-rules.ts:167-180) no lo consulta; la unicidad por unidad es fija (schema.ts:1169).
- Estado efectivo: el `status` queda `published` después de `closes_at`; el cierre efectivo se calcula en lectura (poll-rules.ts:186-189; store.ts:81, 371) sin job. El cierre manual usa el `status` almacenado (store.ts:164), así que cerrar después del plazo sí persiste `closed` y emite el evento.
- Supresión: el umbral se aplica a respondientes (ballots), no a selecciones (poll-rules.ts:212, 240). Con menos de 3 respondientes se ocultan todos los conteos (poll-rules.ts:240). Con 3 o más, cada opción con menos de 3 votos se agrupa en «Otras (agregado)» solo si ese residual suma al menos 3; si no, se ocultan todos los conteos (poll-rules.ts:242-255; etiqueta en store.ts:378).
- Limitación conocida: en un voto no anónimo la papeleta enlaza con el recibo y, por tanto, con la unidad. Es intencional para permitir el cambio de voto; no aplica a encuestas anónimas.

**Pendiente:**
1. ~~UI web~~ hecho 2026-12-12: `/encuestas` con voto por unidad, gestión (admin/presidente), cierre (admin) y resultados agregados (roles de resultados); seed demo `seed/modules/polls.ts` (1 sondeo publicado por copropiedad demo, sin votos). Pendiente: export CSV en UI y aviso M74 al publicar.
2. Aviso de publicación por M6 y [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) (G-COMMS-PLATFORM); el evento ya se registra, falta su entrega.
3. Recordatorio 24 h con ventana de horario de Ley 2300 (Q-4, G-LEGAL-COMMS-HORARIO).
4. Retención de votos y resultados (Q-5, G-COMMS-RETENCION).
5. Paquete de contratos en `packages/contracts` (M17-4).
6. Auditoría de publicación, cierre y exportación más allá del event store (§8.3).

## 10. Pruebas (planeadas)

| ID | Prueba | US/RN | Defecto plausible |
| --- | --- | --- | --- |
| T-1 | Dos votos de la misma unidad | US-2, RN-3 | doble voto por unidad |
| T-2 | Voto después de `closes_at` | RN-2 | voto tardío aceptado |
| T-3 | Cambio de voto con `allow_change=false` | RN-4 | cambio no permitido aceptado |
| T-4 | Resultado en modo anónimo sin `unit_id` por opción | RN-6 | filtrado de voto individual |
| T-5 | Export sin PII | US-4, RN-6 | exposición de identidad |
| T-6 | Recordatorio fuera de horario se agenda | RN-7 | envío fuera de franja |
| T-7 | Encuesta sin disclaimer no publica | RN-8 | ausencia de copy legal |
| T-8 | Aislamiento por `coproperty_id` | §5 | fuga entre conjuntos |

## 11. Debate (equipo completo, simulado)

### Decisiones registradas (2026-12-10)

Todas revocables por el CEO. Estado de implementación según el código al 2026-12-10.

- Un voto por unidad. `[DECIDIDO-CEO 2026-12-10, revogável]`. Implementado para `poll_vote` (schema.ts:1169) con el `ON CONFLICT` de store.ts:323 y `alreadyVoted` (store.ts:325); la bandera `one_vote_per_unit` aún no gobierna la regla (§9).
- Cambio de voto desactivado por defecto. `[DECIDIDO-CEO 2026-12-10, revogável]`. Implementado: `allow_change=false` por defecto (poll-rules.ts:98) y `alreadyVoted` cuando no se permite (poll-rules.ts:171).
- Anónimo fuerza: sin cambio de voto y sin resultados en vivo. `[DECIDIDO-CEO 2026-12-10, revogável]`. Implementado por rechazo: crear una encuesta anónima con `allowChange` o `liveResults` responde `anonymousIncompatible` (poll-rules.ts:95-99; handlers.ts:35-38). Además, el recibo anónimo no tiene `voter_person_id` y la papeleta no tiene `receipt_id` (store.ts:320, 331).
- Resultados solo agregados tras el cierre; supresión por debajo de 3 respondientes y fusión de opciones pequeñas. `[DECIDIDO-CEO 2026-12-10, revogável]`, umbral provisional. Implementado: supresión por respondientes (poll-rules.ts:240) y fusión en «Otras (agregado)» (poll-rules.ts:242-255).
- Texto de disclaimer provisional. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. Implementado como placeholder (poll-rules.ts:28-30).
- Cierre solo por `admin_ph`. `[DECIDIDO-CEO 2026-12-10, revogável]`. Implementado: `POLL_CLOSE_ROLES = [ADMIN_PH]` (poll-rules.ts:43) y chequeo en handlers.ts:117. Publicar y crear siguen en `POLL_MANAGE_ROLES` (poll-rules.ts:33).
- Estado efectivo derivado de `closes_at`, sin job. `[DECIDIDO-CEO 2026-12-10, revogável]`. Implementado en lectura (poll-rules.ts:186-189; store.ts:81).

Recibo y papeleta separados (§5) están implementados en `poll_vote` y `poll_ballot`, pero no están marcados como decisión en esta sección.

### Decisões pendentes (D-n) — índice da fila de 2026-12-10

Índice gerado a partir de [fila-decisoes-2026-12-10.tsv](../../archive/2026-12/programa/fila-decisoes-2026-12-10.tsv). Estado de todas: `pendente` (a fila não registra estado; a resposta, quando houver, vai para a linha correspondente). Mantém os IDs `D-n` já citados no texto da spec.

| D-n | Decisão | Dono (fila) | Estado |
| --- | --- | --- | --- |
| D-2 | Definir modelo de voto: poll_vote da spec ou PollResponse com voter_person_id | CEO | `pendente CEO` |
| D-3 | Definir se o voto é por unidade ou por pessoa, com RBAC para consejero | CEO | `pendente CEO` |
| D-4 | Decidir se o voto pode ser trocado (allow_change) | CEO | `pendente CEO` |
| D-5 | Confirmar fase do módulo: P2 do catálogo ou P1 do produto | CEO | `pendente CEO` |
| D-6 | Confirmar que quórum, acta e asamblea virtual ficam fora de M17 | CEO | `pendente CEO` |
| D-7 | Confirmar que firma electrónica de resultados fica fora de M17 | CEO | `pendente CEO` |
| D-8 | Confirmar que CSAT de SAC fica fora de M17 | CEO | `pendente CEO` |
| D-9 | Confirmar que pagos ou cobro ficam fora de M17 | CEO | `pendente CEO` |

Debate simulado; no es decisión del CEO.

| Papel | Posición | Impacto |
| --- | --- | --- |
| CEO | Confirmar ID M17 y alcance P1; ver Q-1 | alto |
| CTO | `poll` y `poll_vote` con RLS; outbox ADR-020; G-TENANT primero | alto |
| SD | Tabla `jurisdiction_rule`; sin constante de país | medio |
| SA | Separar encuesta de M10; sin verificación de identidad fuerte, no hay quórum | alto |
| DP | `voter_person_id` = dato personal; minimizar; Q-5 | alto |
| CPO | Fases P1 (sondeo, simple, push) y P2 (anónimo, export); catalog dice P2 — D-5 | alto |
| CFO | Sin impacto: no hay cobro ni flujo financiero en M17 | sin impacto (sin flujo monetario) |
| COO | Recordatorio y cierre operativo; admin como único operador | medio |
| CMO | Copy prohibida «votación oficial»; G-LEGAL-MKT | medio |
| CHRO | Sin impacto: no hay datos de empleados ni RR.HH. en M17 | sin impacto (sin datos laborales) |
| CCO | Sin impacto: no es canal comercial ni precio | sin impacto (sin oferta comercial) |
| CCS | Sin impacto: encuesta CSAT de SAC es M33, no M17 | sin impacto (fuera de escopo) |
| CSO | Anonimato y publicación en M32 sin PII; amenaza de presión de voto | medio |
| Legal | Disclaimer, fronteira con asamblea, Ley 2300, Ley 1581; ver Q-3, Q-4, Q-5 | alto |
| Crítico | Votación sin identidad fuerte se confunde con asamblea → falsa seguridad (debate-legal.md:94-115) | alto |

Consenso: M17 nunca emite efecto de asamblea; ningún copy usa «oficial», «legal» o «asamblea».

Conflictos de fuente (D-n):

- D-1: ID M17 — encuestas (catálogo:54 e product) vs operação multi-sede (catálogo:261-269; [modulo-operacion-multi-sede.md](../../product/modulo-operacion-multi-sede.md)). Resolvido por D-O3 §5: catálogo:54 mantém M17 para encuestas; multi-sede perde o ID (novo ID livre por LotFontes). Q-1 fica como confirmação do CEO.
- D-2: modelo de voto — `poll_vote` (spec) vs `PollResponse` (product) con `voter_person_id`. `pendente CEO`.
- D-3: unidad vs persona — product default por unidad; RBAC da voto a `consejero`. `pendente CEO`.
- D-4: cambio de voto — product `allow_change: true`; spec rechaza segundo voto. `pendente CEO`.
- D-5: fase — catálogo P2 vs product P1 (sondeo + simple). `pendente CEO`.
- D-6: Quórum legal, acta, mayorías y asamblea virtual fuera de M17 (M10, M36; dueño CEO). `pendente CEO`.
- D-7: Firma electrónica de resultados fuera de M17 (G-LEGAL-ESIGN, M36; dueño CEO). `pendente CEO`.
- D-8: CSAT de SAC fuera de M17 (M33; dueño CEO). `pendente CEO`.
- D-9: Pagos o cobro fuera de M17 (M8, M9; dueño CEO). `pendente CEO`.

## 12. Perguntas (Q-n) con dueño

| ID | Pregunta | Dueño |
| --- | --- | --- |
| Q-1 | ¿M17 es encuestas o operación multi-sede? | CEO |
| Q-2 | ¿Residente puede votar, o solo copropietario? | CEO + asesor |
| Q-3 | Texto exacto del disclaimer «no vinculante» | asesor legal (G-LEGAL-ASM) |
| Q-4 | Franjas de contacto para recordatorio 24 h | asesor (Ley 2300; G-LEGAL-COMMS-HORARIO) |
| Q-5 | Retención de votos y resultados; base legal Ley 1581 | asesor |
| Q-6 | Anonimato y publicación agregada en M32 | asesor + CSO |
| Q-7 | Estado de G-LEGAL-ASM: resolvido por D-O3 §3 → `abierto` | Legal + CPO |
| Q-8 | ¿`presidente_consejo` crea encuestas, o solo admin? | CEO |
| Q-9 | ¿`Idempotency-Key` en votos? | CTO |

## 13. Riesgos (máx. 5)

1. Encuesta confundida con asamblea; falsa seguridad (G-LEGAL-ASM).
2. Voto sin identidad fuerte usado como decisión de copropiedad.
3. Dependencia de M1 (unidad/persona) y M2 (roles) no listos.
4. Push y recordatorio fuera de franja (Ley 2300) sin decisión legal.
5. Fuga de tenant por RLS no provisionado (G-TENANT).

## 14. Fuera de escopo

- Quórum, acta, mayorías y asamblea virtual (M10, M36): D-6.
- Firma electrónica de resultados (G-LEGAL-ESIGN, M36): D-7.
- CSAT de SAC (M33): D-8.
- Pagos o cobro (M8, M9): D-9.

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-8): encuesta/voto/resultado de outra copropiedad não são listáveis nem votáveis; regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `poll`/`poll_option`/`poll_vote`/`poll_ballot`.
- [ ] Cross-role 403: residente/copropietario não cria, publica, fecha nem exporta encuesta; só `admin_ph`/consejo nos seus fluxos (US-1/US-3/US-4), demais 403 `forbidden_role`.
- [ ] US-1/RN-1/RN-2: sondeo/votação simples/múltipla/Likert 1–5 com `opens_at`/`closes_at` em `America/Bogota`; fechamento automático por data e manual por admin.
- [ ] US-2/RN-3/T-1,T-2: um voto por unidad antes do fechamento; segundo voto da mesma unidad e voto após `closes_at` são recusados.
- [ ] RN-4/T-3: mudança de voto só com `allow_change=true`; com `false` (padrão) a troca é recusada sem alterar o voto original.
- [ ] US-3/RN-5: resultado agregado visível após fechamento (ou ao vivo se configurado), nunca apresentado como resultado de assembleia nem com efeito de quórum/acta de M10 (RN-16 de M10).
- [ ] US-4/RN-6/T-4,T-5: export PDF/CSV sem PII; modo anônimo não registra voto individual em auditoria nem `unit_id` por opção no resultado.
- [ ] RN-8/T-7: encuesta sem disclaimer «no vinculante» não publica; nenhum copy usa «oficial»/«legal»/«asamblea» para o sondeo.
- [ ] US-5/RN-7/T-6 + D6/D21: aviso/recordatorio via M6/M74 dentro do horário (fora de franja agenda); WhatsApp, se houver, só Baileys não oficial com opt-in e fallback — nunca canal/API oficial; dúvidas e contestação pelo SAC único.
- [ ] Seed demo es-CO: sondeo «Horario de la piscina», votação simples sobre uso del salón social e Likert de satisfacción con la administración, com votos por unidad e resultado agregado em conjunto fictício de Medellín; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

| ID | Item | Estado |
| --- | --- | --- |
| M17-1 | Resolver D-1 y Q-1 (ID del módulo) | bloqueado |
| M17-2 | Disclaimer y copy con Legal (Q-3, G-LEGAL-ASM) | bloqueado |
| M17-3 | Modelo `poll`/`poll_option`/`poll_vote`/`poll_ballot` con RLS (G-TENANT) | implementado en código (0053); G-TENANT sigue abierto |
| M17-4 | Rutas de §6 con contratos en `packages/contracts` | pendiente |
| M17-5 | Evento `poll.*` vía ADR-020: registro en event store hecho; outbox y entrega (G-COMMS-PLATFORM) | parcial |
| M17-6 | Pruebas T-1 a T-8 | pronto tras M17-3 |
