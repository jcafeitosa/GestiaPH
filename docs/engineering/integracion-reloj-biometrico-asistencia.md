---
title: Ingeniería — Reloj biométrico y asistencia (M39)
status: draft
parent: docs/product/modulo-control-asistencia-ponto-colombia.md
last_updated: 2026-12-08
references:
  - integracion-hardware-acceso.md
  - adr/ADR-004-access-oem-adapters.md
  - adr/ADR-007-colombian-labor-time-engine.md
---

# Integración reloj checador ↔ M39

Extiende [integracion-hardware-acceso.md](integracion-hardware-acceso.md) para eventos de **asistencia** (`attendanceEvents: true` en capabilities).

## Principios

1. **Un canal de eventos, dos consumidores opcionales:** `AccessEvent` (portería/M12) y `TimeEntry` (M39) desde el mismo payload normalizado.
2. **Mapeo explícito** `device_user_id` → `staff_id` (`DeviceStaffMapping`); nunca inferir solo por nombre.
3. **Idempotencia** `(coproperty_id, device_id, vendor_event_id)`.
4. **Edge INT-EDGE** cuando VLAN cerrada — mismo agente que acceso.

## Tópicos MQTT (extensión)

```text
gestiaph/{coproperty_id}/attendance/event/{device_id}
gestiaph/{coproperty_id}/attendance/sync/{device_id}
gestiaph/{coproperty_id}/attendance/health/{device_id}
```

ACL **INT-MQTT:** agente solo publica bajo su `coproperty_id`.

## Contrato canónico (normalizado)

```typescript
type CanonicalAttendanceEvent = {
  vendor: "zkteco" | "hikvision" | "dahua";
  deviceId: string;
  vendorEventId: string;
  copropertyId: string;
  deviceUserId: string;
  eventType: "clock_in" | "clock_out" | "break_start" | "break_end" | "unknown";
  occurredAt: string; // ISO-8601 America/Bogota
  verifyMode: "fingerprint" | "face" | "card" | "pin" | "qr" | "other";
  rawTrust: "device_attested" | "push_unsigned";
};
```

Pipeline:

```mermaid
sequenceDiagram
  participant Dev as Reloj OEM
  participant Edge as INT-EDGE Agent
  participant API as GestiaPH API
  participant M39 as Attendance domain
  participant M12 as Access domain
  Dev->>Edge: PUSH / ISAPI event
  Edge->>API: mTLS webhook o MQTT
  API->>API: dedupe vendor_event_id
  API->>M39: TimeEntry if mapping exists
  API->>M12: AccessEvent if door_id linked
```

## Adaptadores por OEM

### ZKTeco (H1)

- Fuente: **PUSH SDK** / ZKBio Time — `ATTLOG` o equivalente.
- Campos típicos: `Pin`, `DateTime`, `Status` (check-in/out), `VerifyMode`.
- Mapear `Status` vendor → `eventType` canónico (tabla por firmware en matriz interna).
- Sincronización usuarios: job nocturno `DeviceStaffMapping` + comando push de huella **solo** tras **G-DPA-BIO-STAFF**.

### Hikvision (H1)

- **ISAPI** event stream / `AcsEvent` con `major/minor` codes.
- Filtrar sub-eventos de acceso vs asistencia según `doorId` / modo terminal.
- Usuario integración con permisos ACS mínimos.

### Dahua (H2)

- Patrón similar Hikvision; adaptador separado; sin SLA paridad H1.

## API routes (futuro gate 4)

| Método | Ruta | Uso |
| --- | --- | --- |
| `GET` | `/v1/coproperties/:id/attendance/devices` | Inventario relojes |
| `POST` | `/v1/attendance/devices/:id/mappings` | CRUD mapping staff |
| `POST` | `/v1/attendance/sync/trigger` | Pull/PUSH sync |
| `GET` | `/v1/attendance/time-entries` | Timeline |
| `POST` | `/v1/webhooks/attendance/:vendor` | Ingesta cloud |
| `POST` | `/v1/attendance/periods/:id/close` | Cierre periodo |

Webhook security: HMAC shared secret per `coproperty_id` + IP allowlist.

## Modo dispositivo dual (acceso + asistencia)

| Config `device_mode` | Comportamiento |
| --- | --- |
| `access_only` | Solo M12 |
| `attendance_only` | Solo M39 |
| `dual` | Ambos dominios; `door_id` opcional en access leg |

UI es-CO: *Modo del equipo: Solo acceso · Solo asistencia · Acceso y asistencia*.

## Fallos y degradación

| Escenario | UX es-CO | Ops |
| --- | --- | --- |
| Reloj offline | «Reloj desconectado — use QR portería» | Alerta MQTT health |
| Sin mapping | Evento en cola `unmapped_staff` | Admin asigna PIN |
| Duplicado | Silencioso (idempotencia) | Métrica dup_rate |
| Clock skew | Rechazo si \|Δ\| &gt; 5 min vs NTP | Sync NTP en VLAN |

## Pruebas (lab G-HW-OEM)

- Fixture HTTP/MQTT por OEM con `vendor_event_id` fijo → un solo `TimeEntry`.
- E2E: huella staff → entrada en UI &lt; 5 s.
- Pentest: tenant A no lee tópico B.

## Código (futuro)

| Ruta | Rol |
| --- | --- |
| `apps/api/src/attendance/` | Dominio M39 |
| `apps/api/src/attendance/ingest/` | Webhooks |
| `apps/api/src/access/adapters/*/attendance.ts` | Leg opcional por OEM |

Hoy: **diseño solamente** hasta gate item 4 CEO.

## Referencias

- [M39 producto](../product/modulo-control-asistencia-ponto-colombia.md)
- [ADR-007](../architecture/adr/ADR-007-colombian-labor-time-engine.md)
- [Acta lab H1](../archive/2026-12/programa/acta-lab-h1-hardware.md)