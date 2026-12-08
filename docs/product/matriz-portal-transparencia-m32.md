---
title: Matriz portal transparencia M32 — publicación por estado
status: accepted
locale_producto: es-CO
gate: G-ACCOUNTABILITY
backlog: R32
owners: Legal, CPO, CFO
review: dictamen abogado CO pendiente solo GA; doc cerrado CEO [acta](../programa/acta-cierre-doc-g-accountability-ceo.md)
---

# Matriz de publicación — portal transparencia (residente L3)

Reglas para **M32** portal sin filtrar borradores ni datos prohibidos. El consejo aprueba **nivel** (`minimo` | `estandar` | `ampliado`); esta matriz define **qué puede mostrarse según estado de la rendición** y el nivel.

> **Disclaimer portal (es-CO, obligatorio):** «Información de gestión aprobada por el órgano de gobierno del conjunto. No sustituye acta ni dictamen legal o contable.»

## Ejes

| Eje | Valores |
| --- | --- |
| **Estado rendición** | `borrador` · `pendiente_consejo` · `pendiente_asamblea` · `aprobada` · `observada` |
| **Nivel portal** | `minimo` · `estandar` · `ampliado` |
| **Audiencia** | Residente/copropietario autenticado (DB-E) o lectura web portal público autenticado |

## Matriz contenido × estado (independiente del nivel)

| Contenido | borrador | pendiente_consejo | pendiente_asamblea | observada | aprobada |
| --- | --- | --- | --- | --- | --- |
| Resumen ejecutivo rendición | **No** | **No** | Preview «en trámite» sin cifras sensibles | **No** (versión anterior aprobada si existe) | **Sí** vigente |
| Ingresos / egresos detalle | **No** | **No** | **No** | **No** | Según nivel |
| Presupuesto vs ejecución | **No** | **No** | **No** | **No** | Según nivel |
| Cartera agregada (sin morosos nominados) | **No** | **No** | KPI agregado opcional consejo | **No** | Según nivel |
| PDF rendición firmado | **No** | **No** | **No** | **No** | **Sí** + hash |
| Licitaciones en curso | **No** | **No** | **No** | **No** | Solo `adjudicada` en ampliado |
| Actas asamblea | N/A | N/A | N/A | N/A | Estándar+ |

**Regla dura:** ningún campo de `borrador` / `pendiente_*` / `observada` (nueva versión) se expone en API `portal/*` — filtro servidor, no solo UI.

## Matriz nivel × bloque (solo `aprobada`)

| Bloque | mínimo | estándar | ampliado |
| --- | --- | --- | --- |
| Resumen egresos por rubro (anual) | **Sí** | **Sí** | **Sí** |
| Rendición anual PDF aprobada | **Sí** | **Sí** | **Sí** |
| Presupuesto año en curso | **No** | **Sí** | **Sí** |
| Actas asamblea M16 | **No** | **Sí** | **Sí** |
| Licitaciones adjudicadas (metadata) | **No** | **No** | **Sí** |
| Contratos marco (extracto enmascarado) | **No** | **No** | **Sí** (sin cláusulas confidenciales) |

## Prohibido siempre (todos los estados y niveles)

- Nómina por persona, documento de identidad de morosos, saldo por unidad de terceros.
- Expedientes **M22** activos, comparendos **M25** con PII.
- Borradores NIIF no aprobados en asamblea.
- Comentarios internos consejo/contador.

## Copy UI por estado (residente)

| Estado sistema | Mensaje portal (es-CO) |
| --- | --- |
| Sin rendición aprobada reciente | «Aún no hay rendición de cuentas publicada para este periodo.» |
| pendiente_asamblea | «La rendición está en trámite de aprobación en asamblea.» |
| aprobada | «Rendición aprobada en asamblea del [fecha]. Ver documento oficial.» |

## Criterio cierre R32 / G-ACCOUNTABILITY (doc)

- [x] CPO: wireframes W-M32-2 alineados (2026-12-08).
- [x] CFO: bloques financieros ligados a M13 paquete asamblea + [plantillas-rendicion-m32.md](plantillas-rendicion-m32.md).
- [x] Parte C administradora → conjunto: [matriz-portal-transparencia-administradora-l2.md](matriz-portal-transparencia-administradora-l2.md).
- [ ] Abogado CO: dictamen **GA** (piloto comercial); no bloquea doc ni E4 diseño.

## Portal doble (residente vs prestación admin)

| Portal | Audiencia | Spec |
| --- | --- | --- |
| **Conjunto → residente** | L3 | Esta matriz (Parte A) |
| **Administradora → conjunto** | DB-D / L3 opcional | [matriz admin L2](matriz-portal-transparencia-administradora-l2.md) (Parte C) |

## Comparativo competencia — transparencia (GAP-C04)

Uso **comercial y CPO**: qué copian los rivales en landing vs qué **M32** publica tras `aprobada`. No afirmar paridad de workflow licit hasta demo **T=D**.

| Vendor | Copy / ángulo | Equivalente GestiaPH | Brecha |
| --- | --- | --- | --- |
| **Edifito** | «Gestión transparente» regional; asambleas + PSE | Portal W-M32-2; niveles `minimo`–`ampliado` | Profundidad DIAN regional vs **M13** CO nativo |
| **Gestor PH** | Asambleas virtuales (precio por hora) | M10 acta + enlace W-M32-2 PDF | No sustituye rendición anual NIIF en portal |
| **Propi** / **Vecindapp** | Transparencia + licitación en landing 2026-12 | W-M32-3 licit + portal `ampliado` | Validar si licit es workflow o carpeta PDF (**PROF**) |
| **PH Fácil** | Informes, firma documentos | M32 + **M36** firma actas | Firma nativa gate G-LEGAL-ESIGN |
| **Portea** | NIIF/DIAN + transparencia precio público | M13 + M32 + precios GestiaPH (comercial futuro) | Fiscal **GAP-C01** demo |
| **Properix** | ERP LATAM libro propio | U32 migración; M32 portal | Menos foco citofonía |

**Regla Marketing:** no usar «igual que Edifito/Propi en licitaciones» sin checklist [matriz-demo-profundidade-vendors.md](matriz-demo-profundidade-vendors.md) eje **T=D**.

## Referencias

- [modulo-rendicion-cuentas-licitaciones.md](modulo-rendicion-cuentas-licitaciones.md) § A.4
- [critico-revisao-m32-m34.md](../programa/critico-revisao-m32-m34.md) R32
- [wireframes Parte B](../programa/wireframes-texto-m32-m34-governanca.md#parte-b--paridad-licitación-y-transparencia-gap-c04-doc)

---

---
title: Matriz portal transparencia M32 — publicación por estado
status: draft
locale_producto: es-CO
gate: G-ACCOUNTABILITY
backlog: R32
owners: Legal, CPO, CFO
review: abogado CO pendiente
---

# Matriz de publicación — portal transparencia (residente L3)

Reglas para **M32** portal sin filtrar borradores ni datos prohibidos. El consejo aprueba **nivel** (`minimo` | `estandar` | `ampliado`); esta matriz define **qué puede mostrarse según estado de la rendición** y el nivel.

> **Disclaimer portal (es-CO, obligatorio):** «Información de gestión aprobada por el órgano de gobierno del conjunto. No sustituye acta ni dictamen legal o contable.»

## Ejes

| Eje | Valores |
| --- | --- |
| **Estado rendición** | `borrador` · `pendiente_consejo` · `pendiente_asamblea` · `aprobada` · `observada` |
| **Nivel portal** | `minimo` · `estandar` · `ampliado` |
| **Audiencia** | Residente/copropietario autenticado (DB-E) o lectura web portal público autenticado |

## Matriz contenido × estado (independiente del nivel)

| Contenido | borrador | pendiente_consejo | pendiente_asamblea | observada | aprobada |
| --- | --- | --- | --- | --- | --- |
| Resumen ejecutivo rendición | **No** | **No** | Preview «en trámite» sin cifras sensibles | **No** (versión anterior aprobada si existe) | **Sí** vigente |
| Ingresos / egresos detalle | **No** | **No** | **No** | **No** | Según nivel |
| Presupuesto vs ejecución | **No** | **No** | **No** | **No** | Según nivel |
| Cartera agregada (sin morosos nominados) | **No** | **No** | KPI agregado opcional consejo | **No** | Según nivel |
| PDF rendición firmado | **No** | **No** | **No** | **No** | **Sí** + hash |
| Licitaciones en curso | **No** | **No** | **No** | **No** | Solo `adjudicada` en ampliado |
| Actas asamblea | N/A | N/A | N/A | N/A | Estándar+ |

**Regla dura:** ningún campo de `borrador` / `pendiente_*` / `observada` (nueva versión) se expone en API `portal/*` — filtro servidor, no solo UI.

## Matriz nivel × bloque (solo `aprobada`)

| Bloque | mínimo | estándar | ampliado |
| --- | --- | --- | --- |
| Resumen egresos por rubro (anual) | **Sí** | **Sí** | **Sí** |
| Rendición anual PDF aprobada | **Sí** | **Sí** | **Sí** |
| Presupuesto año en curso | **No** | **Sí** | **Sí** |
| Actas asamblea M16 | **No** | **Sí** | **Sí** |
| Licitaciones adjudicadas (metadata) | **No** | **No** | **Sí** |
| Contratos marco (extracto enmascarado) | **No** | **No** | **Sí** (sin cláusulas confidenciales) |

## Prohibido siempre (todos los estados y niveles)

- Nómina por persona, documento de identidad de morosos, saldo por unidad de terceros.
- Expedientes **M22** activos, comparendos **M25** con PII.
- Borradores NIIF no aprobados en asamblea.
- Comentarios internos consejo/contador.

## Copy UI por estado (residente)

| Estado sistema | Mensaje portal (es-CO) |
| --- | --- |
| Sin rendición aprobada reciente | «Aún no hay rendición de cuentas publicada para este periodo.» |
| pendiente_asamblea | «La rendición está en trámite de aprobación en asamblea.» |
| aprobada | «Rendición aprobada en asamblea del [fecha]. Ver documento oficial.» |

## Criterio cierre R32 / G-ACCOUNTABILITY (doc)

- [ ] Abogado CO marca **válido para piloto** (no vinculante hasta dictamen firmado).
- [ ] CPO valida wireframes portal alineados a esta matriz.
- [ ] CFO valida que bloques financieros coinciden con paquete M13 «asamblea».

## Referencias

- [modulo-rendicion-cuentas-licitaciones.md](modulo-rendicion-cuentas-licitaciones.md) § A.4
- [critico-revisao-m32-m34.md](../programa/critico-revisao-m32-m34.md) R32