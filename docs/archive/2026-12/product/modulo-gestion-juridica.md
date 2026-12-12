---
title: Módulo — Gestión jurídica del conjunto
status: accepted
locale_producto: es-CO
module_id: M22
capa: B-C
prioridad_demo: P2
---

# Gestión jurídica — expedientes, plazos y contratos

**Operación jurídica** de la copropiedad y la administradora: seguimiento de casos, contratos, obligaciones y documentos con **trazabilidad**. **No** es despacho de abogados ni opinión legal automatizada.

> Alineado a límites de [debate-legal](../../../archive/2026-12/programa/debates/debate-legal.md): plantillas y plazos son **configurables**; validación con abogado CO antes de marketing.

## Personas

| Persona | Uso |
| --- | --- |
| Administrador PH | Crear expedientes, subir documentos, calendario plazos |
| Representante legal / consejo | Aprobar contratos sensibles, ver estado litigios |
| Abogado externo (usuario invitado opcional) | Lectura/comment en expediente; sin acceso cartera |
| Director administradora | Vista portfolio: expedientes críticos por conjunto |

## Capacidades

### 0. Dashboard centro jurídico (M14)

Paneles **Asesoría jurídica** y **Cobranza** en `/director/centro-juridico` y `/admin/centro-juridico`: proveedor **administradora** (servicio facturable al conjunto) o **conjunto directo**. Spec: [modulo-dashboard-asesoria-juridica-cobranza.md](modulo-dashboard-asesoria-juridica-cobranza.md).

### 1. Expediente jurídico

- Tipos: **consulta asesoría**, **cobro cartera judicial**, **daños zonas comunes**, **laboral colaborador**, **proveedor**, **convivencia escalada**, **regulatorio**, **otro**.
- Radicado interno; partes; cuantía estimada; abogado externo (contacto).
- Estados configurables; historial inmutable.

### 2. Calendario de plazos

- Hitos: audiencia, respuesta demanda, renovación contrato, vencimiento póliza (M26).
- Alertas email/push; texto UI: «Verificar con asesor jurídico».

### 3. Contratos y documentos legales

- Repositorio por conjunto; tipos: administración PH, vigilancia, mantenimiento ascensor, arriendo locales, etc.
- Vigencia, alertas 90/60/30 días; enlace **M24** proveedor.
- Firma electrónica: roadmap proveedor CO (misma línea M13).

### 4. Relación PQRS / convivencia

- Escalada PQRS M5 → expediente M22 con un clic.
- Escalada comparendo M25 → expediente si no pago voluntario.

### 5. Paquete probatorio

- Export ZIP: cronología, documentos, bitácoras M21, PQRS vinculadas (sin garantizar valor probatorio — disclaimer).

## Integraciones

| Módulo | Uso |
| --- | --- |
| M5, M25 | Origen casos |
| M13 | Provisión contable litigios / garantías |
| M16 | Actas asamblea que autorizan litigio |
| M26 | Siniestros con aseguradora |

## Gates

- **G-LEGAL-OPS** — copy UI y tipos expediente revisados con abogado
- **G-LEGAL-COBRANZA** — honorarios, % recuperación y judicial con acta (centro cobranza)
- **G-LEGAL-MSA** — cláusulas encargado tratamiento si abogado accede datos

## Exclusiones

- Redacción automática de demandas sin revisión humana.
- «Cumple Ley 675» en expedientes.
- Sustituto de notificaciones judiciales fuera de canal oficial.