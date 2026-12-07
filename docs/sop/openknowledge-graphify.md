# SOP — OpenKnowledge + Graphify

## 1. OpenKnowledge (`brain/`)

1. `npm run brain:bootstrap` na primeira vez.
2. Abrir o repositório no **OpenKnowledge Desktop** ou MCP `open-knowledge` (`.mcp.json`).
3. Trabalhar specs/ADRs/notas em `brain/` com frontmatter OKF quando aplicável.
4. **Nunca** commitar `brain/`.

Fontes versionadas complementares: `docs/`.

## 2. Stacks e documentação oficial

Antes de código que use runtime, protocolo ou biblioteca:

1. [stack-catalog.md](../engineering/stack-catalog.md)
2. [agent-stack-policy.md](agent-stack-policy.md)

## 3. Graphify

Antes de `Grep`/`Glob` em massa:

```bash
npm run graphify:check
```

Depois de editar código:

```bash
npm run graphify:index
```

## 4. Publicação em `docs/`

Mudanças em documentação versionada via PR normal, com issue `MCD-*` vinculada.

## Critérios de aceite (scaffold)

- [ ] `.ok/config.yml` e `.mcp.json` presentes
- [ ] `npm run graphify:check` verde na CI
- [ ] Nenhum artefato de `brain/` ou `.graphify/out/` no git