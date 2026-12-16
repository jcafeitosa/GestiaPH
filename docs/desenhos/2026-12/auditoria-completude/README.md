# Auditoria de completude dos módulos — critério de 13 camadas

**Status:** criado por proposta da auditoria externa (ChatGPT, 16/12/2026, seção 'Propostas'). Não é documento mestre novo; atualiza o que já existe.
**Dono:** PM, com parecer do Crítico.
**Origem da proposta:** auditoria externa triou como item L (critério único de "módulo completo": 13 camadas: spec, banco, RLS, API, contrato Zod, front por perfil, integrações reais, eventos, notificações, auditoria, seed, testes unit/integração/segurança/E2E, docs).
**Espera-se:** PR que proponha o que falta, com parecer do Crítico. Nenhuma linha escrita no repo ainda.

## 1. Critério das 13 camadas (proposta da auditoria externa)

Cada camada é um requisito para considerar um módulo "completo":

| # | Camada | O que exige | Fonte da proposta |
|---|---|---|---|
| 1 | spec | Spec `pronto` (sem `TBD`, sem decisões pendentes bloqueantes, debate de 15 papéis registrado) | `docs/specs/modulos/README.md` §estados e §11 |
| 2 | banco | Migração real no journal com slot confirmado, tabelas com chaves de tenant e `country_code` onde houver jurisdição | `docs/specs/modulos/README.md` §5; fila-migrations |
| 3 | RLS | `TO gestiaph_app` (não `TO public`), policies efetivas em `pg_policies`, cross-tenant test vermelho→verde | Regra C: `0144_rf161_167_security_rls.sql:2`; `0152_retention_policy_gate.sql:4` |
| 4 | API | Rotas `/v1/` com método, corpo de entrada, resposta, erros (HTTP + código), `Idempotency-Key` em escrita financeira/pagamento | `docs/specs/modulos/README.md` §6 |
| 5 | contrato Zod | Contrato Zod em `packages/contracts/src/` antes da rota | `docs/specs/modulos/README.md` §6 e taxonomias |
| 6 | front por perfil | Tela por papel no `apps/web/src/features/`, com controle de acesso por persona | `docs/specs/modulos/README.md` taxonomias |
| 7 | integrações reais | Integração real (não mock/fixture) com serviço externo ou outro módulo | `docs/specs/modulos/README.md` §9 |
| 8 | eventos | Evento nomeado no tópico, produtor, consumidores, payload mínimo, entrega outbox ou MQTT | `docs/specs/modulos/README.md` §7 |
| 9 | notificações | Registro de entrega/leitura, preferências e opt-in por finalidade, fallback | M74 spec |
| 10 | auditoria | Log de ações por entidade, sem PII, retenção conforme jurisdição | `docs/specs/modulos/README.md` §8 |
| 11 | seed | Seed demo idempotente, coerente entre módulos, es-CO, sem telefone/CPF real | `docs/demo/seed-y-usuarios.md` |
| 12 | testes | `T-<n>` mapeados a `US-`/`RN-`; cada teste falha com defeito plausível de consumidor; unit/integração/segurança/E2E | `docs/specs/modulos/README.md` §10 |
| 13 | docs | Spec + PRD + docs atualizadas no mesmo PR | fluxo SDD+TDD |

## 2. Comparação com o padrão `docs/specs/modulos/README.md`

O padrão exige seções 1–15 (ver `docs/specs/modulos/README.md`):

| Seção | Camada(s) da auditoria | Coberto? | Observação |
|---|---|---|---|
| 1 Escopo | 1 (spec) | Sim | TODAS as specs têm §1 Escopo |
| 2 Bloqueios | 1 (spec), 2 (banco) | Parcial | Sem link para `decisoes-autonomas.md` canônico |
| 3 Atores, permissões, matriz de partes | 1 (spec), 6 (front) | Sim | Todas as specs têm §3 |
| 4 Histórias e regras de negócio | 1 (spec), 4 (API) | Sim | Todas as specs têm §4 |
| 5 Modelo de dados | 2 (banco) | Parcial | "Só nomes planejados; evidência com path:line" — mas não exige migração no journal |
| 6 API | 4 (API) | Sim | Todas as specs têm §6 |
| 7 Eventos | 8 (eventos) | Sim | Todas as specs têm §7 |
| 8 Requisitos não funcionais | 8 (eventos), 10 (auditoria) | Parcial | Não exige `country_code` em toda entidade de jurisdição |
| 9 Estado real no repo | 2 (banco), 7 (integrações) | Sim | Todas as specs têm §9 |
| 10 Testes | 12 (testes) | Sim | Todas as specs têm §10 |
| 11 Debate e decisões | 1 (spec) | Parcial | M74 e outros com debate pendente (não `pronto`) |
| 12 Perguntas abertas | 12 (testes) | Sim | Todas as specs têm §12 |
| 13 Riscos e dependências | 1 (spec) | Sim | Todas as specs têm §13 |
| 14 Fora de escopo | 14 (fora de escopo) | Sim | Todas as specs têm §14 |
| 15 Backlog | 1 (spec) | Sim | Todas as specs têm §15 |

**O que a auditoria propõe que o padrão NÃO exige:**

| Camada | Onde falta no padrão | O que propõe |
|---|---|---|
| 2 banco | Sem exigência de slot confirmado no journal | Migração real com slot confirmado; `pg_policies` efetivas |
| 3 RLS | §9 diz RLS FORCE, mas não exige `TO gestiaph_app` nem `pg_policies` | `TO gestiaph_app`; testes cross-tenant vermelho→verde |
| 5 contrato Zod | Não exige contrato Zod antes da rota | Contrato Zod em `packages/contracts/src/` |
| 6 front por perfil | Não exige tela por papel nos `features/` | Feature por persona/shell com controle de acesso |
| 7 integrações reais | Não exige integração real (mock/fixture aceito) | Integração real, não stub |
| 9 notificações | Não é camada do padrão | Serviço de notificação (M74) |
| 10 auditoria | §8 menciona retenção, mas não exige log de ações por entidade sem PII | Log de auditoria sem PII |
| 11 seed | Não exige seed demo | Seed idempotente, es-CO, sem dados reais |
| 12 testes | Exige `T-<n>`, mas não exige cobertura por camada (unit/integ/segurança/E2E) | Cada camada de teste |
| 13 docs | Exige docs, mas não exige PRD + spec no mesmo PR | PRD + spec atualizados no mesmo PR |

## 3. O que está incompleto hoje (evidência de `docs/modulos/README.md`)

- 0 módulos completos de 78
- 39 parciais com código próprio na main · 10 só domínio/fundação · 25 planejados
- M74: parcial, 25%, P0, bloqueia M6/M65/M71/M75 — podeção 0/13 camadas no serviço de notificação (não existe como módulo; só fatia de intake)
- M5, M3, M4, M8: PRDs rascunho existem em `Shared/prd-rascunho/`, mas sem migração nem slot confirmado
- PRD-M74: não existe em `prd/` nem em `Shared/prd-rascunho/` — criado como rascunho em `Shared/prd-rascunho/PRD-M74-notificaciones.md` (este lote)

## 4. Proposta do que falta por PR

1. **Adicionar exigência de slot confirmado ao padrão de spec (seção 5)** — migração só entra com slot no journal (Banco dono).
2. **Adicionar RLS `TO gestiaph_app` como obrigatório (seção 5 ou nova seção)** — substituir `TO public` em lotes; testes cross-tenant vermelho→verde.
3. **Adicionar contrato Zod antes da rota (seção 6)** — `packages/contracts/src/` com `path:line`.
4. **Adicionar front por perfil (nova seção)** — `apps/web/src/features/` por persona com controle de acesso.
5. **Adicionar integrações reais (nova seção)** — não aceitar mock/fixture como integração.
6. **Adicionar notificações como camada (nova seção)** — registro de entrega/leitura, preferências e opt-in.
7. **Adicionar auditoria como camada (seção 8)** — log de ações por entidade sem PII.
8. **Adicionar seed demo como camada (nova seção)** — seed idempotente, es-CO, sem dados reais.
9. **Adicionar cobertura de testes por camada (seção 10)** — unit/integração/segurança/E2E.
10. **Exigir PRD + spec no mesmo PR (seção 15)** — PRD deve acompanhar spec `pronto`.

## 5. Parecer do Crítico (pendente)

O documento não está aprovado. O Crítico deve dar parecer: APROVADO, RESSALVAS ou BLOQUEADO, antes de qualquer PR que altere `docs/specs/modulos/README.md`.

## 6. Itens 5 e 6 da auditoria externa (referência)

- Item 5: assinatura eletrônica M16 retorna 501 (`modules/documents/handlers.ts:433`) — no backlog do M16/M36.
- Item 6: rotas de persistência pendente respondem 501 (`modules/domain/persistence-pending.ts:2-10`) — inventário de rotas 501 por módulo (BE).
