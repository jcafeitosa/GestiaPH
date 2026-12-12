---
title: Debate stacks full-stack — backend, Astro público, SaaS frontend
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
locale_producto: es-CO
participants: CEO, CTO, CPO, CMO, CFO, Legal (copy), Crítico
references:
  - ../../engineering/inventario-stacks-backend-frontend.md
  - ../../engineering/stack-catalog.md
  - ../../architecture/adr/ADR-009-astro-public-saas-spa.md
  - debate-cto.md
---

# Debate multi-papel — stacks backend e frontend

**Objetivo:** inventariar **todas** as bibliotecas alvo, **adotar Astro** para páginas públicas, **confirmar** o frontend SaaS autenticado e registrar gates.

**Formato:** proposta → **Crítico** (3 bullets) → decisão.

---

## Rodada 1 — Inventário backend (CTO)

### Proposta

- Manter **Bun + Elysia + Drizzle + pg + Better Auth** como núcleo já iniciado em `apps/api`.
- Adicionar na Ola E0: **Zod** (boundaries), **pino** (logs), **@elysiajs/swagger** (OpenAPI).
- Redis/MQTT: dependência cliente só quando módulo `iot`/worker; broker já em Compose.
- Eventos: in-process + **outbox** PostgreSQL (debate-cto R3); **ioredis** Streams na E2.

### Crítico

- Pacotes 🔲 sem owner de PR criam drift entre debate e `package.json`.
- Better Auth + Elysia ainda em maturação — testes de fuga tenant são obrigatórios, não opcionais.
- Adicionar Swagger cedo pode congelar rutas mal nomeadas antes do domínio estabilizar.

### Decisão

| Item | Escolha |
| --- | --- |
| Núcleo | Congelar stack actual; bumps só via Renovate + CI |
| Zod | `packages/contracts` + validação Elysia em toda rota mutável E0+ |
| Swagger | E0.2 após rotas `tenant` e `health` estáveis |
| Redis client | Spike antes de `apps/worker`; não bloquear E0 |

---

## Rodada 2 — Bibliotecas faltantes e observabilidade (CTO + CFO)

### Proposta

- **pino** + `trace_id`; métricas Prometheus internas; OTel só staging (debate-cto R7).
- Conciliação M35: jobs Bun cron in-process E4, não novo runtime.

### Crítico

- CFO precisa trilha auditável; logs só JSON não substituem tabela `audit_log` M34.
- OTel em Bun pode atrasar E1 se priorizado cedo.

### Decisão

| Item | Escolha |
| --- | --- |
| Audit dominio | DB first (M34); logs são complemento |
| OTel | Staging após E1 portería live |

---

## Rodada 3 — Astro para páginas públicas (CTO + CMO + Legal)

### Proposta CEO

- Novo **`apps/marketing`** com **Astro 7** + Tailwind; dominio raíz; CTAs para `app.gestiaph.co`.
- Páginas: home, precios (narrativa), producto, seguridad, legal, blog futuro.
- Conteúdo legal em git (MD), não CMS sem revisão abogado.

### Crítico

- CMO pode publicar claims Ley 675/DIAN antes de G-LEGAL-MKT → usar [copy-marketing-interino-es-co.md](../../../../product/copy-marketing-interino-es-co.md).
- Duas apps front aumentam CI e design drift (marketing vs app).
- Astro SSR desnecessário se todo público for SSG — manter **SSG por defeito**.

### Decisão

| Item | Escolha |
| --- | --- |
| Framework público | **Astro** — [ADR-009](../../../../architecture/adr/ADR-009-astro-public-saas-spa.md) |
| Modo build | **SSG** default; SSR só si página precisa header dinâmico (evitar E0) |
| Copy | **NO-GO** ads/GA hasta dictamen; staging NDA ok |
| SEO | es-CO, sitemap, meta PH Colombia (CMO owner) |

---

## Rodada 4 — Frontend SaaS autenticado (CTO + CPO)

### Proposta

- **`apps/web`:** **Vite + React 19 + TypeScript**.
- **TanStack Query** para `/v1`; sem Redux global.
- Rutas por persona: `/platform`, `/director`, `/admin`, `/contador`, `/login` ([modelo-clientes-dashboards](../modelo-clientes-dashboards-integrados.md)).
- Shell layouts M14 compartidos por rol; widgets por módulo M1–M39 faseados.

### Crítico

- React bundle grande para portería en tablet — PWA + code-splitting por ruta obligatorio.
- CPO: 6+ dashboards sin design system = deuda UX infinita.
- Alternativa Svelte/Next ainda aparece em RFPs de clientes enterprise.

### Decisión

| Item | Escolha |
| --- | --- |
| SaaS UI | **React + Vite** (confirma debate-cto R5, não reabrir salvo spike 3d documentado) |
| Rejeitados E0 | Next.js app router, SvelteKit SaaS, Angular |
| Design system | Tailwind + primitives a11y; **`packages/ui` E1** |
| Dashboards | Lazy routes por persona; KPI shells desde [dashboards-personas.md](../dashboards-personas.md) |

**Ejemplo UI es-CO:** *«Copropiedad activa: Torres del Parque»* en selector header.

---

## Rodada 5 — Monorepo e contratos (CTO)

### Proposta

- **npm workspaces** raiz: `apps/*`, `packages/*`.
- `packages/contracts`: Zod schemas exportados; API importa; web importa tipos inferidos.
- Versão única TypeScript e Zod na raiz quando possível.

### Crítico

- Duplicar validação se API ignora Zod e confia só no ORM.
- Workspaces sem `verify` unificado quebram em CI silencioso.

### Decisión

| Item | Escolha |
| --- | --- |
| Workspaces | Sim |
| Regra | Toda rota `POST/PATCH` valida com schema partilhado |
| CI | `npm run verify` inclui build marketing + web quando existirem |

---

## Rodada 6 — Entrega nginx / Compose (CTO + Ops)

### Proposta

- **Opção A (recomendada):** dois hosts `www` + `app`.
- **Opção B:** um nginx, `/` → Astro dist, `/app/*` → SPA.
- API separada sempre `api.`.

### Crítico

- Cookies Better Auth com `Domain` errado entre subdominios quebram login.
- Um nginx mal configurado pode cachear HTML del SPA en rutas API.

### Decisión

| Item | Escolha |
| --- | --- |
| Prod | **Subdominios** `app.` + `api.`; marketing en raíz |
| Cookies | `SameSite=Lax`; `Domain=.gestiaph.co` solo tras spike auth |
| Compose local | Un servicio `web` puede servir ambos artefactos para dev |

---

## Rodada 7 — CMO + CPO — coherencia marca y UX (es-CO)

### Proposta CMO

- Tokens visuais (cor, tipografia) únicos marketing ↔ app.
- Página precios alineada a [competencia-precios-publicos.md](../../../../product/competencia-precios-publicos.md) sin números inventados.

### Proposta CPO

- Glosario [glossario-es-co.md](../../../../product/glossario-es-co.md) bloqueante em PRs `apps/web` e strings Astro públicas.

### Crítico

- Battlecards en Astro antes de Legal = riesgo SIC/reclamo.

### Decisión

| Item | Escolha |
| --- | --- |
| Marca | [marca-gestiaph.md](../../../../product/marca-gestiaph.md) |
| Strings usuario | es-CO obligatorio; PR checklist CPO |
| Comparativos públicos | Solo tras G-LEGAL-MKT |

---

## Rodada 8 — Síntesis CEO + roadmap scaffold

### Entregables documentais (esta rodada)

1. [inventario-stacks-backend-frontend.md](../../../../engineering/inventario-stacks-backend-frontend.md)
2. [ADR-009](../../../../architecture/adr/ADR-009-astro-public-saas-spa.md)
3. Atualização [stack-catalog.md](../../../../engineering/stack-catalog.md)

### Entregables código (gate 4 — sequência sugerida)

| Ordem | Entrega |
| --- | --- |
| E0.1 | `packages/contracts` + Zod nas rotas tenant |
| E0.2 | Scaffold `apps/web` Vite React + login shell |
| E0.3 | Scaffold `apps/marketing` Astro home + legal stub |
| E1 | Layouts por persona + portería/PQRS |

### Crítico (rodada 8)

- **Riscos:** dois fronts sem `packages/ui` = inconsistência visual en demo comercial.
- **Falta evidência:** spike cookie cross-subdomain antes de prometer SSO marketing→app.
- **Decisión pendente humano:** domínios reais `gestiaph.co` / `.com.co` (marca).

### Decisión final

| Tema | Veredicto |
| --- | --- |
| Backend | Bun/Elysia/Drizzle/Better Auth + Zod/pino/swagger roadmap |
| Público | **Astro** |
| SaaS | **React/Vite/Query** |
| ADR | **ADR-009 accepted** |

---

## Registro de conformidade

| Rodada | Tema | Estado |
| --- | --- | --- |
| 1 | Backend inventário + gaps | Decidido |
| 2 | Logs/audit/OTel | Decidido |
| 3 | Astro público | Decidido |
| 4 | SaaS React | Decidido |
| 5 | Monorepo contracts | Decidido |
| 6 | nginx/subdominios | Decidido |
| 7 | Marca + es-CO | Decidido |
| 8 | Roadmap scaffold | Decidido |