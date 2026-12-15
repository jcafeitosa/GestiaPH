---
title: Plano — fork OpenBot → GestiaPH Escritorio
status: superseded
locale: pt-BR
adr: ADR-011
upstream: https://github.com/CopilotKit/OpenBot
upstream_rejected: https://github.com/nightly-labs/openbot
last_updated: 2026-12-08
---

# Fork OpenBot (CopilotKit) — **arquivado**

> **Histórico.** Este plano não é a decisão vigente. Desde 2026-12-13 o desktop é o fork OpenBot rebrandado como GestiaPH, com SQLite original local segregado por organização e usuário para o estado dos agentes; ver [ADR-026, Emenda de 2026-12-13](../architecture/adr/ADR-026-openbot-modulo-monorepo-runtime-online.md#emenda-de-2026-12-13-armazenamento-local-do-desktop).

> **Desktop vigente:** [ADR-026](../architecture/adr/ADR-026-openbot-modulo-monorepo-runtime-online.md) e sua Emenda de 2026-12-13 (fork OpenBot rebrandado como GestiaPH). Este plano e a linha nightly de [ADR-012](../architecture/adr/ADR-012-desktop-nightly-openbot.md) ([viabilidade](desktop-nightly-openbot-viabilidad.md)) não definem mais o desktop. O fork CopilotKit descrito aqui não é implementado.

# Fork OpenBot: análise técnica e plano de adaptação (histórico ADR-011)

## 1. Análise do upstream (OpenBot)

### O que o repositório entrega

| Caminho (típico) | Tecnologia | Função |
| --- | --- | --- |
| `app/` | React 19 + Vite | UI principal (canales, chat, settings) |
| `server/` | Hono + Bun | API v2 multi-`organization`, audit Cedar, conectores |
| Docker Compose | Postgres 5432, agents | Backend “laptop” no instalador desktop |
| Desktop `.dmg` / `.exe` | Empacotador + k3d/local Intelligence | Setup one-click |
| `api/openapi/` | OpenAPI 3.1 | Cliente gerado em `app/src/lib/api/generated` |
| AG-UI | Protocolo CopilotKit | Agentes + tools |

**Licença:** código template **MIT**; **CopilotKit Intelligence** é produto separado (trial/local/produção).

### Incompatibilidades directas com GestiaPH

| OpenBot | GestiaPH | Resolução |
| --- | --- | --- |
| Tenant = `organization` Hono | `management_company_id` + `coproperty_id` + RLS | Não usar server OpenBot; API Elysia |
| Postgres dedicado OpenBot | Postgres único SaaS | Não segunda base |
| Browser VM por Bot | Portería real + Wompi web | Desligar computers no fork cliente |
| Intelligence threads | M19 + futuro Redis/pg audit | Endpoint AG-UI próprio |

---

## 2. Estratégia de fork (recomendada)

### Opção escolhida: **B+ — Fork `app/` + shell desktop, API GestiaPH**

```mermaid
flowchart LR
  subgraph fork [apps/desktop fork OpenBot app]
    MAIN[Electron main process]
    RENDER[React renderer es-CO]
    PRELOAD[preload seguro]
  end
  subgraph monorepo [GestiaPH monorepo]
    API[apps/api Elysia]
    CTR[packages/contracts]
    WEB[apps/web]
  end
  MAIN --> PRELOAD --> RENDER
  RENDER --> API
  RENDER --> CTR
  RENDER -.->|opcional| WEB
```

**Não escolhida para v1:**

- **A** — WebView puro sem fork (Tauri + URL): mais simples pero sin bandeja CopilotKit nativa.
- **C** — Fork completo com `server/` Hono: vetado pelo debate (duplicidade).

### Passos de fork (checklist)

1. **Legal:** copiar `LICENSE` MIT; `THIRD_PARTY_NOTICES.md` com OpenBot + CopilotKit packages.
2. **Git:** `git remote add openbot-upstream https://github.com/CopilotKit/OpenBot.git`
3. **Import inicial:** subtree ou clone shallow de `app/` → `apps/desktop/src/` (ajustar paths).
4. **Remover / não importar:** `server/`, `helm/`, `agent-*`, scripts que sobem segundo Postgres.
5. **Substituir cliente API:** apagar geração `organizations/{id}`; gerar cliente OpenAPI **GestiaPH** `/v1` quando estável.
6. **Auth:** fluxo Better Auth — `openExternal` browser login + callback `gestiaph://auth/callback` ou cookie partition WebView.
7. **Branding:** assets GestiaPH; locale `es-CO` ([glossario-es-co.md](../product/glossario-es-co.md)).
8. **Feature flags:** `DESKTOP_M19_COPILOT=false` até AG-UI endpoint existir.

---

## 3. Integração M19 / CopilotKit

### Camada API (novo em `apps/api`)

| Componente | Descripción |
| --- | --- |
| `src/ai/ag-ui/` | Servidor AG-UI sobre Elysia (ou worker Bun dedicado) |
| Tools | MCP **gestiaph-tools**: `create_pqrs`, `list_visitors`, `suggest_announcement` — só com `AiSuggestion` + aceite user ADR-008 |
| RAG | Índice por `coproperty_id` — mesmo M19 |

### Camada desktop

- Pacotes: `@copilotkit/react-core` (e relacionados) — **catalogar** em stack-catalog antes pin.
- UI fork OpenBot: painel lateral “Asistente PH” (es-CO), não “Bot” genérico.
- Sem `agent-computer` — tools só API GestiaPH.

### Alternativa sem CopilotKit npm

- Reutilizar só layout OpenBot; chat custom com SSE da API — maior esforço UX.

---

## 4. Fases e estimativa (documental)

| Fase | Duração orientativa | Done criteria |
| --- | --- | --- |
| **D0** | 1 sprint doc | ADR-011, debate, gates |
| **D1** Spike | 1–2 sem | Build Mac/Win abre login web GestiaPH |
| **D2** MVP | 2–3 sprints | DB-A/B navegação + notificações OS básicas |
| **D3** M19 panel | 2 sprints | AG-UI + 3 tools read-only |
| **D4** GA | +Legal/CSO | G-DESKTOP-CLIENT cerrado, auto-update firmado |

Épica ingéniería: **E5 ext.** alineada a M40 (post E1 web estable).

---

## 5. CI / release

| Item | Notas |
| --- | --- |
| macOS | Notarization Apple (referência upstream OpenBot) |
| Windows | Authenticode |
| Canal | `desktop-stable`, version semver alinhado app |
| Telemetry | M37 opt-in; sem PII em logs desktop |

---

## 6. Sync upstream

- Trimestral: diff `app/` OpenBot → cherry-pick UI fixes segurança.
- Registar breaking AG-UI em ADR-008 addendum.

---

## 7. Verificação antes de código

- [ ] Linha OpenBot + CopilotKit em [stack-catalog.md](stack-catalog.md)
- [ ] Gate G-DESKTOP-CLIENT em critico-consolidado
- [ ] ADR-008 aceite para AG-UI endpoint spec
- [ ] CPO copy “GestiaPH Escritorio” em glossário

## Referencias

- [debate-cto-m40-desktop-openbot.md](../archive/2026-12/programa/debates/debate-cto-m40-desktop-openbot.md)
- [ADR-011](../architecture/adr/ADR-011-desktop-openbot-fork.md)
- [modulo-cliente-escritorio.md](../product/modulo-cliente-escritorio.md)
- OpenBot docs: [architecture.md](https://github.com/CopilotKit/OpenBot/blob/main/docs/architecture.md) (upstream)