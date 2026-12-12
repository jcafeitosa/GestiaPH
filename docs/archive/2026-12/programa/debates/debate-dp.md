---
title: Debate DP — Design Patterns (catálogo e fronteiras de código)
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
rounds: 6
deliverable: docs/engineering/catalogo-padroes-gestiaph.md
references:
  - docs/programa/debates/debate-cto.md
  - https://elysiajs.com/essential/best-practice
  - docs/engineering/analise-oficial-bun-elysia-better-auth.md
---

# Debate Design Patterns — DP (6 rodadas)

**Papel DP:** catálogo de **padrões** e **anti-padrões** aplicáveis ao monólito modular GestiaPH (Bun/Elysia/Drizzle/React), convenções de pasta, testabilidade e evolução E0–E6 — **não** redefine requisitos de produto (CPO) nem topologia (SD/SA).

**Formato:** proposta DP → Crítico (3 bullets) → decisão.

---

## R1 — Padrão por camada

**DP propõe:**

| Camada | Padrão obrigatório | Referência |
| --- | --- | --- |
| HTTP | Elysia instance = controller; macro/plugin para auth | Elysia best practice |
| Domínio | Service estático ou função pura sem `Context` | debate-cto R2 |
| Persistência | Repository por agregado; transação com `SET LOCAL` | ADR-001 |
| Integração externa | **Adapter** + interface (`WompiAdapter`, `OemAccessAdapter`) | ADR-002/004 |
| Assíncrono | **Transactional Outbox** + handler idempotente | debate-cto R3 |
| API pública | **DTO** validado (Zod) em `packages/contracts` | ADR-009 |

**Crítico:** (1) Anêmico vs rich domain — escolher um. (2) Repository duplica Drizzle. (3) Service god-class por módulo.

**Decisão:** **Pragmatic layered**: entidades leves; regras em `service.ts`; repository só SQL/RLS; catálogo [catalogo-padroes-gestiaph.md](../../../../engineering/catalogo-padroes-gestiaph.md) §1.

## R2 — Multi-tenant: padrões permitidos

**DP propõe:** **Tenant context** via macro Elysia + `requireTenantContext`; **proibido** passar `coproperty_id` só no body sem header validado; **Strategy** só para resolução de membership (dev vs prod), não para bypass RLS.

**Crítico:** (1) `GESTIAPH_E0_DEV_AUTH` vaza para prod. (2) Thread-local sem documentação em jobs. (3) Organization Better Auth vs custom session — duplicidade.

**Decisão:** Um caminho produção documentado E0.2; dev flag compile-time ou env só non-prod; mapa em catálogo §2.

## R3 — Anti-padrões banidos

**DP propõe:** Lista vermelha: import `../modules/other/*` implementation; queries sem `coproperty_id`; `fetch` sem timeout em adapter; DTO duplicado web/api; controller passando `Context` inteiro a classe estática; MQTT publish síncrono no request path.

**Crítico:** (1) Graphify não detecta import cruzado. (2) Ban list sem CI. (3) Exceções «temporárias» eternas.

**Decisão:** Anti-padrões §3; **E1** linter/ convention test imports por módulo; até lá review checklist PR.

## R4 — Padrões UI (SaaS + marketing)

**DP propõe:** **Container/Presentational** leve em React; data fetching só TanStack Query; **sem** lógica tenant no Astro marketing; feature flags por `coproperty` no SaaS via hook `useActiveCoproperty`.

**Crítico:** (1) Prop drilling L0/L1/L2. (2) Query keys sem tenant — cache leak. (3) Duplicar validação formulário.

**Decisão:** Query key shape `{ scope: 'coproperty', id, ... }` no catálogo §4; contracts Zod single source.

## R5 — Testes e padrões

**DP propõe:** `app.handle(Request)` para rotas Elysia; repositório mockável; testes fuga tenant obrigatórios por módulo que toca DB; fixtures UUIDv4 explícitos.

**Crítico:** (1) Cobertura % vaidosa. (2) E2E sem staging. (3) Flaky MQTT tests.

**Decisão:** Padrão teste §5; G-TENANT mantém merge blocker no guard existente.

## R6 — Síntesis

| Entregável | Gate |
| --- | --- |
| [catalogo-padroes-gestiaph.md](../../../../engineering/catalogo-padroes-gestiaph.md) | **G-PATTERN-CATALOG** |
| Checklist PR (link README eng) | E0.3 |
| ADR futuro se padrão structural novo | CTO |

**Status debate:** `accepted` (CEO 2026-12-08) — DP participa revisões de código **após** E0.2 com CTO; debates fechados em doc.