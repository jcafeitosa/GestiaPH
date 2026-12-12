# Skills de terceiros (mattpocock/skills)

Origem: https://github.com/mattpocock/skills, commit `de544d8`, licença MIT (Copyright (c) 2026 Matt Pocock). Texto da licença em `THIRD_PARTY_MATTPOCOCK_LICENSE`.

Versionadas as skills usadas pelos subagentes de `.claude/agents/`: tdd, diagnosing-bugs, to-spec, implement, to-tickets, codebase-design, code-review, pr, domain-modeling, improve-codebase-architecture.

Não copiados: `agents/openai.yaml` (específico do Codex) e o script de exemplo de diagnosing-bugs.

Configuração esperada: as skills de issue e documentação (`to-spec`, `to-tickets`, `domain-modeling`) referenciam `docs/agents/` e a configuração de tracker. Enquanto esse diretório não existir no repo, usar os arquivos de `docs/specs/` e `docs/programa/` como tracker local.
