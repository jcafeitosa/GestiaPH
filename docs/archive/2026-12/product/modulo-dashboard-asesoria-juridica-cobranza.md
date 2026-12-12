---
title: Dashboards — Asesoría jurídica y cobranza
status: accepted
locale_producto: es-CO
module_ids: M22, M8, M14
dashboard_routes:
  l1: /director/centro-juridico
  l2: /admin/centro-juridico
profiles: P-ADM, P-COP, P-AUTO, P-CON
owner_decision: CEO 2026-12-08
---

# Centro jurídico y cobranza — dashboards integrados

Dos **paneles de gestión** en web cliente (shells **DB-A** y **DB-B**), compartiendo motor **M14** y datos de **M22** (jurídico) y **M8** (cartera), con **modelo de proveedor configurable**:

| Modo | Quién opera asesoría / cobranza | Quién puede facturar el servicio |
| --- | --- | --- |
| **A — Administradora proveedora** | Equipo jurídico / cobranza de la **empresa administradora** (L1) para sus conjuntos L2 | Administradora al conjunto (honorarios, fee por gestión o paquete) |
| **B — Conjunto directo** | **Copropiedad** (P-COP / P-AUTO) o firma externa invitada al tenant | Firma externa / contador; **sin** cargo automático L1 |
| **C — Híbrido** | Asesoría L1 + cobranza L2 (o inverso) | Por dominio en configuración |

> **No** es despacho ni cobranza coactiva automatizada. UI es-CO: «Gestión de cartera y expedientes» — no «recuperación garantizada».

## Rutas y shells

| Shell | Ruta (es-CO) | Título header |
| --- | --- | --- |
| **DB-A** | `/director/centro-juridico` | «Centro jurídico · Portfolio» |
| **DB-B** | `/admin/centro-juridico` | «Centro jurídico · [Copropiedad activa]» |

**Pestañas obligatorias** (misma URL, deep-link `?tab=`):

1. **Asesoría jurídica** — consultas, paquetes, plazos, enlace expedientes M22.
2. **Cobranza** — mora, acuerdos, etapas prejurídico/judicial, enlace cartera M8.

```mermaid
flowchart TB
  subgraph config [Configuración tenant]
    PA[provider_legal: L1|L2|external]
    PC[provider_collections: L1|L2|external]
    CTR[Contrato servicio L1→L2 opcional]
  end
  subgraph dash [Centro jurídico M14]
    TAB1[Tab Asesoría]
    TAB2[Tab Cobranza]
  end
  M22[M22 Expedientes] --> TAB1
  M8[M8 Cartera] --> TAB2
  PA --> TAB1
  PC --> TAB2
  CTR --> TAB2
```

## Modo A — Administradora como proveedora (cobro del servicio)

### Contrato de servicio L1 → L2

| Campo | Descripción |
| --- | --- |
| `service_legal_enabled` | Asesoría jurídica por administradora |
| `service_collections_enabled` | Gestión de cobranza por administradora |
| `pricing_model` | `fixed_monthly` \| `per_case` \| `percent_recovered` \| `mixed` |
| `fee_legal_monthly` | COP/mes (si aplica) |
| `fee_per_collection_case` | COP por unidad en etapa prejurídica+ |
| `percent_recovered_cap` | Tope % sobre capital recuperado (con tope legal en copy) |
| `acceptance_record` | Aceptación admin PH / acta consejo (enlace M16/M10); plantilla [L1→L2](../../../product/plantilla-contrato-servicios-juridico-cobranza-l1-l2.md) (R35) |

**Facturación al conjunto:**

- Cargo recurrente o por evento en **M8** (concepto «Servicio jurídico / cobranza [Administradora]») **o** nota de débito en **M13** según política contable del contrato de administración PH.
- **Separado** de la licencia SaaS GestiaPH (factura L1 a GestiaPH).

### Vista DB-A (director)

| Widget | Contenido |
| --- | --- |
| W-A7a | Conjuntos con servicio jurídico activo / sin aceptar |
| W-A7b | Consultas asesoría abiertas por sede (SLA) |
| W-A7c | Cartera en mora agregada portfolio + % recaudo jurídico |
| W-A7d | Ingresos mes servicios jurídico+cobranza (honorarios facturados L2) |
| W-A7e | Expedientes judiciales activos por conjunto |

Drill-down: clic sede → `/admin/centro-juridico?coproperty_id=`.

### Vista DB-B (conjunto como cliente del servicio)

| Widget | Contenido |
| --- | --- |
| W-B10a | Resumen paquete contratado (horas / casos restantes) |
| W-B10b | Mis solicitudes asesoría (estado) |
| W-B10c | Unidades en mora por etapa cobranza |
| W-B10d | Acuerdos de pago vigentes |
| W-B10e | Botón «Nueva consulta jurídica» (radicado M22 subtipo `consulta_asesoria`) |

**Permisos:** admin PH crea consultas; consejo **lectura** en expedientes sensibles (DB-D enlace).

## Modo B — Conjunto directo (sin administradora proveedora)

Aplica cuando el **cliente L1** es la copropiedad (P-AUTO) o el conjunto **no** delegó jurídico/cobranza a la administradora.

| Comportamiento | Detalle |
| --- | --- |
| Ruta DB-A | Oculta sección «servicios facturados a conjuntos» |
| Centro jurídico | Solo **DB-B** `/admin/centro-juridico` |
| Proveedor | `provider_* = coproperty`; usuarios invitados abogado (`legal_external`) |
| Cobranza | Cartera M8 operada por admin PH + contador; judicial vía M22 |
| Costos externos | Registro en M24 proveedor (firma abogados), no cargo L1 |

## Modo C — Híbrido

| Dominio | `provider_legal` | `provider_collections` |
| --- | --- | --- |
| Ejemplo 1 | L1 (asesoría centralizada) | L2 (cobranza interna del admin PH) |
| Ejemplo 2 | L2 (abogado del conjunto) | L1 (cartera morosa gestionada por call center administradora) |

UI muestra badge en header: «Asesoría: [Administradora] · Cobranza: [Copropiedad]».

## Tab Asesoría jurídica — capacidades

| ID | Función | Módulo |
| --- | --- | --- |
| AJ-01 | Radicar **consulta** (no litigio): tema, urgencia, adjuntos | M22 tipo `consulta_asesoria` |
| AJ-02 | Paquetes: horas incluidas / vencimiento; alerta 80 % consumo | Config L1 o L2 |
| AJ-03 | Calendario plazos compartido M22 | M22 |
| AJ-04 | Respuesta formal PDF (plantilla Legal revisada) | M16/M22 |
| AJ-05 | Escalar consulta → expediente judicial / cobro | M22 |
| AJ-06 | Historial por unidad / zona común (sin PII L3 en DB-A agregado) | RLS |

**Copy obligatorio (es-CO):** «Orientación de gestión. No constituye opinión legal vinculante salvo dictamen firmado por profesional habilitado.»

## Tab Cobranza — capacidades

| ID | Función | Módulo |
| --- | --- | --- |
| CO-01 | Embudo por **etapa**: al día → mora 1–30 → 31–60 → 61–90 → prejurídico → judicial | M8 + tags |
| CO-02 | Comunicaciones mora (email/push/WhatsApp M6) con plantillas aprobadas | M6, G-LEGAL-MKT |
| CO-03 | **Acuerdo de pago** digital (residente acepta en M9/M8) | M8, M9 |
| CO-04 | Generar cargo honorarios cobranza (solo Modo A + contrato activo) | M8 |
| CO-05 | Abrir expediente **cobro cartera judicial** desde unidad | M22 |
| CO-06 | Paz y salvo bloqueado según reglas cartera | M8 |
| CO-07 | Export cartera morosa para abogado (Modo B) | M8, audit M34 |

```mermaid
stateDiagram-v2
  [*] --> al_dia
  al_dia --> mora: vencimiento cuota
  mora --> acuerdo: acuerdo firmado
  mora --> prejuridico: política conjunto
  acuerdo --> al_dia: cumplimiento
  acuerdo --> prejuridico: incumplimiento
  prejuridico --> judicial: autorización acta/consejo
  judicial --> [*]: cierre expediente M22
```

## Integraciones

| Sistema | Uso |
| --- | --- |
| **M5 PQRS** | Escalada cobro / convivencia → cobranza o M22 |
| **M25** | Multa a cartera → aparece en embudo cobranza |
| **M32** | Licitación firma abogados; transparencia si honorarios > umbral |
| **M33 SAC-L2** | Residente pregunta por mora → ticket enlazado a unidad CO-* |
| **M31** | Traspaso admin: expedientes y etapas cobranza migran con acta |

## Permisos (resumen)

| Rol | DB-A centro | DB-B centro |
| --- | --- | --- |
| `director` L1 | Lectura/escritura portfolio servicios | — |
| `legal_ops_l1` (nuevo rol sugerido) | Escritura asesoría/cobranza multi-sede | — |
| `admin_ph` L2 | Lectura portfolio propio (si proveedor L1) | Escritura conjunto |
| `accountant` | — | Lectura cobranza + cargos M8 |
| `consejo` | — | Lectura expedientes aprobación judicial |
| `legal_external` | — | Invitado expedientes asignados |

RLS: en Modo A, equipo L1 ve N `coproperty_id` **solo** con contrato servicio activo.

## Operación por agente (ADR-019)

| Opera el agente | Escala a humano | Sólo humano |
| --- | --- | --- |
| Recordatorios, segmentación, conciliación de pagos, plan de pagos dentro de política | Acuerdo fuera de política, disputa, monto sobre umbral | Dictamen jurídico de cobranza (G-LEGAL-COBRANZA), demanda o decisión de cesión |

Reglas de contacto (Ley 2300/2023, texto verificado 2026-12-08):
- Art. 3: franjas L-V 7:00–19:00 y sábados 8:00–15:00; sin contacto domingos ni festivos; tope de un contacto por día y no por varios canales en la misma semana. Horario distinto sólo si el deudor lo pide expresamente por un instrumento distinto del contrato (parágrafo).
- Art. 4: no contactar referencias personales; avalista, codeudor o deudor solidario se contactan en esa condición.
- Decisión: estas reglas se aplican a toda cobranza del módulo, aunque el alcance del art. 1 para expensas de PH no esté confirmado.

## Gates

| Gate | Criterio |
| --- | --- |
| **G-LEGAL-OPS** | Tipos expediente + consulta; plantillas mora |
| **G-LEGAL-COBRANZA** | Sin prometer % recuperación; autorización judicial documentada; honorarios % con tope y acta |
| **G-LEGAL-MSA** | Cláusulas tratamiento datos si L1 accede mora portfolio |
| **G-LEGAL-MKT** | Copy asesoría / cobranza en landing |

## Exclusiones

- Scoring crediticio externo integrado sin contrato DPA.
- Embargo o notificación judicial simulada en app.
- Cobro automático en cuenta sin mandato expreso residente.

## Referencias

- [Gestión jurídica M22](modulo-gestion-juridica.md)
- [Cartera y pagos M8/M9](modulo-pagos-residente.md)
- [Modelo clientes y shells](../../../archive/2026-12/programa/modelo-clientes-dashboards-integrados.md)
- [Wireframes texto](../../../archive/2026-12/programa/wireframes-texto-centro-juridico-cobranza.md)