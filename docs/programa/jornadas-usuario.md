---
title: Jornadas de usuario — GestiaPH
status: accepted
locale_producto: es-CO
last_updated: 2026-12-08
sources:
  - debates/debate-cpo.md
  - dashboards-personas.md
  - catalogo-modulos.md
---

# Jornadas de usuario

Dos capas:

1. **J1–J6 (P0 demo)** — guion comercial 15–20 min; alineadas al [debate CPO](debates/debate-cpo.md) y **UX-D1–UX-D8** ([catálogo](catalogo-modulos.md)).
2. **J7–J10 (producto)** — flujos extendidos post-MVP (pagos, OEM, contabilidad, turno operativo).

Gate 4 autorizado — E0+ en `apps/api`; journeys siguen como contrato producto.

---

## Parte A — Demo comercial (J1–J6)

### Guion sugerido en sala

1. Admin carga / selecciona conjunto demo (M1).
2. Residente invita visitante → Portería registra ingreso (M3).
3. Residente radica PQRS → Admin ve SLA (M5).
4. Admin publica aviso por incidente (M6).
5. (Opcional P1) Residente consulta estado de cuenta mock (M8).
6. Director ve ranking mora + PQRS críticos (M14).

### Jornada J1 — Invitar visitante (P0)

**Actores:** Residente (PWA), Portería (PWA Campo).

**Precondiciones:** M1 unidad y residente vinculados; M2 sesión válida.

| Paso | Actor | Acción | Resultado observable |
| --- | --- | --- | --- |
| 1 | Residente | «Invitar visitante» → nombre, fecha, opcional placa | Confirmación con código/QR |
| 2 | Sistema | Notifica lista portería | Visitante en cola «Esperados» |
| 3 | Portería | Busca o escanea | Ficha visitante |
| 4 | Portería | «Registrar ingreso» | Estado ingresado |
| 5 | Residente | Push o in-app | «Tu visitante ingresó» |

```mermaid
sequenceDiagram
  participant R as Residente PWA
  participant API as API
  participant P as Portería Campo
  R->>API: Crear visita
  API->>P: Lista actualizada
  P->>API: Registrar ingreso
  API->>R: Notificación
```

**Puntos críticos UX:** máximo **4 pantallas** residente hasta confirmar; copy *visitante*, *unidad*, *portería* (es-CO). Copropietario no residente: mismo flujo visitas; **no** mostrar pagos si no es deudor titular.

### Jornada J2 — Radicar PQRS (P0)

**Actores:** Residente o Admin PH, Admin PH (web).

| Paso | Actor | Acción | Resultado |
| --- | --- | --- | --- |
| 1 | Usuario | Tipo PQRS + descripción + adjunto opcional | Número de radicado |
| 2 | Sistema | Calcula fecha límite (configurable) | SLA visible en detalle |
| 3 | Admin | Dashboard W-A2 | Ítem en cola con semáforo |
| 4 | Admin | Asignar responsable | Estado «En trámite» |

```mermaid
stateDiagram-v2
  [*] --> Radicado
  Radicado --> EnTramite: asignar
  EnTramite --> Respondido: cerrar con respuesta
  Respondido --> [*]
```

**Legal:** copy sin «cumplimos Ley 675 automáticamente»; solo plazos y trazabilidad (gate G-LEGAL-PQRS).

### Jornada J3 — Aviso tras incidente portería (P0)

| Paso | Actor | Acción | Resultado |
| --- | --- | --- | --- |
| 1 | Portería | Registra incidente en bitácora | Evento en M3 |
| 2 | Admin | «Enviar aviso» desde comunicaciones | Borrador plantilla es-CO |
| 3 | Admin | Confirma envío | M6 push/email |
| 4 | Residente | Recibe aviso | Lectura registrada (futuro) |

### Jornada J4 — Cambio de rol en PWA Campo (P0)

| Paso | Acción | Salvaguarda |
| --- | --- | --- |
| 1 | Cerrar turno portería | Sesión campo limpia lista visitantes |
| 2 | «Cambiar rol» → Staff | Re-auth PIN 4–6 dígitos |
| 3 | Shell staff: órdenes M11 | Sin botones de visitante |

### Jornada J5 — Consulta cartera (P1 demo)

- Solo **lectura**: saldo, últimos movimientos mock coherentes con conjunto demo.
- CTA «Pagar en línea» deshabilitado — «Próximamente».

### Jornada J6 — Vista Director (P0 slice)

- Portfolio → W-D1 ranking mora → drill-down sede → W-D2 PQRS vencidos.
- Solo lectura agregada; «Ir a admin de sede» con permiso.

### Matriz jornada × módulo × épica

| Jornada | Módulos | UX doc | Ingeniería |
| --- | --- | --- | --- |
| J1 Visitante | M3, M2 | UX-D2, UX-D6 | E1 |
| J2 PQRS | M5, M2 | UX-D3 | E1 |
| J3 Aviso | M6, M3 | UX-D4 | E1–E2 |
| J4 Rol Campo | M3, M11 | UX-D6 | E1, E5 |
| J5 Cartera | M8 | UX-D7 | E3 |
| J6 Director | M14, M5, M8 | UX-D5 | E0+ |

### Fuera de alcance J1–J6

- Pago PSE/tarjeta (M9 / E3).
- Votación asamblea (M10 / E6).
- Apertura puerta MQTT real en cada demo (M12 — video/sandbox).

---

## Parte B — Flujos producto extendidos (J7–J10)

### J7 — Residente paga cuota (Wompi + wallets)

```mermaid
sequenceDiagram
  participant R as App Residente
  participant API as GestiaPH API
  participant W as Wompi
  participant C as Cartera/Libro
  R->>API: GET estado de cuenta
  API-->>R: Saldo COP
  R->>API: POST PaymentIntent
  API->>W: Crear transacción
  W-->>R: URL / wallet sheet
  R->>W: Autoriza pago
  W->>API: Webhook APPROVED
  API->>C: Settlement + comprobante
  API-->>R: Push comprobante listo
```

### J8 — Visitante con credencial OEM

```mermaid
sequenceDiagram
  participant R as Residente
  participant API as API
  participant L as Lector OEM
  participant P as PWA Portería
  R->>API: Crear visita ventana horaria
  API->>L: Provision credencial temporal
  Note over L: Ingreso concedido
  L->>API: AccessEvent
  API->>P: Timeline tiempo real
```

**Riesgo (crítico):** el provisionamiento OEM puede ser asíncrono vía `SyncJob`.

### J9 — Contador cierra mes NIIF

```mermaid
flowchart LR
  A[Conciliar banco] --> B[Causación cuotas]
  B --> C[Emitir facturas DIAN]
  C --> D[Cierre periodo]
  D --> E[Generar paquete asamblea]
  E --> F[Revisión humano contador]
  F --> G[Publicar a copropietarios]
```

### J10 — Turno portería (operación completa)

```mermaid
flowchart TB
  start[Inicio turno Staff] --> scan[Marcación]
  scan --> minuta[Minuta vigilancia]
  minuta --> visit[Visitantes walk-in / QR]
  visit --> alert{Alarma puerta?}
  alert -->|Sí| task[Tarea mantenimiento]
  alert -->|No| end[Cierre turno]
  task --> end
```

### Matriz jornada × módulo × épica (J7–J10)

| Jornada | Módulos | Épica ing. | Gates |
| --- | --- | --- | --- |
| J7 Pago cuota | M8, M9 | E3 | G-PAY, G-FISC |
| J8 Visitante OEM | M3, M12 | E2 | G-HW-OEM, G-TENANT |
| J9 Cierre contable | M13, M10 (paquete) | E4, E6 | G-FISC, G-LEGAL-ASM |
| J10 Turno portería | M3, M4, M11 | E1, E5 | G-OPS |
| J11 Cartelería lobby | M6, M20, M12 | E2 ext., E6 ext. | G-MEDIA |

**J11 — Publicar aviso en pantallas (resumo):** Admin redacta aviso → marca «Mostrar en cartelería» → vista previa → publica → reproductores actualizan manifiesto; offline muestra cache + alerta W-A5.

### Pendientes documentales (CPO)

| Ítem | Estado | Owner |
| --- | --- | --- |
| Prototipos Figma **J1–J6** | Opcional | CPO |
| Wireframes texto **J1–J6** | **Hecho** | [wireframes-texto-j1-j6.md](wireframes-texto-j1-j6.md) CEO 2026-12-08 |
| Acta **G-SCOPE** | **Hecho** | [acta-g-scope-ceo.md](acta-g-scope-ceo.md) CEO 2026-12-08 |
| Wireframes texto **M27–M30** | **Hecho** | [wireframes-texto-m27-m30-marketplace.md](wireframes-texto-m27-m30-marketplace.md) CEO 2026-12-08 |
| Wireframes texto **M31 / J16** | **Hecho** | [wireframes-texto-m31-traspaso-administradora.md](wireframes-texto-m31-traspaso-administradora.md) CEO 2026-12-08 |
| Wireframes texto **M21–M26** | **Hecho** | [wireframes-texto-m21-m26-operacion.md](wireframes-texto-m21-m26-operacion.md) |
| Wireframes **J17–J18** M15/M16 | **Hecho** | [wireframes-texto-j17-j18-citofonia-documentos.md](wireframes-texto-j17-j18-citofonia-documentos.md) CEO 2026-12-08 |

### J12–J15 — Marketplace (M27–M30, Capa B–C)

| Jornada | Actor | Resumen | Wireframes |
| --- | --- | --- | --- |
| **J12** Vitrine / opt-in | P-ADM, prestador | Opt-in M24 → publicar M27; residente pide lead | W-A1–A3, R-M27-1 |
| **J13** Buscar administradora | P-COP, P-AUTO | Directorio M28, lead reunión | W-B1–B2 |
| **J14** Campaña ads | P-ADM, consejo | Wizard M29, aprobación, métricas | W-C1–C5 |
| **J15** Parceiro en app | P-ADM, P-RES | Aprobar catálogo M30; residente redime cupón | W-D1–D3, R-M30-1–2 |
| **J16** Cambio administradora | Conjunto, admin saliente, admin entrante | Tres consentimientos → fecha corte → migración M31 | [modulo-cambio-administradora.md](../product/modulo-cambio-administradora.md) · wireframes [M31](wireframes-texto-m31-traspaso-administradora.md) |

### J17–J18 — Paridad competencia (M15 / M16)

| Jornada | Actor | Resumen | Wireframes |
| --- | --- | --- | --- |
| **J17** Citofonía | P-CAM, P-RES | Portería llama unidad; residente contesta / push fallback | [J17](wireframes-texto-j17-j18-citofonia-documentos.md#j17--llamada-portería--residente-modo-da) |
| **J18** Documentos | P-ADM, P-RES | Admin publica reglamento/acta aprobada; residente consulta PDF | [J18](wireframes-texto-j17-j18-citofonia-documentos.md#j18--publicar-documento-al-residente-m16) |

### J19–J20 — Transparencia y rendición (M32)

| Jornada | Actor | Resumen | Wireframes / spec |
| --- | --- | --- | --- |
| **J19** Portal residente | P-RES, consejo | Consejo aprueba nivel portal → admin cierra rendición A → asamblea M10 → residente ve W-M32-2 | [matriz L3](../product/matriz-portal-transparencia-m32.md) · W-M32-2 |
| **J20** Prestación administradora | P-ADM, DB-D | Director emite prestación C → consejo aprueba (M36) → opcional extracto en app si `ampliado` | [matriz L2 admin](../product/matriz-portal-transparencia-administradora-l2.md) · W-M32-5 |

**J19 (pasos):** (1) Contador certifica paquete A → (2) Consejo → `pendiente_asamblea` → (3) Voto M10 → (4) Firmas M36 → (5) API `portal/published` → residente notificación push.

**J20 (pasos):** (1) L1 arma T-C-TRI → (2) DB-D revisa SLA/honorarios → (3) Aprobación → (4) Si política, card admin en portal L3.

### Pendientes transparencia (cerrados doc 2026-12-08)

| Ítem | Estado |
| --- | --- |
| M32 Parte C L1→L2 | **Hecho** |
| Plantillas T-A / T-C | **Hecho** [plantillas-rendicion-m32.md](../product/plantillas-rendicion-m32.md) |
| Acta G-ACCOUNTABILITY doc | **Hecho** [acta-cierre-doc-g-accountability-ceo.md](acta-cierre-doc-g-accountability-ceo.md) |
| Dictamen Legal GA M32 | Pendiente humano |

### J21–J24 — Consejo, fecho de mes y proveedor (CEO 2026-12-08)

| Jornada | Actor | Resumen | Artefactos |
| --- | --- | --- | --- |
| **J21** Aprobaciones consejo | DB-D, M36 | Consejo revisa cola doble/triple/pleno; firma GestiaPH Sign | [wireframes DB-D](wireframes-texto-db-d-consejo.md) · W-D-C3 |
| **J22** Revisor fiscal | P-CON, RF | Certifica balance M13; firma RF vía M36; export M34 P6 | [personas RBAC](../product/personas-consejo-roles-rbac.md) |
| **J23** Cotización proveedor | M43, M32-B | Admin publica proceso → proveedor token → sobre cerrado | [wireframes M43](wireframes-texto-m43-portal-proveedor.md) |
| **J24** Fecho de mes financiero | P-ADM, P-CON | Import M35 (OFX/MCP) → match Wompi/M13 → cierra período → paquete M32-A | [M35](../product/modulo-finanzas-conciliacion-multicapa.md) · DPT-03 |

**J24 pasos:** (1) `bank_fetch_movements` o CSV → (2) matcher C2 → (3) contador aprueba diferencias → (4) bloqueo período → (5) handoff rendición J19.

## Historial

| Fecha | Cambio |
| --- | --- |
| 2026-12-07 | J1–J6 (CPO) + J7–J10 (CEO) reconciliados con catálogo M1–M14 |
| 2026-12-08 | J12–J15 M27–M30 + wireframes marketplace |
| 2026-12-08 | J11 M20 cartelería; matriz J7–J11 |
| 2026-12-08 | Matriz J7–J10, pendientes Figma y G-SCOPE; copy es-CO en cabecera |
| 2026-12-08 | J17–J18 M15/M16 wireframes texto |
| 2026-12-08 | J19–J20 M32 transparencia conjunto + prestación administradora |
| 2026-12-08 | J21–J24 consejo, RF, M43, fecho mes M35 |

---

---
title: Jornadas de usuario — GestiaPH
status: draft
locale_producto: es-CO
last_updated: 2026-12-08
sources:
  - debates/debate-cpo.md
  - dashboards-personas.md
  - catalogo-modulos.md
---

# Jornadas de usuario

Dos capas:

1. **J1–J6 (P0 demo)** — guion comercial 15–20 min; alineadas al [debate CPO](debates/debate-cpo.md) y **UX-D1–UX-D8** ([catálogo](catalogo-modulos.md)).
2. **J7–J10 (producto)** — flujos extendidos post-MVP (pagos, OEM, contabilidad, turno operativo).

Sin implementación en `apps/` hasta cierre del mandato CEO.

---

## Parte A — Demo comercial (J1–J6)

### Guion sugerido en sala

1. Admin carga / selecciona conjunto demo (M1).
2. Residente invita visitante → Portería registra ingreso (M3).
3. Residente radica PQRS → Admin ve SLA (M5).
4. Admin publica aviso por incidente (M6).
5. (Opcional P1) Residente consulta estado de cuenta mock (M8).
6. Director ve ranking mora + PQRS críticos (M14).

### Jornada J1 — Invitar visitante (P0)

**Actores:** Residente (PWA), Portería (PWA Campo).

**Precondiciones:** M1 unidad y residente vinculados; M2 sesión válida.

| Paso | Actor | Acción | Resultado observable |
| --- | --- | --- | --- |
| 1 | Residente | «Invitar visitante» → nombre, fecha, opcional placa | Confirmación con código/QR |
| 2 | Sistema | Notifica lista portería | Visitante en cola «Esperados» |
| 3 | Portería | Busca o escanea | Ficha visitante |
| 4 | Portería | «Registrar ingreso» | Estado ingresado |
| 5 | Residente | Push o in-app | «Tu visitante ingresó» |

```mermaid
sequenceDiagram
  participant R as Residente PWA
  participant API as API
  participant P as Portería Campo
  R->>API: Crear visita
  API->>P: Lista actualizada
  P->>API: Registrar ingreso
  API->>R: Notificación
```

**Puntos críticos UX:** máximo **4 pantallas** residente hasta confirmar; copy *visitante*, *unidad*, *portería* (es-CO). Copropietario no residente: mismo flujo visitas; **no** mostrar pagos si no es deudor titular.

### Jornada J2 — Radicar PQRS (P0)

**Actores:** Residente o Admin PH, Admin PH (web).

| Paso | Actor | Acción | Resultado |
| --- | --- | --- | --- |
| 1 | Usuario | Tipo PQRS + descripción + adjunto opcional | Número de radicado |
| 2 | Sistema | Calcula fecha límite (configurable) | SLA visible en detalle |
| 3 | Admin | Dashboard W-A2 | Ítem en cola con semáforo |
| 4 | Admin | Asignar responsable | Estado «En trámite» |

```mermaid
stateDiagram-v2
  [*] --> Radicado
  Radicado --> EnTramite: asignar
  EnTramite --> Respondido: cerrar con respuesta
  Respondido --> [*]
```

**Legal:** copy sin «cumplimos Ley 675 automáticamente»; solo plazos y trazabilidad (gate G-LEGAL-PQRS).

### Jornada J3 — Aviso tras incidente portería (P0)

| Paso | Actor | Acción | Resultado |
| --- | --- | --- | --- |
| 1 | Portería | Registra incidente en bitácora | Evento en M3 |
| 2 | Admin | «Enviar aviso» desde comunicaciones | Borrador plantilla es-CO |
| 3 | Admin | Confirma envío | M6 push/email |
| 4 | Residente | Recibe aviso | Lectura registrada (futuro) |

### Jornada J4 — Cambio de rol en PWA Campo (P0)

| Paso | Acción | Salvaguarda |
| --- | --- | --- |
| 1 | Cerrar turno portería | Sesión campo limpia lista visitantes |
| 2 | «Cambiar rol» → Staff | Re-auth PIN 4–6 dígitos |
| 3 | Shell staff: órdenes M11 | Sin botones de visitante |

### Jornada J5 — Consulta cartera (P1 demo)

- Solo **lectura**: saldo, últimos movimientos mock coherentes con conjunto demo.
- CTA «Pagar en línea» deshabilitado — «Próximamente».

### Jornada J6 — Vista Director (P0 slice)

- Portfolio → W-D1 ranking mora → drill-down sede → W-D2 PQRS vencidos.
- Solo lectura agregada; «Ir a admin de sede» con permiso.

### Matriz jornada × módulo × épica

| Jornada | Módulos | UX doc | Ingeniería |
| --- | --- | --- | --- |
| J1 Visitante | M3, M2 | UX-D2, UX-D6 | E1 |
| J2 PQRS | M5, M2 | UX-D3 | E1 |
| J3 Aviso | M6, M3 | UX-D4 | E1–E2 |
| J4 Rol Campo | M3, M11 | UX-D6 | E1, E5 |
| J5 Cartera | M8 | UX-D7 | E3 |
| J6 Director | M14, M5, M8 | UX-D5 | E0+ |

### Fuera de alcance J1–J6

- Pago PSE/tarjeta (M9 / E3).
- Votación asamblea (M10 / E6).
- Apertura puerta MQTT real en cada demo (M12 — video/sandbox).

---

## Parte B — Flujos producto extendidos (J7–J10)

### J7 — Residente paga cuota (Wompi + wallets)

```mermaid
sequenceDiagram
  participant R as App Residente
  participant API as GestiaPH API
  participant W as Wompi
  participant C as Cartera/Libro
  R->>API: GET estado de cuenta
  API-->>R: Saldo COP
  R->>API: POST PaymentIntent
  API->>W: Crear transacción
  W-->>R: URL / wallet sheet
  R->>W: Autoriza pago
  W->>API: Webhook APPROVED
  API->>C: Settlement + comprobante
  API-->>R: Push comprobante listo
```

### J8 — Visitante con credencial OEM

```mermaid
sequenceDiagram
  participant R as Residente
  participant API as API
  participant L as Lector OEM
  participant P as PWA Portería
  R->>API: Crear visita ventana horaria
  API->>L: Provision credencial temporal
  Note over L: Ingreso concedido
  L->>API: AccessEvent
  API->>P: Timeline tiempo real
```

**Riesgo (crítico):** el provisionamiento OEM puede ser asíncrono vía `SyncJob`.

### J9 — Contador cierra mes NIIF

```mermaid
flowchart LR
  A[Conciliar banco] --> B[Causación cuotas]
  B --> C[Emitir facturas DIAN]
  C --> D[Cierre periodo]
  D --> E[Generar paquete asamblea]
  E --> F[Revisión humano contador]
  F --> G[Publicar a copropietarios]
```

### J10 — Turno portería (operación completa)

```mermaid
flowchart TB
  start[Inicio turno Staff] --> scan[Marcación]
  scan --> minuta[Minuta vigilancia]
  minuta --> visit[Visitantes walk-in / QR]
  visit --> alert{Alarma puerta?}
  alert -->|Sí| task[Tarea mantenimiento]
  alert -->|No| end[Cierre turno]
  task --> end
```

### Matriz jornada × módulo × épica (J7–J10)

| Jornada | Módulos | Épica ing. | Gates |
| --- | --- | --- | --- |
| J7 Pago cuota | M8, M9 | E3 | G-PAY, G-FISC |
| J8 Visitante OEM | M3, M12 | E2 | G-HW-OEM, G-TENANT |
| J9 Cierre contable | M13, M10 (paquete) | E4, E6 | G-FISC, G-LEGAL-ASM |
| J10 Turno portería | M3, M4, M11 | E1, E5 | G-OPS |

### Pendientes documentales (CPO)

| Ítem | Estado | Owner |
| --- | --- | --- |
| Prototipos Figma / wireframes **J1–J6** | Pendiente | CPO |
| Cierre gate **G-SCOPE** tras revisión CEO de [posicionamento-soma](../product/posicionamento-soma-competidores.md) | Abierto | CPO + CEO |

## Historial

| Fecha | Cambio |
| --- | --- |
| 2026-12-07 | J1–J6 (CPO) + J7–J10 (CEO) reconciliados con catálogo M1–M14 |
| 2026-12-08 | Matriz J7–J10, pendientes Figma y G-SCOPE; copy es-CO en cabecera |

---

---
title: Jornadas de usuario — GestiaPH
status: draft
locale_producto: es-CO
last_updated: 2026-12-08
sources:
  - debates/debate-cpo.md
  - dashboards-personas.md
  - catalogo-modulos.md
---

# Jornadas de usuario

Dos capas:

1. **J1–J6 (P0 demo)** — guion comercial 15–20 min; alineadas al [debate CPO](debates/debate-cpo.md) y **UX-D1–UX-D8** ([catálogo](catalogo-modulos.md)).
2. **J7–J10 (producto)** — flujos extendidos post-MVP (pagos, OEM, contabilidad, turno operativo).

Sin implementación en `apps/` hasta cierre del mandato CEO.

---

## Parte A — Demo comercial (J1–J6)

### Guion sugerido en sala

1. Admin carga / selecciona conjunto demo (M1).
2. Residente invita visitante → Portería registra ingreso (M3).
3. Residente radica PQRS → Admin ve SLA (M5).
4. Admin publica aviso por incidente (M6).
5. (Opcional P1) Residente consulta estado de cuenta mock (M8).
6. Director ve ranking mora + PQRS críticos (M14).

### Jornada J1 — Invitar visitante (P0)

**Actores:** Residente (PWA), Portería (PWA Campo).

**Precondiciones:** M1 unidad y residente vinculados; M2 sesión válida.

| Paso | Actor | Acción | Resultado observable |
| --- | --- | --- | --- |
| 1 | Residente | «Invitar visitante» → nombre, fecha, opcional placa | Confirmación con código/QR |
| 2 | Sistema | Notifica lista portería | Visitante en cola «Esperados» |
| 3 | Portería | Busca o escanea | Ficha visitante |
| 4 | Portería | «Registrar ingreso» | Estado ingresado |
| 5 | Residente | Push o in-app | «Tu visitante ingresó» |

```mermaid
sequenceDiagram
  participant R as Residente PWA
  participant API as API
  participant P as Portería Campo
  R->>API: Crear visita
  API->>P: Lista actualizada
  P->>API: Registrar ingreso
  API->>R: Notificación
```

**Puntos críticos UX:** máximo **4 pantallas** residente hasta confirmar; copy *visitante*, *unidad*, *portería* (es-CO). Copropietario no residente: mismo flujo visitas; **no** mostrar pagos si no es deudor titular.

### Jornada J2 — Radicar PQRS (P0)

**Actores:** Residente o Admin PH, Admin PH (web).

| Paso | Actor | Acción | Resultado |
| --- | --- | --- | --- |
| 1 | Usuario | Tipo PQRS + descripción + adjunto opcional | Número de radicado |
| 2 | Sistema | Calcula fecha límite (configurable) | SLA visible en detalle |
| 3 | Admin | Dashboard W-A2 | Ítem en cola con semáforo |
| 4 | Admin | Asignar responsable | Estado «En trámite» |

```mermaid
stateDiagram-v2
  [*] --> Radicado
  Radicado --> EnTramite: asignar
  EnTramite --> Respondido: cerrar con respuesta
  Respondido --> [*]
```

**Legal:** copy sin «cumplimos Ley 675 automáticamente»; solo plazos y trazabilidad (gate G-LEGAL-PQRS).

### Jornada J3 — Aviso tras incidente portería (P0)

| Paso | Actor | Acción | Resultado |
| --- | --- | --- | --- |
| 1 | Portería | Registra incidente en bitácora | Evento en M3 |
| 2 | Admin | «Enviar aviso» desde comunicaciones | Borrador plantilla es-CO |
| 3 | Admin | Confirma envío | M6 push/email |
| 4 | Residente | Recibe aviso | Lectura registrada (futuro) |

### Jornada J4 — Cambio de rol en PWA Campo (P0)

| Paso | Acción | Salvaguarda |
| --- | --- | --- |
| 1 | Cerrar turno portería | Sesión campo limpia lista visitantes |
| 2 | «Cambiar rol» → Staff | Re-auth PIN 4–6 dígitos |
| 3 | Shell staff: órdenes M11 | Sin botones de visitante |

### Jornada J5 — Consulta cartera (P1 demo)

- Solo **lectura**: saldo, últimos movimientos mock coherentes con conjunto demo.
- CTA «Pagar en línea» deshabilitado — «Próximamente».

### Jornada J6 — Vista Director (P0 slice)

- Portfolio → W-D1 ranking mora → drill-down sede → W-D2 PQRS vencidos.
- Solo lectura agregada; «Ir a admin de sede» con permiso.

### Matriz jornada × módulo × épica

| Jornada | Módulos | UX doc | Ingeniería |
| --- | --- | --- | --- |
| J1 Visitante | M3, M2 | UX-D2, UX-D6 | E1 |
| J2 PQRS | M5, M2 | UX-D3 | E1 |
| J3 Aviso | M6, M3 | UX-D4 | E1–E2 |
| J4 Rol Campo | M3, M11 | UX-D6 | E1, E5 |
| J5 Cartera | M8 | UX-D7 | E3 |
| J6 Director | M14, M5, M8 | UX-D5 | E0+ |

### Fuera de alcance J1–J6

- Pago PSE/tarjeta (M9 / E3).
- Votación asamblea (M10 / E6).
- Apertura puerta MQTT real en cada demo (M12 — video/sandbox).

---

## Parte B — Flujos producto extendidos (J7–J10)

### J7 — Residente paga cuota (Wompi + wallets)

```mermaid
sequenceDiagram
  participant R as App Residente
  participant API as GestiaPH API
  participant W as Wompi
  participant C as Cartera/Libro
  R->>API: GET estado de cuenta
  API-->>R: Saldo COP
  R->>API: POST PaymentIntent
  API->>W: Crear transacción
  W-->>R: URL / wallet sheet
  R->>W: Autoriza pago
  W->>API: Webhook APPROVED
  API->>C: Settlement + comprobante
  API-->>R: Push comprobante listo
```

### J8 — Visitante con credencial OEM

```mermaid
sequenceDiagram
  participant R as Residente
  participant API as API
  participant L as Lector OEM
  participant P as PWA Portería
  R->>API: Crear visita ventana horaria
  API->>L: Provision credencial temporal
  Note over L: Ingreso concedido
  L->>API: AccessEvent
  API->>P: Timeline tiempo real
```

**Riesgo (crítico):** el provisionamiento OEM puede ser asíncrono vía `SyncJob`.

### J9 — Contador cierra mes NIIF

```mermaid
flowchart LR
  A[Conciliar banco] --> B[Causación cuotas]
  B --> C[Emitir facturas DIAN]
  C --> D[Cierre periodo]
  D --> E[Generar paquete asamblea]
  E --> F[Revisión humano contador]
  F --> G[Publicar a copropietarios]
```

### J10 — Turno portería (operación completa)

```mermaid
flowchart TB
  start[Inicio turno Staff] --> scan[Marcación]
  scan --> minuta[Minuta vigilancia]
  minuta --> visit[Visitantes walk-in / QR]
  visit --> alert{Alarma puerta?}
  alert -->|Sí| task[Tarea mantenimiento]
  alert -->|No| end[Cierre turno]
  task --> end
```

### Matriz jornada × módulo × épica (J7–J10)

| Jornada | Módulos | Épica ing. | Gates |
| --- | --- | --- | --- |
| J7 Pago cuota | M8, M9 | E3 | G-PAY, G-FISC |
| J8 Visitante OEM | M3, M12 | E2 | G-HW-OEM, G-TENANT |
| J9 Cierre contable | M13, M10 (paquete) | E4, E6 | G-FISC, G-LEGAL-ASM |
| J10 Turno portería | M3, M4, M11 | E1, E5 | G-OPS |

### Pendientes documentales (CPO)

| Ítem | Estado | Owner |
| --- | --- | --- |
| Prototipos Figma / wireframes **J1–J6** | Pendiente | CPO |
| Cierre gate **G-SCOPE** tras revisión CEO de [posicionamento-soma](../product/posicionamento-soma-competidores.md) | Abierto | CPO + CEO |

## Historial

| Fecha | Cambio |
| --- | --- |
| 2026-12-07 | J1–J6 (CPO) + J7–J10 (CEO) reconciliados con catálogo M1–M14 |
| 2026-12-08 | Matriz J7–J10, pendientes Figma y G-SCOPE; copy es-CO en cabecera |