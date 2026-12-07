# Contribuindo

## Antes de codar

1. Leia [AGENTS.md](AGENTS.md) e [docs/engineering/stack-catalog.md](docs/engineering/stack-catalog.md).
2. `npm run brain:bootstrap` se ainda não tiver `brain/` local.
3. Abra ou vincule uma issue `MCD-*` no GitHub.

## Documentação

- **Versionada:** `docs/` — PRs normais.
- **OKF local:** `brain/` — **nunca** commitar; use MCP **open-knowledge** quando disponível.

## Pull requests

- Use o [template](.github/pull_request_template.md).
- Referência `MCD-<n>` no título ou corpo.
- Rode localmente: `npm run verify` (Graphify + testes API + build Compose).
- Dependência ou imagem nova: entrada no catálogo + versão latest verificada (ver [SOP](docs/sop/agent-stack-policy.md)).

## Idioma

PT-BR para docs e issues; identificadores de código em inglês quando já estabelecidos.