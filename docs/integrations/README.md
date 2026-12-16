---
title: Integraciones externas — índice operativo GestiaPH
status: accepted
locale_engineering: es
locale_ui_examples: es-CO
---

# `docs/integrations/` — casa operativa de las integraciones

Un archivo por integración: cómo se opera, qué variables usa, qué evidencia
de código la respalda y — lo más importante — **en qué estado real está**.
Este índice reemplaza la nota anterior de "doc-only (gate 4 bloqueado)",
que quedó obsoleta cuando Wompi, LiveKit, push y RADIUS ganaron código.

## Estados

- **Real**: hay código de frontera conectado (cliente, webhook, SDK) en `apps/api`.
- **Parcial**: hay dominio interno o infra, pero la frontera externa está
  incompleta, es manual o cubre solo un caso (p. ej. email solo para auth).
- **Solo documento**: decisión/estudio registrado, **cero código** de
  integración. No prometerlo en piloto como si existiera.

## Índice

| Integración | Estado real | Doc operativo | Evidencia en código |
| --- | --- | --- | --- |
| Wompi (pagos) | ✅ Real | [wompi.md](wompi.md) | `apps/api/src/wompi/`, `apps/api/src/payments/` |
| LiveKit (citofonía/walkie) | ✅ Real | [livekit.md](livekit.md) | `apps/api/src/livekit/`, `infra/livekit/` |
| Push (web-push/VAPID) | ✅ Real | [push.md](push.md) | `apps/api/src/push/`, contrato `push.ts` |
| RADIUS / Wi-Fi NAS | ✅ Real | [radius-wifi.md](radius-wifi.md) | `apps/api/src/modules/wifi/`, contrato `wifi-nas.ts` |
| Better Auth | ✅ Real | — (ver [docs/api](../api/README.md)) | catch-all `/api/auth/*` en OpenAPI |
| Email (SMTP) | ⚠️ Parcial: solo auth | [email.md](email.md) | `apps/api/src/auth/email-sender.ts` |
| SMS (proveedor) | ❌ Solo documento: decisión propuesta (Twilio), sin código | [email-sms-proveedor.md](email-sms-proveedor.md) | 0 código; gate G-COMMS-EMAIL-SMS abierto |
| DIAN (fiscal) | ⚠️ Parcial: provider manual, sin API | [dian.md](dian.md) | `apps/api/src/modules/fiscal/providers/` |
| OpenBot / MCP | ⚠️ Parcial: servidor MCP sí, OAuth del plugin no | [openbot-mcp.md](openbot-mcp.md) | `apps/api/src/integrations/`, `packages/openbot-plugin` |
| MQTT / IoT | ❌ No conectado | — | broker en compose; health reporta `mqtt: "not_configured"`, sin cliente MQTT en la API |
| CCTV (Frigate/MediaMTX) | ⚠️ Infra sin API | — | `infra/edge/`, `apps/api/src/cctv/`; sin cliente |
| Firma electrónica | ⚠️ Dominio interno | — | `apps/api/src/modules/approvals-signature/`; sin proveedor externo |
| IA (proveedores) | ⚠️ Roteador interno | — | ADR-052; sin frontera consolidada |
| WhatsApp (Baileys) | ❌ Solo documento | — | ADR-010; 0 archivos de código |
| Google Workspace | ❌ Solo documento | — | ADR-006/018; 0 código |
| Bancos / open banking / PSE / Bre-B | ❌ Solo documento | [checklist-piloto-bancos-mcp.md](checklist-piloto-bancos-mcp.md) | 0 código; checklist de piloto |
| Siigo/Helisa (contable) | ❌ Solo documento | — | módulo M47 es doc breve |

Lectura honesta: de ~16 integraciones nombradas en los docs, 5 tienen
frontera real, 5 son parciales/internas y el resto es intención documentada.
Eso es el estadio del producto; el error era que la documentación no
distinguía los tres estados.

## Dónde vive cada verdad

| Verdad | Fuente única |
| --- | --- |
| Forma de la API (rutas/schemas) | `packages/contracts` + `apps/api/src/openapi/catalog.ts` → [docs/api/openapi.json](../api/openapi.json) ([README](../api/README.md)) |
| Decisión de integración | ADR en `docs/architecture/adr/` (002 Wompi, 003 DIAN, 010 WhatsApp, 017 adapters MCP, 020 comunicaciones, 028 LiveKit) |
| Cómo integrar/operar (checklist, runbook) | Esta carpeta, un archivo por integración |
| Estudio previo a la decisión | `docs/engineering/integracion-*.md` (referencia, no operación) |
| Histórico (debates, actas, pareceres) | `docs/programa/` y `docs/revisao/` — archivo, fuera del camino de lectura |

Referencias de estudio que siguen vivas: [mcp-adapters-catalog.md](../engineering/mcp-adapters-catalog.md) ·
[bancos CO top 3](../engineering/integracion-bancos-colombia-top3-mcp.md) ·
[integracion-wompi.md](../engineering/integracion-wompi.md) (técnica; el checklist operativo es [wompi.md](wompi.md)).
