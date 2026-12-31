# apps/web (@gestiaph/web): spec técnica
Status: `parcial`. Siete páginas de operación y consejo con rutas reales, consumiendo rutas de API que en su mayoría son fixture en memoria. Sin flujo de login en UI. Sin tests.

Gates:
- G-COUNCIL-SHELL: doc cumplido. Bloquea GA UI `/consejo`. Implementación: parcial (rutas y tablero existen; datos fixture).
- G-LEGAL-MKT: abierto o en progreso (tablas divergentes). Aplica a copy público; la web no tiene copy legal aprobado. Ver `apps-marketing.md`.
- G-TENANT: parcial. Login Better Auth en UI y `/api/auth/` en nginx; cabeceras dev (`X-Dev-User-Id`, `X-Coproperty-Id`) sólo con `DEV_AUTH_BYPASS`.
- G-OPS: en progreso. Afecta la ruta `/porteria` (runbook P1 portería).
- G-SAC-TIER: en progreso. Ruta de SAC no existe en web (sólo API).
- Fuente: `docs/programa/critico-consolidado.md` (tabla 2026-12-09).

Fuentes:
- [catálogo de módulos](../archive/2026-12/programa/catalogo-modulos.md) (M14, M32, M33, M35, M36, M44)
- [personas consejo RBAC](../product/personas-consejo-roles-rbac.md) (referencia)
- ADR-009 (SPA y contrato UTM): [ADR-009-astro-public-saas-spa.md](../architecture/adr/ADR-009-astro-public-saas-spa.md). Login y sesión: [ADR-025](../architecture/adr/ADR-025-better-auth-ponta-a-ponta.md).

## Escopo
Entra: SPA React + Vite en `apps/web/src/` (`App.tsx`, `main.tsx`, `pages/`, `api/`, `components/DevSessionPanel.tsx`, `locales/es-CO.ts`), servido por nginx (`apps/web/nginx.conf`).

No entra: sitio público (`apps/marketing`) y lógica de negocio (API). Login y registro están en alcance (ADR-025); recuperación de contraseña no.

Público: "Shell DB-D" (consejo) y operación administrativa/portería según el catálogo (M14, M33, M35, M36, M44). Sin código de público P-XXX.

## Atores e permissões
Login real: `LoginPage` y `SignUpPage` (`features/auth/pages/`) llaman `authClient.signIn.email` y `authClient.signUp.email`. `AuthGate` (`auth/AuthGate.tsx:34`) y `SidebarAccount` usan `authClient.useSession`/`signOut`. Recuperación de contraseña no existe en UI.

Identidad de desarrollo, sólo con `DEV_AUTH_BYPASS` (`auth/dev-auth.ts:6`): `DEFAULT_DEV_USER` `00000000-0000-4000-8000-000000000003` y `DEFAULT_DEV_COPROPERTY` `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa` (`apps/web/src/api/dev-session.ts:5-8`), editables en `DevSessionPanel` (`components/DevSessionPanel.tsx:9-49`) y guardados en `localStorage` (`dev-session.ts:21-32`). `devAuthHeaders` devuelve `{}` sin bypass (`dev-session.ts:18`).

RBAC en UI: `AuthGate` (`auth/AuthGate.tsx:17-29`) exige sesión y envuelve las rutas (`App.tsx:45-53`). La autorización por rol sigue en la API, que responde 403 (mensaje en `locales/es-CO.ts` `consejo.error`).

## Capacidades (numeradas, testables)
1. Navegación principal con 4 enlaces: Inicio, Consejo, Administración, Portería (`App.tsx:13-54`, copy en `locales/es-CO.ts:3-9`).
2. Inicio con enlaces a tres secciones (`pages/HomePage.tsx:4-23`).
3. Tablero del consejo `/consejo` (`ConsejoPage.tsx`): widgets de aprobaciones, rendición, prestación y portal de transparencia.
4. `/consejo/aprobaciones`: lista con quórum/votos/estado y botón de voto (`ConsejoAprobacionesPage.tsx`; `api/governance.ts:8-15`).
5. `/consejo/calendario`: obligaciones con vencimiento y firma requerida (`ConsejoCalendarioPage.tsx`; `api/operations.ts:10-13`). Copy: "Calendario de obligaciones (M44)".
6. `/consejo/finanzas`: consulta de cierre de mes por `period` AAAA-MM (`ConsejoFinanzasPage.tsx`; `api/finance.ts:4-9`). Copy: "Cierre de mes (M35)".
7. `/admin`: cola de PQRS con alta de PQRS (`AdminPage.tsx:17-18`; `api/operations.ts:15-21`).
8. `/admin/reservas`: lista de reservas y alta (`AdminReservasPage.tsx`; `api/operations.ts:23-36`).
9. `/admin/tareas`: lista de tareas de personal (`AdminTareasPage.tsx`; `api/operations.ts:38-41`).
10. `/porteria`: visitantes y paquetes pendientes (`PorteriaPage.tsx`; `api/operations.ts:57-66`).
11. Validación de respuestas con schemas de `@gestiaph/contracts` (`api/council.ts:20`, `api/finance.ts:8`, `api/governance.ts:9,21`, `api/operations.ts:12`).
12. Caché de consultas con TanStack Query, `staleTime` 30 s, `retry` 1 (`apps/web/src/main.tsx:8-12`).
13. Health del contenedor: `GET /health` en nginx (`nginx.conf:7-10`) y `public/health`.

## Modelo de dados
Sin datos propios. Todo estado vive en la API (ver `apps-api.md`). Estado de cliente: `localStorage` para la sesión dev (`dev-session.ts:2-3`).

## API e contratos
Llamadas reales desde la web (verificadas):

| Página / función | Método y ruta | Archivo:línea |
| --- | --- | --- |
| Aprobaciones | GET /v1/governance/approvals | `api/governance.ts:8` |
| Voto | POST /v1/governance/approvals/:id/vote | `api/governance.ts:13-16` |
| Rendición | GET /v1/governance/rendicion-status | `api/governance.ts:20` |
| Calendario | GET /v1/obligations | `api/operations.ts:11` |
| PQRS listar / crear | GET /v1/pqrs; POST /v1/pqrs | `api/operations.ts:16`, `:21` |
| Reservas listar / crear | GET /v1/reservations; POST /v1/reservations | `api/operations.ts:25`, `:36` |
| Tareas | GET /v1/workforce/tasks | `api/operations.ts:40` |
| Incidentes | GET /v1/security/incidents; POST | `api/operations.ts:45`, `:54` |
| SAC | GET /v1/sac/tickets | `api/operations.ts:58` |
| Portería | GET /v1/porteria/visitors | `api/operations.ts:62` |
| Paquetes | GET /v1/parcels/pending | `api/operations.ts:66` |
| Cierre de mes | GET /v1/finance/month-close | `api/finance.ts:5` |
| Consejo | GET /v1/council/dashboard-summary | `api/council.ts` |

Nota: la UI no llama a `PATCH /v1/workforce/tasks/:id` (ausente en `api/operations.ts`). [INFERENCE: no se muestra cambio de estado en la página].

Contratos: `@gestiaph/contracts/{council,finance,governance,operations,reservations,security,workforce}` (`apps/web/src/api/*.ts`). Ver `packages-contracts.md`.

## Integrações e eventos
- Proxy de desarrollo (`vite.config.ts:8-11`): `/v1` y `/api/auth` a `127.0.0.1:3000`.
- Producción (nginx): `location /v1/` → `http://api:3000/v1/` (`nginx.conf:12-17`).
- Producción (nginx): `location /api/auth/` → `http://api:3000/api/auth/` (`nginx.conf:29-30`). Corregido en WEB-1.
- Sin eventos ni websockets.

## Estado real no repo (evidência)
- Rutas: 25 `path:` declarados en `apps/web/src/features/*/routes.ts` (admin, auth, consejo, directorio, inicio, plataforma, porteria, proveedor, residente). `apps/web/src/App.tsx` las monta: `:35` (`route.path`), `:59` (`<Route>` por feature), `:61` (`*` → `NotFoundPage`).
- Páginas: `apps/web/src/features/*/pages/` (25 archivos `.tsx`). `apps/web/src/pages/` no existe.
- Locales: `apps/web/src/locales/es-CO.ts` (único idioma; copy en es-CO, sin revisión legal).
- Build: `apps/web/Dockerfile` (multi-stage: `oven/bun:alpine` → build Vite → `nginx:alpine`; copia `nginx.conf` y `public/health`; `EXPOSE 80`; healthcheck wget `/health`).
- `apps/web/vite.config.ts:4-16`: puerto 5173, `outDir dist`.
- Tests: ninguno en `apps/web` (grep `*.test.*` vacío).
- Login: `auth/client.ts` usado por `LoginPage`, `SignUpPage`, `AuthGate` y `SidebarAccount`.
- Copy `home.lead` dice "Slice E1 — P0/P1 auditoría (dev fixtures)" (`locales/es-CO.ts:12`): el texto declara que son fixtures.

Problemas observados:
1. Resuelto: nginx enruta `/api/auth/` (`nginx.conf:29`).
2. `DevSessionPanel` se monta en `AppShell.tsx:128` y en páginas de admin, consejo y portería. Devuelve `null` sin `DEV_AUTH_BYPASS` (`components/DevSessionPanel.tsx:22`), y `devAuthHeaders` no envía cabeceras dev (`api/dev-session.ts:18`).
3. `apps/web/src/api/client.ts:4-9` ignora errores no-JSON (`res.json().catch`) y devuelve `res.statusText`; no distingue 401/403 en la UI.
4. Copy del consejo: "Cargando resumen…", "No pudimos cargar el tablero…" (`locales/es-CO.ts:26-27`). Copy operativo, no marketing.

## Regras e testes (RN-/T-)

| ID | Regra | Fonte |
| --- | --- | --- |
| RN-1 | Todo texto de interfaz de `apps/web` en `locales/es-CO.ts` usa tratamiento **usted** (su, usted, imperativo formal); no aparecen formas de tú (tú, tu, te, ti, tuyo) ni voseo. | [marca-gestiaph.md](../product/marca-gestiaph.md) (Tratamiento: usted en todo el material B2B); [apps-marketing.md](apps-marketing.md) (misma persona en el sitio) |

| ID | Teste | Defeito que pega | RN |
| --- | --- | --- | --- |
| T-1 | `apps/web/src/locales/es-CO-usted.test.ts` recorre todas las cadenas de `es-CO.ts` y falla si alguna contiene forma de tú o voseo. | Cadena con "tu cuenta" o "ingresa" reintroducida en el locale. | RN-1 |

## Critérios de aceite para desenvolvimento
1. Cumplido: `nginx.conf:29-30` enruta `/api/auth/` a la API. Falta prueba de integración con `docker compose up`.
2. Cada ruta de `App.tsx` renderiza con datos de la API mock y muestra el error de `es-CO` cuando la API responde 403.
3. Respuestas inválidas de la API (schema incorrecto) fallan con error visible: `parse` lanza y la página muestra `error`.
4. Sin `DEV_AUTH_BYPASS` (build sin `VITE_GESTIAPH_DEV_AUTH=1`), `DevSessionPanel` no se renderiza (`components/DevSessionPanel.tsx:22`). Cumplido en código; verificar en build de producción.
5. Build `bun run --cwd apps/web build` produce `dist/index.html` sin errores de tipos.

## Riscos e dependências (máx 5)
1. Login cubre sólo email y contraseña; sin recuperación de contraseña en UI (la ruta `/restablecer` del ADR-025 no existe en la web).
2. Dependencia de fixtures de la API: datos de demo, no reales.
3. Riesgo: `/api/auth/` sin prueba de integración; una regresión en nginx pasaría sin aviso.
4. Copy del consejo y de portería sin revisión legal (G-LEGAL-MKT aplica a marketing; G-OPS para portería).
5. Sin tests en la web: regresiones de navegación no detectadas por CI (`ci.yml` no ejecuta `apps/web`).

## Fora de escopo nesta fase
- Recuperación de contraseña en UI (ADR-025).
- Rutas de M1, M3 completo, M5 completo, M6, M8, M9 (pago), M22, M33 (SAC) en UI.
- Sitio público y copy de marketing (`apps/marketing`).
- PWA, app nativa, offline.
- Cambio de estado de tareas desde UI (PATCH existe en API).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependencia de gate)
- WEB-1: Cumplido. nginx enruta `/api/auth/` y `/auth/` fue retirado. E0. G-TENANT.
- WEB-2: Cumplido en login, registro y guarda de sesión (`LoginPage`, `SignUpPage`, `AuthGate`). Pendiente: recuperación de contraseña. E1. G-TENANT.
- WEB-3: Cumplido en código: `DevSessionPanel` sólo se renderiza con `DEV_AUTH_BYPASS`. E0. G-TENANT.
- WEB-4: Mostrar 401/403 distintos y acción de cambio de copropiedad. E1. G-COUNCIL-SHELL.
- WEB-5: Cambio de estado de tareas (PATCH) en `/admin/tareas`. E1. G-OPS.
- WEB-6: Ruta `/consejo/obligaciones` y calendario conectados a M44 real. E5. G-OBLIGATIONS-CAL.
- WEB-7: Tests de componentes para las 9 rutas. E1. G-DOC-E0.
- WEB-8: Ruta de SAC L0/L1/L2 con PII enmascarada. E1–E2. G-SAC-TIER.
- WEB-9: Revisión legal del copy de consejo y PQRS antes de GA. E2. G-LEGAL-PQRS, G-LEGAL-MKT.
