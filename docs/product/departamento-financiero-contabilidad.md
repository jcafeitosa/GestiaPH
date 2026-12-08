---
title: Departamento — Financiero, tesorería y contabilidad
status: accepted
locale_producto: es-CO
department_id: DPT-03, DPT-04
modules: M8, M9, M13, M14, M35
profiles: P-ADM, P-COP, P-AUTO, P-CON, P-OTR
---

# Financiero y contable — departamento completo

Agrupa **tesorería y cartera** (DPT-03) y **contabilidad fiscal NIIF/DIAN** (DPT-04) en un flujo único para administradoras y conjuntos.

## DPT-03 — Financiero / tesorería

| Proceso | Módulo | Perfil |
| --- | --- | --- |
| Presupuesto de gastos comunes (ordinario / extraordinario) | M13 | P-ADM, P-COP |
| Causación cuotas de administración | M8 | Todos salvo P-RES |
| Estados de cuenta por unidad | M8 | P-RES lectura |
| Morosidad y acuerdos de pago | M8 | Admin |
| Recaudo en línea Wompi / wallets | M9 | P-RES |
| Conciliación bancaria multicapa L0/L1/L2 | **M35** | P-ADM, P-CON; integración bancos MCP [ADR-017](../architecture/adr/ADR-017-external-services-mcp-adapters.md) |
| Comprobantes y libro (post-conciliación) | M13 | P-ADM, P-CON |
| Cuentas por pagar operativa | M24 → M13 | Admin |
| Tesorería multi-cuenta por conjunto | M8 | P-ADM portfolio |
| Paz y salvo | M8 | Admin + P-RES certificado |
| Proyección flujo de caja | M14 | P-ADM director |

## DPT-04 — Contabilidad y fiscal

Módulo fiscal completo: [modulo-fiscal-completo-dian.md](modulo-fiscal-completo-dian.md) · mapa DIAN [integracion-dian-mapa-completo.md](../engineering/integracion-dian-mapa-completo.md) · detalle contable [modulo-contabilidad-dian-niif.md](modulo-contabilidad-dian-niif.md).

| Proceso | Notas |
| --- | --- |
| Libro y PUC | Por `coproperty_id`; consolidado P-ADM |
| Facturación electrónica DIAN | ADR-003, gate G-FISC |
| NIIF estados + notas + paquete asamblea | D1 moat |
| Exógena / cierre año | P-CON |
| Activos fijos zonas comunes | M23 ↔ M13 |
| Auditoría cambios cartera y cierre | Transversal |

## Rol contador (P-CON)

Ruta web `/contador`: solo DPT-03 lectura acotada + **DPT-04** escritura acotada + export; sin portería ni RH.

## Consolidado administradora (P-ADM)

- Dashboard **DPT-01** con ranking mora, recaudo %, aging por sede.
- Cierre NIIF holding (empresa administradora) fase C roadmap.

## Gates

- **G-FISC**, **G-PAY** — obligatorios para GA fiscal y pagos.

## Referencias

- [Pagos residente](modulo-pagos-residente.md)
- [Proveedores](modulo-proveedores-contratos.md)