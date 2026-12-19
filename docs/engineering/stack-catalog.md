---
title: Catálogo de stacks — documentação oficial
status: accepted
last_verified: 2026-12-11
---

# Catálogo de stacks e bibliotecas

**Mandato para agentes:** ao escolher versão, API ou padrão de uma stack listada aqui (ou ao adicionar dependência nova), **consultar primeiro a documentação oficial** abaixo e usar a **versão latest estável** publicada pelo fabricante — não treinar peso do modelo, blogs nem snippets desatualizados.

Registrar em PR/issue: stack, versão verificada, URL da doc consultada (seção específica, se houver).

## Como verificar “latest”

| Origem | Comando / fonte |
| --- | --- |
| npm (pacote) | `npm view <nome> version` |
| Bun (runtime) | [bun.sh](https://bun.sh/) e tag `oven/bun` no Docker Hub |
| Imagem Docker oficial | Hub da imagem + [tags](https://hub.docker.com/) (`<imagem>:alpine` ou `latest` conforme a linha abaixo) |
| PostgreSQL | [postgresql.org/versioning](https://www.postgresql.org/support/versioning/) |
| Redis | [redis.io/docs](https://redis.io/docs/) / releases GitHub |
| Mosquitto | [mosquitto.org](https://mosquitto.org/) / tags `eclipse-mosquitto` |
| nginx | [nginx.org](https://nginx.org/) / tag `nginx:alpine` |
| GitHub Actions | [actions/releases](https://github.com/actions) nas major `@v4`, `@v6`, etc. |
| Graphify (PyPI) | `pypi=…` em `.graphify/VERSION` + [Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify) |
| Python (Graphify) | [python.org/downloads](https://www.python.org/downloads/) — mínimo 3.10, preferir latest 3.12+ |

Após verificar, atualizar `last_verified` neste arquivo se mudar pin no repo.

## Runtime e plataforma

| Stack | Papel no GestiaPH | Documentação oficial | Linha de versão no repo |
| --- | --- | --- | --- |
| **Bun** | Runtime da API | https://bun.sh/docs | Imagen base `ghcr.io/jcafeitosa/gestiaph-mirror/bun:1.4.5-alpine@sha256:…` (espejo de `oven/bun`, construido por [`infra/images/bun/Dockerfile`](../../infra/images/bun/Dockerfile)); CI `oven-sh/setup-bun` fijado por SHA con `bun-version: 1.4.5` |
| **Bun** (tooling raiz) | Workspaces, scripts, `bun test`, Graphify scripts | https://bun.sh/docs | `packageManager` `bun@1.4.5`; único `bun.lock` na raiz; CI `oven-sh/setup-bun` latest |
| **Python** | Graphify venv | https://docs.python.org/3/ | ≥ 3.10; CI 3.12 |
| **Docker** | Build e deploy | https://docs.docker.com/ | Engine local |
| **Docker Compose** | Stack local | https://docs.docker.com/compose/ | [`compose.yaml`](../../compose.yaml) |

## Dados, cache e IoT

| Stack | Papel | Documentação oficial | Linha de versão no repo |
| --- | --- | --- | --- |
| **PostgreSQL** | Dados transacionais | https://www.postgresql.org/docs/current/ | `postgres:alpine` |
| **Redis** | Cache / filas | https://redis.io/docs/ | `redis:alpine` |
| **Eclipse Mosquitto** | Broker MQTT (IoT) | https://mosquitto.org/documentation/ | `eclipse-mosquitto:latest` |
| **SeaweedFS** | Armazenamento S3-compatível (documentos na CI, gravações LiveKit no perfil de desenvolvimento) | https://github.com/seaweedfs/seaweedfs/wiki/Amazon-S3-API · https://github.com/seaweedfs/seaweedfs/wiki | `chrislusf/seaweedfs:4.58` (pin por digest em `compose.yaml` e nas duas CIs de `ci.yml`). Verificado em 2026-12-15: última release `4.58` (`gh release view -R seaweedfs/seaweedfs`), tag `latest` com o mesmo digest, `weed version` na imagem = 4.58 |
| **MQTT (protocolo)** | Contrato dispositivos | https://mqtt.org/mqtt-specification/ | OASIS MQTT 5 quando suportado |

## Hardware control de acceso (integración)

Consultar doc del fabricante **antes** de codificar adaptadores; matriz de compatibilidad en [integracion-hardware-acceso.md](integracion-hardware-acceso.md).

| Fabricante | Papel | Documentación oficial |
| --- | --- | --- |
| **ZKTeco** | Lectores biométricos / PUSH | https://www.zkteco.com/en/API |
| **Hikvision** | ISAPI / control de acceso | https://www.hikvision.com/en/support/download/sdk/ |
| **Dahua** | ACS / SDK | https://www.dahuasecurity.com/support/downloadCenter |
| **HID Global** | Lectores / plataforma acceso | https://www.hidglobal.com/solutions/access-control-software |
| **Suprema** | BioStar 2 | https://www.supremainc.com/en/support/development-tools.asp |

## Edge e entrega

| Stack | Papel | Documentação oficial | Linha de versão no repo |
| --- | --- | --- | --- |
| **nginx** | Entrega Astro + SPA | https://nginx.org/en/docs/ | `nginx:alpine` |
| **nginx (pacotes Alpine da imagem web)** | nginx e módulos de nginx.org/packages/alpine/v3.24/main (chave na base) | https://nginx.org/en/linux_packages.html#Alpine | `nginx 1.30.9-r1` (apk, fixo; ver `apps/web/Dockerfile`) |

## Frontend (público + SaaS)

Decisão: [ADR-009](../architecture/adr/ADR-009-astro-public-saas-spa.md) · Debate [debate-stacks-fullstack.md](../archive/2026-12/programa/debates/debate-stacks-fullstack.md) · Inventário [inventario-stacks-backend-frontend.md](inventario-stacks-backend-frontend.md).

| Stack | Papel | Documentação oficial | App |
| --- | --- | --- | --- |
| **Astro** | Sitio público CO (SSG) | https://docs.astro.build/ | `apps/marketing` (`astro@7.4.14`, verificado 2026-12-10) |
| **@astrojs/react** | Ilhas React no sitio público. Versão **7.1.9**, verificada 2026-12-10 | https://docs.astro.build/en/guides/integrations-guide/react/ | `apps/marketing` |
| **Vite** | Build SPA SaaS | https://vite.dev/ | `apps/web` |
| **React** | UI autenticada (dashboards) e ilhas do sitio público. Latest npm `react` e `react-dom` 19.3.1 (verificado 2026-12-10). Por app: `apps/web` declara `^19.2.1`; `apps/marketing` declara `^19.3.1` | https://react.dev/ | `apps/web`, `apps/marketing` |
| **TanStack Query** | Cache/fetch REST API | https://tanstack.com/query/latest | `apps/web` |
| **TanStack Table** 9.3.1 | Tablas headless: orden, paginación y visibilidad de columnas en `DataTable`. Verificado 2026-12-10 | https://tanstack.com/table/latest | `apps/web` |
| **Inter Variable** (fontsource, UI text) | Fonte de interface do painel, alinhada ao marketing. `@fontsource-variable/inter` 5.3.1 (latest publicada, verificada 2026-12-10). Self-hosted, sem CDN | https://fontsource.org/fonts/inter | `apps/web` |
| **Space Grotesk Variable** (fontsource, títulos) | Fonte de títulos, alinhada ao marketing. `@fontsource-variable/space-grotesk` 5.3.1 (latest publicada, verificada 2026-12-10). Self-hosted | https://fontsource.org/fonts/space-grotesk | `apps/web` |
| **tesseract.js** 7.0.0 (Apache-2.0) | OCR no dispositivo para a MRZ da cédula digital (M3 portería), offline; worker e core copiados para `dist/ocr` no build (sem CDN). `npm view tesseract.js version` = 7.0.0 (verificado 2026-12-10) | https://tesseract.js.projectnaptha.com/ | `apps/web` |
| **@tesseract.js-data/eng** 1.0.0 (pacote MIT; dados `eng.traineddata` Apache-2.0) | Idioma inglês `4.0.0_best_int` para o OCR da MRZ, copiado no build. Verificado 2026-12-10 | https://www.npmjs.com/package/@tesseract.js-data/eng | `apps/web` |
| **Recharts** (gráficos do shadcn `chart`) | Gráficos dos dashboards no padrão shadcn dashboard-01. `recharts` 3.11.3 (latest publicada, verificada 2026-12-10). Substitui echarts gradualmente, conforme os dashboards migram | https://recharts.github.io/en-US/api/ | `apps/web` |
| **@dnd-kit/core, sortable, modifiers, utilities** | Arrastar e soltar da tabela do dashboard-01. `core` 6.3.1, `sortable` 10.0.0, `modifiers` 9.0.0, `utilities` 3.2.2 (latest publicadas, verificadas 2026-12-10) | https://docs.dndkit.com | `apps/web` |
| **@tabler/icons-react** | Ícones do bloco dashboard-01. 3.56.0 (latest publicada, verificada 2026-12-10) | https://tabler.io/icons | `apps/web` |
| **Tailwind CSS + @tailwindcss/vite** | Estilos marketing + app. `tailwindcss` 4.3.5 e `@tailwindcss/vite` 4.3.5 (dev), verificados 2026-12-10. `apps/web/src/styles.css` e `apps/marketing/src/styles/global.css` importam `tailwindcss` (preflight completo) e `tw-animate-css` 1.4.0 (dev) | https://tailwindcss.com/docs/installation/using-vite | `apps/marketing`, `apps/web` |
| **React Router DOM** | Routing SPA por persona. `apps/web` declara `^7.9.5`; latest publicada **7.18.7** (`npm view react-router-dom version`, verificado 2026-12-10). Subir a faixa em PR dedicado | https://reactrouter.com/ | `apps/web` |
| **shadcn/ui (CLI, componentes copiados)** | Gera componentes em `apps/web/src/ui` (sem runtime de biblioteca). Versão **4.24.1** (latest publicada em 2026-12-04; fixada também no MCP em `.mcp.json` como `shadcn@4.24.1` — nunca `@latest` (#454); ao adicionar componentes, usar a versão fixada e subir o pin junto). Os imports usam `@/lib/utils` (`cn()` local em cada app). A CLI sugere o pacote npm `cn`: não adotado | https://ui.shadcn.com/docs (CLI: https://ui.shadcn.com/docs/cli · MCP do registry: https://ui.shadcn.com/docs/registry/mcp) | `apps/web` (dev) |
| **motion** (animação React, substitui framer-motion) | Animações dos componentes do SaaS (`apps/web`). Versão **15.0.2**, latest verificada no npm em 2026-12-10. Import oficial: `motion/react`. Requisito: React 18.2 ou superior | https://motion.dev/docs/react-installation | `apps/web` |
| **Space Grotesk Variable** (fontsource, títulos) | Títulos do site público e do painel, alinhados ao `apps/web`. `@fontsource-variable/space-grotesk` 5.3.1 (latest publicada, verificada 2026-12-10). Self-hosted, sem CDN. Licença SIL OFL 1.1 | https://fontsource.org/fonts/space-grotesk | `apps/marketing` |
| **Inter Variable** (fontsource, UI e corpo) | Corpo e UI do site público, alinhados ao `apps/web`. `@fontsource-variable/inter` 5.3.1 (latest publicada, verificada 2026-12-10). Self-hosted, sem CDN. Licença SIL OFL 1.1 | https://fontsource.org/fonts/inter | `apps/marketing` |
| **radix-ui** (monopacote, primitives do shadcn) | Primitives acessíveis (Dialog, DropdownMenu, AlertDialog, Slot) usados por `apps/web/src/ui`. Usa o pacote unificado `radix-ui`, não `@radix-ui/react-*` por pacote. Versão **1.8.4**, verificada 2026-12-10 | https://www.radix-ui.com/primitives/docs/overview/introduction | `apps/web`, `apps/marketing` |
| **tw-animate-css** | Animações utilitárias importadas por `apps/web/src/styles.css`. Versão **1.4.0** (dev), verificada 2026-12-10 | https://www.npmjs.com/package/tw-animate-css | `apps/web` (dev), `apps/marketing` (dev) |
| **lucide-react** | Ícones dos componentes. Versão **1.89.0**, verificada 2026-12-10 | https://lucide.dev/guide/packages/lucide-react | `apps/web`, `apps/marketing` |
| **class-variance-authority** | Variantes de componentes (`cva`). Versão **0.7.1**, verificada 2026-12-10 | https://cva.style/docs | `apps/web`, `apps/marketing` |
| **clsx** e **tailwind-merge** | Composição de classes via `cn()` em `src/lib/utils.ts` de cada app (função local, não o pacote npm `cn`). Versões **clsx 2.1.1** e **tailwind-merge 3.7.3**, verificadas 2026-12-10 | https://github.com/lukeed/clsx · https://github.com/dcastil/tailwind-merge | `apps/web`, `apps/marketing` |
| **Apache ECharts** (`echarts`, tree-shaken por `echarts/core`) | Gráficos del dashboard SaaS. Versión **6.1.0** (`npm view echarts version`), verificada 2026-12-10. Sin wrappers de terceros (`echarts-for-react` no adoptado). Carga diferida en chunk propio | https://echarts.apache.org/en/index.html · https://echarts.apache.org/handbook/en/basics/import | `apps/web` |
| **Playwright Test** | E2E do site público e do SaaS | https://playwright.dev/docs/ci · https://playwright.dev/docs/test-webserver | `@playwright/test` **1.66.0** (latest estável, verificada em 2026-12-11 via `npm view`) |
| **axe-core Playwright** | Verificações automatizadas WCAG nos testes E2E | https://playwright.dev/docs/accessibility-testing · https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright | `@axe-core/playwright` **4.14.1** (latest estável, verificada em 2026-12-11 via `npm view`) |

## Integrações externas (Colombia — doc oficial antes de código)

| Serviço | Papel | Documentação oficial |
| --- | --- | --- |
| **LiveKit React** | Componentes e hooks React do LiveKit para `apps/web` (`@livekit/components-react` 2.9.26) e cliente `livekit-client` 2.26.3 (npm, verificado 2026-12-10) | https://docs.livekit.io/reference/components/react/ · https://docs.livekit.io/reference/client-sdk-js/ |
| **LiveKit** | Servidor SFU WebRTC (ADR-028, licença Apache-2.0 verificada no repo oficial); SDK server `livekit-server-sdk` 2.20.2 (npm, verificado 2026-12-10); imagem `livekit/livekit-server:v1.13.11` (Docker Hub, snapshot 2026-10-26) | https://docs.livekit.io/ · https://github.com/livekit/livekit · https://docs.livekit.io/reference/server-sdk-js/ |
| **Web Push (VAPID)** | Notificações push web/PWA, self-hosted, atrás de `PushProvider` (FCM e APNs depois); biblioteca `web-push` 4.0.0 (npm, verificado 2026-12-10) | https://github.com/web-push-libs/web-push · https://developer.mozilla.org/en-US/docs/Web/API/Push_API · RFC 8292 (VAPID): https://www.rfc-editor.org/rfc/rfc8292 |
| **Wompi** | Pasarela pagos COP | https://docs.wompi.co/ |
| **WhatsApp vía Baileys** (no oficial) | Mensajería conjunto — decisión D6 (Julio, 2026-12-12): nunca API oficial/BSP; detalle y versión fijada en la fila Baileys de «Bibliotecas previstas» | https://github.com/WhiskeySockets/Baileys · [ADR-010](../architecture/adr/ADR-010-whatsapp-baileys.md) |
| **DIAN / PT facturación** | Factura electrónica (tenant) | Documentación del PT elegido + normativa DIAN vigente |

Guías internas: [integracion-wompi.md](integracion-wompi.md), [integracion-comunicaciones-whatsapp.md](integracion-comunicaciones-whatsapp.md).

## Bibliotecas previstas (adotar só em latest quando entrarem no código)

| Stack | Uso previsto | Documentação oficial |
| --- | --- | --- |
| **Elysia** | Framework HTTP da API | https://elysiajs.com/ | `elysia@1.4.x` em `apps/api` (verificado 2026-12-08) |
| **@elysiajs/openapi** | OpenAPI `/v1` com Scalar em `/openapi` (spec em `/openapi/json`) | https://elysiajs.com/plugins/openapi | `@elysiajs/openapi@1.4.17` em `apps/api`, registrado em `app.ts`. Substitui `@elysiajs/swagger` |
| **Better Auth Drizzle adapter** | Adapter Drizzle embutido em `better-auth` | https://www.better-auth.com/docs/adapters/drizzle | Mantido `better-auth/adapters/drizzle` (sem dependência extra). Não adotado `@better-auth/drizzle-adapter` |
| **pino** | Logs JSON API | https://getpino.io/ | Não adotado: `console` nativo até E0 exigir log estruturado |
| **@nats-io/jetstream** | Cliente NATS JetStream (eventos, ADR-020) | https://github.com/nats-io/nats.js · https://docs.nats.io/using-nats/developer/develop_jetstream | 3.5.0 (`npm view`, pesquisa desta sessão). Exige Node ≥ 22. Compatibilidade com Bun [NÃO VERIFICADO]. Antes do código: teste no runtime do worker |
| **nats-server** | Broker JetStream (ADR-020) | https://docs.nats.io/ · https://github.com/nats-io/nats-server | v2.15.3 (GitHub releases, pesquisa desta sessão). Licença Apache-2.0. Imagem Docker a fixar no compose; não usar `latest` |
| **TypeScript** | Tipagem front/API | https://www.typescriptlang.org/docs/ | `typescript@^7.0.2` em `apps/api` (`npm view typescript version` = 7.0.2, verificado 2026-12-09). `apps/web` ainda em `^5.9.3`: alinhar em PR dedicado |
| **Biome** | Lint da API (`bun run --cwd apps/api lint`) | https://biomejs.dev/linter/ | `@biomejs/biome@^2.6.10` em `apps/api` (`npm view @biomejs/biome version` = 2.6.10, verificado 2026-12-09). Sem `biome.json`: regras recommended padrão |
| **nodemailer** | Correo de verificación en producción: SMTP Gmail (`smtp.gmail.com:465`, TLS, app password) detrás de `EmailSender` (`apps/api/src/auth/email-sender.ts`). Dev/test: outbox local | https://nodemailer.com/ · [Gmail](https://nodemailer.com/usage/using-gmail/) | `nodemailer@^10.6.5` em `apps/api` (`npm view nodemailer version` = 10.6.5, verificado 2026-12-08). Tipos incluídos no pacote. Node ≥ 20. Decisão do dono: Gmail em produção, com risco aceito |
| **read-excel-file** | Leitura da primeira planilha do .xlsx no import de unidades (M1, RN-5) | https://gitlab.com/catamphetamine/read-excel-file | `read-excel-file@^9.3.29` em `apps/api` (`npm view read-excel-file version` = 9.3.29, verificado 2026-12-18). Licença MIT. Não limita o tamanho descomprimido nem a grade da planilha: só recebe bytes que passaram por `apps/api/src/modules/directorio/xlsx-archive.ts` |
| **fflate** | Monta os .xlsx de teste da API em memória (devDependency) | https://101arrowz.github.io/fflate | `fflate@^0.8.4` em `apps/api` (`npm view fflate version` = 0.8.4, verificado 2026-12-18). Licença MIT |
| **Zod** | Validação dos contratos compartilhados | https://zod.dev/ | `zod@^4.6.7` em `packages/contracts`, `packages/openbot-plugin` e `apps/web` (`apps/web/package.json:25`). Mantido por ser consumido por `apps/web` (não migrado para `t` do Elysia) |
| **Drizzle ORM** | Migrations / SQL type-safe | https://orm.drizzle.team/docs/connect-bun-sql | `drizzle-orm/bun-sql` sobre `Bun.SQL` (sem `pg`). Verificado: consulta real ao Postgres 19 |
| **Better Auth** | Autenticação multi-tenant (server `better-auth` 1.7.30, `basePath` padrão `/api/auth`). Macro Elysia `auth: true` cobre só `GET /v1/me`; as rotas de domínio usam `requireTenantContext`. Decisão e fluxos em [ADR-025](../architecture/adr/ADR-025-better-auth-ponta-a-ponta.md) | https://www.better-auth.com/docs/integrations/elysia | Server em `apps/api/src/auth/auth.ts`. Client React em `apps/web/src/auth/client.ts` (`better-auth/react`, `basePath` padrão, mesma origem via proxy Vite `/api/auth`). Versão do client igual à do server |
| **@modelcontextprotocol/sdk** | MCP stdio bridge (`packages/openbot-plugin`) | https://modelcontextprotocol.io/ · spec [2025-06-18](https://modelcontextprotocol.io/specification/2025-06-18) · `npm view @modelcontextprotocol/sdk version` |
| **MCP Streamable HTTP** | Servidor canónico `POST\|GET /v1/agents/mcp` | [Transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports) · [Authorization](https://modelcontextprotocol.io/specification/2025-06-18/basic/authorization) · [ADR-016](../architecture/adr/ADR-016-agent-connectivity-mcp-a2a.md) |
| **OAuth 2.1 + RFC 9728/8414** | Descoberta MCP Bearer | https://datatracker.ietf.org/doc/html/rfc9728 · https://datatracker.ietf.org/doc/html/rfc8414 |
| **Google A2A (Agent2Agent)** | Agent Card `/.well-known/agent-card.json` | https://github.com/a2aproject/A2A · complementa MCP (não substitui tools) |
| **@gestiaph/openbot-plugin** | Marketplace / MCP tools → `apps/api` | [integracion-openbot-plugin.md](integracion-openbot-plugin.md) · [ADR-015](../architecture/adr/ADR-015-integracao-openbot-plugin.md) · [ADR-016](../architecture/adr/ADR-016-agent-connectivity-mcp-a2a.md) |
| **Model Context Protocol** | Tools salida proveedores + entrada agentes | https://modelcontextprotocol.io/ · [ADR-017](../architecture/adr/ADR-017-external-services-mcp-adapters.md) · [mcp-adapters-catalog.md](mcp-adapters-catalog.md) |
| **Bancolombia APIs** | INT-BANK-BCOL conciliación M35 | https://developer.bancolombia.com/ · [integracion-bancos-colombia-top3-mcp.md](integracion-bancos-colombia-top3-mcp.md) |
| **Davivienda APIs** | INT-BANK-DAV conciliación M35 | Portal developers Davivienda (verificar en contrato) · ibid. |
| **Banco de Bogotá / Aval Open Finance** | INT-BANK-BBOG conciliación M35 | Contrato Grupo Aval / open finance · ibid. |
| **Tauri** o **Electron** | M40 vía A (opcional) | [ADR-014](../architecture/adr/ADR-014-runtime-nativo-sem-orca-openbot.md) |
| **OpenBot** (host, não fork) | M40 vía B — workspace admin | https://github.com/nightly-labs/openbot · ADR-015 |
| **CopilotKit** (`@copilotkit/*`) | UI web M19 **opcional** → GAOS | https://docs.copilotkit.ai/ · **Proibido** fork CopilotKit/OpenBot |
| **Wompi** | Pasarela CO (PSE, tarjeta, Nequi, …); cuota administración | https://docs.wompi.co/docs/colombia/inicio-rapido/ · [integracion-wompi.md](../engineering/integracion-wompi.md) |
| **GestiaPH Sign (M36)** | Firma electrónica **nativa** (PDF, OTP, sellado, plantillas) | [ADR-005](../architecture/adr/ADR-005-firma-electronica-esign.md) · [modulo-firma-electronica-nativa.md](modulo-firma-electronica-nativa.md) |
| **Baileys** (`@whiskeysockets/baileys`) | Cliente WhatsApp Web **não oficial** — decisão D6 (Julio, 2026-12-12): canal WhatsApp do M74 sem API oficial/BSP, número da administradora/condomínio (nunca pessoal), opt-in Ley 2300/1581, ritmo anti-ban, sessão persistida/monitorada, fallback email/push, abstração de canal; risco de ban assumido (worker `integrations/whatsapp/`). Versión fijada **7.1.1** (`npm view` latest; Node ≥ 20; ESM-only). 7.2.0 aparece en docs pero devolvió 404 en el registry: no adoptar sin verificar. | https://github.com/WhiskeySockets/Baileys · https://baileys.wiki/migration/v7 · [ADR-010](../architecture/adr/ADR-010-whatsapp-baileys.md) |
| **Google Workspace APIs** | Gmail, Calendar, Drive M38 | https://developers.google.com/workspace · [integracion-google-workspace.md](integracion-google-workspace.md) · [ADR-006](../architecture/adr/ADR-006-google-workspace-delegation.md) |
| **Swift / SwiftUI** | Apps iOS Residente + Campo | https://developer.apple.com/documentation/swiftui/ · [apps-mobile-ios-android.md](apps-mobile-ios-android.md) |
| **Kotlin / Jetpack Compose** | Apps Android Residente + Campo | https://developer.android.com/develop/ui/compose · [apps-mobile-ios-android.md](apps-mobile-ios-android.md) |
| **Apple Pay** | Wallet en app iOS (residentes) | https://developer.apple.com/apple-pay/ |
| **Google Pay** | Wallet en app Android (residentes) | https://developers.google.com/pay/api/android/overview |
| **APNs** | Push iOS | https://developer.apple.com/documentation/usernotifications |
| **FCM** | Push Android | https://firebase.google.com/docs/cloud-messaging |
| **DIAN — Factura electrónica** | Emisión XML/CUFE, RADIAN, exógena (módulo fiscal M13) | https://www.dian.gov.co/impuestos/factura-electronica · [integracion-dian-mapa-completo.md](integracion-dian-mapa-completo.md) · [dian-facturacion-electronica.md](dian-facturacion-electronica.md) |
| **NIIF (referencia)** | Estados financieros / revelaciones | Marco aplicable con contador — p. ej. [CCPAC](https://www.ccpac.org.co/) |

Ao incluir qualquer pacote **não listado**, adicione uma linha nesta tabela (PR) com link oficial antes de usar em produção.

## Infraestrutura e deploy (ADR-033, I0)

ADR-033 está provisório. Nenhuma linha abaixo cria recurso em nuvem: são ferramentas locais e de IaC esqueleto.

| Stack | Papel | Documentação oficial | Linha de versão no repo |
| --- | --- | --- | --- |
| **Kubernetes (`kubectl`)** | Aplicar manifiestos no clúster local e, depois, no gestionado (I1). `kubectl` v1.37.4, verificado 2026-12-10 em `dl.k8s.io/release/stable.txt`; checksum SHA-256 conferido | https://kubernetes.io/docs/ · https://kubernetes.io/docs/reference/kubectl/ | `scripts/staging-local/`, `infra/deploy/` |
| **Kustomize** | Overlays de `infra/deploy/`. Usado via `kubectl kustomize` / `kubectl apply -k`, que embute Kustomize v5.8.1 no `kubectl` v1.37.4. Versão CLI standalone não fijada | https://kubectl.docs.kubernetes.io/references/kustomize/ · https://kustomize.io/ | `infra/deploy/` |
| **Argo CD** | GitOps: sincroniza `infra/deploy/` e hook PreSync de migração. v3.5.6, verificado 2026-12-10 (release estable en GitHub). Instalación aún no hecha (I1) | https://argo-cd.readthedocs.io/ | `infra/deploy/argocd/` |
| **OpenTofu** | IaC modelado para DigitalOcean (provisorio), validado sin aplicar. v1.13.2, verificado 2026-12-10 (release estable en GitHub); `tofu validate` sin backend pasa | https://opentofu.org/docs/ | `infra/tofu/` |
| **Provider DigitalOcean** (`digitalocean/digitalocean`) | Provider principal de nube (DOKS, Managed PostgreSQL, VPC). 2.111.0, última estable en el registro de OpenTofu, verificado 2026-12-11 | https://registry.terraform.io/providers/digitalocean/digitalocean/latest/docs | `infra/tofu/` |
| **Provider Cloudflare** (`cloudflare/cloudflare`) | Borde, DNS y túnel. 5.30.0, última estable en el registro de OpenTofu, verificado 2026-12-11 | https://developers.cloudflare.com/terraform/ | `infra/tofu/modules/dns` |
| **PostgreSQL (staging local)** | Imagen del StatefulSet local `db`. `postgres:19` con digest verificado 2026-12-10 (`sha256:4ea94de5…cc00e`, Docker Hub, mismo tag que `compose.yaml`) | https://www.postgresql.org/docs/current/ | `infra/deploy/overlays/local-staging/db.yaml` |
| **External Secrets Operator** | Previsto para I1 (ADR-033 §4). No instalado ni fijado en I0: versión no verificada en esta sesión | https://external-secrets.io/ | — |

## Observabilidade (OpenTelemetry, API)

Linha de versão fixada: **0.302.0 do `sdk-node`** (com `sdk-trace` 3.1.2 e exportadores 0.302.0). A linha `@opentelemetry/sdk-trace-node` 2.12.0 é outra geração e **não** entra junto com ela. Verificado em 2026-12-11 com `npm view` e com um carregamento real em Bun 1.4.4 (exporta spans para um endpoint OTLP local; não há coletor nesta verificação).

| Stack | Papel | Documentação oficial | Linha de versão no repo |
| --- | --- | --- | --- |
| **OpenTelemetry JS (API)** | Interface `@opentelemetry/api` 1.10.0 (peer do SDK) | https://opentelemetry.io/docs/languages/js/ | ainda não instalado no `apps/api` (PR de observabilidade, passo 2) |
| **OpenTelemetry SDK Node** | `@opentelemetry/sdk-node` 0.302.0: tracing e métricas | https://opentelemetry.io/docs/languages/js/getting-started/nodejs/ | idem |
| **OTLP trace exporter** | `@opentelemetry/exporter-trace-otlp-http` 0.302.0 | https://opentelemetry.io/docs/languages/js/exporters/ | idem |

Notas: o `bun add` mostra um postinstall bloqueado (`bun pm untrusted`), que não é necessário para exportar spans. Coletor e backend ainda não foram escolhidos (depende do provedor, ADR-033).

## Ferramentas de engenharia e conhecimento

| Ferramenta | Documentação oficial |
| --- | --- |
| **OpenKnowledge** | Pacote MCP fixado em `.mcp.json` como `@inkeep/open-knowledge@0.89.23` (latest estável verificada no npm, 2026-12-14; nunca `@latest`, #454). https://docs.inkeep.com/open-knowledge (schema projeto: `.ok/config.yml`) |
| **Graphify** | https://github.com/Graphify-Labs/graphify + [`docs/graphify/README.md`](../graphify/README.md) |
| **Spectral** (`@stoplight/spectral-cli` 6.17.1, devDependency na raiz; latest verificada 2026-12-10 via `npm view`) | Lint do OpenAPI (`bun run openapi:lint`, regras em [`.spectral.yaml`](../../.spectral.yaml)). Doc: https://docs.stoplight.io/docs/spectral/ |
| **Renovate** | https://docs.renovatebot.com/ |
| **Release Please** | https://github.com/googleapis/release-please |
| **GitHub Actions** | https://docs.github.com/en/actions |

## Proibido para agentes

- **Runtime produto:** fork/embed OpenBot ou **Orca** ([ADR-014](../architecture/adr/ADR-014-runtime-nativo-sem-orca-openbot.md)). **Exceção:** [plugin OpenBot ADR-015](../architecture/adr/ADR-015-integracao-openbot-plugin.md) em host do cliente.
- Fixar versão antiga “por costume” sem checagem oficial e sem issue.
- Usar documentação não oficial como fonte primária quando existir doc do fabricante.
- Copiar APIs deprecadas — conferir changelogs/releases linked nos sites acima.

## Precedência

1. Este catálogo + URLs oficiais  
2. `docs/` e `brain/` (decisões de produto)  
3. Código existente no repositório  

Conflito entre código pinado e latest oficial: abrir bump (Renovate ou PR dedicado), rodar CI, atualizar `last_verified` aqui.