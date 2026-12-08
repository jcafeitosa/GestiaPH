---
title: Debate CSO — seguridad física, acceso y IoT
status: accepted
locale: pt-BR
rounds: 6
module_focus: M3,M12,M21
---

# Debate CSO (6 rodadas)

Detalle es-CO (6 rodadas propuesta → Crítico → decisión): [debate-cso-detalle-es-co.md](debate-cso-detalle-es-co.md) — merge CEO wave C 2026-12-08 (`gestiaph-cso-w3`).

Base competitiva: **Conjunto Cerrado** (HW acceso), **Homyco** (botón pánico), **Vecindapp/Portea** (citofonía), **SIPHO** (5 apps vigilante).

## R1 — Perímetro seguridad vs portería M3

**CSO propõe:** M21 incidentes/rondas; M3 visitas — CSO owns M21+M12; COO owns fluxo visitante (debate-coo).

**Crítico:** (1) Duplicação Edifia «portería+seguridad». (2) RLS vigilante só seu turno. (3) OK separação.

**Decisão:** Matriz RACI em [modulo-seguridad-conjunto](../../product/modulo-seguridad-conjunto.md) §RACI — CEO 2026-12-08.

## R2 — Cinco OEM (D3 moat)

**CSO propõe:** Paridad adapters ZKTeco, Hikvision, Dahua, HID, Suprema — **único** player CO com lista explícita em marketing.

**Crítico:** (1) G-HW-OEM acta lab vazia = NO-GO GA. (2) ADR-004 proposed. (3) Não prometer Dahua dia 1.

**Decisão:** Capa B = 1 OEM cert; demais roadmap ADR-004. Matriz certificado vs best effort + checklist **G-HW-1…7** en [integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md).

## R3 — MQTT e ACL

**CSO propõe:** Topic `coproperty/{id}/access/#`; comando apertura auditado M34.

**Crítico:** (1) MQTT sem G-TENANT CI. (2) Replay attack — mTLS decisão D5 Judge. (3) OK evento audit.

**Decisão:** Alinhado ADR-004; sem código.

## R4 — Botón pánico (C-048)

**CSO propõe:** Pánico em PWA Campo + push consejo/admin; competidor Homyco.

**Crítico:** (1) Falso positivo — protocolo M21. (2) Ligação 123 opcional disclaimer Legal. (3) U27 coberto.

**Decisão:** Incluir fluxo M21 §emergencias; não substituir serviços públicos.

## R5 — CCTV referencial

**CSO propõe:** Sem streaming vídeo full V1 — só deep-link NVR/Hikvision como **Propiedata** não faz HW.

**Crítico:** (1) Expectativa mercado citofonía M15. (2) 1581 imagem. (3) Scope honesto.

**Decisão:** M21 CCTV = bookmark + incidente manual; citofonía = M15 debate separado.

## R6 — Síntesis CSO

Gates: **G-HW-OEM**, **G-DPA-BIO** (imagen portería/pánico). Status `accepted` (CEO 2026-12-08).