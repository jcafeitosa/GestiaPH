---
title: Módulo — Comunicaciones al conjunto (M6)
status: accepted
source_of_truth: main
locale_producto: es-CO
module_id: M6
last_updated: 2026-12-08
references:
  - mercado-inicial-colombia.md
  - modulo-paqueteria.md
---

# Comunicaciones (M6)

Avisos **oficiales** del administrador PH hacia copropietarios y residentes. Canales: in-app, email, push; WhatsApp/SMS cuando exista integración.

## Tipos de aviso

| Tipo (es-CO) | Uso | Origen típico |
| --- | --- | --- |
| **Informativo** | Horarios, mantenimiento programado | Admin PH |
| **Urgente** | Falla ascensor, corte agua | Admin / OT M11 |
| **Convocatoria** | Asamblea (enlace M10) | Admin PH |
| **Operativo portería** | Cierre temporal acceso peatonal | Portería + aprobación admin |

**No es:** chat libre residente↔residente (fuera de MVP); PQRS (M5).

## Flujo publicación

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

## Audiencia

| Selector | Descripción |
| --- | --- |
| Todo el conjunto | Todos los usuarios con unidad en `coproperty_id` |
| Torres / zonas | Subconjunto unidades |
| Solo copropietarios | Excluye visitantes |
| Personal | Colaboradores (ej. cambio turno) |

DB-B: **plantilla** empresa → instanciar por conjunto con edición local.

## Campos

- Título, cuerpo (rich text limitado), adjuntos PDF/imagen.
- `published_at`, `expires_at` opcional.
- `requires_ack` opcional (lectura confirmada para urgentes).
- Trazabilidad: autor `user_id`, no editar sin versión nueva (auditoría).

## Disparadores automáticos (operación COO)

| Evento | Aviso sugerido |
| --- | --- |
| OT crítica cerrada | «Servicio restablecido: [zona]» |
| Paquetería — horario especial | M6 manual desde plantilla |
| Reserva — cancelación masiva zona | Admin confirma antes de enviar |

## Integración M3/M4

Jornada demo **J4**: aviso tras evento portería ([jornadas-usuario.md](../../../archive/2026-12/programa/jornadas-usuario.md)). El aviso puede **prefijarse** desde plantilla con datos de incidente (sin exponer PII del visitante).

## Criterios de acepte

1. Admin publica aviso a todo el conjunto; residente lo ve en feed ≤ 1 min (in-app).
2. Urgente con push opt-out respetado excepto `emergency_override` policy conjunto.
3. Historial de avisos 12 meses consultable admin.
4. DB-B: replicar plantilla a 2+ conjuntos sin duplicar IDs.

## Matriz completude

Estado: **Completo** (2026-12-08); antes **Parcial** (solo fila catálogo + mercado).