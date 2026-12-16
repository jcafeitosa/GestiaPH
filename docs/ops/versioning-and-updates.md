# Versionamento e updates automáticos

## Versionamento (SemVer)

| Mecanismo | Papel |
| --- | --- |
| `package.json` (`version`) | Versão lógica do monorepo |
| **Release Please** | PR automatizado com bump + `CHANGELOG.md` + tag `v*` |
| Tags Git `v1.2.3` | Disparam build/publicação de imagens |

### Fluxo de release

1. Commits convencionais em `main` (`feat:`, `fix:`, `chore:`, …).
2. Workflow **Release Please** abre PR “chore: release …”.
3. Merge da PR → tag + GitHub Release.
4. Ainda no mesmo workflow (`release-please.yml`, job `publish`), quando `release_created` é `true`, chama **Container publish** (`container-publish.yml`, `workflow_call`) com a tag gerada.

### Container publish (fluxo atual)

- **Gatilhos:** `workflow_call` (chamado pelo Release Please) e `workflow_dispatch` (input `tag`, para re-execução ou backfill de uma tag existente). **Não há mais gatilho `release: published`**: com token de App/PAT ele dispararia em paralelo e publicaria duas vezes; com `GITHUB_TOKEN` nunca disparava.
- **Ordem por imagem (`api`, `web`, `marketing`):** build + push de um candidato `candidate-<sha>` com `provenance: mode=max` e `sbom: true` → scan **Trivy** do candidato (falha em CRITICAL/HIGH com correção disponível, `ignore-unfixed`) → só então promove o mesmo manifest para as tags de release com `docker buildx imagetools create` (sem rebuild).
- **Base runtime:** as três imagens usam `apk add --no-cache --upgrade` com piso de versão (`'pkg>=x-rN'`, entre aspas) em todos os pacotes, nunca pin exato `pkg=x-rN` (o Alpine publica revisões novas e remove as antigas; pin exato quebra o build, GES-121). O piso guarda o mínimo corrigido (ex.: `busybox>=1.37.0-r32`) e o job Repo + Graphify roda `bun run docker:check-pins` (`scripts/check-apk-pins.mjs`), que falha se voltar um pin exato; a API também exclui os binários de desenvolvimento TypeScript/esbuild do runtime.
- **Tags:** `vX.Y.Z` e `X.Y` apenas para releases estáveis; `latest` apenas para releases estáveis. Tags de pré-release (com `-`) não movem `latest`.
- O candidato `candidate-<sha>` permanece no GHCR; não é tag de release.

### Token do Release Please

- `secrets.RELEASE_PLEASE_TOKEN` (opcional, recomendado: GitHub App token) é usado quando existe; caso contrário, `GITHUB_TOKEN`.
- Com `GITHUB_TOKEN`, a PR de release **não dispara CI** (limitação do GitHub). Configure `RELEASE_PLEASE_TOKEN` para que a PR de release rode os checks.
- Com `GITHUB_TOKEN` a publicação continua funcionando, porque é chamada diretamente pelo workflow.

## Política latest (agentes)

- Implementação e bumps manuais: **latest estável** + doc oficial em [stack-catalog.md](../engineering/stack-catalog.md).
- O repositório pode pinar tags em `compose.yaml`/Dockerfiles; pins **desatualizados** devem ser atualizados via Renovate ou PR que cite verificação oficial.

## Dependências

| Ferramenta | Escopo |
| --- | --- |
| **Renovate** (`renovate.json5`) | npm, Docker images, GitHub Actions — PRs para manter latest |
| **CI** | `bun install`, Graphify, testes API, `docker compose build` |

### Ativar Renovate

1. Instalar [Mend Renovate](https://github.com/apps/renovate) no GitHub.
2. Habilitar no repositório `GestiaPH`.
3. O bot abre PRs na janela configurada (segundas, antes das 6h America/Sao_Paulo).

## Runtime conteinerizado (produção)

Este repositório entrega **imagens** e **compose de referência**. Em produção:

- Pinar digests de imagem base após homologação.
- Usar orquestrador (Kubernetes, ECS, etc.) com pull de `ghcr.io/jcafeitosa/gestiaph-api` / `gestiaph-web`.
- Updates de imagem: CI/CD na tag **ou** Renovate nos Dockerfiles/base images + redeploy.
- Opcional no host: Watchtower/Flux/Argo CD — fora deste repo; documentar no runbook do ambiente.

## Secrets

- Desenvolvimento: `.env` (gitignored), copiar de `.env.example`.
- CI/CD: GitHub Actions secrets + OIDC para GHCR (workflow já prevê `GITHUB_TOKEN`).
### Firma y prueba en seco

- Las imágenes publicadas se firman por digest con cosign keyless (OIDC de GitHub Actions); no requiere secreto. Verificación: `cosign verify <imagen>@<digest> --certificate-oidc-issuer https://token.actions.githubusercontent.com --certificate-identity-regexp '^https://github.com/<owner>/<repo>/.github/workflows/'`.
- Prueba en seco (tras el merge a `main`): `gh workflow run container-publish.yml -f tag=<vX.Y.Z existente> -f dry_run=true`. Construye, sube la etiqueta `candidate-<sha>` y ejecuta Trivy, pero no promueve etiquetas de release ni firma.
