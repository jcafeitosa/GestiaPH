---
title: OMP / Orca — modelos JEV (Judge e workers)
status: accepted
locale: pt-BR
owner_decision: 2026-12-08
mandate: «JEV 1.4 via openrouter ou JEV 1.3 - free via opencode go no omp»
---

# Modelos JEV no programa GestiaPH

Política única para **Judge** (sessões D1–D5, reconvocações) e para **workers Orca** quando o owner pedir julgamento ou re-execução com OMP.

## Mapeamento nome comercial → ID técnico

| Nome (owner) | Onde roda | ID para `orca … --model` | ID para `omp --model` / role |
| --- | --- | --- | --- |
| **JEV 1.4** (OpenRouter) | **OMP** | `openrouter/typesafe/jev-router` | `typesafe/jev-router` ou `@judge` |
| **JEV 1.3 free** (OpenCode Go) | **OpenCode** (não catálogo OMP hoje) | `opencode/subq-savant-1.4-free` ou modelo free listado por `opencode models` | *não disponível* em `omp models` |

**Notas verificadas nesta máquina (2026-12-08):**

- OpenRouter público expõe só `typesafe/jev-router` como linha JEV/typesafe.
- `omp -p --model typesafe/jev-router` respondeu OK.
- `omp -p --model opencode/subq-savant-1.4-free` → *model not found* (OMP não inclui provider OpenCode Go).
- Catálogo CLI OpenCode (`opencode models`) não lista `*-1.3-free`; há `opencode/subq-savant-1.4-free`. Planos **OpenCode Go** podem expor `opencode-go/muse-spark-1.3-contributor` no agente OpenCode — conferir após sign-in Go em `orca agent models --agent opencode --json`.

O role `judge` legado `nvidia/perplexity-ai/pplx-decider-v1.3` **não** é JEV; foi substituído por JEV 1.4 abaixo.

## Prioridade (failover)

```mermaid
flowchart TD
  A[Precisa de Judge / OMP] --> B{JEV 1.4 OpenRouter disponível?}
  B -->|sim| C[omp ou worker-start com typesafe/jev-router]
  B -->|não| D{Aceita custo zero / free?}
  D -->|sim| E[orca worker-start --agent opencode + modelo free Go]
  D -->|não| F[omp models find free / outro da lista]
  C --> G[Registrar modelo usado no doc da sessão]
  E --> G
  F --> G
```

1. **Preferido:** JEV 1.4 → `typesafe/jev-router` (OpenRouter via OMP).
2. **Fallback free (pedido owner):** agente **`opencode`** com modelo **OpenCode API / Go free** (ex.: `opencode/subq-savant-1.4-free`).
3. **Fallback OMP genérico (só se 1 falhar e não puder usar OpenCode):** ex. `openrouter/free`, `google/gemma-4-31b-it:free` — registrar no ato.

## Comandos

### Judge headless (CEO / Crítico — parecer, sem tools)

```bash
omp -p --model typesafe/jev-router --no-session --no-tools '<pergunta com evidências e paths docs/programa/>'
```

Equivalente com role (após `modelRoles.judge` configurado):

```bash
omp -p --model @judge --no-session --no-tools '<pergunta>'
```

### Worker Orca com JEV 1.4

```bash
orca orchestration worker-start \
  --agent omp \
  --model openrouter/typesafe/jev-router \
  --spec-file docs/programa/workers/spec-critic.md \
  --worktree current \
  --setup skip
```

### Worker Orca fallback free (OpenCode Go)

```bash
orca orchestration worker-start \
  --agent opencode \
  --model opencode/subq-savant-1.4-free \
  --spec-file docs/programa/workers/spec-critic.md \
  --worktree current \
  --setup skip
```

Listar modelos antes de lançar:

```bash
orca agent models --agent omp --json | jq -r '.result.models[] | select(.id|test("jev|typesafe")) | .id'
orca agent models --agent opencode --json | jq -r '.result.models[] | select(.id|test("free")) | .id'
```

## Config OMP local (CEO)

Arquivo: `~/.omp/agent/config.yml` — role `judge`:

```yaml
modelRoles:
  judge: openrouter/typesafe/jev-router
```

Workers de debate **não** precisam usar JEV no modelo default; JEV é **obrigatório** apenas para convocações do [Judge](judge-avaliacao-decisoes.md) e pareceres independentes citados no Crítico.

## Crítico (rodada registro)

**Riscos:** JEV OpenRouter depende de quota/credencial; free OpenCode pode ter latência ou contexto menor.  
**Evidência faltante:** ID exato «JEV 1.3» no catálogo OMP (ausente); alinhar com owner se 1.3 = muse-spark-1.3-contributor no OpenCode Go.  
**Decisão:** política aceita com failover documentado; implementação de código continua **NO-GO** ([ceo-orquestracao.md](ceo-orquestracao.md) item 4).