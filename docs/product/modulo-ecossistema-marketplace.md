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

---

---
title: Ecosistema marketplace y medios — GestiaPH
status: draft
locale_producto: es-CO
owner_role: cco
last_updated: 2026-12-08
debate: docs/programa/debates/debate-cco.md
---

# Hub marketplace y monetización B2B2C

Ecosistema comercial **opcional** sobre la licencia PH núcleo (portería, PQRS, comunicaciones). **No** sustituye módulos M1–M14. UI y mensajes: **es-CO**.

## Mapa de módulos (canónico CCO)

| ID | Nombre (es-CO) | Audiencia | Ola doc | Capa comercial |
| --- | --- | --- | --- | --- |
| **M20** | Medios indoor | Consejo / admin PH | Ola 5 | B editorial; C slots patrocinados directos |
| **M27** | Vitrine de profesionales | Residente + proveedor | Ola 5 | B listado básico; C destacado |
| **M28** | Directorio administradoras licenciadas | B2B administradoras | Ola 5 | B orgánico; C patrocinio etiquetado |
| **M29** | Plataforma de publicidad (Ads) | Admin PH + anunciantes | Ola 5+ | **Solo Capa C** + **G-ADS** |
| **M30** | Catálogo de parceiros (app residente) | Residente | Ola 5 | B moderado; C revenue share |

**Moats:** **D11** — inventario media + datos contexto copropiedad; **D15** — marketplace cerrado con moderación del conjunto.

**Decisión transversal:** **DPT-16** — inventario de campañas unificado (ver [debate-cco](../programa/debates/debate-cco.md) rodada 1).

## Relación con integraciones y dashboards

| Referencia | Rol |
| --- | --- |
| **M6** | Comunicaciones; patrocinio rotulado solo si admin habilita (nunca alertas críticas) |
| **M14** | Dashboards ejecutivos; KPIs marketplace en widget opcional Capa C |
| **M21–M26** | Pagos, WhatsApp, MQTT — prerrequisitos técnicos, no monetización directa |
| **M24** | Prerrequisito **Capa B** para activar **M27** ([modulo-vitrine-profissionais.md](modulo-vitrine-profissionais.md)) |

### Reconciliación con borrador ingeniería

Un borrador en `gestiaph-cto` etiquetó M27–M30 como «marketplace conjunto / dashboards Director–Admin». **Prevalece esta tabla comercial** tras debate CCO (2026-12-08). El dominio código `marketplace/` en blueprint agrupa entidades de listados y campañas; los IDs **M27–M30** siguen significado **comercial** aquí. Dashboards integrados cross-sede permanecen **M14** + vistas Director/Admin.

## Gates comerciales

| Gate | Abre | Doc |
| --- | --- | --- |
| **G-MARKETPLACE** | M27 + M30 listados | [debate-cco](../programa/debates/debate-cco.md) R5 |
| **G-ADS** | M29 + patrocinio pagado | [modulo-plataforma-publicidad-ads.md](modulo-plataforma-publicidad-ads.md) |
| **G-MEDIA** | M20 producción | [modulo-medios-indoor.md](modulo-medios-indoor.md) |

Co-requisitos transversales: **G-TENANT**, **G-LEGAL-MKT**, **G-LEGAL-MSA**. Tabla maestra: [critico-consolidado.md](../programa/critico-consolidado.md). Sin **G-ADS**: no prometer ingresos por ads en landing.

## Pricing (narrativa)

Precio núcleo PH: [gtm-es-co.md](../programa/gtm-es-co.md) (unidad/mes conjunto; ARPA administradora).

| Add-on | Capa B | Capa C |
| --- | --- | --- |
| Vitrine M27 | Incluida hasta X profesionales / categoría | Destacado mensual por categoría (COP — validar CFO) |
| Catálogo M30 | Incluida hasta N ofertas | Revenue share % (anexo conjunto) |
| Directorio M28 | Listado orgánico | Slot patrocinio mensual B2B |
| Medios M20 | Fee pantalla + soporte (sin CPM programático) | Paquete slots directos locales |
| Ads M29 | **No disponible** | Campañas gestionadas + fee servicio |

**Regla:** add-ons marketplace **no** reducen precio de licencia núcleo en Capa B.

## Exclusiones explícitas (v1 documental)

- Redes de anuncios programáticas (RTB/OpenRTB) en **M20 por defecto** y en **M29** hasta acta CEO.
- Integración producción con ad servers de terceros (documentar interfaces stub solo).
- Recomendación implícita de administradoras en M28 sin programa legal.
- Paywall residente para funciones core (coherente con debate CMO).

## Wireframes y jornadas

- [wireframes-texto-m27-m30-marketplace.md](../programa/wireframes-texto-m27-m30-marketplace.md)
- Jornadas demo: pendiente merge CPO (`jornadas-usuario.md`)

## Referencias

- [debate-cco.md](../programa/debates/debate-cco.md)
- [debate-legal.md](../programa/debates/debate-legal.md) — patrocinio, datos, menores
- [debate-critic.md](../programa/debates/debate-critic.md)
- [gtm-es-co.md](../programa/gtm-es-co.md)

---

---
title: Ecosistema marketplace y medios — GestiaPH
status: draft
locale_producto: es-CO
owner_role: cco
last_updated: 2026-12-08
debate: docs/programa/debates/debate-cco.md
---

# Hub marketplace y monetización B2B2C

Ecosistema comercial **opcional** sobre la licencia PH núcleo (portería, PQRS, comunicaciones). **No** sustituye módulos M1–M14. UI y mensajes: **es-CO**.

## Mapa de módulos (canónico CCO)

| ID | Nombre (es-CO) | Audiencia | Ola doc | Capa comercial |
| --- | --- | --- | --- | --- |
| **M20** | Medios indoor | Consejo / admin PH | Ola 5 | B editorial; C slots patrocinados directos |
| **M27** | Vitrine de profesionales | Residente + proveedor | Ola 5 | B listado básico; C destacado |
| **M28** | Directorio administradoras licenciadas | B2B administradoras | Ola 5 | B orgánico; C patrocinio etiquetado |
| **M29** | Plataforma de publicidad (Ads) | Admin PH + anunciantes | Ola 5+ | **Solo Capa C** + **G-ADS** |
| **M30** | Catálogo de parceiros (app residente) | Residente | Ola 5 | B moderado; C revenue share |

**Moats:** **D11** — inventario media + datos contexto copropiedad; **D15** — marketplace cerrado con moderación del conjunto.

**Decisión transversal:** **DPT-16** — inventario de campañas unificado (ver [debate-cco](../programa/debates/debate-cco.md) rodada 1).

## Relación con integraciones y dashboards

| Referencia | Rol |
| --- | --- |
| **M6** | Comunicaciones; patrocinio rotulado solo si admin habilita (nunca alertas críticas) |
| **M14** | Dashboards ejecutivos; KPIs marketplace en widget opcional Capa C |
| **M21–M26** | Pagos, WhatsApp, MQTT — prerrequisitos técnicos, no monetización directa |
| **M24** | Prerrequisito **Capa B** para activar **M27** ([modulo-vitrine-profissionais.md](modulo-vitrine-profissionais.md)) |

### Reconciliación con borrador ingeniería

Un borrador en `gestiaph-cto` etiquetó M27–M30 como «marketplace conjunto / dashboards Director–Admin». **Prevalece esta tabla comercial** tras debate CCO (2026-12-08). El dominio código `marketplace/` en blueprint agrupa entidades de listados y campañas; los IDs **M27–M30** siguen significado **comercial** aquí. Dashboards integrados cross-sede permanecen **M14** + vistas Director/Admin.

## Gates comerciales

| Gate | Abre | Doc |
| --- | --- | --- |
| **G-MARKETPLACE** | M27 + M30 listados | [debate-cco](../programa/debates/debate-cco.md) R5 |
| **G-ADS** | M29 + patrocinio pagado | [modulo-plataforma-publicidad-ads.md](modulo-plataforma-publicidad-ads.md) |
| **G-MEDIA** | M20 producción | [modulo-medios-indoor.md](modulo-medios-indoor.md) |

Co-requisitos transversales: **G-TENANT**, **G-LEGAL-MKT**, **G-LEGAL-MSA**. Tabla maestra: [critico-consolidado.md](../programa/critico-consolidado.md). Sin **G-ADS**: no prometer ingresos por ads en landing.

## Pricing (narrativa)

Precio núcleo PH: [gtm-es-co.md](../programa/gtm-es-co.md) (unidad/mes conjunto; ARPA administradora).

| Add-on | Capa B | Capa C |
| --- | --- | --- |
| Vitrine M27 | Incluida hasta X profesionales / categoría | Destacado mensual por categoría (COP — validar CFO) |
| Catálogo M30 | Incluida hasta N ofertas | Revenue share % (anexo conjunto) |
| Directorio M28 | Listado orgánico | Slot patrocinio mensual B2B |
| Medios M20 | Fee pantalla + soporte (sin CPM programático) | Paquete slots directos locales |
| Ads M29 | **No disponible** | Campañas gestionadas + fee servicio |

**Regla:** add-ons marketplace **no** reducen precio de licencia núcleo en Capa B.

## Exclusiones explícitas (v1 documental)

- Redes de anuncios programáticas (RTB/OpenRTB) en **M20 por defecto** y en **M29** hasta acta CEO.
- Integración producción con ad servers de terceros (documentar interfaces stub solo).
- Recomendación implícita de administradoras en M28 sin programa legal.
- Paywall residente para funciones core (coherente con debate CMO).

## Wireframes y jornadas

- [wireframes-texto-m27-m30-marketplace.md](../programa/wireframes-texto-m27-m30-marketplace.md)
- Jornadas demo: pendiente merge CPO (`jornadas-usuario.md`)

## Referencias

- [debate-cco.md](../programa/debates/debate-cco.md)
- [debate-legal.md](../programa/debates/debate-legal.md) — patrocinio, datos, menores
- [debate-critic.md](../programa/debates/debate-critic.md)
- [gtm-es-co.md](../programa/gtm-es-co.md)