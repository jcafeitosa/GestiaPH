---
modulo: M23
estado: planejado
completude: 0
dono: INT
prioridade: P2
---

# M23 Patrimonio y activos (bienes comunes): spec técnica

> **Estado auditado (2026-12-12):** `planejado` · 0% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Migration 0111 mergeada no #756 (recorte do #466): tabelas, rotas, tela e seed de patrimônio na main; percentual de completude a re-auditar. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status: `spec-only` (evidência) · Preparação: `bloqueado` (D-2 a D-12 pendentes com CEO, CSO, CTO e asesor; G-TENANT `en progreso` (CEO, 2026-12-10) para E5) · Jurisdição: CO (pacote de país inicial) · Épica: E5 ext. · Catálogo: [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) fila `M23` (línea 60) · Producto: [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) (`status: draft`; `module_id: M15` en línea 129, desalineado con la acta G0-1; ver D-1)

Convención: "planeado" = no existe en código. Valores sin fuente citada = `[PENDENTE-ASESOR]` o D-n/Q-n. Textos de producto en es-CO; identificadores en inglés.

---

## 1. Escopo

**Entra (planeado; ningún componente existe):**
- Ficha de activo de bien común: código (`asset_code`, ej. ASC-T1-01), nombre es-CO, categoría, ubicación (torre / sótano / zona), fecha de instalación, garantía, valor referencial, estado, responsable interno y proveedor mantenedor ([modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md), líneas 13–22 y 71–73).
- Estados `Operativo · En mantenimiento · Fuera de servicio · Baja` (D-8 registra variante "En reparación").
- Historial de servicio: órdenes de M11 con `asset_id` (vínculo planeado en M11; backlog M23-2).
- Documentos adjuntos vía M16 (manual, contrato de mantenimiento, garantía, certificación; backlog M23-3).
- Reporte de valor referencial al consejo vía M14 (backlog M23-4).
- Exportación CSV del inventario para asamblea anual (línea 54 del producto; anexo operativo).
- Etiqueta QR por activo (opcional no escopo; backlog M23-6).
- CCTV como activo (ubicación y contrato de mantenimiento), sin datos de grabación (D-7).

**Exclusões do sistema (detalhe na seção 14):**
- Depreciación automática y política de vida útil: no se calcula ni persiste en M23. Alta contable y depreciación pertenecen a M13 (D-5; D-4 registra la contradicción del producto).
- Acceso o retención de grabaciones CCTV (CSO; M21 solo guarda bookmark).
- Credenciales o control de acceso de portería (M12/M21).
- Inventario de bodega, compras y facturas de proveedor (M24; ver D-2 sobre IDs).
- Pólizas y siniestros del bien (M26).

**Público:** administrador PH (CRUD), jefe de mantenimiento (historial y órdenes), contador (lectura para M13), consejo (reportes). Fuente: [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) líneas 59–63.

**Épica:** E5 ext. ([catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) línea 60; línea 107 agrupa M21 y M23 en E5 ext.).

---

## 2. Bloqueos

| ID | Bloqueo | Efecto en M23 | Fuente | Estado |
|----|---------|---------------|--------|--------|
| G-TENANT | RLS por `coproperty_id` en tablas de dominio no implementado; test de fuga cross-tenant pendiente | Bloquea creación de `assets` y GA de E1–E6 | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (`:25`, `:109`, `:327`) | `abierto` (`:327`); `en progreso` (`:25`, `:109`) sem dossiê datado (D-O3(2)) |
| G-OPS | Reglas de operación y soporte (runbook, SLA) | Bloquea rutas de OT desde eventos (M11) que consumen `asset_id` | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (`:33`) | `en progreso` |
| G-FISC | DIAN / NIIF: alta contable y depreciación en M13 | Bloquea M23-5 (alta contable) | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (`:31`, `:86`, `:333`) | `abierto` (`:86`, `:333`); `en progreso` (`:31`) sem dossiê datado (D-O3(2)) |
| G-DPA-BIO | Biometría y datos de visitantes (listado en E5 ext.) | Sin relación funcional con activos; no bloquea M23 salvo que el catálogo lo confirme (Q-1) | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) (`:107`); [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (`:71`) | `abierto` |
| D-1 | ID canónico: M23 (acta G0-1, `accepted`, 2026-12-08, §2: «M15 patrimonio» corregido a M23). Pendiente alinear `module_id` del producto (línea 129) y `debate-coo.md:103`. | Sección 11.2 | `resuelto (acta G0-1)`; alineamiento de producto `pendente CEO` |
| D-4 | Valor referencial vs valor de adquisición, vida útil y depreciación | Bloquea el modelo de la ficha (`value_ref_minor`) | Sección 11.2 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): valor de aquisição e vida útil como campos; depreciação automática fica com a contabilidade (M13): evita duplicar cálculo fiscal no M23 |

Sin gate propio de patrimonio: la fila canónica tiene `—` en la columna de gate ([catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) línea 60).

---

## 3. Atores y permisos e matriz de partes

Matriz planeada. Rol de referencia en código: [roles.ts](../../../apps/api/src/auth/roles.ts) (`:9` admin_ph, `:10` accountant, `:11` presidente_consejo, `:12` consejero, `:16` porteria, `:17` staff, `:18` residente).

| Actor (rol) | Listar / ver activo | Crear activo | Editar ubicación / responsable / estado | Dar de baja (D-3) | Ver valor referencial | Historial de OT | Fuente |
|---|---|---|---|---|---|---|---|
| `admin_ph` | Sí | Sí | Sí | Sí | Sí | Sí | [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) `:60` |
| Jefe de mantenimiento (`maintenance_lead`, planeado D-9; hoy `staff`) | Sí | No | Sí (solo estado) | No | No | Sí | [modelo-departamentos-perfil-cliente.md](../../product/modelo-departamentos-perfil-cliente.md) `:25` |
| `staff` | Sí | No | Sí (solo estado) | No | No | Sí | `roles.ts:17` |
| `accountant` | Sí (solo lectura) | No | No | No | Sí | Sí (solo lectura) | `roles.ts:10`; [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) `:62` |
| `presidente_consejo` / `consejero` | Sí (solo reportes) | No | No | No | Sí (reporte) | No | `roles.ts:11-12` |
| `porteria` | No | No | No | No | No | No | [INFERENCE] sin regla explícita; confirmar en Q-6 |
| `residente` / `copropietario` | No | No | No | No | No | No | Sin acceso planeado |

RBAC real por rol en M23: **no implementado**. Depende de G-TENANT.

---

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietário | bem comum funcionando e inventário confiável | ver resumo do patrimônio aprovado p/ assembleia | não danificar bem comum; reportar falha via SAC (D21) | resumo publicado | assembleia: baixa relevante | cota que financia manutenção (D20) | PQRS/SAC |
| Admin_ph | ficha completa do ativo | CRUD, dar baixa (D-3), QR do ativo (D19: leitura só no app) | manter ficha/histórico, anexar documentos via M16 | tudo do conjunto | alta/baixa/estado | — | — |
| Jefe de mantenimiento/staff | histórico de OT por ativo | ver/editar estado | registrar serviço vinculado ao `asset_id` | ativos e OT | estado operacional | — | via admin_ph |
| Accountant | valor p/ M13 sem duplicar depreciação | leitura e valor referencial | depreciação só na contabilidade (M13) | leitura | — | — | via consejo |
| Consejo | fiscalização do patrimônio | reportes e valor referencial | aprovar baixa relevante em acta | reportes | baixa relevante | — | apontar divergência de inventário |
| Proveedor mantenedor | contrato e garantia claros | ver ativo do seu contrato (M24/M43) | cumprir garantia/manutenção | só o ativo contratado | — | recebe fora da retenção de cota (D20) | via SAC/contrato |
| Administradora | padrão de inventário da carteira | agregado | capacitar e auditar inventário | agregado | política com consejo | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | ativo rastreável p/ preventiva/check-points | — | sem gravação CCTV nem depreciação automática | métricas de ativo | — | custo da operação | — |

## 4. Historias y reglas de negocio

### Historias

| ID | Historia | Fuente | Estado |
|----|----------|--------|--------|
| US-1 | Como admin PH, quiero crear una ficha de activo con código, ubicación, garantía y responsable para tener el inventario del conjunto. | [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) `:13-22` | planeado |
| US-2 | Como admin PH, quiero dar de baja un activo para que deje de ser candidato en órdenes nuevas. | `debate-coo-detalle-es-co.md` `:127`; criterio original 2 | planeado (D-3) |
| US-3 | Como jefe de mantenimiento, quiero ver el historial de OT de un activo para planificar reparaciones. | `modulo-patrimonio-activos.md` `:61`; `:93-95` | planeado (M11) |
| US-4 | Como contador, quiero leer activos y valor referencial para alta contable en M13 sin editarlos. | `modulo-patrimonio-activos.md` `:62`; `roles.ts:10` | planeado |
| US-5 | Como consejo, quiero un reporte de valor referencial y activos fuera de servicio. | `modulo-patrimonio-activos.md` `:63`, `:53` | planeado (M14) |

### Reglas de negocio

| ID | Regla | Fuente | Estado |
|----|-------|--------|--------|
| RN-1 | Toda lectura y escritura de `assets` filtra por `coproperty_id` del contexto y se protege con RLS. | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md); [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) `:25` | planeado (G-TENANT) |
| RN-2 | Solo `admin_ph` crea y edita activos; `accountant`, `presidente_consejo` y `consejero` solo leen. | `roles.ts:9-12`; criterio original 5 | planeado |
| RN-3 | Un activo en `Baja` no aparece como candidato en nuevas órdenes de M11. | `debate-coo-detalle-es-co.md` `:124-127`; criterio original 2 | planeado |
| RN-4 | Toda OT correctiva sobre activo catalogado referencia `asset_id`; si falta, la OT queda `asset_id` nulo y entra en el reporte mensual de huecos. | [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) `:34`, `:100`; `debate-coo-detalle-es-co.md` `:124` (D-6 registra la contradicción) | planeado (D-6) |
| RN-5 | El valor se muestra con la etiqueta `referencial`. M23 no persiste depreciación ni vida útil calculada. | `debate-coo-detalle-es-co.md` `:125`; criterio original 3 | planeado (D-4) |
| RN-6 | `country_code` es obligatorio en `assets`. La moneda y el formato de valor vienen de la configuración del país, no del código. | Sección 8.2; [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) | planeado |
| RN-7 | La baja requiere `admin_ph`; la confirmación del consejo es opcional y queda registrada. | `debate-coo-detalle-es-co.md` `:127`; D-3 | propuesta COO, `pendente CEO` |
| RN-8 | Alerta de garantía por vencer y de activo "En mantenimiento" por más de N días. N no tiene fuente. | [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) `:41`; D-10 | `pendente CEO` (N) |

---

## 5. Modelo de datos

Hoy no existe tabla de activos en Postgres. `apps/api/src/db/schema.ts` no define tabla de activos (tablas de tenant, unidades, personas, coeficientes y eventos existen; ver `data-model.md`). Las tablas siguientes son **planeadas**.

Clave de tenant: `coproperty_id uuid not null` en todas las tablas de dominio, con RLS por `current_setting('app.coproperty_id')` ([ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md); `schema.ts`). `country_code` (ISO 3166-1 alfa-2, valor `CO` en esta fase) en toda entidad con valor o regla de jurisdicción.

### 5.1 `assets` (planeado)

| Columna | Tipo | Nulo | PII | Nota |
|---|---|---|---|---|
| id | uuid | no | No | PK |
| coproperty_id | uuid | no | No | Tenant, RLS |
| country_code | char(2) | no | No | `CO` |
| asset_code | text | no | No | Único por `(coproperty_id, asset_code)`; ej. ASC-T1-01 |
| name | text | no | No | es-CO |
| category | text | no | No | Valor de configuración por país (Q-7) |
| location_zone | text | no | No | Torre / sótano / zona |
| install_date | date | sí | No | |
| warranty_until | date | sí | No | |
| value_ref_minor | bigint | sí | No | Valor referencial en centavos de COP (pesos × 100, §16.2); sin depreciación (RN-5, D-4) |
| currency_code | char(3) | sí | No | Moneda de la jurisdicción; no asumida universal |
| status | enum | no | No | `operational`, `in_maintenance`, `out_of_service`, `decommissioned` (etiqueta Baja); D-8 |
| responsible_staff_id | uuid | sí | Indirecto | Colaborador responsable |
| vendor_id | uuid | sí | Indirecto | Proveedor mantenedor (M24) |
| created_at / updated_at | timestamptz | no | No | |

Índices: `(coproperty_id, status)`; `(coproperty_id, category)`; unique `(coproperty_id, asset_code)`.

### 5.2 `asset_activity` (planeado, append-only)

| Columna | Tipo | Nulo | PII | Nota |
|---|---|---|---|---|
| id | uuid | no | No | PK |
| coproperty_id | uuid | no | No | Tenant |
| asset_id | uuid | no | No | FK a `assets` |
| actor_user_id | uuid | no | Indirecto | Quién cambió el activo |
| change_type | enum | no | No | `status`, `location`, `responsible`, `decommission` |
| from_value / to_value | text | sí / no | No | Valor anterior y nuevo |
| created_at | timestamptz | no | No | Sin UPDATE/DELETE |

### 5.3 Reglas por país (planeado)

`jurisdiction_rule` (`country_code`, `rule_key`, `value`, `source_ref`, `estado`). Claves previstas: `asset_depreciation_policy`, `asset_inspection_requirement`, `asset_decommission_approval`. Todos los valores de CO quedan `[PENDENTE-ASESOR]` hasta Q-3, Q-4 y Q-5.

### 5.4 Referencia a M11 (planeado en M11)

`work_order.asset_id` nullable (M11 §5.2; D-6). M23 no crea OT.

---

## 6. API

Estado real: ninguna ruta `assets` ni `activos` en `apps/api/src/app.ts` (verificado). Todo lo siguiente es **planeado**.

| Método | Ruta | Actor | Entrada | Respuesta | Errores | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/assets` | admin_ph, staff, accountant, presidente_consejo, consejero | Filtros `category`, `status`; contexto de sesión | 200 lista (contrato planeado) | 403 | planeado |
| GET | `/v1/assets/:id` | mismos que GET lista | — | 200 ficha con `value_label: "referencial"` | 403; 404 `not_found` | planeado |
| POST | `/v1/assets` | admin_ph | `{ asset_code, name, category, location_zone, country_code, install_date?, warranty_until?, value_ref_minor?, currency_code?, responsible_staff_id?, vendor_id? }` | 201 activo | 400 validación (incluye `country_code` ausente); 409 `asset_code_duplicated`; 403 | planeado |
| PATCH | `/v1/assets/:id` | admin_ph; staff (solo `status`) | Campos editables; `status` | 200 activo | 400 `invalid_status`; 404; 409 `asset_decommissioned` (D-3); 403 | planeado |
| GET | `/v1/work-orders?asset_id=` | admin_ph, staff, accountant (solo lectura) | `asset_id` | 200 lista de OT (M11) | 403; 404 | planeado (M11) |

**Idempotency-Key:** no aplica a estas rutas (no hay pago ni escritura financiera). Si una ruta futura registra costo o se vincula a pago de proveedor, se aplica y se abre D-n.

---

## 7. Eventos

Subjects propuestos según [plataforma-comunicaciones-notificaciones-eventos.md](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) (`:42`, `:105`). Todos **planeados**; no hay outbox ni consumidor de M23 en código.

| Evento | Productor | Consumidores | Payload mínimo | Entrega | Estado |
|---|---|---|---|---|---|
| `asset.status_changed.v1` | M23 | M11 (filtro de candidatos), M14 (reporte) | `event_id`, `coproperty_id`, `country_code`, `asset_id`, `from_status`, `to_status`, `occurred_at` | outbox | planeado |
| `asset.warranty_expiring.v1` | M23 | comunicaciones (aviso al admin) | `event_id`, `coproperty_id`, `asset_id`, `warranty_until` | outbox | planeado (RN-8) |

Consumidores escriben solo en sus tablas y en `processed_event`; dedupe por `event_id` ([plataforma…eventos.md](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) `:42`, `:105`).

---

## 8. Requisitos no funcionales

### 8.1 Específico de Colombia (no reaprovechable)

- Ley 675 de 2001 (propiedad horizontal): los activos son de la copropiedad ([modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) línea 7). Reglas de baja y aprobación por consejo o asamblea: `[PENDENTE-ASESOR]` (Q-5).
- Certificación o inspección de ascensor y equipos de uso común: el producto indica "verificar requisito" (línea 79). `[PENDENTE-ASESOR]` (Q-4).
- Alta contable y depreciación conforme a NIIF y PUC Colombia: en M13, con `[PENDENTE-ASESOR]` (Q-3).
- Ley 1581 de 2012 (Habeas Data): responsable interno y proveedor son PII indirecta; retención `[PENDENTE-ASESOR]` (Q-6); referencia [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md).
- Zona horaria `America/Bogota`; locale `es-CO` para textos de UI; moneda COP solo como implementación de CO.

### 8.2 Reaprovechable en otros países de LATAM

- Modelo `assets`, estados, RBAC, `asset_activity`, eventos y export: sin constantes de país.
- Categorías, zonas y labels de estado: datos de configuración por `country_code`.
- Moneda: `currency_code` por jurisdicción; valor en la unidad menor de esa moneda (`*_minor`). Para COP, la unidad menor es el centavo (§16.2).
- Reglas de depreciación, inspección y aprobación de baja: `jurisdiction_rule` por país (sección 5.3).
- Integración fiscal (M13) y documentos (M16): referenciar [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md) cuando entren.

### 8.3 Operación

- Disponibilidad, latencia y RPO/RTO: se heredan de M11 §8.3 (propuesta SD, [debate-sd.md](../../archive/2026-12/programa/debates/debate-sd.md) `:40`); no hay NFR propio de M23 aprobado.
- Sin PII en logs; trazas con `X-Request-Id`.
- Auditoría: `asset_activity` append-only (sección 5.2).
- Límite de página y tamaño de documento adjunto: Q-8.

---

## 9. Estado real en el repo

| Elemento | Path:line | Evidencia |
|---|---|---|
| Ficha de activo, ruta, tabla y componente | Búsqueda `asset\|activo\|patrimon` sin resultados en `apps/api/src`, `packages/contracts/src`, `apps/web/src` | ausente |
| Tabla `assets` | `apps/api/src/db/schema.ts`, `:29`, `:50` (solo compañías, copropiedades, membresías) | ausente |
| Rutas `assets` | `apps/api/src/app.ts` sin ruta de activos | ausente |
| Contrato de activo | `packages/contracts/src/`: sin schema de activos | ausente |
| Roles | `apps/api/src/auth/roles.ts:9-12`, `:16-18` | real |
| Helper de sesión por tenant | `apps/api/src/db/schema.ts` | real (helper); RLS de dominio no implementado (G-TENANT) |
| `WorkTask` sin relación con activo | `apps/api/src/modules/domain/dev-fixtures.ts` | fixture |

Lacunas reales: sin tabla, sin ruta, sin contrato, sin RBAC de M23, sin vínculo `asset_id` en OT.

---

## 10. Pruebas

| ID | Prueba | Cubre | Estado |
|----|--------|-------|--------|
| T-1 | Lectura de activos de otro `coproperty_id` devuelve vacío (test de fuga cross-tenant, CI merge blocker) | RN-1, G-TENANT | planeado |
| T-2 | Activo `decommissioned` no aparece como candidato al crear OT en M11 | RN-3, US-2 | planeado |
| T-3 | Respuesta de valor incluye `value_label: "referencial"` y no contiene campo de depreciación | RN-5, contrato | planeado |
| T-4 | OT de M11 con `asset_id` aparece en el historial del activo | US-3, integración | planeado |
| T-5 | `accountant` hace GET 200 y POST/PATCH 403 | RN-2, US-4 | planeado |
| T-6 | `POST /v1/assets` sin `country_code` → 400 | RN-6 | planeado |
| T-7 | `residente` hace GET → 403 | RN-2 | planeado |
| T-8 | OT correctiva sin `asset_id` se registra en el reporte de huecos | RN-4, D-6 | planeado (bloqueado por D-6) |

Cada prueba debe fallar con un defecto plausible: fuga entre condominios, asignación a activo dado de baja, depreciación persistida, valor sin etiqueta o permiso indebido.

---

## 11. Debate y decisiones

### 11.1 Debate por papel

Debate de simulación con la equipo completa. Cada papel registra posición o "sin impacto" con motivo. No es decisión del CEO.

| Papel | Posición sobre M23 | Fuente | Impacto |
|---|---|---|---|
| CEO | Decide D-2 a D-10. D-1 ya está resuelto por la acta G0-1 (M23); queda alinear el producto. | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) `:217`; [acta G0-1](../../archive/2026-12/programa/acta-g0-1-renumeracion-catalogo.md) §2 | Alto |
| CTO | RLS por `coproperty_id` como control primario; test de fuga en CI; G-TENANT antes de crear `assets`. Decidir rol `maintenance_lead` (D-9). | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md); [debate-cto.md](../../archive/2026-12/programa/debates/debate-cto.md) | Alto |
| SD | NFR heredados de M11 (disponibilidad, latencia, RPO/RTO, sin PII en logs). | [debate-sd.md](../../archive/2026-12/programa/debates/debate-sd.md) `:40` | Bajo |
| SA | Eventos `asset.*` por outbox con consumidor idempotente (`processed_event`). M11 es el consumidor principal. | [plataforma…eventos.md](../../engineering/plataforma-comunicaciones-notificaciones-eventos.md) `:42`, `:105` | Medio |
| DP | Responsable interno y proveedor son PII indirecta. Sin posición específica de M23 en [debate-dp.md](../../archive/2026-12/programa/debates/debate-dp.md). Q-6. | `debate-dp.md` (sin entrada de activos) | Medio |
| CPO | Ficha y 3 pantallas admin (inventario, ficha, alertas) con categorías configurables. Validar categorías antes de cerrar (Q-7). | [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) `:37-41`, `:71` | Alto |
| CFO | M23 no calcula depreciación ni registra asientos; la alta contable pasa a M13 con G-FISC abierto. Valor de activo es dato de inventario, no contable. | [departamento-financiero-contabilidad.md](../../product/departamento-financiero-contabilidad.md) `:40`; [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) `:31` | Alto |
| COO | Inventario de activos; OT M11 con `asset_id` en correctivos (nullable con reporte mensual); sin depreciación en M23; baja por `admin_ph` con consejo opcional. | [debate-coo-detalle-es-co.md](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) `:108-127` | Alto |
| CMO | Sin impacto: M23 no tiene copy de marketing ni vitrine. | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) `:60` | Bajo |
| CHRO | `responsible_staff_id` referencia a un colaborador; no crea datos de desempeño. Sin posición propia en M23. | [modulo-personal-colaboradores.md](../../product/modulo-personal-colaboradores.md) `:332-334` | Bajo |
| CCO | Sin impacto comercial; `vendor_id` apunta a proveedor de M24 sin marketplace. | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) `:61` | Bajo |
| CCS | Sin impacto directo en tickets SAC: el reporte al consejo no es ticket de residente. | [modelo-departamentos-perfil-cliente.md](../../product/modelo-departamentos-perfil-cliente.md) `:106` | Bajo |
| CSO | CCTV como activo solo con ubicación y contrato; sin grabaciones ni acceso judicial. M21 guarda bookmark. | [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) `:268-274`; [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) `:45-48` | Medio |
| Legal | Ley 675 (bienes comunes), inspección de ascensores, baja de bien común y retención de PII: `[PENDENTE-ASESOR]`. Sin parecer en esta spec. | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) | Alto |
| Crítico | C-1 a C-5 (sección 11.4). Sin gate propio; ID en conflicto. | [debate-critic.md](../../archive/2026-12/programa/debates/debate-critic.md) | Alto |

### 11.2 Decisiones D-n

| ID | Decisión | Fuente(s) | Estado |
|----|----------|-----------|--------|
| D-1 | ID del módulo: M23. Resuelto por acta G0-1 (`accepted`, 2026-12-08, §2). Conflicto residual: `module_id` M15 en el producto (`:129`), el debate antiguo (`debate-coo.md:103`) y el catálogo legado (`:267`). | [acta G0-1](../../archive/2026-12/programa/acta-g0-1-renumeracion-catalogo.md) §2; [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) `:60`, `:267`; [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) `:129`; [debate-coo.md](../../archive/2026-12/programa/debates/debate-coo.md) `:103`; [M11 D-4](M11-mantenimiento.md); [M15 D-1](M15-citofonia-voip.md) | `resuelto (acta G0-1)`; alineamiento de producto y catálogo `pendente CEO` |
| D-2 | Duplicidade no catálogo: M23 aparece como "Aliado PT DIAN" no plano de integrações (`catalogo-modulos.md:253`), colisão com a regra de namespaces (acta G0-1 §1: integrações em INT-*). M16 (`:53`, `:268`) e M24 (`:61`; WhatsApp `:273`) seguem como colisão no catálogo. | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) `:53`, `:61`, `:253`, `:268`, `:273`; [acta G0-1](../../archive/2026-12/programa/acta-g0-1-renumeracion-catalogo.md) §1–2 | `resolvido` (D-O3(1) e (4): integrações em INT-*); correção do catálogo fora do lote |
| D-3 | Regla de baja: `admin_ph` decide; confirmación del consejo opcional y registrada. Propuesta COO, no aceptada. | [debate-coo-detalle-es-co.md](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) `:127` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): admin_ph decide a baixa; confirmação do conselho opcional e registrada: proposta do COO adotada |
| D-4 | Valor en la ficha: el producto dice "valor referencial (no depreciación NIIF automática)" (línea 21), pero también "valor de adquisición y vida útil estimada" (línea 73) y "depreciación mensual (fase C)" (línea 89). Conflicto de fuentes; no se escoge. | [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) `:21`, `:73`, `:89`; [debate-coo-detalle-es-co.md](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) `:125` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): valor de aquisição e vida útil como campos; depreciação automática fica com a contabilidade (M13): evita duplicar cálculo fiscal no M23 |
| D-5 | Alta contable y depreciación en M13, no en M23. Parámetros NIIF/PUC CO: `[PENDENTE-ASESOR]`. | `debate-coo-detalle-es-co.md` `:125`; [departamento-financiero-contabilidad.md](../../product/departamento-financiero-contabilidad.md) `:40` | `pendente CEO`; parámetros `pendente asesor` |
| D-6 | Vínculo de OT correctiva: "debe referenciar `asset_id`" (línea 34) vs "nullable con reporte mensual de huecos" (línea 100; COO). Conflicto de fuentes; no se escoge. | [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) `:34`, `:100`; `debate-coo-detalle-es-co.md` `:124` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): vínculo de OT corretiva é opcional, com relatório mensal de lacunas: não bloqueia abertura de OT |
| D-7 | CCTV: M23 es dueño del registro del activo (metadatos); M21 solo guarda bookmark sin video. | [M21-seguridad-conjunto.md](M21-seguridad-conjunto.md) `:36`; [debate-cso.md](../../archive/2026-12/programa/debates/debate-cso.md) `:274` | `pendente CEO` + CSO |
| D-8 | Estados: `En mantenimiento` (`:22`) vs `En reparación` (`:73`) en el mismo producto. | [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) `:22`, `:73` | `pendente CEO` + COO |
| D-9 | Rol de jefe de mantenimiento: `maintenance_lead` (producto DPT-09) no existe en `roles.ts` (`:9-18`); hoy el acceso iría por `staff`. | [modelo-departamentos-perfil-cliente.md](../../product/modelo-departamentos-perfil-cliente.md) `:25`; `roles.ts` | `pendente CEO` + CTO |
| D-10 | Umbral N de alerta de activo en mantenimiento y antelación de alerta de garantía. Sin fuente. | [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) `:41` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): alerta de manutenção com 3 ocorrências em 12 meses; garantia com alerta 60 dias antes, configurável: valores padrão sem fonte, marcados como configuráveis |
| D-11 | Pólizas e siniestros del bien fuera de M23 (frontera con M26). | Sección 14 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): apólices e sinistros do bem ficam fora do M23 (M26): fronteira já definida |
| D-12 | Control de acceso y credenciales de portería fuera de M23 (M12 / M21). | Sección 14 | `pendente CEO` + CSO + CTO |

### 11.3 Conflitos de fonte

- **ID:** D-1 y D-2 (catálogo, producto, debates y specs vecinas).
- **Valor e depreciação:** D-4 (producto contradice la regla de COO).
- **Vínculo OT:** D-6.
- **Gates:** `catalogo-modulos.md:60` sin gate; `:107` lista G-OPS y G-DPA-BIO para E5 ext. G-TENANT en `critico-consolidado.md` aparece como `en progreso` (`:25`, `:109`) y como `abierto` (`:327`).

### 11.4 Crítico (C-n)

| ID | Hallazgo | Fuente | Acción |
|----|----------|--------|--------|
| C-1 | ID del módulo: resuelto por acta G0-1 (M23); falta alinear producto (`:129`) y debate antiguo (`debate-coo.md:103`) antes de nombrar tablas en el producto. | D-1; [acta G0-1](../../archive/2026-12/programa/acta-g0-1-renumeracion-catalogo.md) §2 | Alinear producto antes de crear `assets` |
| C-2 | El producto mezcla valor referencial con vida útil y depreciación; riesgo de depreciación de hecho en M23. | D-4 | Decisión CEO + asesor contable |
| C-3 | Inventario vacío genera OT huérfanas: correctivos sin `asset_id`. | [debate-coo-detalle-es-co.md](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) `:118` | D-6 y reporte de huecos |
| C-4 | Sin gate propio; E5 ext. usa gates de visitantes (G-DPA-BIO) que no tocan activos. | [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) `:60`, `:107` | Confirmar gates (Q-1) |
| C-5 | Estado de G-TENANT inconsistente dentro de `critico-consolidado.md` (`en progreso` vs `abierto`). | `critico-consolidado.md` `:25`, `:109`, `:327` | Corregir en el gate, no en M23 |

---

## 12. Preguntas abiertas

| ID | Pregunta | Dueño | Plazo |
|----|----------|-------|-------|
| Q-1 | ¿Qué gates aplican a E5 ext. (G-OPS, G-DPA-BIO o ninguno) y cuándo se alinea `module_id` del producto con M23? | CEO | Antes de crear tablas |
| Q-2 | ¿La ficha guarda valor de adquisición y vida útil (D-4), o solo valor referencial? | CEO + asesor contable | Antes de M23-1 |
| Q-3 | ¿Qué parámetros de alta contable y depreciación aplican en CO (NIIF/PUC)? `[PENDENTE-ASESOR]`. | Asesor contable (CO) | Antes de M23-5 |
| Q-4 | ¿Qué certificación o inspección exige cada categoría de equipo (ascensor, bomba, planta, CCTV) y con qué plazo? `[PENDENTE-ASESOR]`. | Asesor legal | Antes de M23-3 |
| Q-5 | ¿La baja de un bien común requiere consejo o asamblea según Ley 675? `[PENDENTE-ASESOR]`. | Asesor legal | Antes de M23-1 (flujo de baja) |
| Q-6 | ¿Base legal y retención para responsable interno y proveedor en `assets` (PII indirecta)? ¿Puede `porteria` consultar activos? | Asesor legal + DP | Antes de M23-1 |
| Q-7 | ¿Las categorías y estados se validan en campo (ascensor, HVAC, eléctrico, mobiliario)? | COO | Antes de M23-1 |
| Q-8 | ¿Límite de tamaño y tipos de documento adjunto, vía M16? | CTO | Antes de M23-3 |

---

## 13. Riesgos y dependencias

1. ID del producto desalineado con la acta G0-1 (M23 vs `module_id` M15): riesgo de asignar OT o tickets al módulo equivocado (D-1, D-2).
2. Valor referencial sin política contable puede volverse depreciación de hecho (D-4, Q-2).
3. Inventario incompleto genera OT sin `asset_id` (C-3; D-6).
4. Dependencias de M11 (órdenes) y M13 (contabilidad), ambas en épicas posteriores; G-FISC en progreso.
5. CCTV como activo puede arrastrar datos de grabación hacia M23 (D-7; CSO).

---

## 14. Fuera de escopo del sistema

- Depreciación NIIF automática y cálculo de vida útil (D-4; D-5).
- Acceso o retención de grabaciones CCTV (CSO / M21; D-7).
- Inventario de bodega, compras y facturas (M24; M16 según D-2).
- Pólizas y siniestros del bien (M26; D-11).
- Control de acceso y credenciales de portería (M12 / M21; D-12).

---

## 15. Backlog (IDs `M23-<n>`)

| ID | Historia | Épica | Dependencia de gate / spec |
|----|----------|-------|----------------------------|
| M23-1 | Tabla `assets` con RLS, CRUD y estados | E5 ext. | G-TENANT; D-1; D-8 |
| M23-2 | `asset_id` en OT de M11 e historial del activo | E5 ext. | M11; D-6 |
| M23-3 | Documentos adjuntos vía M16 | E5 ext. | M16 (`catalogo-modulos.md:53`, E6 ext., G-LEGAL-ASM); Q-8 |
| M23-4 | Reporte de valor referencial al consejo | E5 ext. | M14; D-4 |
| M23-5 | Alta contable en M13 | E4 ext. | G-FISC; Q-3; D-5 |
| M23-6 | Etiqueta QR opcional por activo | E5 ext. | M23-1 |
| M23-7 | Export CSV del inventario para asamblea anual | E5 ext. | M23-1 |

---

## 16. Decisiones de implementación y estado (f7-m23)

Esta sección registra lo que se implementó en la rama `f7-m23` y las decisiones que el código toma para los D-n pendientes. Cada decisión es revocable: si el CEO o el asesor deciden otra cosa, se cambia la regla y esta tabla.

| ID | Decisión | Marca | Consecuencia en código |
|----|----------|-------|------------------------|
| D-3 | Baja: solo `admin_ph`. Confirmación del consejo opcional, debe ser una aprobación M36 aprobada de la misma copropiedad, y queda registrada en `decommission_council_approval_id`. | `[DECIDIDO-CEO 2026-12-10, revogável]` | `POST /v1/patrimonio/assets/:id/decommission`; 422 `council_approval_invalid` si el identificador no es válido |
| D-4 | No se calcula ni persiste depreciación. Se guardan valor de adquisición y vida útil como datos, siempre etiquetados `referencial`. | `[DECIDIDO-CEO 2026-12-10, revogável]` | Campos `acquisition_value_minor`, `useful_life_months`, `value_ref_minor`; sin columnas de valor contable |
| D-5 | Alta contable y depreciación pertenecen a M13. M23 no escribe asientos. Parámetros NIIF/PUC: no definidos en código. | `[DECIDIDO-CEO 2026-12-10, revogável]` · límite de frontera `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` | `jurisdiction_rule` `asset.depreciation` (owner M13) sin valores; `legalStatus` `PENDENTE-ASESOR` |
| D-6 | Vínculo de OT correctiva opcional. M23 guarda su propio historial de órdenes (`asset_work_link`) por id de M11 y no cambia la tabla de M11. | `[DECIDIDO-CEO 2026-12-10, revogável]` (reafirma delegación del 2026-12-10) | `POST/GET /v1/patrimonio/assets/:id/work-orders`; reporte de huecos pendiente de M11 (M23-2) |
| D-7 | CCTV como activo con metadatos (ubicación, contrato de mantenimiento). Sin grabaciones, sin bookmarks de video. | `[DECIDIDO-CEO 2026-12-10, revogável]` | Categoría `security_cctv` sin campos de media |
| D-8 | Cuatro estados: `Operativo`, `En mantenimiento`, `Fuera de servicio`, `Baja`. `En reparación` no es un estado nuevo; se trata como alias de texto de `En mantenimiento`. | `[DECIDIDO-CEO 2026-12-10, revogável]` | `ASSET_STATUSES` de cuatro valores; `Baja` solo por la ruta de baja |
| D-9 | No se crea el rol `maintenance_lead`. El jefe de mantenimiento es `staff` con cambio de estado y vínculo de órdenes, sin edición de ficha ni valores. | `[DECIDIDO-CEO 2026-12-10, revogável]` · cambio de rol pendiente de CTO | Matriz `changeStatus`, `linkWork` para `staff` |
| D-10 | Alerta de garantía: vence en 60 días. Alerta de mantenimiento recurrente: 3 o más entradas a `En mantenimiento` en 12 meses. Valores configurables en código; no tienen fuente externa. | `[DECIDIDO-CEO 2026-12-10, revogável]` | `WARRANTY_ALERT_DAYS = 60`; `RECURRING_MAINTENANCE_COUNT = 3` en 12 meses |
| D-11 | Pólizas y siniestros fuera de M23 (M26). | `[DECIDIDO-CEO 2026-12-10, revogável]` | Sin tablas de pólizas |
| D-12 | Porteria, residente, copropietario, director, secretario, tesorero y revisor fiscal no tienen acceso al módulo. | `[DECIDIDO-CEO 2026-12-10, revogável]` (provisional para Q-6) | Ningún capability para esos roles en `CAPABILITY_ROLES` |

### 16.1 Puntos legales

- Valores fiscales, parámetros NIIF/PUC y plazos de conservación de activos: no se inventan. El pacote CO (`asset.package`, `asset.decommission_approval`, `asset.inspection`) queda con `legalStatus` `PENDENTE-ASESOR` y sin valores normativos. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`
- Moneda: `COP` desde `asset.package`. Si falta la regla, la API responde 422 `jurisdiction_rule_missing`.

### 16.2 Estado de implementación

- Backend: tablas `assets`, `asset_activity`, `asset_work_link`, `asset_document_link`, `asset_decommission_approval_use` con RLS forzado, migración `0111_m23_patrimonio`, rutas `/v1/patrimonio/*`, eventos `asset.record.created.v1`, `asset.status.changed.v1`, `asset.work.linked.v1`, `asset.work.unlinked.v1`, `asset.document.linked.v1`, `asset.document.unlinked.v1`, `asset.inventory.exported.v1`.
- Revisión del crítico (f7-m23), decisiones de implementación:
  - **Responsable (M4).** `responsible_staff_id` es el id de una persona (M1 `person`) de la copropiedad cuyo usuario tiene membresía en esa copropiedad. Persona sin usuario vinculado, o de otra copropiedad, responde 422 `responsible_staff_invalid`. Las membresías no tienen campo de estado: la fila de membresía es lo que significa "activo" aquí. Revocable: si M2 o M52 publican un modelo de colaborador propio, cambia esta regla.
  - **Proveedor (M4).** `vendor_id` solo exige forma uuid. Seguimiento: FK a la tabla de proveedores de M24 cuando exista (hoy no hay tabla `supplier` ni M24 en código).
  - **Alertas (M5).** La ventana de garantía se cuenta desde la fecha de hoy en `America/Bogota`, no desde `current_date` de la base de datos (a las 20:00 de Bogota el día UTC ya cambió).
  - **Desvinculación de OT (M6).** `POST /v1/patrimonio/assets/:id/work-orders/:link_id/unlink` marca `asset_work_link.unlinked_at`. La fila queda en el historial, la orden de M11 no cambia, y la orden puede volver a vincularse. Evento `asset.work.unlinked.v1`. Activo dado de baja: 409.
  - **Baja y aprobación M36 (H3).** Cada aprobación del consejo respalda como máximo una baja (`asset_decommission_approval_use`, único por copropiedad y aprobación, mismo patrón que `document_approval_use`). Segunda baja con la misma aprobación: 409 `council_approval_already_used`.
  - **Estado terminal (L6).** Trigger `assets_decommissioned_terminal` en la base: un activo `decommissioned` no puede cambiar de estado, ni por SQL directo.
  - **Unidad de los campos `*_minor` (f7-m23).** `acquisition_value_minor`, `value_ref_minor` y `totalValueRefMinor` (reporte) guardan **centavos de COP** (pesos × 100): `150000000` es $1.500.000,00. Un valor en pesos enteros se guarda multiplicado por 100. La API recibe y devuelve centavos sin convertir. La web muestra el valor dividido entre 100 (`formatMinor`, 2 decimales) y multiplica por 100 lo que el usuario escribe en pesos al enviar el formulario (`pesosToMinor`, hasta 2 decimales). El CSV de inventario conserva los centavos en las columnas `*_minor`. Se mantiene el nombre `*_minor`.
  - **Lecturas en la matriz M53 (M3).** `critical-actions.ts` solo clasifica mutaciones. Las dos lecturas con datos sensibles se listan en `READ_ROUTES`: exportación de inventario (crítica: valores y ids de responsable) y reporte resumen (rutina: solo agregados).
- Web: `apps/web/src/features/patrimonio` (inventario, ficha, alertas, reporte), copy en `apps/web/src/locales/es-CO/patrimonio.ts`.
- Pendiente: QR (M23-6, fuera de la fase), asiento en M13 (M23-5, bloqueado por G-FISC), reporte de huecos de OT sin `asset_id` (D-6, depende de M11), integración con M14 (solo endpoint de reporte), proveedor como FK a M24 (hoy `vendor_id` es uuid simple), director y revisor fiscal (Q-6).

## Critérios de aceite (verificação 2026-12-12)

Aceite só com evidência automatizada dos itens abaixo; baixa relevante, QR (M23-6) e asiento M13 seguem nos seus gates/decisões (D-3, G-FISC) sem que esta seção os libere.

- **US/RN/T sob medida:** US-1 (ficha com `asset_code`, nome es-CO, categoria, localização, instalação, garantia, valor referencial, estado, responsável e proveedor mantenedor); US-2+RN-3/T-2 (ativo `Baja`/`decommissioned` fora dos candidatos a OT nova do M11); US-3/T-4 (OT do M11 com `asset_id` aparece no histórico; RN-4/T-8: OT corretiva sem `asset_id` entra no reporte de huecos, sem inventar vínculo); US-4/T-5 (`accountant` lê valor e não edita); US-5 (reporte ao consejo com valor referencial e ativos fora de serviço, via M14). RN-5/T-3: resposta traz `value_label: "referencial"` e nenhum campo de depreciação/vida útil persistido (depreciação é M13). RN-6/T-6: sem `country_code` → 400; moeda/formato vêm do pacote CO. RN-7: baixa exige `admin_ph` e registra confirmação do consejo quando houver. RN-8: alerta de garantia por vencer e de «En mantenimiento» prolongado só com o N decidido (sem N de fonte, sem alerta inventado). Documentos do ativo só via M16; CCTV é ativo sem gravação nem acesso a vídeo.
- **Cross-tenant / RLS regra C:** `assets` e `asset_activity` (append-only) com `coproperty_id`, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`); sem GUC de tenant, zero linhas. T-1 estendido: ativo, histórico, documento M16, export CSV e QR da copropiedade A invisíveis a partir de B por lista, ID e export; FK de OT/documento não aceita `asset_id` de outra copropiedade.
- **Cross-role (§3):** `admin_ph` CRUD e baixa; jefe de mantenimiento/`staff` leem e só mudam estado operacional (criar/baixa/valor → 403); `accountant` leitura + valor (POST/PATCH → 403, T-5); `presidente_consejo`/`consejero` só reportes e valor (histórico de OT e escrita → 403); `porteria` e `residente`/`copropietario` sem acesso ao módulo (GET → 403, T-7), sem prejuízo do resumo publicado para assembleia.
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), cada um com ascensor, planta eléctrica, bomba de agua e CCTV como ativos, um em mantenimiento, um fuera de servicio, um dado de baja, garantia por vencer, OT vinculada e OT sem `asset_id` para o reporte de huecos; usuários es-CO de `admin_ph`, `staff`, `accountant`, consejo, `porteria` e residente nas duas, com `asset_code` repetido entre conjuntos para provar que o código não vaza nem colide cross-tenant.
- **Matriz de partes testada (§3):** residente/copropietário vê resumo aprovado, reporta falha via SAC (D21) e decide baixa relevante em assembleia; `admin_ph` mantém ficha/histórico; mantenimiento registra serviço no `asset_id`; `accountant` usa valor sem duplicar depreciação; consejo fiscaliza e aprova baixa relevante em acta; proveedor mantenedor vê só o ativo do seu contrato (M24/M43) e recebe sem retenção de cota (D20); administradora vê agregado; plataforma não guarda gravação CCTV nem depreciação automática.
- **D19/D21 onde relevante:** etiqueta QR do ativo (M23-6), quando entrar, é lida só pelo app da plataforma (QR padrão, NFC também vale; leitura fora do app não conta como prova) e resolve apenas o ativo da copropiedade do leitor; reporte de falha do residente nasce/volta como registro SAC (D21), sem canal paralelo.
