---
title: Roadmap — continuidade programa (brainstorm → doc → código)
status: active
locale: pt-BR
last_updated: 2026-12-08
owner: CEO
---

# Continuidade GestiaPH — time completo + soma competitiva

**Mandato:** avançar brainstorm, planejamento e **documentação executável** alinhada a [cobertura 100 %](../../../product/cobertura-100-concorrentes.md) e [posicionamento soma](../../../product/posicionamento-soma-competidores.md). **Código** só após gate item 4 ([ceo-orquestracao](ceo-orquestracao.md)).

## 1. Norte (extraído dos concorrentes)

| Polo mercado CO | Players | GestiaPH responde com |
| --- | --- | --- |
| ERP / NIIF + DIAN | SIPHO, Helisa, PH Fácil, SmartPH | **M13**, **M35**, **M36**, partner PT (**G-FISC**) |
| Comunidade + WhatsApp | Vecindapp, ConjuntosApp, Homyco | **M6**, **M19**, apps nativas **D13** |
| UX / IA residente | Edifia, Propiedata, VecinoAI | **M14**, **M19** (human-in-loop, **G-IA**) |
| Portería + HW | Portea, Conjunto Cerrado | **M3**, **M12**, **M21** (CSO) |
| Recaudo simples | Kipo, iHabitar | **M8**, **M9** Wompi + wallets (**G-PAY**) |
| Moat GestiaPH | — | **M20–M39**, **D11–D22**, traspaso **M31**, governança **M32–M34** |

**Table stakes (interseção):** portería, PQRS, comunicados, reservas, cartera, PSE — capa **A** demo 15 min ([acta-g-scope-ceo](acta-g-scope-ceo.md)).

## 2. Equipe programa (papéis)

| Papel | Debate / spec | Foco onda 3 |
| --- | --- | --- |
| CEO | ceo-orquestracao | Prioridade, gates, merge |
| CTO | debate-cto ✅ | Blueprint, ADRs, E0 |
| CMO | debate-cmo ✅ | GTM, claims (**G-LEGAL-MKT**) |
| CPO | debate-cpo ✅ | Jornadas, wireframes, DB shells |
| CFO | debate-cfo ✅ | DIAN, NIIF, **M35** |
| Legal | debate-legal | PQRS, MSA, **G-*** legal |
| Integrações | debate-integracoes | Wompi, OEM, WA |
| Crítico | debate-critic | Gates, NO-GO épica |
| **COO** | [debate-coo](debates/debate-coo.md) | M3–M4, M7, M11, M23–M24, M18 |
| **CSO** | [debate-cso](debates/debate-cso.md) | M21, M12, M3 seguridad |
| **CHRO** | [debate-chro](debates/debate-chro.md) | M11, DPT-05, apps Campo |
| **CCO** | [debate-cco](debates/debate-cco.md) | M20, M27–M30 |
| **CCS** | [debate-ccs](debates/debate-ccs.md) | Onboarding, **M31**, SAC handoff |

## 3. Ondas de entrega (produto)

```mermaid
flowchart LR
  subgraph doc [Onda doc actual]
    D1[Cobertura C-082+]
    D2[Debates COO–CCS]
    D3[M35–M38 specs]
  end
  subgraph capaA [Capa A demo]
    A1[J1–J6 wireframes]
    A2[M3 M5 M8 mock]
  end
  subgraph capaB [Capa B piloto]
    B1[E0–E3 código]
    B2[Wompi sandbox]
  end
  subgraph capaC [Capa C GA]
    C1[E4–E6]
    C2[Gates cerrados]
  end
  doc --> capaA
  capaA --> capaB
  capaB --> capaC
```

| Onda | Critério done (doc) | Critério done (código) |
| --- | --- | --- |
| **0** | Catálogo M1–M39, cobertura **27** vendors (+ §7 nominativo), gates listados | Scaffold apenas |
| **1** | Debates wave-1 `accepted` + wave-2 debates fechados CEO | **E0** pós gate 4 |
| **2** | Wireframes P0/P1, checklists Legal borrador | E1–E2 tenant, portería, PQRS |
| **3** | M13/M35/M36 doc + G-FISC/G-PAY humano | E4 fiscal/pagos |
| **4** | M12 lab, M19 ADR IA | E6 hardware/IA |

## 4. Fila CEO (próximas 2 semanas doc-only)

| # | Owner | Entrega | Competidor / gate |
| --- | --- | --- | --- |
| 1 | COO | ✅ debate `accepted`; worker **w3** lacunas | `ctx_6676b6791b19` |
| 2 | CSO | ✅ worker **w3** | `ctx_ab153d8bc993` |
| 3 | CHRO | ✅ worker **w3** | `ctx_e5550862b785` |
| 4 | CCO | ✅ worker **w3** | `ctx_a693d0757965` |
| 5 | CCS | ✅ worker **w3** | `ctx_badd1676270b` |
| 6 | Crítico | ✅ [critico-revisao-onda-2-m37-m38](critico-revisao-onda-2-m37-m38.md); worker `ctx_97ae76a2ec08` | — |
| 7 | Legal | R32–R35 dictamen (humano) | — |
| 8 | CEO | ✅ Actas G0-1, M31 tipo, M39 disclaimers | — |
| 9 | CPO | ✅ M15/M16 spec; ✅ SST-W1 wireframe | GAP-15/21 |
| 10 | Ops | Acta roster SAC-L0 §2 nombres/tel | [acta-ops-sac-l0-roster](../../../ops/acta-ops-sac-l0-roster.md) |
| 11 | CPO | ✅ M17–M19 + debate legal/integrações `accepted` | GAP-15 |
| 12 | Ops/COO | ✅ GAP-18 status page + GAP-23 crisis + GAP-22 caja menor | G-OPS doc |
| 12b | CFO/Legal/CHRO | ✅ GAP-10 export nómina · GAP-12 RADIAN · GAP-13 firma M10/M32 | G-FISC / G-LEGAL |
| 12c | CPO | ✅ J17–J18 wireframes · GAP-11 consolidado · GAP-16 P-OTR | Paridad/nicho |
| 13 | CEO | ✅ **G-DOC-E0** acta doc completa | [acta-documentacion-lista-desarrollo-e0.md](acta-documentacion-lista-desarrollo-e0.md) |
| 14 | User | **`autorizo gate 4`** — autorizar E0 código | — |

## 5. Trazabilidade módulo ↔ épica (atualizado)

| Épica | Módulos principais | Concorrentes que validam escopo |
| --- | --- | --- |
| E0 | M1, M2, M14, M37 | RBAC todos |
| E1 | M3–M6, M33 | Vecindapp, Homyco |
| E2 | M5, M7, M10 | Ley 675 PQRS, Gestor PH |
| E3 | M8–M9, M35 | Kipo, Mi Conjunto PSE |
| E4 | M13, M35, M36, M32 | SIPHO, Helisa |
| E5 | M10, M16, M36, M38 | Vecindapp asambleas |
| E6 | M12, M19, M20, M27–M30 | SmartPH, Edifia |

## 6. Crítico (rodada CEO continuidade)

| Risco | Mitigação |
| --- | --- |
| «Desenvolvimento» interpretado como código sem gates | Gate 4 explícito; onda doc primeiro |
| Cobertura 100 % desatualizada vs M35–M38 | [cobertura-100](../../../product/cobertura-100-concorrentes.md) C-083–C-086 |
| Debates COO–CCS sem merge CEO | Status `draft` até síntese CEO neste roadmap |

**Decisão CEO:** onda 3 **doc** — debates C-level `accepted` 2026-12-08; 5 workers w3 + Crítico em execução; **nenhum** código até gate item 4.