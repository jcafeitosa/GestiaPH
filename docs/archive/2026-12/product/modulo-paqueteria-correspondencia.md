---
title: Módulo M4 — Paquetería y correspondencia
status: accepted
locale_producto: es-CO
module_id: M4
department: DPT-02, DPT-07
profiles: P-ADM, P-COP, P-AUTO, P-CAM, P-OTR
owner_decision: CEO 2026-12-08 (complemento COO wave C)
---

# M4 — Paquetería y correspondencia

Registro de **paquetes, sobres y encomiendas** en portería con trazabilidad hasta entrega al destinatario (unidad, residente o administración).

## Objetivos

| Actor | Valor |
| --- | --- |
| Portería (P-CAM) | Escaneo/foto opcional, ubicación en bodega, alerta retiro |
| Residente (P-RES) | Push + código de retiro en app |
| Administrador | Inventario vencido, estadísticas, SLA recepción→entrega |

## Estados y reglas (COO wave C)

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

**SLA default (COO):** notificación ≤ 15 min desde `Recibido`; meta entrega **48 h** ([DB-A/DB-B](../../../archive/2026-12/programa/modelo-clientes-dashboards-integrados.md)).

## Flujo principal (es-CO)

1. **Ingreso** — portería registra: transportadora, tracking opcional, unidad destino, tamaño, foto opcional (**G-DPA-BIO**).
2. **Notificación** — push/in-app/email según política (M6 plantilla); WhatsApp solo vía integración transaccional habilitada.
3. **Retiro** — residente o autorizado; OTP o firma en pantalla; cierre con timestamp y `staff_id`.
4. **Vencimiento** — reglas por conjunto (días en bodega); escalamiento a administrador; **G-OPS-04** si > 72 h en bodega.

## Eventos dominio (código inglés)

- `ParcelReceived`, `ParcelNotified`, `ParcelDelivered`, `ParcelReturned`
- Idempotencia en notificaciones (no spam si re-scan).

## Integraciones

| Sistema | Uso |
| --- | --- |
| M1 | Unidad y residentes destino |
| M3 | Visitante puede retirar si visita activa + autorización; **timeline compartida** visita del día ↔ paquete (debate-coo R2) |
| M6 | Plantillas de aviso |
| App Campo | Flujo rápido ingreso/entrega offline-first con sync |

## KPIs (widgets W-A2, DB-B)

- Paquetes pendientes hoy / vencidos.
- Tiempo medio ingreso→entrega (7 días).

## Multi-tenant

Todo scoped `coproperty_id`; empresa administradora ve cola agregada por sede en DB-A.

## Competencia

Paridad Portea, Homyco, SIPHO — ver [cobertura-100-concorrentes](../../../product/cobertura-100-concorrentes.md) C-008.

## Límites

- No gestión de courier externo ni facturación logística.
- OCR de etiquetas: fase 2 (IA con human confirm).

## Referencias

- [Administrativo](../../../product/departamento-administrativo-operaciones.md)
- [Wireframes J3 portería](../../../archive/2026-12/programa/wireframes-texto-j1-j6.md)