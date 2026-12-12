---
title: Debate — CopilotKit/OpenBot vs nightly-labs/openbot (M40)
status: accepted
ceo_accepted: 2026-12-08
ceo_amendment: 2026-12-08-ignore-licenca-criterio
locale: pt-BR
decision: nightly-labs/openbot (ADR-012) — enmienda CEO 2026-12-08 capacidades
prior_decision: CopilotKit/OpenBot (ADR-011 superseded)
license_not_decision_gate: true
---

# Comparación de dos proyectos «OpenBot»

**Homónimos distintos** — no confundir en docs ni código:

| Repo | Organización | Enfoque |
| --- | --- | --- |
| [CopilotKit/OpenBot](https://github.com/CopilotKit/OpenBot) | CopilotKit | Workspace enterprise CopilotKit + AG-UI + MIT |
| [nightly-labs/openbot](https://github.com/nightly-labs/openbot) | Nightly Labs | Desktop local-first para **agentes CLI** (Codex, Claude Code, Cursor CLI, …) |

**Pregunta CEO:** ¿Cuál base elegir para **GestiaPH Escritorio** (M40)?

---

## Rodada 1 — Evidencia upstream (CTO)

### CopilotKit/OpenBot

| Atributo | Valor |
| --- | --- |
| Licencia template | **MIT** |
| Stack | React/Vite `app/` + Hono `server/` + Docker + AG-UI |
| IA | CopilotKit Intelligence (licencia aparte) |
| Modelo | Coworkers empresa, tools MCP, browser VM opcional |
| Encaje GestiaPH (con ADR-011) | Fork **solo `app/`** + AG-UI apuntando a `apps/api` M19 |

### nightly-labs/openbot

| Atributo | Valor |
| --- | --- |
| Licencia | **[PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0/)** |
| Stack | Electron desktop; sesiones locales a proveedores externos |
| Agentes | Codex App Server, Claude Code, Grok CLI, OpenCode, Cursor CLI, Cline, Kimi, Devin, Copilot CLI, etc. |
| Seguridad default | `danger-full-access`, `approvalPolicy: never` (README upstream) |
| Extra | Browser embebido, Computer Use (`cua-driver`), colas A2A, cuenta opcional Cloudflare Workers |

**Fuente:** README `nightly-labs/openbot` main (consultado 2026-12-08).

### Crítico

- Dos «OpenBot» en Google = riesgo de dependencia equivocada en PR.
- nightly-labs no expone API multi-tenant PH; es producto **dev power-user**.
- CopilotKit sigue arrastrando segundo backend si no se aplica fork selectivo.

### Decisión parcial

Documentar siempre **URL completa** del upstream en ADR y `package.json` notices.

---

## Rodada 2 — Legal (informativo; **fuera de criterio CEO**)

**Instrucción CEO (2026-12-08):** no usar licencia como veto en la elección M40. La comparación técnica continúa en rodadas 3–6.

### Legal (registro factual, sin gate)

| Upstream | Licencia (referencia) |
| --- | --- |
| nightly-labs | PolyForm Noncommercial 1.0.0 |
| CopilotKit | MIT (+ Intelligence comercial aparte) |

### Crítico

- Gate **G-LEGAL-LICENSE-M40** queda **waived** para decisión de upstream por orden CEO.
- Matriz de compliance externa puede revisarse aparte; no reabre este debate.

### Decisión

**No decidir upstream por licencia.** Siguiente rodada: producto.

---

## Rodada 3 — Producto y mercado (CPO)

### CPO

| Necesidad GestiaPH M40 | nightly-labs | CopilotKit (thin fork) |
| --- | --- | --- |
| Login Better Auth + `coproperty_id` | No; cuentas email Cloudflare / providers IA | Integrable vía plano desktop |
| DB-A / DB-B dashboards es-CO | No es portal PH | Web embebida o React + contracts |
| Asistente PH (M19) grounded RAG | Agentes genéricos con acceso disco/shell | AG-UI + tools API tenant |
| Portería / Wompi / DIAN | **Riesgo máximo** (full access) | Sin browser-bot en tenant (debate M40) |
| Competencia PH CO | No es paridad Propi/SmartPH | Escritorio + web alineado marca |

### Crítico

- nightly-labs brillante para **ingeniería interna** con Claude/Codex — no para **administrador de conjunto**.
- Prometer «equipo de IA que edita archivos» a P-COP = incidente de datos.

### Decisión

Producto cliente = **CopilotKit fork selectivo** o Tauri+WebView; nightly-labs **no** cubre portal PH sin reescritura masiva del núcleo de agentes.

---

## Rodada 4 — Seguridad (CSO)

### CSO

| Vector | nightly-labs | CopilotKit (estrategia GestiaPH) |
| --- | --- | --- |
| Shell/command | Explícito en agentes | Desactivado en build cliente |
| Browser control | Embedded + Computer Use | Vetado L1/L2 |
| Datos locales | Workspaces por agente en disco | Sesión auth + cache mínimo |
| Supply chain | Releases diarias | Pin upstream tag + audit trimestral |

### Crítico

- nightly-labs WARNING upstream choca con **G-DESKTOP-CLIENT** y **G-IA** si se conservan agentes `danger-full-access` — habría que **deshabilitar** shell/Computer Use en build GestiaPH.
- CSO: nightly solo viable como **cascarón Electron** vaciado de agentes locales; eso iguala esfuerzo a Tauri + WebView.

### Decisión

Preferir arquitectura **API-first** CopilotKit/GestiaPH; si se usara nightly, sería fork agresivo “solo instalador + WebView”, no producto agentes CLI.

---

## Rodada 5 — Arquitectura (SA)

### SA

```mermaid
flowchart TB
  subgraph gestiaph [GestiaPH objetivo]
    D40[apps/desktop MIT fork]
    API[apps/api Elysia]
    M19[AG-UI M19]
  end
  subgraph nightly [nightly-labs — no base M40]
    EL[Electron]
    CLI[Codex Claude Cursor CLI]
    LOC[Local workspaces]
  end
  D40 --> API
  D40 --> M19
  nightly -.->|sin agentes CLI| SHELL[WebView app.gestiaph.co]
```

| Criterio (sin licencia) | Peso | CopilotKit | nightly-labs |
| --- | ---: | ---: | ---: |
| Alineación API única ADR-001 | 5 | **4** | 1 |
| Asistente M19 (AG-UI / CopilotKit) | 5 | **5** | 1 |
| Portal PH DB-A/B (no dev CLI) | 5 | **4** | 1 |
| Empaquetado desktop maduro (installer, OS) | 4 | 2 | **5** |
| Esfuerzo fork → MVP útil | 4 | **4** | 2† |
| Seguridad tenant (build cliente) | 5 | **3*** | 1‡ |
| Mantenimiento upstream | 3 | 3 | **4** |

\* Fork selectivo, sin computers OpenBot. † Sacar agentes CLI + full-access antes de tenant. ‡ Subiría a 3 solo en modo “cascarón sin IA local”.

**Ponderado (aprox.):** CopilotKit **~82%**, nightly **~38%** del fit M40.

### Crítico

- nightly gana en **distribución binaria**; pierde en **dominio** (no es SaaS administradora).
- Reutilizar nightly solo como referencia de empaquetado Electron, no como fork del núcleo agentes.

### Decisión

**Ganador M40: CopilotKit/OpenBot** (ADR-011) por producto + M19, no por licencia. Plan B: **Tauri/Electron + `apps/web`**; nightly como inspiración de releases, no upstream de negocio.

---

## Rodada 6 — Veredicto CEO

| Decisión | Detalle |
| --- | --- |
| **Base canónica M40** | [nightly-labs/openbot](https://github.com/nightly-labs/openbot) — [ADR-012](../../../../architecture/adr/ADR-012-desktop-nightly-openbot.md) |
| **CopilotKit/OpenBot** | **Superseded** — brecha instalador/colas/browser/mobile |
| **Licencia** | **Excluida** del veredicto |
| **Condición** | Build `gestiaph` + tools PH + sin Computer Use GA |
| **Naming** | `apps/desktop`; marca **GestiaPH Escritorio** |

### Crítico — GO/NO-GO

| | |
| --- | --- |
| GO doc | [debate viabilidad](debate-cto-m40-nightly-viabilidad.md) |
| GO código | Spike S1–S5 |
| NO-GO GA | Sin perfil `gestiaph` hardened |

---

## Referencias

- [debate-cto-m40-desktop-openbot.md](debate-cto-m40-desktop-openbot.md)
- [ADR-011](../../../../architecture/adr/ADR-011-desktop-openbot-fork.md)
- [desktop-openbot-fork-plano.md](../../../../engineering/desktop-openbot-fork-plano.md)
- nightly-labs: [README](https://github.com/nightly-labs/openbot/blob/main/README.md), [LICENSE PolyForm NC](https://github.com/nightly-labs/openbot/blob/main/LICENSE)