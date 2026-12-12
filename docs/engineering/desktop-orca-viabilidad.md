---
title: Viabilidade — Orca (stablyai) como desktop / agentes GestiaPH
status: accepted
role: M41 opcional + skills; no reemplaza M40
ceo_accepted: 2026-12-08
upstream: https://github.com/stablyai/orca
license: MIT
---

# Orca — viabilidade e escopo (não é M40)

## Resumo executivo

[stablyai/orca](https://github.com/stablyai/orca) (**MIT**, Electron+React) é o **IDE de agentes** mais completo para orquestração (workers, worktrees, bots, móvel). **Dá para transformar em produto white-label**, mas o esforço é **replatform** (esconder git/terminal, rebranding, política de agentes).

**Decisão:** para **GestiaPH Escritorio (M40)** o upstream continua **[nightly-labs/openbot](desktop-nightly-openbot-viabilidad.md)**. Orca fica em:

1. **Hoje:** ferramenta **interna** já usada (OMP, `orca-cli`, SOP orquestração).
2. **Curto prazo:** **skill pack** `gestiaph-ph` (tools API, es-CO) sem fork.
3. **Longo prazo (opcional M41):** fork «GestiaPH Agent Studio» para administradoras power user.

---

## O que Orca traz (aproveitável)

| Recurso | Uso GestiaPH |
| --- | --- |
| Orchestration workers | Importação masiva, conciliação, relatórios NIIF batch (supervisão humana) |
| Mobile push | P-ADM aprova M36 fora do escritório |
| Folder workspace | Contexto por `coproperty_id` / administradora |
| Skills / automations | PQRS triage assistido, lint de documentos M16 |
| Remote server | **Não** GA cliente — só ops internas |

## O que não encaixa M40 sem fork pesado

- Hero UX = worktrees + PR + terminal.
- Expectativa «bring your own Claude/Codex» — suporte e custo em cliente CO.
- Tamanho do repo (~1.4.x, releases frequentes) vs sprint M40.

## Caminho técnico se M41 for aprovado

| Fase | Entregável |
| --- | --- |
| O0 | Skill pack + doc [orca-cli](../sop/agent-orchestration-orca.md) apontando `apps/api` |
| O1 | Spike: Orca stock + skill abre DB-A via browser embutido / URL |
| O2 | Fork `apps/agent-studio` subtree Orca + `DISTRIBUTION=gestiaph` |
| O3 | Ocultar worktree default; rail «Mis copropiedades» |
| O4 | GA separado de M40 — gate **G-AGENT-STUDIO** |

## Integração API (sem fork)

```yaml
# Conceptual: packages/gestiaph-orca-skills/
# Tools: list_coproperties, pqrs_queue, export_niif_draft (read-only until confirm)
```

Auth: token Better Auth / PAT scoped por `management_company_id` (ADR-001).

---

## Referências

- [debate Orca vs nightly](../archive/2026-12/programa/debates/debate-cto-m40-orca-vs-nightly.md)
- [ADR-012](../architecture/adr/ADR-012-desktop-nightly-openbot.md) (M40)