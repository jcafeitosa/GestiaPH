# Esteira de pré-desenvolvimento (brainstorm → spec → pronto → handoff)

Status: proposta do CPO (thread "Montar equipe de especificação dos módulos"), para revisão do CEO. Data: 2026-12-11.
Regras de escopo e estados de preparação: [docs/specs/modulos/README.md](../../../specs/modulos/README.md). Inventário e prioridade: [inventario-esteira-2026-12-11.md](inventario-esteira-2026-12-11.md).

## Objetivo

Levar cada módulo do brainstorm até uma spec completa, testável e revisada, e entregá-la à frente dona para desenvolvimento. Nada de MVP: cada módulo sai completo, em uma sequência de PRs.

## Etapas

| # | Etapa | Dono (agente) | Entrada | Saída | Gate de saída |
| --- | --- | --- | --- | --- | --- |
| 1 | Brainstorm | CPO com `product-manager` e `analista-negocio-ph-co`; CEO participa | Ideia, proposta ou módulo do catálogo | Notas do brainstorm em `docs/specs/propostas/` | Problema e atores nomeados |
| 2 | PRD | `product-manager` | Brainstorm | Seção PRD: objetivos, métricas, escopo completo, `US-<n>`, perguntas | Escopo sem "MVP" sem `D-<n>` |
| 3 | Regras de negócio e processo | `analista-negocio-ph-co` | PRD, jornadas, wireframes | `RN-<n>` com fonte, processo atual e alvo, lacunas | Toda RN com fonte ou `[PENDENTE-ASESOR]` |
| 4 | Base jurídica (se houver) | `legal-co`, `privacy-habeas-data` | RNs com decisão legal | Parecer em fonte oficial marcado `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` | Fonte oficial citada |
| 5 | Desenho e arquitetura | `system-designer`, `solutions-architect`, `design-patterns`, `data-migrations`, `security-rls` (módulos com tenant) | RNs e PRD | Fronteiras, dados, eventos, ADRs quando há decisão irreversível | ADR aceito ou decisão `D-<n>` registrada |
| 6 | Spec técnica | `spec-writer-tecnico` | Tudo acima | Arquivo `docs/specs/modulos/M<n>-<slug>.md`, 15 seções | Seções 1–15 sem `TBD` |
| 7 | Revisão de spec | `qa-spec` (sonnet) e `critic` (sonnet) | Spec | Parecer em `docs/revisao/2026-12-11-<papel>-<slug>.md` | Veredito APROVADO ou APROVADO COM RESSALVAS, ressalvas resolvidas |
| 8 | Segurança e privacidade da spec | `security-rls`, `iot-cctv-security` (se houver borda), `privacy-habeas-data`, `appsec` | Spec revisada | Achados em `docs/revisao/` | Nenhum achado bloqueante aberto |
| 9 | Acessibilidade e UX da spec | `ux-shadcn`, `ux-writer-es-co`, `a11y-wcag` (se houver tela) | Wireframes da spec | Textos es-CO, estados vazios e de erro, critérios WCAG | Telas da spec com estados completos |
| 10 | Pronto | CPO | Etapas 1–9 | Estado `pronto` na seção de preparação da spec | Checklist de Definition of Ready abaixo |
| 11 | Handoff | CPO | Spec `pronto` | Item no backlog da frente dona, aviso ao CEO | Frente aceita o backlog (IDs `<ID>-<n>`) |

Os modelos seguem a regra do projeto: workers e especialistas em `haiku`, revisões em `sonnet`. O CPO não executa o trabalho da equipe; ele planeja, prioriza, delega, cobra e reporta.

## Definition of Ready (pronto para desenvolvimento)

Um módulo está `pronto` quando todos os itens abaixo estão marcados com evidência (link ou `path:line`):

1. PRD com escopo completo e métricas, sem MVP sem `D-<n>`.
2. Todas as `US-<n>` com `RN-<n>` com fonte e `T-<n>` com defeito-alvo declarado.
3. Seções 1–15 preenchidas; `grep` por `TBD`, `a definir` e `MVP` sem `D-<n>` retorna vazio.
4. Tabelas de tenant com chave de tenant, `country_code` onde há regra de jurisdição, PII marcada, índices e unicidade de idempotência.
5. Escritas financeiras com `Idempotency-Key`; dinheiro em `amount_minor` bigint.
6. Eventos com produtor, consumidores e entrega (outbox ou MQTT).
7. Estado de evidência (`real`, `parcial`, `fixture`, `spec-only`) confere com o repo.
8. Gates `G-*` da seção 2 batem com `docs/programa/gates/decisoes-autonomas.md`.
9. Parecer do `critic` e do `qa-spec` commitado em `docs/revisao/`, sem achado bloqueante aberto.
10. Decisões `D-<n>` pendentes: cada uma marcada `[DECIDIDO-CEO 2026-12-10, revogável]` com a recomendação da spec, ou `pendente CEO` / `pendente asesor` com dono e prazo.
11. Textos de UI em es-CO revisados e rotas em espanhol.

## Gates de liberação (não bloqueiam a esteira)

A decisão do CEO de 2026-12-10 permite que módulos entrem em desenvolvimento sem o gate `pronto` completo. Os gates `G-*` continuam valendo para liberação em produção: G-TENANT (FORCE RLS, MQTT TLS, teste cross-tenant), G-PAY, G-FISC, G-LEGAL-*, G-HW-OEM e os demais do registro canônico. A esteira só marca o que falta; quem decide o que pode ir a produção é o CEO.

## Handoff às frentes

- Cada frente (F2–F8) recebe os módulos da sua área em ordem do inventário, nunca fora da ordem sem decisão do CPO.
- Antes de implementar, a frente manda ao CEO um resumo do desenho (regra de 2026-12-10).
- Migrações de banco não são reservadas na spec: entram na fila do CTO, que aloca o número (ver [migracoes-alocacao.md](../../../engineering/banco-de-dados/fila-migrations.md)).
- Mudança de spec depois do handoff vira nova versão da spec, revisada pelo `qa-spec` de novo.

## Decisões e escalonamento

- Decisão de produto ou técnica: CPO decide dentro da spec; se muda o objetivo do produto ou é irreversível, vai ao CEO com `request_decision`.
- Decisão jurídica: `legal-co` pesquisa em fonte oficial e marca `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`; Julio revisa depois.
- Nada de escrita em `apps/` nem migração nesta esteira: ela produz docs. Código é da frente.

## Cadência

- Um módulo por vez, em PRs pequenos de docs (uma spec, ou um lote de specs da mesma frente).
- Cada PR traz no corpo: estado de preparação antes e depois, pareceres e perguntas abertas.
- Ao fechar um módulo, o CPO atualiza a linha dele em [inventario-esteira-2026-12-11.md](inventario-esteira-2026-12-11.md) e avisa o CEO.
