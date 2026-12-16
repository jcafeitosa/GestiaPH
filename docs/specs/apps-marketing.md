# apps/marketing (@gestiaph/marketing): spec técnica
Status: `parcial`. Sitio estático Astro 7 en `apps/marketing`, sin islands hidratadas de React. Incluye home, páginas legales, seis páginas de cluster, `robots.txt`, `sitemap.xml`, formulario de piloto, Dockerfile con nginx y pruebas e2e de a11y. El gate G-LEGAL-MKT sigue abierto: el copy es provisional y el deploy público depende de su cierre.

Gates:
- G-LEGAL-MKT: abierto o en progreso. Bloquea marketing público y GA. El texto legal es provisional hasta el dictamen firmado.
- G-ADS: abierto. Bloquea publicidad (M29). No implementado.
- G-OPS: en progreso. Dominio de status page pendiente (no implementado en marketing).

Fuentes:
- [catálogo de módulos](../archive/2026-12/programa/catalogo-modulos.md)
- [copy marketing interino es-CO](../product/copy-marketing-interino-es-co.md): vigente até dictamen ou 2027-06-30 (renovado 2026-12-10); exige checklist L2.
- [plano SEO 90 dias](../marketing/plano-seo-90-dias.md): clusters y restricciones de contenido.

## Escopo
Entra: sitio estático Astro 7 en `apps/marketing` (`astro.config.mjs`, `package.json`, `src/pages`, `src/layouts`, `src/components/landing`, `src/lib`, `src/content`, `public`, `Dockerfile`, `nginx.conf`).

No entra: panel de aplicación (`apps/web`), API (`apps/api`), publicidad (M29), directorio de administradoras (M28).

Público: visitante general y administradora de propiedad horizontal. El copy se escribe en es-CO con tratamiento **usted**.

## Atores e permissões
Sin autenticación en el sitio. Sin roles. La página enlaza al portal con `PUBLIC_APP_URL` y añade UTM (`src/lib/site-links.ts`). Portería, consejo y residente solo existen dentro de la app.

## Capacidades (numeradas, testables)
1. Home `/` con `lang="es-CO"`, un H1 y la tagline de marca (`src/pages/index.astro`).
2. Páginas de cluster `/porteria-digital-propiedad-horizontal`, `/pqrs-con-radicado-propiedad-horizontal`, `/reservas-zonas-comunes`, `/software-para-administradoras-multiconjunto`, `/gobierno-consejo-aprobaciones`, `/paqueteria-conjunto-residencial` (`src/pages/[cluster].astro`, datos en `src/content/clusters.ts`).
3. Páginas legales `/privacidad` y `/terminos` con texto markdown y aviso de provisionalidad (`src/layouts/LegalLayout.astro`).
4. Head compartido en `src/layouts/Base.astro`: title, description, canonical, hreflang `es-CO`, Open Graph 1200×630, Twitter, favicons, manifest y JSON-LD (Organization, WebSite, SoftwareApplication, WebPage + FAQPage/BreadcrumbList cuando aplica). Preload de las fuentes Inter y Space Grotesk (subconjunto latin, woff2, `crossorigin`).
5. `robots.txt` desindexa fuera de producción y apunta al sitemap en producción (`src/pages/robots.txt.ts`).
6. `sitemap.xml` lista home, clusters y páginas legales (`src/pages/sitemap.xml.ts`).
7. Imágenes de producto con `astro:assets` (AVIF/WebP, dimensiones reales, LCP eager/high en el tema claro).
8. Formulario de piloto (`src/components/landing/PilotoForm.astro`) que envía `POST /v1/public/pilot-leads` cuando `PUBLIC_API_URL` está definido; si no, la sección muestra el CTA de piloto.
9. Analytics self-hosted sin cookies (Umami) solo en producción y con `PUBLIC_ANALYTICS_URL` + `PUBLIC_ANALYTICS_WEBSITE_ID`.
10. Build estático: `output: "static"`; `PUBLIC_SITE_URL` obligatorio y https en producción (`astro.config.mjs`).
11. Navegación con una sola fuente de rótulos (`src/lib/site-nav.ts`), skip link con `main tabindex="-1"`, menú hamburguesa hasta `lg` (1024 px) y animaciones de scroll con `prefers-reduced-motion` y exención para anclas (`:target`).
12. Dockerfile + nginx con cabeceras de seguridad, CSP con hashes de scripts y `X-Robots-Tag: noindex` fuera de producción.
13. Pruebas e2e con axe-core en `e2e/marketing/public-marketing.e2e.ts` (home, formulario y cada cluster).
14. Página 404 `src/pages/404.astro` servida por nginx (`error_page 404`) para rutas desconocidas. Lleva `noindex` y no entra en el sitemap.
15. Caché de activos sin hash en nginx (`apps/marketing/nginx.conf`): `/icons/`, `/og/` y `favicon.svg` con `Cache-Control: public, max-age=86400, must-revalidate`. Los activos con hash conservan `immutable`.

## Modelo de dados
Sin base de datos en el sitio. Los clusters son datos estáticos tipados en `src/content/clusters.ts`. El formulario de piloto envía datos a la API.

## API e contratos
- `POST /v1/public/pilot-leads`: implementado en `apps/api/src/modules/platform/pilot-lead.ts` (público; 202 aceptado, también para duplicados y honeypot).
- Formularios, leads y captura de contacto: solo el formulario de piloto.

## Integrações e eventos
- Enlace externo al portal (`PUBLIC_APP_URL`) con UTM.
- Analytics Umami opcional, sin cookies, con DNT.
- Sin pixels de terceros.

## Estado real no repo (evidência)
- `apps/marketing/src/layouts/Base.astro` (head y shell compartidos), `src/layouts/LegalLayout.astro`.
- `apps/marketing/src/pages/index.astro`, `[cluster].astro`, `privacidad.astro`, `terminos.astro`, `robots.txt.ts`, `sitemap.xml.ts`.
- `apps/marketing/src/components/landing/*` (header, hero, showcase, perfiles, módulos, piloto, formulario, trust, FAQ, CTA, footer).
- `apps/marketing/src/assets/product/*.png` importadas por `src/lib/product-images.ts`.
- `apps/marketing/scripts/generate-brand-assets.mjs` regenera la tarjeta OG y los iconos; `scripts/generate-csp-hashes.mjs` inyecta los hashes de la CSP.
- `apps/marketing/Dockerfile`, `apps/marketing/nginx.conf`, servicio en `compose.yaml`.
- `apps/marketing/src/pages/404.astro` (página 404) y `apps/marketing/nginx-headers.test.ts` (cabeceras de nginx, incluido el caché de activos).
- Tests: `e2e/marketing/public-marketing.e2e.ts`; configuración `playwright.marketing.config.ts` (preview en 4175).
- Copy en es-CO con tratamiento usted; sin claims DIAN/NIIF/Ley 675 ni precios.

## Critérios de aceite para desenvolvimento
1. `bun run --cwd apps/marketing build` genera `dist/index.html` con `lang="es-CO"` y enlace al portal (test de build).
2. Sin `PUBLIC_SITE_URL`, el build falla (ya existe; cubrir con test).
3. Antes de publicar cualquier pieza: checklist de G-LEGAL-MKT firmado por abogado (no hay evidencia en el repo).
4. Ninguna pieza contiene "Cumplimos la Ley 675", claims DIAN/NIIF o promesas de validez jurídica (revisión manual en PR).
5. `bun run test:e2e:marketing` verde, incluyendo axe A/AA en home, formulario y clusters.
6. Toda página nueva entra al sitemap y usa `Base.astro` para el head.

## Riscos e dependências (máx 5)
1. Copy sin dictamen legal (G-LEGAL-MKT); riesgo de claims normativos en público.
2. Precios y fechas de competencia sin reverificar: fuente única `docs/product/competencia-precios-publicos.md`.
3. Dependencia de `PUBLIC_APP_URL`, `PUBLIC_SITE_URL` y `PUBLIC_API_URL` para el build y el formulario.
4. El copy interino está renovado hasta dictamen o 2027-06-30, pero sigue exigiendo checklist L2 antes de publicar.
5. El panel agregado multi-conjunto sigue en desarrollo: el copy dice «un acceso, varios conjuntos», no «un panel para todos».

## Fora de escopo nesta fase
- Páginas de precios, testimonios y casos de uso (no implementados; no inventar).
- CRM y automatización de leads.
- Publicidad, patrocinios y medios (G-ADS, M29).
- Consentimiento de cookies (no hay cookies de terceros).
- Internacionalización fuera de es-CO.

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependencia de gate)
- MKT-1: Checklist G-LEGAL-MKT firmado y copy vigente en `docs/product/` antes de cualquier página nueva. E0. G-LEGAL-MKT.
- MKT-2: Job de build y e2e de marketing en `.github/workflows/ci.yml`. E0. G-TENANT (CI).
- MKT-3: Lint de copy (lista prohibida: Ley 675, DIAN, NIIF, precios) en CI. E1. G-LEGAL-MKT.
- MKT-4: CRM para leads del formulario de piloto. E1. G-LEGAL-MKT.
- MKT-5: Estado de publicidad M29 y patrocinios. E6. G-ADS.
