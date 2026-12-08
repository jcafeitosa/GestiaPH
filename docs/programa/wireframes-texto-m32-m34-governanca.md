---
title: Wireframes texto — M32 rendición, M33 SAC, M34 compliance
status: draft
locale_producto: es-CO
---

# Wireframes texto — governança e serviço (M32–M34)

## W-M32-1 — Rendición periodo (DB-B `/admin`)

```
[Copropiedad: Torres del Parque]  [Periodo: 2026-Q3]  Estado: Pendiente consejo

Tabs: Resumen | Ingresos | Egresos | Conciliación | Anexos | Historial versiones

[Resumen]
  Semáforo conciliación: VERDE
  Botones: [Enviar a consejo] [Vista previa PDF] [Certificar contador →]

Panel checklist paquete:
  [x] Estados NIIF (M13)
  [x] Presupuesto vs real
  [ ] Extracto banco firmado (adjuntar)
  [x] Informe PQRS SLA

Sidebar: Comentarios consejo (vacío hasta envío)
```

## W-M32-2 — Portal transparencia (DB-E App Residente)

```
Transparencia · Torres del Parque

Card: Rendición 2026-Q2 (Aprobada asamblea 15-ago)
  Ver PDF resumen | Rubros de gasto (gráfico)

Card: Presupuesto 2026 (lectura)
Card: Licitaciones adjudicadas (3)
  - Fumigación Ago — Proveedor XYZ — $X (sin detalle contractual)

[Si nivel ampliado + Parte C aprobada]
Card: Prestación administradora 2026-Q2
  Honorarios periodo $X | Ver PDF | SLA operación (semáforo)

[Aviso] Datos personales y nómina no se publican según política consejo.
```

## W-M32-5 — Prestación administradora (DB-D `/consejo/transparencia-administradora`)

```
Prestación Empresa Admin XYZ · Periodo 2026-Q2
Estado: pendiente_consejo

Tab: Honorarios facturados | SLA portería/paquetería | Personal asignado
Tab: Resumen SAC-L1 (sin PII) | Contrato gestión (extracto)

[Declarar conflicto si admin es proveedor]
[Voto: Aprobar prestación] [Observar y devolver]

Histórico: 2026-Q1 aprobada 12-jun — PDF + hash M34
```

## W-M32-3 — Licitación matriz (DB-D `/consejo`)

```
Licitación #2026-014 — Mantenimiento ascensores
Cierre: 2026-12-20 17:00 | Estado: Evaluación

[Declarar conflicto interés] (obligatorio antes de puntuar)

Tabla comparativa (sobre abierto tras cierre):
  Proveedor | Precio | Plazo | Póliza | Puntaje | Evaluador
  AscenCo   | ...    | ...   | OK     | 87      | Pres.consejo

Voto: [Adjudicar AscenCo] [Declarar desierta] [Devolver a admin]
Audit: Sobre abierto por user@ — 2026-12-21 09:01
```

## W-M33-1 — SAC residente (DB-E)

```
Ayuda · Mi conjunto

FAQ: Pagos | Reservas | App
[¿No encontraste respuesta? Abrir ticket]

Ticket #8821 — Pago no reflejado
Estado: En proceso | SLA resolución: 18h restantes
Hilo: ... agente admin_ph ...

[Escalación] Solo lectura: «Tu ticket es del conjunto; contacto administradora externa vía admin PH»
```

## W-M33-2 — SAC plataforma (DB-A → escalado L0)

```
Portfolio · Administradora ABC — Ticket escalado desde Conjunto Norte #9902

Categoría: Wompi webhook / pago duplicado
Enlace read-only: PaymentIntent … (PII enmascarado)
[Responder a administradora] [Escalar ingeniería L0] [Cerrar con causa]
```

## W-M33-3 — Cola SAC-L0 (DB-0 `/platform`)

```
Soporte GestiaPH — Cola L0 (P1: 2)

Ticket #10021 SaaS factura incorrecta — Cliente L1: ABC Admin
SLA 1h: OK | Asignado: platform_support_01

Panel lateral: KB-0 artículo «Ajuste factura SaaS»
[Iniciar sesión soporte auditada en tenant] (solo superadmin + motivo)
```

## W-M34-1 — Semáforo compliance (DB-B)

```
Cumplimiento — Torres del Parque
Global: 78% (12 ítems vencidos)

LEY675-GOV ██████░░ 75%
HABEAS-1581 ████████ 100%
DIAN-OPS ████░░░░ 50%  → [Ir a cola FE M13]
CONTRATACION ███████░ 90%

Próximo vencimiento: Control extintores — 3 días (M21 enlace)
```

## W-M34-2 — Declaración conflicto (modal DB-D)

```
Antes de votar adjudicación #2026-014

¿Tiene relación con algún oferente? (Sí/No)
Si Sí: [parentesco | proveedor | otro] + descripción
[Abstenerse y registrar] — no podrá puntuar matriz
```

---

## Parte B — Paridad licitación y transparencia (GAP-C04 doc)

**Objetivo:** contrastar copy **licitación / transparencia** de competidores (landing **L**, re-auditoría 2026-12-08) con pantallas GestiaPH **M32** antes de prometer GA.

| Competidor | Promesa pública | Pantalla GestiaPH | Estado producto |
| --- | --- | --- | --- |
| **Propi** / **Vecindapp** | «Transparencia», licitación en HTML | W-M32-2 portal + W-M32-3 licit | **DOC** wireframe; **ENT** workflow adjudicación |
| **Portea** | Marketplace + licit + reloj (landing) | W-M32-3; M27–M30; M39 | M27–M30 doc; licit ENT como Propi |
| **Edifito** | PH «transparente» multi-país | W-M32-2 niveles [matriz portal](../product/matriz-portal-transparencia-m32.md) | **DOC** matriz R32 |
| **Gestor PH** | Asambleas / gobierno | W-M32-1 → M10 acta | Parcial; asamblea ≠ portal anual completo |
| **PH Fácil** | Informes + firma documentos | W-M32-2 + M36 | ENT firma G-LEGAL-ESIGN |

**Mensaje ventas (es-CO, hasta gate M32 ENT):** «Rendición y portal de transparencia en hoja de ruta documentada; licitación con sobre y auditoría como en W-M32-3 — validar piloto con su consejo.»

## W-M32-4 — Flujo licitación vs «solo PDF» (demo checklist)

```
Admin crea licitación #2026-0XX
  → Publica pliego (estado: recepción_ofertas)
  → Cierre automático + sobre sellado (audit)
  → Consejo: W-M32-3 (conflicto + matriz + voto)
  → Adjudicación → enlace contrato M24 / orden M11

Si competidor solo ofrece «subir 3 cotizaciones PDF»:
  marcar en matriz-demo eje T = D parcial, no full workflow.
```

---

---
title: Wireframes texto — M32 rendición, M33 SAC, M34 compliance
status: draft
locale_producto: es-CO
---

# Wireframes texto — governança e serviço (M32–M34)

## W-M32-1 — Rendición periodo (DB-B `/admin`)

```
[Copropiedad: Torres del Parque]  [Periodo: 2026-Q3]  Estado: Pendiente consejo

Tabs: Resumen | Ingresos | Egresos | Conciliación | Anexos | Historial versiones

[Resumen]
  Semáforo conciliación: VERDE
  Botones: [Enviar a consejo] [Vista previa PDF] [Certificar contador →]

Panel checklist paquete:
  [x] Estados NIIF (M13)
  [x] Presupuesto vs real
  [ ] Extracto banco firmado (adjuntar)
  [x] Informe PQRS SLA

Sidebar: Comentarios consejo (vacío hasta envío)
```

## W-M32-2 — Portal transparencia (DB-E App Residente)

```
Transparencia · Torres del Parque

Card: Rendición 2026-Q2 (Aprobada asamblea 15-ago)
  Ver PDF resumen | Rubros de gasto (gráfico)

Card: Presupuesto 2026 (lectura)
Card: Licitaciones adjudicadas (3)
  - Fumigación Ago — Proveedor XYZ — $X (sin detalle contractual)

[Aviso] Datos personales y nómina no se publican según política consejo.
```

## W-M32-3 — Licitación matriz (DB-D `/consejo`)

```
Licitación #2026-014 — Mantenimiento ascensores
Cierre: 2026-12-20 17:00 | Estado: Evaluación

[Declarar conflicto interés] (obligatorio antes de puntuar)

Tabla comparativa (sobre abierto tras cierre):
  Proveedor | Precio | Plazo | Póliza | Puntaje | Evaluador
  AscenCo   | ...    | ...   | OK     | 87      | Pres.consejo

Voto: [Adjudicar AscenCo] [Declarar desierta] [Devolver a admin]
Audit: Sobre abierto por user@ — 2026-12-21 09:01
```

## W-M33-1 — SAC residente (DB-E)

```
Ayuda · Mi conjunto

FAQ: Pagos | Reservas | App
[¿No encontraste respuesta? Abrir ticket]

Ticket #8821 — Pago no reflejado
Estado: En proceso | SLA resolución: 18h restantes
Hilo: ... agente admin_ph ...

[Escalación] Solo lectura: «Tu ticket es del conjunto; contacto administradora externa vía admin PH»
```

## W-M33-2 — SAC plataforma (DB-A → escalado L0)

```
Portfolio · Administradora ABC — Ticket escalado desde Conjunto Norte #9902

Categoría: Wompi webhook / pago duplicado
Enlace read-only: PaymentIntent … (PII enmascarado)
[Responder a administradora] [Escalar ingeniería L0] [Cerrar con causa]
```

## W-M33-3 — Cola SAC-L0 (DB-0 `/platform`)

```
Soporte GestiaPH — Cola L0 (P1: 2)

Ticket #10021 SaaS factura incorrecta — Cliente L1: ABC Admin
SLA 1h: OK | Asignado: platform_support_01

Panel lateral: KB-0 artículo «Ajuste factura SaaS»
[Iniciar sesión soporte auditada en tenant] (solo superadmin + motivo)
```

## W-M34-1 — Semáforo compliance (DB-B)

```
Cumplimiento — Torres del Parque
Global: 78% (12 ítems vencidos)

LEY675-GOV ██████░░ 75%
HABEAS-1581 ████████ 100%
DIAN-OPS ████░░░░ 50%  → [Ir a cola FE M13]
CONTRATACION ███████░ 90%

Próximo vencimiento: Control extintores — 3 días (M21 enlace)
```

## W-M34-2 — Declaración conflicto (modal DB-D)

```
Antes de votar adjudicación #2026-014

¿Tiene relación con algún oferente? (Sí/No)
Si Sí: [parentesco | proveedor | otro] + descripción
[Abstenerse y registrar] — no podrá puntuar matriz
```