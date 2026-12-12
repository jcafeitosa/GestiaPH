---
title: Análise doc oficial — Bun, Elysia, Better Auth
status: accepted
last_verified: 2026-12-08
locale: pt-BR
sources_official:
  - https://bun.sh/docs
  - https://elysiajs.com/
  - https://www.better-auth.com/docs
project_refs:
  - apps/api/package.json
  - auth/auth.ts
  - ADR-001-multi-tenant-rls.md
---

# O que a documentação oficial recomenda (2026-12-08)

Versões **npm/bun local** no momento da análise:

| Pacote | Repo `apps/api` | Latest npm (`npm view`) | Alinhado |
| --- | --- | --- | --- |
| `elysia` | ^1.4.32 | 1.4.32 | Sim |
| `@elysiajs/cors` | ^1.4.3 | 1.4.3 | Sim |
| `better-auth` | ^1.7.30 | 1.7.30 | Sim |
| Bun runtime | 1.4.5 (`bun --version`) | — | Usar imagem `oven/bun:1` ou `alpine` com pin no CI |

---

## 1. Bun (runtime)

**Docs:** [bun.sh/docs](https://bun.sh/docs) · [HTTP Server](https://bun.sh/docs/runtime/http/server) · [Docker](https://bun.sh/docs/guides/ecosystem/docker).

### Recomendações oficiais relevantes

| Tópico | Oficial | GestiaPH |
| --- | --- | --- |
| Servidor HTTP | `Bun.serve` (routes, `idleTimeout`, `server.timeout(req, 0)` para SSE/streams) | **Elysia** chama `Bun.serve` via `app.listen()` — não duplicar `Bun.serve` paralelo na API |
| Testes | `bun test` | Já em `package.json` / CI |
| Docker | Multi-stage: `bun install --frozen-lockfile`, copiar `bun.lock`, `USER bun` | `Dockerfile` atual é mínimo — **evoluir** para guia oficial (lockfile + install em stage) |
| `idleTimeout` | Default 10s — streams longos precisam `server.timeout(req, N)` ou `idleTimeout` maior | Webhooks Wompi, exports PQRS: rever **antes E1** se handlers >10s sem bytes |
| Full-stack HTML | `bun --hot` + import HTML | **Não** para API; marketing = Astro, SaaS = Vite ([ADR-009](../architecture/adr/ADR-009-astro-public-saas-spa.md)) |

### Não recomendado para este projeto

- Reescrever API em `Bun.serve` puro sem Elysia (perde tipos, macros, plugins).
- `bun:sqlite` como auth DB (já decidido PostgreSQL + RLS ADR-001).

---

## 2. Elysia (framework HTTP)

**Docs:** [elysiajs.com](https://elysiajs.com/) · [Best Practice](https://elysiajs.com/essential/best-practice) · [Better Auth integration](https://elysiajs.com/integrations/better-auth).

### Padrão oficial Better Auth + Elysia

```ts
// Canônico (doc Elysia + Better Auth)
const betterAuthPlugin = new Elysia({ name: 'better-auth' })
  .mount('/auth', auth.handler)
  .macro({
    auth: {
      async resolve({ status, request: { headers } }) {
        const session = await auth.api.getSession({ headers })
        if (!session) return status(401)
        return { user: session.user, session: session.session }
      },
    },
  })

const app = new Elysia()
  .use(cors({ origin: APP_ORIGIN, credentials: true, /* ... */ }))
  .use(betterAuthPlugin)
  .get('/v1/tenant/ping', ({ user }) => user, { auth: true })
```

### Gap vs `apps/api` hoje

| Item | Código atual | Recomendado (oficial) | Prioridade |
| --- | --- | --- | --- |
| Montagem auth | `.all('/auth/*', authHandler)` | `.mount('/auth', auth.handler)` + `basePath` no Better Auth | E0.2 |
| Sessão nas rotas | Headers dev `GESTIAPH_E0_DEV_AUTH` | Macro `auth` + `auth.api.getSession` em prod | E0.2 |
| Estrutura | Rotas flat em `src/` | Módulos por feature (`src/modules/tenant/`, …) [best practice] | E0→E1 |
| Validação | Manual JSON | `Elysia.t` nas rotas **e** Zod em `packages/contracts` (Zod = share com React; Typebox/t nas rotas HTTP) | E0.2 |
| OpenAPI | — | **`@elysiajs/openapi`** (doc integração Better Auth) + plugin `openAPI()` no Better Auth | E0.2 |
| CORS | `cors()` sem opções | `credentials: true`, `origin` explícito (`app.gestiaph.co`), headers necessários | E0.2 |
| Testes | `bun test` direto | `app.handle(new Request(...))` para rotas Elysia [best practice] | Manter |

### CORS (oficial Better Auth + Elysia)

Origem do SPA deve estar listada; `credentials: true`; métodos `GET, POST, PUT, DELETE, OPTIONS`; headers `Content-Type`, `Authorization` (e `X-Coproperty-Id` no nosso domínio).

---

## 3. Better Auth (autenticação)

**Docs:** [better-auth.com/docs](https://www.better-auth.com/docs) · [Elysia](https://www.better-auth.com/docs/integrations/elysia) · [Drizzle adapter](https://www.better-auth.com/docs/adapters/drizzle) · [Session](https://www.better-auth.com/docs/concepts/session-management) · [Organization plugin](https://www.better-auth.com/docs/plugins/organization).

### O que já está alinhado (`auth/auth.ts`)

| Config | Oficial | Projeto |
| --- | --- | --- |
| `drizzleAdapter(db, { provider: 'pg' })` | Suportado | OK (import legacy `better-auth/adapters/drizzle` ainda funciona; doc pede pacote **`@better-auth/drizzle-adapter`**) |
| `session.expiresIn` / `updateAge` | Sliding session | 7d / 1d — OK |
| `session.cookieCache` | Reduz hits DB | `enabled: true`, `maxAge: 5min` — OK |
| `advanced.cookiePrefix` | Custom prefix | `gestiaph` — OK |
| `emailAndPassword` | Habilitar explícito | OK; **`requireEmailVerification: false`** — mudar para `true` em prod CO |

### Migrar para doc “latest” (recomendado E0.2)

1. **Adapter:** `import { drizzleAdapter } from '@better-auth/drizzle-adapter'` (dependência explícita no `package.json`).
2. **Schema:** `bun x auth@latest generate` → mesclar com `schema.ts` Drizzle; `drizzle-kit generate` / migrate.
3. **Joins:** `advanced.database.joins: true` após relações Drizzle geradas (ganho 2–3× em `get-session` / org — doc adapter).
4. **Montagem URLs:**  
   - `basePath: '/api'` no Better Auth + `.mount('/auth', handler)` → rotas em **`/auth/api/*`**.  
   - Client React: `baseURL` = `https://api.gestiaph.co/auth/api` (ou path único documentado no `.env`).
5. **OpenAPI auth:** plugin `openAPI()` from `better-auth/plugins` + merge em `@elysiajs/openapi`.

### Multi-tenant GestiaPH (ADR-001) + plugins oficiais

| Necessidade produto | Mecanismo oficial | Decisão CEO |
| --- | --- | --- |
| Usuário em N copropiedades | **Organization** plugin + `setActiveOrganization` / `activeOrganizationId` na session | **Organização = `coproperty_id`** (1 org por conjunto); metadata `management_company_id` |
| Papéis `admin_ph`, `porteria`, … | `organization` + **custom access control** (`createAccessControl`, roles PH) | Definir em E0.2; não usar só `owner/admin/member` default |
| Convites administradora | `inviteMember`, hooks `organizationHooks` | Alinha playbook onboarding L1/L2 |
| Troca copropiedad ativa | `authClient.organization.setActive` **ou** manter `POST /v1/session/active-coproperty` que valida membership e seta RLS | Unificar: session `activeOrganizationId` = fonte para `SET LOCAL` |
| Revogação imediata (portería) | `cookieCache` atrasa revogação até 5min | Ops críticos: `disableCookieCache: true` ou `maxAge` menor; ou Redis `secondaryStorage` E2 |

### Sessão e escala (roadmap)

| Recurso oficial | Quando |
| --- | --- |
| `session.deferSessionRefresh: true` | Read replicas PostgreSQL |
| `secondaryStorage` (Redis) + `storeSessionInDatabase: true` | E2 — Pico logins multi-conjunto |
| `crossSubDomainCookies` | Quando `app.` + `api.` em `.gestiaph.co` (hoje `enabled: false` — correto até spike) |
| `trustedOrigins: [api, app, marketing]` | Antes staging público |

### Segurança (doc sessão)

- Cookie cache **não** revoga instantaneamente em outros dispositivos — documentado; aceitável com `maxAge` 5min ou desligar para rotas sensíveis.
- 2FA / passkeys: plugins Better Auth — backlog pós-E1 (conselho / pagos).

---

## 4. Matriz “adotar agora” vs “depois”

| Ação | Fonte | Épica |
| --- | --- | --- |
| `.mount('/auth')` + plugin macro `auth` | Elysia + Better Auth | **E0.2** |
| `@better-auth/drizzle-adapter` + `auth generate` | Better Auth Drizzle | **E0.2** |
| CORS credentials + `trustedOrigins` | Integração Elysia | **E0.2** |
| `@elysiajs/openapi` + Better Auth `openAPI()` | Elysia integration | **E0.2** |
| Organization plugin + AC roles PH | Better Auth plugins | **E0.2–E0.3** |
| `advanced.database.joins: true` | Drizzle adapter | Pós-gerar schema |
| Docker multi-stage + `bun.lock` | Bun Docker guide | **E0.2** |
| Redis `secondaryStorage` | Session docs | **E2** |
| `idleTimeout` / streaming | Bun server | **E1** (webhooks longos) |

---

## 5. Referências cruzadas no repo

- ADR tenant: [ADR-001](../architecture/adr/ADR-001-multi-tenant-rls.md)
- Inventário stacks: [inventario-stacks-backend-frontend.md](inventario-stacks-backend-frontend.md)
- Gate E0: [acta-gate-4-e0-codigo.md](../archive/2026-12/programa/acta-gate-4-e0-codigo.md)

**Nota:** Isto é síntese de documentação oficial consultada em 2026-12-08; não substitui leitura das páginas ao implementar cada item.