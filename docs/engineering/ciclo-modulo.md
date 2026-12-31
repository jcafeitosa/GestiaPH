# Ciclo de vida de módulo e de recurso

Estado: **proposto**, aguardando confirmação do CTO para virar obrigatório. Escrito em 2026-12-17 a partir de `scratchpad/padrao-ciclo-modulo.md`.

Base: práticas públicas de engenharia do Google (design docs, revisão por donos, lançamento com checklist, postmortem sem culpa).

Fontes:
- Henderson, "Software Engineering at Google": https://web.eecs.umich.edu/~weimerw/2022-481W/readings/henderson-google.pdf
- SRE book, lançamentos confiáveis: https://sre.google/sre-book/reliable-product-launches/
- SRE book, cultura de postmortem: https://sre.google/sre-book/postmortem-culture/
- Google Cloud, abordagem a mudanças: https://docs.cloud.google.com/docs/cloud-approach-to-change
- Resumo de Addy Osmani: https://addyo.substack.com/p/applied-software-engineering-at-google

## Estágios e portões

Cada estágio tem uma saída verificável (gate). Não se pula estágio.

| # | Estágio | Entrada | Saída (gate verificável) | Já existe no repo |
|---|---|---|---|---|
| 0 | Problema | problema, usuário, métrica de sucesso | PBR com champion e adversária; matriz de partes completa | sim: [PBR](../templates/pbr.md), matriz de partes (AGENTS.md) |
| 1 | Desenho | estágio 0 aprovado | design doc: contexto, alternativas com trade-off, decisão (ADR), riscos, plano de teste, rollout e rollback; aprovação dos donos das áreas tocadas | parcial: `docs/desenhos/`, ADRs; falta template de design doc |
| 2 | Planejamento | desenho aprovado | recursos e funcionalidades com ID estável (US/RN/T), critério de aceite com comando de verificação, dependências; zero decisão bloqueante aberta | sim: [template de módulo](../templates/modulo-spec.md) |
| 3 | Construção | planejamento aprovado | testes primeiro; code review do dono; QA; segurança; crítico; tudo verde no head | sim: AGENTS.md, [carta do time](../time/README.md), workflow de entrega |
| 4 | Lançamento | construção aprovada | checklist de lançamento: capacidade, observabilidade, flag ou rollout por etapa, rollback testado, runbook, on-call | parcial: [runbook de deploy, rollback e DR](../ops/runbook-deploy-rollback-dr.md); falta checklist padrão |
| 5 | Operação | em produção | SLO e métrica acompanhados; incidentes com postmortem sem culpa; ações como tarefa rastreada | parcial: [matriz de SLA](../ops/matriz-sla-canonica.md); falta template de postmortem |
| 6 | Encerramento | módulo estável | doc viva atualizada no mesmo PR; ADR registrado; revisão do ciclo | sim: AGENTS.md, docs de agente |

## Skills por estágio

As skills são as de `~/.agents/skills`. Cada etapa do desenvolvimento segue a skill indicada.

| Estágio | Skill principal | Complementares |
|---|---|---|
| 0 Problema | `product-management:brainstorm` | `idea-refine` |
| 1 Desenho | `spec-driven-development` | `documentation-and-adrs` |
| 2 Planejamento | `planning-and-task-breakdown` | `spec-driven-development` |
| 3 Construção | `test-driven-development` | `incremental-implementation`, `code-review-and-quality`, `security-and-hardening` |
| 4 Lançamento | `shipping-and-launch` | `engineering:deploy-checklist` |
| 5 Operação | `observability-and-instrumentation` | `debugging-and-error-recovery`, `engineering:incident-response` |
| 6 Encerramento | `documentation-and-adrs` | detecção de documentação desatualizada (mesma skill) |

## Regras transversais

- **Problema primeiro:** todo recurso nasce de um problema com evidência (log, incidente, cliente, decisão). Sem problema, sem recurso.
- **Dono decide:** mudança em área de outro dono passa pelo dono antes do código.
- **Decisão de negócio, jurídica ou de CEO:** vira `D-<n>` com dono e estado. A build não é liberada com `D-<n>` bloqueante.
- **Verificável por comando:** toda entrega tem critério verificado por comando. "Parece certo" não é critério.
- **Documentação:** segue o padrão agente→agente do AGENTS.md (frontmatter, tabela com ID, critério com comando).
- **Crítico em todas as fases:** o crítico participa do desenho, da construção e da validação, não só do fim.

## Lacunas para adotar o padrão

1. Template de design doc (estágio 1), em formato agente→agente.
2. Checklist de lançamento padrão (estágio 4), derivado do runbook existente.
3. Template de postmortem sem culpa com ações rastreadas (estágio 5).
4. Vincular cada ação de postmortem a uma tarefa no dashi-taskboard.

## Decisões pendentes do CTO

- Confirmar o padrão acima ou ajustar as etapas.
- Confirmar se os três templates faltantes entram agora ou depois.
