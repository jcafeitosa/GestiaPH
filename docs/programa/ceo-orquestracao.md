---
title: CEO — orquestração de agentes e rodadas de debate
status: active
locale: pt-BR
started: 2026-12-09
---

# Programa CEO GestiaPH

**Objetivo:** sair do brainstorm com **documentação executável** (módulos, dashboards, mermaid, fases) para iniciar desenvolvimento sem ambiguidade.

**Desenho integral (revisão 2026-12-08):** [desenho-projeto-completo.md](../architecture/desenho-projeto-completo.md)

**Runtime produto:** GAOS nativo + **OpenBot via plugin** ([ADR-015](../architecture/adr/ADR-015-integracao-openbot-plugin.md)); sem Orca, sem fork ([ADR-014](../architecture/adr/ADR-014-runtime-nativo-sem-orca-openbot.md)). Integração: [integracion-openbot-plugin.md](../engineering/integracion-openbot-plugin.md) · auditoría M1–M39, épicas E0–E6.

**CEO (coordenador):** agente principal na worktree `GestiaPH`. **Papéis programa** (CTO, CMO, CPO, CFO, Crítico, …): documentação por rodadas — **não** implica Orca/OpenBot no produto.

## Equipe contratada (papéis)

| Papel | ID | Responsabilidade | Entregável principal |
| --- | --- | --- | --- |
| **CEO** | ceo | Priorização, síntese, gates | Este programa + merges |
| **CTO** | cto | Arquitetura, domínios, dados, MQTT, API | `architecture/blueprint-desenvolvimento.md` |
| **CMO** | cmo | GTM, pricing narrative, es-CO messaging | Seção GTM + `marca-gestiaph` alinhada |
| **CPO / UX** | cpo | Jornadas, dashboards, IA de produto | `dashboards-personas.md` + wireframes texto |
| **CFO / Contador (produto)** | cfo | DIAN, NIIF, cartera↔libro | Validação `modulo-contabilidad-dian-niif` |
| **Crítico** | critic | Challenge em **toda** rodada | Bloco **Crítico:** em cada doc + `rodada-*-critica.md` |
| **COO** | coo | Operaciones conjunto, portería, patrimonio, proveedores | `debate-coo.md` + specs M4/M7 operativos |
| **CSO** | cso | Seguridad física, M21, hardware M12 | `debate-cso.md` + gates G-HW-OEM / Habeas |
| **CHRO** | chro | RH DPT-05, M11, App Campo | `debate-chro.md` + hubs RH |
| **CCO** | cco | Marketplace, Ads, medios M20, M27–M30 | `debate-cco.md` |
| **CCS** | ccs | Onboarding L1/L2, M31 traspaso | `debate-ccs.md` + `playbook-onboarding-cliente.md` |
| **System Designer** | sd | Contextos, NFR, limites consistência | `debate-sd.md` + `architecture/mapa-contextos-nfr.md` |
| **Arquiteto de soluções** | sa | Vista L0–L3, capas A/B/C, RFP | `debate-sa.md` + `architecture/vistas-solucao-l0-l3.md` |
| **Design Patterns** | dp | Catálogo padrões / anti-padrões código | `debate-dp.md` + `engineering/catalogo-padroes-gestiaph.md` |

**Rodadas transversais (presença obrigatória):** Crítico em todas; **SD** em R4/R6/R9; **SA** em R1/R6/R8/R10; **DP** em R4/R7 e revisão padrões E0.2+.

Regra: **nenhuma rodada fecha** sem subseção `## Crítico (rodada N)` com pelo menos: *riscos*, *o que falta evidência*, *decisão pendente*.

## Rodadas (5–10 por eixo)

Cada **eixo** debate 5–10 idas e vindas; o Crítico comenta ao fim de cada uma.

| Rodada | Eixo | Participantes | Meta de saída |
| --- | --- | --- | --- |
| **R1** | Visão e soma competitiva | CEO, CMO, Crítico | Posicionamento e público comprador fechados |
| **R2** | Catálogo de módulos | CPO, CTO, Crítico | Lista M1–M30 priorizada |
| **R3** | Dashboards e apps | CPO, CMO, Crítico | 6 personas com KPIs e navegação |
| **R4** | Arquitetura e multi-tenant | CTO, **SD**, **DP**, Crítico | C4 + RLS + event bus + mapa contextos |
| **R5** | Dados e integrações | CTO, CFO, Crítico | Wompi, DIAN, OEM acceso |
| **R6** | Faseamento MVP→GA | CEO, CTO, CPO, **SA**, Crítico | Ondas 1–4 com critérios de done |
| **R7** | Segurança e compliance | CTO, CFO, Crítico | Habeas Data, auditoría, PCI |
| **R8** | GTM e pricing | CMO, CEO, Crítico | Segmentos CO, mensagem es-CO |
| **R9** | Riscos e dependências | Todos + Crítico | Top 10 riscos + mitigação |
| **R10** | Go / no-go dev | CEO, Crítico | Checklist “pode codar Épica E1” |

**R1 concluída (síntese CEO):** GestiaPH = [soma + moat](../product/posicionamento-soma-competidores.md); comprador **empresa administradora**; mercado **100 % CO**.

## Estado atual das rodadas

| Rodada | Status | Artefato |
| --- | --- | --- |
| R1 | Done (CEO) | `posicionamento-soma-competidores.md`, `analise-concorrentes-completa.md` |
| R2 | Done (CEO + CPO `task_eae7e5db30d3`; **M20** CEO 2026-12-08) | [catalogo-modulos.md](catalogo-modulos.md), [modulo-medios-indoor](../product/modulo-medios-indoor.md) |
| R3 | Done (CEO + CPO) | [dashboards-personas.md](dashboards-personas.md), [jornadas-usuario.md](jornadas-usuario.md) |
| R4 | Done (CEO draft) | [blueprint-desenvolvimento.md](../architecture/blueprint-desenvolvimento.md) |
| R5 | Done (CEO) | ADR-001–004 |
| R6 | Done (CEO) | Épicas E0–E6 |
| R7 | Done (CEO) | ADR-003 compliance gate |
| R8 | Done (CEO) | `gtm-es-co.md` expandido |
| R9 | Done (CEO 2026-12-08) | Síntese abaixo + [capas A/B/C](../product/posicionamento-soma-competidores.md#41-capas-comerciais-a--b--c) |
| R10 | Done (CEO 2026-12-08) | Veredicto **GO documentação** / **NO-GO código** + [13 gates](critico-consolidado.md) |

## R9 — Riscos e dependências (síntese CEO)

**Top 10 riscos** (ordem de impacto em primeiro cliente pagador + GA):

| # | Risco | Dependência externa | Mitigação (doc / processo) | Gate |
| --- | --- | --- | --- | --- |
| 1 | Fuga multi-tenant (dados cruzados entre copropiedades) | — | ADR-001, teste CI merge blocker, Redis/MQTT prefix | G-TENANT |
| 2 | Promessa fiscal/DIAN sem habilitación real | PT DIAN (#2 [decisões](decisoes-pendentes-integracoes.md)) | ADR-003, sandbox por `coproperty_id`, human sign-off NIIF | G-FISC |
| 3 | Pagos Wompi em produção sem titular jurídico claro | Wompi + NIT (#1 decisões) | ADR-002, outbox idempotente, recibo ≠ FE | G-PAY |
| 4 | Hardware “5 OEM” sem referência certificada | Lab H1 ZKTeco/Hikvision | ADR-004, acta [lab H1](acta-lab-h1-hardware.md), edge (#4) | G-HW-OEM |
| 5 | MQTT anônimo / ACL fraca em prod | Broker Mosquitto (#5 decisões) | mTLS, tópicos `gestiaph/{coproperty_id}/#` | G-HW-OEM |
| 6 | Scope infinito (“soma de todos”) | — | Capas A/B/C + checklist U1–U55 por onda | G-SCOPE |
| 7 | Copy Ley 675 / habeas / biometría | Advogado CO | [debate-legal](debates/debate-legal.md), disclaimers asamblea | G-LEGAL-* |
| 8 | SLA portería / MQTT sem runbook | Ops | Runbook P1 (G-OPS em progresso) | G-OPS |
| 9 | IA em marketing sem grounding | — | RAG tenant, human-in-the-loop PQRS | G-IA |
| 10 | Staging inexistente antes dia 45 | Infra | Compose staging espelho antes E0 merge prod | G-STAGING |

**Dependências críticas em cadeia (não paralelizáveis para GA E4/E6):**  
`D1 Wompi titular` → piloto cobro sandbox → ledger M8/M9 → `D2 PT DIAN` → FE tenant → pacote asamblea M10.  
`D4 edge acceso` + `D5 MQTT prod` → ingest M12 → portería event-driven M3.

**Worker Integrações (`task_5c5783fddb0a`):** ADRs canônicos, stub WhatsApp — merge CEO confirmado. **Judge (2026-12-08):** [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md) + [decisoes-pendentes-integracoes.md](decisoes-pendentes-integracoes.md) `decided`.

## R10 — Go / no-go (programa e desenvolvimento)

| Veredicto | Escopo | Condição |
| --- | --- | --- |
| **GO** | Documentação programa, debates, ADRs, jornadas, GTM | Itens 1–3 do [gate E0](#gate-para-abrir-implementação-e0) ✅ |
| **GO condicionado** | Wireframes texto J1–J6 ✅; M21–M26 ✅; M27–M30 ✅; M31 ✅; gates legais em draft | Sem `apps/` até item 4 |
| **NO-GO** | Código `apps/*`, migrations domínio, MQTT/Wompi prod | Até ordem explícita do usuário **e** gates da épica alvo |
| **NO-GO GA** | E4 fiscal, E4 pagos, E6 asambleas/hardware full | Ver [mapa épica → gates](critico-consolidado.md#mapa-gate--veredicto-épica-snapshot) |

**Congelamento de escopo comercial:** vendas e demo usam **Capa A** (P0); contrato MSA só promete **Capa B** após gates G-LEGAL-MSA; **Capa C** (moat D1–D12) só em anexo enterprise com G-FISC, G-PAY, G-HW-OEM cumpridos.

## Decisión CEO — Cambio de administradora M31 (2026-12-08)

| Decisión | Valor |
| --- | --- |
| Flujo | **Tres consentimientos:** copropiedad + administradora **saliente** + administradora **entrante** |
| Migración | **Completa** por `coproperty_id` estable (historial operativo, jurídico, cartera, M1–M30 local) |
| UI | Asistente en `/admin` (L2) y centro traspasos en `/director` (L1); enlace desde M28 |
| Gate | **G-MIGRATION-ADMIN** + **G-LEGAL-OPS** / **G-FISC** en corte |
| Spec / UX | [modulo-cambio-administradora.md](../product/modulo-cambio-administradora.md) · wireframes [M31](wireframes-texto-m31-traspaso-administradora.md) · jornada **J16** |

## Decisión CEO — Dashboards integrados por relación cliente (2026-12-08)

| Decisión | Valor |
| --- | --- |
| Modelo | **L0** operador GestiaPH → **L1** cliente plataforma → **L2** conjuntos → **L3** residentes/comunidad |
| Shells | **DB-0** plataforma `/platform` · **DB-A** portfolio `/director` · **DB-B** conjunto `/admin` · **DB-C** contador · **DB-D** consejo (fase 2) · apps **DB-E/F** |
| Integración | Biblioteca widgets M14 (`scope` platform/portfolio/coproperty/unit) + drill-down portfolio→sede; soporte L0 auditado hacia L2 |
| Doc | [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md) · [mapa-dashboards-completo.md](mapa-dashboards-completo.md) · [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md) · [dashboards-personas.md](dashboards-personas.md) |
| Gate ops | **G-PLATFORM-ADMIN** antes de GA del console interno |

## Decisión CEO — Marketplace vitrine, Ads y parceiros (2026-12-08)

| Módulo | Función |
| --- | --- |
| **M27** | Vitrine profissionais (cadastros prestadores M24, opt-in) |
| **M28** | Administradoras licenciadas visibles para conjuntos |
| **M29** | Servicio completo Ads (inventario app, M6, M20, M28) |
| **M30** | Catálogo parceiros en app residentes; gestión completa conjunto |

Hub: [modulo-ecossistema-marketplace.md](../product/modulo-ecossistema-marketplace.md). Moat **D15** / **U58–U61** / **C-072–C-075**. Gates **G-MARKETPLACE**, **G-ADS**. Capa **C** para Ads pleno.

## Decisión CEO — Departamentos completos por perfil (2026-12-08)

| Decisión | Valor |
| --- | --- |
| Modelo | **DPT-01–DPT-15** × perfiles **P-ADM, P-COP, P-AUTO, P-CON, P-RES, P-CAM, P-CTR, P-OTR** |
| RH / Jurídico / Financiero / Administrativo | Specs hub dedicados + módulos M1–M26 existentes |
| Doc canónico | [modelo-departamentos-perfil-cliente.md](../product/modelo-departamentos-perfil-cliente.md) |
| Moat | **D14** / **U57** / **C-071** |
| Código | Feature flags M2 por paquete; sin `apps/` hasta gate 4 |

## Decisión CEO — Apps nativas iOS (Swift) + Android (Kotlin) (2026-12-08)

| Decisión | Valor |
| --- | --- |
| Plataformas | **Swift/SwiftUI** (iOS) · **Kotlin/Compose** (Android) |
| Apps tienda | **Residente** + **Campo** (2 por OS; no 5–6 íconos) |
| Admin / director / contador | **Web** responsive |
| Spec | [modulo-apps-moviles-nativas.md](../product/modulo-apps-moviles-nativas.md) · [apps-mobile-ios-android.md](../engineering/apps-mobile-ios-android.md) |
| Moat | **D13** / **U56** / **C-070** |
| Código | Carpetas `apps/ios-*` / `apps/android-*` **después** gate item 4; Capa A demo puede ser web |

## Decisión CEO — M21–M26 gestión integral conjunto (2026-12-08)

| Módulo | Área |
| --- | --- |
| **M21** | Seguridad operativa (incidentes, pánico, rondas, CCTV ref.) |
| **M22** | Gestión jurídica (expedientes, contratos, plazos) |
| **M23** | Patrimonio y activos bienes comunes |
| **M24** | Proveedores y contratación |
| **M25** | Convivencia y sanciones |
| **M26** | Seguros y riesgos |

**Moat D12.** Índice: [indice-modulos-gestion-conjunto.md](../product/indice-modulos-gestion-conjunto.md). Completitud: [matriz-completude-documentacao.md](matriz-completude-documentacao.md). Código **NO-GO** hasta gate item 4.

## Decisión CEO — M20 Medios indoor (2026-12-08)

| Decisión | Valor |
| --- | --- |
| Módulo | **M20** — cartelería digital gestionada por la **copropiedad** |
| Moat | **D11** + **U49** / **C-063** |
| Capa / demo | **Capa B**, **P2** (1 pantalla simulada en demo) |
| Publicidad | **Prohibida** programática por defecto; slots comerciales solo con flag + **G-MEDIA** |
| Código | Sigue **NO-GO** hasta gate item 4; spec en [modulo-medios-indoor.md](../product/modulo-medios-indoor.md) |

**Documentação E0:** **G-DOC-E0 cumplido** — [acta-documentacion-lista-desarrollo-e0.md](acta-documentacion-lista-desarrollo-e0.md) (M1–M39, GAP-10–24, cobertura C-082).

**Próxima ação única obrigatória antes de código:** gate item 4 — ordem explícita **`autorizo gate 4`**. D1–D5 **encerrados** pelo [Judge](judge-avaliacao-decisoes.md) (2026-12-08).

## Decisión CEO — Rendición, licitaciones, SAC y compliance (2026-12-08)

| Módulo | Función |
| --- | --- |
| **M32** | Rendición de cuentas rigurosa, conciliación, portal transparencia, licitaciones/cotizaciones |
| **M33** | SAC tres niveles: GestiaPH→clientes L1/L2; administradora→conjuntos; conjunto→residentes |
| **M34** | Compliance operativo, checklists Ley 675/1581/DIAN, audit log, conflictos de interés |

Departamentos **DPT-18–DPT-20**. Moats **D17** y **D18**. Gates **G-ACCOUNTABILITY**, **G-SAC-TIER**, **G-COMPLIANCE-AUDIT**, **G-LEGAL-COBRANZA** → `en progreso` doc ([critico-consolidado](critico-consolidado.md)). **R33** runbook + roster P0 doc **cerrado**; falta **acta Ops** nombres/tel. **R32/R34/R35** → abogado/CFO. [critico-revisao-m32-m34.md](critico-revisao-m32-m34.md). Crítico **idle**; sem `apps/`.

## Decisión CEO — Centro jurídico y cobranza (2026-12-08)

| Tema | Decisión |
| --- | --- |
| **Superficie** | Dashboards **DB-A** `/director/centro-juridico` y **DB-B** `/admin/centro-juridico` (tabs Asesoría + Cobranza) |
| **Proveedor** | **Modo A:** administradora presta servicio y **puede cobrar** al conjunto (contrato + cargos M8/M13). **Modo B:** conjunto directo (P-AUTO/P-COP) sin facturación L1. **Modo C:** híbrido por dominio |
| **Datos** | M22 expedientes/consultas + M8 embudo mora; RLS por contrato servicio activo |
| **Gate** | **G-LEGAL-COBRANZA** (honorarios, % tope, judicial con acta) |
| **Doc** | [modulo-dashboard-asesoria-juridica-cobranza.md](../product/modulo-dashboard-asesoria-juridica-cobranza.md) · [wireframes](wireframes-texto-centro-juridico-cobranza.md) |

## Decisión CEO — Finanzas multicapa y firma colegiada (2026-12-08)

| Módulo | Función |
| --- | --- |
| **M35** | Finanzas rigurosa + **conciliación bancaria** separada **L0** (SaaS GestiaPH), **L1** (administradora), **L2** (conjunto); CSV/OFX v1; puente Wompi ↔ extracto ↔ M13 |
| **M36** | **Doble / triple / todo el consejo**; **GestiaPH Sign** nativo (paridad funcional e-sign) — **ADR-005** |

Gates **G-FIN-RECON**, **G-LEGAL-ESIGN**. Specs: [M35](../product/modulo-finanzas-conciliacion-multicapa.md), [M36](../product/modulo-workflows-aprobacion-firma-electronica.md), [wireframes M36](wireframes-texto-m36-aprobaciones-firma.md). Sin `apps/` hasta gate 4.

## Decisión CEO — Observabilidad dashboards y Google Workspace (2026-12-08)

| Módulo | Función |
| --- | --- |
| **M37** | **Auditoría de uso** en todos los shells (DB-0–D) + **observabilidad** técnica (métricas, trazas, SLA); complementa **M34** |
| **M38** | **Gmail, Calendar y Drive** titular **administradora (L1)** y/o **conjunto (L2)** — rutas `/director/google` y `/admin/google`; **matriz CRUD** por ámbito; modos A–D; **ADR-006** |

Gates **G-OBS-DASHBOARD**, **G-GOOGLE-WORKSPACE**. Specs: [M37](../product/modulo-auditoria-observabilidad-dashboards.md), [M38](../product/modulo-google-workspace-conjunto.md), [integración](../engineering/integracion-google-workspace.md), [wireframes M38](wireframes-texto-m38-google-workspace.md). Sin `apps/` até gate 4.

## Decisión CEO — Control de asistencia Colombia (2026-12-08)

| Módulo | Función |
| --- | --- |
| **M39** | **Reloj checador** (ZKTeco, Hikvision, Dahua), turnos, excepciones, motor **CST + Ley 2101**, libro de asistencia, export novedades (paridad operativa **GeoVictoria** / **Buk** en contexto PH + hardware portería) |

Gates **G-RH-TIME-ENGINE**, **G-DPA-BIO-STAFF**, **G-HW-OEM**, **G-DPA-GEO**, **G-RH-LABORAL**, **G-RH-PAYROLL-EXPORT**. Specs: [M39](../product/modulo-control-asistencia-ponto-colombia.md), [benchmark](../product/benchmark-asistencia-geovictoria-buk.md), [integración reloj](../engineering/integracion-reloj-biometrico-asistencia.md), [ADR-007](../architecture/adr/ADR-007-colombian-labor-time-engine.md), [debate CHRO M39](debates/debate-chro-m39-asistencia.md). Sin `apps/` até gate 4.

## Contrato com desenvolvimento

- **Código:** inglês. **UI:** es-CO ([AGENTS.md](../../AGENTS.md)).
- Épica só entra em sprint com: módulo em catálogo, critérios de aceite, mermaid de fluxo se tiver integração externa.
- Crítico bloqueia épica se prometer compliance DIAN/Ley 675 sem ADR/legal.

## Crítico (rodada 1 — registro)

**Riscos:** escopo “soma de todos” é infinito; mitigar com ondas e checklist U1–U55 do posicionamento.  
**Evidência faltante:** demos login concorrentes; piloto hardware OEM.  
**Decisão pendente:** citofonía build vs partner (Ola 4); PT DIAN próprio vs aliado.

## Orca Run — equipe contratada

**Skills obrigatórias (coordenador e workers OMP):** `orca skills get orchestration` + `orca skills get orca-cli`; ver [agent-orchestration-orca.md](../sop/agent-orchestration-orca.md). Não substituir por subagentes ad hoc.

- **Run ID:** `run_977cafea0571`
- **Hire (2026-12-09):** 7 workers **OMP** (`--agent omp`) — ver [equipe-contratada.md](equipe-contratada.md) com `dispatchId` e child worktrees `gestiaph-*`.
- **Judge / JEV (2026-12-08):** JEV 1.4 → `openrouter/typesafe/jev-router` no OMP; fallback free → `--agent opencode` — [omp-modelos-jev.md](omp-modelos-jev.md).
- **Papéis (onda 1):** CTO, CMO, CPO, CFO, **Crítico**, Legal, Integrações.
- **Papéis (onda 2 — 2026-12-08):** **COO, CSO, CHRO, CCO, CCS** — specs `docs/programa/workers/spec-{coo,cso,chro,cco,ccs}.md`; debates `debate-{coo,cso,chro,cco,ccs}.md`; Crítico reativado para revisão cruzada pós-entrega.
- **CEO (repo principal):** rascunhos R1–R8 já existem; workers produzem **debates** em `docs/programa/debates/`.

## Mandato vigente (CEO / usuário)

| Permitido | Proibido |
| --- | --- |
| `docs/programa/**` (debates, decisões, roadmap escrito) | Código novo em `apps/api`, `apps/web` e pacotes de runtime |
| `docs/architecture/**`, `docs/product/**`, ADRs em `docs/architecture/adr/` | Migrations Drizzle/SQL para domínio de produto |
| Espelho opcional de ADRs em OpenKnowledge (`brain/`, local, não versionado) | Spikes de implementação até **ordem explícita** do usuário |
| Atualizar `docs/index.md`, catálogos, mermaid | Alterar comportamento de deploy além do scaffold já existente |

**Exceção:** pin de versões ou manutenção doc-only quando o SOP de stack exigir — sem novas features de domínio.

Workers OMP: reportar `worker_done` com `--files-modified` limitado a `docs/`. Escalar se outro agente alterar `apps/` durante esta fase.

## Gate para abrir implementação (E0+)

Aceite **CEO (programa)** = debates e ADRs alinhados. **Abrir código** exige aceite **usuário** (item 4).

| # | Critério | Status |
| --- | --- | --- |
| 1 | Debate CTO rodadas 1–8 decididas; [debate-cto.md](debates/debate-cto.md) `accepted` | ✅ 2026-12-08 |
| 2 | [ADR-001-multi-tenant-rls.md](../architecture/adr/ADR-001-multi-tenant-rls.md) versionado e alinhado à rodada 1 | ✅ 2026-12-08 |
| 3 | [Blueprint](../architecture/blueprint-desenvolvimento.md) olas E0→E2 revisado (doc) | ✅ |
| 4 | Ordem explícita do **usuário**: primeira linha de código / épica E0 permitida | ✅ **2026-12-08** (`autorizo gate 4`) — [acta-gate-4-e0-codigo.md](acta-gate-4-e0-codigo.md) |

**E0 em curso (gate 4 ✅):** E0.1 **entregue** (Elysia, tenant guard, testes cross-tenant). **E0.2** scaffold Better Auth + Drizzle + RLS `SET LOCAL`; pendente migrations auth/tenant em Postgres real. Stacks front fechados: [debate-stacks-fullstack.md](debates/debate-stacks-fullstack.md), **Astro** `apps/marketing`, **React/Vite** `apps/web` ([ADR-009](../architecture/adr/ADR-009-astro-public-saas-spa.md)) — scaffolds E0.3 pendente.

Espelho opcional antes de E0: `npm run brain:bootstrap` e cópia local `brain/adr/ADR-001-multi-tenant-rls.md` (não commit).

## Onda 3 — continuidade (CEO 2026-12-08)

- **Hub:** [roadmap-programa-continuidade.md](roadmap-programa-continuidade.md) — time completo, fila doc, trazabilidade concorrentes → M#.
- **Debates C-level:** COO, CSO, CHRO, CCO, CCS em `debates/debate-*.md` (`draft` → CEO `accepted` + Crítico red team).
- **Cobertura:** [cobertura-100-concorrentes.md](../product/cobertura-100-concorrentes.md) **C-083–C-091** (M35–M39).
- **Código:** **E0 permitido** (gate item 4 ✅); escopo limitado a ADR-001 até E0.3 staging.

## Próximo passo (só documentación)

1. **Humano G-FISC:** shortlist 2 PT assinado **ou** piloto habilitación DIAN → cerrar [acta-milestone-g-fisc.md](acta-milestone-g-fisc.md); completar [template-rfp-pt-dian.md](template-rfp-pt-dian.md) si aplica (sin `apps/`).  
2. Checklist Wompi (D1, G-PAY) ✅ — canónico [integrations/checklist-onboarding-wompi-coproperty.md](../integrations/checklist-onboarding-wompi-coproperty.md); resumen [checklist-onboarding-wompi-copropiedad.md](checklist-onboarding-wompi-copropiedad.md); blueprint M21–M31 / `marketplace` / `transfer` / DB-A–F en [blueprint](../architecture/blueprint-desenvolvimento.md). **Bloqueante humano:** contrato KYC Wompi piloto. **Não** reabrir D1/D2.  
3. CMO: alinhar GTM — WhatsApp Baileys (ADR-010); MSA «incluido» só após **G-LEGAL-WHATSAPP**.  
4. CPO: J1–J6 ✅ [wireframes-texto-j1-j6.md](wireframes-texto-j1-j6.md); acta G-SCOPE ✅ [acta-g-scope-ceo.md](acta-g-scope-ceo.md); **M27–M30** ✅ [wireframes-texto-m27-m30-marketplace.md](wireframes-texto-m27-m30-marketplace.md); **M21–M26** ✅ [wireframes-texto-m21-m26-operacion.md](wireframes-texto-m21-m26-operacion.md) (CEO 2026-12-08). **Próximo CPO:** Figma só se priorizar CEO; idle até dispatch.  
5. **CEO (doc):** ~~GAP-18/22/23~~ ✅ status page, caja menor, crisis; ~~GAP-10/12/13~~ ✅ export nómina, RADIAN, firma M10/M32; paquetes [legal](paquete-revision-legal-externa.md) + [CFO](paquete-brief-cfo-fiscal-pagos.md).
6. **CEO (doc):** ~~acta **G0-1**~~ ✅ [acta-g0-1-renumeracion-catalogo.md](acta-g0-1-renumeracion-catalogo.md); ~~acta tipo **G-MIGRATION-ADMIN**~~ ✅ borrador [acta-tipo-traspaso-administradora.md](acta-tipo-traspaso-administradora.md) — pendiente dictamen Legal L1–L4. Red team Crítico **G-MARKETPLACE/G-ADS** cuando Legal libere fila.  
7. **M39:** disclaimers + anexo biometría borrador — pendiente abogado (**G-RH-TIME-ENGINE**, **G-DPA-BIO-STAFF**).
8. ~~Gate 4~~ ✅ — E0.2+ em `apps/api`; próximo: migrations + pool RLS integrado (G-TENANT ambiente real).

## Registro workers — CTO (2026-12-08)

| Dispatch | Verificação |
| --- | --- |
| `ctx_445d6b98432c` / `task_17205bd431be` | Verificação gates 1–3 e debate-cto (ver fila abaixo). |
| `ctx_98f127d8b33c` / `task_f98a3613e86c` | Histórico — absorbido por sync canónico abajo. |
| `ctx_88232bb50aa5` / `task_ff10abd4283c` | **worker_done (CEO 2026-12-08):** worktree CTO alineado a **main**; eliminados `acta-g-scope.md`, `acta-judge-d1-d5.md`, carpeta `wireframes/` del worktree; prohibición merge rutas obsoletas documentada. **Idle** hasta entregar dispatch activo. |
| `ctx_031d260bcfa6` / `task_5a15c8af6c37` | **worker_done (CEO merge 2026-12-08):** checklist en `docs/integrations/`, blueprint M21–M31; sin `apps/`. |
| `ctx_2181ad535dfc` / `task_faaab6ae0732` | **worker_done:** CTO **idle** post-dispatch; fuente única **main** (no worktree). |

**Fuente de verdad:** repo **main** `GestiaPH` (no worktree CTO). Nombres canónicos: [acta-g-scope-ceo.md](acta-g-scope-ceo.md), [wireframes-texto-j1-j6.md](wireframes-texto-j1-j6.md), [wireframes-texto-m21-m26-operacion.md](wireframes-texto-m21-m26-operacion.md), [wireframes-texto-m27-m30-marketplace.md](wireframes-texto-m27-m30-marketplace.md), [wireframes-texto-m31-traspaso-administradora.md](wireframes-texto-m31-traspaso-administradora.md), [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md) — **no** introducir en main `acta-g-scope.md` suelto, `acta-judge-d1-d5.md` ni carpeta `wireframes/` del worktree sin dispatch CEO.

**Canónico programa:** catálogo **M1–M39**, [acta-g0-1-renumeracion-catalogo.md](acta-g0-1-renumeracion-catalogo.md), [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md), [wireframes-texto-m31-traspaso-administradora.md](wireframes-texto-m31-traspaso-administradora.md). Gate 4 **autorizado**; D1–D5 cerradas.

**CTO:** E0.2 auth/RLS em `apps/api` até acta E0.3.

## Registro workers — Legal (2026-12-08)

| Dispatch | Estado |
| --- | --- |
| `ctx_d9949c06227b` / `task_0f676b9e832d` | **Aceite CEO:** entrega cerrada; worktree Legal **idle** até dispatch. |
| `ctx_c20f895d7bf5` / `task_527837bba46c` | **Idle confirmado:** sin edits en worktree; `critico-consolidado.md` solo en **main** (esperado). Gates canónicos: G-LEGAL-MKT, G-LEGAL-MSA, G-LEGAL-ASM, G-LEGAL-PQRS, **G-LEGAL-OPS**, **G-MEDIA**, **G-MARKETPLACE**, **G-ADS**. |
| `ctx_694d53d15089` / `task_0e86ed1cee78` | **worker_done (CEO 2026-12-08):** cierre explícito post-`task_527837bba46c`; worktree Legal **idle**; gate 4 **abierto** en main (E0 código). Gates canónicos en **main** (G-LEGAL-OPS, G-MEDIA, G-MARKETPLACE, G-ADS). |

**Pendientes humanos (sin agente):** abogado CO, dictamen, MSA, matriz PQRS, reverificación trimestral precios.

**Próximo dispatch CEO → Legal (doc):** plantillas/copy **M22/M25/M20/M27–M30** (patrocinado, vitrine opt-in, directorio administradoras); revisión [brief-revision-asesor-legal-co.md](debates/brief-revision-asesor-legal-co.md). Opcional alinear `debate-legal.md` con marketplace.

## Registro workers — CPO (2026-12-08)

| Dispatch | Verificação |
| --- | --- |
| `ctx_f7ea7f8a9f1a` / `task_c838f077d8e9` | **Cerrado (CEO):** [wireframes-texto-m21-m26-operacion.md](wireframes-texto-m21-m26-operacion.md) en main; CEO avisó worker (`send` post-`worker_done`); CPO **idle**; sin `apps/`. Próximo: Figma só sob dispatch CEO. |
| `ctx_9b05392657a9` / `task_000ca09054be` | **worker_done:** CPO confirmó M21–M26 canónico en main; **idle**. |
| `ctx_88b65fac6ad6` / `task_6797f89d0b5f` | **worker_done:** idle aceito; **M27–M30** e **M31** já canónicos no main (CEO); fila atualizada. |
| `ctx_490d0cddd6e4` / `task_9e25b2c6bcea` | Histórico — verificação J1–J6 e G-SCOPE. |

## Registro workers — Crítico (2026-12-08)

| Estado | Regla CEO |
| --- | --- |
| Worktree `gestiaph-critic` **idle** | Sem `apps/` nem migrations. **D1–D5** cerradas — sin voto del usuario. |
| Reactivación | Solo **dispatch CEO**: revisión **G-\*** tras doc nuevo (**R32–R34** M32–M34, **G-LEGAL-COBRANZA** centro jurídico, **G-MIGRATION-ADMIN**, marketplace, M21–M26) o red team. |
| M32–M34 | [critico-revisao-m32-m34.md](critico-revisao-m32-m34.md) **GO doc / NO-GO GA**; worker `msg_76118fe3b0bf` → CEO reply `msg_473bad216237` — **idle**. |
| Fila doc R32–R35 | **Entregue borrador CEO 2026-12-08** en main; pendiente marcar Legal/CFO checklists en cada spec; Crítico dispatch re-review tras dictamen | Legal + CPO/CFO |
| Canónico | [critico-consolidado.md](critico-consolidado.md) + [debate-critic.md](debates/debate-critic.md) en repo principal. |
| Gate 4 | Código bloqueado hasta orden explícita del owner. |
| `msg_20524604799d` → `msg_8c8e60f198c9` | Crítico confirmó gatillos ampliados + idle; CEO cerró lista canónica (**M31**, **G-MIGRATION-ADMIN**, wireframes M31). |
| `msg_db66d3d728e6` → `msg_0aac949bc114` | Crítico **idle**; sin red team neste hilo; reativa só com dispatch CEO (item 5 próximo passo). |

## Registro workers — CFO (2026-12-08)

| Dispatch | Verificação |
| --- | --- |
| `ctx_cf5be3916c32` / `task_a0272fa1e9e1` | **Idle (worker_done):** D1/D2 cerradas en main; `gestiaph-cfo` sin `architecture/decisions/` ni edits; canón fiscal intacto. CEO dispatch `ctx_b711222495c9`: RFP/acta solo en main. |
| `ctx_7080ecdfc609` / `task_70f7a1778efa` | **worker_done (CEO 2026-12-08):** sync `gestiaph-cfo` ↔ **main** — [acta-milestone-g-fisc.md](acta-milestone-g-fisc.md), [template-rfp-pt-dian.md](template-rfp-pt-dian.md) (borrador), [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md), [decisoes-pendentes-integracoes.md](decisoes-pendentes-integracoes.md), [debate-cfo.md](debates/debate-cfo.md); README idle solo en worktree CFO. **Sin** `apps/` ni RFP completo. **Idle** hasta cierre humano G-FISC (acta §3–5) o dispatch CEO. |
| `ctx_b711222495c9` / `task_e6a51b38025f` | **worker_done (CEO 2026-12-08):** re-verificación idle — worktree CFO = **main** (acta + template RFP en `programa/`; sin `architecture/decisions/`; sin RFP duplicado). **CEO reply:** idle mantido; checklist Wompi cerrado en main; CFO sin paralelo hasta G-FISC §3–5 o nuevo dispatch RFP. |
| `ctx_95f7d03fedb1` / `task_39d3578e5839` | Histórico — mismo estado idle. |
| `ctx_fab627cfab4b` / `task_54fad90244f8` | Histórico — dispatch anterior. |
| **CEO — G-FISC** | Plantillas: [acta-milestone-g-fisc.md](acta-milestone-g-fisc.md), [template-rfp-pt-dian.md](template-rfp-pt-dian.md). **Bloqueante humano:** acta **§3–§5** (shortlist 2 PT firmado **o** piloto habilitación DIAN). Checklist Wompi doc cerrado (ítem 2): [integrations/checklist-onboarding-wompi-coproperty.md](../integrations/checklist-onboarding-wompi-coproperty.md); CFO **no** autocompleta RFP hasta acta cerrada. |

## Decisión CEO — Hire wave C (COO, CSO, CHRO, CCO, CCS) (2026-12-08)

| Papel | Dispatch | Task | Entregável |
| --- | --- | --- | --- |
| **COO** | `ctx_a2cbf3ac4bdd` | `task_5889555c44e8` | `debate-coo.md` + lacunas operativas |
| **CSO** | `ctx_9fb03dd94fd2` | `task_027c6cc7bed7` | `debate-cso.md` + M21/M12 |
| **CHRO** | `ctx_3c152dd1cd77` | `task_8edf981b720f` | `debate-chro.md` + hubs RH |
| **CCO** | `ctx_545b97f9db0e` | `task_9aa5966f1691` | `debate-cco.md` + marketplace |
| **CCS** | `ctx_10f5a3bee3f3` | `task_2369b99b6b8e` | `debate-ccs.md` + [playbook-onboarding-cliente.md](playbook-onboarding-cliente.md) |
| **Crítico wave C** | `ctx_0b1cbd64ea5d` | `task_f634c481e65e` | [red-team-wave-c-critico.md](red-team-wave-c-critico.md) |

**CEO (pré-merge):** specs **M4/M6/M7** en main; workers debaten y corrigen sin duplicar rutas paralelas. **Gate 4** sigue **NO-GO** código.

## Registro workers — onda 3 (refino specs, 2026-12-08)

Debates COO–CCS **`accepted`** CEO; lacunas em main: [runbook-porteria-mqtt](../ops/runbook-porteria-mqtt.md), M4/M24 cross-links, [critico-revisao-onda-2-m37-m38](critico-revisao-onda-2-m37-m38.md).

| Papel | Dispatch | Task | Worktree |
| --- | --- | --- | --- |
| **COO** | `ctx_6676b6791b19` | `task_f29fa47cd71d` | `gestiaph-coo-w3` |
| **CSO** | `ctx_ab153d8bc993` | `task_92ce0f3e5192` | `gestiaph-cso-w3` |
| **CHRO** | `ctx_e5550862b785` | `task_c3ccf4792401` | `gestiaph-chro-w3` |
| **CCO** | `ctx_a693d0757965` | `task_b0f91dfda600` | `gestiaph-cco-w3` |
| **CCS** | `ctx_badd1676270b` | `task_af264fff63ac` | `gestiaph-ccs-w3` |
| **Crítico** | `ctx_97ae76a2ec08` | `task_5cb97320eadc` | main |

Run: `run_977cafea0571`. **Estado 2026-12-09:** todos `succeeded`/`settled` (ver `orca orchestration worker-show`). Merge CEO wave C: **COO** `ctx_6676b6791b19` → [debate-coo-detalle-es-co.md](debates/debate-coo-detalle-es-co.md) + G0-1 (M23/M24 + OPS-WF01–06 + M14 portfolio ops) + specs M4/M6/M7/OT; **CSO** detalle + KPI-S; CCO marketplace; CCS playbook; CHRO PILA; Crítico `ctx_97ae76a2ec08` — `worker-release` cuando worktrees liberados.

## Registro workers — wave C (2026-12-08)

| Worker | Estado | Nota |
| --- | --- | --- |
| COO, CSO, CHRO, CCO, CCS | **merge CEO** (docs main) | CSO/COO/CHRO/CCS/CCO entregues; pendiente acta lab H1 **física** + acta CEO **G0-1** renumeración M21 integraciones |
| Crítico wave C | **settled** | `critico-consolidado` actualizado; sin gate novo G-HW |

---

---
title: CEO — orquestração de agentes
status: active
locale: pt-BR
---

# Programa CEO GestiaPH

Worktree **gestiaph-cco-w3** — entregável CCO: [debates/debate-cco.md](debates/debate-cco.md).

**Run Orca:** `run_977cafea0571`  
**Política:** documentação only; sem código.

Canónico completo del programa: merge desde `gestiaph-cpo` / repo principal `ceo-orquestracao.md`.

---

---
title: CEO — orquestração de agentes
status: active
locale: pt-BR
---

# Programa CEO GestiaPH

Worktree **gestiaph-cco** — entregável CCO: [debates/debate-cco.md](debates/debate-cco.md).

**Run Orca:** `run_977cafea0571`  
**Política:** documentação only; sem código.

Canónico completo del programa: merge desde `gestiaph-cpo` / repo principal `ceo-orquestracao.md`.

---

---
title: CEO — orquestração de programa
status: draft
---

# CEO — orquestração de programa GestiaPH

Papel do agente **CEO** na coordenação de debates (CCS, Crítico, CTO, CFO, Legal) antes de implementação em `apps/`.

## Princípios

1. **DPT** (debates) produzem decisões documentadas; código só após `decisión` registrada.
2. **Colombia / es-CO** para superficie de cliente; docs de programa podem ser PT-BR.
3. Tenant: `coproperty_id` primário; `management_company_id` para L1 — ver [blueprint](../architecture/blueprint-tenant-rls.md).

## Papéis

| Agente | Foco |
| --- | --- |
| CCS | Onboarding, M31, playbooks CS, SLA 30/60/90 |
| Crítico | Riscos, gaps, vetos de escopo |
| CTO | RLS, cutover, integraciones |
| CFO | Corte fiscal, Wompi, cartera |
| Legal | Actas, consentimiento, PII |

## Fluxo

```mermaid
flowchart LR
  DPT[Debate DPT]
  PROP[Proposta 3 bullets]
  CRIT[Crítico]
  DEC[Decisión CEO]
  DPT --> PROP --> CRIT --> DEC
```

## Entregas desta fase (documental)

- Debates em `docs/programa/debates/`
- Módulos product en `docs/product/`
- Playbooks CS en `docs/programa/`

---

---
title: CEO — orquestração de agentes e rodadas de debate
status: active
locale: pt-BR
started: 2026-12-09
---

# Programa CEO GestiaPH

**Objetivo:** sair do brainstorm com **documentação executável** (módulos, dashboards, mermaid, fases) para iniciar desenvolvimento sem ambiguidade.

**CEO (coordenador):** agente principal na worktree `GestiaPH`. **Workers Orca:** CTO, CMO, CPO/UX, CFO-contábil, **Crítico** (presente em todas as rodadas).

## Equipe contratada (papéis)

| Papel | ID | Responsabilidade | Entregável principal |
| --- | --- | --- | --- |
| **CEO** | ceo | Priorização, síntese, gates | Este programa + merges |
| **CTO** | cto | Arquitetura, domínios, dados, MQTT, API | `architecture/blueprint-desenvolvimento.md` |
| **CMO** | cmo | GTM, pricing narrative, es-CO messaging | Seção GTM + `marca-gestiaph` alinhada |
| **CPO / UX** | cpo | Jornadas, dashboards, IA de produto | `dashboards-personas.md` + wireframes texto |
| **CFO / Contador (produto)** | cfo | DIAN, NIIF, cartera↔libro | Validação `modulo-contabilidad-dian-niif` |
| **Crítico** | critic | Challenge em **toda** rodada | Bloco **Crítico:** em cada doc + `rodada-*-critica.md` |

Regra: **nenhuma rodada fecha** sem subseção `## Crítico (rodada N)` com pelo menos: *riscos*, *o que falta evidência*, *decisão pendente*.

## Rodadas (5–10 por eixo)

Cada **eixo** debate 5–10 idas e vindas; o Crítico comenta ao fim de cada uma.

| Rodada | Eixo | Participantes | Meta de saída |
| --- | --- | --- | --- |
| **R1** | Visão e soma competitiva | CEO, CMO, Crítico | Posicionamento e público comprador fechados |
| **R2** | Catálogo de módulos | CPO, CTO, Crítico | Lista M1–M14 priorizada |
| **R3** | Dashboards e apps | CPO, CMO, Crítico | 6 personas com KPIs e navegação |
| **R4** | Arquitetura e multi-tenant | CTO, Crítico | C4 + RLS + event bus |
| **R5** | Dados e integrações | CTO, CFO, Crítico | Wompi, DIAN, OEM acceso |
| **R6** | Faseamento MVP→GA | CEO, CTO, CPO, Crítico | Ondas 1–4 com critérios de done |
| **R7** | Segurança e compliance | CTO, CFO, Crítico | Habeas Data, auditoría, PCI |
| **R8** | GTM e pricing | CMO, CEO, Crítico | Segmentos CO, mensagem es-CO |
| **R9** | Riscos e dependências | Todos + Crítico | Top 10 riscos + mitigação |
| **R10** | Go / no-go dev | CEO, Crítico | Checklist “pode codar Épica E1” |

**R1 concluída (síntese CEO):** GestiaPH = [soma + moat](../product/posicionamento-soma-competidores.md); comprador **empresa administradora**; mercado **100 % CO**.

## Estado atual das rodadas

| Rodada | Status | Artefato |
| --- | --- | --- |
| R1 | Done (CEO) | `posicionamento-soma-competidores.md`, `analise-concorrentes-completa.md` |
| R2 | Done (CEO draft) | [catalogo-modulos.md](catalogo-modulos.md) |
| R3 | Done (CEO draft) | [dashboards-personas.md](dashboards-personas.md) |
| R4 | Done (CEO draft) | [blueprint-desenvolvimento.md](../architecture/blueprint-desenvolvimento.md) |
| R5 | Done (CEO) | ADR-001–004 |
| R6 | Done (CEO) | Épicas E0–E6 |
| R7 | Done (CEO) | ADR-003 compliance gate |
| R8 | Done (CEO) | `gtm-es-co.md` expandido |
| R9–R10 | Parcial | `critico-consolidado.md` — GO E0 |

## Contrato com desenvolvimento

- **Código:** inglês. **UI:** es-CO ([AGENTS.md](../../AGENTS.md)).
- Épica só entra em sprint com: módulo em catálogo, critérios de aceite, mermaid de fluxo se tiver integração externa.
- Crítico bloqueia épica se prometer compliance DIAN/Ley 675 sem ADR/legal.

## Crítico (rodada 1 — registro)

**Riscos:** escopo “soma de todos” é infinito; mitigar com ondas e checklist U1–U32 do posicionamento.  
**Evidência faltante:** demos login concorrentes; piloto hardware OEM.  
**Decisão pendente:** citofonía build vs partner (Ola 4); PT DIAN próprio vs aliado.

## Orca Run — equipe contratada

- **Run ID:** `run_977cafea0571`
- **Hire (2026-12-09):** 7 workers **OMP** (`--agent omp`) — ver [equipe-contratada.md](equipe-contratada.md) com `dispatchId` e child worktrees `gestiaph-*`.
- **Papéis:** CTO, CMO, CPO, CFO, **Crítico**, Legal, Integrações.
- **CEO (repo principal):** rascunhos R1–R8 já existem; workers produzem **debates** em `docs/programa/debates/`.

## Política atual — sem código

**Mandato usuário:** nenhum código deve ser iniciado. Fase ativa = brainstorm, debates Orca, documentação, mermaid, ADRs, dashboards (spec).

Workers OMP: **não** implementar spikes nem alterar `apps/api` / `apps/web` além de docs.

## Workers COO / CSO (extensão operação)

| Papel | Worktree | Entrega |
| --- | --- | --- |
| **COO** | `gestiaph-coo` | [debate-coo.md](debates/debate-coo.md), M4/M6/M7 `product/`, M15–M17, OPS-WF |
| **CSO** | `gestiaph-cso` | M21 seguridad (handoff desde COO wireframe M21) |

**Gate 4 (código):** permanece **bloqueado** — mandato só doc.

## Próximo passo (só documentação)

1. Rodadas 9–10: consolidar debates `gestiaph-*` → `docs/programa/debates/`.  
2. Revisão contigo: prioridades de módulo sem épica de código.  
3. CEO merge dos child worktrees quando workers reportarem.

---

---
title: CEO — orquestração de agentes e rodadas de debate
status: active
locale: pt-BR
started: 2026-12-09
---

# Programa CEO GestiaPH

**Objetivo:** sair do brainstorm com **documentação executável** (módulos, dashboards, mermaid, fases) para iniciar desenvolvimento sem ambiguidade.

**CEO (coordenador):** agente principal na worktree `GestiaPH`. **Workers Orca:** CTO, CMO, CPO/UX, CFO-contábil, **Crítico** (presente em todas as rodadas).

## Equipe contratada (papéis)

| Papel | ID | Responsabilidade | Entregável principal |
| --- | --- | --- | --- |
| **CEO** | ceo | Priorização, síntese, gates | Este programa + merges |
| **CTO** | cto | Arquitetura, domínios, dados, MQTT, API | `architecture/blueprint-desenvolvimento.md` |
| **CMO** | cmo | GTM, pricing narrative, es-CO messaging | Seção GTM + `marca-gestiaph` alinhada |
| **CPO / UX** | cpo | Jornadas, dashboards, IA de produto | `dashboards-personas.md` + wireframes texto |
| **CFO / Contador (produto)** | cfo | DIAN, NIIF, cartera↔libro | Validação `modulo-contabilidad-dian-niif` |
| **Crítico** | critic | Challenge em **toda** rodada | Bloco **Crítico:** em cada doc + `rodada-*-critica.md` |

Regra: **nenhuma rodada fecha** sem subseção `## Crítico (rodada N)` com pelo menos: *riscos*, *o que falta evidência*, *decisão pendente*.

## Rodadas (5–10 por eixo)

Cada **eixo** debate 5–10 idas e vindas; o Crítico comenta ao fim de cada uma.

| Rodada | Eixo | Participantes | Meta de saída |
| --- | --- | --- | --- |
| **R1** | Visão e soma competitiva | CEO, CMO, Crítico | Posicionamento e público comprador fechados |
| **R2** | Catálogo de módulos | CPO, CTO, Crítico | Lista M1–M14 priorizada |
| **R3** | Dashboards e apps | CPO, CMO, Crítico | 6 personas com KPIs e navegação |
| **R4** | Arquitetura e multi-tenant | CTO, Crítico | C4 + RLS + event bus |
| **R5** | Dados e integrações | CTO, CFO, Crítico | Wompi, DIAN, OEM acceso |
| **R6** | Faseamento MVP→GA | CEO, CTO, CPO, Crítico | Ondas 1–4 com critérios de done |
| **R7** | Segurança e compliance | CTO, CFO, Crítico | Habeas Data, auditoría, PCI |
| **R8** | GTM e pricing | CMO, CEO, Crítico | Segmentos CO, mensagem es-CO |
| **R9** | Riscos e dependências | Todos + Crítico | Top 10 riscos + mitigação |
| **R10** | Go / no-go dev | CEO, Crítico | Checklist “pode codar Épica E1” |

**R1 concluída (síntese CEO):** GestiaPH = [soma + moat](../product/posicionamento-soma-competidores.md); comprador **empresa administradora**; mercado **100 % CO**.

## Estado atual das rodadas

| Rodada | Status | Artefato |
| --- | --- | --- |
| R1 | Done (CEO) | `posicionamento-soma-competidores.md`, `analise-concorrentes-completa.md` |
| R2 | Done (CEO draft) | [catalogo-modulos.md](catalogo-modulos.md) |
| R3 | Done (CEO draft) | [dashboards-personas.md](dashboards-personas.md) |
| R4 | Done (CEO draft) | [blueprint-desenvolvimento.md](../architecture/blueprint-desenvolvimento.md) |
| R5 | Done (CEO) | ADR-001–004 |
| R6 | Done (CEO) | Épicas E0–E6 |
| R7 | Done (CEO) | ADR-003 compliance gate |
| R8 | Done (CEO) | `gtm-es-co.md` expandido |
| R9–R10 | Parcial | `critico-consolidado.md` — GO E0 |

## Contrato com desenvolvimento

- **Código:** inglês. **UI:** es-CO ([AGENTS.md](../../AGENTS.md)).
- Épica só entra em sprint com: módulo em catálogo, critérios de aceite, mermaid de fluxo se tiver integração externa.
- Crítico bloqueia épica se prometer compliance DIAN/Ley 675 sem ADR/legal.

## Crítico (rodada 1 — registro)

**Riscos:** escopo “soma de todos” é infinito; mitigar com ondas e checklist U1–U32 do posicionamento.  
**Evidência faltante:** demos login concorrentes; piloto hardware OEM.  
**Decisão pendente:** citofonía build vs partner (Ola 4); PT DIAN próprio vs aliado.

## Orca Run — equipe contratada

- **Run ID:** `run_977cafea0571`
- **Hire (2026-12-09):** 7 workers **OMP** (`--agent omp`) — ver [equipe-contratada.md](equipe-contratada.md) com `dispatchId` e child worktrees `gestiaph-*`.
- **Papéis:** CTO, CMO, CPO, CFO, **Crítico**, Legal, Integrações.
- **CEO (repo principal):** rascunhos R1–R8 já existem; workers produzem **debates** em `docs/programa/debates/`.

## Política atual — sem código

**Mandato usuário:** nenhum código deve ser iniciado. Fase ativa = brainstorm, debates Orca, documentação, mermaid, ADRs, dashboards (spec).

Workers OMP: **não** implementar spikes nem alterar `apps/api` / `apps/web` além de docs.

## Workers COO / CSO (extensão operação)

| Papel | Worktree | Entrega |
| --- | --- | --- |
| **COO** | `gestiaph-coo` | [debate-coo.md](debates/debate-coo.md), M4/M6/M7 `product/`, M15–M17, OPS-WF |
| **CSO** | `gestiaph-cso` | M21 seguridad (handoff desde COO wireframe M21) |

**Gate 4 (código):** permanece **bloqueado** — mandato só doc.

## Próximo passo (só documentação)

1. Rodadas 9–10: consolidar debates `gestiaph-*` → `docs/programa/debates/`.  
2. Revisão contigo: prioridades de módulo sem épica de código.  
3. CEO merge dos child worktrees quando workers reportarem.

---

---
title: CEO — orquestração de agentes e rodadas de debate
status: active
locale: pt-BR
started: 2026-12-09
---

# Programa CEO GestiaPH

**Objetivo:** sair do brainstorm com **documentação executável** (módulos, dashboards, mermaid, fases) para iniciar desenvolvimento sem ambiguidade.

**CEO (coordenador):** agente principal na worktree `GestiaPH`. **Workers Orca:** CTO, CMO, CPO/UX, CFO-contábil, **Crítico** (presente em todas as rodadas).

## Equipe contratada (papéis)

| Papel | ID | Responsabilidade | Entregável principal |
| --- | --- | --- | --- |
| **CEO** | ceo | Priorização, síntese, gates | Este programa + merges |
| **CTO** | cto | Arquitetura, domínios, dados, MQTT, API | `architecture/blueprint-desenvolvimento.md` |
| **CMO** | cmo | GTM, pricing narrative, es-CO messaging | Seção GTM + `marca-gestiaph` alinhada |
| **CPO / UX** | cpo | Jornadas, dashboards, IA de produto | `dashboards-personas.md` + wireframes texto |
| **CFO / Contador (produto)** | cfo | DIAN, NIIF, cartera↔libro | Validação `modulo-contabilidad-dian-niif` |
| **Crítico** | critic | Challenge em **toda** rodada | Bloco **Crítico:** em cada doc + `rodada-*-critica.md` |
| **COO** | coo | Operaciones conjunto, portería, patrimonio, proveedores | `debate-coo.md` + specs M4/M7 operativos |
| **CSO** | cso | Seguridad física, M21, hardware M12 | `debate-cso.md` + gates G-HW-OEM / Habeas |
| **CHRO** | chro | RH DPT-05, M11, App Campo | `debate-chro.md` + hubs RH |
| **CCO** | cco | Marketplace, Ads, medios M20, M27–M30 | `debate-cco.md` |
| **CCS** | ccs | Onboarding L1/L2, M31 traspaso | `debate-ccs.md` + `playbook-onboarding-cliente.md` |

Regra: **nenhuma rodada fecha** sem subseção `## Crítico (rodada N)` com pelo menos: *riscos*, *o que falta evidência*, *decisão pendente*.

## Rodadas (5–10 por eixo)

Cada **eixo** debate 5–10 idas e vindas; o Crítico comenta ao fim de cada uma.

| Rodada | Eixo | Participantes | Meta de saída |
| --- | --- | --- | --- |
| **R1** | Visão e soma competitiva | CEO, CMO, Crítico | Posicionamento e público comprador fechados |
| **R2** | Catálogo de módulos | CPO, CTO, Crítico | Lista M1–M30 priorizada |
| **R3** | Dashboards e apps | CPO, CMO, Crítico | 6 personas com KPIs e navegação |
| **R4** | Arquitetura e multi-tenant | CTO, Crítico | C4 + RLS + event bus |
| **R5** | Dados e integrações | CTO, CFO, Crítico | Wompi, DIAN, OEM acceso |
| **R6** | Faseamento MVP→GA | CEO, CTO, CPO, Crítico | Ondas 1–4 com critérios de done |
| **R7** | Segurança e compliance | CTO, CFO, Crítico | Habeas Data, auditoría, PCI |
| **R8** | GTM e pricing | CMO, CEO, Crítico | Segmentos CO, mensagem es-CO |
| **R9** | Riscos e dependências | Todos + Crítico | Top 10 riscos + mitigação |
| **R10** | Go / no-go dev | CEO, Crítico | Checklist “pode codar Épica E1” |

**R1 concluída (síntese CEO):** GestiaPH = [soma + moat](../product/posicionamento-soma-competidores.md); comprador **empresa administradora**; mercado **100 % CO**.

## Estado atual das rodadas

| Rodada | Status | Artefato |
| --- | --- | --- |
| R1 | Done (CEO) | `posicionamento-soma-competidores.md`, `analise-concorrentes-completa.md` |
| R2 | Done (CEO + CPO `task_eae7e5db30d3`; **M20** CEO 2026-12-08) | [catalogo-modulos.md](catalogo-modulos.md), [modulo-medios-indoor](../product/modulo-medios-indoor.md) |
| R3 | Done (CEO + CPO) | [dashboards-personas.md](dashboards-personas.md), [jornadas-usuario.md](jornadas-usuario.md) |
| R4 | Done (CEO draft) | [blueprint-desenvolvimento.md](../architecture/blueprint-desenvolvimento.md) |
| R5 | Done (CEO) | ADR-001–004 |
| R6 | Done (CEO) | Épicas E0–E6 |
| R7 | Done (CEO) | ADR-003 compliance gate |
| R8 | Done (CEO) | `gtm-es-co.md` expandido |
| R9 | Done (CEO 2026-12-08) | Síntese abaixo + [capas A/B/C](../product/posicionamento-soma-competidores.md#41-capas-comerciais-a--b--c) |
| R10 | Done (CEO 2026-12-08) | Veredicto **GO documentação** / **NO-GO código** + [13 gates](critico-consolidado.md) |

## R9 — Riscos e dependências (síntese CEO)

**Top 10 riscos** (ordem de impacto em primeiro cliente pagador + GA):

| # | Risco | Dependência externa | Mitigação (doc / processo) | Gate |
| --- | --- | --- | --- | --- |
| 1 | Fuga multi-tenant (dados cruzados entre copropiedades) | — | ADR-001, teste CI merge blocker, Redis/MQTT prefix | G-TENANT |
| 2 | Promessa fiscal/DIAN sem habilitación real | PT DIAN (#2 [decisões](decisoes-pendentes-integracoes.md)) | ADR-003, sandbox por `coproperty_id`, human sign-off NIIF | G-FISC |
| 3 | Pagos Wompi em produção sem titular jurídico claro | Wompi + NIT (#1 decisões) | ADR-002, outbox idempotente, recibo ≠ FE | G-PAY |
| 4 | Hardware “5 OEM” sem referência certificada | Lab H1 ZKTeco/Hikvision | ADR-004, acta [lab H1](acta-lab-h1-hardware.md), edge (#4) | G-HW-OEM |
| 5 | MQTT anônimo / ACL fraca em prod | Broker Mosquitto (#5 decisões) | mTLS, tópicos `gestiaph/{coproperty_id}/#` | G-HW-OEM |
| 6 | Scope infinito (“soma de todos”) | — | Capas A/B/C + checklist U1–U55 por onda | G-SCOPE |
| 7 | Copy Ley 675 / habeas / biometría | Advogado CO | [debate-legal](debates/debate-legal.md), disclaimers asamblea | G-LEGAL-* |
| 8 | SLA portería / MQTT sem runbook | Ops | Runbook P1 (G-OPS em progresso) | G-OPS |
| 9 | IA em marketing sem grounding | — | RAG tenant, human-in-the-loop PQRS | G-IA |
| 10 | Staging inexistente antes dia 45 | Infra | Compose staging espelho antes E0 merge prod | G-STAGING |

**Dependências críticas em cadeia (não paralelizáveis para GA E4/E6):**  
`D1 Wompi titular` → piloto cobro sandbox → ledger M8/M9 → `D2 PT DIAN` → FE tenant → pacote asamblea M10.  
`D4 edge acceso` + `D5 MQTT prod` → ingest M12 → portería event-driven M3.

**Worker Integrações (`task_5c5783fddb0a`):** ADRs canônicos, stub WhatsApp — merge CEO confirmado. **Judge (2026-12-08):** [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md) + [decisoes-pendentes-integracoes.md](decisoes-pendentes-integracoes.md) `decided`.

## R10 — Go / no-go (programa e desenvolvimento)

| Veredicto | Escopo | Condição |
| --- | --- | --- |
| **GO** | Documentação programa, debates, ADRs, jornadas, GTM | Itens 1–3 do [gate E0](#gate-para-abrir-implementação-e0) ✅ |
| **GO condicionado** | Wireframes texto J1–J6 ✅; M21–M26 ✅; M27–M30 ✅; M31 ✅; gates legais em draft | Sem `apps/` até item 4 |
| **NO-GO** | Código `apps/*`, migrations domínio, MQTT/Wompi prod | Até ordem explícita do usuário **e** gates da épica alvo |
| **NO-GO GA** | E4 fiscal, E4 pagos, E6 asambleas/hardware full | Ver [mapa épica → gates](critico-consolidado.md#mapa-gate--veredicto-épica-snapshot) |

**Congelamento de escopo comercial:** vendas e demo usam **Capa A** (P0); contrato MSA só promete **Capa B** após gates G-LEGAL-MSA; **Capa C** (moat D1–D12) só em anexo enterprise com G-FISC, G-PAY, G-HW-OEM cumpridos.

## Decisión CEO — Cambio de administradora M31 (2026-12-08)

| Decisión | Valor |
| --- | --- |
| Flujo | **Tres consentimientos:** copropiedad + administradora **saliente** + administradora **entrante** |
| Migración | **Completa** por `coproperty_id` estable (historial operativo, jurídico, cartera, M1–M30 local) |
| UI | Asistente en `/admin` (L2) y centro traspasos en `/director` (L1); enlace desde M28 |
| Gate | **G-MIGRATION-ADMIN** + **G-LEGAL-OPS** / **G-FISC** en corte |
| Spec / UX | [modulo-cambio-administradora.md](../product/modulo-cambio-administradora.md) · wireframes [M31](wireframes-texto-m31-traspaso-administradora.md) · jornada **J16** |

## Decisión CEO — Dashboards integrados por relación cliente (2026-12-08)

| Decisión | Valor |
| --- | --- |
| Modelo | **L0** operador GestiaPH → **L1** cliente plataforma → **L2** conjuntos → **L3** residentes/comunidad |
| Shells | **DB-0** plataforma `/platform` · **DB-A** portfolio `/director` · **DB-B** conjunto `/admin` · **DB-C** contador · **DB-D** consejo (fase 2) · apps **DB-E/F** |
| Integración | Biblioteca widgets M14 (`scope` platform/portfolio/coproperty/unit) + drill-down portfolio→sede; soporte L0 auditado hacia L2 |
| Doc | [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md) · [mapa-dashboards-completo.md](mapa-dashboards-completo.md) · [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md) · [dashboards-personas.md](dashboards-personas.md) |
| Gate ops | **G-PLATFORM-ADMIN** antes de GA del console interno |

## Decisión CEO — Marketplace vitrine, Ads y parceiros (2026-12-08)

| Módulo | Función |
| --- | --- |
| **M27** | Vitrine profissionais (cadastros prestadores M24, opt-in) |
| **M28** | Administradoras licenciadas visibles para conjuntos |
| **M29** | Servicio completo Ads (inventario app, M6, M20, M28) |
| **M30** | Catálogo parceiros en app residentes; gestión completa conjunto |

Hub: [modulo-ecossistema-marketplace.md](../product/modulo-ecossistema-marketplace.md). Moat **D15** / **U58–U61** / **C-072–C-075**. Gates **G-MARKETPLACE**, **G-ADS**. Capa **C** para Ads pleno.

## Decisión CEO — Departamentos completos por perfil (2026-12-08)

| Decisión | Valor |
| --- | --- |
| Modelo | **DPT-01–DPT-15** × perfiles **P-ADM, P-COP, P-AUTO, P-CON, P-RES, P-CAM, P-CTR, P-OTR** |
| RH / Jurídico / Financiero / Administrativo | Specs hub dedicados + módulos M1–M26 existentes |
| Doc canónico | [modelo-departamentos-perfil-cliente.md](../product/modelo-departamentos-perfil-cliente.md) |
| Moat | **D14** / **U57** / **C-071** |
| Código | Feature flags M2 por paquete; sin `apps/` hasta gate 4 |

## Decisión CEO — Apps nativas iOS (Swift) + Android (Kotlin) (2026-12-08)

| Decisión | Valor |
| --- | --- |
| Plataformas | **Swift/SwiftUI** (iOS) · **Kotlin/Compose** (Android) |
| Apps tienda | **Residente** + **Campo** (2 por OS; no 5–6 íconos) |
| Admin / director / contador | **Web** responsive |
| Spec | [modulo-apps-moviles-nativas.md](../product/modulo-apps-moviles-nativas.md) · [apps-mobile-ios-android.md](../engineering/apps-mobile-ios-android.md) |
| Moat | **D13** / **U56** / **C-070** |
| Código | Carpetas `apps/ios-*` / `apps/android-*` **después** gate item 4; Capa A demo puede ser web |

## Decisión CEO — M21–M26 gestión integral conjunto (2026-12-08)

| Módulo | Área |
| --- | --- |
| **M21** | Seguridad operativa (incidentes, pánico, rondas, CCTV ref.) |
| **M22** | Gestión jurídica (expedientes, contratos, plazos) |
| **M23** | Patrimonio y activos bienes comunes |
| **M24** | Proveedores y contratación |
| **M25** | Convivencia y sanciones |
| **M26** | Seguros y riesgos |

**Moat D12.** Índice: [indice-modulos-gestion-conjunto.md](../product/indice-modulos-gestion-conjunto.md). Completitud: [matriz-completude-documentacao.md](matriz-completude-documentacao.md). Código **NO-GO** hasta gate item 4.

## Decisión CEO — M20 Medios indoor (2026-12-08)

| Decisión | Valor |
| --- | --- |
| Módulo | **M20** — cartelería digital gestionada por la **copropiedad** |
| Moat | **D11** + **U49** / **C-063** |
| Capa / demo | **Capa B**, **P2** (1 pantalla simulada en demo) |
| Publicidad | **Prohibida** programática por defecto; slots comerciales solo con flag + **G-MEDIA** |
| Código | Sigue **NO-GO** hasta gate item 4; spec en [modulo-medios-indoor.md](../product/modulo-medios-indoor.md) |

**Próxima ação única obrigatória antes de E0:** gate item 4 — ordem explícita do usuário para primeira linha de código. D1–D5 **encerrados** pelo [Judge](judge-avaliacao-decisoes.md) (2026-12-08).

## Decisión CEO — Rendición, licitaciones, SAC y compliance (2026-12-08)

| Módulo | Función |
| --- | --- |
| **M32** | Rendición de cuentas rigurosa, conciliación, portal transparencia, licitaciones/cotizaciones |
| **M33** | SAC tres niveles: GestiaPH→clientes L1/L2; administradora→conjuntos; conjunto→residentes |
| **M34** | Compliance operativo, checklists Ley 675/1581/DIAN, audit log, conflictos de interés |

Departamentos **DPT-18–DPT-20**. Moats **D17** (transparencia + SAC) y **D18** (compliance auditable). Gates **G-ACCOUNTABILITY**, **G-SAC-TIER**, **G-COMPLIANCE-AUDIT** (`abierto`). Lacunas: [analise-lacunas-areas-governanca.md](analise-lacunas-areas-governanca.md). Wireframes: [wireframes-texto-m32-m34-governanca.md](wireframes-texto-m32-m34-governanca.md). **Crítico M32–M34:** [critico-revisao-m32-m34.md](critico-revisao-m32-m34.md) — **GO doc / NO-GO GA**; backlog **R32–R34** en [critico-consolidado](critico-consolidado.md). Próximo doc obrigatório: runbook SAC-L0 (item R33) e matriz portal transparencia (R32); sem `apps/`.

## Contrato com desenvolvimento

- **Código:** inglês. **UI:** es-CO ([AGENTS.md](../../AGENTS.md)).
- Épica só entra em sprint com: módulo em catálogo, critérios de aceite, mermaid de fluxo se tiver integração externa.
- Crítico bloqueia épica se prometer compliance DIAN/Ley 675 sem ADR/legal.

## Crítico (rodada 1 — registro)

**Riscos:** escopo “soma de todos” é infinito; mitigar com ondas e checklist U1–U55 do posicionamento.  
**Evidência faltante:** demos login concorrentes; piloto hardware OEM.  
**Decisão pendente:** citofonía build vs partner (Ola 4); PT DIAN próprio vs aliado.

## Orca Run — equipe contratada

- **Run ID:** `run_977cafea0571`
- **Hire (2026-12-09):** 7 workers **OMP** (`--agent omp`) — ver [equipe-contratada.md](equipe-contratada.md) com `dispatchId` e child worktrees `gestiaph-*`.
- **Judge / JEV (2026-12-08):** JEV 1.4 → `openrouter/typesafe/jev-router` no OMP; fallback free → `--agent opencode` — [omp-modelos-jev.md](omp-modelos-jev.md).
- **Papéis (onda 1):** CTO, CMO, CPO, CFO, **Crítico**, Legal, Integrações.
- **Papéis (onda 2 — 2026-12-08):** **COO, CSO, CHRO, CCO, CCS** — specs `docs/programa/workers/spec-{coo,cso,chro,cco,ccs}.md`; debates `debate-{coo,cso,chro,cco,ccs}.md`; Crítico reativado para revisão cruzada pós-entrega.
- **CEO (repo principal):** rascunhos R1–R8 já existem; workers produzem **debates** em `docs/programa/debates/`.

## Mandato vigente (CEO / usuário)

| Permitido | Proibido |
| --- | --- |
| `docs/programa/**` (debates, decisões, roadmap escrito) | Código novo em `apps/api`, `apps/web` e pacotes de runtime |
| `docs/architecture/**`, `docs/product/**`, ADRs em `docs/architecture/adr/` | Migrations Drizzle/SQL para domínio de produto |
| Espelho opcional de ADRs em OpenKnowledge (`brain/`, local, não versionado) | Spikes de implementação até **ordem explícita** do usuário |
| Atualizar `docs/index.md`, catálogos, mermaid | Alterar comportamento de deploy além do scaffold já existente |

**Exceção:** pin de versões ou manutenção doc-only quando o SOP de stack exigir — sem novas features de domínio.

Workers OMP: reportar `worker_done` com `--files-modified` limitado a `docs/`. Escalar se outro agente alterar `apps/` durante esta fase.

## Gate para abrir implementação (E0+)

Aceite **CEO (programa)** = debates e ADRs alinhados. **Abrir código** exige aceite **usuário** (item 4).

| # | Critério | Status |
| --- | --- | --- |
| 1 | Debate CTO rodadas 1–8 decididas; [debate-cto.md](debates/debate-cto.md) `accepted` | ✅ 2026-12-08 |
| 2 | [ADR-001-multi-tenant-rls.md](../architecture/adr/ADR-001-multi-tenant-rls.md) versionado e alinhado à rodada 1 | ✅ 2026-12-08 |
| 3 | [Blueprint](../architecture/blueprint-desenvolvimento.md) olas E0→E2 revisado (doc) | ✅ |
| 4 | Ordem explícita do **usuário**: primeira linha de código / épica E0 permitida | ⬜ pendente |

Até o item 4: agentes **não** implementam auth, RLS, MQTT de produto, SPA além do placeholder, nem migrations de domínio.

Espelho opcional antes de E0: `npm run brain:bootstrap` e cópia local `brain/adr/ADR-001-multi-tenant-rls.md` (não commit).

## Próximo passo (só documentação)

1. **Humano G-FISC:** shortlist 2 PT assinado **ou** piloto habilitación DIAN → cerrar [acta-milestone-g-fisc.md](acta-milestone-g-fisc.md); completar [template-rfp-pt-dian.md](template-rfp-pt-dian.md) si aplica (sin `apps/`).  
2. Checklist Wompi (D1, G-PAY) ✅ — canónico [integrations/checklist-onboarding-wompi-coproperty.md](../integrations/checklist-onboarding-wompi-coproperty.md); resumen [checklist-onboarding-wompi-copropiedad.md](checklist-onboarding-wompi-copropiedad.md); blueprint M21–M31 / `marketplace` / `transfer` / DB-A–F en [blueprint](../architecture/blueprint-desenvolvimento.md). **Bloqueante humano:** contrato KYC Wompi piloto. **Não** reabrir D1/D2.  
3. CMO: alinhar GTM — WhatsApp só após BSP (Judge D3).  
4. CPO: J1–J6 ✅ [wireframes-texto-j1-j6.md](wireframes-texto-j1-j6.md); acta G-SCOPE ✅ [acta-g-scope-ceo.md](acta-g-scope-ceo.md); **M27–M30** ✅ [wireframes-texto-m27-m30-marketplace.md](wireframes-texto-m27-m30-marketplace.md); **M21–M26** ✅ [wireframes-texto-m21-m26-operacion.md](wireframes-texto-m21-m26-operacion.md) (CEO 2026-12-08). **Próximo CPO:** Figma só se priorizar CEO; idle até dispatch.  
5. **CEO (doc):** red team Crítico — **G-MIGRATION-ADMIN** (M31) y pack marketplace **M27–M30** (gates G-MARKETPLACE, G-ADS, G-LEGAL-OPS) cuando fila doc humana permitir.  
6. **Usuário:** autorizar gate item 4 quando quiser abrir E0 código.

## Registro workers — CTO (2026-12-08)

| Dispatch | Verificação |
| --- | --- |
| `ctx_445d6b98432c` / `task_17205bd431be` | Verificação gates 1–3 e debate-cto (ver fila abaixo). |
| `ctx_98f127d8b33c` / `task_f98a3613e86c` | Histórico — absorbido por sync canónico abajo. |
| `ctx_88232bb50aa5` / `task_ff10abd4283c` | **worker_done (CEO 2026-12-08):** worktree CTO alineado a **main**; eliminados `acta-g-scope.md`, `acta-judge-d1-d5.md`, carpeta `wireframes/` del worktree; prohibición merge rutas obsoletas documentada. **Idle** hasta entregar dispatch activo. |
| `ctx_031d260bcfa6` / `task_5a15c8af6c37` | **worker_done (CEO merge 2026-12-08):** checklist en `docs/integrations/`, blueprint M21–M31; sin `apps/`. |
| `ctx_2181ad535dfc` / `task_faaab6ae0732` | **worker_done:** CTO **idle** post-dispatch; fuente única **main** (no worktree). |

**Fuente de verdad:** repo **main** `GestiaPH` (no worktree CTO). Nombres canónicos: [acta-g-scope-ceo.md](acta-g-scope-ceo.md), [wireframes-texto-j1-j6.md](wireframes-texto-j1-j6.md), [wireframes-texto-m21-m26-operacion.md](wireframes-texto-m21-m26-operacion.md), [wireframes-texto-m27-m30-marketplace.md](wireframes-texto-m27-m30-marketplace.md), [wireframes-texto-m31-traspaso-administradora.md](wireframes-texto-m31-traspaso-administradora.md), [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md) — **no** introducir en main `acta-g-scope.md` suelto, `acta-judge-d1-d5.md` ni carpeta `wireframes/` del worktree sin dispatch CEO.

**Canónico programa:** catálogo **M1–M31**, [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md), [wireframes-texto-m31-traspaso-administradora.md](wireframes-texto-m31-traspaso-administradora.md). Gates 4 pendente owner; D1–D5 cerradas.

**CTO:** **idle**. Sin código hasta gate 4.

## Registro workers — Legal (2026-12-08)

| Dispatch | Estado |
| --- | --- |
| `ctx_d9949c06227b` / `task_0f676b9e832d` | **Aceite CEO:** entrega cerrada; worktree Legal **idle** até dispatch. |
| `ctx_c20f895d7bf5` / `task_527837bba46c` | **Idle confirmado:** sin edits en worktree; `critico-consolidado.md` solo en **main** (esperado). Gates canónicos: G-LEGAL-MKT, G-LEGAL-MSA, G-LEGAL-ASM, G-LEGAL-PQRS, **G-LEGAL-OPS**, **G-MEDIA**, **G-MARKETPLACE**, **G-ADS**. |
| `ctx_694d53d15089` / `task_0e86ed1cee78` | **worker_done (CEO 2026-12-08):** cierre explícito post-`task_527837bba46c`; worktree Legal **idle**; **sin** edits doc/código; **gate 4** bloqueado hasta dispatch CEO. Gates canónicos solo en **main** (G-LEGAL-OPS, G-MEDIA, G-MARKETPLACE, G-ADS). |

**Pendientes humanos (sin agente):** abogado CO, dictamen, MSA, matriz PQRS, reverificación trimestral precios.

**Próximo dispatch CEO → Legal (doc):** plantillas/copy **M22/M25/M20/M27–M30** (patrocinado, vitrine opt-in, directorio administradoras); revisión [brief-revision-asesor-legal-co.md](debates/brief-revision-asesor-legal-co.md). Opcional alinear `debate-legal.md` con marketplace.

## Registro workers — CPO (2026-12-08)

| Dispatch | Verificação |
| --- | --- |
| `ctx_f7ea7f8a9f1a` / `task_c838f077d8e9` | **Cerrado (CEO):** [wireframes-texto-m21-m26-operacion.md](wireframes-texto-m21-m26-operacion.md) en main; CEO avisó worker (`send` post-`worker_done`); CPO **idle**; sin `apps/`. Próximo: Figma só sob dispatch CEO. |
| `ctx_9b05392657a9` / `task_000ca09054be` | **worker_done:** CPO confirmó M21–M26 canónico en main; **idle**. |
| `ctx_88b65fac6ad6` / `task_6797f89d0b5f` | **worker_done:** idle aceito; **M27–M30** e **M31** já canónicos no main (CEO); fila atualizada. |
| `ctx_490d0cddd6e4` / `task_9e25b2c6bcea` | Histórico — verificação J1–J6 e G-SCOPE. |

## Registro workers — Crítico (2026-12-08)

| Estado | Regla CEO |
| --- | --- |
| Worktree `gestiaph-critic` **idle** | Sem `apps/` nem migrations. **D1–D5** cerradas — sin voto del usuario. |
| Reactivación | Solo **dispatch CEO**: revisión gates **G-\*** tras cambio doc (**G-LEGAL-OPS**, **G-MEDIA**, **M21–M26**, **M27–M30**, **M31**, **G-MARKETPLACE**, **G-ADS**, **G-MIGRATION-ADMIN**) o rodada red team. |
| Canónico | [critico-consolidado.md](critico-consolidado.md) + [debate-critic.md](debates/debate-critic.md) en repo principal. |
| Gate 4 | Código bloqueado hasta orden explícita del owner. |
| `msg_20524604799d` → `msg_8c8e60f198c9` | Crítico confirmó gatillos ampliados + idle; CEO cerró lista canónica (**M31**, **G-MIGRATION-ADMIN**, wireframes M31). |
| `msg_db66d3d728e6` → `msg_0aac949bc114` | Crítico **idle**; sin red team neste hilo; reativa só com dispatch CEO (item 5 próximo passo). |

## Registro workers — CFO (2026-12-08)

| Dispatch | Verificação |
| --- | --- |
| `ctx_cf5be3916c32` / `task_a0272fa1e9e1` | **Idle (worker_done):** D1/D2 cerradas en main; `gestiaph-cfo` sin `architecture/decisions/` ni edits; canón fiscal intacto. CEO dispatch `ctx_b711222495c9`: RFP/acta solo en main. |
| `ctx_7080ecdfc609` / `task_70f7a1778efa` | **worker_done (CEO 2026-12-08):** sync `gestiaph-cfo` ↔ **main** — [acta-milestone-g-fisc.md](acta-milestone-g-fisc.md), [template-rfp-pt-dian.md](template-rfp-pt-dian.md) (borrador), [judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md), [decisoes-pendentes-integracoes.md](decisoes-pendentes-integracoes.md), [debate-cfo.md](debates/debate-cfo.md); README idle solo en worktree CFO. **Sin** `apps/` ni RFP completo. **Idle** hasta cierre humano G-FISC (acta §3–5) o dispatch CEO. |
| `ctx_b711222495c9` / `task_e6a51b38025f` | **worker_done (CEO 2026-12-08):** re-verificación idle — worktree CFO = **main** (acta + template RFP en `programa/`; sin `architecture/decisions/`; sin RFP duplicado). **CEO reply:** idle mantido; checklist Wompi cerrado en main; CFO sin paralelo hasta G-FISC §3–5 o nuevo dispatch RFP. |
| `ctx_95f7d03fedb1` / `task_39d3578e5839` | Histórico — mismo estado idle. |
| `ctx_fab627cfab4b` / `task_54fad90244f8` | Histórico — dispatch anterior. |
| **CEO — G-FISC** | Plantillas: [acta-milestone-g-fisc.md](acta-milestone-g-fisc.md), [template-rfp-pt-dian.md](template-rfp-pt-dian.md). **Bloqueante humano:** acta **§3–§5** (shortlist 2 PT firmado **o** piloto habilitación DIAN). Checklist Wompi doc cerrado (ítem 2): [integrations/checklist-onboarding-wompi-coproperty.md](../integrations/checklist-onboarding-wompi-coproperty.md); CFO **no** autocompleta RFP hasta acta cerrada. |

## Decisión CEO — Hire wave C (COO, CSO, CHRO, CCO, CCS) (2026-12-08)

| Papel | Dispatch | Task | Entregável |
| --- | --- | --- | --- |
| **COO** | `ctx_a2cbf3ac4bdd` | `task_5889555c44e8` | `debate-coo.md` + lacunas operativas |
| **CSO** | `ctx_9fb03dd94fd2` | `task_027c6cc7bed7` | `debate-cso.md` + M21/M12 |
| **CHRO** | `ctx_3c152dd1cd77` | `task_8edf981b720f` | `debate-chro.md` + hubs RH |
| **CCO** | `ctx_545b97f9db0e` | `task_9aa5966f1691` | `debate-cco.md` + marketplace |
| **CCS** | `ctx_10f5a3bee3f3` | `task_2369b99b6b8e` | `debate-ccs.md` + [playbook-onboarding-cliente.md](playbook-onboarding-cliente.md) |
| **Crítico wave C** | `ctx_0b1cbd64ea5d` | `task_f634c481e65e` | [red-team-wave-c-critico.md](red-team-wave-c-critico.md) |

**CEO (pré-merge):** specs **M4/M6/M7** en main; workers debaten y corrigen sin duplicar rutas paralelas. **Gate 4** sigue **NO-GO** código.

## Registro workers — wave C (2026-12-08)

| Worker | Estado | Nota |
| --- | --- | --- |
| COO, CSO, CHRO, CCO, CCS | **em execução** OMP | `worker_done` → CEO merge debates a main |
| Crítico wave C | **em execução** | Consolidar tras entregas; no recrear debate-critic.md entero |

---

---
title: CEO — orquestração de agentes e rodadas de debate
status: active
locale: pt-BR
started: 2026-12-09
---

# Programa CEO GestiaPH

**Objetivo:** sair do brainstorm com **documentação executável** (módulos, dashboards, mermaid, fases) para iniciar desenvolvimento sem ambiguidade.

**CEO (coordenador):** agente principal na worktree `GestiaPH`. **Workers Orca:** CTO, CMO, CPO/UX, CFO-contábil, **Crítico** (presente em todas as rodadas).

## Equipe contratada (papéis)

| Papel | ID | Responsabilidade | Entregável principal |
| --- | --- | --- | --- |
| **CEO** | ceo | Priorização, síntese, gates | Este programa + merges |
| **CTO** | cto | Arquitetura, domínios, dados, MQTT, API | `architecture/blueprint-desenvolvimento.md` |
| **CMO** | cmo | GTM, pricing narrative, es-CO messaging | Seção GTM + `marca-gestiaph` alinhada |
| **CPO / UX** | cpo | Jornadas, dashboards, IA de produto | `dashboards-personas.md` + wireframes texto |
| **CFO / Contador (produto)** | cfo | DIAN, NIIF, cartera↔libro | Validação `modulo-contabilidad-dian-niif` |
| **Crítico** | critic | Challenge em **toda** rodada | Bloco **Crítico:** em cada doc + `rodada-*-critica.md` |

Regra: **nenhuma rodada fecha** sem subseção `## Crítico (rodada N)` com pelo menos: *riscos*, *o que falta evidência*, *decisão pendente*.

## Rodadas (5–10 por eixo)

Cada **eixo** debate 5–10 idas e vindas; o Crítico comenta ao fim de cada uma.

| Rodada | Eixo | Participantes | Meta de saída |
| --- | --- | --- | --- |
| **R1** | Visão e soma competitiva | CEO, CMO, Crítico | Posicionamento e público comprador fechados |
| **R2** | Catálogo de módulos | CPO, CTO, Crítico | Lista M1–M14 priorizada |
| **R3** | Dashboards e apps | CPO, CMO, Crítico | 6 personas com KPIs e navegação |
| **R4** | Arquitetura e multi-tenant | CTO, Crítico | C4 + RLS + event bus |
| **R5** | Dados e integrações | CTO, CFO, Crítico | Wompi, DIAN, OEM acceso |
| **R6** | Faseamento MVP→GA | CEO, CTO, CPO, Crítico | Ondas 1–4 com critérios de done |
| **R7** | Segurança e compliance | CTO, CFO, Crítico | Habeas Data, auditoría, PCI |
| **R8** | GTM e pricing | CMO, CEO, Crítico | Segmentos CO, mensagem es-CO |
| **R9** | Riscos e dependências | Todos + Crítico | Top 10 riscos + mitigação |
| **R10** | Go / no-go dev | CEO, Crítico | Checklist “pode codar Épica E1” |

**R1 concluída (síntese CEO):** GestiaPH = [soma + moat](../product/posicionamento-soma-competidores.md); comprador **empresa administradora**; mercado **100 % CO**.

## Estado atual das rodadas

| Rodada | Status | Artefato |
| --- | --- | --- |
| R1 | Done (CEO) | `posicionamento-soma-competidores.md`, `analise-concorrentes-completa.md` |
| R2 | Done (CEO draft) | [catalogo-modulos.md](catalogo-modulos.md) |
| R3 | Done (CEO draft) | [dashboards-personas.md](dashboards-personas.md) |
| R4 | Done (CEO draft) | [blueprint-desenvolvimento.md](../architecture/blueprint-desenvolvimento.md) |
| R5 | Done (CEO) | ADR-001–004 |
| R6 | Done (CEO) | Épicas E0–E6 |
| R7 | Done (CEO) | ADR-003 compliance gate |
| R8 | Done (CEO) | `gtm-es-co.md` expandido |
| R9–R10 | Parcial (Crítico 2026-12-09) | [debate-critic.md](debates/debate-critic.md) § CEO R9–R10; [critico-consolidado.md](critico-consolidado.md) gates+evidencia — **GO doc E0**; **NO-GO código** |

## Contrato com desenvolvimento

- **Código:** inglês. **UI:** es-CO ([AGENTS.md](../../AGENTS.md)).
- Épica só entra em sprint com: módulo em catálogo, critérios de aceite, mermaid de fluxo se tiver integração externa.
- Crítico bloqueia épica se prometer compliance DIAN/Ley 675 sem ADR/legal.

## Crítico (rodada 1 — registro)

**Riscos:** escopo “soma de todos” é infinito; mitigar com ondas e checklist U1–U32 do posicionamento.  
**Evidência faltante:** demos login concorrentes; piloto hardware OEM.  
**Decisão pendente:** citofonía build vs partner (Ola 4); PT DIAN próprio vs aliado.

## Orca Run — equipe contratada

- **Run ID:** `run_977cafea0571`
- **Hire (2026-12-09):** 7 workers **OMP** (`--agent omp`) — ver [equipe-contratada.md](equipe-contratada.md) com `dispatchId` e child worktrees `gestiaph-*`.
- **Papéis:** CTO, CMO, CPO, CFO, **Crítico**, Legal, Integrações.
- **CEO (repo principal):** rascunhos R1–R8 já existem; workers produzem **debates** em `docs/programa/debates/`.

## Política atual — sem código

**Mandato usuário:** nenhum código deve ser iniciado. Fase ativa = brainstorm, debates Orca, documentação, mermaid, ADRs, dashboards (spec).

Workers OMP: **não** implementar spikes nem alterar `apps/api` / `apps/web` além de docs.

## Próximo passo (só documentação)

1. Rodadas 9–10: consolidar debates `gestiaph-*` → `docs/programa/debates/`.  
2. Revisão contigo: prioridades de módulo sem épica de código.  
3. CEO merge dos child worktrees quando workers reportarem.

---

---
title: CEO — orquestração de agentes e rodadas de debate
status: active
locale: pt-BR
started: 2026-12-09
---

# Programa CEO GestiaPH

**Objetivo:** sair do brainstorm com **documentação executável** (módulos, dashboards, mermaid, fases) para iniciar desenvolvimento sem ambiguidade.

**CEO (coordenador):** agente principal na worktree `GestiaPH`. **Workers Orca:** CTO, CMO, CPO/UX, CFO-contábil, **Crítico** (presente em todas as rodadas).

## Equipe contratada (papéis)

| Papel | ID | Responsabilidade | Entregável principal |
| --- | --- | --- | --- |
| **CEO** | ceo | Priorização, síntese, gates | Este programa + merges |
| **CTO** | cto | Arquitetura, domínios, dados, MQTT, API | `architecture/blueprint-desenvolvimento.md` |
| **CMO** | cmo | GTM, pricing narrative, es-CO messaging | Seção GTM + `marca-gestiaph` alinhada |
| **CPO / UX** | cpo | Jornadas, dashboards, IA de produto | `dashboards-personas.md` + wireframes texto |
| **CFO / Contador (produto)** | cfo | DIAN, NIIF, cartera↔libro | Validação `modulo-contabilidad-dian-niif` |
| **Crítico** | critic | Challenge em **toda** rodada | Bloco **Crítico:** em cada doc + `rodada-*-critica.md` |

Regra: **nenhuma rodada fecha** sem subseção `## Crítico (rodada N)` com pelo menos: *riscos*, *o que falta evidência*, *decisão pendente*.

## Rodadas (5–10 por eixo)

Cada **eixo** debate 5–10 idas e vindas; o Crítico comenta ao fim de cada uma.

| Rodada | Eixo | Participantes | Meta de saída |
| --- | --- | --- | --- |
| **R1** | Visão e soma competitiva | CEO, CMO, Crítico | Posicionamento e público comprador fechados |
| **R2** | Catálogo de módulos | CPO, CTO, Crítico | Lista M1–M14 priorizada |
| **R3** | Dashboards e apps | CPO, CMO, Crítico | 6 personas com KPIs e navegação |
| **R4** | Arquitetura e multi-tenant | CTO, Crítico | C4 + RLS + event bus |
| **R5** | Dados e integrações | CTO, CFO, Crítico | Wompi, DIAN, OEM acceso |
| **R6** | Faseamento MVP→GA | CEO, CTO, CPO, Crítico | Ondas 1–4 com critérios de done |
| **R7** | Segurança e compliance | CTO, CFO, Crítico | Habeas Data, auditoría, PCI |
| **R8** | GTM e pricing | CMO, CEO, Crítico | Segmentos CO, mensagem es-CO |
| **R9** | Riscos e dependências | Todos + Crítico | Top 10 riscos + mitigação |
| **R10** | Go / no-go dev | CEO, Crítico | Checklist “pode codar Épica E1” |

**R1 concluída (síntese CEO):** GestiaPH = [soma + moat](../product/posicionamento-soma-competidores.md); comprador **empresa administradora**; mercado **100 % CO**.

## Estado atual das rodadas

| Rodada | Status | Artefato |
| --- | --- | --- |
| R1 | Done (CEO) | `posicionamento-soma-competidores.md`, `analise-concorrentes-completa.md` |
| R2 | Done (CEO draft) | [catalogo-modulos.md](catalogo-modulos.md) |
| R3 | Done (CEO draft) | [dashboards-personas.md](dashboards-personas.md) |
| R4 | Done (CEO draft) | [blueprint-desenvolvimento.md](../architecture/blueprint-desenvolvimento.md) |
| R5 | Done (CEO) | ADR-001–004 |
| R6 | Done (CEO) | Épicas E0–E6 |
| R7 | Done (CEO) | ADR-003 compliance gate |
| R8 | Done (CEO) | `gtm-es-co.md` expandido |
| R9–R10 | Parcial | `critico-consolidado.md` — GO E0 |

## Contrato com desenvolvimento

- **Código:** inglês. **UI:** es-CO ([AGENTS.md](../../AGENTS.md)).
- Épica só entra em sprint com: módulo em catálogo, critérios de aceite, mermaid de fluxo se tiver integração externa.
- Crítico bloqueia épica se prometer compliance DIAN/Ley 675 sem ADR/legal.

## Crítico (rodada 1 — registro)

**Riscos:** escopo “soma de todos” é infinito; mitigar com ondas e checklist U1–U32 do posicionamento.  
**Evidência faltante:** demos login concorrentes; piloto hardware OEM.  
**Decisão pendente:** citofonía build vs partner (Ola 4); PT DIAN próprio vs aliado.

## Orca Run — equipe contratada

- **Run ID:** `run_977cafea0571`
- **Hire (2026-12-09):** 7 workers **OMP** (`--agent omp`) — ver [equipe-contratada.md](equipe-contratada.md) com `dispatchId` e child worktrees `gestiaph-*`.
- **Papéis:** CTO, CMO, CPO, CFO, **Crítico**, Legal, Integrações.
- **CEO (repo principal):** rascunhos R1–R8 já existem; workers produzem **debates** em `docs/programa/debates/`.

## Política atual — sem código

**Mandato usuário:** nenhum código deve ser iniciado. Fase ativa = brainstorm, debates Orca, documentação, mermaid, ADRs, dashboards (spec).

Workers OMP: **não** implementar spikes nem alterar `apps/api` / `apps/web` além de docs.

## Próximo passo (só documentação)

1. Rodadas 9–10: consolidar debates `gestiaph-*` → `docs/programa/debates/`.  
2. Revisão contigo: prioridades de módulo sem épica de código.  
3. CEO merge dos child worktrees quando workers reportarem.