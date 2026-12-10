# M17 — Encuestas y votación ligera

> Estado de preparación: **bloqueado** (G-LEGAL-ASM y G-TENANT abiertos; disclaimer depende de Legal). Dueño: CEO (D-1 a D-9, Q-1, Q-2, Q-8); asesor legal (Q-3 a Q-7); CTO (Q-9).
> Estado de evidencia: **spec-only** (no hay rutas, tablas, contratos ni UI de encuesta en el repositorio).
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

Ver também [critico-consolidado.md](../../programa/critico-consolidado.md) e [catalogo-modulos.md](../../programa/catalogo-modulos.md).

## 3. Atores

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

## 4. Requisitos de usuário e regras

### 4.1 Historias de usuario

| ID | Historia | Crit. |
| --- | --- | --- |
| US-1 | Como admin, quiero crear un sondeo con opciones y fechas de apertura/cierre para consultar a la copropiedad. | RN-1, RN-2 |
| US-2 | Como copropietario, quiero votar una vez por mi unidad antes del cierre. | RN-3, RN-4 |
| US-3 | Como consejero, quiero ver el resultado agregado tras el cierre. | RN-5 |
| US-4 | Como admin, quiero exportar el resultado (PDF/CSV) sin datos personales. | RN-6 |
| US-5 | Como residente, quiero recibir aviso de la encuesta por canal oficial. | RN-7 |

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

Todas las tablas son **planeadas**; no existen en `apps/api/src/db/schema.ts` (tablas de tenant, auth, directorio y eventos sí existen; ver `data-model.md`). RLS: `coproperty_id` según [0001_tenant_rls.sql](../../../apps/api/db/migrations/0001_tenant_rls.sql).

| Tabla | Campos clave | Notas |
| --- | --- | --- |
| `poll` | `id`, `coproperty_id`, `country_code`, `kind`, `title`, `disclaimer_key`, `opens_at`, `closes_at`, `status`, `anonymity_mode`, `one_vote_per_unit`, `allow_change` | `country_code` por regla de jurisdicción |
| `poll_option` | `id`, `poll_id`, `label`, `position` | |
| `poll_vote` | `id`, `poll_id`, `unit_id`, `voter_person_id`, `option_ids`, `submitted_at` | `UNIQUE(poll_id, unit_id)` si política por unidad; ver D-2 |
| `jurisdiction_rule` | `country_code`, `rule_key`, `value`, `source_ref` | Regla legal como dado; sin constante de país en código |

Nota: el borrador de producto usa `PollResponse` (`poll_id`, `voter_person_id?`, `unit_id`, `option_ids`, `submitted_at`) — diferente de `poll_vote` aquí. Ver D-2.

## 6. API (planeada)

Ninguna ruta existe hoy ([app.ts](../../../apps/api/src/app.ts)). Rutas propuestas:

| Método | Ruta | Rol | Nota |
| --- | --- | --- | --- |
| POST | `/v1/polls` | admin_ph, presidente_consejo | crea borrador |
| POST | `/v1/polls/:id/publish` | admin_ph, presidente_consejo | publica y encola aviso (M6) |
| POST | `/v1/polls/:id/votes` | copropietario, residente (según política) | voto único por unidad |
| POST | `/v1/polls/:id/close` | admin_ph | cierre manual |
| GET | `/v1/polls/:id/results` | consejo | agregado; sin PII en modo anónimo |
| GET | `/v1/polls/:id/export` | admin_ph | PDF/CSV sin PII |

Escrituras de voto no mueven dinero, por lo que `Idempotency-Key` no es obligatorio; se recomienda para reintentos de red. Decisión en Q-9.

## 7. Eventos (planeados)

Vía plataforma de comunicaciones ([ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md), [spec](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md)), outbox.

| Evento | Productor | Consumidor |
| --- | --- | --- |
| `poll.published.v1` | M17 | M6 (push), M14 |
| `poll.closed.v1` | M17 | M6, M34 (log sin voto individual) |
| `poll.results.published.v1` | M17 | M32 (transparencia, solo agregado; Q-6) |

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

| Elemento | Evidencia | Estado |
| --- | --- | --- |
| Rutas `poll`/`encuesta` | ausentes en [app.ts](../../../apps/api/src/app.ts) | spec-only |
| Tablas | ausentes en [schema.ts](../../../apps/api/src/db/schema.ts) | spec-only |
| Contratos | sin resultados en `packages/contracts/src` | spec-only |
| UI web | sin resultados en `apps/web/src` | spec-only |
| Votación fixture | [dev-fixtures.ts:321-331](../../../apps/api/src/modules/domain/dev-fixtures.ts) `castApprovalVote` incrementa `votes_cast` sin identidad ni dedupe; es de aprobaciones (M36), no de M17 | fixture |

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

### Decisões pendentes (D-n) — índice da fila de 2026-12-10

Índice gerado a partir de [fila-decisoes-2026-12-10.tsv](../../programa/fila-decisoes-2026-12-10.tsv). Estado de todas: `pendente` (a fila não registra estado; a resposta, quando houver, vai para a linha correspondente). Mantém os IDs `D-n` já citados no texto da spec.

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

## 15. Backlog

| ID | Item | Estado |
| --- | --- | --- |
| M17-1 | Resolver D-1 y Q-1 (ID del módulo) | bloqueado |
| M17-2 | Disclaimer y copy con Legal (Q-3, G-LEGAL-ASM) | bloqueado |
| M17-3 | Modelo `poll`/`poll_option`/`poll_vote` con RLS (G-TENANT) | bloqueado |
| M17-4 | Rutas de §6 con contratos en `packages/contracts` | pronto tras M17-3 |
| M17-5 | Evento `poll.*` vía ADR-020 (G-COMMS-PLATFORM) | bloqueado |
| M17-6 | Pruebas T-1 a T-8 | pronto tras M17-3 |
