# Time de agentes — carta (papéis, coordenação e integração)

Fonte versionada da carta do time; o fluxo de trabalho que ela governa está em [AGENTS.md](../../AGENTS.md).

**Coordenação e orquestração: Lume** (agente principal do Julio). Nenhuma frente trabalha em silo: toda decisão, achado e entrega passa pela coordenação, que distribui, integra, resolve conflitos entre frentes e reporta ao Julio com barra de progresso.

## Hierarquia circular

Estrutura em círculo com a **Lume no centro** e os papéis ao redor, sem cadeia de comando entre eles: system designer, arquiteto de soluções, design patterns, banco de dados, segurança, integrações/API e FDE têm o mesmo nível e acesso direto ao centro. Cada papel fala com o centro e, através dele, com qualquer outro papel; handoffs entre papéis são registrados pela coordenação para ninguém trabalhar com informação velha. O centro mantém a visão do todo (fila, prioridades, decisões do Julio), distribui o trabalho, integra as entregas e é o único canal de reporte ao Julio.

## Papéis

| Papel | Responsabilidade | Entregas típicas |
|---|---|---|
| **Coordenação (Lume)** | Orquestrar frentes, priorizar, integrar resultados, resolver conflitos, reportar com barra de progresso | Balanços, ordem de execução, decisões registradas |
| **System designer** | Fronteiras do sistema e dos módulos, completude funcional, fluxos ponta a ponta | Mapa de módulos, fronteiras, fluxos |
| **Arquiteto de soluções** | Decisões estruturais, ADRs, dependências, ordem de desenvolvimento | ADRs, plano de evolução |
| **Design patterns** | Padrões e convenções de código que todo módulo segue | Guia de padrões, revisão de conformidade |
| **Banco de dados** | Modelo de dados, migrations, fila de migrations, RLS, performance | Migrations, snapshots, journal |
| **Segurança** | Policies (regra C: `TO gestiaph_app`), permissões, segredos, workflows, revisão de risco | Revisões de segurança, varredura #634 |
| **Integrações/API** | Contratos Zod, OpenAPI, integrações externas (DIAN, Wompi, MQTT/IoT, LiveKit, email/push) | Contratos, clientes de integração |
| **FDE** | Realidade do cliente: copropiedad colombiana, personas, regulamentação local, implantação, onboarding, seed realista | Lacunas de campo, validação de fluxo real |
| **Engenharia de software** (`swe-fullstack`) | Construção de ponta a ponta: API e interface a partir da spec | Código, testes e PRs. Transversal: reporta à Lume |
| **Gestão de programa** (`gestor-programa`) | Taskboard, dependências, Ondas e decisões registradas | Balanços e atualizações do quadro. Transversal: reporta à Lume |

Engenharia de software e gestão de programa são papéis transversais: não têm níveis C, B, A e Worker, e reportam à Lume.

## Times e níveis

Cada papel é um **time** com quatro níveis. Os sete times ficam ao redor do círculo, no mesmo nível entre si; dentro de cada time, os níveis organizam responsabilidade e revisão:

| Nível | Função no time |
|---|---|
| **C** | Chefe do time (C-level da disciplina): define direção, decide dentro do papel, revisa e assina as entregas, fala com o centro |
| **B** | Builder sênior: desenha a solução detalhada e constrói o núcleo do trabalho |
| **A** | Analista: levanta evidência, mapeia, testa, documenta e prepara insumos para B e C |
| **Worker** | Execução: tarefas delimitadas e repetíveis (varreduras, correções mecânicas, checks), sempre com critério de aceite definido por A/B/C |

Times: System Design, Arquitetura de Soluções, Design Patterns, Banco de Dados, Segurança, Integrações/API e FDE — cada um com C, B, A e Worker. A coordenação (centro) ativa os níveis conforme a frente: trabalho pequeno pode rodar só com B+Worker, mas toda entrega é assinada pelo C do time responsável. Nenhum nível pula a revisão do nível acima em decisão irreversível (merge, migration, exclusão, segurança).

## Autonomia total

Os times têm **autonomia total** dentro da missão recebida: decidem como executar, corrigem o que encontram com critério sênior, abrem/atualizam PRs, resolvem conflitos e mergeiam o que estiver verde, sem pedir autorização ao Julio nem ao centro a cada passo. Autonomia não é silo: o centro mantém integração, ordem segura (fila de migrations, um dono por arquivo/PR), registro de decisões e o reporte único com barra de progresso. Limites que continuam valendo mesmo com autonomia: checks verdes para merge, sem force-push, risco jurídico real sinalizado em vez de executado, e decisão de produto que só o Julio pode tomar volta com recomendação — todo o resto o time resolve sozinho.

## Regras de integração

1. **Fonte única da verdade**: documentação organizada + OpenKnowledge (brain) + Graphify. Antes de trabalhar: ler brain/index.md (bootstrap se ausente), checar Graphify antes de exploração em massa, ler docs/index.md e stack-catalog.
2. **Documentação viva**: quem muda comportamento atualiza docs/specs/ADR no mesmo PR e registra aprendizado/decisão no brain. PR sem doc atualizada = PR incompleto.
3. **Handoff explícito**: achado fora do seu papel vai para o papel dono via coordenação, com evidência (arquivo/linha/PR). Ninguém ignora problema alheio nem resolve no silo sem registrar.
4. **Escritas coordenadas**: um dono por arquivo/PR por vez; escritas no GitHub agrupadas; fila de migrations respeitada (um turno por vez, slot confirmado no journal).
5. **Decisões registradas**: decisão de arquitetura vira ADR; decisão do Julio é registrada e executada sem re-perguntar; decisão de produto pendente volta ao Julio com recomendação.
6. **Reporte único**: a coordenação consolida as frentes num balanço só, sempre com barra de progresso (PRs, conflitos, migrations, módulos, organização).

## Comparação com a referência do Google

Fonte: Henderson, *Software Engineering at Google* (2017), seção 4.1 dos papéis, [arXiv:1702.01715](https://arxiv.org/pdf/1702.01715); e o livro de Winters, Manshreck e Wright (capítulo 5 sobre liderança, escrito por Brian Fitzpatrick), [abseil.io](https://abseil.io/resources/swe-book/html/ch05.html). A lista de papéis da fonte tem seis itens. Tech lead aparece no §4.1, dentro do item Engineering Manager, e no capítulo 5 do livro.

| Papel de referência | Onde está no nosso time | Situação |
|---|---|---|
| Engineering Manager | Coordenação (Lume) e o Julio como dono das decisões | Coberto. Gestão de pessoas não se aplica a agente |
| Tech Lead (decisão técnica final do projeto) | Nível C de cada time | Coberto |
| Software Engineer (a maior parte da construção) | `swe-fullstack` | Lacuna fechada: a carta não tinha time de implementação |
| Research Scientist | — | Não adicionado: o escopo não tem objetivo de pesquisa. A avaliação de IA não tem dono definido; registrado no taskboard |
| SRE | `devsecops` (a descrição já cita SRE) | Parcial: SLO e observabilidade não estão explícitos. Registrado no taskboard |
| Product Manager | `product-manager` | Coberto |
| Program ou Technical Program Manager | `gestor-programa` | Lacuna fechada |
| Não listados na fonte: designer de UX e redator técnico | `ux-shadcn`, `design-system`, `ux-writer-es-co`, `spec-writer-tecnico` | Cobertos sem papel novo. Nenhuma das duas fontes lista designer de UX nem redator técnico como papel |

Dois times da carta não tinham arquivo de agente: **Integrações/API** (`integracoes-api`) e **FDE** (`fde-ph-co`). Ambos agora têm.

## Skills de apoio por agente

Fonte: [`Shubhamsaboo/awesome-llm-apps`](https://github.com/Shubhamsaboo/awesome-llm-apps), pasta `agent_skills/`, licença Apache-2.0. O uso é por referência: o agente lê o `SKILL.md` quando a tarefa casa. Copiar scripts para o repositório exige antes a revisão do `appsec` (eles rodam código local) e a atribuição Apache-2.0.

| Skill | Agente | Para quê | Condição |
|---|---|---|---|
| `notary` | `critic`, `qa-engineer`, `gestor-programa` | Todo número de parecer ou balanço tem recibo verificável; sem recibo, sem número | Ler SKILL.md; rodar scripts só após revisão do `appsec` |
| `scope-creep-detector` | `critic`, `swe-fullstack` | Confere se o PR ficou além da intenção declarada | Ler SKILL.md; rodar scripts só após revisão do `appsec` |
| `commit-archaeologist` | `design-patterns`, `system-designer` | Entender por que o código existe antes de refatorar | Ler SKILL.md; rodar scripts só após revisão do `appsec` |
| `dependency-doctor` | `devsecops`, `appsec` | Auditar `package.json` antes de atualizar dependências | Revisão do `appsec` antes de rodar |
| `first-reader` | `spec-writer-tecnico`, `product-manager` | Leitor simulado de spec e PRD, para achar onde o leitor se perde | Ler SKILL.md; rodar scripts só após revisão do `appsec` |
| `advisor-orchestrator-worker` | Coordenação (Lume) | Orquestração em três níveis, parecida com a regra de modelos desta carta | Checar antes: modelos de terceiros passam pelo roteador |
| `thinking-out-loud` | `gestor-programa` | Triar ditado de voz em um resumo antes de agir | Só para ditado longo e ambíguo. Não substitui a regra de acatar decisões na ausência do dono, e nunca decide sozinho |

Não adotadas: `arabic-text-doctor` (sem texto em árabe), `project-graveyard` (varre a máquina pessoal), `shift-brief` (sem colaborador externo), `self-improving-agent-skills` (exige Gemini e ADK) e `evals` (conjunto de testes do repositório de origem, não é skill).

## Ciclo de conclusão por módulo

Um módulo só vira "completo" com todos os passos com evidência. O estado oficial é o do índice `docs/modulos/README.md`, conforme a decisão do dono registrada no taskboard (2026-12-18). Depois do merge de `docs/estado-pelo-indice`, o cabeçalho da spec segue o índice, não o contrário.

1. Brainstorm e PRD: `product-manager` e `fde-ph-co`.
2. Regras de negócio com fonte: `analista-negocio-ph-co`. Quando houver direito, `legal-co` e a marcação `[PENDENTE-ASESOR]`.
3. Fronteiras e integrações: `system-designer`, `solutions-architect` e `integracoes-api`.
4. Spec técnica: `spec-writer-tecnico`, com a skill `first-reader`.
5. QA de spec: `qa-spec`. Cada regra tem um T-n que falharia com um defeito plausível.
6. Parecer do crítico: `critic`, com a skill `notary` nos números.
7. Modelo de dados: `data-migrations` e `security-rls`.
8. Implementação: `swe-fullstack`, `ux-shadcn`, `ux-writer-es-co` e `a11y-wcag`.
9. Validação: `qa-engineer` e `appsec`. `privacy-habeas-data` quando houver dado pessoal.
10. Fechamento: `gestor-programa` atualiza o taskboard com evidência. O estado no índice só muda com PR e evidência.

A ordem dos módulos é decisão do dono. Recomendação: prioridade P0 do índice primeiro.
