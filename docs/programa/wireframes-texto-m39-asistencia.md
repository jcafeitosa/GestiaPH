---
title: Wireframes texto — M39 Asistencia
status: draft
locale_producto: es-CO
last_updated: 2026-12-08
---

# Wireframes texto — M39 Control de asistencia

## WF-M39-01 — Colaborador App Campo: marcación

**Ruta:** `app://campo/marcacion`  
**Precondición:** turno publicado o ventana de tolerancia.

```
┌─────────────────────────────────────┐
│ Marcación · Turno vigilancia noche   │
│ Hoy 19:45 · Conjunto Los Rosales     │
├─────────────────────────────────────┤
│  Programado: 20:00 – 06:00           │
│  Estado: Sin entrada                 │
│                                      │
│  [  Registrar entrada  ]  (primario)│
│                                      │
│  · Escanear QR en portería           │
│  · Ver mis marcaciones del mes       │
├─────────────────────────────────────┤
│ Aviso: «Ubicación desactivada.       │
│  Su conjunto no exige GPS.»          │
└─────────────────────────────────────┘
```

Post-tap éxito toast: *«Entrada registrada a las 19:47.»*

## WF-M39-02 — QR kiosco portería (PWA M3 shell)

```
┌─────────────────────────────────────┐
│ Marcación colaboradores              │
│ Escanee su código personal           │
│ [████████ QR dinámico ████████]      │
│ o ingrese documento + PIN            │
└─────────────────────────────────────┘
```

## WF-M39-03 — Supervisor: bandeja excepciones

**Ruta:** `/admin/asistencia/excepciones`

```
Filtros: Pendientes | Equipo | Fecha

┌──────────┬────────────┬────────────────────────────┐
│ Colabor. │ Tipo       │ Acción                     │
├──────────┼────────────┼────────────────────────────┤
│ J. Pérez │ Olvido sal.│ [Aprobar] [Rechazar] [Ver] │
│ M. Ruiz  │ Hora extra │ [Abrir aprobación M36]     │
└──────────┴────────────┴────────────────────────────┘
```

Modal aprobar: campo *Motivo* obligatorio; checkbox *«Notificar a nómina en próximo export»*.

## WF-M39-04 — Admin PH: cierre de periodo

**Ruta:** `/admin/asistencia/periodos`

```
Periodo: Noviembre 2026 · Empleador NIT 900… · Estado: Abierto

Resumen: 12 colaboradores · 3 huecos pendientes · 8h HE sin aprobar

[ Resolver huecos ]  [ Solicitar aprobación cierre (M36) ]  [ Cerrar periodo ]

Disclaimer: «El cierre genera libro de asistencia y novedades referenciales.»
```

## WF-M39-05 — Director L1 portfolio

**Ruta:** `/director/asistencia`

Widgets: puntualidad por conjunto, HE pendientes, cumplimiento Ley 2101 (semáforo), drill-down a DB-B.

## WF-M39-06 — Configuración reloj

**Ruta:** `/admin/asistencia/dispositivos`

Tabla: Equipo · OEM · Modo dual · Último evento · [Mapear colaboradores] [Probar conexión]

Copy error: *«No se pudo conectar con el reloj de la portería principal. Verifique red o use QR.»*