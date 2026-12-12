# Estratégia de QA do programa (2026-12-10)

Dono: líder de QA (thread "Liderar QA de ponta a ponta"). Reporta ao CEO e trabalha com CTO e CPO.
Estado: proposta para revisão do CEO. Nada aqui bloqueia merge ainda; os gates entram em CI por PR pequeno.

## 1. Linha de base medida na main

| Área | O que existe hoje | Lacuna |
|---|---|---|
| API (`apps/api`) | ~190 arquivos `*.test.ts`; `bun test` no job "API tests" e "Tenant RLS (Postgres)"; 695 pass na linha de base do qa-engineer | Sem cobertura medida nem limiar mínimo por módulo |
| RLS / tenant | `rls-inventory.test.ts`, job Postgres com dono não superusuário, job MQTT cross-tenant com Mosquitto TLS | Teste cross-tenant ainda não é obrigatório por módulo (só por gate) |
| Contratos (`packages/contracts`) | Job "Contracts tests" | Sem teste de contrato entre módulos e rotas da API |
| Web (`apps/web`) | 3 arquivos de teste (`nav.test.ts`, `guest-wifi.test.ts`, `safe-next.test.ts`) | **Nenhum deles roda na CI.** O job web só faz `typecheck` |
| E2E | Nenhum Playwright no repositório | Login único com redirecionamento por papel não tem teste de jornada |
| Acessibilidade | Nenhuma ferramenta (axe, WCAG) | Requisito WCAG AA sem verificação automática |
| Regressão visual | Nenhuma | Dashboards shadcn dark/light/system sem baseline |
| Performance e carga | Nenhuma | Sem orçamento de performance para o SPA nem para a API |
| Relatório de qualidade | Nenhum | Sem relatório por release |

## 2. Pirâmide e cobertura mínima

- Unitário (`bun test`): regra de negócio, casos de uso, validadores. Meta: cobertura de linhas medida com `bun test --coverage` em cada módulo tocado, sem queda em relação à main. Limiar inicial a definir pelo CEO com a linha de base medida.
- Integração com Postgres real: rotas Elysia contra banco com RLS ativo. Obrigatória para todo módulo que cria ou altera tabela de tenant.
- Cross-tenant: obrigatório por módulo com tabela de tenant. Prova que dados de A não são lidos nem gravados sob B, em rota e em tabela (WITH CHECK incluído).
- Contrato: `packages/contracts` valida que o que o web e o agent consomem bate com a API. Cada mudança de contrato exige teste.
- E2E (Playwright): uma suíte por jornada e por ator. Roda no CI em PRs que tocam `apps/web`, `apps/api` ou rotas.
- Visual: captura dos dashboards em dark, light e system, em 390, 768, 1024 e 1440 px. Diferença acima do limiar derruba o PR.
- Acessibilidade: axe em cada rota E2E, WCAG 2.1 AA. Violação `serious` ou `critical` bloqueia.
- Performance: Lighthouse CI nas páginas públicas e nos dashboards; carga leve de API antes de release.

## 3. Gates de CI propostos (ordem de entrega)

1. **Web tests no CI**: adicionar `bun test apps/web` ao job web. Pequeno, sem infra nova. Primeiro PR de QA.
2. **Cobertura reportada** por pacote, sem limiar bloqueante ainda.
3. **Playwright com login único**: jornadas de entrada, redirecionamento por papel (`/entrar`, `/admin`, `/plataforma`) e logout. Trace desligado por padrão; ligado só em falha.
4. **Axe nas rotas E2E**: falha em `serious` e `critical`.
5. **Regressão visual** dos dashboards dark e light.
6. **Lighthouse CI** nas páginas públicas.
7. **Limiar de cobertura** por módulo, depois que a linha de base estiver medida.

## 4. Critérios de merge para PRs de módulo (F2–F8)

Além dos critérios do `qa-engineer` (`.claude/agents/qa-engineer.md`):

- Testes de integração com Postgres real verdes, com RLS ativo.
- Teste cross-tenant presente para cada tabela nova de tenant.
- Pelo menos uma jornada E2E ou teste de contrato para a rota nova.
- Axe sem `serious` ou `critical` nas telas novas ou alteradas.
- Regressão visual atualizada quando a tela muda de forma intencional.
- Parecer do QA no corpo do PR, com comando exato que reproduz qualquer falha.

## 5. Integração entre módulos

Cada frente (F2 a F8) lista as integrações com os outros módulos no próprio desenho. O QA mantém uma matriz de integração com um teste por aresta: evento publicado por um módulo e consumido por outro, com cenário feliz e cenário de tenant errado. A matriz começa vazia e cresce com cada PR.

## 6. Relatório de qualidade por release

Gerado no CI e anexado à release: testes por suíte, cobertura por pacote, violações de acessibilidade, diferenças visuais aceitas, resultados de performance e lista de lacunas abertas com dono.

## 7. Fora deste documento

- Revisão de arquitetura: system-designer, solutions-architect, design-patterns.
- Segurança e RLS como gate: security-rls. QA apenas executa e prova os testes.
- Decisões de produto que mudam critério de aceite: CPO e CEO.
