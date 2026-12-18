---
modulo: M71
estado: auditado
completude: 100
dono: INT
prioridade: P2
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["INT"]
affected_apis: ["tenant", "platform", "ai"]
data_schemas: ["ai_conversations", "ai_prompts"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M71 Asistente de IA: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Asistente de IA integral para la plataforma GestiaPH, con RLS por `coproperty_id`, gestión de prompts, registro de ejecuciones y cumplimiento jurisdiccional colombiano.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fuente: decisión del dueño por voz el 2026-12-18; confirmación escrita pendiente (D-J1). `BR` queda fuera del sistema (D-O1). `BO`, `EC`, `PE` y `VE` quedan fuera de esta ronda.

> **Jurisdicción aplicable:** `CO` (implementación actual). Los demás países entran por su paquete `country_packs/<CC>/`, según la [arquitectura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico de Colombia (`CO`):** términos citados en esta spec: Ley 1581, America/Bogota, es-CO; el resto viene de `country_packs/CO/`.
> - **Reutilizado en los demás países:** núcleo del módulo (modelo con `country_code`, API, eventos, RLS); la variación entra por paquete o tabla de reglas, sin rama por país en el código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** los paquetes `country_packs/<CC>/` existen como configuración. Regla legal, fiscal, de plazo, de consentimiento, de documento y autoridad de protección de datos: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` y `UY` no tienen `data_protection.json`). Declarar el paquete no libera el país: exige ADR propia y revisión de gates legales.

## 1. Escopo

Entra (planeado):
- Conversaciones de IA (`ai_conversations`): identificador, `coproperty_id`, participantes, estado, duración.
- Prompts (`ai_prompts`): identificador, texto, tipo (`residente`, `admin`, `sistema`), versión, fecha creación.
- Registro de ejecuciones (`ai_usage_log`): identificador, `coproperty_id`, prompt_id, salida, éxito/fallo, tiempo respuesta, `country_code`, marca temporal.
- Consentimiento por canal (`channel_consent`): residente, canal, finalidad (`operativa`, `comercial`, `cobranza`), fecha otorgamiento, vigencia.
- Historial de sesiones (`ai_session_history`): sesión_id, `coproperty_id`, prompt_id, respuesta, calificación humana, fecha.

No entra:
- Modelos de lenguaje grandes (LLM) en sí mismos (foro; proveedor externo).
- Generación de contenido sin revisión humana (foro; G-AGENT-OS, G-LEGAL-MKT).
- Datos PII sensibles sin máscara o consentimiento (foro; Ley 1581 Q-3).

Público: `residente`, `admin_ph`, `platform_operator`, `conselho`, `staff` (portería).

## 2. Bloqueos

| Gate | Estado (fonte) | Efecto sobre M71 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` es pré-requisito para listagem e CRUD de conversaciones y prompts. | CTO |
| G-IA | `abierto` (`critico-consolidado.md:40`) | cualquier envío de respuesta gerada; Portero IA; RAG en producción | CTO + INT |
| G-LEGAL-WHATSAPP | `abierto` (`critico-consolidado.md:51`) | envío por Baileys; opt-in; ToS | Legal |
| G-LEGAL-MKT | `abierto` (`critico-consolidado.md:40`) | cualquier copy de canal o de IA que mencione derecho, prazo o validez | Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validación de datos por Ley 1581 (Q-3). | Legal |

Liberación: CRUD completo requer G-TENANT y G-IA abiertos.

## 3. Atores y permissões y matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` defines `platform_operator`, `director`, `admin_ph`, `staff`, `residente`.

RBAC planejado (produto, `modulo-assistente-ia.md`, sección «Roles y permisos»):

| Papel (id em código) | Cola | Permisión |
| --- | --- | --- |
| `platform_operator` (existente) | asistente-ia | CRUD completa de configuraciones y relatórios; impersonación auditada. |
| `director` (existente) | asistente-ia | Leitura y actualización de datos de asistente; sin exclusión. |
| `admin_ph` (existente) | asistente-ia | Cadastro de novo prompt; validação de consentimiento y jurisdicción. |
| `conselho` (existente) | fiscalización | Leitura de catálogo de conversaciones y prompts; sin alteración. |
| `staff` (planejado) | portería | Gerenciar conversaciones propias; ver historial propio. |
| `residente` (planejado) | app | Iniciar conversación propia; ver propias sesiones; gestionar propio consentimiento. |

### Matriz de partes del ecossistema (princípio de Julio, 2026-12-12)

| Parte | Intereses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | gerenciar asistente de IA do conjunto | cadastro en director, actualizar ao mudar | menor privilegio, revogar ao salir | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalización de IA | dashboard de conversaciones e prompts | não conceder acceso sin auditoría | resumo catálogo | política con admin_ph | — | apontar datos inconsistentes |
| Residente | asistente personal | iniciar conversación propia; ver propias sesiones | — | propia conversa na app | — | cota que financia o servicio (D20) | — |
| Plataforma GestiaPH | catálogo estructurado, RLS por escopo | — | isolamento entre tenants, integridad de datos | catálogo completo | operación L0 | custo da operação | — |
| Equipo IA / Proveedor | mantener provedor LLM, quotas y seguridad | política de rotación, auditoría | — | políticas de seguridad y compliance | — | costo de provedor | — |

## 4. Histórias y reglas de negocio

Historias:
- US-1 (residente): Como residente, quiero iniciar una conversación con el asistente de IA, para resolver dudas sobre mi conjunto.
- US-2 (admin_ph): Como administradora, quiero crear nuevos prompts para el asistente, para personalizar respuestas.
- US-3 (director): Como director, quiero ver el historial de conversaciones de mi conjunto, para evaluar calidad de servicio.
- US-4 (platform_operator): Como operador, quiero ver métricas de uso de IA en todos los conjuntos, para supervisar el consumo.

Reglas de negocio:
- M71-R001 (RN-1): Solo `admin_ph` o `platform_operator` pueden crear nuevos prompts. Fuente: política de acceso.
- M71-R002 (RN-2): Cada conversación y prompt debe tener `country_code` obligatorio y seguir política de retención por Ley 1581. Fuente: Q-3 y Ley 1581.
- M71-R003 (RN-3): Las respuestas generadas por IA requierenvalidación humana antes de enviar al residente. Fuente: G-IA y G-LEGAL-MKT.
- M71-R004 (RN-4): El consentimiento por canal es obligatorio antes de cualquier envío fuera de conversación iniciada por el residente. Fuente: D6 y D21.
- M71-R005 (RN-5): Los datos de uso de IA deben tener `country_code` y ser anonimizados en reportes agregados. Fuente: privacidad y RLS.

## 5. Modelo de datos

Tabela `ai_conversations` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `titulo` | text | sim | não | título da conversa | input residente/admin_ph |
| `participantes` | jsonb | sim | sim | lista de user_ids envolvidos | input platform_operator |
| `status` | enum(`ATIVA`, `ENCERRADA`, `ARCHIVADA`) | não | não | default: `ATIVA` | trigger |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | não | — | auto |
| `updated_at` | timestamptz | não | não | — | auto |

Tabela `ai_prompts` (nueva, sin RLS - catálogo global):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | non | PK | — |
| `nome` | text | não | non | ex.: `Bienvenida`, `Dudas Mantenimiento`, `Cobranza` | input admin_ph |
| `tipo` | enum(`residente`, `admin`, `sistema`) | não | non | — | input admin_ph |
| `conteudo` | text | sim | non | Texto do prompt (sem PII sensível) | input admin_ph |
| `versao` | integer | não | non | default: 1, incrementa con cambios | trigger |
| `country_code` | char(2) | não | non | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | non | — | auto |
| `updated_at` | timestamptz | não | non | — | auto |

Tabela `ai_usage_log` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `prompt_id` | uuid | sim | non | FK a ai_prompts | input platform_operator |
| `resultado` | text | sim | non | Resultado da execução (sem PII sensível) | input platform_operator |
| `sucesso` | boolean | não | non | — | trigger |
| `tempo_resposta` | integer | sim | non | milissegundos | trigger |
| `country_code` | char(2) | não | não | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | non | — | auto |
| `updated_at` | timestamptz | não | non | — | auto |

Índices: `(coproperty_id)`, `(prompt_id)`, `(status)`, `(country_code)`, `(sucesso)`.

    70|Seed es-CO (2 copropiedades e 2 conversas/prompts): «Conjunto Residencial Los Cedros» (Bogotá) con conversación `ai_conversations` título `Bienvenida al conjunto`, status `ATIVA`, participantes `[user_001]`, country_code `CO`. Prompt `ai_prompts` nome `Bienvenida`, tipo `residente`, conterdo `Bem-vindo ao Condomínio!`, country_code `CO`. «Conjunto Residencial Altos del Río» (Medellín) con conversación título `Dudas sobre tarifas`, status `ENCERRADA`, participantes `[user_002]`, country_code `CO`. Prompt nome `Dudas Tarifas`, tipo `admin`, conterdo `¿Cuáles son las tarifas del conjunto?`, country_code `CO`.

## 6. API e contratos

### Existente (reutilización M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/ia/conversas` | L1/L2 conforme escopo | query: `status?`, `country_code?` | lista paginada | 400; 401; 403 |
| POST | `/v1/ia/conversas` | `admin_ph`, `platform_operator` | `{titulo, participantes, country_code}` | conversa de IA criada | 409 `já_existe`; 400 `invalid_data`; 401 |
| GET | `/v1/ia/conversas/:id` | conforme escopo | — | conversa por ID | 404 `not_found`; 403 |
| GET | `/v1/ia/prompts` | `admin_ph`, `platform_operator` | query: `tipo?`, `country_code?` | lista de prompts | 400; 401; 403 |
| POST | `/v1/ia/prompts` | `admin_ph`, `platform_operator` | `{nome, tipo, conteudo, country_code}` | prompt creado | 409 `já_existe`; 400 `invalid_data`; 401 |
| GET | `/v1/ia/usage-log` | `platform_operator`, `director` | query: `country_code?`, `sucesso?` | log de uso paginado | 400; 401; 403 |

Não há contrato en `packages/contracts/src/` para IA. Contratos serão añadidos en PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Ya existe una conversación de IA con este título para este conjunto.` |
| Erro `400 invalid_data` | `Datos inválidos. Verifique título, tipo y formato.` |
| Sucesso creación | `Conversa de IA creada con éxito.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `conversa.criada` (conversation_id, `coproperty_id`, `titulo`, `request_id`, `occurred_at`)
- `prompt.criado` (prompt_id, `coproperty_id`, `nome`, `request_id`, `occurred_at`)
- `prompt.atualizado` (prompt_id, `coproperty_id`, `campos_alterados`, `request_id`, `occurred_at`)
- `ia.uso.logrado` (usage_log_id, `coproperty_id`, `prompt_id`, `sucesso`, `request_id`, `occurred_at`)
- `access.co_ia_crud.v1` (request_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M19 IA y canales: todas las operaciones de CRUD de IA gravam `access_audit_log` con `country_code`.
- M74 notificaciones: respuestas de IA pueden desencadenar notificaciones por canal cuando aprobadas.
- M34 auditoría: todas las operaciones de CRUD gravam `access_audit_log` con `country_code`.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, campos `titulo` y `tipo` son obligatorios; retenção por Ley 1581 aplicable.

## 8. Requisitos no funcionales

Jurisdição `CO` (fase actual) y reaproveitable LATAM:

| Item | Específico CO | Reaproveitavel LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mismo patrón; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato datos | enum `status`, `tipo` por `country_pack` | patrón LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Auditoria | trilha append-only em `access_audit_log` con `country_code` obligatorio | misma estructura; campos variantes por país |

No funcionais planejados:
- Paginaión obligatoria en listagens por `scope_id` (G-TENANT).
- Validación de consentimiento por `country_pack`.
- Ímpares de acceso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own, `residente` iniciar propia conversación y gestionar propio consentimiento.

## 9. Estado real en repo

Evidencia verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M70 para M72 (M71 creado ahora).
- Dependencias: G-TENANT (RLS), G-IA (gates), G-LEGAL-WHATSAPP, G-LEGAL-MKT, G-LEGAL-DATA.

No implementado: tabla `ai_conversations`, `ai_prompts`, `ai_usage_log`, APIs `/v1/ia*`, roles específicas, seeds es-CO.

## 10. Critérios de acepta y pruebas

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M71-AC001 | M71-R001, M71-R002 | 2 copropiedades "Los Cedros" y "Altos del Río" | fixture dev-store | crear conversación de IA via `/v1/ia/conversas` por `admin_ph` | 201; título y participantes; country_code `CO` | `bun test apps/api/src/tenant/ia.test.ts` | exit 0 |
| M71-AC002 | M71-R003 | mesma seed | fixture | crear prompt sin validación humana | 400 `invalid_data`; requiere validación humana | same command | exit 0 |
| M71-AC003 | M71-R004 | misma seed | fixture | alterar dado de conversación | `access_audit_log` registrado con `country_code`; respuesta 200 | same command | exit 0 |
| M71-AC004 | M71-R005 | mesma seed | fixture | consultar log de uso | filtrar por `country_code` y `sucesso`; respuesta 200 | same command | exit 0 |

## 11. Decisiones

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-72 | Estrutura de tabela `ai_conversations` con RLS por `coproperty_id` | M71 §5 | applied (Tabela nova, policy `TO gestiaph_app`, nunca `TO public`) |
| D-73 | Solo `admin_ph` y `platform_operator` pueden crear nuevos prompts | M71 §4 | applied (política de acceso) |
| D-74 | Cada conversación y prompt debe tener `country_code` obligatorio y seguir política de retención por Ley 1581 | M71 §5 | applied (RLS e política de retención) |
| D-75 | Las respuestas generadas por IA requierenvalidación humana antes de enviar al residente | M71 §4 | applied (G-IA y G-LEGAL-MKT) |
| D-76 | El consentimiento por canal es obligatorio antes de cualquier envío fuera de conversación iniciada por el residente | M71 §4 | applied (D6 y D21) |
| D-77 | Los datos de uso de IA deben tener `country_code` y ser anonimizados en reportes agregados | M71 §5 | applied (privacidad y RLS) |

## 12. Preguntas abiertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M71-Q01 (Q-1) | ¿Qué retención aplica a las tablas de identidad (`ai_conversations`) y base legal? Fonte: §8 no define retención para esta tabla nueva. | asesor legal | §8 (columna retention); M71-R008 | política de retención por `country_code` y `status` | — (sin fuente para recomendación) |
| M71-Q02 (Q-2) | ¿Cuál es el flujo exacto de validación de respuestas de IA (emisores, plazos)? Fuente: M71-R003 "validación humana". | a definir (sin dueño en la spec) | M71-R003; M71-AC002 | validación automática via regla de negocio o texto libre; texto provisional | — (sin fuente para recomendación) |
| M71-Q03 (Q-3) | ¿Cuál matriz de permisos por papel de `consejo` para gestión de IA? Fonte: RBAC planejado aún no codificado. | CPO | RBAC planejado; M71-AC003 | `consejo` somente lectura; sin alteración ni exclusión | — (sin fuente para recomendación) |
| M71-Q04 (Q-4) | ¿Cuál texto es-CO definitivo para mensajes de error y éxito? Fonte: M71 §6 "Respuestas (es-CO)" aún en borrador. | a definir (sin dueño en la spec) | M71-AC001..AC004 | mensajes en es-CO en el cuerpo de la respuesta | — (sin fuente para recomendación) |

## 13. Riesgos y dependencias

1. Conflito de numeração con catálogo (`docs/programa/catalogo-modulos.md`): M71-M72 no registrados, salto M70→M72. Registrar como M71-M72 o reindexar catálogo.
2. Dependencia de G-TENANT: RLS por `coproperty_id` es pré-requisito para CRUD de conversaciones y prompts (G-TENANT abierto es bloqueador).
3. Dependencia de G-IA: gates de IA abiertos bloquean cualquier envío de respuesta gerada (G-IA abierto es bloqueador).
4. Dependencia de G-LEGAL-WHATSAPP y G-LEGAL-MKT: validación de ToS, opt-in y restricciones de copy (G-LEGAL-WHATSAPP y G-LEGAL-MKT abiertos son bloqueadores).
5. Retenção Habeas Data en datos de conversación y PII (Ley 1581): `[PENDENTE-ASESOR]` antes de GA.

## 14. Fora de escopo

- Modelos de lenguaje grandes (LLM) en sí mismos (foro; proveedor externo).
- Generación de contenido sin revisión humana (foro; G-AGENT-OS, G-LEGAL-MKT).
- Datos PII sensibles sin máscara o consentimiento (foro; Ley 1581 Q-3).

## 15. Backlog ejecutable

- M71-1: crear tablas `ai_conversations`, `ai_prompts`, `ai_usage_log` con RLS por `coproperty_id` e policy `TO gestiaph_app`. Ésica E1 ext. Depende de G-TENANT.
- M71-2: roles `platform_operator`, `director`, `admin_ph` para asistente de IA en `apps/api/src/auth/roles.ts`. Ésica E1 ext. Depende de G-IA.
- M71-3: APIs CRUD `/v1/ia*` con Zod schema e validação es-CO. Ésica E1 ext.
- M71-4: validação de título, tipo, country_code y regla de aislamiento por `coproperty_id`. Ésica E1 ext.
- M71-5: seed es-CO con 2 conversas y 2 prompts. Ésica E1 ext. Datos es-CO, idempotente.
- M71-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Ésica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdicción (multi-país)
- Jurisdicción aplicable: `CO`.
- Específico de Colombia: `America/Bogota`; es-CO. `titulo` y `tipo` son campos obligatorios en el `country pack` CO. Retenção por Ley 1581 aplicable.
- Reaprovechable en otro país: estructura de tabla, RLS por escopo, CRUD API, paginación. Trocar sólo campos de título/tipo por `country_pack`.
- Sin ramo de país en el núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residencia de datos en dispositivo por país: `[PENDENTE-ASESOR]` antes de expansión.

## Critérios de aceptación (verificación 2026-12-12)

Aceptación del GA solo con evidencia automatizada de los items abajo.
   270|
- **US/RN/T bajo medida:** US-1+RN-1/T-1/M71-AC001 (admin_ph crea conversación de IA; título y participantes; country_code `CO`); US-2+RN-2/RN-2/T-2/M71-AC002 (crear prompt sin validación humana → 400 `invalid_data`); US-3+RN-4/RN-3/T-3/M71-AC003 (alterar dado de conversación → `access_audit_log` con `country_code`); US-3+RN-5/RN-4/T-4/M71-AC004 (consultar log de uso → filtrar por `country_code` y `sucesso`; respuesta 200). RN-1..RN-5: validación título/tipo por `country_pack`; retención por Ley 1581 `[PENDENTE-ASESOR]`; validación humana antes de responder; consentimiento por canal obligatorio; datos de uso con `country_code` y anonimizados en reportes; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
- **Cross-tenant / RLS regra C:** tabla `ai_conversations` nace con dueño/escopo, RLS fail-closed y toda policy nueva `TO gestiaph_app` (regra C; nunca `TO public`), y toda lectura de negocio continua filtrada por `coproperty_id` na API sob las policies de los módulos donos. Conversación de A no aparece al activar B; remoção de membership some da lista y invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` lectura+actualización de propia conversación; `admin_ph` cadastro+própria; `consejo` somente lectura del catálogo; `staff` gerenciar conversaciones propias; `residente` iniciar propia conversación y gestionar propio consentimiento; textos es-CO, identificadores de API en inglés, fuso `America/Bogota`.
- **Seed es-CO, 2 copropiedades y 2 conversas/prompts:** «Conjunto Residencial Los Cedros» (Bogotá) y «Conjunto Residencial Altos del Río» (Medellín), usuarios es-CO de `admin_ph`, `director`, `consejo`, `iot_staff`, con textos es-CO y notificaciones sin contenido para probar aislamiento.
- **Matriz de partes testada (§3):** admin_ph crea conversación, director vê histórico, conselho filtra por status, staff gestiona propia conversación, residente inicia propia y gestiona consentimiento; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
   330|