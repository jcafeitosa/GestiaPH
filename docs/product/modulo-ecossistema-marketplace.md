---
title: Ecosistema — vitrine, ads, parceiros y directorio
status: accepted
locale_producto: es-CO
owner_decision: CEO 2026-12-08
modules: M20,M27,M28,M29,M30
department_id: DPT-16
debate: docs/programa/debates/debate-cco-detalle-es-co.md
---

# Hub — marketplace y publicidad GestiaPH

Visión única de **M20** (medios) y **M27–M30** (marketplace) — debate CCO merge 2026-12-08.

| Módulo | Nombre (es-CO) | Función | Capa |
| --- | --- | --- | --- |
| **M20** | Medios indoor | Cartelería editorial; slots patrocinados **directos** | B editorial; C patrocinio local |
| **M27** | Vitrine de profissionais | Talentos agregados desde prestadores M24 (opt-in) | B listado; C destacado |
| **M28** | Administradoras licenciadas | Condominios descubren administradoras P-ADM | B orgánico; C patrocinio etiquetado |
| **M29** | Plataforma de publicidad | Ads gestionados (inventario DPT-16) | **Solo Capa C** + **G-ADS** |
| **M30** | Catálogo de parceiros | Ofertas en app residentes; gestión conjunto | B moderado; C revenue share |

**Decisión transversal:** **DPT-16** — inventario de campañas unificado ([debate-cco-detalle-es-co](../programa/debates/debate-cco-detalle-es-co.md) rodada 1).

**Reconciliación CTO:** IDs **M27–M30** = semántica **comercial** aquí; bounded context `marketplace/` en [blueprint](../architecture/blueprint-desenvolvimento.md) agrupa entidades. Dashboards cross-sede = **M14**, no estos módulos.

```mermaid
flowchart TB
  M24[M24 Proveedores] --> M27[M27 Vitrine]
  M27 --> M30[M30 Catálogo app]
  M29[M29 Ads] --> M30
  M29 --> M20[M20 Cartelería]
  M28[M28 Admin licenciadas]
  M29 --> M28
  P_ADM[P-ADM portfolio] --> M28
  COP[P-COP busca admin] --> M28
  RES[App Residente] --> M30
  ADMIN[Admin PH] --> M29
```

## Departamento DPT-16 — Marketplace y alianzas

| Perfil | M27 | M28 | M29 | M30 |
| --- | --- | --- | --- | --- |
| P-ADM | ● portfolio | ● ficha | ● campañas | ● por sede |
| P-COP | ● lectura | ● buscar admin | ● local | ● aprobar |
| P-RES | ◐ descubrimiento | — | ◐ ver ads | ● consumir |
| P-AUTO | ◐ | ● | ● | ● |

## Moat **D15**

Ecosistema cerrado PH: prestadores → vitrine → ads → residente, con **governance del conjunto** (no marketplace aberto tipo marketplace general).

## Gates comerciales

| Gate | Abre | Doc |
| --- | --- | --- |
| **G-MARKETPLACE** | M27 + M30 listados | [debate-cco-detalle-es-co](../programa/debates/debate-cco-detalle-es-co.md) R5 |
| **G-ADS** | M29 + patrocinio pagado | [plataforma-ads](modulo-plataforma-publicidad-ads.md) |
| **G-MEDIA** | M20 producción | [medios-indoor](modulo-medios-indoor.md) |

Co-requisitos: **G-TENANT**, **G-LEGAL-MKT**, **G-LEGAL-MSA** — [critico-consolidado](../programa/critico-consolidado.md).

## Capa comercial

- **Capa B:** M28 directorio + M30 catálogo básico; M20 solo **editorial**; **M29 cerrado**.
- **Capa C:** M29 + destaque M27/M28 + slots M20 + revenue share M30.

## Exclusiones explícitas (v1 documental)

- RTB/OpenRTB en **M20 por defecto** y en **M29** hasta acta CEO.
- Ad server de terceros en producción (solo stubs doc).
- «Recomendación» implícita de administradoras en M28 sin programa legal.

Wireframes: [wireframes-texto-m27-m30-marketplace.md](../programa/wireframes-texto-m27-m30-marketplace.md).

## Docs hijos

- [vitrine-profissionais](modulo-vitrine-profissionais.md)
- [directorio-administradoras](modulo-directorio-administradoras-licenciadas.md)
- [plataforma-ads](modulo-plataforma-publicidad-ads.md)
- [catalogo-parceiros](modulo-catalogo-parceiros-app.md)

## Código

Bloqueado hasta gate item 4; bounded context sugerido `marketplace/` en API.