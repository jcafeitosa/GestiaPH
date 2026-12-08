---
title: Ingeniería — Integración hardware control de acceso
status: draft
parent: docs/product/modulo-control-acceso-hardware.md
last_updated: 2026-12-08
references:
  - docs/programa/debates/debate-cso-detalle-es-co.md
  - docs/architecture/adr/ADR-004-access-oem-adapters.md
  - docs/programa/acta-lab-h1-hardware.md
---

# Integración hardware (ZKTeco, Hikvision, Dahua, HID, Suprema)

Producto: [modulo-control-acceso-hardware.md](../product/modulo-control-acceso-hardware.md).  
**M21** operación seguridad: [modulo-seguridad-conjunto.md](../product/modulo-seguridad-conjunto.md). Catálogo **M12** IoT/MQTT en M1–M14.

## Principios

1. **Modelo canónico en inglés** en código (`Device`, `Door`, `AccessCredential`, `AccessEvent`, `SyncJob`) — UI en es-CO.
2. **Adaptador por fabricante** (`VendorAdapter`); sin lógica de portería en el adaptador.
3. **Idempotencia** — colas de sincronización con reintentos; deduplicación de eventos por `(device_id, vendor_event_id)`.
4. **Edge cuando sea obligatorio** — VLAN cerrada habitual en CO; agente **INT-M25** + MQTT **INT-M26** (namespace integraciones main; no confundir con wireframes ops COO M25–M26).

## Matriz OEM — certificado vs best effort

Nivel comercial **Soportado GestiaPH** requiere acta lab + piloto; **best effort** = documentación y soporte L2 sin SLA de paridad.

| OEM | Nivel programa | Fase adaptador | Escritura visitante/apertura | Edge típico | Lab / acta | Copy comercial |
| --- | --- | --- | --- | --- | --- | --- |
| **ZKTeco** | **Certificado** (ref. #1) | H1 | Tras G-HW-OEM | Agente **INT-M25** frecuente | [acta-lab-h1](../programa/acta-lab-h1-hardware.md) obligatoria | «Soportado» solo post-acta |
| **Hikvision** | **Certificado** (ref. #2) | H1 | Tras G-HW-OEM | Agente + ISAPI | acta-lab H1 | idem |
| **Dahua** | Best effort | H2 | No en GA inicial | Agente | Reutiliza patrones H1 | «En desarrollo» |
| **Suprema** (BioStar 2) | Best effort | H3 | BioStar on-prem | Servidor cliente | Proyecto | «Por proyecto» |
| **HID Global** | Best effort | H4 | Integrador físico OSDP | VertX/partner | Proyecto enterprise | «Por proyecto» |

**Regla CSO/Integrações:** materiales públicos solo listan **certificado** con modelo y firmware de la matriz interna versionada; demás marcas en roadmap sin paridad H1.

### Capacidades por nivel (resumen)

| Capacidad | Certificado H1 | Best effort |
| --- | --- | --- |
| Ingesta eventos tiempo real | Sí (meta &lt; 5 s UI) | Best effort sin SLA |
| Alta visitante / QR | Sí tras gate | Experimental |
| Apertura remota auditada | Sí tras gate | Bajo demanda |
| Anti-passback / LPR | Según firmware en matriz | No prometido |
| Soporte L1 GestiaPH | Runbook + KB | Escalación integrador |

## Gates G-HW-OEM (checklist documental)

Gate único en [critico-consolidado.md](../programa/critico-consolidado.md). CSO no añade gate nuevo; extiende criterios operativos:

| # | Criterio | Evidencia | Owner |
| --- | --- | --- | --- |
| G-HW-1 | **Un OEM referencia** en producción (ZKTeco *o* Hikvision) | Acta lab firmada + piloto conjunto | Integrações + CSO |
| G-HW-2 | Matriz firmware/modelo publicada | Esta sección + changelog | CSO + CTO |
| G-HW-3 | **mTLS** o cert por edge; ACL **deny-by-default** (**INT-M26**) | ADR-004 + plantilla ACL (ADR-001 sin cambios CSO) | CTO |
| G-HW-4 | Pentest lógico: tenant A no subscribe B | Informe interno | CTO |
| G-HW-5 | Runbook apertura remota + revocación &lt; 60 s visitante | [modulo-seguridad](../product/modulo-seguridad-conjunto.md) | CSO + Ops |
| G-HW-6 | Sin credenciales factory en lab/prod | Checklist acta lab | Integrações |
| G-HW-7 | Comercial sin «5 OEM listos» | [debate-cso-detalle](../programa/debates/debate-cso-detalle-es-co.md) R3 | CMO |

**NO-GO GA E2 escritura** hasta G-HW-1 … G-HW-4 cumplidos (debate Crítico R5).

## Documentación oficial (consultar latest antes de implementar)

Registro también en [stack-catalog.md](stack-catalog.md).

| Fabricante | Entrada técnica | Capacidades típicas |
| --- | --- | --- |
| **ZKTeco** | [PUSH SDK / plataforma](https://www.zkteco.com/en/API) · documentación de dispositivo según serie | Usuarios, huella, facial, eventos push HTTP |
| **Hikvision** | [ISAPI / Open Capabilities](https://www.hikvision.com/en/support/download/sdk/) | Control de acceso, facial, tarjetas, eventos alarm |
| **Dahua** | [SDK / API centro de descargas](https://www.dahuasecurity.com/support/downloadCenter) | Perfiles similares a Hikvision en ACS |
| **HID Global** | [Access control software / OSDP](https://www.hidglobal.com/solutions/access-control-software) | Lectores, VertX/INOM, mobile ID (según SKU) |
| **Suprema** | [BioStar 2 / herramientas desarrollo](https://www.supremainc.com/en/support/development-tools.asp) | API REST BioStar, usuarios, dispositivos |

> Modelos y firmware concretos se validan por **matriz de compatibilidad** interna (no en este doc); cada adaptador declara `supported_models[]` y `capabilities[]`.

## Capabilities flags (normalización)

```typescript
// illustrative — implement in apps/api when H1 starts
type VendorCapabilities = {
  card: boolean;
  pin: boolean;
  fingerprint: boolean;
  face: boolean;
  qrVisitor: boolean;
  remoteUnlock: boolean;
  antiPassback: boolean;
  lpr: boolean;
  attendanceEvents: boolean;
};
```

Cuando `attendanceEvents: true`, el adaptador publica también en el pipeline **M39** — ver [integracion-reloj-biometrico-asistencia.md](integracion-reloj-biometrico-asistencia.md) (tópicos `gestiaph/{coproperty_id}/attendance/...`).

## Topología de despliegue

| Modo | Cuándo | Componentes |
| --- | --- | --- |
| **Cloud-direct** | API del fabricante o dispositivo con HTTPS/TLS en DMZ | API GestiaPH → adaptador → IP pública/DNS |
| **Edge agent (INT-M25)** | VLAN cerrada (habitual en CO) | `gestiaph-access-agent` + Mosquitto local o cloud; adaptadores en el agente |
| **Híbrido** | Varios edificios administradora | Un agente por `coproperty_id` o por red física |

MQTT del stack: broker en [compose.yaml](../../compose.yaml); tópicos sugeridos:

```text
gestiaph/{coproperty_id}/access/event/{device_id}
gestiaph/{coproperty_id}/access/command/{door_id}
gestiaph/{coproperty_id}/access/health/{device_id}
gestiaph/{coproperty_id}/security/alarm/{device_id}
```

ACL MQTT (**INT-M26**): credencial por agente; **nunca** `allow_anonymous` en producción (dev actual es solo scaffold). Política broker multi-tenant: **ADR-001** (CTO).

## Contrato API interno (GestiaPH)

Rutas previstas (prefijo bajo evolución Elysia):

| Método | Ruta | Uso |
| --- | --- | --- |
| `GET` | `/v1/coproperties/:id/access/devices` | Inventario |
| `POST` | `/v1/access/sync/trigger` | Forzar cola |
| `POST` | `/v1/access/visitors/:id/provision` | Credencial temporal |
| `POST` | `/v1/access/doors/:id/unlock` | Apertura remota auditada |
| `GET` | `/v1/access/events` | Timeline filtrable |
| `POST` | `/v1/webhooks/access/:vendor` | Push ZKTeco/Hik/etc. (según vendor) |

Webhooks públicos: firma HMAC o IP allowlist + mTLS donde el fabricante lo permita.

## Adaptadores — notas de implementación

### ZKTeco (H1 certificado)

- Modo **PUSH**: dispositivo o middleware ZKBio admite eventos HTTP.
- Mapear `pin` / `employee_no` a `access_user_id` interno.
- Sincronización usuarios: batch nocturno + delta en tiempo real para visitantes.

### Hikvision (H1 certificado)

- **ISAPI** para usuarios de access control y suscripción a eventos (`alertStream` o callback).
- Facial: enrolamiento puede requerir captura en kiosco portería; no asumir foto desde app sin validar compliance.
- Permisos mínimos en usuario de integración (no admin de NVR completo).

### Dahua (H2 best effort)

- Reutilizar abstracciones de evento y usuario donde API sea equivalente; adaptador separado por diferencias de path/auth.

### Suprema BioStar 2 (H3 best effort)

- API REST central; dispositivos gestionados por servidor BioStar on-prem o cloud del cliente — definir si el agente GestiaPH habla con BioStar o directo con device.

### HID Global (H4 best effort)

- Frecuente arquitectura **controlador + lectores OSDP**; integración vía software partner (VertX, etc.) más que IP directa por lector.
- Planificar proyecto **por fases** con integrador físico; mapeo de `card_number` / facility code.

## Sincronización y fallos

| Estado `SyncJob` | Significado |
| --- | --- |
| `pending` | En cola |
| `in_progress` | Adaptador ejecutando |
| `succeeded` | Confirmado |
| `failed` | Reintentar con backoff |
| `dead_letter` | Requiere intervención admin |

UI es-CO: *“No se pudo sincronizar con el lector de la puerta principal. Reintentar.”*

## Seguridad

- Secrets por `coproperty_id` en vault; rotación.
- Segmentación: VLAN IoT, sin NAT público a lectores.
- Rate limit en webhooks y en apertura remota.
- Logs sin plantillas biométricas ni número de tarjeta completo (últimos 4 dígitos si aplica).

## Pruebas

- **Simuladores** o un dispositivo de cada marca en lab.
- Contratos de prueba por adaptador (`*.test.ts`) con fixtures HTTP grabados (sin credenciales reales).
- E2E piloto: visitante QR → evento en timeline en &lt; 5 s.

## Código en el repo (futuro)

| Ruta | Rol |
| --- | --- |
| `apps/api/src/access/` | Dominio, colas, rutas HTTP |
| `apps/api/src/access/adapters/zkteco/` | H1 |
| `apps/api/src/access/adapters/hikvision/` | H1 |
| `apps/access-agent/` | Edge INT-M25 opcional (contenedor) |

Hoy: **diseño solamente**; implementación alineada a fase H1 del módulo producto.

## Referencias

- [ADR-004](../architecture/adr/ADR-004-access-oem-adapters.md)
- [Acta lab H1](../programa/acta-lab-h1-hardware.md)
- [Debate CSO detalle](../programa/debates/debate-cso-detalle-es-co.md)
- [Módulo producto](../product/modulo-control-acceso-hardware.md)
- [MQTT Mosquitto](../../infra/mqtt/mosquitto.conf)
- [Arquitectura](../architecture/overview.md)