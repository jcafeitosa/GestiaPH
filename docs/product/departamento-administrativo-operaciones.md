---
title: Departamento — Administrativo y operaciones de conjunto
status: accepted
locale_producto: es-CO
department_id: DPT-02, DPT-07
modules: M1, M3–M7, M5, M16, M18
profiles: P-ADM, P-COP, P-AUTO, P-OTR
---

# Administrativo — gestión diaria del conjunto

**DPT-02** cubre trámites, archivo, correspondencia y atención; **DPT-07** cubre portería y flujo físico. Juntos forman la **operación administrativa completa** que el administrador PH ejecuta cada día.

## DPT-02 — Administrativo

| Función | Módulo |
| --- | --- |
| Directorio unidades, copropietarios, residentes | M1 |
| PQRS radicación y seguimiento | M5 |
| Archivo documental y contratos | M16 |
| Mudanzas, censos mascotas/vehículos | M18 |
| Paquetería y correspondencia | M4 — [spec](modulo-paqueteria-correspondencia.md) |
| Comunicados oficiales | M6 — [spec](modulo-comunicaciones-conjunto.md) |
| Reservas zonas comunes | M7 — [spec](modulo-reservas-zonas-comunes.md) |
| Citofonía (si plan) | M15 |

## DPT-07 — Operaciones / portería

| Función | Módulo |
| --- | --- |
| Visitantes, QR, lista negra | M3 |
| Bitácora y minuta | M3 · escala seguridad **OPS-WF01** (M21 Seguridad, no Wompi) |
| Control hardware / MQTT | M12 |
| App Campo nativa | [apps móviles](modulo-apps-moviles-nativas.md) |

## Bandeja unificada administrador (web)

Vista **Administrativo** en `/admin`:

- PQRS + paquetes pendientes + visitas esperadas + reservas hoy (widgets W-A1–A4).
- Acceso rápido a cada submódulo sin salir del tenant.

## Perfil P-ADM

- Misma funcionalidad **por copropiedad** + plantillas replicables empresa-wide.
- Cola multiconjunto para PQRS (operador administradora).

## Perfil P-CTR (constructora)

- Wizard M1 U48: carga unidades, coeficientes, entrega a administrador.
- Sin cartera en vivo hasta handoff.

## Runbooks G-OPS (COO wave C)

| ID | Escenario | Dueño | Detalle |
| --- | --- | --- | --- |
| G-OPS-01 | Portería offline | Portería + Admin | Modo contingencia PWA + bitácora `manual_override_reason` |
| G-OPS-02 | MQTT caído — impacto servicio | Admin + CSO notify | OT M11 si afecta ascensor/bomba; ver [runbook-porteria-mqtt](../ops/runbook-porteria-mqtt.md) |
| G-OPS-03 | OT emergencia agua/eléctrico | DPT-09 | Prioridad `emergency` M11 |
| G-OPS-04 | Paquetes > 72 h en bodega | DPT-02 | Reporte M4 + aviso M6 |

Mapa **OPS-WF01–06:** [wireframes-texto-ops-wf.md](../programa/wireframes-texto-ops-wf.md). Portfolio plantillas: [modulo-operacion-multi-sede.md](modulo-operacion-multi-sede.md).

## Referencias

- [Empresa administradora](modulo-empresa-administradora.md)
- [Jornadas J1–J10](../programa/jornadas-usuario.md)
- [debate-coo-detalle-es-co](../programa/debates/debate-coo-detalle-es-co.md)

---

---
title: Departamento — Administrativo operaciones (DPT-02 / DPT-07)
status: draft
locale_producto: es-CO
last_updated: 2026-12-08
owner: COO
references:
  - modelo-departamentos-perfil-cliente.md
  - ../programa/wireframes-texto-ops-wf.md
  - modulo-control-acceso-hardware.md
  - modulo-paqueteria.md
  - modulo-comunicaciones.md
  - modulo-reservas.md
  - modulo-patrimonio-activos.md
  - modulo-proveedores-contratos.md
---

# Departamento administrativo — operaciones

Documento **único** del dominio operativo día a día: portería, paquetería, reservas, mantenimiento, patrimonio y proveedores. **Seguridad física** vive en spec **CSO** (`debate-cso.md`) — entrada operativa **OPS-WF01** (no confundir con módulo integración **M21** Wompi en catálogo main).

## Misión

Garantizar que cada **copropiedad** (y el portfolio administradora) ejecute servicios comunes con trazabilidad, SLAs medibles y sin WhatsApp como sistema de registro.

## Organización

| Rol | DPT | Responsabilidad |
| --- | --- | --- |
| Administrador PH | DPT-02 | Aprobar reservas, avisos, OC bajo umbral |
| Coordinador operaciones | DPT-07 | Plantillas M17, SLA entre sedes |
| Jefe mantenimiento | DPT-09 | Activos M15, OT M11 |
| Portería | DPT-02 | M3, M4 ejecución |
| Supervisor staff | DPT-08/09 | Tareas y OT |

## Mapa módulos ↔ wireframes

| OPS-WF | Módulo | Pantalla clave |
| --- | --- | --- |
| OPS-WF01 | Handoff CSO | «Incidente seguridad» → cola CSO |
| OPS-WF02 | M3 | Bitácora timeline turno |
| OPS-WF03 | M4 | Recibir / entregar paquete |
| OPS-WF04 | M7 | Calendario admin |
| OPS-WF05 | M11 + M15 | OT + ficha activo |
| OPS-WF06 | M16 | OC + contratos |

Detalle: [wireframes-texto-ops-wf.md](../programa/wireframes-texto-ops-wf.md).

## Flujo día típico (DB-A)

```mermaid
flowchart TD
  T[Inicio turno portería] --> CH[Checklist M3]
  CH --> V[Visitantes M3]
  V --> P[Paquetes M4]
  P --> R[Consulta reservas M7]
  R --> C[Cierre turno + minuta]
  C --> N[Relevo PIN PWA Campo]
```

## Flujo administradora (DB-B)

1. Director revisa dashboard SLA ([modelo-clientes-dashboards-integrados.md](../programa/modelo-clientes-dashboards-integrados.md)).
2. Coordinador aplica plantilla checklist nueva torre (M17).
3. Admin sede ejecuta sin perder autonomía local documentada.

## Runbooks G-OPS (resumen)

| ID | Escenario | Dueño | Enlace |
| --- | --- | --- | --- |
| G-OPS-01 | Portería offline / sin electricidad | Portería + Admin | § Runbook portería abajo |
| G-OPS-02 | MQTT caído — acceso manual | Admin + CSO notify | § MQTT incidente |
| G-OPS-03 | OT emergencia agua/eléctrico | DPT-09 | M11 prioridad `emergency` |
| G-OPS-04 | Paquetes colapsados > 72 h | DPT-02 | M4 reporte + M6 aviso |

### G-OPS-01 — Portería degradada

1. Modo **contingencia** PWA: registro visitante en papel → sincronizar cuando red vuelva (cola local).
2. Apertura manual puerta: bitácora obligatoria `manual_override_reason` (paridad M3).
3. Admin notifica conjunto vía M6 plantilla «Portería en contingencia».

### G-OPS-02 — Incidente MQTT operativo

1. **COO:** marcar equipos afectados; crear OT M11 si afecta servicio (ascensor, bomba).
2. **CSO:** diagnóstico red/VLAN, credenciales dispositivo — no duplicar en este doc.
3. Portería continúa M3 walk-in; no prometer apertura remota hasta `device_online`.

**Criterio cierre:** timeline M12 verde o excepción documentada + fecha revisión.

## KPIs operativos (M14 extensión)

| KPI | Fuente |
| --- | --- |
| % visitantes registrados < 3 min | M3 eventos |
| Paquetes pendientes > SLA | M4 |
| OT emergencia sin asignar > 2 h | M11 |
| Reservas con conflicto evitado | M7 logs |

## Integración otros departamentos

| Depto | Handoff |
| --- | --- |
| PQRS DPT-05 | Daño zona común → OT M11 |
| Cartera DPT-03 | Sin bloqueo visitante por mora salvo política conjunto explícita (Legal) |
| CSO (OPS-WF01) | Botón «Escalar seguridad» desde bitácora M3 |

## Historial

| Fecha | Cambio |
| --- | --- |
| 2026-12-08 | Wave C: M15–M17; OPS-WF01–06; sin colisión M21–M26 main |

---

---
title: Departamento — Administrativo operaciones (DPT-02 / DPT-07)
status: draft
locale_producto: es-CO
last_updated: 2026-12-08
owner: COO
references:
  - modelo-departamentos-perfil-cliente.md
  - ../programa/wireframes-texto-ops-wf.md
  - modulo-control-acceso-hardware.md
  - modulo-paqueteria.md
  - modulo-comunicaciones.md
  - modulo-reservas.md
  - modulo-patrimonio-activos.md
  - modulo-proveedores-contratos.md
---

# Departamento administrativo — operaciones

Documento **único** del dominio operativo día a día: portería, paquetería, reservas, mantenimiento, patrimonio y proveedores. **Seguridad física** vive en spec **CSO** (`debate-cso.md`) — entrada operativa **OPS-WF01** (no confundir con módulo integración **M21** Wompi en catálogo main).

## Misión

Garantizar que cada **copropiedad** (y el portfolio administradora) ejecute servicios comunes con trazabilidad, SLAs medibles y sin WhatsApp como sistema de registro.

## Organización

| Rol | DPT | Responsabilidad |
| --- | --- | --- |
| Administrador PH | DPT-02 | Aprobar reservas, avisos, OC bajo umbral |
| Coordinador operaciones | DPT-07 | Plantillas M17, SLA entre sedes |
| Jefe mantenimiento | DPT-09 | Activos M15, OT M11 |
| Portería | DPT-02 | M3, M4 ejecución |
| Supervisor staff | DPT-08/09 | Tareas y OT |

## Mapa módulos ↔ wireframes

| OPS-WF | Módulo | Pantalla clave |
| --- | --- | --- |
| OPS-WF01 | Handoff CSO | «Incidente seguridad» → cola CSO |
| OPS-WF02 | M3 | Bitácora timeline turno |
| OPS-WF03 | M4 | Recibir / entregar paquete |
| OPS-WF04 | M7 | Calendario admin |
| OPS-WF05 | M11 + M15 | OT + ficha activo |
| OPS-WF06 | M16 | OC + contratos |

Detalle: [wireframes-texto-ops-wf.md](../programa/wireframes-texto-ops-wf.md).

## Flujo día típico (DB-A)

```mermaid
flowchart TD
  T[Inicio turno portería] --> CH[Checklist M3]
  CH --> V[Visitantes M3]
  V --> P[Paquetes M4]
  P --> R[Consulta reservas M7]
  R --> C[Cierre turno + minuta]
  C --> N[Relevo PIN PWA Campo]
```

## Flujo administradora (DB-B)

1. Director revisa dashboard SLA ([modelo-clientes-dashboards-integrados.md](../programa/modelo-clientes-dashboards-integrados.md)).
2. Coordinador aplica plantilla checklist nueva torre (M17).
3. Admin sede ejecuta sin perder autonomía local documentada.

## Runbooks G-OPS (resumen)

| ID | Escenario | Dueño | Enlace |
| --- | --- | --- | --- |
| G-OPS-01 | Portería offline / sin electricidad | Portería + Admin | § Runbook portería abajo |
| G-OPS-02 | MQTT caído — acceso manual | Admin + CSO notify | § MQTT incidente |
| G-OPS-03 | OT emergencia agua/eléctrico | DPT-09 | M11 prioridad `emergency` |
| G-OPS-04 | Paquetes colapsados > 72 h | DPT-02 | M4 reporte + M6 aviso |

### G-OPS-01 — Portería degradada

1. Modo **contingencia** PWA: registro visitante en papel → sincronizar cuando red vuelva (cola local).
2. Apertura manual puerta: bitácora obligatoria `manual_override_reason` (paridad M3).
3. Admin notifica conjunto vía M6 plantilla «Portería en contingencia».

### G-OPS-02 — Incidente MQTT operativo

1. **COO:** marcar equipos afectados; crear OT M11 si afecta servicio (ascensor, bomba).
2. **CSO:** diagnóstico red/VLAN, credenciales dispositivo — no duplicar en este doc.
3. Portería continúa M3 walk-in; no prometer apertura remota hasta `device_online`.

**Criterio cierre:** timeline M12 verde o excepción documentada + fecha revisión.

## KPIs operativos (M14 extensión)

| KPI | Fuente |
| --- | --- |
| % visitantes registrados < 3 min | M3 eventos |
| Paquetes pendientes > SLA | M4 |
| OT emergencia sin asignar > 2 h | M11 |
| Reservas con conflicto evitado | M7 logs |

## Integración otros departamentos

| Depto | Handoff |
| --- | --- |
| PQRS DPT-05 | Daño zona común → OT M11 |
| Cartera DPT-03 | Sin bloqueo visitante por mora salvo política conjunto explícita (Legal) |
| CSO (OPS-WF01) | Botón «Escalar seguridad» desde bitácora M3 |

## Historial

| Fecha | Cambio |
| --- | --- |
| 2026-12-08 | Wave C: M15–M17; OPS-WF01–06; sin colisión M21–M26 main |