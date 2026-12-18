# Skills de terceiros (mattpocock/skills)

Origem: https://github.com/mattpocock/skills, commit `de544d8`, licença MIT (Copyright (c) 2026 Matt Pocock). Texto da licença em `THIRD_PARTY_MATTPOCOCK_LICENSE`.

Versionadas as skills usadas pelos subagentes de `.claude/agents/`: tdd, diagnosing-bugs, to-spec, implement, to-tickets, codebase-design, code-review, pr, domain-modeling, improve-codebase-architecture.

Não copiados: `agents/openai.yaml` (específico do Codex) e o script de exemplo de diagnosing-bugs.

Configuração esperada: as skills de issue e documentação (`to-spec`, `to-tickets`, `domain-modeling`) referenciam `docs/agents/` e a configuração de tracker. Enquanto esse diretório não existir no repo, usar os arquivos de `docs/specs/` e `docs/programa/` como tracker local.

# Skills de terceiros (awesome-llm-apps)

Origem: https://github.com/Shubhamsaboo/awesome-llm-apps, commit `6930837`, pasta `agent_skills/dependency-doctor/`, licença Apache-2.0. Texto da licença em `THIRD_PARTY_AWESOME_LLM_APPS_LICENSE`. Nenhum arquivo foi alterado em relação ao original.

Adotada: `dependency-doctor`, por veredito do crítico em 2026-12-18 (workflow `wf_65de06c8-2de`), com as condições de uso abaixo.

- Python 3.11 ou mais novo (testado com 3.12).
- `--online` só com aprovação explícita do dono, porque envia ao pypi.org o nome de cada pacote Python com versão exata fixada (a versão não é enviada; a comparação é local).
- Não é auditoria de CVE nem inventário de supply chain.
- Entrada: requirements.txt, pyproject.toml e package.json. Qualquer arquivo .txt é lido como requirements (dep_doctor.py:201 não confere o nome); um .txt de prosa sai com exit 0 e zero achados. Não passe .txt que não seja requirements.
- Python 3.9 falha no parse de pyproject com mensagem enganosa (exit 2); correção pendente, cópia mantida idêntica ao upstream.
- O exemplo pathlib do SKILL.md não é reproduzível; correção pendente, fora da cópia.
- Os evals comportamentais (evals.json) e trigger-cases.json não foram executados.
