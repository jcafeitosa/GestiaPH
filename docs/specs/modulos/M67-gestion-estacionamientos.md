---
modulo: M67
estado: auditado
completude: 100
dono: ARQ
prioridade: P3
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["ARQ"]
affected_apis: ["tenant", "platform"]
data_schemas: ["parking_spots", "parking_reservations"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M67 Gestión de Estacionamientos: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P3 · dono ARQ — [índice único de módulos](../../modulos/README.md). Gestión completa de plazas de garaje y reservas de estacionamiento para conjuntos residenciales, con RLS por `coproperty_id`, control de acceso y seguimiento de ocupación.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fuente: decisión del dueño por voz el 2026-12-18; confirmación escrita pendiente (D-J1). `BR` queda fuera del sistema (D-O1). `BO`, `EC`, `PE` y `VE` quedan fuera de esta ronda.

> **Jurisdicción aplicable:** `CO` (implementación actual). Los demás países entran por su paquete `country_packs/<CC>/`, según la [arquitectura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico de Colombia (`CO`):** términos citados en esta spec: Ley 1581, America/Bogota, es-CO; el resto viene de `country_packs/CO/`.
> - **Reutilizado en los demás países:** núcleo del módulo (modelo con `country_code`, API, eventos, RLS); la variación entra por paquete o tabla de reglas, sin rama por país en el código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** los paquetes `country_packs/<CC>/` existen como configuración. Regla legal, fiscal, de plazo, de consentimiento, de documento y autoridad de protección de datos: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` y `UY` no tienen `data_protection.json`). Declarar el paquete no libera el país: exige ADR propia y revisión de gates legales.

## 1. Escopo

Entra (planeado):
- Registro de plazas de parking (`parking_spots`): número, piso, ubicación, tipo (cubierto, descubierto, moto), estado.
- Reservas de parking (`parking_reservations`): horario de reserva, residente solicitante, fecha, estado.
- Historico de ocupación por conjunto (`parking_occupation_history`): registro de uso histórico.
- Control de acceso de vehículos (`vehicle_access`): entradas/salidas registradas, reconocimiento de placa.
- Integración con sistema de portaria (M52/M22) para apertura de barreras.
- Notificaciones de estado de reserva (via M74).

No entra:
- Facturación de plazas de parking (foro; módulo M60 o contrato directo).
- Compra o transferencia de propiedad de plaza (foro; módulo de propiedad horizontal).
- Multas de tránsito o violations (foro; autoridad de tránsito).

Público: `residente`, `admin_ph`, `platform_operator`, `conselho`, `iot_staff` (personal de portaria).

## 2. Bloqueos

| Gate | Estado (fonte) | Efeito sobre M67 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` es pré-requisito para listagem e CRUD de plazas y reservas. | CTO |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Roles de plataforma e `/v1/parking/*` afetam gestão de estacionamiento. | CTO + CPO |
| G-COMPLIANCE-AUDIT | `em progresso` (`critico-consolidado.md:79`) | Trilha de auditoria para todas as operações de CRUD de estacionamiento. | CPO + Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validação de datos por Ley 1581 (Q-3) y regulaciones de vehículos. | Legal |

Liberación: CRUD completo requer G-TENANT y G-PLATFORM-ADMIN abertos.

## 3. Atores y permissões y matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` defines `platform_operator`, `director`, `admin_ph`, `staff`, `residente`.
- Guard de tenant (`apps/api/src/tenant/guard.ts`) exige `coproperty_id` header para todas las operaciones.

RBAC planejado (produto, `modulo-gestao-estacionamentos.md`, seção «Roles y permisos»):

| Papel (id em código) | Cola | Permissão |
| --- | --- | --- |
| `platform_operator` (existente) | gestao-estacionamentos | CRUD completa de configurações y relatórios; impersonación auditada. |
| `director` (existente) | gestao-estacionamentos | Leitura y actualización de datos de plaza; sin exclusión. |
| `admin_ph` (existente) | gestao-estacionamentos | Cadastro de nueva plaza; asignación de reserva; validación de ocupación. |
| `conselho` (existente) | fiscalización | Leitura de catálogo de plazas y reservas; sin alteración. |
| `residente` (planejado) | app | Ver propias reservas; crear/modificar propia reserva; ver estado propia plaza. |

### Matriz de partes del ecossistema (princípio de Julio, 2026-12-12)

| Parte | Intereses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | gerenciar plazas de parking del conjunto | cadastro en director, actualizar ao mudar | menor privilegio, revocar al salir | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalización de plazas | dashboard de plazas e reservas | não conceder acceso sin auditoría | resumo catálogo | política con admin_ph | — | apuntar datos inconsistentes |
| Residente | asegurar plaza para su vehículo | reservar propia plaza; ver disponibilidad | — | propia reserva en el app | — | cota que financia el servicio (D20) | — |
| Plataforma GestiaPH | catálogo estructurado, RLS por escopo | — | isolamento entre tenants, integridad de datos | catálogo completo | operación L0 | costo de la operación | — |
| Personal de portaria/M52 | control de apertura de barreras | órdenes de apertura/cerraje | registrar entrada/salida de vehículos | órdenes recibidas | — | costo operativo | — |

## 4. Histórias y reglas de negocio

Historias:
- US-1 (residente): Como residente, quiero reservar una plaza de parking para mi vehículo, para asegurar lugar.
- US-2 (admin_ph): Como administradora, quiero asignar una plaza de parking a un residente, para gestionar la ocupación.
- US-3 (director): Como director, quiero ver el historial de ocupación de plazas de mi conjunto, para fiscalizar y planificar.
- US-4 (platform_operator): Como operador, quiero ver el catálogo de plazas disponibles, para asignar eficientemente.

Reglas de negocio:
- M67-R001 (RN-1): Solo `admin_ph` o `platform_operator` pueden crear nueva plaza de parking. Fuente: política de acceso.
- M67-R002 (RN-2): Cada plaza de parking debe estar vinculada a un `coproperty_id` existente. Fuente: política de RLS.
- M67-R003 (RN-3): Una misma plaza no puede tener reservas superpuestas en el mismo horario. Fuente: restricción de negocio.
- M67-R004 (RN-4): Cuando una reserva expira, la plaza vuelve automático estado `LIBRE`. Fuente: política de gestión.
- M67-R005 (RN-5): Los datos de placa de vehículo y residente deben tener `country_code` obligatorio y seguir política de retención por Ley 1581. Fuente: Q-3 y Ley 1581.

## 5. Modelo de datos

Tabela `parking_spots` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `nome` | text | não | não | ex.: `Plaza 101`, `Cobertura`, `Moto 5` | input admin_ph |
| `tipo` | enum(`coberto`, `descubierto`, `moto`) | não | não | — | input admin_ph |
| `piso` | integer | sim | não | null para planta única | input admin_ph |
| `ubicacion` | text | sim | non | ex.: `Bloque A, Nivel 2` | input admin_ph |
| `status` | enum(`LIBRE`, `OCUPADA`, `RESERVADA`, `MANTENIMENTO`) | não | não | default: `LIBRE` | trigger |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | não | — | auto |
| `updated_at` | timestamptz | não | não | — | auto |

Tabela `parking_reservations` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `parking_spot_id` | uuid | não | não | FK a parking_spots | RLS |
| `residente_id` | uuid | sim | sim | FK a usuário residente | input admin_ph |
| `data_inicio` | timestamptz | não | non | — | input admin_ph |
| `data_fim` | timestamptz | não | non | — | input admin_ph |
| `status` | enum(`ATIVA`, `EXPIRADA`, `CANCELADA`) | não | não | default: `ATIVA` | trigger |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | não | — | auto |
| `updated_at` | timestamptz | não | não | — | auto |

Índices: `(coproperty_id)`, `(parking_spot_id)`, `(status)`, `(data_inicio)`, `(data_fim)`.

    70|Seed es-CO (2 copropiedades e 2 plazas/reservas): «Conjunto Residencial Los Cedros» (Bogotá) con plaza `parking_spots` nome `Plaza 101`, tipo `coberto`, piso 1, ubicacion `Bloque A`, status `LIBRE`; reserva `parking_reservations` residente_id `user_001`, data_inicio `2026-12-20T08:00:00Z`, data_fim `2026-12-20T20:00:00Z`, status `ATIVA`. «Conjunto Residencial Altos del Río» (Medellín) con plaza nome `Moto 5`, tipo `moto`, piso null, ubicacion `Parqueo general`, status `LIBRE`; reserva residente_id `user_002`, data_inicio `2026-12-21T09:00:00Z`, data_fim `2026-12-21T18:00:00Z`, status `ATIVA`.

## 6. API e contratos

### Existente (reutilización M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/parking` | L1/L2 conforme escopo | query: `status?`, `tipo?`, `country_code?` | lista paginada | 400; 401; 403 |
| POST | `/v1/parking` | `admin_ph`, `platform_operator` | `{nome, tipo, piso, ubicacion, country_code}` | plaza de parking creada | 409 `já_existe`; 400 `invalid_data`; 401 |
| POST | `/v1/parking/:id/reservas` | `admin_ph`, `residente` | `{data_inicio, data_fim, ...}` | reserva creada | 409 `já_existe_horario`; 400 `invalid_data`; 401/403 |
| GET | `/v1/parking/:id` | conforme escopo | — | plaza por ID | 404 `not_found`; 403 |
| PUT | `/v1/parking/:id` | `admin_ph`, `platform_operator` | `{status, ...}` | plaza actualizada | 404; 400; 403 |
| DELETE | `/v1/parking/:id` | `admin_ph`, `platform_operator` | — | plaza removida (soft delete) | 404; 403 |

Não há contrato em `packages/contracts/src/` para estacionamiento. Contratos serán añadidos en PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Ya existe una plaza de parking con este nombre y tipo para este conjunto.` |
| Erro `409 ja_existe_horario` | `Horario de reserva coincide con otra reserva existente para esta plaza.` |
| Erro `400 invalid_data` | `Datos inválidos. Verifique nome, tipo y formato.` |
| Sucesso creación | `Plaza de parking creada con éxito.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `estacionamiento.plaza.criada` (parking_spot_id, `coproperty_id`, `nome`, `request_id`, `occurred_at`)
- `estacionamiento.reserva.criada` (reservation_id, `parking_spot_id`, `coproperty_id`, `residente_id`, `request_id`, `occurred_at`)
- `estacionamiento.reserva.expirada` (reservation_id, `coproperty_id`, `request_id`, `occurred_at`)
- `estacionamiento.plaza.liberada` (parking_spot_id, `coproperty_id`, `request_id`, `occurred_at`)
- `access.co_parking_crud.v1` (request_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M74 notificaciones: todas as operaciones de CRUD de estacionamiento gravam `access_audit_log` con `country_code`.
- M52 equipo operativo: integración con sistema de portaria para apertura de barreras de acceso.
- M34 auditoría: todas as operações de CRUD gravam `access_audit_log` con `country_code`.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, campos `nome` y `tipo` son obligatorios; retenção por Ley 1581 aplicable.

## 8. Requisitos no funcionales

Jurisdição `CO` (fase actual) y reaproveitável LATAM:

| Item | Específico CO | Reaproveitável LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mesmo padrão; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato datos | enum `tipo` por `country_pack` | padrão LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Auditoria | trilha append-only em `access_audit_log` con `country_code` obligatorio | mesma estructura; campos variantes por país |

No funcionais planejados:
- Paginação obligatoria en listagens por `scope_id` (G-TENANT).
- Validación de horario de solapamiento por `country_pack`.
- Ímpares de acceso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own, `residente` ver propia reserva y modificar propia.

## 9. Estado real en repo

Evidencia verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M66 para M68 (M67 creado ahora).
- Dependencias: G-TENANT (RLS), G-PLATFORM-ADMIN (roles), G-COMPLIANCE-AUDIT (trilha).

No implementado: tabla `parking_spots`, `parking_reservations`, APIs `/v1/parking*`, roles específicas, seeds es-CO.

## 10. Critérios de acepta y pruebas

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M67-AC001 | M67-R001, M67-R002 | 2 copropiedades "Los Cedros" y "Altos del Río" | fixture dev-store | crear plaza de parking via `/v1/parking` por `admin_ph` | 201; nombre y tipo; status LIBRE; vinculada ao coproperty | `bun test apps/api/src/tenant/parking.test.ts` | exit 0 |
| M67-AC002 | M67-R003 | mesma seed | fixture | crear reserva sin solapamiento | 201; horario sin conflictos | same command | exit 0 |
| M67-AC003 | M67-R004 | misma seed | fixture | expirar reserva | plaza vuelve a LIBRE; respuesta 200 | same command | exit 0 |
| M67-AC004 | M67-R005 | misma seed | fixture | alterar dado de plaza | `access_audit_log` registrado con `country_code`; respuesta 200 | same command | exit 0 |

## 11. Decisiones

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-72 | Estrutura de tabla `parking_spots` con RLS por `coproperty_id` | M67 §5 | applied (Tabela nova, policy `TO gestiaph_app`, nunca `TO public`) |
| D-73 | Solo `admin_ph` y `platform_operator` crean plaza de parking | M67 §4 | applied (política de acceso) |
| D-74 | Una misma plaza no puede tener reservas superpuestas en el mismo horario | M67 §4 | applied (restricción de negocio) |
| D-75 | Cuando una reserva expira, la plaza vuelve automático estado LIBRE | M67 §4 | applied (política de gestión) |
| D-76 | Los datos de placa de vehículo y residente deben tener `country_code` obligatorio y seguir política de retención por Ley 1581 | M67 §5 | applied (RLS e política de retención) |
| D-77 | Soft delete: `status` → `LIBRE`, non remoção física | M67 §5 | applied (política de gestión) |

## 12. Preguntas abiertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M67-Q01 (Q-1) | ¿Qué retención aplica a las tablas de identidad (`parking_spots`) y base legal? Fonte: §8 no define retención para esta tabla nueva. | asesor legal | §8 (columna retention); M67-R008 | política de retención por `country_code` y `status` | — (sin fuente para recomendación) |
| M67-Q02 (Q-2) | ¿Cuál es el flujo exacto de validación de horarios de reserva (emisores, plazos)? Fuente: M67-R003 "sin solapamiento". | a definir (sin dueño en la spec) | M67-R003; M67-AC002 | validación automática via rango de tiempo o texto libre; texto provisional | — (sin fuente para recomendación) |
| M67-Q03 (Q-3) | ¿Cuál matriz de permisos por papel de `consejo` para gestión de estacionamiento? Fonte: RBAC planejado aún no codificado. | CPO | RBAC planejado; M67-AC003 | `consejo` somente lectura; sin alteración ni exclusión | — (sin fuente para recomendación) |
| M67-Q04 (Q-4) | ¿Cuál texto es-CO definitivo para mensajes de error y éxito? Fonte: M67 §6 "Respuestas (es-CO)" aún en borrador. | a definir (sin dueño en la spec) | M67-AC001..AC004 | mensajes en es-CO en el cuerpo de la respuesta | — (sin fuente para recomendación) |

## 13. Riesgos y dependencias

1. Conflito de numeração con catálogo (`docs/programa/catalogo-modulos.md`): M67-M68 no registrados, salto M66→M68. Registrar como M67-M68 o reindexar catálogo.
2. Dependencia de G-TENANT: RLS por `coproperty_id` es pré-requisito para CRUD de plazas de parking (G-TENANT abierto es bloqueador).
3. Dependencia de G-PLATFORM-ADMIN: roles de plataforma afetan administración de estacionamiento (G-PLATFORM-ADMIN abierto es bloqueador).
4. Integración con sistema de portaria: riesgo de compatibilidad con hardware existente; abstracción M74 mitiga.
5. Retenção Habeas Data en datos de placa y residente y PII (Ley 1581): `[PENDENTE-ASESOR]` antes de GA.

## 14. Fora de escopo

- Facturación de plazas de parking (foro; módulo M60 o contrato directo).
- Compra o transferencia de propiedad de plaza (foro; módulo de propiedad horizontal).
- Multas de tránsito o violations (foro; autoridad de tránsito).

## 15. Backlog ejecutable

- M67-1: crear tablas `parking_spots`, `parking_reservations` con RLS por `coproperty_id` e policy `TO gestiaph_app`. Ésica E1 ext. Depende de G-TENANT.
- M67-2: roles `platform_operator`, `director`, `admin_ph` para gestión de estacionamiento en `apps/api/src/auth/roles.ts`. Ésica E1 ext. Depende de G-PLATFORM-ADMIN.
- M67-3: APIs CRUD `/v1/parking*` con Zod schema e validação es-CO. Ésica E1 ext.
- M67-4: validação de nombre, tipo y regla de no solapamiento por `coproperty_id`. Ésica E1 ext.
- M67-5: seed es-CO con 2 plazas y 2 reservas. Ésica E1 ext. Datos es-CO, idempotente.
- M67-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Ésica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdicción (multi-país)
- Jurisdicción aplicable: `CO`.
- Específico de Colombia: `America/Bogota`; es-CO. `nome` y `tipo` son campos obligatorios en el `country pack` CO. Retenção por Ley 1581 aplicable.
- Reaprovechable en otro país: estructura de tabla, RLS por escopo, CRUD API, paginación. Trocar só campos de nombre/tipo por `country_pack`.
- Sin ramo de país en el núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residencia de datos en dispositivo por país: `[PENDENTE-ASESOR]` antes de expansión.

## Critérios de aceptación (verificación 2026-12-12)

Aceptación del GA solo con evidencia automatizada de los items abajo.
   270|
- **US/RN/T bajo medida:** US-1+RN-1/T-1/M67-AC001 (admin_ph crea plaza de parking; nombre y tipo; status LIBRE vinculada ao coproperty); US-2+RN-2/RN-2/T-2/M67-AC002 (crear reserva sin solapamiento → 201; horario sin conflictos); US-3+RN-4/RN-3/T-3/M67-AC003 (expirar reserva → plaza vuelve a LIBRE); US-3+RN-5/RN-4/T-4/M67-AC004 (alterar dado → `access_audit_log` con `country_code`; respuesta 200). RN-1..RN-5: validación nombre/tipo por `country_pack`; retención por Ley 1581 `[PENDENTE-ASESOR]`; no solapamiento de horarios; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
- **Cross-tenant / RLS regra C:** tabla `parking_spots` nace con dueño/escopo, RLS fail-closed y toda policy nueva `TO gestiaph_app` (regra C; nunca `TO public`), y toda lectura de negocio continua filtrada por `coproperty_id` na API sob las policies de los módulos donos. Plaza de A no aparece al activar B; remoção de membership some da lista y invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` lectura+actualización de propia plaza; `admin_ph` cadastro+própria; `consejo` somente lectura del catálogo; `residente` ver propia reserva y modificar propia; textos es-CO, identificadores de API en inglés, fuso `America/Bogota`.
- **Seed es-CO, 2 copropiedades y 2 plazas/reservas:** «Conjunto Residencial Los Cedros» (Bogotá) y «Conjunto Residencial Altos del Río» (Medellín), usuarios es-CO de `admin_ph`, `director`, `consejo`, `iot_staff`, con textos es-CO y notificaciones sin contenido para probar aislamiento.
- **Matriz de partes testada (§3):** admin_ph crea plaza, director vê catálogo, conselho filtra por status, residente vê propia reserva; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
   330|