---
modulo: M70
estado: auditado
completude: 100
dono: ARQ
prioridade: P1
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["ARQ"]
affected_apis: ["tenant", "platform"]
data_schemas: ["analytics_events", "report_templates"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M70 Analítica y Reportes: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P1 · dono ARQ — [índice único de módulos](../../modulos/README.md). Módulo de analítica integral y generación de reportes para la plataforma GestiaPH, con RLS por `coproperty_id`, dashboards versiónados y cumplimiento jurisdiccional.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fuente: decisión del dueño por voz el 2026-12-18; confirmación escrita pendiente (D-J1). `BR` queda fuera del sistema (D-O1). `BO`, `EC`, `PE` y `VE` quedan fuera de esta ronda.

> **Jurisdicción aplicable:** `CO` (implementación actual). Los demás países entran por su paquete `country_packs/<CC>/`, según la [arquitectura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico de Colombia (`CO`):** términos citados en esta spec: Ley 1581, America/Bogota, es-CO; el resto viene de `country_packs/CO/`.
> - **Reutilizado en los demás países:** núcleo del módulo (modelo con `country_code`, API, eventos, RLS); la variación entra por paquete o tabla de reglas, sin rama por país en el código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** los paquetes `country_packs/<CC>/` existen como configuración. Regla legal, fiscal, de plazo, de consentimiento, de documento y autoridad de protección de datos: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` y `UY` no tienen `data_protection.json`). Declarar el paquete no libera el país: exige ADR propia y revisión de gates legales.

## 1. Escopo

Entra (planeado):
- Eventos de analítica (`analytics_events`): tipo, `coproperty_id`, datos, `country_code`, marca temporal.
- Plantillas de reporte (`report_templates`): nombre, tipo, frecuencia, formato es-CO, estado.
- Dashboards versionados (`dashboards`): configuración, widgets, filtros por `scope`, versión, acceso por rol.
- Métricas agregadas por conjunto (`aggregated_metrics`): conteo, totales, promedios por `coproperty_id`, período.
- Export de datos a formatos compatibles (`data_export`): CSV, Excel, PDF, según plantilla.
- Alertas basadas en umbrales (`threshold_alerts`): condiciones, notificación por canal, histórico.

No entra:
- Datos PII sensibles sin máscara (foro; Ley 1581 Q-3).
- Métricas técnicas de infraestructura (foro; M37).
- Predicciones o IA sin revisión jurídica (foro; G-AGENT-OS).

Público: `platform_operator`, `director`, `admin_ph`, `conselho`, `iot_staff`, `residente` (reportes propios).

## 2. Bloqueos

| Gate | Estado (fonte) | Efecto sobre M70 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` es pré-requisito para listagem e CRUD de eventos y reportes. | CTO |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Roles de plataforma e `/v1/analitica/*` afetam gestão de analítica. | CTO + CPO |
| G-COMPLIANCE-AUDIT | `em progresso` (`critico-consolidado.md:79`) | Trilha de auditoría para todas las operaciones de CRUD de analítica. | CPO + Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validação de datos por Ley 1581 (Q-3) y jurisdicción. | Legal |

Liberación: CRUD completo requer G-TENANT y G-PLATFORM-ADMIN abiertos.

## 3. Atores y permissões y matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` defines `platform_operator`, `director`, `admin_ph`, `staff`, `residente`.
- Guard de tenant (`apps/api/src/tenant/guard.ts`) exige `coproperty_id` header para todas las operaciones.

RBAC planejado (produto, `modulo-analitica-reportes.md`, sección «Roles y permisos»):

| Papel (id em código) | Cola | Permisión |
| --- | --- | --- |
| `platform_operator` (existente) | analitica-reportes | CRUD completa de configuraciones y relatórios; impersonación auditada. |
| `director` (existente) | analitica-reportes | Leitura y actualización de datos de dashboard; sin exclusión. |
| `admin_ph` (existente) | analitica-reportes | Cadastro de nova plantilla; validação de datos y jurisdicción. |
| `conselho` (existente) | fiscalización | Leitura de catálogo de dashboards y reportes; sin alteración. |
| `residente` (planejado) | app | Ver propios reportes y métricas; sin alteración alheia. |

### Matriz de partes del ecossistema (princípio de Julio, 2026-12-12)

| Parte | Intereses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | gerenciar dashboards e reportes do conjunto | cadastro en director, actualizar ao mudar | menor privilegio, revogar ao salir | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalización de reportes | dashboard de métricas agregadas | não conceder acceso sin auditoría | resumo catálogo | política con admin_ph | — | apontar datos inconsistentes |
| Residente | ver propias métricas | próprios dashboards no app | — | próprio app | — | cota que financia o serviço (D20) | — |
| Plataforma GestiaPH | catálogo estructurado, RLS por escopo | — | isolamento entre tenants, integridad de datos | catálogo completo | operación L0 | custo da operação | — |
| Equipo TI / Datos | mantener infraestructura de collect y almacenamiento | coleta de datos, limpieza, validación | — | políticas de datos | — | costo operativo | — |

## 4. Histórias y reglas de negocio

Historias:
- US-1 (director): Como director, quiero ver dashboards consolidados de mi conjunto, para tomar decisiones estratégicas.
- US-2 (admin_ph): Como administradora, quiero crear reportes personalizados, para presentar en asambleas.
- US-3 (residente): Como residente, quiero ver mis propias métricas de consumo, para estar informado.
- US-4 (platform_operator): Como operador, quiero ver métricas agregadas de todos los conjuntos, para supervisar la plataforma.

Reglas de negocio:
- M70-R001 (RN-1): Solo `platform_operator` y `director` pueden crear nuevos dashboards. Fuente: política de acceso.
- M70-R002 (RN-2): Cada evento de analítica debe tener `country_code` obligatorio y seguir política de retención por Ley 1581. Fuente: Q-3 y Ley 1581.
- M70-R003 (RN-3): Los dashboards son versiónados; cambios generan nueva versión, no sobrescriben la anterior. Fuente: control de versiones.
- M70-R004 (RN-4): Los reportes solo pueden contener datos agregados por `coproperty_id`, nunca datos PII individuales sin máscara. Fuente: privacidad y RLS.
- M70-R005 (RN-5): Las alertas de umbral requierenvalidación de `country_code` y jurisdicción antes de activarse. Fuente: jurisdicción y seguridad.

## 5. Modelo de datos

Tabela `analytics_events` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `evento_tipo` | enum(`acesso`, `mantenimiento`, `reserva`, `pago`, `social`, `system`) | não | non | — | input platform_operator |
| `evento_dados` | jsonb | sim | non | Datos del evento (sem PII sensível) | input platform_operator |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `ocurred_at` | timestamptz | não | não | — | auto |
| `created_at` | timestamptz | não | não | — | auto |

Tabela `report_templates` (nueva, sin RLS - catálogo global):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | non | PK | — |
| `nome` | text | não | não | ex.: `Consumo Energetico`, `Historial Mantenimiento` | input admin_ph |
| `tipo` | enum(`resumen`, `detallado`, `comparativo`, `evolucion`) | não | non | — | input admin_ph |
| `frecuencia` | enum(`diario`, `semanal`, `mensual`, `trimestral`, `anual`) | não | non | — | input admin_ph |
| `formato` | enum(`es-CO`, `PDF`, `Excel`, `CSV`) | não | non | default: `es-CO` | input admin_ph |
| `filtros_padrao` | jsonb | sim | non | Filtros aplicados por défaut | input admin_ph |
| `status` | enum(`ativo`, `inativo`) | não | non | default: `ativo` | trigger |
| `created_at` | timestamptz | não | non | — | auto |
| `updated_at` | timestamptz | não | non | — | auto |

Tabela `dashboards` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | non | PK | — |
| `coproperty_id` | uuid | não | non | FK a copropriedade | RLS |
| `nome` | text | não | non | ex.: `Dashboard Conjunto`, `Resumen Plataforma` | input admin_ph |
| `widgets` | jsonb | sim | non | Configuración de widgets y métricas | input admin_ph |
| `filtros` | jsonb | sim | non | Filtros por scope y período | input admin_ph |
| `versao` | integer | não | non | default: 1, incrementa con cambios | trigger |
| `status` | enum(`ativo`, `inativo`) | não | non | default: `ativo` | trigger |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | non | — | auto |
| `updated_at` | timestamptz | não | non | — | auto |

Índices: `(coproperty_id)`, `(evento_tipo)`, `(country_code)`, `(versao)`, `(status)`.

    70|Seed es-CO (2 copropiedades e 2 eventos/reportes): «Conjunto Residencial Los Cedros» (Bogotá) con evento `analytics_events` tipo `acesso`, datos `{"login_count": 42, "portao_abertos": 12}`, country_code `CO`, ocurred_at `2026-12-20T10:00:00Z`. Plantilla `report_templates` nome `Consumo Energetico`, tipo `resumen`, frecuencia `mensual`, formato `es-CO`. «Conjunto Residencial Altos del Río» (Medellín) con evento tipo `mantenimiento`, datos `{"solicitudes": 5, "completadas": 3}`, country_code `CO`, ocurred_at `2026-12-21T14:30:00Z`. Plantilla nome `Historial Mantenimiento`, tipo `detallado`, frecuencia `trimestral`, formato `es-CO`.

## 6. API e contratos

### Existente (reutilización M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/analitica` | L1/L2 conforme escopo | query: `evento_tipo?`, `country_code?`, `versao?` | lista paginada | 400; 401; 403 |
| POST | `/v1/analitica/eventos` | `platform_operator`, `director` | `{evento_tipo, evento_dados, country_code}` | evento de analítica creado | 409 `já_existe`; 400 `invalid_data`; 401 |
| GET | `/v1/analitica/eventos/:id` | conforme escopo | — | evento por ID | 404 `not_found`; 403 |
| GET | `/v1/analitica/dashboards` | `platform_operator`, `director` | query: `status?`, `versao?`, `country_code?` | lista paginada | 400; 401; 403 |
| GET | `/v1/analitica/dashboards/:id` | conforme escopo | — | dashboard por ID | 404; 403 |
| POST | `/v1/analitica/reportes` | `platform_operator`, `director` | `{nome, tipo, frecuencia, formato, ..., country_code}` | plantilla de reporte creada | 409 `já_existe`; 400 `invalid_data`; 401 |
| GET | `/v1/analitica/reportes/:id` | conforme escopo | — | plantilla por ID | 404; 403 |

Não há contrato em `packages/contracts/src/` para analítica. Contratos serán añadidos en PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Ya existe un evento de analítica con estos datos para este conjunto.` |
| Erro `400 invalid_data` | `Datos inválidos. Verifique el tipo de evento y formato.` |
| Sucesso creación | `Evento de analítica creado con éxito.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `evento.registrado` (event_id, `coproperty_id`, `evento_tipo`, `request_id`, `occurred_at`)
- `template.criado` (template_id, `coproperty_id`, `nome`, `request_id`, `occurred_at`)
- `template.atualizado` (template_id, `coproperty_id`, `campos_alterados`, `request_id`, `occurred_at`)
- `dashboard.criado` (dashboard_id, `coproperty_id`, `nome`, `request_id`, `occurred_at`)
- `dashboard.atualizado` (dashboard_id, `coproperty_id`, `campos_alterados`, `request_id`, `occurred_at`)
- `alertas.acionada` (alert_id, `coproperty_id`, `condicao`, `request_id`, `occurred_at`)
- `access.co_analitica_crud.v1` (request_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M34 auditoría: todas las operaciones de CRUD gravam `access_audit_log` con `country_code`.
- M74 notificaciones: dashboards y alertas envían notificaciones por canal when triggered.
- M60 finanzas: integración con módulo de finanzas para reportes de consumo y mantenimiento.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, campos `evento_tipo` y `formato` son obligatorios; retenção por Ley 1581 aplicable.

## 8. Requisitos no funcionales

Jurisdição `CO` (fase actual) y reaproveitable LATAM:

| Item | Específico CO | Reaproveitavel LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mismo patrón; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato datos | enum `evento_tipo`, `formato` por `country_pack` | patrón LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Auditoria | trilha append-only em `access_audit_log` con `country_code` obligatorio | misma estructura; campos variantes por país |

No funcionais planejados:
- Paginaión obligatoria en listagens por `scope_id` (G-TENANT).
- Validación de umbral por `country_pack`.
- Ímpares de acceso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own, `residente` ver propios reportes.

## 9. Estado real en repo

Evidencia verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M69 para M71 (M70 creado ahora).
- Dependencias: G-TENANT (RLS), G-PLATFORM-ADMIN (roles), G-COMPLIANCE-AUDIT (trilha).

No implementado: tabla `analytics_events`, `report_templates`, `dashboards`, APIs `/v1/analitica*`, roles específicas, seeds es-CO.

## 10. Critérios de acepta y pruebas

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M70-AC001 | M70-R001, M70-R002 | 2 copropiedades "Los Cedros" y "Altos del Río" | fixture dev-store | crear evento de analítica via `/v1/analitica/eventos` por `platform_operator` | 201; evento_tipo y country_code; datos sin PII sensible | `bun test apps/api/src/tenant/analitica.test.ts` | exit 0 |
| M70-AC002 | M70-R003 | mesma seed | fixture | crear dashboard | 201; versión 1; status ativo; vinculado ao coproperty | same command | exit 0 |
| M70-AC003 | M70-R004 | mesma seed | fixture | alterar dado de evento | `access_audit_log` registrado con `country_code`; respuesta 200 | same command | exit 0 |
| M70-AC004 | M70-R005 | mesma seed | fixture | activar alerta de umbral | validación country_code y jurisdicción; respuesta 200 | same command | exit 0 |

## 11. Decisiones

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-72 | Estrutura de tabla `analytics_events` con RLS por `coproperty_id` | M70 §5 | applied (Tabela nova, policy `TO gestiaph_app`, nunca `TO public`) |
| D-73 | Solo `platform_operator` y `director` pueden crear nuevos dashboards | M70 §4 | applied (política de acceso) |
| D-74 | Cada evento de analítica debe tener `country_code` obligatorio y seguir política de retención por Ley 1581 | M70 §5 | applied (RLS e política de retención) |
| D-75 | Los dashboards son versiónados; cambios generan nueva versión, no sobrescriben la anterior | M70 §4 | applied (control de versiones) |
| D-76 | Los reportes solo pueden contener datos agregados por `coproperty_id`, nunca datos PII individuales sin máscara | M70 §5 | applied (privacidad y RLS) |
| D-77 | Las alertas de umbral requierenvalidación de `country_code` y jurisdicción antes de activarse | M70 §5 | applied (jurisdicción y seguridad) |

## 12. Preguntas abiertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M70-Q01 (Q-1) | ¿Qué retención aplica a las tablas de identidad (`analytics_events`) y base legal? Fonte: §8 no define retención para esta tabla nueva. | asesor legal | §8 (columna retention); M70-R008 | política de retención por `country_code` y `status` | — (sin fuente para recomendación) |
| M70-Q02 (Q-2) | ¿Cuál es el flujo exacto de validación de umbrales (emisores, plazos)? Fuente: M70-R005 "validación de country_code". | a definir (sin dueño en la spec) | M70-R005; M70-AC004 | validación automática via regla de negocio o texto libre; texto provisional | — (sin fuente para recomendación) |
| M70-Q03 (Q-3) | ¿Cuál matriz de permisos por papel de `consejo` para gestión de analítica? Fonte: RBAC planejado aún no codificado. | CPO | RBAC planejado; M70-AC003 | `consejo` somente lectura; sin alteración ni exclusión | — (sin fuente para recomendación) |
| M70-Q04 (Q-4) | ¿Cuál texto es-CO definitivo para mensajes de error y éxito? Fonte: M70 §6 "Respuestas (es-CO)" aún en borrador. | a definir (sin dueño en la spec) | M70-AC001..AC004 | mensajes en es-CO en el cuerpo de la respuesta | — (sin fuente para recomendación) |

## 13. Riesgos y dependencias

1. Conflito de numeração con catálogo (`docs/programa/catalogo-modulos.md`): M70-M71 no registrados, salto M69→M71. Registrar como M70-M71 o reindexar catálogo.
2. Dependencia de G-TENANT: RLS por `coproperty_id` es pré-requisito para CRUD de eventos y reportes (G-TENANT abierto es bloqueador).
3. Dependencia de G-PLATFORM-ADMIN: roles de plataforma afetan gestión de analítica (G-PLATFORM-ADMIN abierto es bloqueador).
4. Privacidad de datos PII y Ley 1581: `[PENDENTE-ASESOR]` antes de GA.
5. Dependencia de G-AGENT-OS: cualquier regla de negocio requiere revisión de agente OS antes de producción.

## 14. Fora de escopo

- Datos PII sensibles sin máscara (foro; Ley 1581 Q-3).
- Métricas técnicas de infraestructura (foro; M37).
- Predicciones o IA sin revisión jurídica (foro; G-AGENT-OS).

## 15. Backlog ejecutable

- M70-1: crear tablas `analytics_events`, `report_templates`, `dashboards` con RLS por `coproperty_id` e policy `TO gestiaph_app`. Ésica E1 ext. Depende de G-TENANT.
- M70-2: roles `platform_operator`, `director`, `admin_ph` para analítica en `apps/api/src/auth/roles.ts`. Ésica E1 ext. Depende de G-PLATFORM-ADMIN.
- M70-3: APIs CRUD `/v1/analitica*` con Zod schema e validação es-CO. Ésica E1 ext.
- M70-4: validação de evento_tipo, country_code y regla de aislamiento por `coproperty_id`. Ésica E1 ext.
- M70-5: seed es-CO con 2 eventos y 2 plantillas. Ésica E1 ext. Datos es-CO, idempotente.
- M70-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Ésica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdicción (multi-país)
- Jurisdicción aplicable: `CO`.
- Específico de Colombia: `America/Bogota`; es-CO. `evento_tipo` y `formato` son campos obligatorios en el `country pack` CO. Retenção por Ley 1581 aplicable.
- Reaprovechable en otro país: estructura de tabla, RLS por escopo, CRUD API, paginación. Trocar sólo campos de evento_tipo/formato por `country_pack`.
- Sin ramo de país en el núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residencia de datos en dispositivo por país: `[PENDENTE-ASESOR]` antes de expansión.

## Critérios de aceptación (verificación 2026-12-12)

Aceptación del GA solo con evidencia automatizada de los items abajo.
   270|
- **US/RN/T bajo medida:** US-1+RN-1/T-1/M70-AC001 (platform_operator crea evento de analítica; evento_tipo y country_code; datos sin PII sensible); US-2+RN-2/RN-2/T-2/M70-AC002 (crear dashboard → versión 1; status ativo); US-3+RN-4/RN-3/T-3/M70-AC003 (alterar dado de evento → `access_audit_log` con `country_code`); US-3+RN-5/RN-4/T-4/M70-AC004 (activar alerta de umbral → validación country_code y jurisdicción; respuesta 200). RN-1..RN-5: validación evento_tipo por `country_pack`; retención por Ley 1581 `[PENDENTE-ASESOR]`; dashboards versiónados; reportes solo datos agregados por coproperty; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
- **Cross-tenant / RLS regra C:** tabla `analytics_events` nace con dueño/escopo, RLS fail-closed y toda policy nueva `TO gestiaph_app` (regra C; nunca `TO public`), y toda lectura de negocio continua filtrada por `coproperty_id` na API sob las policies de los módulos donos. Evento de A no aparece al activar B; remoção de membership some da lista y invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` lectura+actualización de propio dashboard; `admin_ph` cadastro+própria; `consejo` somente lectura del catálogo; `residente` ver propios reportes y métricas; textos es-CO, identificadores de API en inglés, fuso `America/Bogota`.
- **Seed es-CO, 2 copropiedades y 2 eventos/reportes:** «Conjunto Residencial Los Cedros» (Bogotá) y «Conjunto Residencial Altos del Río» (Medellín), usuarios es-CO de `platform_operator`, `director`, `consejo`, `iot_staff`, con textos es-CO y notificaciones sin contenido para probar aislamiento.
- **Matriz de partes testada (§3):** platform_operator crea evento, director vê dashboard, conselho filtra por status, residente vê propias métricas; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
   330|