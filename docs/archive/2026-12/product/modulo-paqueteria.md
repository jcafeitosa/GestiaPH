---
title: Módulo — Paquetería y correspondencia (M4)
status: accepted
source_of_truth: main
locale_producto: es-CO
module_id: M4
last_updated: 2026-12-08
references:
  - mercado-inicial-colombia.md
  - modulo-control-acceso-hardware.md
  - glossario-es-co.md
---

# Paquetería (M4)

Recepción, custodia, notificación y entrega de **correspondencia y paquetes** en portería. Superficie: **PWA Campo** (portería) + consulta residente (PWA).

## Alcance

| In scope | Out of scope (fase inicial) |
| --- | --- |
| Registro entrada con foto/evidencia opcional | Integración courier nacional (API transportadora) |
| Notificación push/email/WhatsApp (si habilitado) | Casillero inteligente OEM (fase hardware) |
| Estado: recibido · notificado · entregado · devuelto | Retención legal aduanera |
| Vinculación unidad / residente destinatario | Cobro contra entrega (Cartera M8) |
| Bodega portería: ubicación estante | |

## Estados y reglas

```mermaid
stateDiagram-v2
  [*] --> Recibido
  Recibido --> Notificado: notificar destinatario
  Notificado --> Entregado: firma o OTP
  Notificado --> Devuelto: plazo vencido / rechazo
  Entregado --> [*]
  Devuelto --> [*]
```

| Campo | Obligatorio | Notas |
| --- | --- | --- |
| `unit_id` o destinatario libre | Sí | Si desconocido: «Sin identificar» + búsqueda |
| `carrier_label` | No | Courier, mensajería interna, sobre mano |
| `storage_location` | Recomendado | Estante/casillero es-CO en UI |
| `received_by_staff_id` | Sí | Turno portería |
| `delivered_to_person` | En entrega | Nombre quien recibe; opcional documento |

**SLA default (COO):** notificación ≤ 15 min desde `Recibido`; meta entrega 48 h ([DB-A/DB-B](../../../archive/2026-12/programa/modelo-clientes-dashboards-integrados.md)).

## Pantallas (es-CO)

### Portería

1. **Recibir paquete** — escanear código unidad o buscar residente; captura foto.
2. **Pendientes de entrega** — lista por antigüedad; filtro «más de 72 h».
3. **Entregar** — confirmación OTP residente o firma en pantalla.
4. **Historial día** — auditoría turno.

### Residente

1. **Mis paquetes** — estado + «Recoger en portería».
2. Push: «Llegó un paquete a tu unidad».

## Integraciones

| Sistema | Uso |
| --- | --- |
| M3 Portería | Mismo `staff_id`, turno y bitácora |
| M6 Comunicaciones | Aviso masivo si cierre bodega o horario especial |
| M12 MQTT (opc.) | Sensor casillero → auto `Recibido` |

## Eventos dominio (código inglés)

- `ParcelReceived`, `ParcelNotified`, `ParcelDelivered`, `ParcelReturned`
- Idempotencia en notificaciones (no spam si re-scan).

## Criterios de acepte (documentación — épica E1 ext.)

1. Portería registra paquete vinculado a unidad en ≤ 4 taps.
2. Residente ve estado en PWA sin llamar a portería.
3. Reporte admin: paquetes > 72 h pendientes.
4. Bitácora: quién recibió y quién entregó.

## Matriz completude

Estado documental: **Completo** tras debate COO 2026-12-08 (antes: stub en catálogo solo).