---
title: Ingeniería — Facturación electrónica DIAN
status: draft
parent: docs/product/modulo-contabilidad-dian-niif.md
---

# Facturación electrónica DIAN (notas de ingeniería)

Documentación de producto: [modulo-fiscal-completo-dian.md](../product/modulo-fiscal-completo-dian.md) · [modulo-contabilidad-dian-niif.md](../product/modulo-contabilidad-dian-niif.md). **Mapa completo DIAN:** [integracion-dian-mapa-completo.md](integracion-dian-mapa-completo.md).

## Fuentes oficiales (consultar versión latest)

| Recurso | URL |
| --- | --- |
| DIAN — Factura electrónica | https://www.dian.gov.co/impuestos/factura-electronica |
| Catálogo de stacks | [stack-catalog.md](stack-catalog.md) — añadir fila con `last_verified` al implementar |

Antes de código: completar habilitación en ambiente **pruebas** DIAN y definir si GestiaPH actúa como **software propio del facturador** o vía **PT aliado** (decisión legal/comercial).

## Componentes en `apps/api` (roadmap)

| Componente | Responsabilidad |
| --- | --- |
| `dian/resolution` | Resoluciones por `coproperty_id` (prefijo, desde, hasta, vigencia) |
| `dian/invoice_builder` | UBL desde líneas de facturación cartera |
| `dian/signer` | Firma XML con certificado en vault |
| `dian/dispatch` | Cola envío, reintentos, idempotencia por número factura |
| `dian/status_poll` | Sincronizar estado DIAN → `dian_invoice.status` |

## Invariantes

- Numeración **atómica** por resolución (sin huecos no justificados).
- XML y PDF almacenados inmutables (hash SHA-256) por auditoría.
- Rechazo DIAN → no marcar cartera como facturada electrónicamente hasta corrección.

## Pruebas

- Conjunto de habilitación DIAN (datos de prueba oficiales).
- Tests unitarios de numeración, CUFE (si librería oficial o algoritmo documentado), sin llamadas red en CI.
- Ambiente staging con certificado de pruebas.

## Recepción y RADIAN (C5)

Emisión: componentes § arriba. **Recepción** facturas proveedor y eventos RADIAN: [dian-radian-recepcion-fe.md](dian-radian-recepcion-fe.md) (GAP-12, gate **G-FISC**).

---

---
title: Ingeniería — Facturación electrónica DIAN
status: draft
parent: docs/product/modulo-contabilidad-dian-niif.md
---

# Facturación electrónica DIAN (notas de ingeniería)

Documentación de producto: [modulo-contabilidad-dian-niif.md](../product/modulo-contabilidad-dian-niif.md).

## Fuentes oficiales (consultar versión latest)

| Recurso | URL |
| --- | --- |
| DIAN — Factura electrónica | https://www.dian.gov.co/impuestos/factura-electronica |
| Catálogo de stacks | [stack-catalog.md](stack-catalog.md) — añadir fila con `last_verified` al implementar |

Antes de código: completar habilitación en ambiente **pruebas** DIAN y definir si GestiaPH actúa como **software propio del facturador** o vía **PT aliado** (decisión legal/comercial).

## Componentes en `apps/api` (roadmap)

| Componente | Responsabilidad |
| --- | --- |
| `dian/resolution` | Resoluciones por `coproperty_id` (prefijo, desde, hasta, vigencia) |
| `dian/invoice_builder` | UBL desde líneas de facturación cartera |
| `dian/signer` | Firma XML con certificado en vault |
| `dian/dispatch` | Cola envío, reintentos, idempotencia por número factura |
| `dian/status_poll` | Sincronizar estado DIAN → `dian_invoice.status` |

## Invariantes

- Numeración **atómica** por resolución (sin huecos no justificados).
- XML y PDF almacenados inmutables (hash SHA-256) por auditoría.
- Rechazo DIAN → no marcar cartera como facturada electrónicamente hasta corrección.

## Pruebas

- Conjunto de habilitación DIAN (datos de prueba oficiales).
- Tests unitarios de numeración, CUFE (si librería oficial o algoritmo documentado), sin llamadas red en CI.
- Ambiente staging con certificado de pruebas.