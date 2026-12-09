---
title: Módulo — Control de acceso e integración hardware
status: draft
locale_producto: es-CO
mercado: Colombia
---

# Control de acceso — integración completa con hardware del mercado

GestiaPH debe ofrecer **integración completa** (provisionamiento, eventos en tiempo real, reglas y auditoría) con los principales fabricantes instalados en copropiedades colombianas:

| Fabricante | Uso típico en CO |
| --- | --- |
| **ZKTeco** | Lectores biométricos, torniquetes, control de asistencia en portería |
| **Hikvision** | Facial, tarjeta, videoportero, barreras con plataforma de acceso |
| **Dahua** | Similar a Hikvision en torniquetes, facial y control perimetral |
| **HID Global** | Tarjetas MIFARE/iCLASS, lectores enterprise, credencial móvil (donde aplique) |
| **Suprema** | BioStar 2 — facial y huella en administradoras exigentes |

Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md) (portería **M3**), [modulo-seguridad-conjunto.md](modulo-seguridad-conjunto.md) (**M21** incidentes, rondas, alarmas), [modulo-personal-colaboradores.md](modulo-personal-colaboradores.md), **[M39 asistencia](modulo-control-asistencia-ponto-colombia.md)** (reloj checador CST) e [inventario-concorrentes-y-oportunidades.md](inventario-concorrentes-y-oportunidades.md). Capa técnica IoT/MQTT = catálogo **M12**; ingeniería en [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md) y [reloj asistencia](../engineering/integracion-reloj-biometrico-asistencia.md).

## Objetivo de producto

Una sola **capa GestiaPH** sobre el hardware:

1. **Personas y credenciales** — residentes, visitantes, colaboradores y proveedores con vigencia y permisos por puerta/zona.
2. **Sincronización bidireccional** — alta/baja/modificación en GestiaPH → dispositivos; eventos dispositivo → timeline de portería.
3. **Visitantes y QR** — invitación desde app residente o portería → credencial temporal en lector (tarjeta virtual, PIN, facial invitado o lista blanca según equipo).
4. **Auditoría** — quién abrió remoto, quién autorizó visitante, correlación con `staff_id` y turno.
5. **Salud** — estado online/offline por equipo; alertas a administrador.

La UI y mensajes al usuario son **es-CO**; identificadores técnicos en código en **inglés** (ver [AGENTS.md](../../AGENTS.md)).

## Alcance “integración completa” por capacidad

| Capacidad | Descripción (es-CO en UI) | Prioridad |
| --- | --- | --- |
| **Inventario de equipos** | Registro por conjunto: marca, modelo, IP/VLAN, puerta asociada | P1 |
| **Catálogo de puertas / zonas** | Mapeo lógico (peatonal, vehicular, sótano, club house) | P1 |
| **Usuarios de acceso** | Enlace `person_id` / visitante / colaborador ↔ ID en fabricante | P1 |
| **Credenciales** | Tarjeta, huella, rostro, PIN, QR dinámico (según hardware) | P1 |
| **Horarios y reglas** | Ventanas de acceso, anti-passback (si el equipo lo soporta) | P2 |
| **Eventos en vivo** | Ingreso, salida, denegado, puerta forzada, alarma | P1 |
| **Apertura remota** | Desde app portería con motivo obligatorio | P1 |
| **Listas negras** | Bloqueo inmediato propagado a lectores | P1 |
| **Visitante temporal** | Auto-expira; opcional notificación WhatsApp al llegar | P1 |
| **Vehículos** | Placa + barrera (LPR si el firmware lo expone) | P3 |
| **Asistencia colaborador** | Evento de lector → marcación (**M39**); modo dual acceso+asistencia | P1 con H1 |
| **Informes** | Aforo, historial por unidad, export para incidentes | P2 |

> **“Completa” no significa un solo protocolo:** cada fabricante tiene APIs distintas. GestiaPH ofrece **paridad funcional** mediante adaptadores y, donde haga falta, un **agente en sitio** (edge) en la red del conjunto.

## Flujos de usuario (portería y residente)

### Residente — invitar visitante

1. Residente crea visita (fecha, ventana, nombre, documento).
2. GestiaPH genera **autorización** y QR en app.
3. Adaptador correspondiente programa credencial temporal en lectores de la puerta configurada.
4. Al evento **acceso concedido**, portería ve entrada en timeline y puede recibir push.

### Portería — ingreso walk-in

1. Vigilante registra visitante y documento.
2. Si hay lector facial/tarjeta: enrolamiento express o tarjeta de cortesía.
3. Evento queda ligado a **minuta** y `staff_id` del turno.

### Administrador — revocar acceso

1. Mora grave, sanción o fin de contrato de colaborador.
2. Un clic **revocar** → cola de sincronización → confirmación por dispositivo o alerta si falla.

## Arquitectura lógica (producto)

```text
App residente / Portería / Admin
           │
           ▼
    API GestiaPH (access-control)
           │
     ┌─────┴─────┐
     │  Access    │  modelo normalizado: Device, Door, Credential, AccessEvent
     │  Service   │
     └─────┬─────┘
           │
   ┌───────┼───────┬───────────┬──────────┐
   ▼       ▼       ▼           ▼          ▼
 ZKTeco  Hikvision Dahua    HID      Suprema
 adapter  adapter   adapter  adapter   adapter
           │
     (opcional) Agente edge on-prem + MQTT ↔ cloud
```

Detalle de ingeniería: [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md).

## Roadmap por fabricante

| Fase | Fabricantes | Notas |
| --- | --- | --- |
| **H1** | **ZKTeco**, **Hikvision** | Mayor penetración en conjuntos CO; eventos + usuarios + visitas |
| **H2** | **Dahua** | APIs afines a ISAPI/OSS; reutilizar patrones H1 |
| **H3** | **Suprema** (BioStar 2) | Administradoras multi-sede, facial |
| **H4** | **HID Global** | Lectores OSDP / VertX / credencial móvil — proyectos enterprise |

Cada fase incluye: pruebas en laboratorio, piloto en un conjunto real, documentación de limitaciones por modelo de firmware.

## Diferenciación vs competencia

| Mercado | GestiaPH |
| --- | --- |
| Conjunto Cerrado destaca **solo Hikvision** en marketing | **Cinco marcas** con modelo único de visitantes y portería |
| SaaS sin hardware | **Timeline única** visitante + evento lector + MQTT sensores |
| ERP sin portería | Misma plataforma que **cartera y administradora** |

## Seguridad y cumplimiento

- Credenciales de dispositivos y API keys **solo servidor**; VLAN dedicada recomendada en guía de despliegue.
- Biometría: política de retención y **Habeas Data** del conjunto; preferir plantillas en dispositivo cuando el fabricante lo permita.
- Apertura remota y export de eventos: **bitácora inmutable** (auditoría).
- No prometer certificación física de fabricante sin acuerdo comercial formal.

## Métricas de éxito

- % eventos recibidos &lt; 5 s desde ocurrencia en sitio (SLA objetivo piloto).
- % credenciales sincronizadas sin intervención manual &gt; 99 % en ventana de 15 min.
- Tiempo medio registrar visitante walk-in con lector &lt; 2 min.

## Referencias

- [Ingeniería integración hardware](../engineering/integracion-hardware-acceso.md)
- [Arquitectura](../architecture/overview.md)
- [Personal y colaboradores](modulo-personal-colaboradores.md)
- [Empresa administradora](modulo-empresa-administradora.md)

---

---
title: Módulo — Control de acceso e integración hardware
status: draft
locale_producto: es-CO
mercado: Colombia
---

# Control de acceso — integración completa con hardware del mercado

GestiaPH debe ofrecer **integración completa** (provisionamiento, eventos en tiempo real, reglas y auditoría) con los principales fabricantes instalados en copropiedades colombianas:

| Fabricante | Uso típico en CO |
| --- | --- |
| **ZKTeco** | Lectores biométricos, torniquetes, control de asistencia en portería |
| **Hikvision** | Facial, tarjeta, videoportero, barreras con plataforma de acceso |
| **Dahua** | Similar a Hikvision en torniquetes, facial y control perimetral |
| **HID Global** | Tarjetas MIFARE/iCLASS, lectores enterprise, credencial móvil (donde aplique) |
| **Suprema** | BioStar 2 — facial y huella en administradoras exigentes |

Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md) (portería), [modulo-personal-colaboradores.md](modulo-personal-colaboradores.md) (marcación/colaboradores) y [inventario-concorrentes-y-oportunidades.md](inventario-concorrentes-y-oportunidades.md).

## Objetivo de producto

Una sola **capa GestiaPH** sobre el hardware:

1. **Personas y credenciales** — residentes, visitantes, colaboradores y proveedores con vigencia y permisos por puerta/zona.
2. **Sincronización bidireccional** — alta/baja/modificación en GestiaPH → dispositivos; eventos dispositivo → timeline de portería.
3. **Visitantes y QR** — invitación desde app residente o portería → credencial temporal en lector (tarjeta virtual, PIN, facial invitado o lista blanca según equipo).
4. **Auditoría** — quién abrió remoto, quién autorizó visitante, correlación con `staff_id` y turno.
5. **Salud** — estado online/offline por equipo; alertas a administrador.

La UI y mensajes al usuario son **es-CO**; identificadores técnicos en código en **inglés** (ver [AGENTS.md](../../AGENTS.md)).

## Alcance “integración completa” por capacidad

| Capacidad | Descripción (es-CO en UI) | Prioridad |
| --- | --- | --- |
| **Inventario de equipos** | Registro por conjunto: marca, modelo, IP/VLAN, puerta asociada | P1 |
| **Catálogo de puertas / zonas** | Mapeo lógico (peatonal, vehicular, sótano, club house) | P1 |
| **Usuarios de acceso** | Enlace `person_id` / visitante / colaborador ↔ ID en fabricante | P1 |
| **Credenciales** | Tarjeta, huella, rostro, PIN, QR dinámico (según hardware) | P1 |
| **Horarios y reglas** | Ventanas de acceso, anti-passback (si el equipo lo soporta) | P2 |
| **Eventos en vivo** | Ingreso, salida, denegado, puerta forzada, alarma | P1 |
| **Apertura remota** | Desde app portería con motivo obligatorio | P1 |
| **Listas negras** | Bloqueo inmediato propagado a lectores | P1 |
| **Visitante temporal** | Auto-expira; opcional notificación WhatsApp al llegar | P1 |
| **Vehículos** | Placa + barrera (LPR si el firmware lo expone) | P3 |
| **Asistencia colaborador** | Evento de lector → marcación (módulo personal) | P2 |
| **Informes** | Aforo, historial por unidad, export para incidentes | P2 |

> **“Completa” no significa un solo protocolo:** cada fabricante tiene APIs distintas. GestiaPH ofrece **paridad funcional** mediante adaptadores y, donde haga falta, un **agente en sitio** (edge) en la red del conjunto.

## Flujos de usuario (portería y residente)

### Residente — invitar visitante

1. Residente crea visita (fecha, ventana, nombre, documento).
2. GestiaPH genera **autorización** y QR en app.
3. Adaptador correspondiente programa credencial temporal en lectores de la puerta configurada.
4. Al evento **acceso concedido**, portería ve entrada en timeline y puede recibir push.

### Portería — ingreso walk-in

1. Vigilante registra visitante y documento.
2. Si hay lector facial/tarjeta: enrolamiento express o tarjeta de cortesía.
3. Evento queda ligado a **minuta** y `staff_id` del turno.

### Administrador — revocar acceso

1. Mora grave, sanción o fin de contrato de colaborador.
2. Un clic **revocar** → cola de sincronización → confirmación por dispositivo o alerta si falla.

## Arquitectura lógica (producto)

```text
App residente / Portería / Admin
           │
           ▼
    API GestiaPH (access-control)
           │
     ┌─────┴─────┐
     │  Access    │  modelo normalizado: Device, Door, Credential, AccessEvent
     │  Service   │
     └─────┬─────┘
           │
   ┌───────┼───────┬───────────┬──────────┐
   ▼       ▼       ▼           ▼          ▼
 ZKTeco  Hikvision Dahua    HID      Suprema
 adapter  adapter   adapter  adapter   adapter
           │
     (opcional) Agente edge on-prem + MQTT ↔ cloud
```

Detalle de ingeniería: [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md).

## Roadmap por fabricante

| Fase | Fabricantes | Notas |
| --- | --- | --- |
| **H1** | **ZKTeco**, **Hikvision** | Mayor penetración en conjuntos CO; eventos + usuarios + visitas |
| **H2** | **Dahua** | APIs afines a ISAPI/OSS; reutilizar patrones H1 |
| **H3** | **Suprema** (BioStar 2) | Administradoras multi-sede, facial |
| **H4** | **HID Global** | Lectores OSDP / VertX / credencial móvil — proyectos enterprise |

Cada fase incluye: pruebas en laboratorio, piloto en un conjunto real, documentación de limitaciones por modelo de firmware.

## Diferenciación vs competencia

| Mercado | GestiaPH |
| --- | --- |
| Conjunto Cerrado destaca **solo Hikvision** en marketing | **Cinco marcas** con modelo único de visitantes y portería |
| SaaS sin hardware | **Timeline única** visitante + evento lector + MQTT sensores |
| ERP sin portería | Misma plataforma que **cartera y administradora** |

## Seguridad y cumplimiento

- Credenciales de dispositivos y API keys **solo servidor**; VLAN dedicada recomendada en guía de despliegue.
- Biometría: política de retención y **Habeas Data** del conjunto; preferir plantillas en dispositivo cuando el fabricante lo permita.
- Apertura remota y export de eventos: **bitácora inmutable** (auditoría).
- No prometer certificación física de fabricante sin acuerdo comercial formal.

## Métricas de éxito

- % eventos recibidos &lt; 5 s desde ocurrencia en sitio (SLA objetivo piloto).
- % credenciales sincronizadas sin intervención manual &gt; 99 % en ventana de 15 min.
- Tiempo medio registrar visitante walk-in con lector &lt; 2 min.

## Referencias

- [Ingeniería integración hardware](../engineering/integracion-hardware-acceso.md)
- [Arquitectura](../architecture/overview.md)
- [Personal y colaboradores](modulo-personal-colaboradores.md)
- [Empresa administradora](modulo-empresa-administradora.md)

---

---
title: Módulo — Control de acceso e integración hardware
status: draft
locale_producto: es-CO
mercado: Colombia
---

# Control de acceso — integración completa con hardware del mercado

GestiaPH debe ofrecer **integración completa** (provisionamiento, eventos en tiempo real, reglas y auditoría) con los principales fabricantes instalados en copropiedades colombianas:

| Fabricante | Uso típico en CO |
| --- | --- |
| **ZKTeco** | Lectores biométricos, torniquetes, control de asistencia en portería |
| **Hikvision** | Facial, tarjeta, videoportero, barreras con plataforma de acceso |
| **Dahua** | Similar a Hikvision en torniquetes, facial y control perimetral |
| **HID Global** | Tarjetas MIFARE/iCLASS, lectores enterprise, credencial móvil (donde aplique) |
| **Suprema** | BioStar 2 — facial y huella en administradoras exigentes |

Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md) (portería), [modulo-personal-colaboradores.md](modulo-personal-colaboradores.md) (marcación/colaboradores) y [inventario-concorrentes-y-oportunidades.md](inventario-concorrentes-y-oportunidades.md).

## Objetivo de producto

Una sola **capa GestiaPH** sobre el hardware:

1. **Personas y credenciales** — residentes, visitantes, colaboradores y proveedores con vigencia y permisos por puerta/zona.
2. **Sincronización bidireccional** — alta/baja/modificación en GestiaPH → dispositivos; eventos dispositivo → timeline de portería.
3. **Visitantes y QR** — invitación desde app residente o portería → credencial temporal en lector (tarjeta virtual, PIN, facial invitado o lista blanca según equipo).
4. **Auditoría** — quién abrió remoto, quién autorizó visitante, correlación con `staff_id` y turno.
5. **Salud** — estado online/offline por equipo; alertas a administrador.

La UI y mensajes al usuario son **es-CO**; identificadores técnicos en código en **inglés** (ver [AGENTS.md](../../AGENTS.md)).

## Alcance “integración completa” por capacidad

| Capacidad | Descripción (es-CO en UI) | Prioridad |
| --- | --- | --- |
| **Inventario de equipos** | Registro por conjunto: marca, modelo, IP/VLAN, puerta asociada | P1 |
| **Catálogo de puertas / zonas** | Mapeo lógico (peatonal, vehicular, sótano, club house) | P1 |
| **Usuarios de acceso** | Enlace `person_id` / visitante / colaborador ↔ ID en fabricante | P1 |
| **Credenciales** | Tarjeta, huella, rostro, PIN, QR dinámico (según hardware) | P1 |
| **Horarios y reglas** | Ventanas de acceso, anti-passback (si el equipo lo soporta) | P2 |
| **Eventos en vivo** | Ingreso, salida, denegado, puerta forzada, alarma | P1 |
| **Apertura remota** | Desde app portería con motivo obligatorio | P1 |
| **Listas negras** | Bloqueo inmediato propagado a lectores | P1 |
| **Visitante temporal** | Auto-expira; opcional notificación WhatsApp al llegar | P1 |
| **Vehículos** | Placa + barrera (LPR si el firmware lo expone) | P3 |
| **Asistencia colaborador** | Evento de lector → marcación (módulo personal) | P2 |
| **Informes** | Aforo, historial por unidad, export para incidentes | P2 |

> **“Completa” no significa un solo protocolo:** cada fabricante tiene APIs distintas. GestiaPH ofrece **paridad funcional** mediante adaptadores y, donde haga falta, un **agente en sitio** (edge) en la red del conjunto.

## Flujos de usuario (portería y residente)

### Residente — invitar visitante

1. Residente crea visita (fecha, ventana, nombre, documento).
2. GestiaPH genera **autorización** y QR en app.
3. Adaptador correspondiente programa credencial temporal en lectores de la puerta configurada.
4. Al evento **acceso concedido**, portería ve entrada en timeline y puede recibir push.

### Portería — ingreso walk-in

1. Vigilante registra visitante y documento.
2. Si hay lector facial/tarjeta: enrolamiento express o tarjeta de cortesía.
3. Evento queda ligado a **minuta** y `staff_id` del turno.

### Administrador — revocar acceso

1. Mora grave, sanción o fin de contrato de colaborador.
2. Un clic **revocar** → cola de sincronización → confirmación por dispositivo o alerta si falla.

## Arquitectura lógica (producto)

```text
App residente / Portería / Admin
           │
           ▼
    API GestiaPH (access-control)
           │
     ┌─────┴─────┐
     │  Access    │  modelo normalizado: Device, Door, Credential, AccessEvent
     │  Service   │
     └─────┬─────┘
           │
   ┌───────┼───────┬───────────┬──────────┐
   ▼       ▼       ▼           ▼          ▼
 ZKTeco  Hikvision Dahua    HID      Suprema
 adapter  adapter   adapter  adapter   adapter
           │
     (opcional) Agente edge on-prem + MQTT ↔ cloud
```

Detalle de ingeniería: [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md).

## Roadmap por fabricante

| Fase | Fabricantes | Notas |
| --- | --- | --- |
| **H1** | **ZKTeco**, **Hikvision** | Mayor penetración en conjuntos CO; eventos + usuarios + visitas |
| **H2** | **Dahua** | APIs afines a ISAPI/OSS; reutilizar patrones H1 |
| **H3** | **Suprema** (BioStar 2) | Administradoras multi-sede, facial |
| **H4** | **HID Global** | Lectores OSDP / VertX / credencial móvil — proyectos enterprise |

Cada fase incluye: pruebas en laboratorio, piloto en un conjunto real, documentación de limitaciones por modelo de firmware.

## Diferenciación vs competencia

| Mercado | GestiaPH |
| --- | --- |
| Conjunto Cerrado destaca **solo Hikvision** en marketing | **Cinco marcas** con modelo único de visitantes y portería |
| SaaS sin hardware | **Timeline única** visitante + evento lector + MQTT sensores |
| ERP sin portería | Misma plataforma que **cartera y administradora** |

## Seguridad y cumplimiento

- Credenciales de dispositivos y API keys **solo servidor**; VLAN dedicada recomendada en guía de despliegue.
- Biometría: política de retención y **Habeas Data** del conjunto; preferir plantillas en dispositivo cuando el fabricante lo permita.
- Apertura remota y export de eventos: **bitácora inmutable** (auditoría).
- No prometer certificación física de fabricante sin acuerdo comercial formal.

## Métricas de éxito

- % eventos recibidos &lt; 5 s desde ocurrencia en sitio (SLA objetivo piloto).
- % credenciales sincronizadas sin intervención manual &gt; 99 % en ventana de 15 min.
- Tiempo medio registrar visitante walk-in con lector &lt; 2 min.

## Referencias

- [Ingeniería integración hardware](../engineering/integracion-hardware-acceso.md)
- [Arquitectura](../architecture/overview.md)
- [Personal y colaboradores](modulo-personal-colaboradores.md)
- [Empresa administradora](modulo-empresa-administradora.md)

---

---
title: Módulo — Control de acceso e integración hardware
status: draft
locale_producto: es-CO
mercado: Colombia
---

# Control de acceso — integración completa con hardware del mercado

GestiaPH debe ofrecer **integración completa** (provisionamiento, eventos en tiempo real, reglas y auditoría) con los principales fabricantes instalados en copropiedades colombianas:

| Fabricante | Uso típico en CO |
| --- | --- |
| **ZKTeco** | Lectores biométricos, torniquetes, control de asistencia en portería |
| **Hikvision** | Facial, tarjeta, videoportero, barreras con plataforma de acceso |
| **Dahua** | Similar a Hikvision en torniquetes, facial y control perimetral |
| **HID Global** | Tarjetas MIFARE/iCLASS, lectores enterprise, credencial móvil (donde aplique) |
| **Suprema** | BioStar 2 — facial y huella en administradoras exigentes |

Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md) (portería **M3**) y [modulo-seguridad-conjunto.md](modulo-seguridad-conjunto.md) (**M21** incidentes, rondas, alarmas). Capa técnica = catálogo **M12**.

## Objetivo de producto

Una sola **capa GestiaPH** sobre el hardware:

1. **Personas y credenciales** — residentes, visitantes, colaboradores y proveedores con vigencia y permisos por puerta/zona.
2. **Sincronización bidireccional** — alta/baja/modificación en GestiaPH → dispositivos; eventos dispositivo → timeline de portería y seguridad.
3. **Visitantes y QR** — invitación desde app residente o portería → credencial temporal en lector.
4. **Auditoría** — quién abrió remoto, quién autorizó visitante, correlación con `staff_id` y turno.
5. **Salud** — estado online/offline por equipo; alertas a administrador y supervisor seguridad.

La UI y mensajes al usuario son **es-CO**; identificadores técnicos en código en **inglés** (ver [AGENTS.md](../../AGENTS.md)).

## Alcance “integración completa” por capacidad

| Capacidad | Descripción (es-CO en UI) | Prioridad |
| --- | --- | --- |
| **Inventario de equipos** | Registro por conjunto: marca, modelo, IP/VLAN, puerta asociada | P1 |
| **Catálogo de puertas / zonas** | Mapeo lógico (peatonal, vehicular, sótano, club house) | P1 |
| **Usuarios de acceso** | Enlace `person_id` / visitante / colaborador ↔ ID en fabricante | P1 |
| **Credenciales** | Tarjeta, huella, rostro, PIN, QR dinámico (según hardware) | P1 |
| **Horarios y reglas** | Ventanas de acceso, anti-passback (si el equipo lo soporta) | P2 |
| **Eventos en vivo** | Ingreso, salida, denegado, puerta forzada, alarma | P1 |
| **Apertura remota** | Desde app portería con motivo obligatorio | P1 |
| **Listas negras** | Bloqueo inmediato propagado a lectores | P1 |
| **Visitante temporal** | Auto-expira; opcional notificación al llegar | P1 |
| **Vehículos** | Placa + barrera (LPR si el firmware lo expone) | P3 |
| **Asistencia colaborador** | Evento de lector → marcación | P2 |
| **Informes** | Aforo, historial por unidad, export para incidentes | P2 |

> **“Completa” no significa un solo protocolo:** paridad funcional vía adaptadores. Nivel **certificado vs best effort** por OEM: [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md).

## Arquitectura lógica (producto)

```text
App residente / Portería / Admin / Seguridad
           │
           ▼
    API GestiaPH (access-control)
           │
     ┌─────┴─────┐
     │  Access    │  Device, Door, Credential, AccessEvent
     │  Service   │
     └─────┬─────┘
           │
   ┌───────┼───────┬───────────┬──────────┐
   ▼       ▼       ▼           ▼          ▼
 ZKTeco  Hikvision Dahua    HID      Suprema
 adapter  adapter   adapter  adapter   adapter
           │
     (opcional) Agente edge INT-M25 + MQTT INT-M26 ↔ cloud
```

Detalle de ingeniería: [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md).

## Roadmap por fabricante

| Fase | Fabricantes | Nivel programa |
| --- | --- | --- |
| **H1** | **ZKTeco**, **Hikvision** | Certificado (post acta lab) |
| **H2** | **Dahua** | Best effort |
| **H3** | **Suprema** (BioStar 2) | Best effort |
| **H4** | **HID Global** | Best effort / proyecto |

## Seguridad y cumplimiento

- Credenciales de dispositivos y API keys **solo servidor**; VLAN dedicada en guía de despliegue.
- Biometría: **off** por defecto (**G-DPA-BIO**); Habeas Data del conjunto.
- Apertura remota y export de eventos: **bitácora inmutable**.
- No prometer certificación OEM sin acta lab y matriz firmware.

## Métricas de éxito

- % eventos recibidos &lt; 5 s (SLA piloto).
- % credenciales sincronizadas sin intervención manual &gt; 99 % en 15 min.
- Tiempo medio registrar visitante walk-in con lector &lt; 2 min.

## Referencias

- [Seguridad del conjunto](modulo-seguridad-conjunto.md)
- [Ingeniería integración hardware](../engineering/integracion-hardware-acceso.md)
- [Arquitectura](../architecture/overview.md)

---

---
title: Módulo — Control de acceso e integración hardware
status: draft
locale_producto: es-CO
mercado: Colombia
---

# Control de acceso — integración completa con hardware del mercado

GestiaPH debe ofrecer **integración completa** (provisionamiento, eventos en tiempo real, reglas y auditoría) con los principales fabricantes instalados en copropiedades colombianas:

| Fabricante | Uso típico en CO |
| --- | --- |
| **ZKTeco** | Lectores biométricos, torniquetes, control de asistencia en portería |
| **Hikvision** | Facial, tarjeta, videoportero, barreras con plataforma de acceso |
| **Dahua** | Similar a Hikvision en torniquetes, facial y control perimetral |
| **HID Global** | Tarjetas MIFARE/iCLASS, lectores enterprise, credencial móvil (donde aplique) |
| **Suprema** | BioStar 2 — facial y huella en administradoras exigentes |

Complementa [mercado-inicial-colombia.md](mercado-inicial-colombia.md) (portería **M3**) y [modulo-seguridad-conjunto.md](modulo-seguridad-conjunto.md) (**M21** incidentes, rondas, alarmas). Capa técnica = catálogo **M12**.

## Objetivo de producto

Una sola **capa GestiaPH** sobre el hardware:

1. **Personas y credenciales** — residentes, visitantes, colaboradores y proveedores con vigencia y permisos por puerta/zona.
2. **Sincronización bidireccional** — alta/baja/modificación en GestiaPH → dispositivos; eventos dispositivo → timeline de portería y seguridad.
3. **Visitantes y QR** — invitación desde app residente o portería → credencial temporal en lector.
4. **Auditoría** — quién abrió remoto, quién autorizó visitante, correlación con `staff_id` y turno.
5. **Salud** — estado online/offline por equipo; alertas a administrador y supervisor seguridad.

La UI y mensajes al usuario son **es-CO**; identificadores técnicos en código en **inglés** (ver [AGENTS.md](../../AGENTS.md)).

## Alcance “integración completa” por capacidad

| Capacidad | Descripción (es-CO en UI) | Prioridad |
| --- | --- | --- |
| **Inventario de equipos** | Registro por conjunto: marca, modelo, IP/VLAN, puerta asociada | P1 |
| **Catálogo de puertas / zonas** | Mapeo lógico (peatonal, vehicular, sótano, club house) | P1 |
| **Usuarios de acceso** | Enlace `person_id` / visitante / colaborador ↔ ID en fabricante | P1 |
| **Credenciales** | Tarjeta, huella, rostro, PIN, QR dinámico (según hardware) | P1 |
| **Horarios y reglas** | Ventanas de acceso, anti-passback (si el equipo lo soporta) | P2 |
| **Eventos en vivo** | Ingreso, salida, denegado, puerta forzada, alarma | P1 |
| **Apertura remota** | Desde app portería con motivo obligatorio | P1 |
| **Listas negras** | Bloqueo inmediato propagado a lectores | P1 |
| **Visitante temporal** | Auto-expira; opcional notificación al llegar | P1 |
| **Vehículos** | Placa + barrera (LPR si el firmware lo expone) | P3 |
| **Asistencia colaborador** | Evento de lector → marcación | P2 |
| **Informes** | Aforo, historial por unidad, export para incidentes | P2 |

> **“Completa” no significa un solo protocolo:** paridad funcional vía adaptadores. Nivel **certificado vs best effort** por OEM: [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md).

## Arquitectura lógica (producto)

```text
App residente / Portería / Admin / Seguridad
           │
           ▼
    API GestiaPH (access-control)
           │
     ┌─────┴─────┐
     │  Access    │  Device, Door, Credential, AccessEvent
     │  Service   │
     └─────┬─────┘
           │
   ┌───────┼───────┬───────────┬──────────┐
   ▼       ▼       ▼           ▼          ▼
 ZKTeco  Hikvision Dahua    HID      Suprema
 adapter  adapter   adapter  adapter   adapter
           │
     (opcional) Agente edge INT-M25 + MQTT INT-M26 ↔ cloud
```

Detalle de ingeniería: [integracion-hardware-acceso.md](../engineering/integracion-hardware-acceso.md).

## Roadmap por fabricante

| Fase | Fabricantes | Nivel programa |
| --- | --- | --- |
| **H1** | **ZKTeco**, **Hikvision** | Certificado (post acta lab) |
| **H2** | **Dahua** | Best effort |
| **H3** | **Suprema** (BioStar 2) | Best effort |
| **H4** | **HID Global** | Best effort / proyecto |

## Seguridad y cumplimiento

- Credenciales de dispositivos y API keys **solo servidor**; VLAN dedicada en guía de despliegue.
- Biometría: **off** por defecto (**G-DPA-BIO**); Habeas Data del conjunto.
- Apertura remota y export de eventos: **bitácora inmutable**.
- No prometer certificación OEM sin acta lab y matriz firmware.

## Métricas de éxito

- % eventos recibidos &lt; 5 s (SLA piloto).
- % credenciales sincronizadas sin intervención manual &gt; 99 % en 15 min.
- Tiempo medio registrar visitante walk-in con lector &lt; 2 min.

## Referencias

- [Seguridad del conjunto](modulo-seguridad-conjunto.md)
- [Ingeniería integración hardware](../engineering/integracion-hardware-acceso.md)
- [Arquitectura](../architecture/overview.md)