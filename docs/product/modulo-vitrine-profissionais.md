---
title: Módulo — Vitrine de profissionais
status: accepted
locale_producto: es-CO
module_id: M27
capa: B-C
prioridad_demo: P2
---

# Vitrine de profissionais — talento dos prestadores dos conjuntos

**Agrega** perfis públicos (com **opt-in**) a partir dos cadastros de **prestadores de serviço** e colaboradores já existentes em cada copropiedad (**M24**, **M11**), exibindo profissionais por **área** (es-CO) para outros conjuntos e residentes.

## Fontes de dados

| Origem | Dado |
| --- | --- |
| Proveedor M24 | Empresa + contactos |
| Técnico / colaborador vinculado | Nome, categoría, avaliação M24 |
| Condomínio | Autorização **publicar na vitrine** |
| Profissional | Consentimento Habeas Data + portfólio opcional |

## Categorías (catálogo es-CO)

Ascensor, plomería, electricidad, abogado PH, contador, fumigación, jardinería, pintura, cerrajería, limpieza, seguridad, TI, mudanzas, etc.

Cada ficha: nome, categoría, rating agregado (anonimizado por volume), conjuntos que **recomendam** (badge), área de cobertura (cidade/barrio), contato via **lead** (não expor telefone direto se política conjunto).

## Quem vê o quê

| Persona | Vista |
| --- | --- |
| **Admin PH** | Pesquisa vitrine; convida para cadastro M24; aprova opt-in local |
| **Residente** | Secção «Profissionais recomendados» no app (só parceiros aprovados pelo conjunto + vitrine global conforme política) |
| **Outro conjunto** | Descoberta cross-tenant **sem** dados operativos internos |

## Regras

- **Opt-in** explícito; revogação tira da vitrine em 24h (objetivo).
- Ratings só de serviços **documentados** no GestiaPH (ordem M11/M24).
- Sem prometer «profissional certificado» salvo evidência anexada.

## Integrações

M24 · M11 · M22 (contrato) · **M30** (parceiros premium) · **M29** (destaque pago opcional)

## Gate

**G-MARKETPLACE** — privacidade, opt-in, copy es-CO.

---

---
title: Módulo M27 — Vitrine de profesionales
status: draft
locale_producto: es-CO
module_id: M27
debate: docs/programa/debates/debate-cco.md
---

# M27 — Vitrine de profesionales

Directorio **dentro del conjunto** para profesionales y oficios (mantenimiento, servicios domésticos, asesorías) con reputación moderada.

## Activación — opt-in desde M24

| Paso | Requisito |
| --- | --- |
| 1 | Conjunto en **Capa B** con **M24** comunicaciones transaccionales operativas (no solo stub Capa A) |
| 2 | Política de datos y moderador PH designado |
| 3 | Consejo/admin activa módulo en configuración |
| 4 | Profesional acepta términos y publica perfil |

Sin M24: **no** activar vitrine en producción (canal de denuncia y avisos insuficiente).

## Privacidad y calidad

- Datos personales minimizados en listado; contacto tras acción del residente («Solicitar contacto»).
- Sin perfiles de menores; documento verificado + al menos una referencia moderada antes de «Visible».
- Denuncia de perfil → cola admin; SLA interno 5 días hábiles.

## Pricing (Capa B / C)

Alineado a [gtm-es-co.md](../programa/gtm-es-co.md):

| Tier | Capa B | Capa C |
| --- | --- | --- |
| Listado básico | Incluido (límite por categoría — p. ej. 3 activos) | — |
| Destacado categoría | — | Fee mensual COP (validar CFO) |
| Verificación expedita | — | Opcional one-time |

**No** prometer «más clientes garantizados».

## Superficie

- PWA / app **residente** + web **admin PH** (moderación).

## Gate

**G-MARKETPLACE** antes de GA comercial.

## Referencias

- [modulo-ecossistema-marketplace.md](modulo-ecossistema-marketplace.md)
- [debate-cco.md](../programa/debates/debate-cco.md) — rodada 2

---

---
title: Módulo M27 — Vitrine de profesionales
status: draft
locale_producto: es-CO
module_id: M27
debate: docs/programa/debates/debate-cco.md
---

# M27 — Vitrine de profesionales

Directorio **dentro del conjunto** para profesionales y oficios (mantenimiento, servicios domésticos, asesorías) con reputación moderada.

## Activación — opt-in desde M24

| Paso | Requisito |
| --- | --- |
| 1 | Conjunto en **Capa B** con **M24** comunicaciones transaccionales operativas (no solo stub Capa A) |
| 2 | Política de datos y moderador PH designado |
| 3 | Consejo/admin activa módulo en configuración |
| 4 | Profesional acepta términos y publica perfil |

Sin M24: **no** activar vitrine en producción (canal de denuncia y avisos insuficiente).

## Privacidad y calidad

- Datos personales minimizados en listado; contacto tras acción del residente («Solicitar contacto»).
- Sin perfiles de menores; documento verificado + al menos una referencia moderada antes de «Visible».
- Denuncia de perfil → cola admin; SLA interno 5 días hábiles.

## Pricing (Capa B / C)

Alineado a [gtm-es-co.md](../programa/gtm-es-co.md):

| Tier | Capa B | Capa C |
| --- | --- | --- |
| Listado básico | Incluido (límite por categoría — p. ej. 3 activos) | — |
| Destacado categoría | — | Fee mensual COP (validar CFO) |
| Verificación expedita | — | Opcional one-time |

**No** prometer «más clientes garantizados».

## Superficie

- PWA / app **residente** + web **admin PH** (moderación).

## Gate

**G-MARKETPLACE** antes de GA comercial.

## Referencias

- [modulo-ecossistema-marketplace.md](modulo-ecossistema-marketplace.md)
- [debate-cco.md](../programa/debates/debate-cco.md) — rodada 2