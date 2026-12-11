# CLAUDE.md

Regras de trabalho para agentes Claude neste repositório. Detalhe em [AGENTS.md](AGENTS.md) e [.claude/agents/README.md](.claude/agents/README.md).

## Modelos e roteamento

- Workers e especialistas chamam modelos por `scripts/ai/route.sh <critical|leader|worker|review> <prompt-file|->` (ADR-052).
- Nunca chamar `omp` nem `codex` direto nas tarefas. Esses comandos ficam para o próprio roteador.
- Só usar o subagente Claude quando o roteador sair com código 75 (nenhum provedor abaixo da margem) ou com código 1 (todas as lanes falharam).
- Credenciais (chaves OpenAI, NVIDIA, tokens do `omp`) nunca vão para o repositório, para prompts ou para logs.

## Plugin Codex (openai-codex)

- O plugin `codex@openai-codex` está habilitado no projeto em `.claude/settings.json`. Ele dá `/codex:review`, `/codex:adversarial-review` e `/codex:rescue` dentro do Claude Code.
- Ele usa o `codex` CLI local e o login de quem roda a sessão. Não há chave no repositório.
- Não ligar o gate de revisão no stop (`/codex:setup --enable-review-gate`) sem acompanhar a sessão. Ele pode esgotar a cota.
- Não rodar `--help` no `codex-companion.mjs task`. O script trata `--help` como prompt e dispara uma tarefa real no Codex, que consome cota.

Leia [AGENTS.md](AGENTS.md): é a fonte das regras do repositório (gates, idiomas, versões, seed de demonstração).

Regra de seed: todo PR de módulo atualiza o seed do seu módulo em `apps/api/src/db/seed/modules/` e registra etapas novas em `seed/index.ts`. Dados de demonstração em español (Colombia), IDs estáveis, sem credenciais no código.
