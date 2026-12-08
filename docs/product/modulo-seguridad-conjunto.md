---
title: Módulo — Seguridad del conjunto
status: accepted
locale_producto: es-CO
module_id: M21
capa: B
prioridad_demo: P1 slice
---

# Seguridad operativa — incidentes, rondas, emergencias y CCTV

Gestión de **seguridad física y operativa** de la copropiedad, integrada con **portería (M3)**, **personal (M11)** y **IoT (M12)**. No reemplaza empresas de vigilancia ni autoridades; **documenta y coordina**.

**Límite:** GestiaPH no es central de alarmas certificada NI los productores de video en tiempo real obligatorio; integra eventos y bitácoras.

## Personas

| Persona | Uso |
| --- | --- |
| Administrador PH | Configurar planes, ver incidentes, reportes al consejo |
| Coordinador seguridad / jefe vigilancia | Rondas, novedades, cierre de incidentes |
| Portería | Registro rápido, botón pánico, enlace visitante sospechoso (M3) |
| **P-CAM** (PWA Campo / vigilante) | Rondas, pánico, acuse incidentes en turno |
| Residente | Reporte de novedad (opcional, va a PQRS o incidente según tipo) |

## Capacidades

### 1. Bitácora de seguridad

- Extendida de minuta M3: tipos **novedad**, **incidente**, **hallazgo**, **entrega de turno**.
- Campos: fecha/hora, lugar (zona común, torre, parqueadero), personas, testigos, evidencia (foto), severidad.
- Enlace a **PQRS M5** o **orden mantenimiento M11** si aplica.

### 2. Incidentes y seguimiento

- Estados: *Radicado · En investigación · En trámite con autoridad · Cerrado · Archivado*.
- Responsable asignado; plazos internos (no confundir con plazos judiciales — ver M22).
- Export PDF para consejo y aseguradora (M26).

### 3. Botón pánico / alerta (U27)

- Desde **PWA Campo** (portería/staff) y opcional residente en app (con anti-abuso).
- Disparo: notificación push a coordinador + registro incidente automático + opcional MQTT relé/ sirena (M12).
- Historial auditado; **no** prometer despacho policial automático.

### 4. Rondas y checkpoints

- Rutas programadas (cada N horas); QR/NFC en puntos físicos opcional.
- Incumplimiento de ronda → alerta supervisor.

### 5. CCTV e integraciones

- Inventario cámaras (marca, canal, URL snapshot on-prem **sin** almacenar stream masivo por defecto).
- Eventos OEM (movimiento, puerta forzada) vía M12 → incidente sugerido.
- Retención de clips: política por conjunto + Habeas Data (ver debate-legal R2).

### 6. Planes de emergencia

- Plantillas: incendio, sismo, falla ascensor, amenaza.
- Lista contactos (bomberos, policía, administrador); botón «modo emergencia» en cartelería M20.

## RACI — CSO vs COO (debate-cso R1)

| Actividad | **CSO (M21/M12)** | **COO (M3/M4/M7)** |
| --- | --- | --- |
| Incidentes, rondas, pánico, CCTV ref. | **R/A** | C |
| Flujo visitante, paquetería, reservas | C | **R/A** |
| OEM / MQTT acceso | **R/A** | I |
| Runbook degradado portería | C | **R** (con CTO G-OPS) |

RLS: vigilante solo ve turno y `coproperty_id` activo.

## KPIs operativos (debate CSO wave C)

| ID | KPI | Meta piloto |
| --- | --- | --- |
| KPI-S1 | % rondas completadas en ventana | ≥ 95 % / semana |
| KPI-S2 | MTTA incidente `critical` | &lt; 2 min acuse supervisor |
| KPI-S3 | Cierre `critical` con campos completos | 100 % |
| KPI-S4 | Dispositivos **M12** online | ≥ 98 % |
| KPI-S5 | Evento **M12** → UI seguridad/portería | &lt; 5 s p95 (acta lab) |
| KPI-S6 | Aperturas remotas con motivo | 100 % |

Widgets Admin: incidentes abiertos, rondas hoy, lectores offline, último pánico.

**M12 / edge:** dispositivos y alarmas vía **INT-M25** (agente) y broker **INT-M26** — ver [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md); política MQTT multi-tenant = ADR-001 (CTO).

## Integraciones

| Módulo | Enlace |
| --- | --- |
| M3 | Visitantes, lista negra, ingresos |
| M11 | Tareas post-incidente |
| M12 | Sensores, puertas, pánico hardware |
| M22 | Incidentes con proceso legal |
| M26 | Siniestro aseguradora |

## Épica / gates

| Fase | M21 | M12 | Gates |
| --- | --- | --- | --- |
| E1 doc | Pánico, incidentes, handoff COO | Lectura diseño | G-TENANT, G-OPS, G-LEGAL-MKT |
| E2 | Rondas QR | OEM certificado lectura | **G-HW-OEM** |
| GA escritura M12 | — | Visitante/apertura OEM | G-HW-OEM cumplido |

- **E5 ext.** (API incidentes + pánico MVP)
- Gates: **G-DPA-BIO** si CCTV facial; **G-OPS** runbook P1 seguridad; **NO-GO** GA escritura M12 sin **G-HW-OEM** (debate CSO R6)

## Crítico

- Residente denuncia a otro residente en incidente público → riesgo difamación; flujo privado + PQRS.
- Pánico falso: rate limit y consecuencias reglamento (M25).

## Referencias

- [Debate CSO (resumen)](../programa/debates/debate-cso.md) · [detalle es-CO](../programa/debates/debate-cso-detalle-es-co.md)
- [Integración hardware M12](../engineering/integracion-hardware-acceso.md)

---

---
title: Módulo M21 — Seguridad del conjunto (operación física)
status: draft
locale_producto: es-CO
mercado: Colombia
module_id: M21
related: M12, M3, M11, M14
last_updated: 2026-12-07
wave: C
references:
  - docs/programa/debates/debate-cso.md
  - docs/product/modulo-control-acceso-hardware.md
  - docs/engineering/integracion-hardware-acceso.md
---

# M21 — Seguridad del conjunto (operación física)

Especificación CSO wave C: **incidentes**, **pánico**, **rondas**, **CCTV por referencia** y correlación con **M12** (IoT / acceso OEM).

> **Colisión IDs (G0-1):** **M21** = seguridad OPS (este documento). Catálogo integraciones main usa M21 para Wompi hasta acta CEO — en docs técnicos MQTT/edge usar prefijo **INT-M25**, **INT-M26**.

> **COO:** bitácora **M3** y handoff **OPS-WF01** → **M21** `/admin/seguridad/escalar` (COO: `wireframes-texto-ops-wf.md`).

Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md) y [modulo-control-acceso-hardware.md](modulo-control-acceso-hardware.md) (**M12**).

## Objetivos M21

1. Registrar y cerrar incidentes con trazabilidad auditada.
2. Ejecutar rondas (PWA Campo) y medir cumplimiento.
3. Correlacionar alarmas y eventos **M12** con cola **M21**.
4. Escalar a autoridades con minuta (sin despacho automático).
5. Exponer KPIs en web seguridad y **M14**.

## Roles P-CAM (PWA Campo)

| Rol | Shell | Alcance |
| --- | --- | --- |
| `porteria` | Portería | M3 visitantes/paquetes; botón «Escalar seguridad» → **M21** |
| `vigilancia` | Seguridad | Rondas, checkpoints, incidentes |
| `supervisor_seguridad` | Seguridad+ | Cierra `critical`, salud **M12**, export minutas |
| `admin_ph` | Web | `/admin/seguridad` — rutas, SLAs, retención |

PIN obligatorio al cambiar shell. RBAC compuesto permitido en conjuntos pequeños.

## Incidentes y pánico

| Tipo | Uso típico |
| --- | --- |
| `intrusion` | Puerta forzada, acceso indebido (**M12**) |
| `panic_button` | Pánico personal |
| `fire` / `medical` | Emergencia vida |
| `equipment_failure` | Lector offline (**M12**) |
| `domestic` / `other` | Convivencia / novedad |

Cierre `critical`: acciones, ¿autoridades contactadas?, responsable, hora.

Copy escalamiento: *«Registro de gestión del despacho externo (123). GestiaPH no realiza la llamada.»*

## Handoff COO → M21

| Origen | Dato prefill |
| --- | --- |
| Bitácora **M3** / **OPS-WF01** | Hora, puerta, turno `staff_id` |
| Evento **M12** | Tipo alarma, `device_id` |
| PQRS categoría seguridad | Radicado vinculado (solo lectura) |

## Rondas

- Plan web **M21**; ejecución PWA `vigilancia`.
- E1: checklist por punto; E2: QR/NFC tras piloto **M12**.

## Integración **M12**

| Evento M12 | Acción M21 |
| --- | --- |
| Puerta forzada | Sugerir incidente `intrusion` |
| Alarma perimetral | Cola supervisor |
| Heartbeat lost | KPI + ticket `equipment_failure` |

Edge (**INT-M25**) y ACL broker (**INT-M26**): ver [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md). ADR-001: sin cambios en este módulo.

## CCTV (M21)

- Sin VOD en nube GestiaPH por defecto.
- Bookmark: cámara, intervalo, operador; enlace VMS on-prem; **log de cada reproducción**.

## KPIs

| ID | KPI | Meta piloto |
| --- | --- | --- |
| KPI-S1 | % rondas completadas en ventana | ≥ 95 % / semana |
| KPI-S2 | MTTA incidente `critical` | &lt; 2 min acuse supervisor |
| KPI-S3 | Cierre `critical` con campos completos | 100 % |
| KPI-S4 | Dispositivos **M12** online | ≥ 98 % |
| KPI-S5 | Evento **M12** → UI seguridad/portería | &lt; 5 s p95 (acta lab) |
| KPI-S6 | Aperturas remotas con motivo | 100 % |

Widgets Admin: incidentes abiertos, rondas hoy, lectores offline, último pánico.

## Fases y gates

| Fase | M21 | M12 | Gates |
| --- | --- | --- | --- |
| E1 doc | Pánico, incidentes, handoff COO | Lectura diseño | G-TENANT, G-OPS, G-LEGAL-MKT |
| E2 | Rondas QR | OEM certificado lectura | G-HW-OEM |
| GA escritura M12 | — | Visitante/apertura OEM | G-HW-OEM cumplido |

## Exclusiones

- Despacho automático Policía/bomberos.
- Biometría activa sin **G-DPA-BIO**.
- Paridad comercial 5 OEM sin matriz certificado.

## Referencias

- [Debate CSO](../programa/debates/debate-cso.md)
- [Integración hardware M12](../engineering/integracion-hardware-acceso.md)

---

---
title: Módulo M21 — Seguridad del conjunto (operación física)
status: draft
locale_producto: es-CO
mercado: Colombia
module_id: M21
related: M12, M3, M11, M14
last_updated: 2026-12-08
wave: C
references:
  - docs/programa/debates/debate-cso.md
  - docs/product/modulo-control-acceso-hardware.md
  - docs/engineering/integracion-hardware-acceso.md
---

# M21 — Seguridad del conjunto (operación física)

Especificación CSO wave C: **incidentes**, **pánico**, **rondas**, **CCTV por referencia** y correlación con **M12** (IoT / acceso OEM).

> **Colisión IDs (G0-1):** **M21** = seguridad OPS (este documento). Catálogo integraciones main usa M21 para Wompi hasta acta CEO — en docs técnicos MQTT/edge usar prefijo **INT-M25**, **INT-M26**.

> **COO:** bitácora diaria y handoff desde wireframe ops **M22** → formulario **M21** `/admin/seguridad/escalar` (merge `wireframes-texto-m21-m26-operacion.md`).

Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md) y [modulo-control-acceso-hardware.md](modulo-control-acceso-hardware.md) (**M12**).

## Objetivos M21

1. Registrar y cerrar incidentes con trazabilidad auditada.
2. Ejecutar rondas (PWA Campo) y medir cumplimiento.
3. Correlacionar alarmas y eventos **M12** con cola **M21**.
4. Escalar a autoridades con minuta (sin despacho automático).
5. Exponer KPIs en web seguridad y **M14**.

## Roles P-CAM (PWA Campo)

| Rol | Shell | Alcance |
| --- | --- | --- |
| `porteria` | Portería | M3 visitantes/paquetes; botón «Escalar seguridad» → **M21** |
| `vigilancia` | Seguridad | Rondas, checkpoints, incidentes |
| `supervisor_seguridad` | Seguridad+ | Cierra `critical`, salud **M12**, export minutas |
| `admin_ph` | Web | `/admin/seguridad` — rutas, SLAs, retención |

PIN obligatorio al cambiar shell. RBAC compuesto permitido en conjuntos pequeños.

## Incidentes y pánico

| Tipo | Uso típico |
| --- | --- |
| `intrusion` | Puerta forzada, acceso indebido (**M12**) |
| `panic_button` | Pánico personal |
| `fire` / `medical` | Emergencia vida |
| `equipment_failure` | Lector offline (**M12**) |
| `domestic` / `other` | Convivencia / novedad |

Cierre `critical`: acciones, ¿autoridades contactadas?, responsable, hora.

Copy escalamiento: *«Registro de gestión del despacho externo (123). GestiaPH no realiza la llamada.»*

## Handoff COO → M21

| Origen | Dato prefill |
| --- | --- |
| Bitácora M3 / wireframe ops M22 | Hora, puerta, turno `staff_id` |
| Evento **M12** | Tipo alarma, `device_id` |
| PQRS categoría seguridad | Radicado vinculado (solo lectura) |

## Rondas

- Plan web **M21**; ejecución PWA `vigilancia`.
- E1: checklist por punto; E2: QR/NFC tras piloto **M12**.

## Integración **M12**

| Evento M12 | Acción M21 |
| --- | --- |
| Puerta forzada | Sugerir incidente `intrusion` |
| Alarma perimetral | Cola supervisor |
| Heartbeat lost | KPI + ticket `equipment_failure` |

Edge (**INT-M25**) y ACL broker (**INT-M26**): ver [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md). ADR-001: sin cambios en este módulo.

## CCTV (M21)

- Sin VOD en nube GestiaPH por defecto.
- Bookmark: cámara, intervalo, operador; enlace VMS on-prem; **log de cada reproducción**.

## KPIs

| ID | KPI | Meta piloto |
| --- | --- | --- |
| KPI-S1 | % rondas completadas en ventana | ≥ 95 % / semana |
| KPI-S2 | MTTA incidente `critical` | &lt; 2 min acuse supervisor |
| KPI-S3 | Cierre `critical` con campos completos | 100 % |
| KPI-S4 | Dispositivos **M12** online | ≥ 98 % |
| KPI-S5 | Evento **M12** → UI seguridad/portería | &lt; 5 s p95 (acta lab) |
| KPI-S6 | Aperturas remotas con motivo | 100 % |

Widgets Admin: incidentes abiertos, rondas hoy, lectores offline, último pánico.

## Fases y gates

| Fase | M21 | M12 | Gates |
| --- | --- | --- | --- |
| E1 doc | Pánico, incidentes, handoff COO | Lectura diseño | G-TENANT, G-OPS, G-LEGAL-MKT |
| E2 | Rondas QR | OEM certificado lectura | G-HW-OEM |
| GA escritura M12 | — | Visitante/apertura OEM | G-HW-OEM cumplido |

## Exclusiones

- Despacho automático Policía/bomberos.
- Biometría activa sin **G-DPA-BIO**.
- Paridad comercial 5 OEM sin matriz certificado.

## Referencias

- [Debate CSO](../programa/debates/debate-cso.md)
- [Integración hardware M12](../engineering/integracion-hardware-acceso.md)