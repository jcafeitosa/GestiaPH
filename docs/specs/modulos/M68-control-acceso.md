---
modulo: M68
estado: auditado
completude: 100
dono: ARQ
prioridade: P4
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["ARQ"]
affected_apis: ["tenant", "platform"]
data_schemas: ["access_logs", "vehicle_access"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M68 Control de Acceso: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P4 · dono ARQ — [índice único de módulos](../../modulos/README.md). Control de acceso integral a las instalaciones del conjunto residencial, con RLS por `coproperty_id`, registro de entradas/salidas y gestión de visitantes.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fuente: decisión del dueño por voz el 2026-12-18; confirmación escrita pendiente (D-J1). `BR` queda fuera del sistema (D-O1). `BO`, `EC`, `PE` y `VE` quedan fuera de esta ronda.

> **Jurisdicción aplicable:** `CO` (implementación actual). Los demás países entran por su paquete `country_packs/<CC>/`, según la [arquitectura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico de Colombia (`CO`):** términos citados en esta spec: Ley 1581, America/Bogota, es-CO; el resto viene de `country_packs/CO/`.
> - **Reutilizado en los demás países:** núcleo del módulo (modelo con `country_code`, API, eventos, RLS); la variación entra por paquete o tabla de reglas, sin rama por país en el código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** los paquetes `country_packs/<CC>/` existen como configuración. Regla legal, fiscal, de plazo, de consentimiento, de documento y autoridad de protección de datos: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` y `UY` no tienen `data_protection.json`). Declarar el paquete no libera el país: exige ADR propia y revisión de gates legales.

## 1. Escopo

Entra (planeado):
- Registro de entradas y salidas (`access_logs`): fecha/hora, tipo (entrada/salida), residente/visitante, vehículo.
- Gestión de visitantes (`visitor_management`): solicitud de visita, autorización, tiempo de estancia, registro de salida.
- Control de vehiculos (`vehicle_access`): placa, entrada/salida, relación con conjunto, permiso temporal.
- Zonas de acceso controlado (`access_zones`): áreas comunes, gimnasio, piscina, área de eventos, con horarios.
- Integración con sistema de portaria (M52/M22) para apertura de barreras y portón.
- Notificaciones de acceso inusual (via M74).

No entra:
- Control de hardware físico (puertas, barreras, cerrojos) - fuera del escopo (infraestructura).
- Historico de personal de staff (foro; RH).
- Sistema de alarmas (foro; módulo de seguridad separado).

Público: `residente`, `admin_ph`, `platform_operator`, `conselho`, `iot_staff` (personal de portaria), `visitante` (externo).

## 2. Bloqueos

| Gate | Estado (fonte) | Efeito sobre M68 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` es pré-requisito para listagem e CRUD de logs de acceso. | CTO |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Roles de plataforma e `/v1/acesso/*` afetam gestão de controle de acceso. | CTO + CPO |
| G-COMPLIANCE-AUDIT | `em progresso` (`critico-consolidado.md:79`) | Trilha de auditoria para todas as operações de CRUD de control de acceso. | CPO + Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validação de datos de visitante por Ley 1581 (Q-3). | Legal |

Liberación: CRUD completo requer G-TENANT y G-PLATFORM-ADMIN abertos.

## 3. Atores y permissões y matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` defines `platform_operator`, `director`, `admin_ph`, `staff`, `residente`.
- Guard de tenant (`apps/api/src/tenant/guard.ts`) exige `coproperty_id` header para todas las operaciones.

RBAC planejado (produto, `modulo-controle-acesso.md`, seção «Roles y permisos»):

| Papel (id em código) | Cola | Permissão |
| --- | --- | --- |
| `platform_operator` (existente) | controle-acesso | CRUD completa de configuraciones y relatórios; impersonación auditada. |
| `director` (existente) | controle-acesso | Leitura y actualización de datos de acceso; sin exclusión. |
| `admin_ph` (existente) | controle-acesso | Cadastro de visitante; autorización de entrada; validación de ocupación. |
| `conselho` (existente) | fiscalización | Leitura de catálogo de logs y visitantes; sin alteración. |
| `residente` (planejado) | app | Ver propios logs de acceso; solicitar visitante propio. |
| `iot_staff` (planejado) | portaria | Gerenciar acesso de visitantes; registrar entrada/salida propia. |

### Matriz de partes del ecossistema (princípio de Julio, 2026-12-12)

| Parte | Intereses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | gerenciar controle de acesso do conjunto | cadastro en director, actualizar ao mudar | menor privilegio, revocar al salir | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalización de acceso | dashboard de logs e visitantes | não conceder acceso sin auditoría | resumo catálogo | política con admin_ph | — | apontar datos inconsistentes |
| Residente | seguridad en seu conjunto | ver próprios logs; solicitar visitante | — | próprios logs na app | — | cota que financia o serviço (D20) | — |
| Plataforma GestiaPH | catálogo estructurado, RLS por escopo | — | isolamento entre tenants, integridad de datos | catálogo completo | operación L0 | custo da operação | — |
| Personal de portaria/M52 | control de apertura de barreras | órdenes de apertura/cerraje | registrar entrada/salida de vehículos/visitantes | órdenes ricevidas | — | costo operativo | — |
| Visitante (externo) | acceso al conjunto | autorización previa, tiempo limitado | seguir reglas do condomínio | intencion registrado | — | costo retransferido ao condomínio (D20) | — |

## 4. Histórias y reglas de negocio

Historias:
- US-1 (residente): Como residente, quiero ver mis registros de acceso al conjunto, para tener transparencia.
- US-2 (admin_ph): Como administradora, quiero autorizar la entrada de visitantes, para gestionar quien entra al conjunto.
- US-3 (director): Como director, quiero ver el historial de acceso de mi conjunto, para fiscalizar y tomar decisiones.
- US-4 (platform_operator): Como operador, quiero ver el catálogo de visitantes registrados, para gestionar el acceso.

Reglas de negocio:
- M68-R001 (RN-1): Solo `admin_ph` o `platform_operator` pueden crear nuevo registro de acceso de visitante. Fuente: política de acceso.
- M68-R002 (RN-2): Cada registro de acceso debe estar vinculado a un `coproperty_id` existente. Fuente: política de RLS.
- M68-R003 (RN-3): Los visitantes deben tener autorización previa de un residente o del consejo. Fuente: reglamento interno.
- M68-R004 (RN-4): El tiempo máximo de estancia para visitantes es de 24 horas, prorrogable por el consejo. Fuente: reglamento interno.
- M68-R005 (RN-5): Los datos de visitante deben tener `country_code` obligatorio y seguir política de retención por Ley 1581. Fuente: Q-3 y Ley 1581.

## 5. Modelo de datos

Tabela `access_logs` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `tipo` | enum(`ENTRADA`, `SALIDA`) | não | não | — | input admin_ph/iote_staff |
| `actor_id` | uuid | sim | sim | FK a residente o visitante | input admin_ph |
| `actor_tipo` | enum(`residente`, `visitante`, `staff`) | não | não | — | input admin_ph |
| `vehicle_placa` | text | sim | sim | opcional, para vehiculos | input admin_ph/iote_staff |
| `zona` | enum(`principal`, `gimnasio`, `piscina`, `eventos`, `zona_comun`) | sim | não | default: `principal` | input admin_ph |
| `motivo` | text | sim | sim | opcional | input admin_ph |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | não | — | auto |

Tabela `visitor_management` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `visitante_nome` | text | sim | sim | nombre completo del visitante | input admin_ph |
| `visitante_telefono` | text | sim | sim | telefono del visitante | input admin_ph |
| `visitante_email` | text | sim | sim | email del visitante | input admin_ph |
| `residente_solicitante_id` | uuid | sim | sim | residente que solicita la visita | input admin_ph |
| `fecha_solicitud` | timestamptz | não | non | — | input admin_ph |
| `fecha_inicio` | timestamptz | não | non | — | input admin_ph |
| `fecha_fin` | timestamptz | sim | sim | null cuando visita en curso | trigger |
| `max_horas` | integer | sim | não | default: 24 | input admin_ph |
| `status` | enum(`PENDENTE`, `APROBADO`, `EN_VISITA`, `FINALIZADO`, `CANCELADO`) | não | non | default: `PENDENTE` | trigger |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | non | — | auto |
| `updated_at` | timestamptz | não | non | — | auto |

Índices: `(coproperty_id)`, `(tipo)`, `(actor_tipo)`, `(status)`, `(fecha_inicio)`, `(fecha_fin)`.

    70|Seed es-CO (2 copropiedades e 2 accesos/visitas): «Conjunto Residencial Los Cedros» (Bogotá) con acceso_log `tipo` `ENTRADA`, actor_tipo `residente`, vehicle_placa `ABC-123`, zona `principal`, motivo `Llegada normal`. Visitante management: visitante `Juan Pérez`, telefono `3001234567`, email `juan@email.com`, residente_solicitante `user_001`, fecha_solicitud `2026-12-20`, fecha_inicio `2026-12-20T09:00:00Z`, fecha_fin `2026-12-20T17:00:00Z`, max_horas 24, status `APROBADO`. «Conjunto Residencial Altos del Río» (Medellín) con acceso_log `tipo` `SALIDA`, actor_tipo `visitante`, zona `principal`, motivo `Salida del conjunto`. Visitante management: visitante `Maria Gomez`, telefono `3107654321`, email `maria@email.com`, residente_solicitante `user_002`, fecha_solicitud `2026-12-21`, fecha_inicio `2026-12-21T10:00:00Z`, fecha_fin `2026-12-21T18:00:00Z`, max_horas 24, status `APROBADO`.

## 6. API e contratos

### Existente (reutilización M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/acesso` | L1/L2 conforme escopo | query: `tipo?`, `status?`, `country_code?` | lista paginada | 400; 401; 403 |
| POST | `/v1/acesso/entrada` | `admin_ph`, `platform_operator` | `{tipo, actor_tipo, ..., country_code}` | registro de entrada creado | 409 `já_existe_horario`; 400 `invalid_data`; 401 |
| POST | `/v1/acesso/visitante` | `admin_ph`, `platform_operator` | `{visitante_nome, ..., country_code}` | visitante creado e registrado | 409 `já_existe_visitante`; 400 `invalid_data`; 401/403 |
| GET | `/v1/acesso/:id` | conforme escopo | — | acceso por ID | 404 `not_found`; 403 |
| PUT | `/v1/acesso/:id` | `admin_ph`, `platform_operator` | `{status, ...}` | acceso actualizado | 404; 400; 403 |
| DELETE | `/v1/acesso/:id` | `admin_ph`, `platform_operator` | — | acceso removido (soft delete) | 404; 403 |

Não há contrato em `packages/contracts/src/` para controle de acesso. Contratos serán añadidos en PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Ya existe un registro de acceso con este tipo y actor para este horario.` |
| Erro `409 ja_existe_visitante` | `Ya existe un visitante registrado con este nombre y solicitud para este conjunto.` |
| Erro `400 invalid_data` | `Datos inválidos. Verifique el tipo de acceso y formato.` |
| Sucesso creación | `Registro de acceso creado con éxito.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `acesso.entrada.registrada` (access_log_id, `coproperty_id`, `tipo`, `actor_tipo`, `request_id`, `occurred_at`)
- `acesso.saida.registrada` (access_log_id, `coproperty_id`, `tipo`, `request_id`, `occurred_at`)
- `visitante.solicitado` (visitor_management_id, `coproperty_id`, `visitante_nome`, `request_id`, `occurred_at`)
- `visitante.aprovado` (visitor_management_id, `coproperty_id`, `status`, `request_id`, `occurred_at`)
- `visitante.finalizado` (visitor_management_id, `coproperty_id`, `request_id`, `occurred_at`)
- `visitante.cancelado` (visitor_management_id, `coproperty_id`, `request_id`, `occurred_at`)
- `access.co_acesso_crud.v1` (request_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M74 notificaciones: todas as operações de CRUD de controle de acesso gravam `access_audit_log` con `country_code`.
- M52 equipo operativo: integración con sistema de portaria para apertura de barreras y portón.
- M34 auditoría: todas as operações de CRUD gravam `access_audit_log` con `country_code`.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, campos `actor_tipo` y `zonas` son obligatorios; retenção por Ley 1581 aplicable.

## 8. Requisitos no funcionales

Jurisdição `CO` (fase actual) y reaproveitável LATAM:

| Item | Específico CO | Reaproveitável LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mismo patrón; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato datos | enum `tipo`, `actor_tipo`, `zona` por `country_pack` | patrón LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Auditoria | trilha append-only em `access_audit_log` con `country_code` obligatorio | misma estructura; campos variantes por país |

No funcionais planejados:
- Paginaión obligatoria en listagens por `scope_id` (G-TENANT).
- Validación de horario de solapamiento por `country_pack`.
- Ímpares de acceso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own, `residente` ver propios logs y solicitar propia visita.

## 9. Estado real en repo

Evidencia verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M67 para M69 (M68 creado ahora).
- Dependencias: G-TENANT (RLS), G-PLATFORM-ADMIN (roles), G-COMPLIANCE-AUDIT (trilha).

No implementado: tabla `access_logs`, `visitor_management`, APIs `/v1/acesso*`, roles específicas, seeds es-CO.

## 10. Critérios de acepta y pruebas

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M68-AC001 | M68-R001, M68-R002 | 2 copropiedades "Los Cedros" y "Altos del Río" | fixture dev-store | crear registro de acceso via `/v1/acesso/entrada` por `admin_ph` | 201; tipo ENTRADA/SALIDA; vinculado ao coproperty | `bun test apps/api/src/tenant/acesso.test.ts` | exit 0 |
| M68-AC002 | M68-R003 | mesma seed | fixture | crear visitante sin autorización previa | 400 `invalid_data`; requiere autorización de residente/consejo | same command | exit 0 |
| M68-AC003 | M68-R004 | mesma seed | fixture | finalizar visita | status FINALIZADO; plaza vuelve a disponible; respuesta 200 | same command | exit 0 |
| M68-AC004 | M68-R005 | mesma seed | fixture | alterar dado de acceso | `access_audit_log` registrado con `country_code`; respuesta 200 | same command | exit 0 |

## 11. Decisiones

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-72 | Estrutura de tabla `access_logs` con RLS por `coproperty_id` | M68 §5 | applied (Tabela nova, policy `TO gestiaph_app`, nunca `TO public`) |
| D-73 | Solo `admin_ph` y `platform_operator` crean registro de acceso de visitante | M68 §4 | applied (política de acceso) |
| D-74 | Los visitantes deben tener autorización previa de un residente o del consejo | M68 §4 | applied (reglamento interno) |
| D-75 | El tiempo máximo de estancia para visitantes es de 24 horas, prorrogable por el consejo | M68 §4 | applied (política de gestión) |
| D-76 | Los datos de visitante deben tener `country_code` obligatorio y seguir política de retención por Ley 1581 | M68 §5 | applied (RLS e política de retención) |
| D-77 | Soft delete: `status` → `CANCELADA`, non remoção física | M68 §5 | applied (política de gestión) |

## 12. Preguntas abiertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M68-Q01 (Q-1) | ¿Qué retención aplica a las tablas de identidad (`access_logs`) y base legal? Fonte: §8 no define retención para esta tabla nueva. | asesor legal | §8 (columna retention); M68-R008 | política de retención por `country_code` y `status` | — (sin fuente para recomendación) |
| M68-Q02 (Q-2) | ¿Cuál es el flujo exacto de validación de horarios de visitante (emisores, plazos)? Fuente: M68-R003 "autorización previa". | a definir (sin dueño en la spec) | M68-R003; M68-AC002 | validación automática via autorización enum o texto libre; texto provisional | — (sin fuente para recomendación) |
| M68-Q03 (Q-3) | ¿Cuál matriz de permisos por papel de `consejo` para gestión de control de acceso? Fonte: RBAC planejado aún no codificado. | CPO | RBAC planejado; M68-AC003 | `consejo` somente lectura; sin alteración ni exclusión | — (sin fuente para recomendación) |
| M68-Q04 (Q-4) | ¿Cuál texto es-CO definitivo para mensajes de error y éxito? Fonte: M68 §6 "Respuestas (es-CO)" aún en borrador. | a definir (sin dueño en la spec) | M68-AC001..AC004 | mensajes en es-CO en el cuerpo de la respuesta | — (sin fuente para recomendación) |

## 13. Riesgos y dependencias

1. Conflito de numeração con catálogo (`docs/programa/catalogo-modulos.md`): M68-M69 no registrados, salto M67→M69. Registrar como M68-M69 o reindexar catálogo.
2. Dependencia de G-TENANT: RLS por `coproperty_id` es pré-requisito para CRUD de logs de acceso (G-TENANT abierto es bloqueador).
3. Dependencia de G-PLATFORM-ADMIN: roles de plataforma afetan gestión de control de acceso (G-PLATFORM-ADMIN abierto es bloqueador).
4. Integración con sistema de portaria: riesgo de compatibilidad con hardware existente; abstracción M74 mitiga.
5. Retenção Habeas Data en datos de visitante y PII (Ley 1581): `[PENDENTE-ASESOR]` antes de GA.

## 14. Fora de escopo

- Control de hardware físico (puertas, barreras, cerroizos) - fuera del escopo (infraestructura).
- Historico de personal de staff (foro; RH).
- Sistema de alarmas (foro; módulo de seguridad separado).

## 15. Backlog ejecutable

- M68-1: crear tablas `access_logs`, `visitor_management` con RLS por `coproperty_id` e policy `TO gestiaph_app`. Ésica E1 ext. Depende de G-TENANT.
- M68-2: roles `platform_operator`, `director`, `admin_ph` para control de acceso en `apps/api/src/auth/roles.ts`. Ésica E1 ext. Depende de G-PLATFORM-ADMIN.
- M68-3: APIs CRUD `/v1/acesso*` con Zod schema e validação es-CO. Ésica E1 ext.
- M68-4: validação de tipo, actor_tipo y regla de autorización por `coproperty_id`. Ésica E1 ext.
- M68-5: seed es-CO con 2 accesos y 2 visitas. Ésica E1 ext. Datos es-CO, idempotente.
- M68-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Ésica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdicción (multi-país)
- Jurisdicción aplicable: `CO`.
- Específico de Colombia: `America/Bogota`; es-CO. `actor_tipo` y `zonas` son campos obligatorios en el `country pack` CO. Retenção por Ley 1581 aplicable.
- Reaprovechable en otro país: estructura de tabla, RLS por escopo, CRUD API, paginación. Trocar só campos de actor_tipo/zonas por `country_pack`.
- Sin ramo de país en el núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residencia de datos en dispositivo por país: `[PENDENTE-ASESOR]` antes de expansión.

## Critérios de aceptación (verificación 2026-12-12)

Aceptación del GA solo con evidencia automatizada de los items abajo.
   270|
- **US/RN/T bajo medida:** US-1+RN-1/T-1/M68-AC001 (admin_ph crea registro de acceso ENTRADA/SALIDA; tipo y actor vinculado ao coproperty); US-2+RN-2/RN-2/T-2/M68-AC002 (crear visitante sin autorización previa → 400 `invalid_data`; requiere autorización); US-3+RN-4/RN-3/T-3/M68-AC003 (finalizar visita → status FINALIZADO); US-3+RN-5/RN-4/T-4/M68-AC004 (alterar dado → `access_audit_log` con `country_code`; respuesta 200). RN-1..RN-5: validación tipo/actor por `country_pack`; retención por Ley 1581 `[PENDENTE-ASESOR]`; autorización previa por residente/consejo; tiempo máximo 24 horas prorrogable; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
- **Cross-tenant / RLS regra C:** tabla `access_logs` nace con dueño/escopo, RLS fail-closed y toda policy nueva `TO gestiaph_app` (regra C; nunca `TO public`), y toda lectura de negocio continua filtrada por `coproperty_id` na API sob las policies de los módulos donos. Registro de A no aparece al activar B; remoção de membership some da lista y invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` lectura+actualización de propio registro; `admin_ph` cadastro+própria; `consejo` somente lectura del catálogo; `residente` ver propios logs y solicitar propia visita; textos es-CO, identificadores de API en inglés, fuso `America/Bogota`.
- **Seed es-CO, 2 copropiedades y 2 accesos/visitas:** «Conjunto Residencial Los Cedros» (Bogotá) y «Conjunto Residencial Altos del Río» (Medellín), usuarios es-CO de `admin_ph`, `director`, `consejo`, `iot_staff`, con textos es-CO y notificaciones sin contenido para probar aislamiento.
- **Matriz de partes testada (§3):** admin_ph crea registro de acceso, director vê catálogo, conselho filtra por status, residente vê propios logs y solicita visita; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
   330|