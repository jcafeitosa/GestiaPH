---
status: accepted
owner: Banco de dados C + FDE C
last_updated: 2026-12-12
---

# Seed demo

Como semear os dados de demonstração e o que eles cobrem — e o que não
cobrem. Logins por persona e roteiro: `docs/demo/` (frente FDE).

## Como rodar

```bash
SEED_DEV_PASSWORD='<≥12 caracteres>' bun run --cwd apps/api seed
```

Guardas (`apps/api/src/db/seed/context.ts`, importado antes de qualquer
escrita): só `NODE_ENV=development|test`; `SEED_DEV_PASSWORD` obrigatória
com ≥12 caracteres e nunca impressa. Entrada: `apps/api/src/db/seed.ts`
→ registro em `apps/api/src/db/seed/index.ts`. Idempotente: IDs estáveis
e `onConflictDoNothing`; rodar de novo não duplica. O CI roda o seed duas
vezes (`demo-seed`) para provar a idempotência.

## Estrutura semeada

IDs estáveis em `seed/context.ts`: 2 administradoras (A `11111111-…`,
B `44444444-…`) e 4 copropiedades — A `22222222-…` e B `33333333-…` da
administradora A, C `55555555-…` da B, D `66666666-…` com vínculo
SUSPENDIDO (mostra o estado do vínculo na sessão). Etapas ordenadas em
`SEED_STEPS`: tenants → users → memberships → residents → intranet →
workforce → spatial → operations → governance (9 etapas; a ordem importa
porque as linhas referenciam as anteriores).

Exceções fora de `seed/modules/`: operations e governance semeiam via
`seedOperationsFixtures`/`seedApprovalFixtures` dos próprios módulos, no
tenant `DEV_COPROPERTY_A` — que **não** é o tenant dos logins demo
(handoff FDE-11/12: unificar o tenant e semear consejo/director/revisor;
hoje 6 dos 13 papéis têm login). Não mascarar: demo de consejo/cartera
depende desse handoff.

## Regra para PR novo

PR que cria/altera tabela, tela ou fluxo de módulo atualiza o seed do
módulo (`apps/api/src/db/seed/modules/`, registro em `seed/index.ts`) no
mesmo PR: dados es-CO, IDs estáveis, idempotente, sem credencial real
(AGENTS.md). Cobertura hoje é parcial por módulo — módulo sem seed demo é
lacuna registrada na auditoria de módulos, não estado aceitável silencioso.
