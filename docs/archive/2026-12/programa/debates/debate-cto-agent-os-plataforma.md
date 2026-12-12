---
title: Debate CTO — SO de agentes dentro da plataforma GestiaPH
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
decision: GestiaPH Agent OS (GAOS) na API + workers; clientes thin
---

# Debate — Onde vive o «sistema operacional de agentes»?

**Mandato CEO:** ter um **SO de agentes dentro da plataforma** (não só desktop fork). Analisar, debater, solução **viável**.

**Participantes:** CTO, CPO, CSO, SA, Legal, Crítico.

---

## Rodada 1 — O que significa «SO de agentes» para GestiaPH

### CTO

| Metáfora errada | Metáfora certa |
| --- | --- |
| Instalar nightly/OpenBot **como** a plataforma | **Runtime central** na nuvem GestiaPH que **orquestra** agentes, filas, tools, auditoria |
| SQLite local `openbot.db` por PC | PostgreSQL + Redis por **tenant** (ADR-001) |
| Cada admin traz Codex/Claude | **Um** motor GestiaPH (modelo contratado + human-in-the-loop) |

Capacidades desejadas (soma nightly + Orca **onde faz sentido**):

- Filas, pause, cancel, retry  
- Workers paralelos **por tarefa** (relatório, import, conciliação)  
- Tools dominio PH (PQRS, cartera, visitas, M36)  
- Aprovações humanas (conselho, fiscal)  
- Push / desktop / WhatsApp como **canais**, não como «OS»

### Crítico

- Fork nightly **inteiro** como SO = segundo produto, não «dentro da plataforma».
- Orca OMP hoje é **engenharia interna** — misturar com tenant L1/L2 = vazamento.

### Decisión

**SO = camada GAOS** (GestiaPH Agent OS) em `apps/api` + workers, não binário desktop.

---

## Rodada 2 — Três arquitecturas candidatas

### SA

| Opção | Descripción | Veredicto |
| --- | --- | --- |
| **A — Fork nightly como SO** | Desktop+mobile nightly rebranded, API só tools | ❌ Estado local; multi-tenant frágil |
| **B — Fork Orca como SO** | IDE agentes para clientes | ❌ Persona dev; esfuerzo 6m+ |
| **C — GAOS nativo** | API Bun + Redis + PG; M40 + web + WA = clientes | ✅ **Elegida** ([ADR-014](../../../../architecture/adr/ADR-014-runtime-nativo-sem-orca-openbot.md)) |

```mermaid
flowchart TB
  subgraph channels [Canales L1/L2]
    WEB[M19 web]
    DSK[M40 Escritorio nightly thin]
    WA[Baileys worker]
  end
  subgraph gaos [GAOS — plataforma]
    API[apps/api orchestrator]
    Q[Redis streams / jobs]
    W[Agent workers]
    TOOLS[Tool registry RLS]
    AUD[Audit AiRun]
  end
  subgraph data [Datos]
    PG[(PostgreSQL tenant)]
    RAG[RAG M16]
  end
  WEB --> API
  DSK --> API
  WA --> API
  API --> Q
  Q --> W
  W --> TOOLS
  TOOLS --> PG
  W --> RAG
  API --> AUD
```

### Crítico

- GAOS sem límites de costo/modelo = CFO barra marketing.
- Workers paralelos sem `max_concurrency` por tenant = abuso.

### Decisión

Opción **C** documentada en [ADR-013](../../../../architecture/adr/ADR-013-agent-os-platform-runtime.md).

---

## Rodada 3 — CPO (jobs-to-be-done)

| Persona | Job | GAOS | nightly shell |
| --- | --- | --- | --- |
| P-ADM | «Gerar informe cartera 40 conjuntos» | Worker batch + notificación | Ver progreso + aprobar |
| Admin PH | «Responder PQRS con borrador» | IA-02 suggestion | Panel Asistente |
| Conselho | «Aprobar gasto con firma» | Human gate M36 | Notificación DSK-03 |
| Residente | WhatsApp PQRS | Mismo orquestador | — |
| Equipe GestiaPH | Docs CEO | **Orca** (externo GAOS) | — |

### Crítico

- «SO de agentes» para residente = só **asistido**; no shell agent dev.

### Decisión

GAOS expone **capabilities** por rol (`P-ADM`, `P-COP`, …); shells só presentan.

---

## Rodada 4 — Seguridad (CSO)

| Regla | GAOS |
| --- | --- |
| Tool write | `accepted_by_user_id` o policy M35 |
| Tool read | RLS + `coproperty_id` |
| Sin shell arbitrario | Workers **sin** `danger-full-access`; sandbox tool HTTP only |
| Audit | Cada `AiRun` + `ToolCall` inmutable |
| Desktop nightly | Solo cliente; **no** segunda política Cedar local |

Build nightly `gestiaph`: **sin** providers CLI; cola UI habla **solo** GAOS WebSocket/SSE.

### Crítico

- Replicar Computer Use nightly en cliente = NO-GO GA.

### Decisión

GAOS **cloud-first**; nightly **thin** (ver [rebrand-corte](../../../../engineering/desktop-nightly-rebrand-corte-plan.md)).

---

## Rodada 5 — Legal / fiscal

### Legal

- Decisiones PQRS, DIAN, cobro ejecutable: **siempre** humano ([M19](../../../../product/modulo-ia-canales-multicanal.md)).
- GAOS registra «sugerencia» vs «acción» — prueba Ley 1581 / Habeas.

### Crítico

- Agente autónomo que emite factura = NO-GO.

### Decisión

`AiSuggestion` obligatorio ADR-008; GAOS no ejecuta `write` fiscal sin gate.

---

## Rodada 6 — Viabilidad y roadmap

### CTO

| Fase | Entregable | Épica |
| --- | --- | --- |
| **G0** | Doc ADR-013 + contratos `AgentJob` | E5 |
| **G1** | API `POST /v1/ai/runs`, SSE events, 1 worker | E5 |
| **G2** | Tool registry v1 (10 tools read-only PH) | E5 + M19 |
| **G3** | Web inbox + assistant panel | M19 |
| **G4** | M40 nightly → SSE + WebView (sin SQLite como verdad) | M40 |
| **G5** | Workers paralelos por administradora (límite plan) | Capa C |

**Orca:** sigue SOP interno; opcional PAT «GAOS tools» para power users — **no** reemplaza GAOS.

**nightly:** mantener ADR-012 como **cliente premium** del SO, no el SO.

### Crítico

- Prometer paridad nightly (50 agentes CLI) en GA = mentira y riesgo.

### Decisión CEO

| | |
| --- | --- |
| **SO canónico** | **GAOS nativo** en `apps/api` |
| **M40** | Escritorio propio ADR-014 → GAOS |
| **No** | Orca, nightly OpenBot, CopilotKit/OpenBot en produto |

---

## Referencias

- [modulo-agent-os-plataforma.md](../../../../product/modulo-agent-os-plataforma.md)
- [ADR-013](../../../../architecture/adr/ADR-013-agent-os-platform-runtime.md)
- [ADR-012](../../../../architecture/adr/ADR-012-desktop-nightly-openbot.md)
- [desktop-orca-viabilidad.md](../../../../engineering/desktop-orca-viabilidad.md)