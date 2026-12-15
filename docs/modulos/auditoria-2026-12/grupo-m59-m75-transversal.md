---
snapshot: auditoria-2026-12
---

> **Snapshot imutável da auditoria de módulos 2026-12** (publicado 2026-12-12, dono C:
> Arquiteto). Fotografia datada: não editar — auditoria nova = pasta nova. Estado vivo
> mora no [índice único de módulos](../README.md) e no §9/frontmatter de cada spec.
> Caminhos `~/workspace/...` citados no texto são as fontes locais da auditoria.

# Auditoria GestiaPH — M59–M75 + transversal (arquiteto de soluções)

> Snapshot repo 2026-12-11 (`~/workspace/GestiaPH`, main até migration 0100; 69 migrations).
> Pós-snapshot informado pelo orquestrador: 0101–0105 mergeados — M69 agenda/RSVP/ICS (#576, 0102),
> M75 analytics core (#528, 0103), M11 (0105). Só leitura estática; nenhum código/teste executado,
> nenhum acesso GitHub. PRs citados vêm de `~/workspace/gestiaph-analise-completa.md` e do inventário no repo.
> **% honesto** = spec `pronto` + código + dados/RLS + telas + seed + testes + integração real, sobre o escopo completo
> (regra do repo: sistema completo, sem MVP — `docs/specs/modulos/README.md`). Não é % de linhas.
> **Papéis donos:** SD = system designer · AS = arquiteto de soluções · DP = design patterns ·
> DB = banco de dados · SEG = segurança · INT = integrações/API · FDE = forward deployed engineer (campo).
> Toda lacuna abaixo tem dono; lacunas de campo estão separadas na §FDE.

## Resumo executivo (arquitetura)

1. **A faixa M59–M75 é três sistemas diferentes costurados por numeração, não um bloco:**
   (a) **plataforma L0** M59–M63 — código real, sem spec nem linha no catálogo;
   (b) **infra de comunicação/eventos** M64/M65/M73/M74 — M65 e M73 com código forte, M64 spec-only, M74 fragmentado;
   (c) **propostas** M66–M71/M75 — specs `documentado` (nunca `pronto`, debate de 15 papéis pendente em todas),
   mas M67/M69/M70/M71 já têm código parcial mergeado **antes** do `pronto` — a esteira foi invertida.
2. **Numeração órfã/duplicada é o defeito estrutural nº 1 do grupo** (detalhe §Numeração): M59/M60 existem no código
   mas o inventário diz que não existem; M62 tem dois significados (onboarding L0 real × wizard espacial da M67);
   M64/M65/M67/M68 fora do catálogo; M73/M74 sem spec; INT-M25/INT-M26 colidem com os módulos de domínio M25/M26;
   M41 é lacuna deliberada; próximo livre M76.
3. **Dependência crítica de ordem:** M73 (eventos) → M74 (notificações) → M75 (analytics) e M66/M68/M71 (sensores/vídeo)
   → M75; M67 (modelo espacial) é pré-requisito silencioso de M68/M70/M71; M64 depende de M42 (Agent OS) e bloqueia
   qualquer agente com identidade própria. Desenvolver fora dessa ordem gera retrabalho de contrato.
4. **Seed demo viola a regra do AGENTS.md em todo o grupo:** `apps/api/src/db/seed/modules/` só tem
   tenants/users/memberships/residents/spatial — nenhum módulo M59–M75 tem seed (só grant `platform_operator` opcional).
5. **Policies `TO public`** em todas as tabelas novas do grupo (platform_*, intranet, wifi, edge): entram na varredura
   do #634 (decisão C: novas já nascem `TO gestiaph_app`); qualquer migration nova do grupo deve nascer corrigida.

## Tabela master

| ID | Nome | Spec | Código/dados/RLS | Telas | Seed | Testes | Integração | Estado | % |
|---|---|---|---|---|---|---|---|---|---|
| M59 | Clientes L0 (contas) | ✖ nenhuma; fora do catálogo | ✔ `platform_client_account`+history (0035), FORCE RLS por papel L0; `modules/platform/clients.ts` | parcial: `ClientsPage` | ✖ | ✔ unit+DB gated | interna M61/M62 | real sem spec | **65** |
| M60 | Billing SaaS L0 | ✖ | ✔ invoice/line/credit_note (0039) FORCE RLS; preços placeholder no código | ✖ (só API finance) | ✖ | ✔ unit+DB | ✖ cobrança/DIAN | parcial | **55** |
| M61 | CRM vendas L0 | ✖ | ✔ lead/opportunity/proposal/outbox (0041), reveal auditado (0049), intake piloto público (0090) FORCE RLS | ✖ tela comercial (decisão P6 pendente) | ✖ | ✔ unit+DB | marketing→lead real | real sem spec/UI | **70** |
| M62 | Onboarding cliente L0 | ✖ (e alias conflitante na M67) | ✔ run/step/checklist (0043) + shell tenant (0095, SECURITY DEFINER+audit append-only) | ✖ | ✖ | ✔ unit+DB | handoff M61→M59→tenant | real sem spec/UI | **65** |
| M63 | Operações L0 | ✖ | ✔ incident/event/flag/change/job_run (0044) FORCE RLS | ✖ (PlataformaPage é suporte/coproperties) | ✖ | ✔ unit+DB | flags não consumidas? verificar | parcial | **60** |
| M64 | Barramento agentes | ✔ 183 linhas, `bloqueado`, D-1..D-8 pendentes | ✖ tabelas/registro; adjacente: MCP/A2A/well-known + 5 tools OpenBot, OAuth 501 | mock (`AGENTES_DATA_IS_MOCK=true`) | ✖ | 2 arquivos agents | MCP parcial; sem identidade agente | spec-only | **15** |
| M65 | LiveKit tempo real | ✔ 150 linhas, `parcial`, **defasada** (diz webhooks/gravação pendentes; já existem) | ✔ 30 arquivos/2.685 LOC, 15 testes; walkie_channel/member (0038/0099), recording_consent (0034) | intercom 1 página | ✖ | ✔ incl. cross-tenant | LiveKit+egress no compose; fix local #142 pendente | parcial forte | **60** |
| M66 | Sensores celular | ✔ proposta 330 linhas, `documentado` | ✖ zero código | ✖ (app não existe) | ✖ | ✖ | ✖ | spec-only | **5** |
| M67 | Tipologias/modelo espacial | ✔ proposta 176 linhas, diz `spec-only` (**defasada**) | parcial real: `space_node` (0037), `unit_kind` (0040), `modules/spatial/` (tree/service/handlers+testes); #659 unit_type→FK pendente | ✖ wizard | parcial (seed spatial) | ✔ spatial | base de M68/M70/M71 | parcial sem `pronto` | **35** |
| M68 | Sensores fixos | ✔ proposta 398 linhas | ✖ zero código (edge M71 é adjacente) | ✖ | ✖ | ✖ | MQTT planejado | spec-only | **5** |
| M69 | Intranet residente | ✔ proposta 327 linhas | parcial: `intranet_post`+audit (0083) RLS tenant, handlers/service; +agenda/RSVP/ICS 0102 pós-snapshot | ✔ 4 páginas (novedades, proveedores, ficha, admin) | ✖ | ✔ 4 arquivos + contract | M27 não consumido (nota na spec) | parcial | **40** |
| M70 | Wi-Fi áreas comuns | ✔ proposta 361 linhas | ✔ forte: credential (0047), NAS (0052), event_credential (0086); 32 arquivos/2.380 LOC, RADIUS authorize, guest `gest`, portal banner | parcial: banner na portería; sem admin Wi-Fi | ✖ | ✔ 14 arquivos | FreeRADIUS no compose; MikroTik/UniFi reais não evidenciados | parcial forte | **60** |
| M71 | Vídeo edge Frigate/MediaMTX | ✔ proposta 196 linhas + ADR-031 | parcial: camera/edge_device/edge_event (0051), edge_announce (0087), `src/edge/` pairing/enrollment/ingest (11 arq., 6 testes), cctv rules | ✖ | ✖ | ✔ edge | Frigate/MediaMTX/MQTT só compose local; sem clipes/LPR/UI | parcial (borda) | **35** |
| M72 | Trabalhadores por unidade | ✖ só linha no catálogo | ✖ no snapshot (PR #247 draft, migration provisória 0114); só env `WORKER_DOC_MASTER_KEY` | ✖ | ✖ | ✖ | depende M3/F2 | proposta sem spec | **5** |
| M73 | Eventos de domínio | ✖ (ADR-034 citado, inexistente) | ✔ forte: event_store (0004), relay functions (0091), `src/events/` 12 arq./2.043 LOC, padrão 4 segmentos+`.vN`, pii-guard, processed_event | n/a | n/a | ✔ 7 arquivos | outbox at-least-once; DLQ não evidenciada | real sem spec | **55** |
| M74 | Notificaciones | ✖ | fragmentado: push VAPID (`src/push/`, 0050), announcement (0094, M6), email só auth (SMTP Gmail) | parcial via M6/intranet | ✖ | ✔ push/comms | WhatsApp ✖, FCM/APNs ✖ | parcial fragmentado | **25** |
| M75 | Analytics visão 360 | ✔ proposta 198 + catálogo métricas 232 (~110 métricas) | core mergeado pós-snapshot (0103, #528, FORCE RLS); snapshot: zero código | ✖ | ✖ | no PR | depende M73/M74/M58; projectors/predição/benchmark ✖ | núcleo sem produto | **30** |

Transversal (resumo; detalhe §Transversal): api 442 arq./233 testes/172 rotas em `app.ts` (monólito de rotas);
web 243 arq./só 12 testes; marketing Astro 5 páginas; contracts 31 arq./4 testes; openbot-plugin 3 arq./0 testes;
Redis no compose mas **sem uso no código** (só health); MQTT real parcial; SeaweedFS via storage S3-compatível;
apps móveis nativas: **zero código** (só docs).

## Seção por item

### M59 — Administração de clientes L0 · 65%
Evidência: migration 0035 (conta + histórico append-only, FORCE RLS, policies por `platform_role_grant`),
`modules/platform/clients.ts` + testes unit/DB, `ClientsPage.tsx` consumindo API real.
Lacunas: sem spec/catálogo — dono **AS**; sem seed demo L0 — **FDE**; status/transições sem contrato em
`packages/contracts` (só platform-ops/sales existem) — **INT**; policies `TO public` — **DB**.
Expansão: visão 360 do cliente (M60+M61+M62+M63 numa tela) — **SD**. Dependências: M61 (provisioning), M62 (link ref_id).

### M60 — Billing/finanças SaaS L0 · 55%
Evidência: 0039 invoice/line/credit_note FORCE RLS, `billing.ts` (tax, MRR, export allowlist), testes DB.
Lacunas: preços são placeholder literal no código ("until the commercial catalog exists") — **SD** (catálogo comercial)
+ **DB** (tabela de planos); sem tela finance — **SD**; sem cobrança real (Wompi é do tenant, não da plataforma),
sem fatura DIAN da própria GestiaPH — **INT**; fonte do MRR é decisão pendente P19 — **AS**.
Padrão: ledger imutável + credit note (correto); desvio: preço como constante viola "regra é dado por jurisdição".

### M61 — CRM de vendas L0 · 70%
Evidência: 0041 lead/opportunity/proposal + `platform_outbox_event`; 0049 proposals + contact reveal auditado;
0090 intake público do piloto (consent versionado, rate limit, SECURITY DEFINER) ligado ao marketing.
É o L0 mais completo. Lacunas: sem tela comercial (P6 pendente: "M61 como tela do Comercial") — **SD/AS**;
sem spec — **AS**; relay do outbox da plataforma vs relay M73: dois outboxes (platform × tenant) sem contrato único — **DP/AS**.
Expansão: sequências de follow-up/WhatsApp comercial — **INT** (depende INT-WA).

### M62 — Onboarding de cliente L0 · 65% (conflito de ID)
Evidência: 0043 run/step/checklist; 0095 `platform_create_tenant_shell` (SECURITY DEFINER, idempotente,
audit append-only) — cria só `management_companies`, tenant nasce vazio (mesmo problema do catálogo workforce).
Lacunas: **colisão de ID** — M67 trata M62 como alias do wizard espacial; decidir e renomear um dos dois — **AS**;
sem wizard/UI de onboarding — **SD/FDE**; shell sem provisionamento de catálogos default — **DB/AS**;
sem spec — **AS**. Dependência: é a porta de entrada de todo tenant; M67 wizard deveria pendurar aqui.

### M63 — Operações L0 · 60%
Evidência: 0044 incident/event, feature_flag/change, job_run, FORCE RLS; `ops.ts`+testes; contract platform-ops.
Lacunas: feature flags sem evidência de consumo no runtime (flag que ninguém lê é teatro) — **DP/AS**;
retry de job sem worker real evidenciado (Redis ocioso, ver transversal) — **AS/INT**; sem tela ops — **SD**;
sem spec — **AS**. Expansão: status page pública (doc existe em ops) alimentada por incidents — **INT**.

### M64 — Barramento e registro de agentes · 15%
Spec boa (183 linhas, RN-1..18, anti prompt-injection entre agentes, delegação 2 saltos/15 min) mas `bloqueado`:
D-1..D-8 pendentes, depende M42/G-AGENT-OS/G-IA. Código adjacente real: `integrations/agents/` (MCP HTTP,
JSON-RPC, A2A card, well-known RFC 9728/8414), `integrations/openbot/tools.ts` (allowlist), OAuth **501**,
tela `/agentes` 100% mock rotulado. Lacunas: identidade/registro/mandato de agente inexistentes — **SEG/AS**;
tools sem escopo por tenant além do guard — **SEG**; mock na UI sem data de remoção — **SD**;
openbot-plugin sem testes — **INT**. Ordem: só depois de M42 decidir runtime (ADR-026/032/053 ainda disputam fork×plugin).

### M65 — LiveKit · 60%
Código mais maduro do grupo depois de L0: tokens com RLS+membership, salas, walkie (canais/membros/regras),
assembly access, recording consent/policy/retention/storage (SeaweedFS), webhooks, cross-tenant test.
Spec defasada (webhooks/gravação "pendentes" já existem) — **AS** atualizar §Estado real.
Lacunas: ADR-028 ainda `proposed` — **AS**; fix da stack local (#142) fora da main — **INT**;
sem push de chamada recebida (depende M74/FCM/APNs) — **INT**; gravação sem fluxo jurídico fechado
(`[PENDENTE-ASESOR]` ×2) — **SEG**; sem seed (canal walkie demo) — **FDE**; TURN/escala prod não evidenciados — **AS**.
Dependentes: M15 citofonía, M10 assembleia virtual, M71 (ingress câmera).

### M66 — Sensores do celular · 5%
Spec extensa e honesta (330 linhas, viabilidade iOS/Android, Modo B background bloqueado por App Review,
7× `[PENDENTE-ASESOR]`), zero código, depende de app nativa inexistente + G-MOBILE-STORE/G-DPA-SENSORES/G-DPA-GEO.
Lacuna-raiz: sem app, spec é ficção bem escrita — **AS** (sequenciar depois de móvel); fase 0 de validação
(medir ruído com aparelho real em conjunto piloto) nunca executada — **FDE**.

### M67 — Tipologias/modelo espacial · 35%
Spec diz `spec-only`, mas `space_node` (0037), `unit_kind` (0040) e `modules/spatial/` (árvore, validação,
template, rotas+testes) já existem; seed spatial existe. Faltam: catálogo T1–T14 aplicado, wizard,
migração `unit_type`→FK (#659, migration provisória, dirty) — **DB**; spec atualizar estado — **AS**;
alias M62 resolver — **AS**; sem tela de configuração espacial — **SD**.
É **pré-requisito arquitetural** de M68 (sensor tem lugar), M70 (SSID por área), M71 (câmera tem lugar), M7/M56.

### M68 — Sensores fixos · 5%
398 linhas de catálogo sensor×módulo, zero código/driver. Depende M67 (lugar), M12/INT-M26 (MQTT ACL),
M73 (eventos), M74 (alerta), M75 (métrica). Lacunas: nenhum sensor real validado em bancada — **FDE/INT**;
contrato de telemetria (tópico/payload/retenção) sem ADR — **AS/DP**; 7× `[PENDENTE-ASESOR]` — **SEG**.

### M69 — Intranet residente · 40%
Real: posts+auditoria (0083, RLS tenant), 4 telas, contract intranet com teste; pós-snapshot agenda/RSVP/ICS (0102).
Spec promete muito mais: clasificados, cursos/afiliados, transparência tempo real, IA com fontes, prestadores M27 —
nada disso no código, e a própria spec registra que a intranet não chama as rotas do M27.
Lacunas: consumo M27 — **INT**; moderação/regras reglamento — **SD/SEG**; gates novos (G-CURSOS/G-AFILIADOS/
G-CLASIFICADOS) sem linha canônica — **AS**; sem seed de posts/agenda demo — **FDE**; debate 15 papéis pendente — **SD**.

### M70 — Wi-Fi áreas comuns · 60%
Forte: credencial residente com hash, guest `gest` senha diária determinística, NAS cifrado (AES-256-GCM),
RADIUS authorize, credenciais de evento, portal banner na portería, FreeRADIUS no compose, 14 testes.
Lacunas: integração real MikroTik/UniFi (provisionar SSID/limites no equipamento) não evidenciada — **INT/FDE**;
sem tela admin Wi-Fi (só banner) — **SD**; métricas MAC/IP e retenção (G-WIFI-LOGS) — **SEG/DB**;
ads no portal cativo depende M29 bloqueado — **AS**; seed (NAS demo) — **FDE**.

### M71 — Vídeo edge · 35%
Real na borda de software: pairing/enrollment zero-touch, ingest de eventos com isolamento tenant,
`camera`/`edge_device`/`edge_event` (0051), announce (0087), regras CCTV p/ LiveKit ingress,
Frigate+MediaMTX+Mosquitto+simulador ffmpeg no compose. Falta o produto: UI de câmeras, snapshots/clipes
sob demanda, LPR/cancela fail-safe, retenção, runbook de instalação — **FDE** (instalação) + **SD** (UI) + **SEG**
(G-DPA-VIDEO/G-LPR-LEGAL). SeaweedFS filer fix (#168) pendente afeta clipes — **INT**.

### M72 — Trabalhadores por unidade · 5%
Só linha no catálogo + PR #247 draft (empilhado na F2, migration provisória 0114) + chave de cifra no env.
Sem spec: regras (quem autoriza, vigência, documento, Ley 1581 de empregado doméstico) não escritas — **SD/SEG**;
depende M3 portería. Métricas M75 já assumem eventos M72 que não existem — **AS** (contrato antes do código).

### M73 — Eventos de domínio · 55%
Código real e bem desenhado: event_store append-only na mesma transação, stream version otimista,
nome 4 segmentos+`.vN` validado por regex, pii-guard, relay outbox (0091) at-least-once, processed_event (idempotência).
Mas: **sem spec e sem ADR-034** (citado no catálogo, inexistente) — **AS**; catálogo de eventos por módulo
não publicado (quem emite o quê) — **DP/AS**; DLQ/retry policy não evidenciados no snapshot — **DB/AS**;
dois outboxes (tenant × platform M61) — **DP**; DoD de eventos analíticos existe como SOP, adesão por módulo desconhecida — **AS**.

### M74 — Notificaciones · 25%
Não existe módulo: existem três canais soltos — Web Push VAPID (subscribe/unsubscribe, 0050), announcements M6
(0094), e-mail só transacional de auth via SMTP Gmail. Sem: preferências por usuário/canal, templates,
fila/retry, WhatsApp, FCM/APNs, registro de entrega/leitura, janelas de contato aplicadas (contact-window existe isolado).
Lacunas: spec + desenho do serviço único sobre M73 — **AS/DP**; canais móveis — **INT**; consentimento/opt-out Ley 1581 — **SEG**.
É o gargalo silencioso: M65 (chamada), M71 (alerta), M75 (alerta precoce), M6, M54 dependem dele.

### M75 — Analytics visão 360 · 30%
Spec+catálogo de ~110 métricas bons; core com FORCE RLS mergeado em 0103 (#528) pós-snapshot.
Falta quase tudo que o usuário vê: projectors por módulo (depende adesão M73), telas, benchmark opt-in,
predição, alertas via M74, narrativa IA. Risco arquitetural: métrica sem evento-fonte vira SQL ad hoc —
catálogo já marca fonte por métrica; impor no CI — **DP/DB**. RLS de carteira (`withPortfolioContext`,
`analytics_portfolio_ids()`) é desenho novo e sensível: revisão CISO antes de tela — **SEG/DB**.
Umami no compose é analytics do site marketing, **não** confundir com M75 — **AS** (nomenclatura).

## Transversal

- **apps/api** (Bun+Elysia): 442 arquivos, 233 testes, ~79k LOC; `app.ts` com 172 rotas num arquivo só —
  gargalo de merge e de leitura — dono **DP** (routers por módulo já existem em parte: wifi/event-routes).
  Spec `docs/specs/apps-api.md` muito defasada (diz "demais módulos são fixture", "nenhum módulo real") — **AS**.
  Padrão dominante bom: handlers finos → service com `withTenantContext` → RLS; testes DB gated por `TEST_DATABASE_URL`.
- **apps/web** (Vite+React, features por persona): 243 arquivos, **só 12 testes** — dono **SD/DP**;
  telas do grupo: plataforma (2), agentes (4, mock), intranet (4), intercom (1); sem telas M60/M61/M62/M63/M70-admin/M71/M75.
- **apps/marketing** (Astro): 5 páginas (home, privacidad, términos, sitemap, robots), 0 testes;
  intake de piloto M61 é a integração real; SEO/conteúdo conforme docs de marketing, fora do código — **SD**.
- **packages/contracts**: 31 arquivos Zod, 4 testes; cobre agents/intranet/wifi-nas/platform-ops/sales/push,
  mas não M59/M60/M62/M63/M65/M75 — contrato nasce depois da rota — dono **INT/DP**.
- **packages/openbot-plugin**: 3 arquivos (api-client, mcp-stdio, tools), 0 testes, OAuth 501 no servidor —
  plugin sem identidade utilizável em produção — **INT/SEG**. Três ADRs disputam o runtime (021/026/032/053): decidir um — **AS**.
- **Infra**: compose tem Postgres 19, Redis 8, Mosquitto, FreeRADIUS, LiveKit+egress, SeaweedFS, edge
  (Frigate/MediaMTX/MQTT/sim), Umami, squid egress. **Redis sem nenhum uso no código** (só health check):
  ou entra fila/cache de verdade (M63 jobs, M74) ou sai do compose — **AS**. MQTT: ACL/ingest parciais,
  check `MQTT live broker` vermelho em PRs alheios (#466/#467) indica flakiness — **INT**.
  SeaweedFS: storage de documentos/gravações via S3-compatível; fix filer (#168) pendente — **INT**.
  RADIUS real no compose; edge só local. Deploy: kustomize/ArgoCD/tofu existem como esqueleto — **AS**.
- **INT-PAY (Wompi)**: checkout signature + webhook idempotente + payment_intents (0100) reais;
  mapeamento transação→ledger era TODO na spec defasada; split/cartera em domínio. Falta settlement/conciliação ponta a ponta — **INT/DB**.
- **INT-DIAN**: provider manual + fila + habilitación + journal; sem aliado PT real (sandbox→prod) — integração é stub honesto — **INT**.
- **INT-WA (WhatsApp)**: **zero código** (nenhum hit whatsapp/baileys em apps/packages); só ADR-010 e docs.
  Bloqueia M19/M54/M74 — **INT/AS** decidir Baileys×API oficial.
- **INT-M25 (edge acesso) / INT-M26 (MQTT produção)**: código parcial via `src/edge`+access door-unlock;
  **IDs colidem com módulos M25 convivencia/M26 seguros** — renomear INT-EDGE/INT-MQTT — **AS**.
  (M25/M26 de domínio: só specs + routing PQRS; sem tabelas próprias no snapshot; PRs #232/#467 em draft.)
- **Apps móveis nativas**: promessa Swift/Kotlin, 2 apps/OS; código zero, sem pasta ios/android/expo.
  Bloqueia M66, push FCM/APNs (M74), citofonía móvel (M15/M65), lojas (G-MOBILE-STORE) — **AS/SD** é a maior decisão de plataforma em aberto.

## Design patterns (repo × desvios por módulo)

Padrões do repo: (1) **RLS-first multi-tenant** — GUC por requisição, FORCE RLS, policy por papel;
(2) **event store + outbox transacional** (append-only, at-least-once, processed_event);
(3) **handlers finos → service → domínio puro testável**; (4) **contratos Zod compartilhados**;
(5) **append-only audit** (history/reveal/tenant_creation); (6) **SECURITY DEFINER estreito** para intake público e shell;
(7) **idempotência** (webhook checksum único, shell idempotente); (8) **spec 15 seções + debate 15 papéis** como gate.

| Módulo | Padrão seguido | Desvio |
|---|---|---|
| M59–M63 | RLS por papel L0, append-only, outbox | sem spec/contrato; preço placeholder (M60); dois outboxes |
| M64 | allowlist de tools, well-known | identidade de agente ausente; UI mock |
| M65 | token curto escopado, consent antes de gravar | spec defasada; ADR proposed |
| M66/M68 | privacidade por desenho na spec | sem código: padrão não provado |
| M67 | árvore espacial genérica (composite) | spec diz spec-only com código mergeado |
| M69/M70/M71 | RLS tenant, service+handlers, testes | código antes do `pronto`/debate (esteira invertida) |
| M72 | — | métrica M75 assume evento inexistente |
| M73 | event sourcing leve + outbox + pii-guard | sem ADR/catálogo; DLQ não evidenciada |
| M74 | canais isolados corretos | sem padrão de notificação (preferência/template/fila) |
| M75 | catálogo de métricas com fonte, RLS carteira | core antes de projectors/telas; risco SQL ad hoc |
| Transversal | monorepo, contracts Zod | `app.ts` monolito; contracts atrasados; Redis ocioso |

Dono dos desvios: **DP** (padrões), **AS** (esteira/ordem), **DB** (RLS/DLQ), **INT** (contratos).

## Numeração órfã/duplicada (corrigir antes de M76)

1. M59/M60: código real, inventário afirma inexistência; catálogo sem linhas M59–M65, M67, M68 — **AS**.
2. M62 duplo: onboarding L0 (código) × wizard espacial (alias na M67) — **AS** decidir nome/ID do wizard.
3. M64/M65 em `specs/modulos/`, M66–M71/M75 em `specs/propostas/` mesmo com código mergeado — promover ou rebaixar com critério — **AS**.
4. M72/M73/M74 sem spec; ADR-034 citado e inexistente — **AS**.
5. INT-M25/INT-M26 × M25/M26 domínio — renomear integrações — **AS**.
6. M41 lacuna deliberada (não reusar); próximo livre M76 confirmado no catálogo.
7. Migrations: buracos históricos (0023/0024/0036/0045/0046/0048, 0054–0080 fora do snapshot) e provisórias
   reivindicadas (0114 M72, 0116/0117) — fila viva é a fonte; próximo slot **0106** — **DB**.

## FDE — realidade de campo (copropiedad colombiana) · lacunas separadas das técnicas

Fluxo real por persona: administrador (oficina, Excel/WhatsApp), portería (turnos, celular pessoal, cuaderno),
residente (WhatsApp primeiro, app depois), consejo (reunião mensal, papel), contador externo, empresa de vigilancia.
Regulamentação que morde no dia 1: Ley 675 (asamblea/coeficientes), Ley 1581 (datos: vídeo, placas, MAC, sensores,
trabajadores), Ley 2300 (cobranza), DIAN (facturación), reglamento interno de cada copropiedad (clasificados, Wi-Fi, mascotas).

- **Onboarding real (M62/M67):** importar unidades/coeficientes do Excel do administrador e conferir contra escritura;
  shell vazio sem catálogos = primeira semana travada. Falta checklist de campo (visita, fotos de áreas, inventário
  de câmeras/roteadores) ligado ao run M62 — dono **FDE**.
- **Hardware edge (M71/M68):** quem instala Frigate/MediaMTX, onde fica o appliance (cuarto de máquinas sem UPS?),
  internet do conjunto (fibra residencial, IP dinâmico), câmeras ONVIF existentes sem senha conhecida.
  Sem kit de instalação, spare e runbook de troca, M71 não sai do compose — **FDE**.
- **Wi-Fi (M70):** MikroTik/UniFi já instalados por terceiro sem credencial admin; senha guest diária precisa
  chegar à portería (cartaz/QR) sem depender de tela; residente idoso não configura RADIUS — fluxo assistido — **FDE**.
- **Vídeo/intercom (M65):** portería com celular pessoal e dados limitados; residente sem smartphone;
  chamada perdida sem push vira "o sistema não funciona" — **FDE**.
- **Seed demo realista:** demo precisa de conjunto colombiano crível (torres, coeficientes que somam 100,
  cartera com mora realista, PQRS de ruído/mascotas, canal walkie, post de intranet, NAS Wi-Fi) — hoje seed do
  grupo é zero; demo de M59–M75 é tela vazia ou mock — **FDE**.
- **Operação diária:** troca de turno de portería (walkie M65), incidente de segurança à noite (M63 é da plataforma,
  não do conjunto — confusão de nome), suporte L0 sem tela M61/M62/M63 = operação por SQL — **FDE**.
- **Pedidos da primeira semana (previsíveis):** "manda o aviso por WhatsApp" (INT-WA/M74 ✖), "o residente não
  consegue entrar" (M70), "quero ver a câmera" (M71 sem UI), "exporta para o contador" (M60/DIAN),
  "cadastra a empregada da unidade 502" (M72 ✖). Cada um hoje é workaround manual — **FDE** registrar e priorizar.

## Plano executável (ordem arquitetural; migration a partir de 0106, um turno por vez)

1. **Higiene de numeração/docs (sem migration)** — catálogo ganha M59–M68, inventário corrige M59/M60,
   M62 alias resolvido, INT-M25/26 renomeados, specs M65/M67 atualizam estado real. Dono **AS**. PR docs único.
2. **Specs retroativas M59–M63 + M73/M74** no padrão 15 seções a partir do código (não o contrário) + ADR-034 eventos.
   Dono **AS/SD**; debate 15 papéis enxuto por módulo. Sem migration.
3. **0106 — M74 núcleo**: `notification` + preferência + entrega (push/email), policies `TO gestiaph_app`,
   consumindo relay M73; DLQ do relay na mesma migration se couber. Donos **DB/DP/INT**.
4. **0107 — varredura #634** (já planejada ~0107) incluindo tabelas do grupo; nada novo `TO public` depois disso. **DB/SEG**.
5. **Contratos + telas L0**: contracts M59/M60/M62/M63; telas comercial (M61), onboarding (M62), ops (M63), finance (M60).
   Sem migration (ou 0108 catálogo de planos M60). Donos **INT/SD**.
6. **M67 fechar**: #659 unit_type→FK no slot dele; wizard sobre M62; tela espacial. **DB/SD/FDE**.
7. **M75 projectors** por módulo aderente ao DoD de eventos + primeira tela (carteira) com revisão RLS carteira. **DB/SEG/SD**.
8. **Decisões de plataforma antes de código novo**: móvel nativo (bloqueia M66/M74-push/M15), INT-WA oficial×Baileys,
   runtime agentes M42/M64, Redis entra ou sai. Dono **AS** com Julio.
9. **M72 spec → código** sobre M3 (slot próprio, não 0114 provisório); **M71 UI+clipes** com kit FDE; **M70 admin+equipamento real** em piloto.
10. **Seed do grupo** (platform, intranet, wifi, walkie, analytics demo) idempotente es-CO — **FDE/DB**; entra em todo PR acima.

Dependências resumidas: M61→M59→M62→(tenant)→M67→{M68,M70,M71}; M73→M74→{M65 push,M71 alerta,M75 alerta};
M73→M75; M42→M64; móvel→{M66,M74,M15}; INT-WA→{M19,M54,M74}; M3→M72.

## Decisões pendentes (dono)

P6 tela comercial M61 (**AS**), P19 fonte MRR M60 (**AS**), D-1..D-8 M64 (**AS/SEG**), ADR-028 LiveKit proposed (**AS**),
gates novos sem linha canônica: G-DPA-SENSORES, G-INTRANET, G-CLASIFICADOS, G-CURSOS, G-AFILIADOS,
G-WIFI-*, G-DPA-VIDEO, G-LPR-LEGAL, G-DPA-ANALYTICS (**AS/SEG**), debate 15 papéis de todas as propostas (**SD**),
móvel nativo e WhatsApp (**AS** com Julio).
