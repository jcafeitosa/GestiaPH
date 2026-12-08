---
title: Módulo — Seguros y gestión de riesgos
status: accepted
locale_producto: es-CO
module_id: M26
capa: B-C
prioridad_demo: P2
---

# Seguros — pólizas, renovaciones y siniestros

Control de **pólizas** de la copropiedad (todo riesgo, responsabilidad civil, ascensor, director arrendamiento, etc.) y **siniestros** vinculados a incidentes M21 y activos M23.

**Límite:** no es correduría ni comparador de mercado; puede integrar datos de corredor en PDF.

## Personas

| Persona | Uso |
| --- | --- |
| Administrador PH | Alta póliza, alertas vencimiento, apertura siniestro |
| Contador | Primas causadas M13; provisiones |
| Consejo | Aprobación renovación / cambio aseguradora |
| Director administradora | Dashboard vencimientos portfolio |

## Capacidades

### 1. Inventario de pólizas

- Aseguradora, número, cobertura resumida, vigencia, prima, deducible.
- Activos cubiertos (enlace M23); proveedor obligado a póliza RC (M24).

### 2. Alertas y renovación

- 90/60/30 días; tarea M11 «cotizar renovación»; acta M10 si cambio aseguradora.

### 3. Siniestro

- Radicado; fecha; descripción; incidente M21 origen; estado con aseguradora.
- Documentos: reclamación, peritaje, pago indemnización; enlace causación M13 si aplica.

### 4. Matriz de riesgos (lightweight)

- Riesgo × probabilidad × impacto; plan mitigación; revisión anual consejo.

## Gates

- **G-LEGAL-OPS** — textos reclamación plantilla
- Sin prometer cobertura ni interpretar exclusiones de póliza en UI

## Integraciones

M21 M23 M24 M22 M13