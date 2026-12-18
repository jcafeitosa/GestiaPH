---
title: Push web (VAPID) — operación
status: accepted
locale_engineering: es
---

# Push (web-push / VAPID) — estado real: ✅ real

## Evidencia en código

- `apps/api/src/push/` — handlers, provider web-push y reglas.
- Contrato compartido: `packages/contracts/src/push.ts`.

## Variables

`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. La llave privada
es solo de servidor; rotarla invalida las suscripciones existentes, así que
se rota con plan de re-suscripción, no en caliente.

## Alcance honesto

Push web es el canal de notificación conectado hoy. La plataforma general
de comunicaciones/notificaciones (ADR-020) sigue `proposed`: email es solo
auth ([email.md](email.md)) y WhatsApp es solo documento
(ver [índice](README.md)).
