---
title: Reanálise CopilotKit/OpenBot (2026-12) vs GAOS + nightly M40
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
upstream: https://github.com/CopilotKit/OpenBot
license_template: MIT
intelligence: commercial
---

# Debate — CopilotKit/OpenBot revisitado

**Contexto GestiaPH (dez/2026):** [GAOS ADR-013](../../../../architecture/adr/ADR-013-agent-os-platform-runtime.md), M40 = [nightly ADR-012](../../../../architecture/adr/ADR-012-desktop-nightly-openbot.md), ADR-011 CopilotKit fork **superseded**.

**Pergunta:** O que [CopilotKit/OpenBot](https://github.com/CopilotKit/OpenBot) **vale hoje** para nós?

---

## Rodada 1 — Evidência upstream (mudou desde ADR-011)

### CTO (2026-12-08 README + docs)

| Camada | Conteúdo |
| --- | --- |
| **Template MIT** | White-label, `app/` React, desktop Mac/Win assinados |
| **OpenBot backend** | API workspace, built-in Bots, MCP, **computers** VM, Cedar policies, audit, Postgres |
| **CopilotKit Intelligence** | Memória, learning, governance — **licença separada**, Helm K8s |
| **OpenBot for Business** | SSO empresa, permissões tools, aprovações, audit (early access) |
| **Superfícies** | Desktop, web, mobile, Slack/Teams (roadmap comercial) |
| **Integração agentes** | **AG-UI** + dezenas de frameworks (LangGraph, ADK, etc.) |
| **Mgmt K8s** | `management-agent` → serviço CopilotKit (upgrades); desligável |

**Stars ~15k;** push ativo mesma data análise.

### Crítico

- «Enterprise ready» no README empurra **segundo stack** (backend + Intelligence), não biblioteca UI.
- Kubernetes default liga gestão CopilotKit — **soberania** e DPA Colombia.

### Decisión

Atualizar mental model: OpenBot 2026 = **produto workspace + protocolo AG-UI**, não só demo Docker laptop.

---

## Rodada 2 — Onde encaixa em GestiaPH (sem contradizer GAOS)

| Uso | CopilotKit/OpenBot | Decisão |
| --- | --- | --- |
| **Fork M40 shell** | Concorre com nightly (menos features desktop maduras) | **Não** (ADR-012) |
| **Segundo backend Hono** | Duplica GAOS + RLS | **Proibido** L1/L2 |
| **Intelligence bundled** | Custo + dados fora tenant único | **Não** GA; CFO se enterprise |
| **`@copilotkit/react-*` em `apps/web`** | Chat, approvals, generative UI M19 | **Sim** (UI) |
| **AG-UI endpoint em `apps/api`** | GAOS fala com clientes padrão | **Sim** (ADR-013 ext.) |
| **Padrões docs** approvals/routines/Bots | Inspiração GAOS + M35 | **Sim** (doc) |
| **Helm openbot-bundle** | Outro cluster PH | **Não** |

```mermaid
flowchart LR
  subgraph use [O que usamos]
    CK[@copilotkit/react apps/web]
    AGUI[AG-UI /v1/ai/ag-ui GAOS]
  end
  subgraph no [O que não deployamos]
    OB[OpenBot server Hono]
    INT[Intelligence]
    VM[Bot computers]
  end
  CK --> AGUI
  M40[M40 nightly] --> AGUI
  OB -.->|NO| X[ ]
```

### Crítico

- Misturar CopilotKit UI com Solid nightly sem contrato = duas UX agente.

### Decisión

**Biblioteca + protocolo**, não fork OpenBot 2026.

---

## Rodada 3 — CopilotKit vs nightly vs GAOS (matriz 2026)

| Necessidade | GAOS (nosso) | nightly M40 | CopilotKit/OpenBot |
| --- | --- | --- | --- |
| Multi-tenant RLS PH | **Dono** | Cliente | Backend próprio org |
| Filas / workers audit | **Dono** | UI cola local | Backend + Intelligence |
| Instalador desktop | — | **Forte** | DMG/EXE bons |
| UI chat enterprise | Via CK web | Solid nativo | **Referência** `app/` |
| Aprovações humanas | M35/M36 + GAOS | Similar OpenBot nightly | **Cedar docs** OpenBot |
| AG-UI | **Expõe** | Consumidor opcional | **Nativo** |
| Computers/browser bot | Off | Strip v1 | **Core upstream** — risco |
| MIT template | N/A | NC waived CEO | **MIT** app |

### Crítico

- CopilotKit «OpenBot for Business» **compete na narrativa** com GAOS — marketing não pode vender os dois como iguais.

### Decisión

GAOS = **runtime GestiaPH**; CopilotKit = **face web** + compat AG-UI; nightly = **shell desktop**.

---

## Rodada 4 — Plano viável CopilotKit (sem fork repo)

| # | Entrega | Épica |
| --- | --- | --- |
| 1 | Pin `@copilotkit/*` em stack-catalog; doc oficial antes pin | E5 |
| 2 | GAOS: rotas AG-UI mapeando tools registry PH | E5 |
| 3 | M19: painel CopilotKit (es-CO) + `AiSuggestion` confirm | E5 |
| 4 | Spike: OpenBot `app/` **só leitura** padrões approvals — não vendor | Doc |
| 5 | M40 nightly: painel agente via AG-UI GAOS (não Intelligence) | M40 D3 |
| 6 | Avaliar **OpenBot for Business** só se GAOS + legal falharem prazo | Gate CFO |

### Crítico

- Importar `server/` OpenBot = ressuscitar ADR-011 erros.

### Decisión

**GO** itens 1–5; **NO-GO** deploy backend OpenBot em produção cliente.

---

## Rodada 5 — Veredicto CEO

| Pergunta | Resposta |
| --- | --- |
| Reativar fork CopilotKit M40? | **Não** — nightly + GAOS |
| CopilotKit morreu para nós? | **Não** — mais relevante em **web M19** pós-GAOS |
| OpenBot repo inteiro? | **Referência MIT**, não subtree produção |
| ADR-011 | Mantém histórico; lição válida |

### GO/NO-GO

| GO | NO-GO |
| --- | --- |
| AG-UI + React CopilotKit → GAOS | openbot-bundle K8s tenant |
| Estudar approvals OpenBot docs → M35 | Computers em cliente |
| | Intelligence sem contrato |

---

## Referencias

- [debate-cto-m40-desktop-openbot.md](debate-cto-m40-desktop-openbot.md) (histórico)
- [ADR-011](../../../../architecture/adr/ADR-011-desktop-openbot-fork.md) superseded
- [ADR-013](../../../../architecture/adr/ADR-013-agent-os-platform-runtime.md)
- [ADR-012](../../../../architecture/adr/ADR-012-desktop-nightly-openbot.md)
- Upstream: [architecture.md](https://github.com/CopilotKit/OpenBot/blob/main/docs/architecture.md), [approvals.md](https://github.com/CopilotKit/OpenBot/blob/main/docs/approvals.md)