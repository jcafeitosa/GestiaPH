---
title: Módulo — Patrimonio e inventario de bienes comunes
status: accepted
locale_producto: es-CO
module_id: M23
capa: B
prioridad_demo: P2
---

# Patrimonio — bienes comunes y activos del conjunto

Inventario y ciclo de vida de **bienes de uso común**: ascensores, plantas eléctricas, bombas, mobiliario áreas sociales, cerramiento, CCTV (ref. M21), equipos gimnasio, etc.

Diferente de **unidades privadas** (M1); activos son propiedad de la **copropiedad**.

## Personas

| Persona | Uso |
| --- | --- |
| Administrador PH | CRUD activos, ubicación, responsable |
| Jefe mantenimiento | Historial servicio, órdenes M11 |
| Contador | Depreciación y alta contable M13 |
| Consejo | Reportes valor patrimonial y riesgos |

## Capacidades

### 1. Ficha de activo

- Código interno; nombre es-CO; categoría (ascensor, HVAC, eléctrico, hidráulico, mobiliario, otros).
- Ubicación (torre, piso, zona común); fecha adquisición; proveedor M24; garantía vigente.
- Valor adquisición, vida útil estimada, estado (*Operativo · En reparación · Fuera de servicio · Baja*).

### 2. Mantenimiento preventivo

- Plan por activo (cada N meses / horas); genera **orden M11** automática.
- Adjuntos: informes técnico, certificaciones (ej. ascensor RETIE/inspección según práctica local — verificar requisito).

### 3. Historial y documentos

- Manuales, contratos mantenimiento, fotos; enlace M16/M22.

### 4. Contabilidad NIIF

- Flag «Registrar en libro» → sugerencia cuenta PUC activo fijo M13; depreciación mensual (fase C).
- Nota es-CO en estados financieros: referencia cruzada paquete M13.

### 5. Etiquetas QR en sitio (opcional)

- Escaneo por staff → ficha activo + abrir orden rápida.

## Relación M11 órdenes de trabajo (COO)

- Toda OT **correctiva** en activo catalogado debe referenciar `asset_id` (nullable con reporte mensual de huecos si inventario incompleto).
- Preventivo: plan por activo → OT programada; blackout **M7** desde OT preventivo.
- Orígenes OT: PQRS M5, inspección, MQTT M12 (`service_impact`, debounce 15 min **G-OPS-02**).

```mermaid
flowchart LR
  A[Activo M23] --> OT[Orden M11]
  OT --> P[Proveedor M24]
  PQRS[PQRS M5] -.->|daño| OT
  MQTT[Evento M12] -.->|alarma| OT
```

## Integraciones

M11 mantenimiento · M13 contabilidad · M24 proveedores · M26 seguro del bien · M12 sensores salud equipo · [OPS-WF05](../programa/wireframes-texto-ops-wf.md).

## Crítico

- Mezclar inventario activos con equipos de acceso M12 sin categoría clara → confusión auditoría.
- Depreciación automática sin validación contador → gate G-FISC.