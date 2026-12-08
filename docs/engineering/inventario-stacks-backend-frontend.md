---
title: Inventário stacks — backend e frontend (canonical)
status: accepted
last_verified: 2026-12-08
locale: pt-BR
sources:
  - stack-catalog.md
  - apps/api/package.json
  - debate-stacks-fullstack.md
  - ADR-009-astro-public-saas-spa.md
---

# Inventário de stacks e bibliotecas

Tabela única para auditoria CTO + onboarding. **Versão:** conferir com `npm view <pkg> version` e [stack-catalog.md](stack-catalog.md) antes de pinar.

## Backend — `apps/api`

| Camada | Biblioteca | Estado repo | Uso |
| --- | --- | --- | --- |
| Runtime | **Bun** | ✅ Dockerfile, CI | HTTP server, test runner |
| HTTP | **Elysia** | ✅ `elysia@1.4.x` | Router, plugins |
| CORS | **@elysiajs/cors** | ✅ | Browser desde `app.` |
| OpenAPI | **@elysiajs/swagger** | 🔲 adicionar E0 | Contrato `/v1` |
| DB driver | **pg** | ✅ | Pool PostgreSQL |
| ORM | **drizzle-orm** + **drizzle-kit** | ✅ | Schema, migrations |
| Auth | **better-auth** | ✅ | Sesiones multi-tenant |
| Validação | **Zod** | ✅ `packages/contracts` | Council summary + share front |
| Logs | **pino** | 🔲 E0 | JSON estructurado |
| Cache/cola | **Redis** (`ioredis` o cliente Bun-compatible) | 🔲 infra só | Sesiones efêmeras, Streams E2 |
| MQTT | cliente **MQTT 5** (lib TBD tras spike) | 🔲 | `iot/` bridge |
| WhatsApp | **Baileys** `@whiskeysockets/baileys` | 🔲 E1+ | ADR-010 worker |
| Firma M36 | **GestiaPH Sign** (PDF, OTP, seal) | 🔲 E4+ | ADR-005 `signatures/` |
| Pagos | REST **Wompi** | 🔲 stub routes | ADR-002 |
| Testes | **bun test** | ✅ | API + tenant guard |

**Previsto por bounded context (sin dep extra hasta spike):** OTel SDK (`@opentelemetry/*`), rate limit (`@elysiajs/ratelimit` o nginx), outbound HTTP `fetch` nativo Bun.

## Frontend público — `apps/marketing` (Astro)

| Camada | Biblioteca | Estado | Uso |
| --- | --- | --- | --- |
| Framework | **Astro** 5.x | ✅ stub `apps/marketing` | SSG páginas CO |
| Estilos | **Tailwind CSS** 4.x | 🔲 | Marca GestiaPH |
| Contenido | **Content collections** (MD/MDX) | 🔲 | Legal, blog |
| i18n | Astro i18n o rutas `/` es-CO | 🔲 | Solo español Colombia E0 |
| Analytics | PostHog/Plausible (opt-in) | 🔲 | CMO — sin PII hasta Legal |

## Frontend SaaS — `apps/web`

| Camada | Biblioteca | Estado | Uso |
| --- | --- | --- | --- |
| Build | **Vite** 7.x | ✅ `apps/web` | Dev + bundle |
| UI | **React** 19.x | ✅ | Shell DB-D `/consejo` E0.3 |
| Datos | **TanStack Query** 5.x | ✅ | REST `/v1` |
| Forms | **React Hook Form** + Zod resolver | 🔲 opcional | PQRS, visitantes |
| A11y | **React Aria** o **Radix** primitives | 🔲 | WCAG 2.2 AA alvo |
| Estilos | **Tailwind** + tokens M14 | 🔲 | Consistencia con marketing |
| Router | **React Router** 7.x | ✅ | `/`, `/consejo` |
| PWA | **vite-plugin-pwa** | 🔲 E1 | Portería tablet |

## Monorepo

| Pacote | Conteúdo |
| --- | --- |
| `packages/contracts` | Schemas Zod exportados API ↔ web |
| `packages/ui` | **E1** — componentes compartidos (defer E0) |

## Mobile (fuera de apps/web)

| Stack | Doc |
| --- | --- |
| Swift / Kotlin nativo | [apps-mobile-ios-android.md](apps-mobile-ios-android.md) |
| Capacitor wrap (spike) | debate-cto rodada 6 |

## Matriz decisão rápida

| Pergunta | Resposta |
| --- | --- |
| ¿Landing SEO? | Astro `apps/marketing` |
| ¿Login y dashboards? | React `apps/web` |
| ¿Compartir tipos API? | `packages/contracts` + Zod |
| ¿SSR en SaaS? | No E0 — solo SPA; datos vía Query |
| ¿Un solo framework UI? | No — Astro público + React app |