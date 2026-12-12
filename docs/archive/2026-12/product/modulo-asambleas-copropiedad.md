---
title: Módulo — Asambleas de copropiedad (convocatoria, quórum, votación, acta)
status: accepted
locale_producto: es-CO
module_id: M10
mercado: Colombia
owner_decision: CEO 2026-12-08
gates: G-LEGAL-ASM
---

# M10 — Asambleas ordinarias y extraordinarias

Paridad **U12**, **U24–U27**, competidores PH Fácil, Mi Conjunto, Edifia, SIPHO (asambleas virtuales). **Distinto de M17** (encuestas sin quórum legal).

> Disclaimers asamblea virtual, biometría y plazos: [debate-legal](../../../archive/2026-12/programa/debates/debate-legal.md). Firma acta post-voto: [integracion-firma-actas-rendicion-m10-m32.md](../../../product/integracion-firma-actas-rendicion-m10-m32.md).

## Alcance

| Incluido | Fuera v1 |
| --- | --- |
| Convocatoria con orden del día | Notaría en línea |
| Registro asistentes / poderes | Voto blockchain |
| Quórum por coeficiente configurable | Certificar validez legal del acta |
| Votación por ítem (obra, presupuesto, consejo) | Sustituir asamblea presencial obligatoria |
| Acta borrador → M36 firma | Transmisión streaming propia (enlace externo) |
| Enlace rendición **M32** en orden del día | |

## Modalidades

| Modo | Descripción |
| --- | --- |
| Presencial | Lista asistencia + votación sala |
| Virtual | Enlace reunión + votación app (disclaimers Legal) |
| Híbrida | Quórum mixto según reglamento |

## Flujo admin

1. Crear asamblea: tipo (ordinaria/extra), fecha, lugar/enlace.
2. Orden del día: ítems con tipo voto (simple, calificado, uninominal).
3. Convocatoria → **M6** + correo; plazo mínimo configurable (no sustituye Ley 675).
4. Día D: registro asistencia (copropietario / apoderado con poder **M16**).
5. Verificación quórum (suma coeficientes presentes).
6. Votación por ítem; resultado en tiempo real (solo copropietarios habilitados).
7. Generar acta PDF → **M36** → publicar **M16** GOV.

```mermaid
stateDiagram-v2
  [*] --> scheduled
  scheduled --> live: abrir sesión
  live --> quorum_check
  quorum_check --> voting: quorum_met
  quorum_check --> suspended: sin quorum
  voting --> closed: ítems cerrados
  closed --> acta_pending: generar acta
  acta_pending --> completed: M36 completado
```

## Votación

| Tipo | Regla |
| --- | --- |
| Simple mayoría | % presentes |
| Calificada | % coeficiente total o reglamento |
| Elección consejo | Uninominal / lista |

**Auditoría M34:** voto por `person_id` + `coefficient` snapshot; export para contencioso (retención política conjunto).

## Integraciones

| Módulo | Uso |
| --- | --- |
| M1 | Unidades y coeficientes |
| M6 | Convocatoria |
| M16 | Actas y poderes |
| M32 | Aprobación cuentas en orden del día |
| M36 | Firmas acta |
| M17 | No sustituto |

## KPI (M14 DB-D)

| ID | Métrica |
| --- | --- |
| KPI-ASM-D01 | % asambleas con acta firmada ≤30 días |

## Fases

| Fase | Entregable |
| --- | --- |
| P1 | Convocatoria + lista asistencia manual |
| P2 | Votación digital + quórum |
| P3 | Virtual + M32 ítem integrado |

## Gates

**G-LEGAL-ASM** — plantillas y copy validados abogado CO.

## Referencias

- [modulo-encuestas-votacion-ligera.md](modulo-encuestas-votacion-ligera.md)
- [mercado-inicial-colombia.md](../../../product/mercado-inicial-colombia.md)