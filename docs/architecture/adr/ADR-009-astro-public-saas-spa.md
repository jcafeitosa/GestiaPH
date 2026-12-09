---
title: ADR-009 — Astro (público) + SPA React (SaaS autenticado)
status: accepted
date: 2026-12-08
gate: gate_4_e0
supersedes_partial: debate-cto.md rodada 5 (marketing estático)
locale_engineering: en
locale_product: es-CO
---

# ADR-009 — Separación sitio público vs aplicación SaaS

## Contexto

- GestiaPH necesita **SEO y velocidad** en landings (CMO/GTM CO) y un **portal autenticado** denso (dashboards L0–L3, portería, PQRS, contador).
- `debate-cto.md` rodada 5 eligió **Vite + React** para el portal; marketing quedó como «estático o prerender» sin producto concreto.
- CEO 2026-12-08: adoptar **Astro** para páginas públicas y **redebate** explícito del frontend SaaS con todo el equipo.

## Decisión

| Superficie | App | Stack | Despliegue |
| --- | --- | --- | --- |
| **Público** | `apps/marketing` | **Astro** (latest estable, `npm view astro` → 7.x verificado 2026-12-08), TypeScript, **Tailwind CSS** | Estático/CDN; host `www` / raíz dominio |
| **SaaS autenticado** | `apps/web` | **Vite + React + TypeScript**; TanStack Query; Zod vía `packages/contracts` | SPA bajo `app.` subdominio o prefijo `/app` |
| **API** | `apps/api` | Sin cambio (Bun + Elysia) | `api.` subdominio |

**Routing recomendado (prod):**

```text
gestiaph.co          → apps/marketing (Astro)
app.gestiaph.co      → apps/web (SPA + nginx fallback index.html)
api.gestiaph.co      → apps/api
```

**Prohibido:** mezclar sesión Better Auth en build Astro (sin cookies de app en marketing); CTAs públicos solo enlazan a `app.` con UTM.

## Páginas Astro (MVP doc)

| Ruta | Owner contenido | Gate |
| --- | --- | --- |
| `/` | CMO | Copy interino hasta dictamen Legal |
| `/precios` | CMO + CFO narrativa | Sin claims DIAN/NIIF absolutos |
| `/producto`, `/seguridad` | CMO + CTO | Técnico sin exagerar ENT |
| `/legal/*` (privacidad, términos) | Legal | Plantillas asesor CO |
| `/blog` | CMO | Opcional post-GA |
| `/estado` | Ops | Enlace o embed a status page (GAP-18) |

## SaaS SPA (confirmación post-debate)

- **React** (no Svelte/Next como default): ecosistema TanStack, hiring, componentes accesibles maduros.
- **Estado servidor:** TanStack Query; formularios con Zod compartido.
- **i18n:** `es-CO` único E0; estructura `src/locales/es-CO/*.json`.
- **Auth:** cookies HTTP-only Better Auth; rutas `/login`, `/platform`, `/director`, `/admin`, `/contador` según [modelo-clientes-dashboards-integrados.md](../../programa/modelo-clientes-dashboards-integrados.md).

## Consecuencias

- Dos pipelines CI (build Astro + build Vite); imagen Docker web puede ser multi-stage nginx con dos roots o dos servicios.
- `packages/contracts` obligatorio antes de formularios PQRS/portería en producción.
- Documentación canónica: [inventario-stacks-backend-frontend.md](../../engineering/inventario-stacks-backend-frontend.md), [debate-stacks-fullstack.md](../../programa/debates/debate-stacks-fullstack.md).

## Alternativas rechazadas

| Opción | Motivo |
| --- | --- |
| **Una sola SPA** para todo | Mal SEO; marketing ligado al release del portal |
| **Next.js full-stack** | Duplica SSR con Astro; acopla hosting; API ya es Elysia |
| **SvelteKit SaaS** | Menor pool para dashboards enterprise en CO |
| **CMS headless (Sanity) E0** | Legal/CMO prefieren git + PR para textos normativos |

## Implementación

- Permitida post **gate 4**; scaffolding `apps/marketing` sin copy público GA hasta G-LEGAL-MKT.
## Emenda 2026-12 — autenticação nas páginas Astro (pendente de aprovação do CEO)

Status: **proposta**. Não vale até aprovação formal do CEO.

- **Decisão proposta:** `/login`, `/cadastro`, `/recuperar`, `/restablecer` e `/mfa` ficam em `apps/marketing` como islands React (`client:load`) que chamam o Better Auth da API (`apps/api`). Não há sessão no build Astro: o Astro só serve HTML e JS; o cookie de sessão é emitido pela API.
- **Substitui parcialmente:** a regra "login fica no SPA `apps/web`" desta ADR, apenas para as rotas de autenticação. O SaaS autenticado continua em `apps/web`.
- **Condições para o cookie funcionar:** `gestiaph.co` e a API compartilham o mesmo site (eTLD+1), portanto `SameSite=Lax` funciona com `credentials: "include"`. A API aceita somente origens exatas (`WEB_ORIGIN`, `PUBLIC_SITE_URL`) com `credentials: true`.
- **Bloqueios antes de produção:** (1) provedor de e-mail para verificação e recuperação de senha (`sendResetPassword` não configurado); (2) aprovação desta emenda pelo CEO.
- **Regra mantida:** nenhum dado de sessão é lido no build Astro; páginas públicas continuam estáticas.
