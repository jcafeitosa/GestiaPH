---
title: Departamento — Jurídico, cumplimiento y convivencia
status: accepted
locale_producto: es-CO
department_id: DPT-06, DPT-12, DPT-14
modules: M22, M10, M25, M5
profiles: P-ADM, P-COP, P-AUTO, P-OTR
---

# Jurídico y cumplimiento — departamento completo

Integra **gestión jurídica operativa** (DPT-06), **gobierno corporativo** (DPT-12) y **convivencia** (DPT-14).

## DPT-06 — Jurídico

Spec: [modulo-gestion-juridica.md](modulo-gestion-juridica.md). **Dashboards:** [modulo-dashboard-asesoria-juridica-cobranza.md](modulo-dashboard-asesoria-juridica-cobranza.md) (asesoría + cobranza; proveedor L1 o L2).

- Expedientes (cobro, daños, laboral, proveedor, regulatorio).
- Centro jurídico web: consultas asesoría, embudo cobranza M8, honorarios administradora opcionales.
- Contratos y vencimientos.
- Calendario plazos con abogado externo (usuario invitado).
- Escalada desde PQRS M5 y comparendos M25.
- Paquete probatorio exportable.
- Gate **G-LEGAL-OPS**.

## DPT-12 — Gobierno y asambleas

- Convocatoria, quórum, votación, acta M10.
- Encuestas formales ligeras M17.
- Enlace paquete financiero NIIF M13 para asamblea (D1).

## DPT-14 — Convivencia

Spec: [modulo-convivencia-sanciones.md](modulo-convivencia-sanciones.md).

- Manual digital reglamento PH.
- Comparendos y sanciones (multa a cartera solo con acta).

## Oficina jurídica central (P-ADM)

- Vista portfolio: expedientes críticos por conjunto.
- Plantillas contrato marco proveedores replicables M24.

## Integraciones

**M31** traspaso entre administradoras: [modulo-cambio-administradora](modulo-cambio-administradora.md) (actas, triple consentimiento, gate **G-MIGRATION-ADMIN**).

**M34** control interno y auditoría: [modulo-compliance-auditoria-control](modulo-compliance-auditoria-control.md) (checklists, 1581, audit log — gate **G-COMPLIANCE-AUDIT**).

**M32** rendición y licitaciones: [modulo-rendicion-cuentas-licitaciones](modulo-rendicion-cuentas-licitaciones.md) (portal transparencia, conflictos en adjudicación).

## Límites

- [debate-legal](../archive/2026-12/programa/debates/debate-legal.md): sin prometer cumplimiento automático Ley 675/DIAN.
- Dictamen abogado CO pendiente ([brief](../archive/2026-12/programa/debates/brief-revision-asesor-legal-co.md)).