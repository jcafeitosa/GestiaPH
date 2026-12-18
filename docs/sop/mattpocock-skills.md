---
title: SOP — skills do plugin mattpocock-skills no GestiaPH
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CTO
plugin: mattpocock-skills@claude-plugins-official (v1.3.1, escopo user)
---

# SOP — skills `mattpocock-skills` no GestiaPH

Como usar as 38 skills do plugin no projeto sem quebrar as convenções dele. O plugin traz padrões próprios (`GLOSSARY.md`, `docs/adr/`, labels de triagem, commit automático). **Onde há conflito, vale o projeto**: [AGENTS.md](../../AGENTS.md), [specs de módulo](../specs/modulos/README.md) e os gates do programa.

## 0. Regra de uso

**Os agentes usam estas skills conforme a necessidade da tarefa, por iniciativa própria, sem pedir autorização para usá-las.** Escolher a skill é decisão do agente (`ask-matt` ajuda a rotear). O que continua dependendo do owner é o *efeito*, não o uso:

- **Muda o ambiente ou a configuração compartilhada** (hooks, `settings.json`, `AGENTS.md`, dependências, labels): seção 5.
- **Publica fora do repositório** (criar issue, comentar, abrir PR): confirmar antes.
- **Commit, push, PR e merge**: só quando o owner pedir; nunca em `main`.

Estado do documento: `draft`.

## 1. Precedência

1. [AGENTS.md](../../AGENTS.md) e este SOP.
2. [Regras de especificação de módulo](../specs/modulos/README.md): só módulo `pronto` entra em desenvolvimento por agentes.
3. Gates do programa ([critico-consolidado.md](../archive/2026-12/programa/critico-consolidado.md)) e política de stacks ([agent-stack-policy.md](agent-stack-policy.md)).
4. Padrões da skill (só o que não colide com os itens acima).

Idiomas, como em [AGENTS.md](../../AGENTS.md): conversa em pt-BR, código e identificadores em inglês, texto ao usuário final em es-CO. Os templates das skills estão em inglês: o que for escrito no repositório segue o idioma do tipo de documento.

## 2. Adaptações obrigatórias

| Padrão da skill | No GestiaPH | Skills afetadas |
| --- | --- | --- |
| Glossário em `GLOSSARY.md` na raiz | Glossário canônico: [glossario-es-co.md](../product/glossario-es-co.md) (es-CO). Não criar `GLOSSARY.md` paralelo. | `domain-modeling`, `grill-with-docs`, `codebase-design`, `to-spec`, `to-tickets` |
| ADRs em `docs/adr/0001-*.md` | ADRs em `docs/architecture/adr/ADR-NNN-*.md`, seguindo a numeração e o formato de [adr/README.md](../architecture/adr/README.md). | `domain-modeling`, `grill-with-docs` |
| `to-spec` publica spec no issue tracker | Spec de **módulo** vive em `docs/specs/modulos/M<n>-*.md`, com as 15 seções do padrão. `to-spec` só serve para trabalho transversal que não é módulo, e publica numa issue. | `to-spec`, `implement-spec` |
| Label `ready-for-agent` | Só pode ser aplicada se a spec do módulo estiver `pronto` (zero decisões `D-n` pendentes). Ver seção 5. | `to-spec`, `to-tickets`, `triage` |
| `implement` faz commit na branch atual | Nunca em `main`. Commit, push, PR e merge só quando o owner pedir. Trabalho em branch própria; o CODEOWNERS tem mantenedor único. | `implement`, `implement-spec`, `chief-of-staff` |
| Checagem com `npm`/`pnpm` | O projeto usa **bun** (`bun run verify`, `bun run docs:check`). | `implement`, `tdd`, `setup-pre-commit` |
| Template de PR da skill `pr` | Usar [pull_request_template.md](../../.github/pull_request_template.md) (resumo, issue `GPH-*`, checklist). Acrescentar as seções *Evidence* e *Merge Danger* da skill. O template atual cita `npm run verify`; o comando real é `bun run verify`. | `pr` |
| Ler `docs/` por conta própria | Antes de exploração em massa: `bun run graphify:check`, depois [docs/index.md](../index.md). Para stack nova: [stack-catalog.md](../engineering/stack-catalog.md) e doc oficial. | todas as de engenharia |
| `research` grava achados em Markdown | Gravar em `docs/` (pasta do tema), citar fonte primária e a data. Nada de segredos ou dados pessoais. | `research` |

## 3. Mapa das 38 skills

Legenda: **usar** (livre, sob demanda), **adaptar** (usar aplicando a seção 2), **muda ambiente** (o uso em si é livre, mas o efeito exige aprovação do owner: seção 5), **não aplica** (fora do escopo do produto).

### Engineering (20)

| Skill | Uso no GestiaPH | Guardrail |
| --- | --- | --- |
| `ask-matt` | **Usar.** Roteador: diz qual skill serve à situação. | Só orienta; não escreve. |
| `grill-with-docs` | **Adaptar.** Entrevistar o owner sobre decisões `D-n` de um módulo e registrar ADR e glossário. | ADR e glossário nos caminhos do projeto (seção 2). Decisão registrada como `aceita` só com resposta do owner. |
| `grill-me` (productivity) | **Usar** para stress-test de plano sem gerar docs. | Parecer não é decisão do CEO. |
| `domain-modeling` | **Adaptar.** Refinar termos de propiedad horizontal (copropiedad, coeficiente, radicado…). | Termos em es-CO no glossário canônico; identificadores de código em inglês. |
| `codebase-design` | **Usar** para desenhar interfaces de módulo (ex.: `operations/store.ts`). | Respeitar RLS por `coproperty_id` ([ADR-001](../architecture/adr/ADR-001-multi-tenant-rls.md)). |
| `improve-codebase-architecture` | **Usar** sob demanda; gera relatório HTML e depois entrevista. | Relatório não vai para o repositório sem pedido. Mudanças viram PR próprio. |
| `to-spec` | **Adaptar** (seção 2): só trabalho transversal. | Publicar issue é ação externa: pedir confirmação antes. |
| `to-tickets` | **Adaptar.** Quebrar um módulo `pronto` em fatias verticais com dependências. | Issues em GitHub, usando as labels do projeto (seção 5). Confirmar antes de criar. |
| `implement` | **Adaptar.** Implementar um ticket ou spec `pronto`. Chama `tdd` e `code-review`. | Sem commit sem pedido; bun; gate 4 e G-TENANT (seção 4). |
| `implement-spec` | **Adaptar.** Igual a `implement`, partindo da saída de `to-spec` e `to-tickets`. | Mesmos guardrails. |
| `tdd` | **Usar.** Padrão para tudo que tem teste. | Banco real para RLS (`TEST_DATABASE_URL`); teste que só passa com o defeito corrigido (verificar por mutação quando for lógica de concorrência ou segurança). |
| `diagnosing-bugs` | **Usar** para bug ou regressão de performance. | Reproduzir antes de corrigir; causa raiz, não sintoma. |
| `code-review` | **Usar** antes de PR. | Acrescentar o eixo do projeto: tenant isolation, RLS, es-CO no texto de UI. |
| `pr` | **Adaptar** (seção 2). | Rodapé de atribuição exigido pela sessão. |
| `retro` | **Usar** ao fim de uma onda de trabalho. | Registrar em `docs/programa/` só se o owner pedir. |
| `prototype` | **Usar** para validar modelo de estado ou fluxo antes de uma spec. | Protótipo descartável: não entra em `apps/` nem na `main`. |
| `research` | **Adaptar** (seção 2). | Primário primeiro; marcar o que é inferência. |
| `triage` | **Usar** sob demanda na triagem das issues do GitHub. | Posts levam o aviso "gerado por IA". Depende do mapa de labels (seção 5) e confirmar antes de publicar comentários. |
| `wayfinder` | **Usar** para trabalho que não cabe numa sessão (ex.: uma onda de módulos), como mapa de tickets de decisão. | Cada ticket de decisão referencia o `D-n` da spec. |
| `wizard` | **Usar** para passos que só um humano faz (chaves, contas, credenciais). | Nunca embutir segredo no script; o script lê de arquivo local do owner. |
| `setup-matt-pocock-skills` | **Muda ambiente.** Configura tracker, labels e layout de docs. | Escreve em `AGENTS.md`/`CLAUDE.md` e pode criar labels: executar só com aprovação (seção 5). |

### Productivity (7)

| Skill | Uso no GestiaPH | Guardrail |
| --- | --- | --- |
| `grilling` | **Usar** como `grill-me`, quando o modelo puder acionar sozinho. | Mesmo guardrail de `grill-me`. |
| `to-questionnaire` | **Usar.** Transformar decisões `D-n` em questionário para CEO, CFO, COO ou asesor responderem. | Perguntas jurídicas vão ao asesor e ficam `[PENDENTE-ASESOR]`; não responder pelo asesor. |
| `handoff` | **Usar** para passar a conversa a outro agente. | Não incluir segredos nem dados pessoais. |
| `teach` | **Usar** para onboarding de quem entra no projeto. | Conteúdo ao usuário final em es-CO. |
| `wait-what` | **Usar** quando uma resposta não ficou clara. | — |
| `writing-for-agents` | **Usar** ao editar `AGENTS.md`, skills ou docs de agentes. | `AGENTS.md` só muda com pedido; manter as regras de idioma e de gates. |

### Misc (4)

| Skill | Uso no GestiaPH | Guardrail |
| --- | --- | --- |
| `git-guardrails-claude-code` | **Muda ambiente.** Hook que bloqueia `git push`, `reset --hard`, `clean -f`, `branch -D`, `checkout .`. | Bloqueia **todo** `git push`, inclusive o fluxo normal de PR. Escolher escopo (projeto ou global) e decidir se push passa a ser manual. |
| `setup-pre-commit` | **Muda ambiente.** Husky, lint-staged e Prettier. | O repositório não usa Husky nem Prettier; o gate é `bun run verify`. Adotar pede ADR e pode reformatar o código inteiro. Não aplicar por padrão. |
| `migrate-to-shoehorn` | **Não aplica agora.** Troca `as` por `@total-typescript/shoehorn` em testes. | Nova dependência exige linha em [stack-catalog.md](../engineering/stack-catalog.md) e doc oficial antes. |
| `scaffold-exercises` | **Não aplica.** Estrutura de exercícios didáticos; o produto não tem esse conteúdo. | — |

### In-progress (7)

Skills marcadas pelo autor do plugin como em desenvolvimento: podem mudar entre versões.

| Skill | Uso no GestiaPH | Guardrail |
| --- | --- | --- |
| `chief-of-staff` | **Adaptar.** Meta longa com subagentes. | Para workers do programa CEO usar Orca (`skill://orchestration`, [agent-orchestration-orca.md](agent-orchestration-orca.md)). Não misturar os dois no mesmo trabalho. |
| `claude-handoff` | **Usar** para passar trabalho a um agente em segundo plano. | Mesmo guardrail de `handoff`. |
| `loop-me` | **Usar** para desenhar workflows recorrentes (ex.: revisão semanal de gates). | O resultado é spec, não automação ligada. |
| `setup-ts-deep-modules` | **Muda ambiente.** dependency-cruiser para módulos profundos em TypeScript. | Nova dependência: [stack-catalog.md](../engineering/stack-catalog.md) primeiro; checar impacto no `bun run verify`. |
| `writing-fragments` | **Não aplica** ao núcleo do produto. Útil para texto editorial (blog, GTM). | Copy ao cliente em es-CO, sem promessa de plazo legal ([matriz PQRS](../product/matriz-pqrs-tipos-plazos.md)). |
| `writing-beats` | **Não aplica** ao núcleo do produto (texto editorial). | Idem. |
| `writing-shape` | **Não aplica** ao núcleo do produto (texto editorial). | Idem. |

## 4. Fluxos recomendados

### 4.1 Destravar um módulo (hoje: nenhum está `pronto`)

1. `to-questionnaire` com as decisões `D-n` da spec → CEO, CPO, CFO, COO ou asesor.
2. `grill-with-docs` para as que o owner quiser decidir em conversa; ADR em `docs/architecture/adr/`.
3. Registrar cada resposta na spec do módulo com data e dono; conferir se zerou o que bloqueia `pronto`.
4. `bun run docs:check`.

### 4.2 Implementar um módulo `pronto`

1. `to-tickets` → fatias verticais; confirmar com o owner antes de criar issues.
2. `implement` (que chama `tdd` e `code-review`), numa branch própria, com teste de isolamento de tenant em Postgres real.
3. Migration: escrita à mão se necessário (as `0003`–`0016` não têm snapshot; `drizzle-kit generate` diffa contra snapshot antigo). Conferir numeração e `when` contra `origin/main` antes de abrir PR.
4. `pr`, com o template do repositório. Merge só com CI verde e pedido do owner.

### 4.3 Bug ou regressão

`diagnosing-bugs` → teste que falha pelo motivo certo (`tdd`) → correção mínima → `code-review`.

## 5. Aprovações do owner (só para mudança de ambiente)

Usar as skills não precisa de aprovação (seção 0). Estas decisões cobrem apenas o que altera configuração compartilhada:

| # | Decisão | Impacto |
| --- | --- | --- |
| 1 | Rodar `setup-matt-pocock-skills`? | Escreve seção em `AGENTS.md`/`CLAUDE.md`, define tracker (GitHub: há issues e labels como `gate`, `adr`, `epic`, `legal`, `area:*`) e pode criar as labels de triagem. |
| 2 | Mapa de labels de triagem (pré-requisito de `triage`, `to-tickets` e `to-spec`) | As cinco da skill (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`) só existem em parte (`wontfix`). `ready-for-agent` = spec do módulo `pronto`. |
| 3 | Instalar `git-guardrails-claude-code`? | Bloqueia push; ver tabela. |
| 4 | Adotar `setup-pre-commit` / `setup-ts-deep-modules`? | Exige ADR e linha no `stack-catalog.md`. |
| 5 | Corrigir `pull_request_template.md` (`npm run verify` → `bun run verify`) e incorporar *Evidence* e *Merge Danger* | `.github/` é de responsabilidade do CODEOWNERS (mantenedor). |

## 6. Verificação

- Listar as skills instaladas: `claude plugin list` e os `SKILL.md` em `~/.claude/plugins/cache/claude-plugins-official/mattpocock-skills/`.
- Skills com `disable-model-invocation` só rodam quando chamadas com `/nome`.
- O plugin está no escopo **user** (vale para todos os projetos da máquina). Remover: `claude plugin uninstall mattpocock-skills@claude-plugins-official`.
- As skills só aparecem em sessão nova depois da instalação.
- Se a versão do plugin mudar, reconferir este mapa; as de `in-progress` são as mais instáveis.
