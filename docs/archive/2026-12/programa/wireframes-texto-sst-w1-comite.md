---
title: Wireframes texto — Comité SST (GAP-21)
status: draft
locale_producto: es-CO
module_links: M34, M21, M16
last_updated: 2026-12-08
---

# SST-W1 — Comité y plan de emergencias (referencial Colombia)

Checklist operativo en **DB-B**; **no** certifica cumplimiento SG-SST ante autoridad. Gate **G-COMPLIANCE-AUDIT** + revisión Legal/asesor SST externo.

## WF-SST-01 — Panel coordinador SST

**Ruta:** `/admin/compliance/sst`

```
┌─────────────────────────────────────────────────────────┐
│ Seguridad y salud en el trabajo (referencial)            │
├─────────────────────────────────────────────────────────┤
│ Semáforo:  Plan emergencias ●  Brigada ◐  Extintores ●   │
│                                                                      │
│ [ Composición del comité ]  [ Plan de emergencias ]        │
│ [ Simulacros e inspecciones ]  [ Documentos SST (M16) ]    │
└─────────────────────────────────────────────────────────┘
```

Disclaimer fijo: *«Herramienta de apoyo documental. Consulte a su asesor en seguridad y salud en el trabajo.»*

## WF-SST-02 — Comité (miembros)

| Campo | Tipo |
| --- | --- |
| Nombre | texto |
| Rol | Presidente / Secretario / Vocal trabajador / Vocal empleador |
| Vigencia desde | fecha |
| Acta de constitución | adjunto → carpeta **SST** M16 |

## WF-SST-03 — Plan de emergencias — checklist

| Ítem | Estado | Evidencia | Vence |
| --- | --- | --- | --- |
| Rutas evacuación publicadas | ⬜ | foto zona común | |
| Punto de encuentro definido | ⬜ | mapa | |
| Brigada capacitada (anual) | ⬜ | certificado | |
| Extintores inspección mensual | ⬜ | M21 inspección | |
| Botiquín y aEA | ⬜ | inventario M23 | |
| Simulacro evacuación | ⬜ | acta + fotos | 12 meses |

Enlace **M21** incidentes: tipo `emergency_drill`.

## WF-SST-04 — Residente (solo lectura opcional)

Publicar en portal M32 extracto «Rutas de evacuación» si consejo aprueba — sin datos de brigadistas personales.

## Trazabilidad GAP-21

| ID | Resuelto |
| --- | --- |
| GAP-21 | Wireframe SST-W1 + ítems M34 checklist **SST-REF** |

## Referencias

- [modulo-compliance-auditoria-control.md](../../../product/modulo-compliance-auditoria-control.md)
- [modulo-seguridad-conjunto.md](../../../product/modulo-seguridad-conjunto.md)