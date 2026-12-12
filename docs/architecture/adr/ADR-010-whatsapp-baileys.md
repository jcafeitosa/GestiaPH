---
title: ADR-010 — WhatsApp vía Baileys
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
decision_date: 2026-12-08
---

# ADR-010: Canal WhatsApp con Baileys (no BSP Meta)

## Contexto

Decisión CEO (supersede parcial **Judge D3** BSP): usar **[Baileys](https://github.com/WhiskeySockets/Baileys)** (`@whiskeysockets/baileys`) para mensajería WhatsApp desde GestiaPH — avisos conjunto, recordatorios, visitante (opt-in), SAC cuando aplique.

No contratar BSP Colombia ni Cloud API Meta como canal primario v1.

## Decisión

1. **Servicio dedicado** `integrations/whatsapp/` (o worker sidecar) con sesión Baileys por **`coproperty_id`** por defecto; pool opcional por **L1** `management_company_id`.
2. **API interna** expuesta a `apps/api`: encolar mensaje, plantilla es-CO, opt-out, estado entrega — la API de negocio no importa Baileys directamente.
3. **Persistencia sesión:** credenciales cifradas (Redis/PostgreSQL); QR onboarding en UI admin **M6**; rotación y logout auditable M34.
4. **Límites producto:** sin spam; consentimiento Habeas; cola rate-limit; solo destinatarios con opt-in registrado.
5. **Riesgo ToS Meta:** documentar en Legal; gate **G-LEGAL-WHATSAPP** (nuevo criterio en critico-consolidado) antes de GA comercial masivo.

## Consecuencias

| Positivo | Negativo |
| --- | --- |
| Sin costo BSP por conversación | Riesgo bloqueo número / ToS |
| Control total plantillas | Sin plantillas oficiales Meta Business |
| Alineado a copropiedades con número propio | Operación QR y sesiones por conjunto |

## No hacer

- Prometer «WhatsApp Business API oficial» en marketing.
- Mezclar sesión personal del administrador con sesión institucional sin acta.

## Referencias

- [integracion-comunicaciones-whatsapp.md](../../engineering/integracion-comunicaciones-whatsapp.md)
- [decisoes-pendentes-integracoes.md](../../archive/2026-12/programa/decisoes-pendentes-integracoes.md) (D3 amend CEO)
- INT-WA en [acta-g0-1](../../archive/2026-12/programa/acta-g0-1-renumeracion-catalogo.md)