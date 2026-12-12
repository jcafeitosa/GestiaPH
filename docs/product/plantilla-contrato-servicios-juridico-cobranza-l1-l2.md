---
title: Plantilla — contrato servicios jurídicos y cobranza (L1 → L2)
status: draft
locale_producto: es-CO
gate: G-LEGAL-COBRANZA
backlog: R35
owners: Legal, CFO, CPO
review: abogado CO obligatorio antes de uso comercial
---

# Contrato tipo — administradora (L1) → copropiedad (L2)

Borrador para **Modo A** del [centro jurídico](modulo-dashboard-asesoria-juridica-cobranza.md). **No** es contrato GestiaPH SaaS; es acuerdo entre **empresa administradora** y **conjunto** habilitado en plataforma.

> **Aviso:** solo borrador de producto. Debe ser revisado y adaptado por abogado licenciado en Colombia antes de firma.

## 1. Partes

- **PRESTADOR:** [Razón social administradora], NIT …, en adelante «Administradora».
- **BENEFICIARIO:** [Copropiedad / propiedad horizontal], NIT …, en adelante «Conjunto».

## 2. Objeto

La Administradora presta al Conjunto, a través de GestiaPH, los servicios opcionales:

| Servicio | Incluido (Sí/No) | Descripción breve |
| --- | --- | --- |
| **Asesoría jurídica** | | Consultas radicadas en centro jurídico; no litigio salvo encargo expreso |
| **Gestión de cobranza** | | Comunicaciones de mora, acuerdos, etapa prejurídica; judicial solo con autorización del órgano de gobierno |

## 3. Honorarios (registro en M8 / M13)

| Modelo | Detalle |
| --- | --- |
| Cuota fija mensual | COP ______ / mes |
| Fee por caso / unidad | COP ______ por radicado cobranza desde etapa ______ |
| Porcentaje recuperación | _____ % sobre capital recuperado; **tope máximo** _____ % o COP ______ (el menor) |

Facturación: cargo en estado de cuenta del Conjunto o nota débito según contrato de administración PH vigente. IVA según tratamiento fiscal aplicable.

## 4. Aceptación en plataforma

- Registro electrónico: usuario `admin_ph` del Conjunto + acta o autorización consejo adjunta (M16).
- Fecha inicio / fin renovable.
- Revocatoria: preaviso _____ días; casos abiertos se cierran según política interna.

## 5. Límites de responsabilidad (cláusula tipo — validar Legal)

- La Administradora no garantiza porcentaje de recuperación de cartera.
- Las orientaciones jurídicas no son dictamen vinculante salvo documento firmado por profesional habilitado.
- GestiaPH es **herramienta tecnológica**; no es parte de este contrato salvo que el Conjunto tenga MSA SaaS separado con GestiaPH.

## 6. Protección de datos

Tratamiento de morosos y expedientes conforme Ley 1581; encargados y finalidades en anexo / política PH.

## 7. Campos plataforma (`LegalServiceAgreement`)

| Campo API (conceptual) | Uso |
| --- | --- |
| `management_company_id` | L1 |
| `coproperty_id` | L2 |
| `service_legal_enabled` | boolean |
| `service_collections_enabled` | boolean |
| `pricing_model` | enum |
| `accepted_at` / `accepted_by_user_id` | trazabilidad M34 |

## Criterio cierre R35 / G-LEGAL-COBRANZA

- [ ] Abogado CO entrega versión «apto pilotaje».
- [ ] CFO valida modelos de facturación vs M8/M13.
- [ ] CPO enlaza flujo aceptación en wireframe centro jurídico §4.

## Referencias

- [modulo-dashboard-asesoria-juridica-cobranza.md](modulo-dashboard-asesoria-juridica-cobranza.md)
- [critico-consolidado.md](../archive/2026-12/programa/critico-consolidado.md) G-LEGAL-COBRANZA