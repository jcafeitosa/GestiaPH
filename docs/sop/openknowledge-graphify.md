# SOP — OpenKnowledge + Graphify

## 0. Orquestração CEO (workers Orca)

Antes de `worker-start` no programa GestiaPH: [agent-orchestration-orca.md](agent-orchestration-orca.md) e skills **orchestration** / **orca-cli**.

## 1. OpenKnowledge (`brain/`)

1. `bun run brain:bootstrap` na primeira vez.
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
bun run graphify:check
```

Depois de editar código:

```bash
bun run graphify:index
```

## 4. Publicação em `docs/`

Mudanças em documentação versionada via PR normal, com issue `GPH-*` vinculada.

## Critérios de aceite (scaffold)

- [ ] `.ok/config.yml` e `.mcp.json` presentes
- [ ] `bun run graphify:check` verde na CI
- [ ] Nenhum artefato de `brain/` ou `.graphify/out/` no git