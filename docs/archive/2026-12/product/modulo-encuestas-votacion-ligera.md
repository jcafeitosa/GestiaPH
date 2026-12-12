---
title: Módulo — Encuestas y votación ligera (no asamblea)
status: draft
locale_producto: es-CO
module_id: M17
mercado: Colombia
canonical_path: docs/product/modulo-encuestas-votacion-ligera.md
last_updated: 2026-12-08
---

# M17 — Encuestas, sondeos y votación informal

Paridad **U33** / **C-037** (ConjuntosApp). Para **decisiones informales** y participación residente **sin** quórum ni acta de **M10 asambleas**.

**Límite:** GestiaPH **no certifica** validez de votos para reforma reglamento, elección consejo ni decisiones que Ley 675 exija en asamblea — copy obligatorio en UI.

## Distinción M10 vs M17

| Criterio | M10 Asambleas | M17 Encuestas |
| --- | --- | --- |
| Quórum / coeficiente | Sí (configurable + disclaimers) | No |
| Acta legal | Flujo acta + M36 | Solo acta administrativa opcional |
| Participantes | Copropietarios habilitados | Residentes / copropietarios según política |
| Uso típico | Reforma reglamento, obra mayor | Horario piscina, encuesta satisfacción, preferencia fecha social |

## Tipos de encuesta

| Tipo | Descripción |
| --- | --- |
| **Sondeo** | Una pregunta, sin obligación de responder |
| **Votación simple** | Opción única; resultado visible tras cierre |
| **Votación múltiple** | Varias opciones con límite de selección |
| **Escala Likert** | Satisfacción 1–5 (anónimo agregado) |

## Flujo admin

1. Crear encuesta (título, instrucciones es-CO, audiencia por torre/unidad).
2. Ventana `opens_at` / `closes_at` (`America/Bogota`).
3. Publicar → notificación **M6** / push App Residente.
4. Cierre automático o manual → resultados y export PDF/CSV.
5. Opcional: publicar resultado en portal **M32** transparencia (sin PII).

## Residente (App)

- Banner encuesta activa; recordatorio 24 h antes de cierre.
- Un voto por `person_id` / unidad según política (`one_vote_per_unit` default CO PH).
- Cambio de voto: hasta cierre si `allow_change: true`.

## Anonimato

| Modo | Regla |
| --- | --- |
| **Identificado** | Admin ve quién votó (auditoría interna) |
| **Anónimo** | Solo agregados; log M34 sin contenido de voto individual |

## Integraciones

- **M6** — aviso publicación y resultado.
- **M16** — adjuntar PDF resultados a carpeta GOV si consejo solicita.
- **M33** — no confundir con PQRS.

## Modelo datos (borrador)

```
Poll (coproperty_id, title, type, status, audience_filter)
PollOption (poll_id, label, sort_order)
PollResponse (poll_id, voter_person_id?, unit_id, option_ids, submitted_at)
```

RLS: `coproperty_id`.

## Gates

| Gate | Nota |
| --- | --- |
| G-LEGAL-ASM | No copy «votación oficial asamblea» |
| G-LEGAL-MKT | Honestidad vs ConjuntosApp |

## Fases

| Fase | Alcance |
| --- | --- |
| P1 | Sondeo + simple + push |
| P2 | Anónimo + export |
| P3 | Widget M14 participación % |

## Referencias

- [M10 en catálogo](../../../archive/2026-12/programa/catalogo-modulos.md)
- [Glosario es-CO](../../../product/glossario-es-co.md)