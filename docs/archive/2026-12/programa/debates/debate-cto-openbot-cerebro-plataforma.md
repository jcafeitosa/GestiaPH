---
title: Debate CTO — nightly OpenBot como cérebro na plataforma
status: withdrawn
superseded_by: debate-ceo-sem-orca-sem-openbot.md
ceo_accepted: 2026-12-08
locale: pt-BR
amends: debate-cto-agent-os-plataforma.md, ADR-013
upstream: https://github.com/nightly-labs/openbot
---

# Debate — OpenBot *dentro* da plataforma como cérebro

**Mandato CEO:** ter **[nightly-labs/openbot](https://github.com/nightly-labs/openbot)** como **cérebro** do SO de agentes **dentro** do GestiaPH (não só shell M40).

**Pergunta:** Isto contradiz GAOS? Como viabilizar sem quebrar multi-tenant?

---

## Rodada 1 — Desambiguação (3 OpenBots)

| Nome | O quê | Pode ser cérebro L1/L2? |
| --- | --- | --- |
| **CopilotKit/OpenBot** | Template MIT + backend Hono + Intelligence $ | **Não** — stack paralelo ([reanálise 2026](debate-cto-copilotkit-openbot-reanalise-2026.md)) |
| **nightly laptop** | Electron + `openbot.db` SQLite + providers CLI | **Não** — cérebro por máquina |
| **nightly `src/backend` (runtime agente)** | AgentService, filas, routines, ACP, plugins | **Sim** — se **portado** para nuvem + PostgreSQL |

**Decisión:** «OpenBot como cérebro» = **opção D** abaixo, não reviver ADR-011 nem SQLite desktop.

---

## Rodada 2 — Arquitectura D — **OpenBot Core Cloud (OCC)**

GAOS (M42) **é** o runtime nightly **headless** na infra GestiaPH. Nome interno equivalente: **GestiaPH OpenBot Core**; marca cliente continua «**Centro de agentes GestiaPH**» (es-CO).

```mermaid
flowchart TB
  subgraph clients [Clientes — mesmo protocolo]
    WEB[M19 web]
    DSK[M40 nightly]
    WA[WhatsApp worker]
  end
  subgraph occ [OpenBot Core Cloud — apps/api ou apps/agent-os]
    AG[Agent loop nightly portado]
    Q[Filas FIFO / pause / routines]
    PLG[Plugins gestiaph-ph]
    API["/v1/ai/* OpenAI-compatible + SSE"]
  end
  subgraph stores [Verdade multi-tenant]
    PG[(PostgreSQL RLS)]
    RD[Redis workers]
  end
  WEB --> API
  DSK --> API
  WA --> API
  API --> AG
  AG --> Q
  Q --> RD
  AG --> PLG
  PLG --> PG
  AG --> PG
```

### CTO — o que portar do upstream nightly

| Módulo upstream | Destino GestiaPH | Alteração obrigatória |
| --- | --- | --- |
| `AgentService` / loop ACP | `apps/api/src/ai/` ou `apps/agent-os/` | Sem shell; sem `danger-full-access` |
| Filas / pause / cancel | OCC + Redis | Persistência **PG**, não SQLite |
| Routines (v2) | OCC | `tenant_id` + allowlist M4/M10 |
| Provider registry | **Um** provider `gestiaph` | Aponta para OCC (não Codex CLI em GA) |
| Plugins / skills | `packages/gestiaph-openbot-plugin` | Tools HTTP PH + RLS |
| Browser / Computer Use | **Fora** GA | M40 allowlist WebView só |

### Crítico

- Portar backend nightly ≠ copiar repo inteiro — **~12k ficheiros**; só pacotes agente + contratos.
- Releases diárias upstream: fork precisa **branch ingest** trimestral ou subtree filtrado.
- Licença NC: waived CEO para fork; **não** redistribuir binário «OpenBot» público.

### Decisión

**GO** OCC como implementação canónica de **GAOS / M42**.

---

## Rodada 3 — O que o M40 continua a ser

| Antes (só thin) | Agora (cérebro OCC) |
| --- | --- |
| SQLite opcional cache | Cache **offline lectura**; sync obrigatório com OCC |
| Provider `gestiaph-api` | Cliente **nativo** do mesmo protocolo que M19 |
| Side panel / fila UI | **Espelho** do estado OCC (não fonte de verdade) |

M40 mantém valor: notificações OS, browser panel, instalador — **sem** segundo cérebro.

---

## Rodada 4 — NO-GO explícito

| Proibido | Motivo |
| --- | --- |
| OpenBot Docker «laptop» por tenant | Custo, sem RLS central |
| `openbot.db` como ledger PQRS/cartera | ADR-001 |
| Providers CLI no build `gestiaph` GA | Risco shell + vazamento |
| Dois motores (OCC + OpenBot Hono CopilotKit) | Duplicação |
| Agente autónomo cobro/DIAN | Crítico NO-GO |

---

## Rodada 5 — Plano de implementação (E5)

| Fase | Entrega |
| --- | --- |
| **OCC-G0** | Contratos `AiRun` / sessão compatíveis com painel nightly ([viabilidad](../../../../engineering/desktop-nightly-openbot-viabilidad.md) §2) |
| **OCC-G1** | `POST /v1/ai/chat` + SSE + 1 worker Bun; PG store |
| **OCC-G2** | Port fila pause/cancel (subset nightly); 10 tools read PH |
| **OCC-G3** | M19 web panel + CopilotKit/AG-UI → **mesmo** OCC |
| **OCC-G4** | M40 `gestiaph-assistant` só OCC; SQLite trim cache |
| **OCC-G5** | Routines PH (informes batch) + limites plano |

**Monorepo sugerido:** `apps/agent-os/` (Bun) partilha auth/DB com API ou roda como sidecar **uma** imagem `gestiaph-api` — decisão implementação E5, não segunda API de negócio.

---

## Veredicto CEO

| | |
| --- | --- |
| **Cérebro canónico** | **OpenBot Core Cloud** (= GAOS M42 implementado com runtime nightly portado) |
| **M40** | Cliente OpenBot GestiaPH (ADR-012) |
| **M19** | Segundo cliente do **mesmo** OCC |
| **Revoga** | Frase «nightly não é cérebro» — substitui por «nightly **desktop** não é cérebro; **OCC** sim |

---

## Referencias

- [debate-cto-agent-os-plataforma.md](debate-cto-agent-os-plataforma.md)
- [ADR-013](../../../../architecture/adr/ADR-013-agent-os-platform-runtime.md)
- [ADR-012](../../../../architecture/adr/ADR-012-desktop-nightly-openbot.md)
- [desktop-nightly-rebrand-corte-plan.md](../../../../engineering/desktop-nightly-rebrand-corte-plan.md)