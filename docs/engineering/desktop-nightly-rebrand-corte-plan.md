---
title: Plano crítico — rebrand + corte nightly-labs/openbot (GestiaPH Escritorio)
status: draft
ceo_owner: M40
locale: pt-BR
upstream_blobs: ~12382
strategy: thin_gestiaph_distribution
---

# Rebrand completo + só o útil — plano crítico

**Premissa CEO:** ficar em nightly-labs/openbot, **GestiaPH Escritorio** 100% marca GestiaPH, **sem** produto OpenBot visível.

**Tese crítica:** rebrand ≠ troca de logo. O upstream é um **SO de agentes de código** (~12k ficheiros, releases diárias). Cortar mal = build quebrado + superfície de segurança esquecida. **Não apagar código no dia 1** — **esconder com `DISTRIBUTION=gestiaph`** e só depois podar com CI verde.

**Restrição upstream:** o binário desktop **vive na raiz do repo** OpenBot (metadados = `electron-builder`); mover para `GestiaPH/apps/desktop` sem plano de assinatura **duplica risco**. Recomendação: **repo fork `gestiaph-desktop`** (subtree) ligado ao monorepo via releases, ou submodule na raiz dedicada — não misturar `package.json` GestiaPH com o do Electron sem ADR de assinatura.

---

## 1. O que GestiaPH **realmente** precisa (M40 v1)

| ID | Necessidade | Upstream nightly |
| --- | --- | --- |
| DSK-01 | Auth GestiaPH | Substituir fluxo email/Cloudflare |
| DSK-02/05 | Portafolio + módulos web | **Browser panel** + allowlist |
| DSK-03 | Notificações OS | `src/main` notificações |
| DSK-04 | Asistente M19 | **Um** agente + fila + side panel |
| Ops | Tasks/colas leves | Queues SQLite **mínimo** |

**Não precisamos v1:** Codex, Claude Code, Cursor CLI, joined servers, Marketplace OpenBot, mobile companion fork, Slack/Discord/Telegram/X, Computer Use, hosting Stripe, `apps/auth-api` público, `remote/` Signal, `packages/whatsapp` (Baileys já na **API** ADR-010), crypto wallet, routines webhooks externos.

---

## 2. Matriz KEEP / STRIP / KILL

### KILL — não entrar no CI `gestiaph` (apagar ou excluir workspace)

| Caminho | Motivo crítico |
| --- | --- |
| `apps/auth-api`, `apps/mobile-updates`, `apps/site-router` | Conta Cloudflare / billing OpenBot — **conflito** Better Auth |
| `apps/mobile/` | GestiaPH já tem **Móvil Residente + Campo**; segundo app móvel = confusão marca |
| `apps/browser-extension`, `slack-app`, `discord-app`, `telegram-app` | Superfície agente dev; suporte impossível P-COP |
| `remote/` | Signal / relays equipo OpenBot |
| `marketplace/` | Plugins terceiros não curados — **G-MARKETPLACE inverso** |
| `packages/whatsapp/` | Duplica worker; risco legal/suporte |
| `.agents/`, `plans/`, muitos `scripts/` upstream | Ruído; manter só `scripts` release mínimos |

### STRIP — manter código compilável mas **desligado** em `gestiaph`

| Área | Ação |
| --- | --- |
| `src/backend` providers | Um provider **`gestiaph-api`** (OpenAI-compatible `/v1/ai/chat`); resto `#ifdef` ou registry vazio |
| Agent templates | Só **`asistente-ph.json`**; import multi-provider off |
| Computer Use / `cua-driver` | **Compile-time off** |
| Team API / joined hosts | UI oculta; sem conectar hosts remotos OpenBot |
| Routines + webhooks | v1 off; M4/M10 via API depois |
| Canais compartidos A2A | off v1 |
| Marketplace rail | Remover do `PageRail` |

### KEEP — núcleo útil

| Caminho | Uso |
| --- | --- |
| `src/main`, `preload` | Electron, IPC, updater, notificações |
| `src/renderer` (cirurgia) | Shell, browser, conversa **única**, settings reduzidos |
| `src/backend` (subset) | `AgentService`, filas, browser host **allowlist** |
| `packages/contracts`, `ui`, `i18n`, `logging`, `user-errors` | Base UI |
| `packages/brand` | **Substituir** por tokens GestiaPH |
| `electron-builder.yml`, `resources/` | Rebrand ícones/instalador |
| Testes sandbox IPC | **Manter** — G-DESKTOP-CLIENT |

---

## 3. Rebrand — checklist (não só PNG)

| Camada | O quê |
| --- | --- |
| **Legal/instalador** | `productName`, `appId` (`co.gestiaph.escritorio`), `gestiaph://`, copyright, es-CO termos |
| **packages/brand** | Logo, cores ([marca-gestiaph.md](../product/marca-gestiaph.md)), avatares default |
| **i18n** | Catálogo `es-CO` default; remover «OpenBot», «teammate», «agent» dev → «Asistente», «GestiaPH» |
| **Renderer** | `PageRail`: Agents → **Inicio**; Marketplace → **Integraciones GestiaPH** (futuro) ou omitir |
| **Metadados** | MIME, AppArmor `gestiaph.apparmor`, desktop entry, protocol handler |
| **Telemetria** | Desligar ou endpoint GestiaPH; sem analytics OpenBot |
| **Updates** | Canal `updates.gestiaph.co` (TBD ops), não GitHub OpenBot |
| **NOTICE** | Fork: manter avisos upstream exigidos pelo LICENSE (registo Legal; CEO waived gate decisão) |

**Automação obrigatória:** `rg -i openbot` → 0 matches em strings **user-facing**; CI gate `G-DESKTOP-REBRAND`.

---

## 4. O que **eu faria** (ordem — crítico)

### Fase A — Congelar expectativa (1 semana)

1. **Spike S1** num fork **isolado** (não no monorepo) até `pnpm/bun` build macOS debug.
2. Inventário: script conta referências `openbot`, `OpenBot`, providers.
3. **Decisão assinatura:** fork na raiz vs repo irmão — CTO assina antes de podar.

### Fase B — `DISTRIBUTION=gestiaph` sem deletes (3–4 semanas)

4. Flag única controla: rail items, signup cloud, providers, marketplace, mobile prompts.
5. **Auth bridge:** ecrã login → `app.gestiaph.co` / Better Auth + `gestiaph://` (sem `auth-api`).
6. Rail fixo: **Mis copropiedades** → WebView; **Asistente** → painel único.
7. Browser: allowlist `*.gestiaph.co`, `checkout.wompi.co`.
8. Agente: política **Ask first** / workspace only; tools só HTTP GestiaPH.

### Fase C — Rebrand visível (2 semanas)

9. `packages/brand` + instaladores + ícones.
10. i18n es-CO completo em superfícies visíveis.
11. CI: grep + screenshot golden 5 ecrãs.

### Fase D — Podar físico (paralelo, arriscado)

12. Remover `apps/*` mortos do workspace **só** quando `gestiaph` build < 15 min e testes IPC verdes.
13. Avaliar **não** portar `team-client` se zero joined servers — grande redução de binário.

### Fase E — Integração monorepo GestiaPH

14. Publicar artefacto release para download; **ou** submodule com job CI separado.
15. `packages/gestiaph-openbot-plugin` no monorepo = contrato tools (OpenAPI).

---

## 5. Críticas duras (riscos reais)

| # | Risco | Severidade | Mitigação honesta |
| --- | --- | --- | --- |
| R1 | **Metáfora UI errada** — utilizador vê «criar agente Codex» | Alta | Um agente pré-criado; wizard off |
| R2 | **SQLite `openbot.db`** duplica estado já na API | Média | DB local só cache conversa; verdade em API |
| R3 | **SolidJS** + equipa React web | Média | WebView para 80% UI; Solid só shell |
| R4 | **Fork 12k ficheiros**, upstream diário | **Alta** | Equipa 1 FTE desktop ou drift segurança |
| R5 | Cortar `team-client` quebra compilação em cascata | Alta | Strip antes de kill; testes upstream |
| R6 | Prometer browser em Wompi/DIAN | Alta | Só dominios allowlist; sem automação |
| R7 | Licença PolyForm se redistribuir binário | Legal | CEO waived decisão; counsel antes GA comercial |
| R8 | **Rebrand completo** sem cortar providers = falsa segurança | **Crítica** | Providers visíveis = incidente dados |

---

## 6. Alternativa que o Crítico ainda defende

Se Fase B mostrar que **>40%** do renderer é inalienável «agent IDE»:

- **Plano B:** Electron mínimo (notificações + WebView + tray) reutilizando **só** `electron-builder` e padrões `src/main` notificações — **não** fork completo.

CEO escolheu nightly; Plano B fica como escape hatch documentado.

---

## 7. Definição de pronto (rebrand + corte v1)

- [ ] Zero copy «OpenBot» visível (es-CO)
- [ ] Zero provider CLI na UI GA
- [ ] Login só GestiaPH
- [ ] Um asistente, tools allowlist API
- [ ] Computer Use ausente do binário
- [ ] `apps/*` Cloudflare fora do release artefact
- [ ] G-DESKTOP-CLIENT checklist

---

## Referências

- [viabilidade](desktop-nightly-openbot-viabilidad.md) · [ADR-012](../architecture/adr/ADR-012-desktop-nightly-openbot.md)
- Upstream [structure.md](https://github.com/nightly-labs/openbot/blob/main/docs/architecture/structure.md)