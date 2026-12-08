---
title: Ingeniería — RADIAN y recepción de factura electrónica (proveedor)
status: draft
gap: GAP-12
parent: docs/product/modulo-contabilidad-dian-niif.md
gate: G-FISC
---

# RADIAN — adquisiciones y recepción FE (C5)

Extensión **M13** fase **C5**. GestiaPH ya contempla **emisión** FE hacia DIAN (vía PT **ADR-003**); este documento define **recepción** de facturas de proveedores y eventos asociados al ecosistema DIAN (**RADIAN** / registro de adquisiciones según normativa vigente).

> **Aviso:** normativa DIAN y anexos técnicos cambian. Validar con contador CO y PT antes de GA. **No constituye asesoría fiscal.**

## Objetivo producto

| Caso | Usuario | Valor |
| --- | --- | --- |
| Factura proveedor mantenimiento | Contador L2 | Causar CxP sin digitar manual |
| Nota crédito proveedor | Contador | Contraasiento trazable |
| Evento aceptación / rechazo | Admin + contador | Trazabilidad RADIAN |
| Consolidado administradora | Contador L1 | Cola recepción multi-NIT |

**Paridad:** SIPHO, Helisa, Kipo — recepción XML y conciliación; GestiaPH enlaza **M24** órdenes y **M32** licitación.

## Alcance v1 (post C2 emisión)

| Incluido | Excluido v1 |
| --- | --- |
| Ingesta XML + CUFE validación básica | Todos los tipos documento DIAN día 1 |
| Match PO **M24** / orden licitación **M32** | Autorespuesta sin humano en montos altos |
| Cola «pendiente aceptación» | Sustituir portal DIAN oficial |
| Eventos outbox hacia PT si requerido | GestiaPH como PT RADIAN |

## Flujo

```mermaid
flowchart LR
  MAIL[Email / API PT] --> ING[Ingesta XML]
  ING --> VAL[Validar CUFE estructura]
  VAL --> MATCH[Match OC M24 / licit M32]
  MATCH --> REV[Revisión contador]
  REV --> EVT[Evento RADIAN vía PT]
  REV --> AP[Asiento CxP M13]
```

## Eventos (outbox — borrador)

| Evento | Productor | Consumidor |
| --- | --- | --- |
| `dian.supplier_invoice.received` | ingest | M13 CxP draft |
| `dian.supplier_invoice.matched` | rules | M24 notification |
| `dian.radian.event.requested` | M13 | PT adapter |
| `dian.radian.event.acknowledged` | PT webhook | M13 status |

Idempotencia: clave `coproperty_id + supplier_nit + cufe` (o número-factura proveedor).

## Datos mínimos

```
SupplierInvoice (coproperty_id, supplier_nit, cufe, xml_hash, amount, status)
SupplierInvoiceLine (account_puc?, cost_center?, purchase_order_id?)
RadianEventLog (supplier_invoice_id, event_type, pt_payload_hash, result)
```

RLS: `coproperty_id`.

## UI (es-CO)

| Pantalla | Ruta borrador |
| --- | --- |
| Bandeja recepción | `/contador/facturas-proveedor` |
| Detalle + match OC | modal comparación líneas |
| Acción aceptar/rechazar | doble confirmación + motivo |

## Gates

| Gate | Criterio |
| --- | --- |
| **G-FISC** | Piloto PT con recepción habilitada |
| **G-FIN-RECON** | No duplicar con M35 bancos |

## Fases

| Fase | Entregable |
| --- | --- |
| Doc | Este archivo + eventos en producto |
| C5a | Email ingest + cola manual |
| C5b | API PT + eventos RADIAN |
| C5c | Match automático M24 ≥80 % líneas |

## Referencias

- [modulo-contabilidad-dian-niif.md](../product/modulo-contabilidad-dian-niif.md) C5
- [dian-facturacion-electronica.md](dian-facturacion-electronica.md)
- [ADR-003](../architecture/adr/ADR-003-dian-strategy.md)
- [modulo-proveedores-contratos.md](../product/modulo-proveedores-contratos.md)