# AGENTS.md — GestiaPH

## Gate obrigatório (início de sessão)

1. **OpenKnowledge:** se existir `brain/index.md`, leia antes de trabalho técnico. Se não existir: `bun run brain:bootstrap`.
2. **Graphify:** antes de exploração em massa no código, `bun run graphify:check` (ou `graphify:index` se o índice estiver desatualizado).
3. **Documentação versionada:** [docs/index.md](docs/index.md).
4. **Stacks latest:** leia [docs/engineering/stack-catalog.md](docs/engineering/stack-catalog.md). Antes de usar ou alterar qualquer biblioteca/stack do projeto, **consulte a documentação oficial** listada no catálogo e use a **versão latest estável** (verificar com os comandos do catálogo — não assumir versão do treinamento).

Não commitar `brain/`, `.graphify/out/`, `.env` nem segredos.

## Produto (resumo)

SaaS multi-tenant **GestiaPH** para **propiedad horizontal (Colombia, mercado inicial)**: API em `apps/api`, portal em `apps/web`, PostgreSQL, Redis, MQTT. **UI e mensagens ao usuário: es-CO** (não PT-BR). Marca: [docs/product/marca-gestiaph.md](docs/product/marca-gestiaph.md).

Leitura obrigatória para feature de produto:

- [docs/product/mercado-inicial-colombia.md](docs/product/mercado-inicial-colombia.md)
- [docs/product/glossario-es-co.md](docs/product/glossario-es-co.md)

## Ferramentas

| Ferramenta | Uso |
| --- | --- |
| **OpenKnowledge** | Specs, ADRs, pesquisa em `brain/` (MCP `open-knowledge`, `.mcp.json`) |
| **Graphify** | Grafo AST do repositório; ver [docs/graphify/README.md](docs/graphify/README.md) |
| **Docker Compose** | Stack local e base para deploy conteinerizado |

Prioridade de exploração: **doc oficial (catálogo)** → Graphify → `docs/` + `brain/` → busca direta em arquivos.

## Política de versões (agentes)

- **Somente latest estável** ao adicionar ou atualizar dependências, imagens Docker e actions — salvo bloqueio documentado em issue/ADR.
- **Nova dependência:** linha em [stack-catalog.md](docs/engineering/stack-catalog.md) + link da doc oficial **antes** do uso em código.
- SOP completo: [docs/sop/agent-stack-policy.md](docs/sop/agent-stack-policy.md).

## Comandos úteis

```bash
bun run graphify:check
bun run brain:bootstrap
bun run verify
docker compose up -d --build
```

## Referências

- [docs/engineering/stack-catalog.md](docs/engineering/stack-catalog.md)
- [docs/sop/agent-stack-policy.md](docs/sop/agent-stack-policy.md)
- [docs/sop/openknowledge-graphify.md](docs/sop/openknowledge-graphify.md)
- [docs/ops/versioning-and-updates.md](docs/ops/versioning-and-updates.md)