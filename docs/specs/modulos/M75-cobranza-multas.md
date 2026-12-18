---
modulo: M75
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
data_schemas: ["payment_requests", "fines_sanctions"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---
# M75 Cobranza y Multas: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P3 · dono ARQ — [índice único de módulos](../../modulos/README.md). Módulo de gestión de cobranza de cuotas y multas para conjuntos residenciales, con RLS por `coproperty_id`, integración con pasarelas de pago y cumplimiento jurisdiccional.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fuente: decisión del dueño por voz el 2026-12-18; confirmación escrita pendiente (D-J1). `BR` queda fuera del sistema (D-O1). `BO`, `EC`, `PE` y `VE` quedan fuera de esta ronda.

> **Jurisdicción aplicable:** `CO` (implementación actual). Los demás países entran por su paquete `country_packs/<CC>/`, según la [arquitectura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico de Colombia (`CO`):** términos citados en esta spec: Ley 1581, Ley 2300, Wompi, America/Bogota, es-CO, Nequi, Daviplata; el resto viene de `country_packs/CO/`.
> - **Reutilizado en los demás países:** núcleo del módulo (modelo con `country_code`, API, eventos, RLS); la variación entra por paquete o tabla de reglas, sin rama por país en el código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** los paquetes `country_packs/<CC>/` existen como configuración. Regla legal, fiscal, de plazo, de consentimiento, de documento y autoridad de protección de datos: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` y `UY` no tienen `data_protection.json`). Declarar el paquete no libera el país: exige ADR propia y revisión de gates legales.

## 1. Escopo

Entra (planeado):
- Solicitudes de pago (`payment_requests`): identificador, `coproperty_id`, tipo de cuota, monto, estado, fecha vencimiento, método de pago.
- Multas y sanciones (`fines_sanctions`): identificador, `coproperty_id`, tipo de falta, monto, fecha aplicación, estado, motivo.
- Historial de pagos (`payment_history`): registro completo por `coproperty_id`, fecha pago, monto, método, comprobante.
- Integración con pasarelas de pago (Wompi, Nequi, Daviplata, etc.).
- Recordatorios de pago automatizados (via M74 notificaciones).
- Reportes de morosidad por conjunto.

No entra:
- Débitos automáticos sin autorización (foro; requiere opt-in por Ley 1581).
- Transferencias entre conjuntos (foro; cada conjunto independiente).
- Inversiones financieras o productos bancarios (foro; fuera del escopo).

Público: `residente`, `admin_ph`, `platform_operator`, `conselho`, `iot_staff`.

## 2. Bloqueos

| Gate | Estado (fonte) | Efecto sobre M75 | Dono |
| --- | --- | --- | --- |
| G-TENANT | `abierto` (`critico-consolidado.md:21`, `:80`, `:109`, `:127`) | RLS por `coproperty_id` es pré-requisito para listagem e CRUD de pagos y multas. | CTO |
| G-PLATFORM-ADMIN | `abierto` (`critico-consolidado.md:63`) | Roles de plataforma e `/v1/cobranza/*` afetam gestão de cobranza. | CTO + CPO |
| G-COMPLIANCE-AUDIT | `em progresso` (`critico-consolidado.md:79`) | Trilha de auditoria para todas las operaciones de CRUD de cobranza. | CPO + Legal |
| G-LEGAL-DATA | `abierto` (`critico-consolidado.md:51`) | Validação de datos por Ley 1581 (Q-3) y regulaciones financieras. | Legal |
| G-AGENT-OS | `abierto` (`critico-consolidado.md:30`) | Cualquier conector de pasarela requiere revisión de agente OS. | CTO + CISO |

Liberación: CRUD completo requer G-TENANT y G-PLATFORM-ADMIN abiertos; G-AGENT-OS revisado.

## 3. Atores y permissões y matriz de partes

### RBAC real (evidência):
- `apps/api/src/auth/roles.ts:6-20` defines `platform_operator`, `director`, `admin_ph`, `staff`, `residente`.

RBAC planejado (produto, `modulo-cobranca-multas.md`, sección «Roles y permisos»):

| Papel (id em código) | Cola | Permissão |
| --- | --- | --- |
| `platform_operator` (existente) | cobranca-multas | CRUD completa de configuraciones y relatórios; impersonación auditada. |
| `director` (existente) | cobranca-multas | Leitura y actualización de datos de cobranza; sin exclusión. |
| `admin_ph` (existente) | cobranca-multas | Cadastro de nova solicitud de pagamento; validação de multa y consentimiento. |
| `conselho` (existente) | fiscalización | Leitura de catálogo de solicitudes de pagamento y multas; sin alteración. |
| `residente` (planejado) | app | Ver próprias solicitudes de pagamento; histórico propio; realizar pagamento. |

### Matriz de partes del ecossistema (princípio de Julio, 2026-12-12)

| Parte | Intereses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Administradora | gerenciar cobrança e multas do conjunto | cadastro en director, actualizar ao mudar | menor privilegio, revogar ao salir | conjunto vinculado | cadastro inicial | assinatura (M60) | via consejo |
| Consejo/revisor_fiscal | fiscalización de cobrança | dashboard de pagamentos y multas | não conceder acesso sem auditoría | resumo catálogo | política con admin_ph | — | apontar datos inconsistentes |
| Residente | cumprir obligaciones | ver próprias cobranças; realizar pagamento | — | propio app | — | cota que financia o serviço (D20) | — |
| Plataforma GestiaPH | catálogo estructurado, RLS por escopo | — | isolamento entre tenants, integridad de datos | catálogo completo | operación L0 | custo da operação | — |
| Provedores de pagamento | processar pagamentos | integração documentada, SLA | cumprir SLA, notificar mudanças | contratos assinados | — | custo repassado ao condomínio (D20) | — |

## 4. Histórias y reglas de negocio

Historias:
- US-1 (residente): Como residente, quiero ver y pagar mis cuotas y multas, para mantener al día mi conjunto.
- US-2 (admin_ph): Como administradora, quiero generar solicitudes de pagamento y registrar multas, para gestión financiera.
- US-3 (director): Como director, quiero ver reportes de morosidad de mi conjunto, para tomar decisiones financieras.
- US-4 (platform_operator): Como operador, quiero ver el estado de cobranza en todos los conjuntos, para supervisar la plataforma.

Reglas de negocio:
- M75-R001 (RN-1): Solo `admin_ph` o `platform_operator` pueden crear nueva solicitud de pagamento. Fuente: política de acceso.
- M75-R002 (RN-2): Cada solicitud de pagamento debe estar vinculada a un `coproperty_id` existente. Fuente: política de RLS.
- M75-R003 (RN-3): Las multas deben tener autorización del consejo antes de aplicarse. Fuente: reglamento interno.
- M75-R004 (RN-4): Los recordatorios de pago solo pueden enviarse durante las ventanas de contacto por Ley 2300. Fuente: D20 y jurisdicción CO.
- M75-R005 (RN-5): Los datos de pago deben tener `country_code` obligatorio y seguir política de retención por Ley 1581. Fuente: Q-3 y Ley 1581.

## 5. Modelo de datos

Tabela `payment_requests` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `tipo_cuota` | enum(`mantenimiento`, `admin`, `agua`, `luz`, `interesados`, `estacionamiento`) | não | non | — | input admin_ph |
| `monto` | numeric (con 2 decimais) | não | non | — | input admin_ph |
| `fecha_vencimiento` | timestamptz | não | non | — | input admin_ph |
| `metodo_pago` | enum(`wompi`, `nequi`, `daviplata`, `bre-b`, `qr`, `transferencia`) | não | non | — | input admin_ph |
| `status` | enum(`PENDIENTE`, `PAGADO`, `VENCIDA`, `CANCELADA`) | não | no | default: `PENDIENTE` | trigger |
| `country_code` | char(2) | não | non | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | non | — | auto |
| `updated_at` | timestamptz | não | non | — | auto |

Tabela `fines_sanctions` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | não | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `tipo_falta` | enum(`ruido`, `mascota`, `zonas_comunes`, `estacionamiento`, `horario`, `otro`) | não | non | — | input admin_ph |
| `monto` | numeric (con 2 decimais) | não | non | — | input admin_ph |
| `fecha_aplicacion` | timestamptz | não | non | — | input admin_ph |
| `fecha_pago` | timestamptz | sim | sim | null cuando no pagada | trigger |
| `status` | enum(`PENDIENTE`, `PAGADA`, `EXPIRADA`) | não | non | default: `PENDIENTE` | trigger |
| `motivo` | text | sim | non | descrição da falta | input admin_ph |
| `country_code` | char(2) | não | non | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | non | — | auto |
| `updated_at` | timestamptz | não | non | — | auto |

Tabela `payment_history` (nueva, con RLS por `coproperty_id`):

| Coluna | Tipo | Nulo | PII | Constraint | Fonte |
| --- | --- | --- | --- | --- | --- |
| `id` | uuid | não | non | PK | — |
| `coproperty_id` | uuid | não | não | FK a copropriedade | RLS |
| `payment_request_id` | uuid | não | non | FK a payment_requests | RLS |
| `monto` | numeric (con 2 decimais) | não | non | — | trigger |
| `metodo_pago` | enum(`wompi`, `nequi`, `daviplata`, `bre-b`, `qr`, `transferencia`) | não | non | — | trigger |
| `fecha_pago` | timestamptz | não | non | — | trigger |
| `comprobante_url` | text | sim | sim | URL do comprovante de pagamento | input residente |
| `residente_id` | uuid | sim | sim | residente que realizou o pagamento | input residente |
| `country_code` | char(2) | não | non | default: `CO` | `country pack` |
| `created_at` | timestamptz | não | non | — | auto |
| `updated_at` | timestamptz | não | non | — | auto |

Índices: `(coproperty_id)`, `(status)`, `(tipo_cuota)`, `(tipo_falta)`, `(country_code)`.

    70|Seed es-CO (2 copropiedades e 2 pagamentos/multas): «Conjunto Residencial Los Cedros» (Bogotá) con payment_request `tipo_cuota` `mantenimiento`, monto 80000, fecha_vencimiento `2026-12-28`, metodo_pago `wompi`, status `PENDIENTE`. Fine/sanction `tipo_falta` `ruido`, monto 50000, fecha_aplicacion `2026-12-20`, status `PENDIENTE`. «Conjunto Residencial Altos del Río» (Medellín) con payment_request `tipo_cuota` `admin`, monto 50000, fecha_vencimiento `2026-12-30`, metodo_pago `nequi`, status `PENDIENTE`. Fine `tipo_falta` `estacionamiento`, monto 70000, fecha_aplicacion `2026-12-21`, status `PENDIENTE`.

## 6. API e contratos

### Existente (reutilización M2):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/session/memberships` | sesión | — | lista de memberships | 401 |
| POST | `/v1/session/active-coproperty` | sesión + membership | `{coproperty_id: uuid v4}` | copropiedad activa | 400; 403; 401 |

### Planejado (não implementado; depende de D-1):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/cobranca` | L1/L2 conforme escopo | query: `status?`, `tipo_cuota?`, `country_code?` | lista paginada | 400; 401; 403 |
| POST | `/v1/cobranca/solicitar` | `admin_ph`, `platform_operator` | `{tipo_cuota, monto, fecha_vencimiento, metodo_pago, country_code}` | solicitação de pagamento criada | 409 `já_existe`; 400 `invalid_data`; 401 |
| POST | `/v1/cobranca/multa` | `admin_ph`, `platform_operator` | `{tipo_falta, monto, fecha_aplicacion, motivo, country_code}` | multa criada | 409 `já_existe`; 400 `invalid_data`; 401 |
| GET | `/v1/cobranca/:id` | conforme escopo | — | solicitud o multa por ID | 404 `not_found`; 403 |
| PUT | `/v1/cobranca/:id` | `admin_ph`, `platform_operator` | `{status, ...}` | solicitud o multa actualizada | 404; 400; 403 |
| DELETE | `/v1/cobranca/:id` | `admin_ph`, `platform_operator` | — | solicitud ou multa removida (soft delete) | 404; 403 |
| GET | `/v1/cobranca/historial` | `residente` | query: `country_code?` | histórico de pagamentos del residente | 400; 401; 403 |

Não há contrato em `packages/contracts/src/` para cobrança. Contratos serán añadidos en PR subsequente.

### Respostas (es-CO):

| Campo | es-CO |
| --- | --- |
| Erro `409 ja_existe` | `Ya existe una solicitud de pagamento con estos datos para este conjunto.` |
| Erro `400 invalid_data` | `Datos inválidos. Verifique los campos y formato.` |
| Sucesso creación | `Solicitud de pagamento creada con éxito.` |

## 7. Eventos

Eventos planejados (outbox `domain_event`, ADR-020):
- `pagamento.solicitado` (payment_request_id, `coproperty_id`, `tipo_cuota`, `request_id`, `occurred_at`)
- `pagamento.realizado` (payment_history_id, `coproperty_id`, `request_id`, `occurred_at`)
- `multa.aplicada` (fine_id, `coproperty_id`, `request_id`, `occurred_at`)
- `multa.paga` (payment_history_id, `coproperty_id`, `request_id`, `occurred_at`)
- `access.co_cobranca_crud.v1` (request_id, acao, `coproperty_id`, IP, timestamp; append-only por grants e trigger)

Integrações:
- M74 notificaciones: todas las operaciones de CRUD de cobranza gravam `access_audit_log` con `country_code`.
- M60 finanzas: integración con módulo de finanzas para conciliación y reportes.
- M34 auditoría: todas las operaciones de CRUD gravam `access_audit_log` con `country_code`.

Jurisdição nas integrações (ver `multi-pais-nucleo-y-adaptadores.md`): `country_code` vem do `country pack`; para CO, campos `tipo_cuota` y `tipo_falta` son obligatorios; retenção por Ley 1581 aplicable.

## 8. Requisitos no funcionales

Jurisdição `CO` (fase actual) y reaproveitable LATAM:

| Item | Específico CO | Reaproveitavel LATAM |
| --- | --- | --- |
| Idioma UI | `es-CO` | mismo patrón; rótulos traduzidos por `country_pack` |
| Fuso horário | `America/Bogota` | fuso por `country_pack` |
| Formato datos | enum `tipo_cuota`, `tipo_falta` por `country_pack` | patrón LATAM por país |
| Retenção Habeas Data | `[PENDENTE-ASESOR]` (Q-3; Ley 1581) | modelo `jurisdiction_rule` por tier |
| Auditoria | trilha append-only em `access_audit_log` con `country_code` obligatorio | misma estructura; campos variantes por país |

No funcionais planejados:
- Paginaión obligatoria en listagens por `scope_id` (G-TENANT).
- Validación de método de pago por `country_pack`.
- Ímpares de acceso: `platform_operator` full CRUD, `director` read+update own, `admin_ph` create+own, `residente` ver propias cobranzas y realizar pagamento.

## 9. Estado real en repo

Evidencia verificada:
- Conflito de numeração: `docs/programa/catalogo-modulos.md` tem salto de M74 para M76 (M75 creado ahora).
- Dependencias: G-TENANT (RLS), G-PLATFORM-ADMIN (roles), G-COMPLIANCE-AUDIT (trilha), G-AGENT-OS (revisión de conectores).

No implementado: tabla `payment_requests`, `fines_sanctions`, `payment_history`, APIs `/v1/cobranca*`, roles específicas, seeds es-CO.

## 10. Crít decir aceptar y pruebas

| ID | Reqs | Seed es-CO | when | then_assert | command | expect |
| --- | --- | --- | --- | --- | --- | --- |
| M75-AC001 | M75-R001, M75-R002 | 2 copropiedades "Los Cedros" y "Altos del Río" | fixture dev-store | crear solicitud de pago via `/v1/cobranca/solicitar` por `admin_ph` | 201; tipo_cuota y monto; status PENDIENTE; vinculada ao coproperty | `bun test apps/api/src/tenant/cobranca.test.ts` | exit 0 |
| M75-AC002 | M75-R003 | mesma seed | fixture | crear multa sin autorización del consejo | 400 `invalid_data`; requiere autorización | same command | exit 0 |
| M75-AC003 | M75-R004 | misma seed | fixture | enviar recordatorio fuera de ventana Ley 2300 | 403 `fora_da_janela`; só envia dentro de janela | same command | exit 0 |
| M75-AC004 | M75-R005 | mesma seed | fixture | alterar dado de pago | `access_audit_log` registrado con `country_code`; respuesta 200 | same command | exit 0 |

## 11. Decisiones

| id | decision | applies_to | state |
| --- | --- | --- | --- |
| D-72 | Estrutura de tabla `payment_requests` con RLS por `coproperty_id` | M75 §5 | applied (Tabela nova, policy `TO gestiaph_app`, nunca `TO public`) |
| D-73 | Solo `admin_ph` y `platform_operator` pueden crear nuevas solicitudes de pagamento | M75 §4 | applied (política de acceso) |
| D-74 | Las multas deben tener autorización del consejo antes de aplicarse | M75 §4 | applied (reglamento interno) |
| D-75 | Los recordatorios de pago solo pueden enviarse durante las ventanas de contacto por Ley 2300 | M75 §4 | applied (D20 y jurisdicción CO) |
| D-76 | Los datos de pago deben tener `country_code` obligatorio y seguir política de retención por Ley 1581 | M75 §5 | applied (RLS e política de retención) |
| D-77 | Soft delete: `status` → `CANCELADA`, non remoção física | M75 §5 | applied (política de gestión) |

## 12. Preguntas abiertas

| id | question | owner | blocks | default_until_answered | recommendation |
| --- | --- | --- | --- | --- | --- |
| M75-Q01 (Q-1) | ¿Qué retención aplica a las tablas de identidad (`payment_requests`) y base legal? Fonte: §8 no define retención para esta tabla nueva. | asesor legal | §8 (columna retention); M75-R008 | política de retención por `country_code` y `status` | — (sin fuente para recomendación) |
| M75-Q02 (Q-2) | ¿Cuál es el flujo exacto de validación de multas (emisores, plazos)? Fuente: M75-R003 "autorización del consejo". | a definir (sin dueño en la spec) | M75-R003; M75-AC002 | validación automática via autorización enum o texto libre; texto provisional | — (sin fuente para recomendación) |
| M75-Q03 (Q-3) | ¿Cuál matriz de permisos por papel de `consejo` para gestión de cobranza? Fonte: RBAC planejado aún no codificado. | CPO | RBAC planejado; M75-AC003 | `consejo` somente lectura; sin alteración ni exclusión | — (sin fuente para recomendación) |
| M75-Q04 (Q-4) | ¿Cuál texto es-CO definitivo para mensajes de error y éxito? Fonte: M75 §6 "Respuestas (es-CO)" aún en borrador. | a definir (sin dueño en la spec) | M75-AC001..AC004 | mensajes en es-CO en el cuerpo de la respuesta | — (sin fuente para recomendación) |

## 13. Riesgos y dependencias

1. Conflito de numeração con catálogo (`docs/programa/catalogo-modulos.md`): M75-M76 no registrados, salto M74→M76. Registrar como M75-M76 o reindexar catálogo.
2. Dependencia de G-TENANT: RLS por `coproperty_id` es pré-requisito para CRUD de pagos y multas (G-TENANT abierto es bloqueador).
3. Dependencia de G-PLATFORM-ADMIN: roles de plataforma afetan gestión de cobranza (G-PLATFORM-ADMIN abierto es bloqueador).
4. Dependencia de G-AGENT-OS: cualquier conector de pasarela requiere revisión antes de producción.
5. Retenção Habeas Data en datos de pago y PII (Ley 1581): `[PENDENTE-ASESOR]` antes de GA.

## 14. Fora de escopo

- Débitos automáticos sin autorización (foro; requiere opt-in por Ley 1581).
- Transferencias entre conjuntos (foro; cada conjunto independiente).
- Inversiones financieras o productos bancarios (foro; fuera del escopo).

## 15. Backlog ejecutable

- M75-1: crear tablas `payment_requests`, `fines_sanctions`, `payment_history` con RLS por `coproperty_id` e policy `TO gestiaph_app`. Ésica E1 ext. Depende de G-TENANT.
- M75-2: roles `platform_operator`, `director`, `admin_ph` para cobranza en `apps/api/src/auth/roles.ts`. Ésica E1 ext. Depende de G-PLATFORM-ADMIN.
- M75-3: APIs CRUD `/v1/cobranca*` con Zod schema e validação es-CO. Ésica E1 ext.
- M75-4: validação de tipo_cuota, tipo_falta y regla de aislamiento por `coproperty_id`. Ésica E1 ext.
- M75-5: seed es-CO con 2 solicitudes de pago y 2 multas. Ésica E1 ext. Datos es-CO, idempotente.
- M75-6: trilha de auditoría `access_audit_log` para todas as operações CRUD. Ésica E1 ext. Depende de G-COMPLIANCE-AUDIT.

## Jurisdicción (multi-país)
- Jurisdicción aplicable: `CO`.
- Específico de Colombia: `America/Bogota`; es-CO. `tipo_cuota` y `tipo_falta` son campos obligatorios en el `country pack` CO. Retenção por Ley 1581 aplicable.
- Reaprovechable en otro país: estructura de tabla, RLS por escopo, CRUD API, paginación. Trocar sólo campos de tipo_cuota/tipo_falta por `country_pack`.
- Sin ramo de país en el núcleo (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Residencia de datos en dispositivo por país: `[PENDENTE-ASESOR]` antes de expansión.

## Crít decir aceptar y pruebas (verificación 2026-12-12)

Aceptación del GA solo con evidencia automatizada de los items abajo.
   270|
- **US/RN/T bajo medida:** US-1+RN-1/T-1/M75-AC001 (admin_ph crea solicitud de pago; tipo_cuota y monto; status PENDIENTE vinculada ao coproperty); US-2+RN-2/RN-2/T-2/M75-AC002 (crear multa sin autorización del consejo → 400 `invalid_data`); US-3+RN-4/RN-3/T-3/M75-AC003 (enviar recordatorio fuera de ventana Ley 2300 → 403 `fora_da_janela`); US-3+RN-5/RN-4/T-4/M75-AC004 (alterar dado de pago → `access_audit_log` con `country_code`; respuesta 200). RN-1..RN-5: validación tipo_cuota/tipo_falta por `country_pack`; retención por Ley 1581 `[PENDENTE-ASESOR]`; autorización del consejo para multas; recordatorios solo dentro de ventanas Ley 2300; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
- **Cross-tenant / RLS regra C:** tabla `payment_requests` nace con dueño/escopo, RLS fail-closed y toda policy nueva `TO gestiaph_app` (regra C; nunca `TO public`), y toda lectura de negocio continua filtrada por `coproperty_id` na API sob las policies de los módulos donos. Solicitud de A no aparece al activar B; remoção de membership some da lista y invalida o cache daquele tenant no próximo uso.
- **Cross-role (§3):** `platform_operator` full CRUD; `director` lectura+actualización de propia solicitud; `admin_ph` cadastro+própria; `consejo` somente lectura del catálogo; `residente` ver propias cobranzas y realizar pagamento; textos es-CO, identificadores de API en inglés, fuso `America/Bogota`.
- **Seed es-CO, 2 copropiedades y 2 pagos/multas:** «Conjunto Residencial Los Cedros» (Bogotá) y «Conjunto Residencial Altos del Río» (Medellín), usuarios es-CO de `admin_ph`, `director`, `consejo`, `iot_staff`, con textos es-CO y notificaciones sin contenido para probar aislamiento.
- **Matriz de partes testada (§3):** admin_ph crea solicitud de pago, director vê catálogo, conselho filtra por status, residente vê propias cobranzas; plataforma entrega catálogo estructurado, RLS por escopo, sin segredo local y con build firmada.
   330|