---
title: Wireframes textuales — M31 traspaso administradora (es-CO)
status: accepted
locale_producto: es-CO
owner_decision: CEO 2026-12-08
modules: M31
gates: G-MIGRATION-ADMIN, G-LEGAL-OPS, G-FISC
profiles: P-ADM, P-COP, P-AUTO, P-CON
jornada: J16
---

# Wireframes en texto — cambio de administradora (sin Figma)

Pantallas mínimas para [M31](../../product/modulo-cambio-administradora.md). **UI es-CO**; código inglés. Sin `apps/` hasta gate item 4.

Jornada **J16**: [jornadas-usuario.md](jornadas-usuario.md).

---

## Convenciones

- **Tres bandejas de consentimiento:** saliente · entrante · conjunto (siempre visibles en detalle del traspaso).
- Estados UI alineados al spec: `borrador` → `pendiente_*` → `programado` → `en_migración` → `completado`.
- Durante `en_migración`: banner global + solo lectura (excepto contador de transición si acta lo designa).

---

## W-M31-1 — Copropiedad `/admin` — Asistente «Cambio de administradora»

**Entrada:** menú **Configuración** · **Gobierno** (DPT-12) · card **Cambiar empresa administradora**.

- Step 1 **Contexto**
  - Texto: explica tres partes + que `coproperty_id` no cambia para residentes.
  - Admin actual (razón social, NIT) · selector admin entrante (buscar M28 o invitar por correo corporativo).
  - CTA **Continuar** (disabled si falta entrante).

- Step 2 **Acta y plazos**
  - Upload **acta** PDF (obligatorio salvo política «plantilla + checklist abogado»).
  - Date picker **fecha de corte** (mín. +N días hábiles configurable).
  - Designación **contador de transición** (P-CON existente o invitado).
  - Checkbox: «Ratifico decisión del consejo / asamblea».

- Step 3 **Resumen antes de enviar**
  - Lista paquetes a migrar (chips M1, M8, M13…) — enlace «ver detalle» → modal tabla spec § migración.
  - Tres tarjetas estado: Conjunto **listo** · Saliente **pendiente** · Entrante **pendiente**.
  - CTA **Enviar solicitudes de consentimiento**.

---

## W-M31-2 — Copropiedad — Detalle traspaso (seguimiento)

- Header: nombre conjunto · pill estado (`pendiente_saliente`, etc.).
- Timeline vertical: creado → consentimientos → programado → migración → completado.
- Panel **Bandejas**
  - Fila saliente: usuario, fecha, versión términos, **Aceptado / Rechazado / Esperando**.
  - Fila entrante: idem.
  - Fila conjunto: idem (confirma acta).
- Bloque **Mantenimiento:** visible solo en `en_migración` (hora inicio, ETA).
- Acciones: **Cancelar solicitud** (si no `completado`) · **Descargar comprobante** (post `completado`).

---

## W-M31-3 — Administradora saliente `/director` — Centro traspasos (cola saliente)

**Entrada:** DB-A → **Traspasos** · tab **Salientes**.

- Tabla: conjunto, ciudad, fecha corte propuesta, estado proceso, SLA días.
- Fila CTA **Abrir**.

### W-M31-3a — Modal / página consentimiento saliente

- Checklist es-CO (spec § consentimiento saliente): entrega información, revocación acceso, export opcional post-corte.
- Toggle **Solicitar export legal** (ZIP read-only 90 d).
- Versión términos + scroll obligatorio.
- CTAs **Aceptar traspaso** | **Rechazar** (motivo obligatorio).

---

## W-M31-4 — Administradora entrante `/director` — Invitaciones entrante

**Entrada:** DB-A → **Traspasos** · tab **Entrantes**.

- Tarjetas invitación: conjunto, unidades, cartera resumen (solo agregados pre-consentimiento).
- CTA **Vista previa de recepción** → W-M31-4a.

### W-M31-4a — Preview «lo que recibirán»

- Secciones colapsables: Directorio M1 · Cartera M8 · Contabilidad período · PQRS abiertos · Dispositivos M12 (count).
- Alertas: período contable abierto, pagos Wompi en vuelo, expedientes M22.
- Checkbox: acepto recepción datos + plan capacitación.
- CTA **Aceptar traspaso** | **Rechazar**.

**Origen alternativo:** desde ficha M28 → **Invitar a traspaso** (pre-llena entrante) — redirige a W-M31-1 step 2 en conjunto.

---

## W-M31-5 — Contador P-CON — Corte (DB-C)

- Contexto: traspaso #ID · conjunto · fecha corte.
- Checklist **G-FISC**: bloqueo asientos · balance apertura · cartera en tránsito.
- Acciones: **Marcar período listo** · comentario a ambas admins.
- Modo lectura durante `en_migración`; notificación push/email al `completado`.

---

## W-M31-6 — Estado `en_migración` (todas las shells L2)

- Full-width banner amarillo: «Estamos transfiriendo la administración de este conjunto. Operaciones limitadas.»
- Menús write deshabilitados (icono candado); lectura cartera M8 permitida en app residente (DB-E) — mensaje es-CO en home.

---

## W-M31-7 — Post `completado`

- Admin entrante: toast + redirect a **DB-B home** del conjunto (context switch).
- Admin saliente: conjunto desaparece de portfolio activo; aparece en **Histórico traspasos** con enlace export si solicitó.
- Copropiedad: PDF **acta digital GestiaPH** (log consentimientos + duración job — no sustituye acta legal externa).

---

## Matriz pantalla × shell

| ID | DB-A L1 | DB-B L2 | DB-C | DB-D |
| --- | --- | --- | --- | --- |
| W-M31-1 Asistente inicio | — | **●** | — | ◐ fase 2 |
| W-M31-2 Seguimiento | ◐ | **●** | ◐ | ◐ |
| W-M31-3 Saliente | **●** | — | — | — |
| W-M31-4 Entrante | **●** | — | — | — |
| W-M31-5 Corte | — | — | **●** | — |
| W-M31-6 Mantenimiento | ◐ | **●** | ◐ | ◐ |
| W-M31-7 Cierre | **●** | **●** | ◐ | — |

## Referencias

- [modulo-cambio-administradora.md](../../product/modulo-cambio-administradora.md)
- [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md) (fila M31)
- [modulo-directorio-administradoras-licenciadas.md](../../product/modulo-directorio-administradoras-licenciadas.md)

---

---
title: Wireframes texto — M31 traspaso administradora
status: draft
locale_producto: es-CO
---

# Wireframes (texto) — M31 traspaso

## 1. Inicio caso M31

- Título: «Cambio de administradora — {nombre copropiedad}»
- Campos: administradora saliente, entrante (búsqueda M28 o manual), fecha T0 propuesta
- Banner: «Se requieren tres consentimientos para continuar»

## 2. Panel consentimiento tripartito

- Tarjeta Conjunto: estado, subir acta, fecha quórum
- Tarjeta Saliente: checkbox responsable legal + firma electrónica
- Tarjeta Entrante: aceptación orden de servicio
- CTA deshabilitado hasta triple OK

## 3. Checklist migración

- Lista 7 ítems (ver módulo M31) con owner y fecha
- Export saliente: botón «Generar paquete» (solo lectura tras corte)

## 4. Corte fiscal

- Selector período, confirmación CFO (rol externo o ticket)
- Mensaje es-CO: «Después del corte no se editan movimientos anteriores a T0»

## 5. Wompi

- Estado comercio, titular NIT, prueba cobro
- Toggle mantenimiento cobros en línea

## 6. Go-live RLS

- Resumen: nuevo `management_company_id`, usuarios revocados saliente
- Confirmación: «Activar administradora entrante» + plan rollback 24h