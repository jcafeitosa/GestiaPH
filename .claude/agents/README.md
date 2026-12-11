
## Colaboração entre agentes

Os críticos (`critic`, `security-rls`, `qa-engineer`, `design-patterns`) participam de cada módulo desde o desenho até a validação, não só no fim. Cada PR de módulo traz o parecer do `critic` e do `qa-engineer` no corpo.

## Regra de modelos e delegação

- Líderes (CTO, CMO e líderes de frente) não executam sozinhos: colocam workers e especialistas para trabalhar em paralelo como subagentes.
- Workers e especialistas usam sempre o modelo `haiku` (Haiku 5.5).
- Revisões (arquitetura, segurança, QA, crítica) usam `sonnet` (Sonnet 5.5).
- Subagentes de revisão são somente leitura e escrevem o relatório fora do repositório; o líder consolida e publica via PR.
