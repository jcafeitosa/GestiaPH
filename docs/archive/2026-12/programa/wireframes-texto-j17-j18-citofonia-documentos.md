---
title: Wireframes texto — J17 citofonía + J18 documentos (M15/M16)
status: accepted
locale_producto: es-CO
owner_decision: CEO 2026-12-08
modules: M15, M16
jornadas: J17, J18
---

# Wireframes en texto — M15 / M16 (es-CO)

Complemento [J1–J6](wireframes-texto-j1-j6.md). Sin Figma hasta priorización CPO. Specs: [citofonía](../../../product/modulo-citofonia-voip.md), [documentos](../../../product/modulo-documentos-contratos.md).

---

## J17 — Llamada portería → residente (Modo D/A)

**Actores:** Portería (P-CAM / shell DB-F), Residente (App DB-E).

### P-15 Panel llamadas portería

- Header: **Citofonía** · copropiedad.
- Campo búsqueda: torre / unidad / nombre residente.
- Lista unidades recientes.
- Botón **Llamar** por fila.
- Badge estado: «En línea» / «Sin app» / «Fuera de horario» (config admin).

### P-16 Llamada en curso (portería)

- Nombre unidad + residente titular.
- Timer.
- Estados: *Marcando…* → *Sonando en app* → *Atendió* / *No contestó*.
- CTA secundario: **Enviar push** (Modo D fallback).
- CTA **Abrir visitante M3** si correlación con invitación hoy.
- Leyenda: «Llamada registrada en bitácora» (sin audio grabado por defecto).

### R-15 Pantalla llamada entrante (residente)

- Full-screen overlay: «Portería te llama» + nombre conjunto.
- **Contestar** / **Rechazar**.
- Si Modo A vídeo: preview cámara portería (opcional).
- Post-atender: «¿Autorizar ingreso?» → enlace M3 si visitante esperando.

### R-16 Historial llamadas (residente)

- Lista últimos 30 días: fecha, duración, resultado.
- Sin grabación — solo metadatos.

### A-15 Config citofonía (admin PH, DB-B)

- Toggle: habilitar M15.
- Horario atención residente (push aceptado).
- Modo preferido: D / A / C (CPaaS) — deshabilitado si gate pendiente.
- Mensaje fuera de horario (textarea es-CO).
- Checkbox consentimiento grabación (off por defecto; **G-DPA**).

---

## J18 — Publicar documento al residente (M16)

**Actores:** Administrador PH, Residente.

### A-16 Biblioteca documentos (admin)

- Nav lateral: carpetas **GOV | REG | FIN | …** (taxonomía M16).
- Tabla: título, versión, vigente sí/no, público residente sí/no.
- CTA **Subir documento**.

### A-17 Subir / nueva versión

- Campos: categoría*, título*, archivo PDF*, vigencia desde.
- Checkbox **Enviar a revisión consejo** (→ M36 borrador).
- Checkbox **Publicar a residentes** (deshabilitado hasta `approved`).
- **Guardar borrador**.

### A-18 Detalle documento

- Vista previa PDF inline.
- Timeline versiones.
- CTA **Solicitar firmas M36** / **Publicar versión aprobada**.
- Badge estado: borrador | en revisión | aprobado | publicado.

### R-17 Documentos del conjunto (residente)

- Secciones: **Reglamento** | **Actas** | **Comunicados oficiales** (solo `published_to_residents`).
- Card: título, fecha, botón **Ver PDF**.
- Sin documentos LEG/SST no publicados.

### R-18 Visor PDF residente

- Header título + descarga permitida si política.
- Watermark opcional «Copia para copropietario».
- CTA **¿Pregunta sobre este documento?** → PQRS M5 (tipo informativo) — no asesoría legal.

---

## Trazabilidad

| Jornada | Módulo | Shell | Epic UX |
| --- | --- | --- | --- |
| J17 | M15 | DB-F, DB-E, DB-B | UX-D ext. citofonía |
| J18 | M16 | DB-B, DB-E | UX-D ext. archivo |

## Referencias

- [jornadas-usuario.md](jornadas-usuario.md)
- [wireframes-texto-j1-j6.md](wireframes-texto-j1-j6.md)