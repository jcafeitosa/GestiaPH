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