---
id: RB-GHA-LOCAL
type: runbook
title: "Rodar o CI do GitHub localmente com act"
status: draft
version: 0.1.0
lang: pt-BR
owner_role: sre-C
depends_on: []
decisions: []
gates: []
verified_at: 2026-12-16
verified_against: "scripts/gh-local.sh; .actrc; .github/workflows/ci.yml (origin/main ff72feced)"
supersedes: []
---

# RB-GHA-LOCAL — Rodar o CI do GitHub localmente com act

## Gatilho

| ID | Quando |
|---|---|
| GHA-G-01 | Antes de abrir PR, para validar um job de `ci.yml` ou `security.yml` na máquina local. |
| GHA-G-02 | Depurar um job que falha no GitHub e não reproduz localmente. |

## Pré-condições

| ID | Comando | Saída esperada |
|---|---|---|
| GHA-PRE-01 | `act --version` | `act version 0.2.x` |
| GHA-PRE-02 | `docker info --format '{{.ServerVersion}}'` | versão do daemon (OrbStack ligado) |
| GHA-PRE-03 | `test "$(git rev-parse --git-dir)" = "$(git rev-parse --git-common-dir)" && echo clone` | `clone` (não rodar em git worktree; ver GHA-F-02) |
| GHA-PRE-04 | `docker ps -q --filter label=com.docker.compose.project=gestiaph` | vazio (stack parado; ver GHA-F-01) |

## Passos

| ID | Comando | Saída esperada | Rollback |
|---|---|---|---|
| GHA-S-01 | `bun run gha:local` | jobs listados dos 5 workflows, rc 0 | não aplicável |
| GHA-S-02 | `bun run gha:local -- validate -w ci.yml` | actionlint reporta os achados de shellcheck conhecidos (12 em `ci.yml`); dry-run de cada job | não aplicável |
| GHA-S-03 | `docker compose stop` | stack parado; GHA-PRE-04 vazio | `docker compose start` |
| GHA-S-04 | `bun run gha:local -- run -w ci.yml -j <job>` | log em `.act/logs/`; saída `Job succeeded` | apagar `.act/logs/` |
| GHA-S-05 | `docker compose start` | stack de volta; `docker compose ps` com serviços healthy | não aplicável |

## Falhas conhecidas

| ID | Sintoma | Ação |
|---|---|---|
| GHA-F-01 | `o stack gestiaph está de pé` | Executar GHA-S-03. `GHA_LOCAL_FORCE=1` cria cópias de Postgres, MQTT e S3 que colidem nas portas do compose: não usar. |
| GHA-F-02 | `rode a partir de um clone do repositório` | Usar clone comum (`git clone <repo> <dir>`), não `git worktree`. `act` falha com `worktreeconfig`. |
| GHA-F-03 | `act não instalado` | `brew install act` |
| GHA-F-04 | `Couldn't get a valid docker connection` | OrbStack parado; abrir o OrbStack. |
| GHA-F-05 | `port is already allocated` na 5432 | O Postgres do Homebrew escuta `127.0.0.1:5432`. Parar esse serviço é decisão de quem usa a máquina; não está automatizado. |
| GHA-F-06 | Step que chama a API do GitHub falha | Esperado: não há `GITHUB_TOKEN` local, de propósito. Token falso quebra o clone de actions públicas no `act`. |
| GHA-F-07 | Job `smoke` (`runner-smoke`) não roda | Esperado: exige runner self-hosted com label `gestiaph`; ver `docs/ops/runner-self-hosted.md`. |
| GHA-F-08 | Job falha ao extrair tar com symlink (`Cannot create symlink ... Function not implemented`) | Imagem em amd64 emulada no Mac arm64. Usar `--container-architecture linux/arm64` (já é o padrão do `.actrc`). |
| GHA-F-10 | `validate` sem `-w` passa de 15 min | `act` resolve actions remotas pela rede em cada workflow. Usar `-w <arquivo>`. |
| GHA-F-09 | `bun run ci:local` cria `gestiaph-ci-local` e um MQTT próprio | Mesmo risco de duplicata: não rodar com o stack de pé. |

## Escalação

| Papel | Quando |
|---|---|
| sre-C | GHA-F-05 (conflito de porta com serviço do dev) e qualquer falha que exija mudar o workflow. |

## Verificação final

| ID | Comando | Esperado |
|---|---|---|
| GHA-V-01 | `docker ps -a --format '{{.Names}}' \| rg -c '^act-\|gestiaph-ci'` | `0`: nenhuma cópia de CI sobrou |
| GHA-V-02 | `docker compose ps --format '{{.Name}} {{.Health}}'` | serviços do compose healthy, sem duplicatas |
