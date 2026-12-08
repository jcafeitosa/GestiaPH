---
title: Wireframes textuales — demo J1–J6 (es-CO)
status: accepted
locale_producto: es-CO
owner_decision: CEO 2026-12-08
epics: UX-D1–UX-D8
jornadas: J1–J6
---

# Wireframes en texto — P0 demo (sin Figma)

Pantallas mínimas para guion [jornadas J1–J6](jornadas-usuario.md). **UI es-CO**; código inglés. Sin implementación `apps/` hasta gate item 4.

---

## J1 — Invitar visitante (PWA Residente + PWA Campo)

### R-1 Home residente

- Header: copropiedad activa, unidad.
- CTA primario: **Invitar visitante**.
- Secundario: Mis visitas hoy.

### R-2 Formulario visita

- Campos: nombre visitante*, fecha*, hora aprox., placa (opc.), nota.
- Botón **Generar invitación**.

### R-3 Confirmación

- Código alfanumérico + QR grande.
- Texto: «Muestra este código en portería».
- Compartir (sheet nativo).

### P-1 Home portería

- Tabs: **Esperados hoy** | Todos | Bitácora.
- Lista: nombre, unidad, hora, estado badge.

### P-2 Detalle visitante

- Datos + foto unidad.
- CTA **Registrar ingreso** / **Rechazar** (motivo).

### P-3 Ingreso confirmado

- Toast + volver a lista.

---

## J2 — PQRS (Residente o Admin + Web Admin)

### R-4 Nueva PQRS

- Tipo* (lista es-CO), asunto*, descripción*, adjunto.
- **Radicar** → pantalla radicado # con fecha límite.

### A-1 Dashboard fragmento W-A2

- Tabla: #, tipo, SLA semáforo, asignado.
- Acción fila: **Asignar**.

### A-2 Detalle PQRS

- Timeline eventos; campo respuesta admin; **Cerrar con respuesta**.

---

## J3 — Aviso tras incidente (Campo + Web)

### P-4 Bitácora — nuevo evento

- Tipo: novedad/incidente; descripción*; foto opc.

### A-3 Comunicaciones — borrador

- Plantilla prellenada desde incidente.
- Vista previa push/email; **Enviar a todo el conjunto**.

---

## J4 — Cambio rol Campo (UX-D6)

### C-1 Modal cerrar turno portería

- Confirmar; limpiar sesión lista.

### C-2 PIN staff

- Teclado numérico 4–6.

### C-3 Home staff

- Tablero órdenes M11 (lista); sin menú visitantes.

---

## J5 — Cartera lectura (P1)

### R-5 Estado de cuenta

- Saldo destacado; tabla movimientos mock.
- CTA **Pagar en línea** deshabilitado + tooltip «Próximamente».

---

## J6 — Director (Web /director)

### D-1 Portfolio

- Widgets W-D1, W-D2, W-D3 (ver [dashboards-personas](dashboards-personas.md)).
- Drill-down copropiedad → enlace admin sede si permiso.

---

## Convenciones transversales

| Elemento | Regla |
| --- | --- |
| Errores | Mensaje es-CO + código técnico solo en log |
| Vacío | Ilustración + CTA contextual |
| Demo | Badge «Entorno demo» en MQTT/cartera mock |

## Próximo backlog (no J1–J6)

- Wireframes texto **M27–M30** — [wireframes-texto-m27-m30-marketplace.md](wireframes-texto-m27-m30-marketplace.md) (CEO 2026-12-08).
- Wireframes texto **M21–M26** (backlog CPO).
- **Figma** opcional; no bloquea gate documentación.

## Referencias

- [Acta G-SCOPE](acta-g-scope-ceo.md)
- [Catálogo M1–M30](catalogo-modulos.md)

---

---
title: Wireframes texto — jornadas J1–J6 (COO complemento)
status: draft
locale_producto: es-CO
last_updated: 2026-12-08
owner: COO
references:
  - jornadas-usuario.md
---

# Jornadas J1–J6 — complemento operativo COO

Base en [jornadas-usuario.md](jornadas-usuario.md). Aquí: **copy y pasos** M3/M4/M6/M7 para demo.

## J1 — Visitante (M3) — copy clave

| Paso | Mensaje éxito |
| --- | --- |
| Residente crea visita | «Listo. Tu visitante aparecerá en portería.» |
| Portería ingreso | «Ingreso registrado a las [hora].» |
| Push residente | «Tu visitante [nombre] ingresó al conjunto.» |

## J2 — PQRS

Sin cambio COO (M5).

## J3 — Paquete (M4) — adición P1 demo

| Actor | Acción | Copy |
| --- | --- | --- |
| Portería | Recibe paquete unidad 502 | «Paquete registrado. Notificamos al residente.» |
| Residente | Abre PWA | Banner «Tienes 1 paquete en portería» |

## J4 — Aviso operativo (M6)

| Paso | Copy |
| --- | --- |
| Admin | Título «Mantenimiento ascensor torre 2 mañana 8:00–12:00» |
| Residente feed | Etiqueta «Urgente» si `requires_ack` |

## J5 — Reserva BBQ (M7) — P1

| Paso | Copy |
| --- | --- |
| Residente confirma | «Reserva confirmada — BBQ zona norte, [fecha].» |
| Conflicto | «Ese horario ya está reservado. Elige otro.» |
| Admin W-A3 | «Próxima reserva: …» |

## J6 — Director portfolio

Widget «Paquetes rezagados» (DB-B) si demo incluye M4 datos seed.

```mermaid
flowchart LR
  J1[M3 visitante] --> J3[M4 paquete]
  J3 --> J4[M6 aviso]
  J4 --> J5[M7 reserva]
  J5 --> J6[M14 director]
```

---

---
title: Wireframes texto — jornadas J1–J6 (COO complemento)
status: draft
locale_producto: es-CO
last_updated: 2026-12-08
owner: COO
references:
  - jornadas-usuario.md
---

# Jornadas J1–J6 — complemento operativo COO

Base en [jornadas-usuario.md](jornadas-usuario.md). Aquí: **copy y pasos** M3/M4/M6/M7 para demo.

## J1 — Visitante (M3) — copy clave

| Paso | Mensaje éxito |
| --- | --- |
| Residente crea visita | «Listo. Tu visitante aparecerá en portería.» |
| Portería ingreso | «Ingreso registrado a las [hora].» |
| Push residente | «Tu visitante [nombre] ingresó al conjunto.» |

## J2 — PQRS

Sin cambio COO (M5).

## J3 — Paquete (M4) — adición P1 demo

| Actor | Acción | Copy |
| --- | --- | --- |
| Portería | Recibe paquete unidad 502 | «Paquete registrado. Notificamos al residente.» |
| Residente | Abre PWA | Banner «Tienes 1 paquete en portería» |

## J4 — Aviso operativo (M6)

| Paso | Copy |
| --- | --- |
| Admin | Título «Mantenimiento ascensor torre 2 mañana 8:00–12:00» |
| Residente feed | Etiqueta «Urgente» si `requires_ack` |

## J5 — Reserva BBQ (M7) — P1

| Paso | Copy |
| --- | --- |
| Residente confirma | «Reserva confirmada — BBQ zona norte, [fecha].» |
| Conflicto | «Ese horario ya está reservado. Elige otro.» |
| Admin W-A3 | «Próxima reserva: …» |

## J6 — Director portfolio

Widget «Paquetes rezagados» (DB-B) si demo incluye M4 datos seed.

```mermaid
flowchart LR
  J1[M3 visitante] --> J3[M4 paquete]
  J3 --> J4[M6 aviso]
  J4 --> J5[M7 reserva]
  J5 --> J6[M14 director]
```