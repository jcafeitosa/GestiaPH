---
title: Módulo — Proveedores y contratación
status: accepted
locale_producto: es-CO
module_id: M24
capa: B
prioridad_demo: P2
---

# Proveedores — terceros, órdenes y CxP operativa

Gestión de **proveedores** que prestan servicio a la copropiedad (vigilancia outsource, ascensor, fumigación, aseo, jardinería, contador externo, etc.). Operación enlazada a **M13 CxP** sin duplicar el libro contable.

## Personas

| Persona | Uso |
| --- | --- |
| Administrador PH | Alta proveedor, órdenes de compra/servicio, evaluación |
| Contador | Facturas proveedor, causación M13, OCR U28 roadmap |
| Jefe mantenimiento | Solicitudes a proveedor técnico |
| Portería | Solo proveedores autorizados (visitante tipo proveedor M3) |

## Capacidades

### 1. Directorio de proveedores

- NIT, razón social, contacto, categoría, documentos (RUT, cámara, póliza M26).
- Estado: *Activo · Suspendido · Bloqueado*; motivo bloqueo auditado.

### 2. Contratos y órdenes

Flujo aprobación compras (COO):

```mermaid
flowchart TD
  R[Solicitud OC] --> M{Monto vs umbral}
  M -->|≤ umbral 1| A1[Admin PH aprueba]
  M -->|≤ umbral 2| A2[Director / purchasing]
  M -->|> umbral 2| A3[Consejo registro manual]
  A1 --> E[Emitida]
  A2 --> E
  A3 --> E
  E --> RC[Recepción / servicio]
```

- Estado **`Requiere acta consejo`** con adjunto manual sobre umbral alto.
- `contract_id` recomendado sobre umbral 1; alerta monoproveedor en categoría crítica.
- Contrato marco (vigencia, SLA, monto); órdenes de servicio puntuales.
- Procesos formales de **cotización y licitación** → [M32](modulo-rendicion-cuentas-licitaciones.md) (matriz comparativa, sobre cerrado).
- Pagos proveedor tras conciliación → [M35](modulo-finanzas-conciliacion-multicapa.md) (libro L2).
- Contratos sensibles → firma [M36](modulo-workflows-aprobacion-firma-electronica.md).
- Aprobación por monto (configurable): admin vs consejo; umbral alto → `BOARD_MAJORITY` M36.
- Enlace expediente M22 si disputa.

### 3. Recepción y facturas

- Registro factura entrante; adjunto PDF; estado *Borrador causación · Enviado a contador · Pagado*.
- Roadmap OCR Copropio-like → borrador comprobante M13.

### 4. Evaluación de desempeño

- Calificación por servicio (1–5 + comentario); agregado por proveedor para renovación.

### 5. Colaborador proveedor (outsourcing)

- Tipo empleo `vendor` en [personal-colaboradores](modulo-personal-colaboradores.md); acceso app limitado.

## Integraciones

M3 visitantes proveedor · M11 órdenes · M13 CxP · M22 contratos · M23 activos mantenidos · M26 pólizas exigidas · **M27** vitrine (opt-in profissionais) · **M30** parceiros comerciais.

## Opt-in vitrine (M27)

En ficha proveedor: «Autorizar publicación agregada en vitrine GestiaPH» — requiere admin + documentación vigente; revocable.

## Paridad mercado

U14 proveedores / CxP — SIPHO, PH Fácil; GestiaPH separa **operación M24** de **libro M13**.

---

---
title: Módulo — Proveedores, contratos y compras (M16)
status: draft
locale_producto: es-CO
module_id: M16
last_updated: 2026-12-08
references:
  - modulo-patrimonio-activos.md
  - modulo-contabilidad-dian-niif.md
---

# Proveedores y compras (M16)

Gestión de **terceros** que prestan servicio al conjunto: vigilancia outsourcada, ascensores, jardinería, aseo, suministros. Incluye **contratos**, **órdenes de compra** y **aprobaciones** — sin sustituir ERP ni nómina.

## Entidades

| Entidad | Descripción |
| --- | --- |
| `Vendor` | NIT, razón social, contacto, categoría |
| `Contract` | Vigencia, SLA, monto marco, documento PDF |
| `PurchaseOrder` | OC líneas, estado, vínculo OT o stock |
| `VendorEvaluation` | Score periódico (calidad, puntualidad) |

## Flujo aprobación compras (COO)

```mermaid
flowchart TD
  R[Solicitud OC] --> M{Monto vs umbral}
  M -->|≤ umbral 1| A1[Admin PH aprueba]
  M -->|≤ umbral 2| A2[Director / purchasing]
  M -->|> umbral 2| A3[Consejo registro manual]
  A1 --> E[Emitida]
  A2 --> E
  A3 --> E
  E --> RC[Recepción / servicio]
  RC --> C{¿Cierre contable?}
  C -->|Sí| M13[Export asiento sugerido M13]
```

Umbrales **paramétricos** por `coproperty_id` (COP). DB-B: plantilla umbrales empresa con override sede.

## Cartera proveedor vs cartera residente

| | M16 | M8 |
| --- | --- | --- |
| Deudor/acreedor | Conjunto ↔ proveedor | Unidad ↔ conjunto |
| UI | DPT-10 | DPT-03 |
| Pagos | Registro salida + adjunto; integración banco fase posterior | Wompi residente |

**Regla UI:** nunca mezclar saldo proveedor con estado de cuenta residente.

## Personal proveedor (empleo vendor)

Vigilancia outsourcada: personas con `employment: vendor` en [modulo-personal-colaboradores.md](modulo-personal-colaboradores.md); acceso app limitado a checklist contrato.

## Estados OC

`Borrador` → `Pendiente aprobación` → `Aprobada` → `En ejecución` → `Recibida` → `Cerrada` / `Anulada`

## Widget M16

- Contratos por vencer (30/15/7 días).
- OC pendientes aprobación.
- Proveedores con OT vencidas (join M11).

## Criterios de acepte

1. Admin registra proveedor + contrato con PDF.
2. OC requiere aprobación según monto; auditoría quién aprobó.
3. OT M11 puede referenciar `vendor_id` y `contract_id`.
4. Export líneas OC para contador (CSV); gate M13 no bloquea operación.

---

---
title: Módulo — Proveedores, contratos y compras (M16)
status: draft
locale_producto: es-CO
module_id: M16
last_updated: 2026-12-08
references:
  - modulo-patrimonio-activos.md
  - modulo-contabilidad-dian-niif.md
---

# Proveedores y compras (M16)

Gestión de **terceros** que prestan servicio al conjunto: vigilancia outsourcada, ascensores, jardinería, aseo, suministros. Incluye **contratos**, **órdenes de compra** y **aprobaciones** — sin sustituir ERP ni nómina.

## Entidades

| Entidad | Descripción |
| --- | --- |
| `Vendor` | NIT, razón social, contacto, categoría |
| `Contract` | Vigencia, SLA, monto marco, documento PDF |
| `PurchaseOrder` | OC líneas, estado, vínculo OT o stock |
| `VendorEvaluation` | Score periódico (calidad, puntualidad) |

## Flujo aprobación compras (COO)

```mermaid
flowchart TD
  R[Solicitud OC] --> M{Monto vs umbral}
  M -->|≤ umbral 1| A1[Admin PH aprueba]
  M -->|≤ umbral 2| A2[Director / purchasing]
  M -->|> umbral 2| A3[Consejo registro manual]
  A1 --> E[Emitida]
  A2 --> E
  A3 --> E
  E --> RC[Recepción / servicio]
  RC --> C{¿Cierre contable?}
  C -->|Sí| M13[Export asiento sugerido M13]
```

Umbrales **paramétricos** por `coproperty_id` (COP). DB-B: plantilla umbrales empresa con override sede.

## Cartera proveedor vs cartera residente

| | M16 | M8 |
| --- | --- | --- |
| Deudor/acreedor | Conjunto ↔ proveedor | Unidad ↔ conjunto |
| UI | DPT-10 | DPT-03 |
| Pagos | Registro salida + adjunto; integración banco fase posterior | Wompi residente |

**Regla UI:** nunca mezclar saldo proveedor con estado de cuenta residente.

## Personal proveedor (empleo vendor)

Vigilancia outsourcada: personas con `employment: vendor` en [modulo-personal-colaboradores.md](modulo-personal-colaboradores.md); acceso app limitado a checklist contrato.

## Estados OC

`Borrador` → `Pendiente aprobación` → `Aprobada` → `En ejecución` → `Recibida` → `Cerrada` / `Anulada`

## Widget M16

- Contratos por vencer (30/15/7 días).
- OC pendientes aprobación.
- Proveedores con OT vencidas (join M11).

## Criterios de acepte

1. Admin registra proveedor + contrato con PDF.
2. OC requiere aprobación según monto; auditoría quién aprobó.
3. OT M11 puede referenciar `vendor_id` y `contract_id`.
4. Export líneas OC para contador (CSV); gate M13 no bloquea operación.