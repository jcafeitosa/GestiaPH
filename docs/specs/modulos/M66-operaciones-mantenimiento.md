---
modulo: M66
estado: auditado
completude: 100
dono: ARQ
prioridade: P2
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["ARQ"]
affected_apis: ["tenant", "platform"]
data_schemas: ["maintenance_requests", "work_orders"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M66 Operaciones de Mantenimiento: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P2 · dono ARQ — [índice único de módulos](../../modulos/README.md). Gestión completa de solicitudes y órdenes de mantenimiento, con RLS por `coproperty_id`, integración con proveedores y trackeo en tiempo real. Módulo crítico para la disponibilidad de servicios en los conjuntos.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fuente: decisión del dueño por voz el 2026-12-18; confirmación escrita pendiente (D-J1). `BR` queda fuera del sistema (D-O1). `BO`, `EC`, `PE` y `VE` quedan fuera de esta ronda.

> **Jurisdicción aplicable:** `CO` (implementación actual). Los demás países entran por su paquete `country_packs/<CC>/`, según la [arquitectura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico de Colombia (`CO`):** términos citados en esta spec: Ley 1581, America/Bogota, es-CO; el resto viene de `country_packs/CO/`.
> - **Reutilizado en los demás países:** núcleo del módulo (modelo con `country_code`, API, eventos, RLS); la variación entra por paquete o tabla de reglas, sin rama por país en el código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** los paquetes `country_packs/<CC>/` existen como configuración. Regla legal, fiscal, de plazo, de consentimiento, de documento y autoridad de protección de datos: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` y `UY` no tienen `data_protection.json`). Declarar el paquete no libera el país: exige ADR propia y revisión de gates legales.

## 1. Escopo

Entra (planeado):
- Solicitudes de mantenimiento (`maintenance_requests`): creación por residente o admin_ph, asignación a proveedor, seguimiento de estado.
- Órdenes de trabajo (`work_orders`): generación a partir de solicitudes, asignación de técnico, horarios, piezas necesarias.
- Catálogo de proveedores (`maintenance_providers`): empresas tercerizadas, áreas de especialización, ratings, contacto.
- Historial de mantenimientos por conjunto (`maintenance_history`): registro completo por `coproperty_id`.
- Programación y asignación de técnicos.
- Notificaciones de estado a residentes (via M74 notificaciones).

No entra:
- Repares mayores o estructurales (foro; contrato directo con proveedor).
- Facturación de servicios de mantenimiento (foro; módulo M60).
- Compra de piezas y materiales (foro; inventario M26).

Público: `residente`, `admin_ph`, `platform_operator`, `director`, `conselho`, `iot_staff`.

## 2. Bloqueos

| Gate | Estado (fonte) | Efeito sobre M66 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` es pré-requisito para listagem e CRUD de solicitações de manutenção. | CTO |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Roles de plataforma e `/v1/maintenance/*` afetam gestão de manutenção. | CTO + CPO |
| G-COMPLIANCE-AUDIT | `em progresso` (`critico-consolidado.md:79`) | Trilha de auditoria para todas as operações de CRUD de manutenção. | CPO + Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validação de provedor e contrato por Ley 1581 (Q-3). | Legal |

Liberación: CRUD completo requer G-TENANT y G-PLATFORM-ADMIN abertos.

## 3. Atores y permissões y matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` defines `platform_operator`, `director`, `admin_ph`, `staff`, `residente`.
- Guard de tenant (`apps/api/src/tenant/guard.ts`) exige `coproperty_id` header para todas as operações.

RBAC planejado (produto, `modulo-operacao-manutencao.md`, seção «Roles y permisos»):

| Papel (id em código) | Cola | Permissão |
| --- | --- | --- |
| `platform_operator` (existente) | operacao-manutencao | CRUD completa de configurações y relatórios; impersonación auditada. |
| `director` (existente) | operacao-manutencao | Leitura y actualización de datos de solicitud; sin exclusión. |
| `admin_ph` (existente) | operacao-manutencao | Cadastro de nueva solicitud; validação de provedor y cota. |
| `conselho` (existente) | fiscalización | Lectura de catálogo de solicitudes; sin alteración. |
| `residente` (planejado) | app | Crear solicitud propia; ver status propia; sin alteración ajenas. |

### Matriz de partes del ecossistema (princípio de Julio, 2026-12-12)

| Parte | Intereses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | gerenciar solicitudes de mantenimiento del conjunto | cadastro en director, actualizar al cambiar | menor privilegio, revocar al salir | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalización de solicitudes | dashboard de solicitudes | no conceder acceso sin auditoría | resumo catálogo | política con admin_ph | — | apuntar datos inconsistentes |
| Residente | recibir servicio de mantenimiento | solicitar mantenimiento pról propio conjunto | — | propia solicitud en el app | — | cota que financia el servicio (D20) | — |
| Plataforma GestiaPH | catálogo estructurado, RLS por escopo | — | isolamento entre tenants, integridad de datos | catálogo completo | operación L0 | costo de la operación | — |
| Provedores tercerizados | recibir órdenes de trabajo | órdenes claras con plazo y especificación | atender dentro del plazo acordado | órdenes atribuídas | — | costo retransferido al condominio (D20) | — |

## 4. Histórias y reglas de negocio

Historias:
- US-1 (residente): Como residente, quiero solicitar mantenimiento para mi conjunto, para resolver problemas rápidos.
- US-2 (admin_ph): Como administradora, quiero asignar una solicitud de mantenimiento a un proveedor, para dar seguimiento profesional.
- US-3 (director): Como director, quiero ver el historial de mantenimiento de mi conjunto, para fiscalizar y tomar decisiones.
- US-4 (platform_operator): Como operador, quiero ver el catálogo de proveedores calificados, para asignar órdenes eficientemente.

Reglas de negocio:
- M66-R001 (RN-1): Solo `admin_ph` o `platform_operator` pueden crear nueva solicitud de mantenimiento alfanónica. Fuente: política de acceso.
- M66-R002 (RN-2): Cada solicitud de mantenimiento debe estar vinculada a un `coproperty_id` existente. Fuente: política de RLS.
- M66-R003 (RN-3): Las solicitudes de mantenimiento tienen estados: `SOLICITUD`, `ASIGNADA`, `EN_PROGRESO`, `COMPLETADA`, `CANCELADA`. Fuente: ciclo de vida.
- M66-R004 (RN-4): Cuando una orden de trabajo es completada, el residente recibe notificación y debe confirmar calidad. Fuente: política de cierre.
- M66-R005 (RN-5): Los datos de provedor de mantenimiento deben tener `country_code` obligatorio y seguir política de retención por Ley 1581. Fuente: Q-3 y Ley 1581.

## 5. Modelo de datos

Tabela `maintenance_requests` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `title` | text | não | não | — | input residente/admin_ph |
| `description` | text | sim | sim | — | input residente/admin_ph |
| `status` | enum(`SOLICITUD`, `ASIGNADA`, `EN_PROGRESO`, `COMPLETADA`, `CANCELADA`) | não | não | default: `SOLICITUD` | trigger |
| `priority` | enum(`P1`, `P2`, `P3`, `P4`) | não | não | default: `P3` | input admin_ph |
| `provider_id` | uuid | sim | sim | FK a manutenance_providers (opcional) | input admin_ph |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | não | — | auto |
| `updated_at` | timestamptz | não | não | — | auto |

Tabela `work_orders` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `maintenance_request_id` | uuid | não | não | FK a maintenance_requests | RLS |
| `provider_id` | uuid | não | não | FK a manutenance_providers | input admin_ph |
| `technician_id` | uuid | sim | sim | FK a usuário técnico (opcional) | input admin_ph |
| `scheduled_at` | timestamptz | sim | não | — | input admin_ph |
| `completed_at` | timestamptz | sim | sim | null cuando não completada | trigger |
| `status` | enum(`ASIGNADA`, `EN_PROGRESO`, `COMPLETADA`, `CANCELADA`) | não | não | default: `ASIGNADA` | trigger |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |

Tabela `maintenance_providers` (nueva, sin RLS - catálogo global):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `nome` | text | não | não | — | input admin_ph |
| `especialidad` | enum(`fontes`, `eletricidade`, `plomería`, `climatización`, `pintura`, `tech`) | não | não | — | input admin_ph |
| `contacto` | text | sim | sim | telefone, email | input admin_ph |
| `rating` | numeric (1-5) | sim | não | default: 0 | input admin_ph |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | não | — | auto |

Índices: `(coproperty_id)`, `(status)`, `(priority)`, `(country_code)`, `(maintenance_request_id)`.

    70|Seed es-CO (2 copropiedades e 2 solicitações/órdenes): «Conjunto Residencial Los Cedros» (Bogotá) con solicitação `manuten_requests` título `Vazo com vazamento no baño`, descrição `Agua goteando da torneira`, status `SOLICITUD`, prioridade P2, provider `provider_001`; «Conjunto Residencial Altos del Río» (Medellín) con solicitação título `Reparación de luz común`, descrição `Luz del pasillo no enciende`, status `ASIGNADA`, prioridade P1, provider `provider_002`.

## 6. API e contratos

### Existente (reutilização M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/maintenance` | L1/L2 conforme escopo | query: `status?`, `priority?`, `provider?`, `country_code?` | lista paginada | 400; 401; 403 |
| POST | `/v1/maintenance` | `admin_ph`, `platform_operator` | `{title, description, ..., country_code}` | solicitação de manutenção criada | 409 `já_existe`; 400 `invalid_data`; 401 |
| GET | `/v1/maintenance/:id` | conforme escopo | — | solicitud por ID | 404 `not_found`; 403 |
| PUT | `/v1/maintenance/:id` | `admin_ph`, `platform_operator` | `{status, provider, ...}` | solicitud actualizada | 404; 400; 403 |
| DELETE | `/v1/maintenance/:id` | `admin_ph`, `platform_operator` | — | solicitud removida (soft delete) | 404; 403 |

Não há contrato em `packages/contracts/src/` para mantenimiento. Contratos serán añadidos en PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Ya existe una solicitud de mantenimiento con este título para este conjunto.` |
| Erro `400 invalid_data` | `Datos inválidos. Verifique título, descripción y formato.` |
| Sucesso criação | `Solicitud de mantenimiento creada con éxito.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `mantenimiento.solicitada` (request_id, `coproperty_id`, `title`, `request_id`, `occurred_at`)
- `mantenimiento.asignada` (work_order_id, `coproperty_id`, `provider_id`, `request_id`, `occurred_at`)
- `mantenimiento.en_progreso` (work_order_id, `coproperty_id`, `technician_id`, `request_id`, `occurred_at`)
- `mantenimiento.completada` (work_order_id, `coproperty_id`, `completed_at`, `request_id`, `occurred_at`)
- `mantenimiento.cancelada` (work_order_id, `coproperty_id`, `request_id`, `occurred_at`)
- `access.co_maintenance_crud.v1` (request_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M74 notificaciones: todas as solicitações y actualizaciones de mantenimiento gravam `access_audit_log` con `country_code`.
- M60 finanzas: integração con módulo de finanzas para cobrança de servicios de mantenimiento.
- M34 auditoria: todas as operações de CRUD gravam `access_audit_log` con `country_code`.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, campos `title` y `description` son obligatorios; retenção por Ley 1581 aplicable.

## 8. Requisitos no funcionales

Jurisdição `CO` (fase actual) e reaproveitável LATAM:

| Item | Específico CO | Reaproveitável LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mesmo padrão; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato prioridade | enum `P1..P4` por `country_pack` | padrão LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Auditoria | trilha append-only em `access_audit_log` con `country_code` obrigatório | mesma estrutura; campos variantes por país |

Não funcionais planejados:
- Paginação obrigatoria em listagens por `scope_id` (G-TENANT).
- Validação de prioridade por `country_pack`.
- Ímpares de acesso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own, `residente` create own + status own.

## 9. Estado real en repo

Evidência verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M65 para M67 (M66 creado ahora).
- Dependencias: G-TENANT (RLS), G-PLATFORM-ADMIN (roles), G-COMPLIANCE-AUDIT (trilha).

Não implementado: tabla `maintenance_requests`, `work_orders`, `maintenance_providers`, APIs `/v1/maintenance*`, roles específicas, seeds es-CO.

## 10. Critérios de acepta y pruebas

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M66-AC001 | M66-R001, M66-R002 | 2 copropiedades "Los Cedros" e "Altos del Río" | fixture dev-store | crear solicitud de mantenimiento via `/v1/maintenance` por `admin_ph` | 201; título y description; status SOLICITUD; vinculada ao coproperty | `bun test apps/api/src/tenant/maintenance.test.ts` | exit 0 |
| M66-AC002 | M66-R003 | mesma seed | fixture | crear solicitud sin validar status | 201; status por default SOLICITUD | same command | exit 0 |
| M66-AC003 | M66-R004 | mesma seed | fixture | completar solicitud | status COMPLETADA; residente notificado; respuesta 200 | same command | exit 0 |
| M66-AC004 | M66-R005 | misma seed | fixture | alterar dado de solicitud | `access_audit_log` registrado con `country_code`; respuesta 200 | same command | exit 0 |

## 11. Decisiones

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-72 | Estrutura de tabla `maintenance_requests` con RLS por `coproperty_id` | M66 §5 | applied (Tabela nueva, policy `TO gestiaph_app`, nunca `TO public`) |
| D-73 | Solo `admin_ph` y `platform_operator` crean solicitud de mantenimiento | M66 §4 | applied (política de acceso) |
| D-74 | Cada solicitud de mantenimiento debe tener status: SOLICITUD, ASIGNADA, EN_PROGRESO, COMPLETADA, CANCELADA | M66 §4 | applied (ciclo de vida) |
| D-75 | Los datos de provedor de mantenimiento deben tener `country_code` obligatorio y seguir política de retención por Ley 1581 | M66 §5 | applied (RLS e política de retención) |
| D-76 | Soft delete: `status` → `CANCELADA`, `completed_at` preenchido; non remoção física | M66 §5 | applied (política de gestión) |

## 12. Preguntas abiertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M66-Q01 (Q-1) | ¿Qué retención aplica a las tablas de identidad (`maintenance_requests`) y base legal? Fuente: §8 no define retención para esta tabla nueva. | asesor legal | §8 (columna retention); M66-R008 | política de retención por `country_code` y `status` | — (sin fuente para recomendación) |
| M66-Q02 (Q-2) | ¿Cuál es el flujo exacto de validación de proveedor (emisores, plazos)? Fuente: M56-R002 "provider_id". | a definir (sin dueño en la spec) | M56-R002; M66-AC002 | validación automática via enum o texto libre; texto provisional | — (sin fuente para recomendación) |
| M66-Q03 (Q-3) | ¿Cuál matriz de permisiones por papel de `consejo` para gestión de mantenimiento? Fonte: RBAC planejado aún no codificado. | CPO | RBAC planejado; M66-AC003 | `consejo` somente lectura; sin alteración ni exclusión | — (sin fuente para recomendación) |
| M66-Q04 (Q-4) | ¿Cuál texto es-CO definitivo para mensajes de error y éxito? Fonte: M66 §6 "Respuestas (es-CO)" aún en borrador. | a definir (sin dueño en la spec) | M66-AC001..AC004 | mensajes en es-CO en el cuerpo de la respuesta | — (sin fuente para recomendación) |

## 13. Riesgos y dependencias

1. Conflito de numeração con catálogo (`docs/programa/catalogo-modulos.md`): M66-M67 não registrados, salto M65→M67. Registrar como M66-M67 ou reindexar catálogo.
2. Dependencia de G-TENANT: RLS por `coproperty_id` es pré-requisito para CRUD de solicitudes de mantenimiento (G-TENANT aberto é bloqueador).
3. Dependencia de G-PLATFORM-ADMIN: roles de plataforma afetam administração de mantenimiento (G-PLATFORM-ADMIN aberto é bloqueador).
4. Integración con proveedores terceros: riesgo de proveedor non disponible; fallback para catálogo global mitiga.
5. Retenção Habeas Data en datos de solicitud y PII (Ley 1581): `[PENDENTE-ASESOR]` antes de GA.

## 14. Fora de escopo

- Repares maiores ou estruturais (foro; contrato directo con provedor).
- Facturación de servicios de mantenimiento (foro; módulo M60).
- Compra de piezas y materiales (foro; inventário M26).

## 15. Backlog executável

- M66-1: crear tablas `maintenance_requests`, `work_orders`, `maintenance_providers` con RLS por `coproperty_id` e policy `TO gestiaph_app`. Ésica E1 ext. Depende de G-TENANT.
- M66-2: roles `platform_operator`, `director`, `admin_ph` para gestión de mantenimiento en `apps/api/src/auth/roles.ts`. Ésica E1 ext. Depende de G-PLATFORM-ADMIN.
- M66-3: APIs CRUD `/v1/maintenance*` con Zod schema e validação es-CO. Ésica E1 ext.
- M66-4: validación de título, description e regra de isolamento por `coproperty_id`. Ésica E1 ext.
- M66-5: seed es-CO con 2 solicitudes e 2 provedores. Ésica E1 ext. Dados es-CO, idempotente.
- M66-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Ésica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdicción (multi-país)
- Jurisdicción aplicable: `CO`.
- Específico de Colombia: `America/Bogota`; es-CO. `title` y `description` son campos obligatorios en el `country pack` CO. Retenção por Ley 1581 aplicable.
- Reaprovechable en otro país: estructura de tabla, RLS por escopo, CRUD API, paginación. Trocar solo campos de título/description por `country_pack`.
- Sin rama de país en el núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residencia de datos en dispositivo por país: `[PENDENTE-ASESOR]` antes de expansión.

## Critérios de aceptación (verificación 2026-12-12)

Aceptación del GA solo con evidencia automatizada de los items abajo.
   270|
- **US/RN/T bajo medida:** US-1+RN-1/T-1/M66-AC001 (admin_ph crea solicitud de mantenimiento; título y description; status SOLICITUD vinculada ao coproperty); US-2+RN-2/RN-2/T-2/M66-AC002 (crear solicitud sin validar status → 201; status por default SOLICITUD); US-3+RN-4/RN-3/T-3/M66-AC003 (completar solicitud → status COMPLETADA; residente notificado); US-3+RN-5/T-4/M66-AC004 (alterar dado → `access_audit_log` con `country_code`; respuesta 200). RN-1..RN-5: validación title/description por `country_pack`; retención por Ley 1581 `[PENDENTE-ASESOR]`; ciclo de vida status SOLICITUD→ASIGNADA→EN_PROGRESO→COMPLETADA→CANCELADA; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
- **Cross-tenant / RLS regra C:** tabla `maintenance_requests` nace con dueño/escopo, RLS fail-closed y toda policy nueva `TO gestiaph_app` (regra C; nunca `TO public`), y toda lectura de negocio continua filtrada por `coproperty_id` na API sob las policies de los módulos donos. Solicitud de A no aparece al activar B; remoção de membership some da lista y invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` lectura+actualización de propia solicitud; `admin_ph` cadastro+própria; `consejo` somente lectura del catálogo; `residente` crear propia solicitud y ver status propia; textos es-CO, identificadores de API en inglés, fuso `America/Bogota`.
- **Seed es-CO, 2 copropiedades y 2 solicitudes/órdenes:** «Conjunto Residencial Los Cedros» (Bogotá) y «Conjunto Residencial Altos del Río» (Medellín), usuarios es-CO de `admin_ph`, `director`, `consejo`, `iot_staff`, con textos es-CO y notificaciones sin contenido para probar aislamiento.
- **Matriz de partes testada (§3):** admin_ph crea solicitud, director ve catálogo, conselho filtra por status, residente ve propia solicitud; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
   330|