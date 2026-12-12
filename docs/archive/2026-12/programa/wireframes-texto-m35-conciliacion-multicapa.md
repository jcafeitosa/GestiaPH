---
title: Wireframes texto — M35 conciliación multicapa
status: accepted
locale_producto: es-CO
module_id: M35
---

# Wireframes texto — finanzas / conciliación (L1–L2; L0 en DB-0)

## 1. `/admin/finanzas/conciliacion` (DB-B — conjunto)

```
+------------------------------------------------------------------+
| Conciliación bancaria · Enero 2026 · Cuenta **** 4521            |
+------------------------------------------------------------------+
| Estado: [ En proceso ]  Movimientos: 142  Sin match: 3         |
| [ Importar extracto CSV/OFX ]  [ Reglas match ]  [ Cerrar mes ]  |
+------------------------------------------------------------------+
| Fecha    | Concepto          | Banco    | Sistema  | Estado     |
| 2026-01-05 | Wompi ref 8842   | 450.000  | 450.000  | ● Match    |
| 2026-01-07 | Transferencia    | 12M      | —        | ○ Revisar  |
+------------------------------------------------------------------+
| Panel match manual: movimiento banco ↔ línea M9 / M13           |
| [ Confirmar match ]  [ Crear asiento puente ]  [ Escalar contador]|
+------------------------------------------------------------------+
```

## 2. `/director/finanzas/conciliacion` (DB-A — portfolio)

```
+------------------------------------------------------------------+
| Conciliación · Administradora Alfa · 12 conjuntos                |
+------------------------------------------------------------------+
| Conjunto      | Periodo | % conciliado | Alertas                |
| Torres Norte  | Ene     | 98%          | 2 sin match            |
| Parque 90     | Ene     | 100%         | —                      |
+------------------------------------------------------------------+
| [ Descargar paquete auditoría M34 ]                               |
+------------------------------------------------------------------+
```

## 3. Cierre periodo + M36

```
+------------------------------------------------------------------+
| Cierre conciliación Ene 2026                                      |
| □ Diferencias < umbral COP configurado                           |
| □ Contador P-CON aprobó (firma M36 DUAL si política conjunto)    |
| [ Solicitar aprobación cierre ]  [ Bloquear edición posteriores ]|
+------------------------------------------------------------------+
```

Referencias: [modulo-finanzas-conciliacion-multicapa.md](../../../product/modulo-finanzas-conciliacion-multicapa.md) · [GAP-14](../../../engineering/integracion-open-banking-conciliacion.md).