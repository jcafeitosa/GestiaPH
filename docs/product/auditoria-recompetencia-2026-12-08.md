---
title: Re-auditoría competidores — gaps, lacunas y plano doc
status: accepted
locale: pt-BR
verified_landing: 2026-12-08
owner: CEO / CPO
sources:
  - cobertura-100-concorrentes.md
  - analise-concorrentes-completa.md
  - analise-lacunas-areas-governanca.md
---

# Re-análise 27 vendors — recursos, módulos y lacunas GestiaPH

**Mandato:** repetir inventário de **tudo o que concorrentes prometem [V]** em PH Colombia (+ padrões LATAM), confrontar **C-001–C-091** / **M1–M39** / **U1–U69**, registrar **lacunas reais** (spec, profundidade, evidência) e **plano** de documentação.

**Gate 4:** autorizado — lacunas de **código** entram em épica; esta auditoria trata **spec + evidência comercial**.

---

## 1. Metodologia (rodada 2026-12-08)

| Passo | Ação |
| --- | --- |
| 1 | Ler matriz canónica [cobertura-100-concorrentes.md](cobertura-100-concorrentes.md) + fichas [analise-concorrentes-completa.md](analise-concorrentes-completa.md) |
| 2 | Re-scrape HTTP landings (HTML → keywords es-CO) nos domínios das fichas |
| 3 | Cruzar keywords novos com `C-###`; se já mapeado → **lacuna profundidade**; se novo → candidato `C-092+` |
| 4 | Classificar lacuna: **DOC** (falta spec), **PROF** (só marketing/login), **ENT** (gate/código), **EXT** (demo humana) |
| 5 | Atualizar fichas + [plano-acao-gaps-competencia.md](../archive/2026-12/programa/plano-acao-gaps-competencia.md) |

**Limitação:** scrape não substitui demo com login; itens **PROF** permanecem até registro em `brain/` (post `npm run brain:bootstrap`).

---

## 2. Verificación landing (amostra prioritária)

| Vendor | HTTP | Dominio usado | Keywords nuevos vs ficha anterior | Mapeo GestiaPH |
| --- | --- | --- | --- | --- |
| PH Fácil | 200 | phfacil.com | transparencia, firma, document | M32, M36, M16 |
| **Propi** | 200 | propi.co | **licit**, concili, parking | **M32**, **M35**, M7 ext. |
| Edifia | 200 | edifia.com.co | (alineado) | M10–M19 |
| Vecindapp | 200 | vecindapp.com.co | **licit**, concili, proveed | M32, M35, M24 |
| **Portea** | 200 | portea.com.co | **marketplace**, **licit**, **reloj** | M27–M30, M32, **M39** |
| Kipo | 200 | kipo.app | citofon, licit, manten (copy ampliado) | M15, M32, M11 — ficha atualizada |
| Copropio | 200 | copropio.app | licit (copy) | M32 patrón |
| Homyco | 200 | **homyco.com.co** | — | homyco.com inaccesible |
| Mi Conjunto | 200 | miconjunto.com | — | ficha OK |
| ComunidadFeliz | 200 | comunidadfeliz.com | — | precios aún sin HTML público |
| Edifito | 200 | edifito.com | transparencia | M32 |
| Gestor PH | 200 | gestorph.com | transparencia | M10, M32 |
| Neivor | 200 | neivor.com | HTML mínimo (SPA) | **GAP-C07** demo |
| SmartPH | 403 | smartph.co (sin UA) | — | ver **§2.1** retry |
| ConjuntosApp | falla | conjuntosapp.com / www | — | ver **§2.1** retry |

### 2.1 Retry CEO — GAP-C02 / GAP-C05 (2026-12-08 UTC)

| Vendor | HTTP | URL canónica | Causa rodada anterior | Keywords landing (HTML, UA Chrome) | Estado GAP |
| --- | --- | --- | --- | --- | --- |
| **ConjuntosApp** | **200** | `https://conjuntosapp.co` | Scrape a **`conjuntosapp.com`** → NXDOMAIN; ficha já apontava **.co** | visitantes QR, PQRS, reservas, **encuestas**, citofonía, cartera/mora, parqueadero, mantenimiento, conciliación pagos, IA informes | **GAP-C02 cerrado** (EXT); demo login **PROF** pendiente |
| **SmartPH** | **200** | `https://smartph.co` (apex + UA) | 403 sin User-Agent; **`www.smartph.co`** → Cloudflare «prohibited IP» | Sophi IA, VoIP citofonía, portería, PQRS, asambleas, import/export cartera, cobranza, acuerdos, **exógena/DIAN** (copy), conciliación, Siigo (copy) | **GAP-C05 mitigado** — scrape automático OK no **apex**; **www** ignorar; demo login **PROF** (profundidade DIAN vs SIPHO) |

**SOP re-scrape trimestral:** sempre URL da ficha; `curl -L` + `User-Agent` browser; não usar host **www** se apex responder e www bloquear.

Vendors sin re-scrape completo nesta rodada: próximo trimestre repetir los **27** com SOP §2.1.

---

## 3. Veredicto cobertura atómica (C / M)

| Dimensión | Estado doc 2026-12-08 | Lacuna restante |
| --- | --- | --- |
| Capacidades **C-001–C-091** | Cada `[V]` histórico tem **U# + M#** | Nenhum **C** nuevo obrigatório nesta rodada |
| Módulos **M1–M39** | Spec + debates CEO | **ENT** = implementação pós-E0 |
| Moats **D1–D22** | Documentados | Marketing não prometer ENT antes de gate |
| **27/27 vendors** fila §3 | ● DOC | **PROF** em ~12 vendors (fiscal, IA, HW) |

**Conclusão CEO:** continua **100 % cobertura documental** de capacidades de mercado; lacunas abertas são **profundidade comercial** e **execução**, não módulos órfãos.

---

## 4. Lacunas competitivas (GAP-C01–C12)

Distintas de **GAP-01–24** (governança interna). Foco: **vs concorrentes**.

| ID | Lacuna | Tipo | Risco comercial | Plano |
| --- | --- | --- | --- | --- |
| **GAP-C01** | Profundidade **DIAN/NIIF nativo** Propi, PH Fácil, Kipo vs **M13** | PROF | RFP fiscal | Matriz demo [matriz-demo-profundidade-vendors.md](matriz-demo-profundidade-vendors.md) |
| **GAP-C02** | **ConjuntosApp** dominio inaccesible en scrape | ~~EXT~~ **cerrado** 2026-12-08 | Confusão `.com` vs **`.co`** | Usar `conjuntosapp.co`; demo SMB **PROF** (fiscal) |
| **GAP-C03** | **Portea** promete marketplace + licit + reloj en landing | DOC✅ | Paridad narrativa | Ficha §10 + battlecard + M39 §Paridad — demo **PROF** |
| **GAP-C04** | **Propi/Vecindapp** copy **licitación/transparencia** sin probar workflow M32 | PROF | Pitch Properix/Edifito | Demo M32 Parte B vs landing |
| **GAP-C05** | **SmartPH/Sophi** 403 en scrape automático | ~~EXT~~ **mitigado** 2026-12-08 | Falta UA; www bloqueado | Scrape **smartph.co** + UA; demo P1 login + nota brain |
| **GAP-C06** | **Kipo.app** amplió copy operativo (citofonía, mantenimiento) | DOC✅ | Subestimar Kipo | Ficha #15 + U11 conciliación |
| **GAP-C07** | **Neivor** landing SPA vacía para SEO | PROF | Suite inmobiliaria | Demo Neivor cobros; fila #23 |
| **GAP-C08** | **ComunidadFeliz / Admina** sin tarifa en HTML | EXT+DOC | Precios RFP | [guia-cotizacion-gap-c08.md](guia-cotizacion-gap-c08.md) · precios actualizados |
| **GAP-C09** | **Capa A/B/C** — spec 100 % ≠ app residente/App Store | ENT | Venta soma antes de código | Épicas E0–E6 + posicionamento |
| **GAP-C10** | **OCR Copropio**, **Golden Pass iHabitar** solo validados en research antigo | DOC✅ checklist | Paridad fintech | [checklist-demo-gap-c10-fintech-hw.md](checklist-demo-gap-c10-fintech-hw.md) + demo P2 |
| **GAP-C11** | **GeoVictoria/Buk** horizontales vs **M39** integrado | PROF | RH enterprise | [benchmark-asistencia-geovictoria-buk.md](benchmark-asistencia-geovictoria-buk.md) + piloto |
| **GAP-C12** | Registro **post-demo** no en `brain/` | EXT | Pérdida conocimiento | brain:bootstrap + plantilla demo |

---

## 5. Matriz vendor → lacuna PROF (prioridad demo)

| Prioridad | Vendors | Ejes a validar en login |
| --- | --- | --- |
| **P0** | SIPHO, PH Fácil, Propi, Portea | DIAN, asambleas, portería+citofonía |
| **P1** | SmartPH, Edifia, Mi Conjunto, Kipo | IA, conciliación, wallets |
| **P2** | ConjuntosApp, Homyco, Copropio, iHabitar | HW, OCR, Golden Pass |
| **P3** | Helisa, Copropiedad.co, Properix, ComunidadFeliz | ERP, API, LATAM |
| **P4** | Neivor, Edifito, Gestor PH | Nicho transparencia / asambleas |

Detalle por checklist: [matriz-demo-profundidade-vendors.md](matriz-demo-profundidade-vendors.md).

---

## 6. Ações doc cerradas nesta rodada

- Ficha **Portea** (#10): marketplace, licitación, reloj → M27–M30, M32, M39.
- Ficha **Kipo** (#15): citofonía/mantenimiento en copy 2026-12-08.
- **Propi** #27: licit/concili en landing → enlaces M32/M35.
- Novo **matriz-demo-profundidade-vendors.md** (checklist P0–P4).
- **plano-acao-gaps-competencia.md** (programa).
- **G-COVERAGE** evidencia actualizada en critico-consolidado.

**Continuación lacunas (CEO 2026-12-08):**

- Wireframes M32 **Parte B** (GAP-C04 paridad licit/transparencia).
- Matriz portal **§Comparativo** Edifito / Gestor PH / Propi / Vecindapp.
- M39 **§Paridad** Portea «reloj» + GAP-C11.
- Battlecards: Vecindapp, Edifito, Gestor PH, SmartPH, ConjuntosApp.
- [plantilla-registro-demo-vendor.md](plantilla-registro-demo-vendor.md) (**GAP-C12** doc versionada).
- Precios públicos: fila **Portea**.
- [guia-cotizacion-gap-c08.md](guia-cotizacion-gap-c08.md) + scrape **ComunidadFeliz** / **Admina.com.co**.
- [checklist-demo-gap-c10-fintech-hw.md](checklist-demo-gap-c10-fintech-hw.md).
- [runbook-demos-competencia-p0-p1.md](../archive/2026-12/programa/runbook-demos-competencia-p0-p1.md).
- Battlecards **Neivor, Copropio, iHabitar, ComunidadFeliz, Admina**.

**Rodada scrape GAP-C08 (2026-12-08):** `comunidadfeliz.co` 200 sin COP en HTML (CTA Cotizar); `admina.com.co` 200 IA WhatsApp sin tarifa; `admina.com` vacío — ver [guia-cotizacion-gap-c08.md](guia-cotizacion-gap-c08.md).

**Abiertas (ejecución humana):** GAP-C01/C04/C07/C10/C11 **PROF** → [runbook P0–P3](../archive/2026-12/programa/runbook-demos-competencia-p0-p1.md); GAP-C08 tabla precios post-cotización; GAP-C09 código.

---

## 7. O que não é lacuna (reafirmação)

| Promesa competidor | GestiaPH |
| --- | --- |
| CFDI México | Excluido CO |
| Siigo como núcleo obligatorio | U32 migración |
| Paywall residente tipo iHabitar | D10 app incluida B2B |
| Admina / PH360 | §28 placeholder |

---

## 8. Crítico (3 bullets)

- **Riscos:** marketing copiar **licitación nativa** de Portea/Propi antes de M32 ENT.
- **Falta evidência:** 12 demos P0–P1 sin registrar.
- **Decisión CEO:** mantener **100 % doc C/M**; investir Q1 em **GAP-C01/C04/C11** demos + battlecards; código segue blueprint E0.

---

## Referencias

- [cobertura-100-concorrentes.md](cobertura-100-concorrentes.md)
- [plano-acao-gaps-competencia.md](../archive/2026-12/programa/plano-acao-gaps-competencia.md)
- [critico-consolidado.md](../archive/2026-12/programa/critico-consolidado.md) — G-COVERAGE