# Programa CEO — kickoff desenvolvimento GestiaPH

Hub do programa orquestrado (brainstorm → documentação → implementação). Índice rápido: [index.md](index.md).

**Agentes:** antes de workers Orca, ler **`skill://orchestration`** e **`skill://orca-cli`**; SOP [agent-orchestration-orca.md](../sop/agent-orchestration-orca.md). Continuidade: [roadmap-programa-continuidade.md](roadmap-programa-continuidade.md).

## Mandato CEO (vigente)

| Permitido | Fuera de alcance |
| --- | --- |
| `docs/programa/**`, `docs/product/**`, `docs/architecture/**` | GA **E1–E6** sin gates G-* |
| **E0** código (gate 4 ✅) | Marketing público sin dictamen legal |
| Pilares externos resueltos doc | [acta-resolucion-pilares-externos-ceo.md](acta-resolucion-pilares-externos-ceo.md) |

La fase actual **alinea** mercado Colombia, competencia, riesgos legales de copy y priorización en documentación. Cierre por módulo → spec OpenKnowledge → recién entonces épica de ingeniería. Marketing GA: checklist [debate-legal](debates/debate-legal.md).

| Documento | Conteúdo |
| --- | --- |
| [ceo-orquestracao.md](ceo-orquestracao.md) | Equipe virtual, rodadas 1–10, papel do **Crítico** |
| [equipe-contratada.md](equipe-contratada.md) | **Hire Orca** — dispatch IDs e worktrees |
| [workers/](workers/) | Specs por agente OMP |
| [debates/](debates/) | `debate-cto`, `cmo`, `cpo`, `cfo`, `critic`, `legal`, `integracoes` (merge CEO 2026-12-07) |
| [catalogo-modulos.md](catalogo-modulos.md) | M1–M39, épicas E0–E6 + UX-D1–UX-D9 |
| [matriz-completude-documentacao.md](matriz-completude-documentacao.md) | Auditoria specs completas vs parciais |
| [../product/indice-modulos-gestion-conjunto.md](../product/indice-modulos-gestion-conjunto.md) | Seguridad, jurídico, patrimonio, proveedores, convivencia, seguros |
| [../product/cobertura-100-concorrentes.md](../product/cobertura-100-concorrentes.md) | Matriz **27** vendors + §7 nominativo → M/U/C (100 % spec) |
| [../product/auditoria-recompetencia-2026-12-08.md](../product/auditoria-recompetencia-2026-12-08.md) | Re-auditoría + **GAP-C01–C12** |
| [plano-acao-gaps-competencia.md](plano-acao-gaps-competencia.md) | Plano demo, battlecards, épico |
| [dashboards-personas.md](dashboards-personas.md) | Personas, widgets MVP demo, roadmap superficies |
| [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md) | L1/L2/L3, shells DB-A–F, módulos × dashboard |
| [jornadas-usuario.md](jornadas-usuario.md) | J1–J18; wireframes [J1–J6](wireframes-texto-j1-j6.md) · [J17–J18](wireframes-texto-j17-j18-citofonia-documentos.md) · [M27–M30](wireframes-texto-m27-m30-marketplace.md) · [M31](wireframes-texto-m31-traspaso-administradora.md) |
| [acta-g-scope-ceo.md](acta-g-scope-ceo.md) | Acta capas A/B/C (G-SCOPE) |
| [acta-g0-1-renumeracion-catalogo.md](acta-g0-1-renumeracion-catalogo.md) | G0-1 M# vs INT-* vs OPS-WF |
| [acta-documentacion-lista-desarrollo-e0.md](acta-documentacion-lista-desarrollo-e0.md) | **G-DOC-E0** — doc completo para E0 |
| [matriz-plano-debate-aprovacao.md](matriz-plano-debate-aprovacao.md) | Plano + debate + CEO por fatia |
| [acta-aprovacao-programa-documental-ceo.md](acta-aprovacao-programa-documental-ceo.md) | **G-PROGRAM-DOC** — programa documental fechado |
| [acta-tipo-traspaso-administradora.md](acta-tipo-traspaso-administradora.md) | Plantilla M31 (G-MIGRATION-ADMIN) |
| [gtm-es-co.md](gtm-es-co.md) | GTM, pricing, objeciones (rodada 8) |
| [critico-consolidado.md](critico-consolidado.md) | Gates G-*; épicas E0–E6 |
| [acta-resolucion-pilares-externos-ceo.md](acta-resolucion-pilares-externos-ceo.md) | Abogado CO, DIAN piloto, lab H1, Ops actas |
| [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md) | **Judge** — rubrica e veredictos D1–D5 + G-SCOPE |
| [omp-modelos-jev.md](omp-modelos-jev.md) | **JEV 1.4** (OpenRouter/OMP) e fallback **free** (OpenCode Go) |
| [decisoes-pendentes-integracoes.md](decisoes-pendentes-integracoes.md) | D1–D5 encerradas (`decided`) |
| [acta-lab-h1-hardware.md](acta-lab-h1-hardware.md) | Acta lab ZKTeco + Hikvision (G-HW-OEM) |
| [revisao-cruzada-integracoes.md](revisao-cruzada-integracoes.md) | Checklist segurança / legal / CPO pós-docs |
| Brief asesor legal externo | [brief-revision-asesor-legal-co.md](debates/brief-revision-asesor-legal-co.md) · **paquete índice** [paquete-revision-legal-externa.md](paquete-revision-legal-externa.md) |
| Paquete CFO fiscal/Wompi | [paquete-brief-cfo-fiscal-pagos.md](paquete-brief-cfo-fiscal-pagos.md) |
| Acta Ops SAC-L0 roster | [acta-ops-sac-l0-roster.md](../ops/acta-ops-sac-l0-roster.md) — nombres/tel ⬜ |
| Precios públicos competencia | [competencia-precios-publicos.md](../product/competencia-precios-publicos.md) — captura 2026-12-07 |
| [../architecture/blueprint-desenvolvimento.md](../architecture/blueprint-desenvolvimento.md) | C4, bounded contexts |
| [../architecture/adr/README.md](../architecture/adr/README.md) | ADR-001 a ADR-004 |

Produto existente em `docs/product/` permanece fonte de verdade de requisitos; este programa **consolida** para execução.

---

---
title: Programa GestiaPH — worktree CFO
status: idle
sync_main: 2026-12-08
mandato: doc-only — sin apps/ ni código
---

# Worktree CFO — idle

**Canon:** `main` (`orca/projects/GestiaPH`). **D1/D2** cerradas ([Judge](judge-avaliacao-decisoes.md), [decisiones](decisoes-pendentes-integracoes.md)).

## Fiscal (canon local)

| Documento | Ruta |
| --- | --- |
| Debate CFO | [debates/debate-cfo.md](debates/debate-cfo.md) |
| Módulo E4 | [modulo-contabilidad-dian-niif.md](../product/modulo-contabilidad-dian-niif.md) |
| Ingeniería DIAN | [dian-facturacion-electronica.md](../engineering/dian-facturacion-electronica.md) |
| ADR-003 | [ADR-003-dian-strategy.md](../architecture/adr/ADR-003-dian-strategy.md) |

## Milestone G-FISC (humano)

| Plantilla | Uso |
| --- | --- |
| [acta-milestone-g-fisc.md](acta-milestone-g-fisc.md) | Cerrar **§3–§5** (shortlist PT firmado o piloto habilitación DIAN) |
| [template-rfp-pt-dian.md](template-rfp-pt-dian.md) | Completar **solo después** de acta cerrada — no autocompletar en worktree |

**Siguiente humano:** cerrar acta G-FISC **o** esperar dispatch CEO Wompi con CTO (`ceo-orquestracao.md` ítem 2 en main).

**Agente CFO:** parado; no RFP completo ni edits salvo dispatch CEO.

---

# Programa CEO — kickoff desenvolvimento GestiaPH

Hub do programa orquestrado (brainstorm → documentação → implementação).

| Documento | Conteúdo |
| --- | --- |
| [ceo-orquestracao.md](ceo-orquestracao.md) | Equipe virtual, rodadas 1–10, papel do **Crítico** |
| [equipe-contratada.md](equipe-contratada.md) | **Hire Orca** — dispatch IDs e worktrees |
| [workers/](workers/) | Specs por agente OMP |
| [debates/](debates/) | `debate-cto`, `cmo`, `cpo`, `cfo`, `critic`, `legal`, `integracoes` (merge CEO 2026-12-07) |
| [catalogo-modulos.md](catalogo-modulos.md) | M1–M14, épicas E0–E6 + UX-D1–UX-D8 (debate CPO) |
| [dashboards-personas.md](dashboards-personas.md) | Personas, widgets MVP demo, roadmap superficies |
| [jornadas-usuario.md](jornadas-usuario.md) | J1–J6 demo + J7–J10 producto; pendiente Figma J1–J6 |
| [gtm-es-co.md](gtm-es-co.md) | GTM, pricing, objeciones (rodada 8) |
| [critico-consolidado.md](critico-consolidado.md) | Gates + **GO E0** |
| [decisoes-pendentes-integracoes.md](decisoes-pendentes-integracoes.md) | 5 votações integrações |
| [../architecture/blueprint-desenvolvimento.md](../architecture/blueprint-desenvolvimento.md) | C4, bounded contexts |
| [../architecture/adr/README.md](../architecture/adr/README.md) | ADR-001 a ADR-004 |

Produto existente em `docs/product/` permanece fonte de verdade de requisitos; este programa **consolida** para execução.

---

# Programa CEO — kickoff desenvolvimento GestiaPH

Hub do programa orquestrado (brainstorm → documentação → implementação).

| Documento | Conteúdo |
| --- | --- |
| [ceo-orquestracao.md](ceo-orquestracao.md) | Equipe virtual, rodadas 1–10, papel do **Crítico** |
| [equipe-contratada.md](equipe-contratada.md) | **Hire Orca** — dispatch IDs e worktrees |
| [workers/](workers/) | Specs por agente OMP |
| [debates/](debates/) | `debate-cto`, `cmo`, `cpo`, `cfo`, `critic`, `legal`, `integracoes` (merge CEO 2026-12-07) |
| [catalogo-modulos.md](catalogo-modulos.md) | M1–M14, épicas E0–E6 + UX-D1–UX-D8 (debate CPO) |
| [dashboards-personas.md](dashboards-personas.md) | Personas, widgets MVP demo, roadmap superficies |
| [jornadas-usuario.md](jornadas-usuario.md) | J1–J6 demo + J7–J10 producto; pendiente Figma J1–J6 |
| [gtm-es-co.md](gtm-es-co.md) | GTM, pricing, objeciones (rodada 8) |
| [critico-consolidado.md](critico-consolidado.md) | Gates + **GO E0** |
| [decisoes-pendentes-integracoes.md](decisoes-pendentes-integracoes.md) | 5 votações integrações |
| [../architecture/blueprint-desenvolvimento.md](../architecture/blueprint-desenvolvimento.md) | C4, bounded contexts |
| [../architecture/adr/README.md](../architecture/adr/README.md) | ADR-001 a ADR-004 |

Produto existente em `docs/product/` permanece fonte de verdade de requisitos; este programa **consolida** para execução.

---

# Programa CEO — kickoff desenvolvimento GestiaPH

Hub do programa orquestrado (brainstorm → documentação → implementação).

| Documento | Conteúdo |
| --- | --- |
| [ceo-orquestracao.md](ceo-orquestracao.md) | Equipe virtual, rodadas 1–10, papel do **Crítico** |
| [equipe-contratada.md](equipe-contratada.md) | **Hire Orca** — dispatch IDs e worktrees |
| [workers/](workers/) | Specs por agente OMP |
| [debates/](debates/) | `debate-cto`, `cmo`, `cpo`, `cfo`, `critic`, `legal`, `integracoes` (merge CEO 2026-12-07) |
| [catalogo-modulos.md](catalogo-modulos.md) | M1–M14, épicas E0–E6 + UX-D1–UX-D8 (debate CPO) |
| [dashboards-personas.md](dashboards-personas.md) | Personas, widgets MVP demo, roadmap superficies |
| [jornadas-usuario.md](jornadas-usuario.md) | J1–J6 demo + J7–J10 producto; pendiente Figma J1–J6 |
| [gtm-es-co.md](gtm-es-co.md) | GTM, pricing, objeciones (rodada 8) |
| [critico-consolidado.md](critico-consolidado.md) | Gates + **GO E0** |
| [decisoes-pendentes-integracoes.md](decisoes-pendentes-integracoes.md) | 5 votações integrações |
| [../architecture/blueprint-desenvolvimento.md](../architecture/blueprint-desenvolvimento.md) | C4, bounded contexts |
| [../architecture/adr/README.md](../architecture/adr/README.md) | ADR-001 a ADR-004 |

Produto existente em `docs/product/` permanece fonte de verdade de requisitos; este programa **consolida** para execução.