---
title: Email (SMTP) — operación y alcance
status: accepted
locale_engineering: es
---

# Email — estado real: ⚠️ parcial, solo auth

## Evidencia en código

- `apps/api/src/auth/email-sender.ts` — envío vía nodemailer/Gmail SMTP,
  usado por el flujo de autenticación (Better Auth).

## Variables

`GMAIL_USER`, `GMAIL_APP_PASSWORD`, `EMAIL_FROM` (requeridas en producción;
ver `apps/api/src/env.ts`). `EMAIL_OUTBOX_FILE` es el outbox local de
desarrollo/test.

## Alcance honesto

No hay plataforma de notificaciones por email: la ADR-020 (comunicaciones/
notificaciones/eventos) sigue `proposed`. El canal de notificación
conectado hoy es push web ([push.md](push.md)); WhatsApp y Google
Workspace son solo documento (ver [índice](README.md)). No prometer
campañas ni notificaciones transaccionales generales por email en piloto.
