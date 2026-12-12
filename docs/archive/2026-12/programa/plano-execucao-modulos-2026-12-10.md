---
title: Plano de execução por módulos (ondas e linha de base)
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CEO
---

# Plano de execução por módulos

Complementa o [plano de retomada](plano-retomada-2026-12-10.md). Registra a linha de base medida em 2026-12-10 e a ordem de execução dos PRs por módulo.

## 1. Linha de base medida

Medido na branch `claude/project-thread-c4ztgs`, a partir de `main` em `f49f404`:

| Verificação | Resultado |
| --- | --- |
| `bun test` da API com Postgres 16 e migrations aplicadas | 695 pass, 0 fail (702 testes, 100 arquivos) |
| `bun test` da API sem `TEST_DATABASE_URL` | falhas esperadas em suítes que consultam o banco (`TEST_URL_MISSING`); não são regressões |
| `bun run typecheck:web` | limpo |
| `bun run docs:check` | ok (435 arquivos, 60 módulos) |

Para reproduzir o banco local: criar role e database `gestiaph`, `bun run db:migrate` em `apps/api` com `DATABASE_URL`, depois `TEST_DATABASE_URL` com a mesma URL.

## 2. Divergências spec × código já corrigidas no `main`

A matriz de 2026-12-10 ([matriz-spec-codigo](matriz-spec-codigo-2026-12-10.md)) foi gerada por leitura estática. Ao conferir, parte do drift já não existe:

- M4: o rótulo "Paquetes pendientes (M4)" não está mais em `apps/web/src/locales/es-CO.ts`; a chave `parcels` diz "Paquetes pendientes".
- M1: a tabela `jurisdiction_rule` já tem RLS (`0015_rls_gap.sql`).

Portanto a matriz deve ser revalidada antes de cada PR, e não tratada como lista de tarefas.

## 3. Divergências que dependem de decisão (não corrigir sem o CEO)

| Módulo | Divergência | Por que não é correção direta |
| --- | --- | --- |
| M1 | Soma de coeficientes fixa em 100 e não lida de `jurisdiction_rule` (RN-2) | A tolerância e a regra por país são Q-2, pendentes |
| M1 | `POST /v1/onboarding/imports` responde 201 com `inserted`; a spec diz 202 com `import_id` | A própria spec se contradiz (L104 e L147) |
| M1 | Criação de versão de coeficientes não checa soma (comentário do código diz que é intencional) | Spec L102 pede 422 na criação; decidir qual vale |
| M1 | Copropietário não lê a própria unidade (403) | Spec US-4 pede; depende de papéis (Q-5) |
| M2 | Convites e rotas `/v1/platform/*` existem, mas a spec diz "ausente" | Só precisa atualizar a spec (docs) |

## 4. Ordem de execução proposta

1. **Onda 0 (agora):** esta linha de base e a revalidação da matriz; corrigir só o que já é verdade no código e está fora de decisão (atualizar specs com o estado real).
2. **Onda 1:** M1 e M2 (código e RLS já existem). Entram depois que o CEO fechar as decisões listadas na seção 3.
3. **Onda 2:** M7, M36, M44, M43, M11, M5 (têm código parcial com teste de isolamento).
4. **Onda 3:** M8, M9, M3, M4, M14, M21, M32, M33, M35 e o restante, conforme o gate de cada um.

Cada módulo entra como sequência de PRs pequenos, com unit, integração com Postgres, teste cross-tenant e `docs:check` verdes, sem feature cortada.

## 5. Bloqueios

- Só módulos `pronto` entram em desenvolvimento pela regra de especificação; hoje são 0. Ativar a exceção ou marcar a fatia pronta depende do CEO.
- 586 decisões `D-n` pendentes, das quais uma parte é jurídica e vai ao pacote do asesor (marcado como [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] quando resolvido por fonte oficial).
