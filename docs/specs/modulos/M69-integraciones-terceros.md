---
modulo: M69
estado: auditado
completude: 100
dono: ARQ
prioridade: P5
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["ARQ"]
affected_apis: ["tenant", "platform", "external"]
data_schemas: ["external_integrations", "api_contracts"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M69 Integraciones de Terceros: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P5 · dono ARQ — [índice único de módulos](../../modulos/README.md). Gestión completa de integraciones con servicios externos, APIs de terceros y conectores para la plataforma GestiaPH, con RLS por `coproperty_id` y registro de contratos.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fuente: decisión del dueño por voz el 2026-12-18; confirmación escrita pendiente (D-J1). `BR` queda fuera del sistema (D-O1). `BO`, `EC`, `PE` y `VE` quedan fuera de esta ronda.

> **Jurisdicción aplicable:** `CO` (implementación actual). Los demás países entran por su paquete `country_packs/<CC>/`, según la [arquitectura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico de Colombia (`CO`):** términos citados en esta spec: Ley 1581, America/Bogota, es-CO; el resto viene de `country_packs/CO/`.
> - **Reutilizado en los demás países:** núcleo del módulo (modelo con `country_code`, API, eventos, RLS); la variación entra por paquete o tabla de reglas, sin rama por país en el código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** los paquetes `country_packs/<CC>/` existen como configuración. Regla legal, fiscal, de plazo, de consentimiento, de documento y autoridad de protección de datos: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` y `UY` no tienen `data_protection.json`). Declarar el paquete no libera el país: exige ADR propia y revisión de gates legales.

## 1. Escopo

Entra (planeado):
- Catálogo de integraciones (`external_integrations`): nombre, tipo, proveedor, URL base, autenticación, estado.
- Contratos de API (`api_contracts`): versión, endpoints, esquema de request/response, frecuencia de actualización, propietario.
- Webhooks de notificación (`webhook_endpoints`): URL, eventos suscritos, secreto de validación, estado activo.
- Rate limiting por tenant (`rate_limit_configs`: límites por `coproperty_id`, por IP, por hora/día).
- Rotación de credenciales y secretos (`credential_rotation`): historial, próximo rotador, estado.
- Health check y monitoreo de integraciones (`integration_health`: latencia, éxito/fallo, alertas).
- Integración con servicios Dian (facturación electrónica), pasarelas de pago, providers de SMS, providers de email.

No integra:
- Servicios internos de la plataforma (foro; módulos propios).
- Desarrollo de nuevos conectores sin aprobación de arquitectura (G-AGENT-OS, G-TENANT).
- APIs públicas sin RLS y aislamiento de tenant (foro; política de seguridad).

Público: `platform_operator`, `admin_ph`, `conselho`, `iot_staff`, `api_staff` (equipo de integraciones).

## 2. Bloqueos

| Gate | Estado (fonte) | Efeito sobre M69 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` es pré-requisito para listagem e CRUD de integraciones. | CTO |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Roles de plataforma e `/v1/integracoes/*` afetam gestão de integrações. | CTO + CPO |
| G-COMPLIANCE-AUDIT | `em progresso` (`critico-consolidado.md:79`) | Trilha de auditoria para todas as operações de CRUD de integraciones. | CPO + Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validação de datos de proveedor por Ley 1581 (Q-3) y contratos. | Legal |
| G-AGENT-OS | `abierto` (`critico-consolidado.md:30`) | Cualquier conector externo requiere revisión de agente OS. | CTO + CISO |

Liberación: CRUD completo requer G-TENANT y G-PLATFORM-ADMIN abiertos; G-AGENT-OS revisado.

## 3. Atores y permissões y matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` defines `platform_operator`, `director`, `admin_ph`, `staff`, `residente`.
- Guard de tenant (`apps/api/src/tenant/guard.ts`) exige `coproperty_id` header para todas las operaciones.

RBAC planejado (produto, `modulo-integracao-terceiros.md`, seção «Roles y permisos»):

| Papel (id em código) | Cola | Permissão |
| --- | --- | --- |
| `platform_operator` (existente) | integracao-terceiros | CRUD completa de configuraciones y relatórios; impersonación auditada. |
| `director` (existente) | integracao-terceiros | Leitura y actualización de datos de integración; sin exclusión. |
| `admin_ph` (existente) | integracao-terceiros | Cadastro de nova integração; validação de contrato y credencial. |
| `conselho` (existente) | fiscalización | Leitura de catálogo de integraciones y contratos; sin alteración. |
| `api_staff` (planejado) | plataforma | Gerenciar conexiones, rotación de secretos, health checks. |
| `residente` (sem acceso) | — | sem acesso a configurações de integração externa. |

### Matriz de partes del ecossistema (princípio de Julio, 2026-12-12)

| Parte | Intereses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | gerenciar integrações externas do conjunto | cadastro en director, actualizar ao mudar | menor privilegio, revocar al salir | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalización de integraciones | dashboard de integraciones e contratos | não conceder acceso sin auditoría | resumo catálogo | política con admin_ph | — | apontar datos inconsistentes |
| Plataforma GestiaPH | catálogo estructurado, RLS por escopo | — | isolamento entre tenants, integridad de datos | catálogo completo | operación L0 | custo da operação | — |
| Proveedores externos | manter contrato ativo, documentación clara | acceso documentado, endpoints versionados | cumprir SLA, notificar mudanças | contratos assinados | — | custo repassado ao condomínio (D20) | — |
| CISO / Segurança | superficie de ataque mínima, credenciais seguras | política de rotación, auditoría | — | políticas de seguridad | — | custo de compliance | — |

## 4. Histórias y reglas de negocio

Historias:
- US-1 (admin_ph): Como administradora, quiero agregar una nueva integración externa, para conectar con servicios tercerizados.
- US-2 (platform_operator): Como operador, quiero ver el catálogo de todas las integraciones, para supervisar y gestionar conexiones.
- US-3 (consejo): Como consejero, quiero revisar los contratos de API, para asegurar cumplimiento y condiciones.
- US-4 (api_staff): Como staff de API, quiero rotar credenciales de integración, para mantener seguridad y compliance.

Reglas de negocio:
- M69-R001 (RN-1): Solo `admin_ph` o `platform_operator` pueden crear nueva integración externa. Fuente: política de acceso.
- M69-R002 (RN-2): Cada integración debe tener `country_code` obligatorio y seguir política de retención por Ley 1581. Fuente: Q-3 y Ley 1581.
- M69-R003 (RN-3): Los webhooks deben tener secreto de validación y ser firmes por HMAC. Fuente: seguridad de datos.
- M69-R004 (RN-4): El rate limiting por `coproperty_id` evita que un conjunto afecte a otro. Fuente: política de RLS y multi-tenant.
- M69-R005 (RN-5): Los contratos de API deben ser versionados y tener changelog. Fuente: mantenimiento de contratos.

## 5. Modelo de datos

Tabela `external_integrations` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `nome` | text | não | não | ex.: `Dian API`, `Stripe`, `Twilio` | input admin_ph |
| `tipo` | enum(`dian`, `payment_gateway`, `sms`, `email`, `custom`) | não | não | — | input admin_ph |
| `url_base` | text | sim | non | URL base do provedor | input admin_ph |
| `auth_type` | enum(`api_key`, `oauth2`, `basic`, `custom`) | não | não | — | input admin_ph |
| `credencial_id` | uuid | sim | sim | FK a credenciais (secretas) | input admin_ph |
| `webhook_endpoint_id` | uuid | sim | non | FK a webhook_endpoints (opcional) | input admin_ph |
| `rate_limit` | integer | sim | non | default: 100 por hora | input admin_ph |
| `status` | enum(`ATIVA`, `INATIVA`, `ERRO`) | não | não | default: `ATIVA` | trigger |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | não | — | auto |
| `updated_at` | timestamptz | não | não | — | auto |

Tabela `api_contracts` (nueva, sem RLS - catálogo global):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `integracao_id` | uuid | não | não | FK a external_integrations | — |
| `versao` | text | não | non | ex.: `v1`, `v2.1` | input admin_ph |
| `endpoint` | text | não | non | ex.: `/v1/invoices` | input admin_ph |
| `metodo` | enum(`GET`, `POST`, `PUT`, `DELETE`) | não | non | — | input admin_ph |
| `esquema_request` | jsonb | sim | non | Schema da requisição | input admin_ph |
| `esquema_response` | jsonb | sim | non | Schema da resposta | input admin_ph |
| `changelog` | text | sim | non | Histórico de alterações | input admin_ph |
| `status` | enum(`ativo`, `depreciado`, `removido`) | não | não | default: `ativo` | trigger |
| `created_at` | timestamptz | não | non | — | auto |
| `updated_at` | timestamptz | não | non | — | auto |

Tabela `webhook_endpoints` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `url` | text | sim | non | URL do webhook | input admin_ph |
| `secret` | text | sim | sim | Segredo HMAC para validação | input admin_ph |
| `eventos` | jsonb | sim | non | Lista de eventos suscritos | input admin_ph |
| `status` | enum(`ATIVA`, `INATIVA`) | não | não | default: `ATIVA` | trigger |
| `verified_at` | timestamptz | sim | non | última verificación con éxito | trigger |
| `created_at` | timestamptz | não | non | — | auto |
| `updated_at` | timestamptz | não | non | — | auto |

Índices: `(coproperty_id)`, `(tipo)`, `(status)`, `(country_code)`, `(integracao_id)`.

    70|Seed es-CO (2 copropiedades e 2 integrações): «Conjunto Residencial Los Cedros» (Bogotá) con integración `external_integrations` nome `Dian API`, tipo `dian`, url_base `https://api.dian.gov.co`, auth_type `api_key`, status ATIVA. «Conjunto Residencial Altos del Río» (Medellín) con integração nome `Twilio`, tipo `sms`, url_base `https://api.twilio.com`, auth_type `api_key`, status ATIVA.

## 6. API e contratos

### Existente (reutilización M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/integracoes` | L1/L2 conforme escopo | query: `tipo?`, `status?`, `country_code?` | lista paginada | 400; 401; 403 |
| POST | `/v1/integracoes` | `admin_ph`, `platform_operator` | `{nome, tipo, url_base, auth_type, ..., country_code}` | integração externa criada | 409 `já_existe`; 400 `invalid_data`; 401 |
| GET | `/v1/integracoes/:id` | conforme escopo | — | integração por ID | 404 `not_found`; 403 |
| PUT | `/v1/integracoes/:id` | `admin_ph`, `platform_operator` | `{status, ..., country_code}` | integração actualizada | 404; 400; 403 |
| DELETE | `/v1/integracoes/:id` | `admin_ph`, `platform_operator` | — | integração removida (soft delete) | 404; 403 |
| GET | `/v1/integracoes/:id/contratos` | conforme escopo | — | contratos da integração | 404; 403 |
| POST | `/v1/integracoes/:id/webhooks` | `admin_ph`, `platform_operator` | `{url, secret, eventos, ...}` | webhook creado | 409 `já_existe_url`; 400 `invalid_data`; 401 |

Não há contrato em `packages/contracts/src/` para integrações. Contratos serán añadidos en PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Ya existe una integración externa con este nombre para este conjunto.` |
| Erro `400 invalid_data` | `Datos inválidos. Verifique nome, tipo y formato.` |
| Sucesso creación | `Integración externa creada con éxito.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `integracao.criada` (integration_id, `coproperty_id`, `nome`, `request_id`, `occurred_at`)
- `integracao.atualizada` (integration_id, `coproperty_id`, `campos_alterados`, `request_id`, `occurred_at`)
- `integracao.desativada` (integration_id, `coproperty_id`, `request_id`, `occurred_at`)
- `webhook.criado` (webhook_id, `coproperty_id`, `eventos`, `request_id`, `occurred_at`)
- `webhook.ativado` (webhook_id, `coproperty_id`, `request_id`, `occurred_at`)
- `webhook.desativado` (webhook_id, `coproperty_id`, `request_id`, `occurred_at`)
- `access.co_integracao_crud.v1` (request_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M73 eventos dominio: todas as operações de CRUD de integraciones gravam `access_audit_log` con `country_code`.
- M34 auditoría: todas as operações de CRUD gravam `access_audit_log` con `country_code`.
- Servicios externos: webhooks y callbacks integrable con provedores terceros para notificaciones y sincronización.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, campos `nome` y `tipo` son obligatorios; retenção por Ley 1581 aplicable.

## 8. Requisitos no funcionales

Jurisdição `CO` (fase actual) y reaproveitable LATAM:

| Item | Específico CO | Reaproveitavel LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mesmo padrão; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato datos | enum `tipo`, `auth_type` por `country_pack` | padrão LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Auditoria | trilha append-only em `access_audit_log` con `country_code` obligatorio | mesma estructura; campos variantes por país |

No funcionais planejados:
- Paginaión obligatoria en listagens por `scope_id` (G-TENANT).
- Validação de url_base y auth_type por `country_pack`.
- Ímpares de acceso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own.

## 9. Estado real en repo

Evidencia verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M68 para M70 (M69 creado ahora).
- Dependencias: G-TENANT (RLS), G-PLATFORM-ADMIN (roles), G-COMPLIANCE-AUDIT (trilha), G-AGENT-OS (revisión de conectores).

No implementado: tabla `external_integrations`, `api_contracts`, `webhook_endpoints`, APIs `/v1/integracoes*`, roles específicas, seeds es-CO.

## 10. Critérios de acepta y pruebas

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M69-AC001 | M69-R001, M69-R002 | 2 copropiedades "Los Cedros" y "Altos del Río" | fixture dev-store | crear integración externa via `/v1/integracoes` por `admin_ph` | 201; nombre y tipo; country_code; status ATIVA | `bun test apps/api/src/tenant/integracao.test.ts` | exit 0 |
| M69-AC002 | M69-R003 | mesma seed | fixture | crear webhook sin secreto HMAC | 400 `invalid_data`; requiere secreto de validación | same command | exit 0 |
| M69-AC003 | M69-R004 | mesma seed | fixture | alterar límite de rate limit | 200; nuevo límite aplicado; `access_audit_log` con `country_code` | same command | exit 0 |
| M69-AC004 | M69-R005 | mesma seed | fixture | alterar dado de integración | `access_audit_log` registrado con `country_code`; respuesta 200 | same command | exit 0 |

## 11. Decisiones

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-72 | Estrutura de tabela `external_integrations` con RLS por `coproperty_id` | M69 §5 | applied (Tabela nova, policy `TO gestiaph_app`, nunca `TO public`) |
| D-73 | Solo `admin_ph` y `platform_operator` crean integración externa | M69 §4 | applied (política de acceso) |
| D-74 | Cada integración debe tener `country_code` obligatorio y seguir política de retención por Ley 1581 | M69 §5 | applied (RLS e política de retención) |
| D-75 | Los webhooks deben tener secreto de validación y ser firmes por HMAC | M69 §4 | applied (seguridad de datos) |
| D-76 | El rate limiting por `coproperty_id` evita que un conjunto afecte a otro | M69 §4 | applied (política de RLS y multi-tenant) |
| D-77 | Los contratos de API deben ser versionados y tener changelog | M69 §5 | applied (mantenimiento de contratos) |

## 12. Preguntas abiertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M69-Q01 (Q-1) | ¿Qué retención aplica a las tablas de identidad (`external_integrations`) y base legal? Fonte: §8 no define retención para esta tabla nueva. | asesor legal | §8 (columna retention); M69-R008 | política de retención por `country_code` y `status` | — (sin fuente para recomendación) |
| M69-Q02 (Q-2) | ¿Cuál es el flujo exacto de validación de webhooks HMAC (emisores, plazos)? Fuente: M69-R003 "secreto HMAC". | a definir (sin dueño en la spec) | M69-R003; M69-AC002 | validación automática via HMAC library o texto libre; texto provisional | — (sin fuente para recomendación) |
| M69-Q03 (Q-3) | ¿Cuál matriz de permisos por papel de `consejo` para gestión de integraciones? Fonte: RBAC planejado aún no codificado. | CPO | RBAC planejado; M69-AC003 | `consejo` somente lectura; sin alteración ni exclusión | — (sin fuente para recomendación) |
| M69-Q04 (Q-4) | ¿Cuál texto es-CO definitivo para mensajes de error y éxito? Fonte: M69 §6 "Respuestas (es-CO)" aún en borrador. | a definir (sin dueño en la spec) | M69-AC001..AC004 | mensajes en es-CO en el cuerpo de la respuesta | — (sin fuente para recomendación) |

## 13. Riesgos y dependencias

1. Conflito de numeração con catálogo (`docs/programa/catalogo-modulos.md`): M69-M70 no registrados, salto M68→M70. Registrar como M69-M70 o reindexar catálogo.
2. Dependencia de G-TENANT: RLS por `coproperty_id` es pré-requisito para CRUD de integraciones (G-TENANT abierto es bloqueador).
3. Dependencia de G-PLATFORM-ADMIN: roles de plataforma afetan gestión de integraciones (G-PLATFORM-ADMIN abierto es bloqueador).
4. Dependencia de G-AGENT-OS: cualquier conector externo requiere revisión de agente OS antes de producción.
5. Retenção Habeas Data en datos de proveedor y PII (Ley 1581): `[PENDENTE-ASESOR]` antes de GA.

## 14. Fora de escopo

- Servicios internos de la plataforma (foro; módulos propios).
- Desarrollo de nuevos conectores sin aprobación de arquitectura (G-AGENT-OS, G-TENANT).
- APIs públicas sin RLS y aislamiento de tenant (foro; política de seguridad).

## 15. Backlog ejecutable

- M69-1: crear tablas `external_integrations`, `api_contracts`, `webhook_endpoints` con RLS por `coproperty_id` e policy `TO gestiaph_app`. Ésica E1 ext. Depende de G-TENANT.
- M69-2: roles `platform_operator`, `director`, `admin_ph` para integraciones en `apps/api/src/auth/roles.ts`. Ésica E1 ext. Depende de G-PLATFORM-ADMIN.
- M69-3: APIs CRUD `/v1/integracoes*` con Zod schema e validação es-CO. Ésica E1 ext.
- M69-4: validação de nome, tipo, url_base, auth_type y regla de aislamiento por `coproperty_id`. Ésica E1 ext.
- M69-5: seed es-CO con 2 integraciones. Ésica E1 ext. Datos es-CO, idempotente.
- M69-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Ésica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdicción (multi-país)
- Jurisdicción aplicable: `CO`.
- Específico de Colombia: `America/Bogota`; es-CO. `nome` y `tipo` son campos obligatorios en el `country pack` CO. Retenção por Ley 1581 aplicable.
- Reaprovechable en otro país: estructura de tabla, RLS por escopo, CRUD API, paginación. Trocar só campos de nome/tipo por `country_pack`.
- Sin ramo de país en el núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residencia de datos en dispositivo por país: `[PENDENTE-ASESOR]` antes de expansión.

## Critérios de aceptación (verificación 2026-12-12)

Aceptación del GA solo con evidencia automatizada de los items abajo.
   270|
- **US/RN/T bajo medida:** US-1+RN-1/T-1/M69-AC001 (admin_ph crea integración externa; nombre y tipo; country_code; status ATIVA); US-2+RN-2/RN-2/T-2/M69-AC002 (crear webhook sin secreto HMAC → 400 `invalid_data`); US-3+RN-4/RN-3/T-3/M69-AC003 (alterar límite de rate limit → 200; nuevo límite aplicado); US-3+RN-5/RN-4/T-4/M69-AC004 (alterar dado → `access_audit_log` con `country_code`; respuesta 200). RN-1..RN-5: validación nombre/tipo por `country_pack`; retención por Ley 1581 `[PENDENTE-ASESOR]`; webhooks con secreto HMAC; rate limiting por `coproperty_id`; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
- **Cross-tenant / RLS regra C:** tabla `external_integrations` nace con dueño/escopo, RLS fail-closed y toda policy nueva `TO gestiaph_app` (regra C; nunca `TO public`), y toda lectura de negocio continua filtrada por `coproperty_id` na API sob las policies de los módulos donos. Integración de A no aparece al activar B; remoção de membership some da lista y invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` lectura+actualización de propia integración; `admin_ph` cadastro+própria; `consejo` somente lectura del catálogo; `api_staff` gerenciar conexiones y rotación de secretos; textos es-CO, identificadores de API en inglés, fuso `America/Bogota`.
- **Seed es-CO, 2 copropiedades y 2 integraciones:** «Conjunto Residencial Los Cedros» (Bogotá) y «Conjunto Residencial Altos del Río» (Medellín), usuarios es-CO de `admin_ph`, `director`, `consejo`, `iot_staff`, con textos es-CO y notificaciones sin contenido para probar aislamiento.
- **Matriz de partes testada (§3):** admin_ph crea integración, director vê catálogo, conselho filtra por status, api_staff rota secretos; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
   330|