---
title: Módulo — IA asistida y canales multicanal
status: draft
locale_producto: es-CO
module_id: M19
mercado: Colombia
canonical_path: docs/product/modulo-ia-canales-multicanal.md
last_updated: 2026-12-08
gates: G-IA
references:
  - debate-critic.md
---

# M19 — Inbox unificado, asistentes IA y automatización asistida

Paridad **C-015–C-016**, **C-036**, **C-040–C-043** (VecinoAI, SmartPH, Edifia, Portea, Propiedata). **Capa B/C** — Capa A demo puede mostrar **stub** sin modelos en producción.

**Principio (Crítico):** toda salida IA es **asistida**; decisiones jurídicas, fiscales y de cobro ejecutable requieren **humano en el bucle** y disclaimers **G-LEGAL-MKT** / **G-IA**.

## Alcance por capacidad

| ID | Capacidad | GA sin G-IA |
| --- | --- | --- |
| IA-01 | **Inbox** WA / email / Telegram unificado por conjunto | Sí (sin auto-respuesta IA) |
| IA-02 | Clasificación sugerida PQRS **M5** | No — solo sugerencia UI |
| IA-03 | **Portero IA** — FAQ conjunto (horarios, reglamento M16) | No |
| IA-04 | Borrador respuesta comunicación **M6** | No |
| IA-05 | Recordatorio mora **M8** — texto sugerido | No |
| IA-06 | Reserva **M7** lenguaje natural chat | No |
| IA-07 | Acta borrador **M10** desde notas | No |
| IA-08 | Voz / Sophi-like | No — roadmap |

## Arquitectura lógica

```mermaid
flowchart LR
  subgraph channels [Canales]
    WA[WhatsApp INT-WA]
    EM[Email M38]
    TG[Telegram]
  end
  subgraph core [GestiaPH]
    IN[Inbox M19]
    OR[Orquestador]
    RAG[RAG tenant]
  end
  subgraph domains [Dominios]
    M5[M5 PQRS]
    M6[M6 Comms]
    M3[M3 Portería]
  end
  channels --> IN
  IN --> OR
  OR --> RAG
  OR --> domains
```

**RAG:** documentos publicados **M16**, reglamento, FAQs admin — **sin** cruzar tenant; sin datos de otro conjunto.

## Canales (INT-WA / M38)

| Canal | Prioridad v1 | Nota |
| --- | --- | --- |
| WhatsApp | P2 | **Baileys** ADR-010; **G-LEGAL-WHATSAPP** antes de GA |
| Email | P2 | Reuso M38 ingesta opcional |
| Telegram | P3 | VecinoAI paridad |
| App chat in-app | P1 stub | FAQ estática |

## Portero IA (referencia Portea/SmartPH)

- Responde solo con citas a fuentes `source_document_id` en conjunto.
- Escalada a humano portería si confianza &lt; umbral o temática «denuncia grave».
- **No** autoriza visitantes sin acción humana M3 en v1.

## Seguridad y privacidad

| Regla | Implementación |
| --- | --- |
| PII en prompt | Minimizar; logs M37 mascarados |
| Retención conversación | Política conjunto + 1581 |
| Entrenamiento | **No** usar chats para entrenar modelo global sin opt-in explícito L0 |
| Proveedor LLM | ADR **G-IA** — región, DPA, sin retención proveedor si disponible |

## Superficies

| Shell | Función |
| --- | --- |
| `/admin/inbox` | Cola multicanal, asignar agente |
| Portería | Sugerencias IA colapsadas (expand humano) |
| App Residente | Chat FAQ (stub) |
| DB-0 | Config proveedor IA L0 solo — no ver contenido L2 sin break-glass |

## Métricas

| KPI | Descripción |
| --- | --- |
| KPI-IA-B01 | % tickets resueltos sin escalada 24 h |
| KPI-IA-B02 | Tasa «alucinación» reportada (feedback usuario) |

## Fases

| Fase | Entregable |
| --- | --- |
| A stub | FAQ estática + inbox WA manual |
| B | RAG reglamento + clasificador PQRS sugerido |
| C | Portero IA piloto 1 conjunto + evaluación Crítico |

## Gates

| Gate | Bloqueo |
| --- | --- |
| **G-IA** | ADR proveedor + evaluación grounding |
| **G-LEGAL-MKT** | Sin «Otto» / competidor claims |
| D3 | WhatsApp Baileys (ADR-010) |

## ADR pendiente

Registrar **ADR-008-ia-assistants.md** (proposed) antes de gate 4 implementação M19 — espelho opcional `brain/`.

## Referencias

- [debate-critic R6](../../../archive/2026-12/programa/debates/debate-critic.md)
- [Integración WhatsApp](../../../engineering/integracion-comunicaciones-whatsapp.md)
- [M6 comunicaciones](modulo-comunicaciones-conjunto.md) § IA