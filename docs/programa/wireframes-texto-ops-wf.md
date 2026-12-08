---
title: Wireframes texto — operación OPS-WF01–06
status: accepted
locale_producto: es-CO
last_updated: 2026-12-08
owner: COO + CPO
note: Prefijo OPS-WF evita colisión con pantallas de integración (INT-*) y con módulos M21–M26 del catálogo producto.
---

# Wireframes texto — operación (OPS-WF)

Copy **es-CO**. **M21** = Seguridad conjunto; integraciones Wompi/DIAN/WhatsApp/edge/MQTT = **INT-\*** en blueprint — **no** usar esos IDs para portería/paquetería.

| OPS-WF | Módulo producto | Pantalla |
| --- | --- | --- |
| OPS-WF01 | (handoff CSO) | Escalar incidente seguridad |
| OPS-WF02 | M3 | Bitácora portería |
| OPS-WF03 | M4 | Paquetería recibir/entregar |
| OPS-WF04 | M7 | Reservas admin calendario |
| OPS-WF05 | M11 + M23 | OT + ficha activo |
| OPS-WF06 | M24 | Proveedores y OC |

## OPS-WF01 — Escalado seguridad (handoff CSO)

**Ruta:** `/admin/seguridad/escalar` (spec en `debate-cso.md` / detalle CSO)

| Elemento | Texto |
| --- | --- |
| Título | «Reportar incidente de seguridad» |
| Ayuda | «Para CCTV, intrusiones o amenazas. Operación diaria sigue en portería.» |
| Botón primario | «Enviar a equipo de seguridad» |

## OPS-WF02 — Bitácora portería (M3)

**PWA Campo** `/campo/bitacora` — timeline turno, accesos visitantes, paquetes, eventos MQTT operativos.

## OPS-WF03 — Paquetería (M4)

Ver campos en [modulo-paqueteria-correspondencia.md](../product/modulo-paqueteria-correspondencia.md): unidad, estante, foto, OTP entrega.

## OPS-WF04 — Reservas admin (M7)

Calendario semana; aprobar/rechazar; blackout mantenimiento; `max_occupancy` y reserva en nombre de residente.

## OPS-WF05 — OT + activo (M11 + M23)

Ficha OT con `asset_id`; historial en patrimonio M23.

## OPS-WF06 — Proveedores y OC (M24)

Directorio, contratos PDF, flujo aprobación OC; umbrales → M32 / M36 si aplica.

---

## Anexo — flujos cruzados (CEO merge)

Paridad Portea / PH Fácil — jornadas ligadas [wireframes-texto-j1-j6.md](wireframes-texto-j1-j6.md).

### Visita con paquete mismo día

```
[Portería PWA] Visitante OK → [Opcional] Paquete para unidad 402 → Timeline M3+M4
```

### Compra sobre umbral

```
OC M24 → Licitación M32 si aplica → Firma M36 → Pago M35
```

### SLA degradado

```
App offline → Modo libreta → Ticket M33 → Ver runbook-porteria-mqtt
```

Referencias: [debate-coo](debates/debate-coo.md), [debate-coo-detalle-es-co](debates/debate-coo-detalle-es-co.md).

---

---
title: Wireframes texto — operación OPS-WF01–06
status: accepted
locale_producto: es-CO
last_updated: 2026-12-08
owner: COO
note: Prefijo OPS-WF evita colisión con módulos integración M21–M26 (main canónico).
---

# Wireframes texto — operación (OPS-WF)

Copy **es-CO**. **M21–M26** en catálogo main = Wompi, DIAN, WhatsApp, edge, MQTT — **no** usar esos IDs para pantallas portería.

| OPS-WF | Módulo producto | Pantalla |
| --- | --- | --- |
| OPS-WF01 | (handoff CSO) | Escalar incidente seguridad |
| OPS-WF02 | M3 | Bitácora portería |
| OPS-WF03 | M4 | Paquetería recibir/entregar |
| OPS-WF04 | M7 | Reservas admin calendario |
| OPS-WF05 | M11 + M15 | OT + ficha activo |
| OPS-WF06 | M16 | Proveedores y OC |

## OPS-WF01 — Escalado seguridad (handoff CSO)

**Ruta:** `/admin/seguridad/escalar` (spec en `debate-cso.md` — CSO)

| Elemento | Texto |
| --- | --- |
| Título | «Reportar incidente de seguridad» |
| Ayuda | «Para CCTV, intrusiones o amenazas. Operación diaria sigue en portería.» |
| Botón primario | «Enviar a equipo de seguridad» |

## OPS-WF02 — Bitácora portería (M3)

**PWA Campo** `/campo/bitacora` — timeline turno, accesos visitantes, paquetes, eventos MQTT operativos.

## OPS-WF03 — Paquetería (M4)

Ver campos en [modulo-paqueteria.md](../product/modulo-paqueteria.md): unidad, estante, foto, OTP entrega.

## OPS-WF04 — Reservas admin (M7)

Calendario semana; aprobar/rechazar; blackout mantenimiento.

## OPS-WF05 — OT + activo (M11 + M15)

Ficha OT con `asset_id`; historial en patrimonio M15.

## OPS-WF06 — Proveedores y OC (M16)

Directorio, contratos PDF, flujo aprobación OC.

---

---
title: Wireframes texto — operación OPS-WF01–06
status: accepted
locale_producto: es-CO
last_updated: 2026-12-08
owner: COO
note: Prefijo OPS-WF evita colisión con módulos integración M21–M26 (main canónico).
---

# Wireframes texto — operación (OPS-WF)

Copy **es-CO**. **M21–M26** en catálogo main = Wompi, DIAN, WhatsApp, edge, MQTT — **no** usar esos IDs para pantallas portería.

| OPS-WF | Módulo producto | Pantalla |
| --- | --- | --- |
| OPS-WF01 | (handoff CSO) | Escalar incidente seguridad |
| OPS-WF02 | M3 | Bitácora portería |
| OPS-WF03 | M4 | Paquetería recibir/entregar |
| OPS-WF04 | M7 | Reservas admin calendario |
| OPS-WF05 | M11 + M15 | OT + ficha activo |
| OPS-WF06 | M16 | Proveedores y OC |

## OPS-WF01 — Escalado seguridad (handoff CSO)

**Ruta:** `/admin/seguridad/escalar` (spec en `debate-cso.md` — CSO)

| Elemento | Texto |
| --- | --- |
| Título | «Reportar incidente de seguridad» |
| Ayuda | «Para CCTV, intrusiones o amenazas. Operación diaria sigue en portería.» |
| Botón primario | «Enviar a equipo de seguridad» |

## OPS-WF02 — Bitácora portería (M3)

**PWA Campo** `/campo/bitacora` — timeline turno, accesos visitantes, paquetes, eventos MQTT operativos.

## OPS-WF03 — Paquetería (M4)

Ver campos en [modulo-paqueteria.md](../product/modulo-paqueteria.md): unidad, estante, foto, OTP entrega.

## OPS-WF04 — Reservas admin (M7)

Calendario semana; aprobar/rechazar; blackout mantenimiento.

## OPS-WF05 — OT + activo (M11 + M15)

Ficha OT con `asset_id`; historial en patrimonio M15.

## OPS-WF06 — Proveedores y OC (M16)

Directorio, contratos PDF, flujo aprobación OC.