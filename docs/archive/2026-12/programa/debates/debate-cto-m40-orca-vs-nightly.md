---
title: Debate — Orca (stablyai) vs nightly-labs/openbot (M40)
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
recommendation_m40_cliente: nightly-labs-openbot
recommendation_agentes_internos: stablyai-orca-stock
---

# Debate — Desktop GestiaPH: ¿fork Orca o OpenBot nightly?

**Pregunta CEO:** ¿[stablyai/orca](https://github.com/stablyai/orca) puede ser el desktop de la plataforma aprovechando agentes? ¿Cuál upstream es mejor vs [nightly-labs/openbot](https://github.com/nightly-labs/openbot)?

**Contexto repo:** GestiaPH ya usa **Orca OMP** para programa CEO ([agent-orchestration-orca.md](../../../../sop/agent-orchestration-orca.md), `equipe-contratada.md`) — eso es **herramienta de ingeniería**, no el instalador que descarga el administrador de conjunto.

---

## Rodada 1 — Qué es cada repo (evidencia 2026-12-08)

### stablyai/orca

| Atributo | Valor |
| --- | --- |
| Licencia | **MIT** |
| Stack | Electron + **React** + shadcn + `electron-vite`; pnpm monorepo |
| Posicionamiento | **Agent IDE** — Codex, Claude Code, OpenCode, Pi en **worktrees** paralelos |
| Agentes | Orquestación workers ([docs orchestration](https://orca.dev/docs/cli/orchestration)), bots Slack/Linear/GitHub, terminal ↔ chat |
| Superficies | Desktop Win/Mac/Linux, **app móvil** iOS/Android, remote Orca Server, SSH |
| Versión | ~1.4.x (`package.json` upstream) |

### nightly-labs/openbot

| Atributo | Valor |
| --- | --- |
| Licencia | PolyForm NC (CEO: **no gate**) |
| Stack | Electron + **SolidJS** + Bun workspace |
| Posicionamiento | Desktop **AI teammates** — colas, canales, browser panel, routines |
| Agentes | Multi-provider ACP + plugins/MCP; perfil operacional no-IDE |
| Superficies | Desktop, móvil, web-client, self-hosted server |

### Crítico

- Mismo nombre mental «OpenBot/Orca = muchos agentes»; productos distintos (IDE vs teammate hub).
- Orca y nightly comparten ~60% capacidades **envoltorio** (Electron, push móvil, agentes).

### Decisión

Comparar contra **jobs-to-be-done M40** ([modulo-cliente-escritorio.md](../../../../product/modulo-cliente-escritorio.md)), no contra «máximo agentes».

---

## Rodada 2 — ¿Se puede transformar Orca en desktop GestiaPH?

### CTO — Sí, pero es un **replatform de producto**, no un theme

| Pieza Orca reutilizable | Adaptación GestiaPH |
| --- | --- |
| Instaladores + auto-update | Rebrand **GestiaPH Escritorio** |
| Orquestación workers | **M19/M11** tareas largas (informes, importaciones) para P-ADM power |
| Mobile companion | Alertas PQRS / aprobaciones M36 (push) |
| `orca` CLI + skills | Paquete `skills/gestiaph-ph` → tools `apps/api` |
| Folder workspaces (no solo git) | Workspace = **carpeta administradora** o conjunto |
| Bots externos | Roadmap integración Slack admin (no GA CO v1) |

| Qué hay que **ocultar o eliminar** en build `gestiaph` | Motivo |
| --- | --- |
| UI worktree/git/PR review por defecto | P-COP no es desarrollador |
| Terminal + agentes Codex/Claude stock GA | Costo, seguridad, soporte |
| Marca orca.dev / telemetría Stably | White-label |
| Remote server genérico | Política: solo API GestiaPH + VPN opcional |

**Esfuerzo estimado (orden magnitud):** 4–8 meses equipo desktop **después** de spike 6–8 semanas (vs nightly 2–3 meses para shell + WebView).

### Crítico

- Fork Orca = competir con releases diarias del IDE #1 open source agente.
- GestiaPH ya depende de Orca **sin fork** para documentación — duplicar bifurca SOP.

### Decisión

**Viável** como fork largo plazo (**M41 «Agent Studio»** opcional); **no** reemplazo rápido de M40.

---

## Rodada 3 — Fit persona PH (CPO)

| Job P-ADM / P-COP | Orca out-of-box | nightly + perfil `gestiaph` |
| --- | --- | --- |
| Login + portafolio copropiedades | No | WebView rail **DSK-02** |
| PQRS / portería / finanzas en UI | No — IDE | Browser panel + web |
| Asistente PH (RAG tenant) | Skill custom + chat | Agente plantilla M19 |
| Notificaciones OS | **Sí** (móvil fuerte) | **Sí** |
| «Quiero 5 agentes en paralelo en repos» | **Sí** | Parcial (canales/colas) |
| es-CO administración | i18n upstream (README.es) | i18n + copy producto |
| Competidor CO (SmartPH, Edifia) | No venden IDE agentes | Escritorio + IA más cercano |

### Crítico

- Vender Orca rebranded a junta de vecinos suena «herramienta de hackers».
- nightly más cerca de «app de trabajo» con panel asistente.

### Decisión

**M40 cliente canónico:** nightly ([ADR-012](../../../../architecture/adr/ADR-012-desktop-nightly-openbot.md)).

---

## Rodada 4 — Capacidades agentes (lo que pediste)

| Capacidad agentes | Orca | nightly | Ganador |
| --- | --- | --- | --- |
| Orquestación multi-worker DAG | **★★★★★** | ★★☆ | **Orca** |
| Bots Slack/GitHub/Linear | **★★★★** | ★☆ | **Orca** |
| Colas FIFO / pause / persist | ★★★ | **★★★★** | nightly |
| Browser embebido operacional | ★★★ | **★★★★** | nightly |
| Plugins/MCP marketplace | ★★★ (skills) | **★★★★** | nightly |
| Terminal + CLI agentes | **★★★★★** | ★★★★ | Orca (riesgo cliente) |
| A2A canales equipo | ★★ | **★★★★** | nightly |
| Alineación stack `apps/web` React | **★★★★★** | ★★ (Solid) | Orca |

### Crítico

- «Todos los recursos agentes» ≠ un solo binary — **split**: cliente PH vs plataforma agente interna.

### Decisión

**No unificar** en un fork Orca único para GA; **sí** pacote skills Orca contra API para power users.

---

## Rodada 5 — Arquitectura recomendada (SA)

```mermaid
flowchart TB
  subgraph clientes [Clientes GestiaPH]
    M40[apps/desktop nightly fork M40]
    WEB[apps/web]
    MOB[apps iOS/Android residente+campo]
  end
  subgraph plataforma [Plataforma]
    API[apps/api Elysia ADR-001]
    M19[M19 orquestador]
  end
  subgraph interno [Ingeniería / power user]
    ORCA[Orca stock o fork M41 futuro]
    SK[skills gestiaph-ph]
  end
  M40 --> API
  WEB --> API
  ORCA --> SK
  SK --> API
  M19 --> API
  M40 -.-> M19
```

| Escenario | Upstream |
| --- | --- |
| Administrador descarga **GestiaPH Escritorio** | **nightly** |
| Equipo GestiaPH / integrador con agentes en paralelo | **Orca** (ya en SOP) |
| Administradora enterprise «fábrica de agentes» | Fork Orca **M41** (opcional roadmap) |

### Crítico

- Dos forks (nightly + orca) = costo insostenible; **máximo uno fork cliente (nightly)**.

### Decisión

Mantener **ADR-012**; Orca **sin fork** para M40; documentar **M41** como opcional.

---

## Rodada 6 — Veredicto CEO

| Pregunta | Respuesta |
| --- | --- |
| ¿Orca puede transformarse en desktop plataforma? | **Sí**, con fork grande + perfil `gestiaph` que esconde IDE |
| ¿Cuál es **mejor** para **M40** (cliente PH)? | **nightly-labs/openbot** |
| ¿Cuál es **mejor** para **agentes** (orquestación, workers, móvil dev)? | **stablyai/orca** |
| Licencia | Orca MIT favorable; nightly waived — no desempate |
| Próximo paso M40 | Spike nightly S1–S5 |
| Orca | Publicar skill pack GestiaPH + guía «Orca + API»; evaluar M41 tras M40 GA |

### Tabla resumen

| Criterio (peso) | Orca | nightly |
| --- | ---: | ---: |
| Shell app administración PH | 2 | **5** |
| Orquestación agentes heavy | **5** | 3 |
| Time-to-market M40 | 2 | **4** |
| MIT sin fricción | **5** | 3† |
| Alineación React monorepo | **4** | 2 |
| Riesgo confundir con IDE | 1 | **4** |
| Ya en operación GestiaPH (OMP) | **5**‡ | 1 |

† Licencia NC waived. ‡ Como herramienta interna, no como M40.

**Ganador global M40 cliente: nightly** (~70% fit ponderado).  
**Ganador capacidades agente puro: Orca** (~75% en orquestación).

---

## Referencias

- [viabilidad nightly](../../../../engineering/desktop-nightly-openbot-viabilidad.md)
- [ADR-012](../../../../architecture/adr/ADR-012-desktop-nightly-openbot.md)
- [comparación CopilotKit](debate-cto-m40-comparacao-openbot-upstreams.md)
- Orca: [README](https://github.com/stablyai/orca/blob/main/README.md), [orchestration](https://orca.dev/docs/cli/orchestration)