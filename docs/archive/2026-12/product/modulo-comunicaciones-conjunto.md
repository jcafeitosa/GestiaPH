---
title: Módulo M6 — Comunicaciones oficiales del conjunto
status: accepted
locale_producto: es-CO
module_id: M6
department: DPT-02, DPT-11
profiles: P-ADM, P-COP, P-AUTO, P-RES, P-OTR
owner_decision: CEO 2026-12-08 (complemento COO wave C)
---

# M6 — Comunicaciones

Canal oficial administración → comunidad: **circulares, avisos, emergencias, plantillas** y métricas de lectura.

## Capas de mensaje

| Tipo | Canal | Ejemplo |
| --- | --- | --- |
| Informativo | Push + bandeja app + email opcional | Corte de agua |
| Urgente | Push prioritario + SMS fallback | Falla ascensor |
| **Crisis** | Modo `crisis` — ver [playbook](../../../ops/playbook-comunicacion-crisis-ph.md) GAP-23 | Incendio, evacuación |
| Asamblea | M10 enlace + M6 aviso | Convocatoria |
| Patrocinio | M29 inventario **solo si G-ADS** | Banner etiquetado |

## Audiencia

- Filtros: torre, unidad, copropietario vs arrendatario, empleados (M11).
- Empresa administradora: plantillas reutilizables multi-sede (P-ADM).

## Flujo publicación (COO)

```mermaid
sequenceDiagram
  participant A as Admin PH
  participant API as API
  participant O as Outbox
  participant C as Canales
  A->>API: Crear aviso + audiencia
  API->>O: Encolar envío
  O->>C: Push / email / in-app
  C->>A: Métrica entregado/leído
```

## Disparadores automáticos (operación)

| Evento | Aviso sugerido |
| --- | --- |
| OT crítica cerrada | «Servicio restablecido: [zona]» |
| Paquetería — horario especial | M6 manual desde plantilla |
| Reserva — cancelación masiva zona | Admin confirma antes de enviar |

## Trazabilidad

- `read_at` por usuario/unidad cuando app lo permita.
- `requires_ack` opcional en urgentes; versionado sin editar histórico (auditoría).
- Export CSV para actas / PQRS M5.

## IA (M19)

- Borrador de circular con grounding en reglamento (RAG tenant); **publicación humana obligatoria**.

## Límites

- No reemplaza WhatsApp personal; canal institucional vía **Baileys** (sesión por conjunto) — [integracion-comunicaciones-whatsapp.md](../../../engineering/integracion-comunicaciones-whatsapp.md), ADR-010.
- Entrega de mensajes (outbox, preferencias, horário, reintentos) es plataforma transversal: [ADR-020](../../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) y [especificación](../../../engineering/plataforma-comunicaciones-notificaciones-eventos.md).

## Referencias

- [Administrativo](../../../product/departamento-administrativo-operaciones.md)
- [Medios M20](modulo-medios-indoor.md) — contenido signage distinto de push M6