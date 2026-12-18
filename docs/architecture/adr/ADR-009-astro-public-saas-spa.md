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
- **Auth:** cookies HTTP-only Better Auth (fluxos em [ADR-025](ADR-025-better-auth-ponta-a-ponta.md)). Rotas da SPA registradas em `apps/web/src/features/registry.ts`: `/entrar`, `/cadastro`, `/recuperar`, `/restablecer` e `/invitacion` (`features/auth/routes.ts`); `/` (inicio); `/admin*`, `/consejo*`, `/directorio/*`, `/residente*`, `/porteria`, `/plataforma`; `/proveedor/:token` (página pública de oferta, `ProveedorBidPage.tsx`). A API gera os links `/invitacion` (`apps/api/src/tenant/invitations.ts:96`) e `/restablecer` (`apps/api/src/auth/auth.ts:20`). A rota `/proveedor/:token` existe na SPA, mas a API ainda não gera esse link; `GET /v1/public/vendor-bids/:token` é stub (M43) e não retorna 200. Perfis e rotas por persona: [modelo-clientes-dashboards-integrados.md](../../archive/2026-12/programa/modelo-clientes-dashboards-integrados.md).
- **Contrato UTM de CTA:** links do sitio público para a SPA levam `utm_source=gestiaph.co&utm_medium=landing&utm_campaign=<origem>`. Valores canônicos em uso: `header`, `cta-final`, `cluster-<slug>` (slug da rota do cluster, minúsculo e kebab-case) e `legal`. `hero`, `perfil` e `footer` ficam reservados para CTAs futuros: são permitidos, mas nenhum `appLink()` os envia hoje.

## Consecuencias

- Dos pipelines CI (build Astro + build Vite); imagen Docker web puede ser multi-stage nginx con dos roots o dos servicios.
- `packages/contracts` obligatorio antes de formularios PQRS/portería en producción.
- Documentación canónica: [inventario-stacks-backend-frontend.md](../../engineering/inventario-stacks-backend-frontend.md), [debate-stacks-fullstack.md](../../archive/2026-12/programa/debates/debate-stacks-fullstack.md).

## Alternativas rechazadas

| Opción | Motivo |
| --- | --- |
| **Una sola SPA** para todo | Mal SEO; marketing ligado al release del portal |
| **Next.js full-stack** | Duplica SSR con Astro; acopla hosting; API ya es Elysia |
| **SvelteKit SaaS** | Menor pool para dashboards enterprise en CO |
| **CMS headless (Sanity) E0** | Legal/CMO prefieren git + PR para textos normativos |

## Implementación

- Permitida post **gate 4**; scaffolding `apps/marketing` sin copy público GA hasta G-LEGAL-MKT.