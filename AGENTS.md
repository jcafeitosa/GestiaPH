# AGENTS.md — GestiaPH

## Gate obrigatório (início de sessão)

1. **OpenKnowledge:** se existir `brain/index.md`, leia antes de trabalho técnico. Se não existir: `bun run brain:bootstrap`.
2. **Graphify:** antes de exploração em massa no código, `bun run graphify:check` (ou `graphify:index` se o índice estiver desatualizado).
3. **Documentação versionada:** [docs/index.md](docs/index.md).
4. **Stacks latest:** leia [docs/engineering/stack-catalog.md](docs/engineering/stack-catalog.md). Antes de usar ou alterar qualquer biblioteca/stack do projeto, **consulte a documentação oficial** listada no catálogo e use a **versão latest estável** (verificar com os comandos do catálogo — não assumir versão do treinamento).

Não commitar `brain/`, `.graphify/out/`, `.env` nem segredos.

## Produto (resumo)

SaaS multi-tenant **GestiaPH** para **propiedad horizontal (Colombia, mercado inicial)**: API em `apps/api`, portal em `apps/web`, PostgreSQL, Redis, MQTT. **Marca única:** GestiaPH — codinome **MyCondo** retirado; ver [marca-gestiaph.md](docs/product/marca-gestiaph.md) § identidad canónica (substituir legado em qualquer ficheiro).

## Idiomas (obrigatório)

| Camada | Idioma |
| --- | --- |
| **Conversa com o time / agentes** | **pt-BR** |
| **Código** (identificadores, comentários em código, commits técnicos, APIs internas, logs estruturados) | **inglês** |
| **Frontend e produto** (`apps/web`, emails/PDFs ao cliente, copy de UI, erros exibidos ao usuário) | **español Colombia (`es-CO`)** — ver [glossario-es-co.md](docs/product/glossario-es-co.md) |

Documentação em `docs/` pode misturar pt-BR (engenharia) e es-CO (produto); novos textos **voltados ao usuário final** sempre es-CO.

Leitura obrigatória para feature de produto:

- [docs/product/mercado-inicial-colombia.md](docs/product/mercado-inicial-colombia.md)
- [docs/product/glossario-es-co.md](docs/product/glossario-es-co.md)

## Ferramentas

| Ferramenta | Uso |
| --- | --- |
| **OpenKnowledge** | Specs, ADRs, pesquisa em `brain/` (MCP `open-knowledge`, `.mcp.json`) |
| **Graphify** | Grafo AST do repositório; ver [docs/graphify/README.md](docs/graphify/README.md) |
| **Orca orchestration** | Workers do programa CEO: **`skill://orchestration`** + **`skill://orca-cli`**; [docs/sop/agent-orchestration-orca.md](docs/sop/agent-orchestration-orca.md) |
| **Skills `mattpocock-skills`** | Agentes as usam **conforme a necessidade**, sem pedir autorização; mudança de ambiente e publicação externa seguem o SOP: [docs/sop/mattpocock-skills.md](docs/sop/mattpocock-skills.md) |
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
## Delegação e modelos

Líderes de frente delegam a workers e especialistas (`.claude/agents/`), sempre com o modelo `haiku`; as revisões usam `sonnet`. Detalhe em `.claude/agents/README.md`.

## Seed de demonstração

- Script: `bun run --cwd apps/api seed`. Requer `NODE_ENV=development` (ou `test`), `APP_ENV=development` e `SEED_DEV_PASSWORD` (>= 12 caracteres). Recusa `production`. Nenhuma credencial real vai para o código.
- Código em `apps/api/src/db/seed/`: `index.ts` é o registro (ordem das etapas); cada módulo tem um arquivo em `modules/`.
- **Regra:** todo PR que cria ou altera tabela, tela ou fluxo de um módulo atualiza o seed desse módulo, com dados em español (Colombia) e IDs estáveis. O seed é idempotente: rodar duas vezes não muda nada.
- A CI (`demo-seed`) roda migrações num banco limpo e o seed duas vezes.

## RLS policies (regra imediata, 2026-12-12)

Decisão do Julio (opção C híbrida do #634): **toda policy nova já nasce `TO gestiaph_app`, nunca `TO public`**. Policy `TO public` vale para qualquer role do banco; a aplicação roda como `gestiaph_app`, e é só esse role que deve passar pelas policies de tenant/plataforma.

- Vale nos dois lugares: migration SQL (`CREATE POLICY ... TO gestiaph_app`) **e** `apps/api/src/db/schema.ts` (`pgPolicy(..., { to: "gestiaph_app" })`), para o guard de drift continuar verde.
- O helper `copropertyIsolation` em `schema.ts` hoje emite `to: "public"`: **não usá-lo para policy nova** até o #634 corrigi-lo — escrever a policy explicitamente ou parametrizar o helper no turno do PR.
- Exceção: policy owner/definer que compara `current_user`/`relowner` com o dono da tabela nasce `TO gestiaph_owner`, com a justificativa no corpo do PR (são as 6 do #634).
- As policies existentes `TO public` são varridas pelo #634 no slot dele na fila de migrations (~0107, fila viva no draft #646), renumerando no turno. Nenhum PR novo espera essa varredura para nascer certo, e nenhum PR que cria policy mergeia sem citar esta conferência no corpo.
- Registro da decisão: delta de 2026-12-12 no [ADR-001](docs/architecture/adr/ADR-001-multi-tenant-rls.md).
