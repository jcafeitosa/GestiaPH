---
title: ADR-029 — Domínios, hosts e modelo de DNS dos dashboards dos clientes
status: proposed
decision_date: 2026-12-10
decided_by: CEO (coordenador), por instrução de Julio Cezar. Revogável por Julio.
locale: pt-BR
---

# ADR-029: Domínios, hosts e modelo de DNS dos dashboards dos clientes

## Contexto

Julio pediu ver como estão hoje os dashboards dos clientes no domínio da GestiaPH e como deveriam ficar. A resposta
precisa cobrir roteamento, cookies, CORS/CSP, tenancy, MQTT, LiveKit e a marca.

### Estado atual (`main`, 2026-12-10)

| Aspecto | Como está | Onde |
| --- | --- | --- |
| Hosts | Não há nenhum host de produção definido no código. Compose expõe `localhost:8080` (web), `localhost:3000` (api), `localhost:4321` (site), `localhost:7880` (LiveKit), `127.0.0.1:8883` (MQTT TLS). | `compose.yaml`, `.env.example` |
| Web | Uma SPA React (Vite) servida pelo nginx do container `web`. Rotas por caminho: `/entrar`, `/admin/*`, `/residente/*`, `/consejo/*`, `/porteria`, `/plataforma`, `/directorio/*`. | `apps/web/nginx.conf`, `apps/web/src/features/*/routes` |
| Proxy | Mesma origem: nginx encaminha `/v1/` e `/api/auth/` para `api:3000`. O browser nunca fala com a API por outro host. | `apps/web/nginx.conf` |
| Tenant | **Não há slug na URL nem no host.** A copropiedad ativa vem da sessão (`POST /v1/session/active-coproperty`, valida membership e seta RLS). | `apps/api/src/tenant/*`, `apps/api/src/app.ts` |
| Cookies | Better Auth com `cookiePrefix: "gestiaph"`, `crossSubDomainCookies: { enabled: false }` (cookies host-only). | `apps/api/src/auth/auth.ts` |
| Origens | `trustedOrigins: [BETTER_AUTH_URL, WEB_ORIGIN]`; CORS com `origin: WEB_ORIGIN`, `credentials: true`. | `auth.ts`, `app.ts` |
| CSP | `default-src 'self'`, `connect-src 'self'`, sem origens terceiras. | `apps/web/nginx.conf` |
| LiveKit | URL vem de `LIVEKIT_URL`, exige `wss://` em produção. A SPA conecta direto (`IntercomPage`). | `apps/api/src/livekit/config.ts`, `apps/web/src/features/intercom/*` |
| MQTT | Mosquitto só em TLS 8883, sem WebSocket, ACL por `coproperty_id`. | `infra/mqtt/mosquitto.conf` |
| Marca | Canônico `gestiaph.co` (site), `app.gestiaph.co` (app), `api.gestiaph.co` (API). Alias `gestiaph.com` e `gestiaph.com.co` por confirmar. | `docs/product/marca-gestiaph.md` |
| Outros hosts citados | `status.gestiaph.co` (roadmap), `updates.gestiaph.co` (TBD), `contador.gestiaph.co` (debate, não decidido). Nenhum registrado nem configurado. | `docs/ops/*`, `docs/engineering/*`, `docs/programa/debates/*` |

### Problemas encontrados

1. **CSP bloqueia LiveKit.** `connect-src 'self'` impede o WebSocket `wss://` para o host do LiveKit. A tela de
   intercomunicador falha em produção enquanto a CSP não listar o host. Ação na seção "Consequências" (PR #142 cobre).
2. **`BETTER_AUTH_URL` e `WEB_ORIGIN` têm default `localhost`.** Em produção, um esquecimento deixa cookies e
   `trustedOrigins` apontando para o host errado. Precisa ser validado no boot (`NODE_ENV=production`).
3. **Análise anterior (ADR-025 / `analise-oficial-bun-elysia-better-auth.md`) sugeria `app.` + `api.` com
   `crossSubDomainCookies` em `.gestiaph.co`.** Esse caminho compartilha cookie de sessão entre subdomínios e
   amplia a superfície de cookie tossing. Esta ADR substitui essa sugestão (ver decisão 2).
4. **Hosts citados sem registro.** Qualquer subdomínio citado em docs e não criado é risco de takeover quando
   apontar para um serviço desativado (ver segurança).

## Decisão

### 1. Hosts por ecossistema

| Host | Função | Origem do browser | Cookie de sessão | Estado |
| --- | --- | --- | --- | --- |
| `gestiaph.co` | Site público (Astro, `apps/marketing`) | Sim (links para app) | Não | Ativo |
| `app.gestiaph.co` | SPA de **todos os papéis** (login único em `/entrar`; redireciona ao dashboard do papel) **e** proxy first-party de `/api/auth/*` e `/v1/*` | **Sim, única origem de sessão** | Sim, host-only | Alvo E0/E1 |
| `api.gestiaph.co` | API para clientes não-browser: desktop/OpenBot, MCP (`/v1/agents/mcp`), plugin OpenBot, webhooks entrantes | Não (sem CORS, sem cookie) | Não | Alvo E0/E1 |
| `livekit.gestiaph.co` | Sinalização WebRTC (`wss://`), tokens emitidos pela API | Sim, só WebSocket | Não | Alvo, antes de produção |
| `mqtt.gestiaph.co:8883` | Broker MQTT TLS para devices e agentes, ACL por copropiedad | Não | Não | Alvo, antes de produção |
| `status.gestiaph.co` | Status page pública (provedor externo ou estático) | Sim, sem sessão | Não | Roadmap (O4 da acta) |
| `plataforma.gestiaph.co` | **Adiado.** Separar o console da plataforma em origem própria (cookie jar e WAF próprios) | — | — | Gate futuro, não agora |

Regras:
- `updates.gestiaph.co` e `contador.gestiaph.co` só são criados quando tiverem serviço. Até lá, não há registro DNS.
- Nenhum host novo é criado sem entrada nesta tabela (mudança de ADR).

### 2. Cookies e origens

- **Cookies host-only em `app.gestiaph.co`.** Mantém-se `crossSubDomainCookies: { enabled: false }`. Não se usa
  `Domain=.gestiaph.co`. Assim, um subdomínio comprometido (status, updates, um teste esquecido) não consegue
  definir nem sobrescrever o cookie de sessão (cookie tossing).
- `BETTER_AUTH_URL = https://app.gestiaph.co` em produção. `WEB_ORIGIN = https://app.gestiaph.co`.
- `trustedOrigins` fica com a lista explícita acima. Nunca `*.gestiaph.co` e nunca wildcard.
- `/api/auth/*` é servido **somente** em `app.gestiaph.co`. O host `api.` recusa essas rotas, porque o Better Auth
  valida origem e `baseURL` contra o host do browser.
- CORS: `origin` explícito. Em `api.gestiaph.co` não há `credentials: true` para browser.
- Cookies com `Secure` e prefixo `__Secure-` (o Better Auth faz isso sob https). Confirmar no staging antes de E1.
- **Por que não `app.` + `api.` com cookie compartilhado:** dobra a superfície (dois origins com CORS e
  credenciais), exige cookie de domínio pai e não traz ganho, porque o proxy same-origin já resolve.

### 3. Tenancy e roteamento

- **Nenhuma copropiedad no host ou no caminho como fonte de verdade.** A tenancy vem da sessão
  (`active-coproperty`), que valida membership e define o contexto RLS (ADR-001). Um `:unitId` ou `:id` na rota é
  apenas parâmetro de UI, sempre revalidado no servidor pelo RLS.
- Não há subdomínio por cliente (`{slug}.gestiaph.co`). Motivos:
  - Exige wildcard DNS e wildcard cert, ou certificado por cliente, e aumenta a superfície de takeover.
  - Não melhora isolamento: o isolamento já é RLS + sessão, não host.
  - Com cookies host-only não há ganho de UX, e com cookies de domínio pai a superfície cresce.
- Login único em `app.gestiaph.co/entrar`. Após autenticar, redireciona ao dashboard do papel (`/admin`,
  `/residente`, `/consejo`, `/porteria`, `/plataforma`), conforme o requisito de Julio.
- Ecossistemas distintos (plataforma, administradora, copropiedad, residente) continuam separados por **papel e
  membership**, não por host. Isso é a regra de ADR-025 e não muda aqui.

### 4. Domínio próprio da administradora (white-label), fase futura

Não entra em E0/E1. Fica como gate `G-DOM-CUSTOM` com este desenho proposto:

- A administradora aponta `portal.<dominio-dela>` por `CNAME` para o edge da GestiaPH. O domínio é validado por
  registro TXT de desafio.
- Certificado por host via ACME (on-demand TLS), com endpoint `ask` que só autoriza emissão para domínios
  verificados no banco. Sem isso, qualquer um força emissão.
- Cada domínio próprio é **origem separada**: cookie host-only próprio, entrada explícita em `trustedOrigins`
  (dinâmica, mas com allowlist de domínios verificados e ativos), sem compartilhar cookie com `app.gestiaph.co`.
- Desvinculação ou troca de domínio revoga sessões do domínio antigo.

### 5. Certificados e DNS

- Sem wildcard DNS (`*.gestiaph.co`). Só registros explícitos.
- Wildcard cert só para hosts de operação que controlamos, emitido por DNS-01.
- `CAA` restringindo emissão à CA escolhida.
- HSTS no edge para `gestiaph.co`, `app.`, `api.`. **Sem `includeSubDomains` e sem preload** até todos os hosts
  estarem estáveis em HTTPS.
- Registrador com trava de transferência e 2FA. Responsável: Ops (humano).

### 6. CSP e tempo real

- `apps/web/nginx.conf`: `connect-src 'self' wss://livekit.gestiaph.co` em produção. Em dev, `ws://localhost:7880`.
  Estado: PR #142 (draft, `claude/livekit-intercom-video`) já resolve isso sem host fixo. O nginx vira template e
  `LIVEKIT_CSP_CONNECT` é preenchido a partir de `LIVEKIT_URL` (ws/wss e http/https) no start do container. Para
  produção basta definir `LIVEKIT_CSP_CONNECT=wss://livekit.gestiaph.co https://livekit.gestiaph.co`. Esta ADR não duplica a mudança.
  Mantém-se `default-src 'self'`.
- MQTT não passa pelo browser (sem WebSocket listener). Não precisa de CSP. Se um dia houver WebSocket MQTT, entra
  como novo gate.
- LiveKit e MQTT não recebem cookie da sessão, porque são hosts distintos. O token LiveKit é emitido pela API e
  com escopo de sala por copropiedad (ADR-028).

### 7. Subdomain takeover

- Nenhum `CNAME` aponta para serviço que não existe. Revisão trimestral do DNS (checklist de Ops).
- Remover registros de `status`, `updates`, `contador` até que existam.

## Consequências

- **Positivas:** uma origem de sessão, cookies sem domínio pai, sem CORS de browser, sem wildcard DNS, mudanças
  pequenas no código (nginx e variáveis de ambiente).
- **Negativas:** `app.gestiaph.co` concentra todos os papéis, então a segurança depende da RLS e do MFA obrigatório
  da plataforma (já implementado em `modules/platform/guard.ts`). O console da plataforma em host próprio fica como
  opção futura.
- **Ação imediata (código, fora desta ADR):** mergear PR #142 (CSP do LiveKit por `LIVEKIT_CSP_CONNECT`) antes de
  habilitar intercomunicador em produção, e validar `BETTER_AUTH_URL`/`WEB_ORIGIN` no boot quando `APP_ENV=production`.
- **Ação humana (Ops):** registrar `gestiaph.co` e `app.`/`api.`/`livekit.`/`mqtt.`; decidir alias `gestiaph.com`
  e `gestiaph.com.co`; ativar `status.` quando a status page existir.

## Gates

| Gate | Conteúdo | Bloqueia |
| --- | --- | --- |
| G-DOM-PROD | Hosts de produção, HTTPS, HSTS, CAA, CSP com LiveKit, validação de env no boot | Go-live |
| G-DOM-CUSTOM | Domínio próprio da administradora (ACME, `ask`, origem separada) | Feature white-label |
| G-PLAT-HOST | Separar `plataforma.gestiaph.co` | Só se a análise de risco da plataforma pedir |

## Revisão

Decisão **proposta** pelo CEO, revogável por Julio Cezar. Revisão jurídica não se aplica (sem domínio de dados
novo). Confirmar a escolha de `gestiaph.co` como canônico com Julio antes de comprar ou apontar DNS.

## Adendo 2026-12-10: origem de marketing para o formulário de piloto [DECIDIDO-CEO 2026-12-10, revogável]

A exceção de CORS para a origem de marketing atende apenas o formulário de piloto em `POST /v1/public/pilot-leads` e seu preflight. A política global da API para `WEB_ORIGIN` continua em vigor nas demais rotas.

- O preflight `OPTIONS` do formulário é atendido antes da política global. Quando a origem coincide com `MARKETING_ORIGIN`, a resposta permite apenas `POST, OPTIONS` e o cabeçalho `Content-Type`, com `Access-Control-Max-Age: 600` e `Vary: Origin`. Para uma origem diferente, esse preflight não adiciona permissão de CORS.
- No POST, a rota acrescenta `Access-Control-Allow-Origin` para a origem de marketing configurada e remove `Access-Control-Allow-Credentials`. O POST ainda passa pelo CORS global, que pode fornecer cabeçalhos de métodos e de cabeçalhos permitidos e responder com `Access-Control-Allow-Origin` para `WEB_ORIGIN`. Esses cabeçalhos devem ser distinguidos das permissões do preflight específico.
- Se `MARKETING_ORIGIN` efetivo estiver vazio, a rota não acrescenta permissão para a origem de marketing. Em desenvolvimento, o padrão da API é `http://localhost:4321`, mesmo quando a variável não foi fornecida.
- O formulário é público e não depende de credenciais. A proteção da submissão inclui rate limit, validação dos campos e campo isca.
- O escopo esperado da exceção é apenas a rota de piloto. A cobertura de contrato para garantir a ausência dessa exceção nas demais rotas permanece pendente.
