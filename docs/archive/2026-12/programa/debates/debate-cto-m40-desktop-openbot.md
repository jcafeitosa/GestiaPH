---
title: Debate CTO — Desktop SaaS via fork OpenBot (CopilotKit)
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
locale_producto: es-CO
participants: [cto, cpo, cso, legal, critic, sa]
upstream: https://github.com/CopilotKit/OpenBot
---

# Debate — fork OpenBot como app desktop GestiaPH

**Pergunta:** Como usar [CopilotKit/OpenBot](https://github.com/CopilotKit/OpenBot) (fork + adaptação) como **cliente desktop** do SaaS, sem duplicar `apps/api` nem violar multi-tenant ADR-001?

**Formato:** 6 rodadas — proposta → Crítico (3 bullets) → decisão.

---

## Rodada 1 — O que é OpenBot (evidência upstream)

### CTO propõe

OpenBot (MIT, 2026) combina:

| Peça upstream | Stack | Papel |
| --- | --- | --- |
| **Desktop** | Instalador Mac/Win + app local | WebView/React + Docker backend embutido no modelo “laptop” |
| **`app/`** | React + Vite (porta 3010) | Chat, aprovações, admin UI |
| **`server/`** | **Hono** (porta 3001) | API v2 `/organizations/...`, auth, audit, política Cedar |
| **Computers** | Chromium em container | Automação browser por “Bot” |
| **Intelligence** | **CopilotKit Intelligence** (licença separada) | Threads, memória, gateway realtime |
| **Agentes** | AG-UI (LangGraph, etc.) | Tools + MCP |

**Não é** um shell Electron fino: o produto default traz **segundo backend** + Postgres + licença Intelligence.

### Crítico

- Duplicar tenant/RLS em Hono = fuga cross-`coproperty_id`.
- Intelligence em produção = custo/licença fora do MIT.
- “Browser Bot” em desktop admin = exfiltração sessão Wompi/DIAN.

### Decisão

OpenBot é **referência de UX desktop + CopilotKit**, não substituto de `apps/api` Elysia. Fork **seletivo**; servidor OpenBot **não** vai para clientes L1/L2 em v1.

---

## Rodada 2 — Fit produto GestiaPH (CPO)

### CPO propõe

| Persona | Necessidade desktop | Web hoje |
| --- | --- | --- |
| **P-ADM** director | Múltiplas pestañas, notificaciones OS, offline lectura KPIs | DB-A canónico web |
| **Admin PH** | Portería PC fijo, impressão, scanner QR visitante | DB-B |
| **Portería** | Janela dedicada, sempre visível | App Campo nativa prioritária |

**M40 Cliente escritorio:** complementa web; **não** substitui apps iOS/Android Campo/Residente ([modulo-apps-moviles-nativas.md](../../../../product/modulo-apps-moviles-nativas.md)).

Paridade competitiva: SmartPH/Edifia não exigem desktop; diferencial = **productividad administradora** + **Portero IA** (M19) com UI rica.

### Crítico

- Prometer “OpenBot completo” confunde com coworker genérico Grok-like.
- esc-CO obrigatório; OpenBot default EN.
- Dois clientes (web + desktop) = doble testing M14 widgets.

### Decisão

Desktop v1 foco: **DB-A + DB-B shells** + bandeja **M19**; Campo continua **app nativa** DB-F.

---

## Rodada 3 — Arquitetura alvo (SA + CTO)

### SA propõe

```mermaid
flowchart TB
  subgraph desktop [apps/desktop GestiaPH]
    ELECT[Shell Electron/Tauri do fork OpenBot app]
    UI[React es-CO branding]
    CK[CopilotKit client opcional]
  end
  subgraph gestiaph [Canónico]
    WEB[apps/web SPA]
    API[apps/api Elysia]
    M19[M19 orchestrator AG-UI]
  end
  ELECT -->|Better Auth cookie / deep link| API
  ELECT -->|WebView opcional| WEB
  CK -->|AG-UI /v1/ai| M19
  M19 --> API
```

| Anti-padrão | Regra |
| --- | --- |
| Segundo Postgres OpenBot | **Proibido** em tenant customer |
| `server/` Hono em produção cliente | **Proibido** v1 |
| Computers Chromium com login admin | **Proibido** L1/L2; só sandbox **L0 interno** opcional |

### Crítico

- AG-UI endpoint em Elysia ainda não existe (ADR-008 proposed).
- Desktop auto-update canal próprio (code signing).
- Offline: só cache lectura; fila sync já definida Campo — reutilizar padrão.

### Decisão

Arquitetura **thin desktop + API única**. Fork reutiliza **`app/` UX patterns** e empacotamento; **integração** via `GESTIAPH_API_URL` + Better Auth.

---

## Rodada 4 — Licenciamento e fork (Legal + CFO)

### Legal propõe

| Componente | Licença | Risco GestiaPH |
| --- | --- | --- |
| OpenBot template | **MIT** | Fork/white-label OK com copyright notice |
| CopilotKit Intelligence | Comercial / trial | **MSA** necessário para GA desktop com memória persistente Intelligence |
| `@copilotkit/react-*` | Verificar npm por versão | Catalogar em stack-catalog antes pin |
| Modelos LLM | Contrato provider | G-IA + DPA 1581 |

### Crítico

- MIT não cobre marca “OpenBot” em marketing — usar **GestiaPH Escritorio**.
- Intelligence “fully local” ainda exige conta CopilotKit (README upstream).
- Dependência vendor CopilotKit = roadmap AG-UI atrelado.

### Decisão

**Fase A (MVP):** desktop sem Intelligence bundled — chat M19 via API GestiaPH. **Fase B:** avaliar Intelligence enterprise só se CFO aprovar TCO. Manter **NOTICE** MIT no instalador.

---

## Rodada 5 — Seguridad (CSO)

### CSO propõe

- Desktop = **superficie ampliada**: almacenamiento cookies, keychain OS, capturas pantalla.
- Exigir **MDM opcional** para administradoras enterprise (policy futura).
- Desactivar por defecto tools de browser automation del upstream.
- Pinning TLS a `api.gestiaph.co`; certificado pinning en apps desktop (igual mobile doc).

### Crítico

- Auto-update comprometido = supply chain (firmar builds CI).
- Baileys + desktop = dos canales WhatsApp; no mezclar sesiones.
- Logs desktop no deben incluir PII en claro.

### Decisão

Gate **G-DESKTOP-CLIENT** (seguridad + Legal + firma código). CSO veta computers Chromium en builds cliente.

---

## Rodada 6 — Roadmap e decisão CEO

### CTO síntesis

| Fase | Entregável | Repo |
| --- | --- | --- |
| **D0** | Documentação + ADR-011 + spike licencia | `docs/` |
| **D1** | Fork upstream tag; strip `server`/compose; shell abre web login | `apps/desktop/` |
| **D2** | React es-CO + bandeja M19 (CopilotKit UI → AG-UI GestiaPH) | `apps/desktop/` + `apps/api` M19 |
| **D3** | Auto-update firmado Win/Mac; optional notificaciones OS | CI release |
| **D4 (opcional L0)** | Fork computers para soporte interno plataforma | ambiente aislado DB-0 |

### Crítico — veredicto

| | |
| --- | --- |
| **GO doc** | Sí |
| **GO fork código** | Tras ADR-011 + gate 4; spike D1 ≤ 2 semanas ingeniero |
| **NO-GO** | Desplegar stack OpenBot completo (Hono+PG+Intelligence) por cliente PH |

### Decisión registrada (CEO 2026-12-08)

1. Crear **M40 Cliente escritorio** y fork plan documentado.
2. **ADR-011** accepted documental; implementación gated.
3. Upstream tracking: fork Git `gestiaph/openbot-desktop` (nombre interno) o subtree en monorepo `apps/desktop/`.
4. Inteligencia: **M19 en Elysia** canónico; OpenBot Intelligence **no** bloqueante MVP.

---

## Referencias

- [ADR-011](../../../../architecture/adr/ADR-011-desktop-openbot-fork.md)
- [Plano engenharia](../../../../engineering/desktop-openbot-fork-plano.md)
- [M40 producto](../../../../product/modulo-cliente-escritorio.md)
- [ADR-008](../../../../architecture/adr/ADR-008-ia-assistants.md)
- [ADR-009](../../../../architecture/adr/ADR-009-astro-public-saas-spa.md)