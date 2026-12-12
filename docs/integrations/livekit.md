---
title: LiveKit — operación (citofonía / walkie)
status: accepted
locale_engineering: es
---

# LiveKit — estado real: ✅ real

Decisión: [ADR-028](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md).

## Evidencia en código

- `apps/api/src/livekit/` — tokens, rooms, walkie, recording, webhooks
  (SDK `livekit-server-sdk`).
- Infra: `infra/livekit/`; grabaciones en storage S3/SeaweedFS del compose.

## Variables

`LIVEKIT_URL` / `LIVEKIT_SERVER_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
(ver `apps/api/src/livekit/config.ts`). Sin ellas la frontera no opera;
no hay fallback silencioso a otro proveedor.

## Operación

- Webhooks de LiveKit entran por la API (verificar firma antes de tocar
  estado; las rutas están en el [OpenAPI](../api/README.md)).
- Al cambiar rooms/tokens, correr la suite del módulo
  (`apps/api/src/livekit/*.test.ts`, incluye cross-tenant) antes del PR.
