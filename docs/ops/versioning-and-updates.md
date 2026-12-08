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
4. Workflow **container** publica imagens no GHCR.

## Política latest (agentes)

- Implementação e bumps manuais: **latest estável** + doc oficial em [stack-catalog.md](../engineering/stack-catalog.md).
- O repositório pode pinar tags em `compose.yaml`/Dockerfiles; pins **desatualizados** devem ser atualizados via Renovate ou PR que cite verificação oficial.

## Dependências

| Ferramenta | Escopo |
| --- | --- |
| **Renovate** (`renovate.json5`) | npm, Docker images, GitHub Actions — PRs para manter latest |
| **CI** | `npm install`, Graphify, testes API, `docker compose build` |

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