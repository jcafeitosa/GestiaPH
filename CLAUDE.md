# CLAUDE.md

Regras de trabalho para agentes Claude neste repositório. Detalhe em [AGENTS.md](AGENTS.md) e [.claude/agents/README.md](.claude/agents/README.md).

## Modelos e roteamento

- Workers e especialistas chamam modelos por `scripts/ai/route.sh <critical|leader|worker|review> <prompt-file|->` (ADR-052).
- Nunca chamar `omp` nem `codex` direto nas tarefas. Esses comandos ficam para o próprio roteador.
- Só usar o subagente Claude quando o roteador sair com código 75 (nenhum provedor abaixo da margem) ou com código 1 (todas as lanes falharam).
- Credenciais (chaves OpenAI, NVIDIA, tokens do `omp`) nunca vão para o repositório, para prompts ou para logs.
