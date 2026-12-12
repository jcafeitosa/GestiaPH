## Resumo

<!-- O que muda e por quê -->

## Issue

- [ ] Vinculada a `GPH-*` (número):

## Antes

- [ ] Li `brain/index.md` (ou rodei `bun run brain:bootstrap`)
- [ ] Consultei o Graphify antes de exploração em massa (`bun run graphify:check`)
- [ ] Li a spec/ADR do módulo via [docs/index.md](../docs/index.md)
- [ ] Stacks tocadas conferidas no [stack-catalog](../docs/engineering/stack-catalog.md) + doc oficial (evidência abaixo)

## Depois

- [ ] Doc viva atualizada neste PR (spec/docs/ADR) ou justificativa: sem mudança de comportamento
- [ ] Brain local atualizado; decisão do time promovida para `docs/`
- [ ] Graphify reindexado se a estrutura mudou (`bun run graphify:index`)
- [ ] `bun run docs:check` verde
- [ ] `bun run verify` local verde (ou justificativa)
- [ ] Seed de demonstração do módulo atualizado (`apps/api/src/db/seed/modules/`) ou justificativa: não altera dados do módulo
- [ ] Policy nova (se houver) nasce `TO gestiaph_app` (regra C, migration + `schema.ts`); migration no turno da fila
- [ ] Sem `brain/`, `.graphify/out/`, `.env` ou segredos no commit

## Evidência

<!-- Stack X @ vY — doc: <url>#seção · testes rodados · parecer critic/qa se módulo -->
