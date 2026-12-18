---
title: Viabilidade — fork nightly-labs/openbot (GestiaPH Escritorio M40)
status: accepted
ceo_accepted: 2026-12-08
upstream: https://github.com/nightly-labs/openbot
locale: pt-BR
locale_producto: es-CO
license_decision_gate: waived_ceo
supersedes_partial: ADR-011
---

# Plano de viabilidade — nightly-labs/openbot como shell desktop

**Decisión CEO:** priorizar capacidades de producto de [nightly-labs/openbot](https://github.com/nightly-labs/openbot) frente a [CopilotKit/OpenBot](https://github.com/CopilotKit/OpenBot). **Licencia no bloquea** el análisis ni el fork planificado.

**API de negocio:** sigue **única** en `apps/api` (Elysia, Better Auth, RLS ADR-001). OpenBot nightly aporta **cliente**, no segundo dominio fiscal/Wompi/DIAN.

---

## 1. Brecha CopilotKit vs lo que GestiaPH pidió

| Necesidad GestiaPH (M40 + operación) | CopilotKit/OpenBot | nightly-labs/openbot |
| --- | --- | --- |
| Instaladores Win/macOS/Linux firmados + canal updates | Débil / Docker+laptop demo | **Producción** (releases diarias) |
| Notificaciones OS (PQRS, visitas, M36) | Manual | **Nativo** + móvil/widgets |
| Cola de tareas / routines / agent queues | Básico chat | **FIFO**, pause, persistencia |
| Browser embebido (portal módulos, citas) | Chromium VM separada (riesgo) | **Panel browser** integrado + política |
| Apps móvil + reloj (complemento P-ADM) | No | **apps/mobile** iOS/Android |
| Web client (sin instalar) | No GA claro | **apps/auth-api** + web-client |
| Plugins / MCP / skills por tenant | MCP en template | **marketplace + skills** |
| A2A mensajería equipo admin | No | **Canales** + delegación |
| Computer Use / remoto | VM bots | **cua-driver** (v1 **off** cliente) |
| Side panel asistente | CopilotKit chat | **Side panel** + agentes ACP |
| Multi-provider IA | Intelligence $ | Codex, Claude, Grok, OpenCode, **endpoint OpenAI-compatible** |

**Conclusión:** CopilotKit cubre ~40% del **shell desktop maduro**; nightly cubre **~85% del envoltorio**; el **dominio PH** (copropiedad, NIIF, Wompi) sigue siendo 100% `apps/api` + WebView/`gestiaph` tools.

---

## 2. Arquitectura objetivo (viable)

```mermaid
flowchart TB
  subgraph nightly_fork [apps/desktop — fork nightly-labs]
    MAIN[Electron main Bun]
    REN[SolidJS renderer es-CO]
    BR[Browser panel]
    AG[Agentes con perfil GestiaPH]
    PLG[Plugin gestiaph-ph]
  end
  subgraph gestiaph [Canónico]
    API[apps/api Elysia]
    WEB[apps/web / SPA]
    M19[M19 orquestador]
    MQTT[MQTT / SSE eventos]
  end
  REN -->|Better Auth + gestiaph://| API
  REN -->|WebView rail pins| WEB
  AG -->|tools HTTP read-only| API
  AG -->|OpenAI-compatible / AG-UI| M19
  MAIN -->|push desktop DSK-03| MQTT
  PLG --> API
  BR -->|solo dominios allowlist| WEB
```

### Reglas no negociables (igual ADR-001)

| Regla | Implementación |
| --- | --- |
| Sin segundo Postgres de negocio | SQLite nightly = **solo estado UI/agente local**; ledger en PostgreSQL GestiaPH |
| `coproperty_id` en cada tool | Header `X-Coproperty-Id` en cliente HTTP del plugin |
| Build **GestiaPH** ≠ build OpenBot público | Sin cuenta Cloudflare obligatoria; branding es-CO |
| Agentes cliente | Perfil **`gestiaph-assistant`**: tools allowlist, **sin** `danger-full-access` en GA P-ADM/P-COP |

---

## 3. Estrategia de fork (fases)

### Fase D0 — Documental (actual)

- ADR-012, este plano, debate CTO, matriz features.
- Spike checklist abajo.

### Fase D1 — Spike técnico (2–3 semanas ingeniería)

| # | Entregable | Criterio éxito |
| --- | --- | --- |
| S1 | `git submodule` o subtree `vendor/openbot-nightly` → `apps/desktop/` | `bun install` + build macOS debug |
| S2 | **Perfil build `gestiaph`** (env `OPENBOT_DISTRIBUTION=gestiaph`) | Oculta Marketplace OpenBot, signup cloud opcional off |
| S3 | Login contra **Better Auth** (cookie + `gestiaph://callback`) | Sesión `apps/api` válida en renderer |
| S4 | Rail pin fijo «**Mis copropiedades**» → WebView `app.gestiaph.co` | DSK-02/05 |
| S5 | Agente plantilla solo lectura: `list_pqrs`, `kpi_portfolio` mock | Tool llama `/v1/...` con RLS |

### Fase D2 — Producto v1 (M40 GA)

- Notificaciones: worker `apps/api` → SSE/Web Push → bridge Electron.
- Panel **Asistente PH** = agente preconfigurado M19 (IA-02..07 sugerencias).
- Auto-update canal GestiaPH (reutilizar `electron-builder.yml` upstream).
- i18n: paquete `es-CO` en renderer (upstream [docs/i18n.md](https://github.com/nightly-labs/openbot/blob/main/docs/i18n.md)).

### Fase D3 — Paridad «soma» escritorio

- **Tasks/Routines** nightly mapeadas a órdenes trabajo **M11/M24** (portería, mantenimiento).
- Plugin marketplace interno «**GestiaPH Connect**» (Wompi status read-only, visitas QR).
- Opcional: app móvil fork simplificado «GestiaPH Escritorio móvil» (notificaciones P-ADM) — **no** sustituye Residente/Campo.

### Fase D4 — Hardening

- Pentest G-DESKTOP-CLIENT, firmas, política IPC (mantener tests upstream sandbox).
- Desactivar Computer Use y remote desktop en build `gestiaph` (flags compile-time).

---

## 4. Integración M19 sin Intelligence CopilotKit

| Opción | Pros | Contras | Recomendación CEO |
| --- | --- | --- | --- |
| **A** Endpoint **OpenAI-compatible** en `apps/api` (`/v1/ai/chat`) consumido por agente nightly | Reutiliza UI agentes nightly | Adaptar tool calling a dominios PH | **MVP** |
| **B** Agente **ACP** «GestiaPH» con tools REST | Alineado docs providers nightly | Más trabajo protocolo | v1.1 |
| **C** Mantener CopilotKit solo en `apps/web` | Duplicación UI | Dos stacks IA en desktop | **No** en fork nightly |

---

## 5. Mapa de recursos nightly → módulo GestiaPH

| Recurso upstream | Módulo / jornada |
| --- | --- |
| Desktop notifications | DSK-03, M5 PQRS, M3 visitas |
| Embedded browser + allowlist | DSK-05, Wompi checkout (dominio Wompi solo) |
| Queues / Tasks | M11 personal, M21 operación |
| Channels | Comunicación interna administradora (M6 ext.) |
| File transfers | M16 documentos |
| Plugins MCP | INT hardware, INT-WA (config admin) |
| Web client | P-ADM en PC sin instalar (secundario) |
| Mobile host | Roadmap; Campo sigue app nativa |
| Routines / Schedule | Mantenimiento M4, asambleas M10 recordatorios |

---

## 6. Riesgos y mitigación (sin licencia)

| Riesgo | Severidad | Mitigación |
| --- | --- | --- |
| Código masivo Bun monorepo (~apps/* Cloudflare) | Alta | Build profile `gestiaph` excluye Workers no usados en CI |
| Dependencia cuenta OpenBot / CF | Media | Modo **self-hosted-only** + auth GestiaPH |
| `danger-full-access` default | **Alta** | Perfil agente restringido; GA sin shell arbitrario |
| SolidJS ≠ React `apps/web` | Media | WebView para módulos; design tokens es-CO compartidos vía CSS vars |
| Sync upstream diario | Media | Subtree mensual + security cherry-picks |
| G-IA / acciones fiscales | Alta | Tools **read-only** + confirmación humana M36/M8 |

---

## 7. Estructura monorepo propuesta

```
apps/
  api/          # sin cambio
  web/          # sin cambio
  desktop/      # fork nightly-labs (electron.vite, src/main|renderer)
packages/
  gestiaph-openbot-plugin/   # tools + auth bridge (nuevo)
  contracts/                 # compartido
```

**Remote:** `openbot-upstream` → `https://github.com/nightly-labs/openbot.git`

---

## 8. Rebrand e corte (crítico)

Ver plano detalhado: [desktop-nightly-rebrand-corte-plan.md](desktop-nightly-rebrand-corte-plan.md) — **DISTRIBUTION=gestiaph** antes de apagar; ~70% do upstream fora do CI v1.

---

## 9. Criterio GO código (post gate 4 CEO)

- [ ] Spike S1–S5 verde en macOS + Windows
- [ ] Legal copy es-CO instalador (G-DESKTOP-CLIENT doc)
- [ ] Crítico: build `gestiaph` sin Computer Use
- [ ] ADR-012 accepted

---

## Referencias

- [ADR-012](../architecture/adr/ADR-012-desktop-nightly-openbot.md)
- [debate viabilidad](../archive/2026-12/programa/debates/debate-cto-m40-nightly-viabilidad.md)
- nightly: [ARCHITECTURE.md](https://github.com/nightly-labs/openbot/blob/main/docs/ARCHITECTURE.md), [plugins](https://github.com/nightly-labs/openbot/blob/main/docs/architecture/skills-and-plugins.md)
- [modulo-cliente-escritorio.md](../product/modulo-cliente-escritorio.md)