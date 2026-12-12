# apps/marketing (@gestiaph/marketing): spec técnica
Status: `parcial`. En `main` (base de este worktree): una página estática (`index.astro`), sin islands React, sin formulario, sin Dockerfile ni CI. En la rama `feat/public-site-shadcn` (PR #45, draft, no mergeada): 14 páginas, islands React de auth y contacto, y `POST /v1/public/contact` en `apps/api/src/modules/public-contact/` (commits `42331f6`, `2bd59d1`, `c8168bc6d2`). El estado de producción es el de `main` hasta mergear el PR #45.

Gates:
- G-LEGAL-MKT: abierto o en progreso (tablas divergentes en `docs/programa/critico-consolidado.md`: líneas 27, 82, 110, 129). Bloquea marketing público. Sin dictamen firmado. Bloquea GA. La página ya declara "copy interino hasta dictamen Legal (G-LEGAL-MKT)" (`apps/marketing/src/pages/index.astro:22`).
- G-ADS: abierto. Bloquea publicidad (M29). No implementado.
- G-OPS: en progreso. Dominio de status page pendiente (no implementado en marketing).
- Fuente: `docs/programa/critico-consolidado.md`.

Fuentes:
- [catálogo de módulos](../archive/2026-12/programa/catalogo-modulos.md) (M28 directorio, M29 publicidad, M30 parceiros referenciados como marketing; sin código)
- [copy marketing interino es-CO](../product/copy-marketing-interino-es-co.md): **vencido. No usar** (según instrucción del assignment).

## Escopo
Entra: sitio estático Astro 7 en `apps/marketing` (`astro.config.mjs`, `package.json`, `src/pages/index.astro`).

No entra: panel de aplicación (`apps/web`), API (`apps/api`), formularios de contacto (no existen), publicidad (M29), directorio de administradoras (M28).

Público: visitante general (sin P-XXX en el código). Sin segmentación en el código.

## Atores e permissões
Sin autenticación. Sin roles. La página enlaza al portal: `const appUrl = import.meta.env.PUBLIC_APP_URL ?? "http://127.0.0.1:8080"` (`index.astro:2`).

## Capacidades (numeradas, testables)
1. Página única `/` con `lang="es-CO"` (`index.astro:5`).
2. Metadatos: `<title>GestiaPH — Propiedad horizontal</title>` y `description` (`index.astro:9-13`).
3. Enlace al portal con `PUBLIC_APP_URL` (`index.astro:20`).
4. Build estático: `output: "static"` (`astro.config.mjs:6-9`).
5. Requisito de build: `PUBLIC_SITE_URL` obligatorio; si falta, el build lanza error (`astro.config.mjs:3-4`).
6. Nota de copy interino visible en pie de página (`index.astro:22`).

## Modelo de dados
Sin datos. Sin base de datos.

## API e contratos
- Ninguna llamada a la API desde marketing.
- `POST /v1/public/contact`: **no implementado** (no aparece en `apps/api/src/app.ts:60-221`).
- Formularios, leads, captura de contacto: **no implementado**.

## Integrações e eventos
- Enlace externo al portal (`PUBLIC_APP_URL`).
- Analytics, pixels, cookies: no hay código.
- Sin eventos.

## Estado real no repo (evidência)
- `apps/marketing/src/pages/index.astro:1-24` (única página).
- `apps/marketing/astro.config.mjs:1-9`.
- `apps/marketing/package.json:11-13`: dependencia `astro ^7.4.14`; scripts `dev`, `build`, `preview`.
- Root `package.json` define `build:marketing` (`bun run --cwd apps/marketing build`).
- Ausente: islands React (`client:*` no aparece en el app), otras páginas (la documentación menciona 14), layouts/componentes, tests, Dockerfile.
- No aparece en `.github/workflows/ci.yml`, `.github/workflows/container-publish.yml` ni `compose.yaml` (grep vacío para "marketing").
- Copy en `index.astro:17-22`: "GestiaPH", "Gestión inteligente para tu copropiedad (es-CO).", "Ir al portal". El texto no contiene claims Ley 675 ni DIAN; sí es copy sin dictamen.
- Contenido de fuente: lenguaje "Gestión inteligente" es marketing sin evidencia de producto: [INFERENCE: sin sustento en código].

## Critérios de aceite para desenvolvimento
1. `bun run --cwd apps/marketing build` genera `dist/index.html` con `lang="es-CO"` y enlace al portal (test de build).
2. Sin `PUBLIC_SITE_URL`, el build falla (ya existe; cubrir con test).
3. Antes de publicar cualquier pieza: checklist de G-LEGAL-MKT firmado por abogado (no hay evidencia en el repo).
4. Ninguna pieza contiene "Cumplimos la Ley 675", claims DIAN o promesas de validez jurídica (revisión manual en PR).
5. Formulario de contacto (si se crea) envía a `POST /v1/public/contact` y tiene test de 200/400; hoy no existe.

## Riscos e dependências (máx 5)
1. 14 páginas documentadas vs 1 existente: el alcance de programa no se cumple en código.
2. Copy sin dictamen legal (G-LEGAL-MKT); riesgo de claims normativos en público.
3. Sin Dockerfile ni CI: no hay ruta de despliegue (ver `infra-ci-deploy.md`).
4. Dependencia de `PUBLIC_APP_URL` y `PUBLIC_SITE_URL` (compose no levanta marketing).
5. `copy-marketing-interino-es-co.md` está vencido: no hay copy aprobado vigente.

## Fora de escopo nesta fase
- Páginas de producto, precios, testimonios, casos de uso (no implementados; no inventar).
- Formulario de contacto y CRM.
- Publicidad, patrocinios y medios (G-ADS, M29).
- Analytics y consentimiento de cookies.
- Internacionalización fuera de es-CO.

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependencia de gate)
- MKT-1: Agregar Dockerfile y servicio en `compose.yaml` para marketing. E0. G-STAGING.
- MKT-2: Checklist G-LEGAL-MKT firmado y copy vigente en `docs/product/` antes de cualquier página nueva. E0. G-LEGAL-MKT.
- MKT-3: Páginas del programa (≥ 14) sólo cuando el producto las respalde; registrar faltantes. E1–E2. G-LEGAL-MKT, G-DOC-E0.
- MKT-4: Formulario de contacto con `POST /v1/public/contact` en la API. E1. G-LEGAL-MKT.
- MKT-5: Job de build de marketing en `.github/workflows/ci.yml`. E0. G-TENANT (CI).
- MKT-6: Tests de build y lint de copy (lista prohibida: Ley 675, DIAN). E1. G-LEGAL-MKT.
- MKT-7: Estado de publicidad M29 y patrocinios. E6. G-ADS.
