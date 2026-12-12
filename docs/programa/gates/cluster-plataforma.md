# Cluster Plataforma: dossiê e debate

Status: rascunho de trabalho (somente documentação). Debate simulado por papel; **não é decisão do CEO**. Nenhum gate foi fechado por este documento. Nenhum código foi criado ou alterado.

Gates cobertos: G-TENANT, G-STAGING, G-PATTERN-CATALOG, G-PLATFORM-ADMIN, G-OBS-DASHBOARD, G-COMMS-PLATFORM, G-COMMS-EMAIL-SMS (7).

Convenção: `[NÃO VERIFICADO]` = depende de configuração fora do repo (ex.: branch protection). `não encontrado no repo` = busca em `apps/api/src`, `apps/web/src`, `packages/`, `infra/`, `.github/` sem resultado.

---

## Escopo e gates

Fonte de verdade: `docs/programa/critico-consolidado.md`. Linhas citadas são da tabela 2026-12-09 (linhas 20–95), das linhas 97–140 e do mapa de veredictos (linhas 297–345).

| Gate | Dimensão | Estado canônico proposto | Estado na tabela fonte (conflitos) | Dono | Dependência externa |
| --- | --- | --- | --- | --- | --- |
| G-TENANT | Segurança multi-tenant (RLS, teste de fuga, prefixo Redis/MQTT) | `cumplido` (CEO, 2026-12-11, com assinatura do CISO sobre a main 8d9152ed; ver ADR-036 "Fechamento do gate"). Ressalvas: fallback do migrate no compose; senhas distintas e rotação em produção no runbook do SRE. B' segue como gate de go-live. | l.25 `en progreso`; l.80 `abierto`; l.109 `abierto` (diz "falta job CI em repo", contradito por `.github/workflows/ci.yml` job `tenant-rls`); l.127 `abierto`; l.304 veredicto E0 "pool RLS real" pendente. **4 linhas, 2 estados.** | CTO (l.25, 80, 109, 127) | Nenhuma (interna). Revisão CEO do estado. |
| G-STAGING | Infra (ambiente espelho) | `decidido` (definição, 2026-12-10) | l.26, l.81, l.128, l.328: todas `abierto`. Sem conflito. Dono CTO / Ops (l.26, 81). | CTO / Ops | Provedor/hospedagem de staging: decisão CEO + Ops. |
| G-PATTERN-CATALOG | Engenharia (padrões, anti-padrões, checklist de PR) | `en progreso` | l.66 `en progreso` apenas. Sem conflito. Catálogo `accepted` (CEO 2026-12-08). Gate continua aberto por falta de lint/import CI. | DP + CTO | Nenhuma. |
| G-PLATFORM-ADMIN | Console DB-0 `/platform`: roles L0, sessão de suporte, PII | `abierto` | l.63 `abierto`. Sem conflito. Dono CTO + Crítico. | CTO + Crítico | Nenhuma para doc; política de acesso requer decisão CEO e, para PII, Legal/DPO. |
| G-OBS-DASHBOARD | Auditoria e observabilidade M37 (retenção, mascaramento PII, export OTel) | `abierto` | l.54 `abierto`. Sem conflito. Dono CTO + Crítico. Risco R37 (l.175) bloqueia GA. | CTO + Crítico | ADR OTel (a criar); política de retenção com Legal (ver ADR-020 e M34). |
| G-COMMS-PLATFORM | Plataforma de comunicações, notificações e eventos (ADR-020) | `propuesto` | l.75 `propuesto`; **ADR-020 frontmatter `status: proposed`**; **ADR-020 corpo l.44 diz "este ADR accepted"**. Conflito de status **dentro do próprio ADR**. | CTO + Legal | Legal: horário (G-LEGAL-COMMS-HORARIO) e retenção (G-COMMS-RETENCION) conforme spec §13. |
| G-COMMS-EMAIL-SMS | Provedor de e-mail e SMS | `abierto` | l.76 `abierto`. Sem conflito. Dono CTO + CFO. **Não há linha de e-mail/SMS em `docs/engineering/stack-catalog.md`** (busca por resend/sendgrid/ses/twilio/mailgun/postmark sem resultado). | CTO + CFO | Contrato/fornecedor (escolha após doc oficial); aprovação CFO de custo. |

Resumo de conflitos: **G-TENANT** (4 linhas, estados `en progreso` e `abierto`) e **G-COMMS-PLATFORM** (`propuesto` na tabela vs `proposed` e `accepted` no próprio ADR-020). Todos os outros gates têm estado consistente.

Justificativa do estado canônico de G-TENANT: existe implementação parcial (migração RLS, teste de integração real, job CI). Logo não é `abierto` puro. Não é `cumplido`: o próprio mandato (l.16) exige implementação para `cumplido`, e falta RLS em todas as tabelas de domínio e prefixo Redis/MQTT.

---

## Evidência verificada

Legenda: **[código]** existe em código; **[doc]** existe só em documentação.

### G-TENANT
- [código] `apps/api/db/migrations/0001_tenant_rls.sql:1-3`: `ENABLE ROW LEVEL SECURITY` em `coproperties`, `management_companies`, `memberships` (somente 3 tabelas).
- [código] `apps/api/db/migrations/0001_tenant_rls.sql:8-11`: policies `coproperties_tenant_isolation`, `management_companies_tenant_isolation`, `memberships_self_select`, `memberships_tenant_isolation`.
- [código] `apps/api/db/migrations/0001_tenant_rls.sql:12-fim`: role `gestiaph_app` NOLOGIN com SELECT/INSERT/UPDATE/DELETE nas 3 tabelas.
- [código] `apps/api/db/migrations/0001_tenant_rls_skeleton.sql`: arquivo **órfão** (não está em `meta/_journal.json`, que lista só `0000_better_auth_core` e `0001_tenant_rls`). Cabeçalho diz "E0 skeleton... Apply with Drizzle/Knex in E0.2" (texto obsoleto). Deve ser removido ou sinalizado; não pode ser aplicado como está.
- [código] `apps/api/src/db/schema.ts:5-9` (variáveis de sessão RLS), `:19-25`, `:40-46`, `:67-78` (`pgPolicy` com `.enableRLS()` em 3 tabelas).
- [código] `apps/api/src/tenant/rls.ts:4` `RLS_APP_ROLE = "gestiaph_app"`; `withUserContext` (seta `app.user_id`, `SET LOCAL ROLE`); `withTenantContext` (seta `app.user_id`, `app.coproperty_id`, `app.management_company_id`, `SET LOCAL ROLE`).
- [código] `apps/api/src/tenant/guard.ts` (~linhas 38–55): caminho dev usa `findMembership` em memória; caminho produção usa `auth.api.getSession` + `withUserContext`.
- [código] `apps/api/src/tenant/auth-dev.ts`: `isDevAuthEnabled()` = `process.env.GESTIAPH_E0_DEV_AUTH === "1"`; header `x-dev-user-id`.
- [código] `apps/api/src/tenant/routes.ts`: `handleTenantPing` em produção lê a sessão RLS de volta e conta coproperties visíveis (esperado 1); caminho dev retorna `rls_session` nulo.
- [código] `apps/api/src/tenant/tenant-rls.test.ts`: `describe.skipIf(!TEST_DATABASE_URL)`; 5 testes contra Postgres real (ver lista no dossiê).
- [código] `apps/api/src/tenant/tenant-guard.test.ts`: testes em memória com `GESTIAPH_E0_DEV_AUTH=1`; cross-tenant 403 `forbidden_coproperty`. **Não usa Postgres.**
- [código] `apps/api/test/preload.ts`: placeholders de ambiente; comentário diz que a suíte RLS só roda com `TEST_DATABASE_URL`.
- [código] `.github/workflows/ci.yml`: job `api` roda `bun test` **sem DB** (suíte RLS pulada); job `tenant-rls` sobe `postgres:alpine`, define `TEST_DATABASE_URL`, roda `db:migrate` e `bun test`. **Existe job dedicado, contrariando l.109.** Se branch protection exige esse job como merge blocker: `[NÃO VERIFICADO]`.
- [código] `scripts/ci-local.sh:46` replica o passo de DB (`db:migrate` + `TEST_DATABASE_URL`).
- [código] **Limite de cobertura:** `apps/api/src/modules/*` usa fixtures em memória (`dev-fixtures.ts`, handlers). Só `apps/api/src/integrations/openbot/memberships.ts` usa `withUserContext`. Logo RLS não protege os dados de domínio ainda (não existem tabelas de domínio com `coproperty_id` no Drizzle schema além das 3 acima).
- [código] Redis / MQTT / NATS com prefixo de tenant: **não encontrado no repo** (`REDIS_URL` e `MQTT_BROKER` aparecem só em `compose.yaml` como env da api).
- [doc] `docs/architecture/adr/ADR-001-multi-tenant-rls.md`: status accepted; RLS em todas as tabelas de domínio; teste de integração com dois usuários e dois `coproperty_id`; jobs exigem contexto explícito; checklist de PR.
- [doc] `docs/architecture/blueprint-tenant-rls.md`: políticas-alvo (administradora L1 via `coproperty_management`, break-glass de staff, janela de migração M31). **Nenhuma implementada** além das 3 políticas acima.
- [doc] `docs/programa/acta-gate-4-e0-codigo.md` (~l.51–52): pool Drizzle com transação por request + RLS real pendente; job dedicado marcado "opcional" (estado já superado pelo `tenant-rls`).
- [doc] `docs/programa/critico-revisao-m32-m34.md:23`: **SAC-L0 vê metadados de clientes L1/L2 sem RLS + audit implementados** (severidade Alta, owner CTO).

### G-STAGING
- [código] `compose.yaml`: cabeçalho "stack de desenvolvimento local"; **não há arquivo compose de staging**. `infra/` contém só `infra/mqtt/`.
- [código] `compose.yaml` serviço `api`: `GESTIAPH_E0_DEV_AUTH: ${GESTIAPH_E0_DEV_AUTH:-1}` → **auth de desenvolvimento ligada por padrão**. Qualquer espelho de staging que herde esse compose expõe login falso.
- [código] `compose.yaml`: `redis:alpine` sem persistência; `eclipse-mosquitto:latest` (tag não fixada); `postgres:alpine` (tag não fixada); `nats:2.15.3`.
- [doc] `docs/programa/ceo-orquestracao.md:165` "Staging inexistente antes dia 45"; `:349` "escopo limitado a ADR-001 até E0.3 staging".
- [doc] `docs/architecture/blueprint-desenvolvimento.md`: não contém menção a staging (busca por "staging" sem resultado); a tabela da l.26 cita o blueprint como referência de E0, mas o blueprint não define o ambiente. **Referência da tabela fonte não confirmada.**
- [código] `apps/web/src/api/dev-session.ts` e `apps/web/src/components/DevSessionPanel.tsx`: painel/sessão de desenvolvimento no frontend. Garantir que não sejam empacotados em build de staging: `[NÃO VERIFICADO]` (não li o build config).

### G-PATTERN-CATALOG
- [doc] `docs/engineering/catalogo-padroes-gestiaph.md`: frontmatter `status: accepted`, `ceo_accepted: 2026-12-08`, `owner_roles: [dp, cto]`. Seções: §1 Backend (Service sem import de `elysia`), §2 Multi-tenant (header `X-Coproperty-Id` validado, `SET LOCAL`, jobs com conexão dedicada), §3 Anti-padrões (lista vermelha), §4 Frontend, §5 Testes (regressão cross-tenant por módulo com DB ou guard), §6 Evolução.
- [código] `package.json` raiz: scripts `graphify:check`, `test:api`, `test:contracts`, `verify`, `ci:local`. **Sem lint de arquitetura**.
- [código] `find` por `biome`, `eslint`, `.dependency-cruiser`: só `.graphify/.graphifyignore`. **Não encontrado no repo** configuração de lint de importação.
- [código] `scripts/graphify-check.mjs`: verifica índice do grafo, **não regras de importação** (sem `import`/`layer`/`forbid` relevantes).
- [código] `apps/api/src/modules/*`: import entre módulos de `service.ts`/`repository.ts`: **não verificado por ferramenta** (sem regra automatizada).
- [código] `.github/workflows/ci.yml`: jobs `repo-sanity`, `api`, `tenant-rls`, `containers`. **Nenhum job de lint/import/anti-padrão.**

### G-PLATFORM-ADMIN
- [código] `apps/api/src/app.ts`: rotas `/v1/session/*`, `/v1/tenant/ping`, domínio, webhooks, `agents mcp`, `openbot`. **Nenhuma rota `/platform`** (não encontrado no repo).
- [código] `apps/api`, `apps/web`: **não encontrado no repo** `platform_support`, `platform_operator`, `impersonat`, `support_session`.
- [doc] `docs/programa/dashboard-plataforma-saas.md`: rota `/platform` (l.7); L0 com `platform_id` sem RLS de `coproperty_id` (l.21); roles `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance` (l.40–46); regra "nenhum role L0 herda L1/L2" (l.48); sessão de suporte com `support_session_id`, motivo, **TTL ≤ 4 h**, log imutável (l.48); API `platform/*` sem `SET LOCAL app.coproperty_id` com policies `platform_role` (l.83); gate G-PLATFORM-ADMIN antes de GA interno (l.152).
- [doc] `docs/product/modulo-auditoria-observabilidad-dashboards.md`: `/platform/audit/dashboards` (l.34); `platform_support` com impersonação (l.97); "L0 separado; logs impersonação" (l.109).

### G-OBS-DASHBOARD
- [código] **Não encontrado no repo**: OpenTelemetry, OTLP, exportador, máscara de PII em log (busca por `otel`, `opentelemetry`, `mask`, `pii` em `apps/api/src` sem resultado).
- [código] `apps/api/src/app.ts:60` rota `GET /health` (corpo de `apps/api/src/health.ts`); métricas RED por rota: **não encontrado no repo**.
- [doc] `docs/product/modulo-auditoria-observabilidad-dashboards.md`: retenção de uso 24 meses (l.54); métricas técnicas 90 dias hot (l.54); eventos com hash de filtros em vez de valores PII (l.51); traces com `trace_id` (l.26); "OpenTelemetry → backend métricas (TBD em ADR)" (l.62); "Sem prometer SIEM enterprise dia 1" (l.107).
- [doc] `docs/programa/critico-revisao-onda-2-m37-m38.md:58` (severidade Alta, PII em log de dashboard → mascaramento) e l.15 (M37 pendente de retenção + ADR OTel).
- [doc] `docs/architecture/mapa-contextos-nfr.md`: NFR-AUDIT 24 meses hot; regra de logs sem PII.
- [doc] `docs/programa/debates/debate-cto.md` Rodada 7 (l.180–209): OTel staging primeiro; produção quando overhead <5 % p95 (l.203); RED por rota e checks DB/Redis/MQTT (l.185).

### G-COMMS-PLATFORM
- [doc] `docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md`: frontmatter `status: proposed` (l.1–10); corpo l.44 "este ADR accepted" (**conflito interno**); decisões 1–16 (outbox, envelope versionado, relay `SKIP LOCKED` ≤100 linhas por ciclo, consumidores idempotentes, canais, categorias de consentimento operativa/comercial, Ley 2300 arts. 3–4 via ADR-019, exceção `crisis` dependente de G-LEGAL-COMMS-HORARIO, status de entrega, dead letter, RLS em toda tabela de plataforma, logs sem conteúdo, topologia NATS, MQTT com TLS/auth antes de produção, `nats:2.15.3` self-host, condição Bun, teste de durabilidade); não decidido: provedor de e-mail/SMS, retenção, limites, tenancy NATS, protocolo MQTT, sync de file store (l.52–59).
- [doc] `docs/engineering/plataforma-comunicaciones-notificaciones-eventos.md`: status proposed; slices CM-0..CM-5; §10 PII/logs; §11 testes (consumidor duplicado, opt-out, agendamento fora de janela, dead após backoff, payload inválido rejeitado, `coproperty_id` ausente rejeitado, relay crash entre PubAck e UPDATE, `ack_wait`, `kill -9` do `nats-server` no CM-0, compatibilidade Bun); §13 decisões abertas (G-COMMS-EMAIL-SMS CTO+CFO; G-LEGAL-COMMS-HORARIO Legal; G-COMMS-RETENCION Legal+CTO; G-COMMS-LIMITES CFO+Ops; G-WA-TEMPLATE Legal+CTO; G-NATS-TENANCY CTO; G-NATS-DURABILIDADE CTO+Ops; G-MQTT-DISPOSITIVOS Ops+fornecedor; G-NATS-BUN CTO).
- [doc] `docs/architecture/adr/ADR-019*.md` l.64–68: Ley 2300 arts. 3–4 aplicados à cobrança por decisão CEO; alcance do art. 1 para PH **não confirmado** (pendência Legal, l.82).
- [código] Outbox, `domain_event`, `processed_event`, `delivery_attempt`, `notification_request`, `dead_letter`: **não encontrado no repo** (`apps/api`, `apps/web`).
- [código] `packages/contracts/src/`: pastas council, finance, governance, operations, reservations, security, tenant, workforce. **Sem envelope de evento** (não encontrado).
- [código] `apps/api`: cliente NATS/JetStream, MQTT, Redis Streams: **não encontrado no repo**.
- [doc] `docs/engineering/stack-catalog.md:98-99`: `@nats-io/jetstream` 3.5.0 e `nats-server` v2.15.3; compatibilidade Bun `[NÃO VERIFICADO]`.
- [doc] `docs/engineering/stack-catalog.md:45-46`: Redis e Mosquitto catalogados.
- [código] `infra/mqtt/mosquitto.conf`: `listener 1883`, `allow_anonymous true`, sem TLS. Contradiz requisito ADR-020 (TLS/auth antes de produção). Não é código de produção, mas é o único broker definido.
- [doc] `docs/product/modulo-comunicaciones-conjunto.md`: canal crise (l.21) e WhatsApp via Baileys (l.64; ADR-010 l.19–21: credenciais cifradas, sessão por `coproperty_id`).

### G-COMMS-EMAIL-SMS
- [doc] `docs/engineering/stack-catalog.md`: **nenhum provedor de e-mail ou SMS catalogado** (busca sem resultado).
- [doc] Spec §13: decisão aberta "provedor de e-mail e SMS" (CTO+CFO); gate l.76 exige "doc oficial, versão latest estável e linha no stack-catalog antes de código".
- [código] `apps/api`: **não encontrado no repo** qualquer cliente de e-mail ou SMS. `apps/api/src/auth/auth.ts` usa `emailAndPassword` (Better Auth), sem provedor de envio configurado nesse arquivo (`requireEmailVerification: false`).
- **Nota 2026-12-09 (decisão do dono, comunicada pelo Main):** Gmail em produção como provedor de e-mail, com biblioteca de envio abstrata; pushback registrado em `decisoes-do-dono-2026-12-09.md:57`. Estado `abierto` mantido. Pré-condições antes de código seguem pendentes: doc oficial, linha no `stack-catalog.md`, aprovação de custo do CFO.

---

## Debate

Formato: proposta → crítica → decisão, por papel. Papéis do cluster: CTO, DP, SD, CSO, Crítico. Objeções do Crítico numeradas C1–C12 (≥10). Decisões que exigem CEO ou externo marcadas **[CEO]** ou **[EXTERNO]**. Debate simulado por papel; não é decisão do CEO.

### Rodada 1: estado canônico do G-TENANT e escopo de E0

**Proposta (CTO):** manter G-TENANT em `en progreso`. Declarar explicitamente: o que está pronto (3 tabelas com RLS, teste real no job `tenant-rls`) e o que falta (RLS em tabelas de domínio, pool Drizzle com contexto por transação, prefixo Redis/MQTT).

**Crítica (Crítico):**
- C1. Dizer "en progreso" sem declarar a lacuna de domínio dá falsa sensação de cobertura: os módulos de domínio usam fixtures em memória, então nenhuma tabela de domínio está protegida por RLS.
- C2. A l.109 ainda afirma "falta job CI em repo", mas o job existe; a tabela-fonte está desatualizada e pode induzir o CEO a bloquear um gate já parcialmente atendido.
- C3. `0001_tenant_rls_skeleton.sql` órfão com texto "E0.2" pode ser aplicado por engano em outro ambiente.

**Decisão (CTO):** estado canônico `en progreso`. Remover ou sinalizar `0001_tenant_rls_skeleton.sql` (ação no repo, fora deste dossiê). Atualizar l.109 e l.80/127 para o estado canônico **[CEO]** (revisar a tabela fonte). Declarar explicitamente em todo critério GO que as tabelas de domínio ainda não têm RLS.

### Rodada 2: estado do G-COMMS-PLATFORM e status do ADR-020

**Proposta (SD):** G-COMMS-PLATFORM `propuesto`, alinhado ao frontmatter `proposed`. Tratar o l.44 do ADR ("este ADR accepted") como erro de texto a corrigir por quem editou o ADR.

**Crítica (Crítico):**
- C4. Um ADR que diz `proposed` no frontmatter e `accepted` no corpo é a mesma inconsistência que pode fazer um gate ser tratado como aprovado sem ter sido. Não basta escolher um lado; é preciso decisão explícita do CEO sobre o status.
- C5. ADR-020 lista 16 decisões e 9 itens não decididos (l.52–59). Aceitar o ADR sem fechar os não decididos deixa G-COMMS-EMAIL-SMS e G-NATS-TENANCY sem dono de decisão.

**Decisão (SD):** canônico `propuesto` até o CEO decidir o status do ADR-020. **[CEO]** Pergunta: "O ADR-020 está aceito (status accepted) ou proposto? Se aceito, quais itens de §13 ficam como decisão posterior?"

### Rodada 3: staging e auth de desenvolvimento

**Proposta (CSO):** G-STAGING só pode ser fechado com ambiente nomeado, isolado de dev, e sem `GESTIAPH_E0_DEV_AUTH=1`. Enquanto o compose de dev liga dev auth por padrão, qualquer staging derivado herda a falha.

**Crítica (Crítico):**
- C6. `compose.yaml` define `GESTIAPH_E0_DEV_AUTH` com padrão `1`. Um espelho de staging que copie esse compose expõe login falso (header `x-dev-user-id`).
- C7. "Staging inexistente antes dia 45" (`ceo-orquestracao.md:165`) não tem data de ambiente, provedor, custo ou dono operacional. Sem isso, G-STAGING não tem critério testável.
- C8. Tags `postgres:alpine` e `eclipse-mosquitto:latest` não fixadas: staging sem reprodutibilidade.

**Decisão (CSO):** staging exige (a) compose de staging separado, sem dev auth; (b) imagens com tag fixada; (c) segredos fora do repo. Hospedagem e custo: **[CEO]** e **[EXTERNO]** (Ops/fornecedor). O compose de dev pode manter o padrão; a proibição de dev auth em staging/prod entra no critério de aceitação.

### Rodada 4: observabilidade, PII e retenção (G-OBS-DASHBOARD) e console L0 (G-PLATFORM-ADMIN)

**Proposta (CTO):** G-OBS-DASHBOARD exige ADR OTel (a criar), política de retenção (24 meses uso, 90 dias métricas hot conforme M37) e mascaramento de PII. G-PLATFORM-ADMIN exige roles L0 separados, sessão de suporte com TTL ≤ 4 h e log imutável.

**Crítica (Crítico):**
- C9. Retenção de 24 meses para uso de dashboard e de PII mascarada é decisão jurídica e de produto, não técnica. Não posso afirmar que 24 meses atende a LGPD ou regra setorial; deve ir a Legal (externo).
- C10. SAC-L0 vê metadados de clientes L1/L2 sem RLS nem audit (`critico-revisao-m32-m34.md:23`, Alta). Isso é o mesmo risco de G-TENANT aplicado ao console L0: G-PLATFORM-ADMIN não pode fechar antes de G-TENANT para tabelas de domínio.
- C11. "Sem prometer SIEM enterprise dia 1" (M37 l.107) é correto, mas não define o que é "auditado". Sem lista de eventos de impersonação obrigatórios, o critério GO fica vago.

**Decisão (CTO + CSO):** G-PLATFORM-ADMIN não passa a `en progreso` sem G-TENANT aplicado às tabelas de plataforma. G-OBS-DASHBOARD: ADR OTel a criar (não criado agora). Retenção de 24 meses e mascaramento: **[EXTERNO]** Legal (pergunta abaixo). Lista de eventos de impersonação: **[CEO]** aprovar.

### Rodada 5: comunicações (G-COMMS-PLATFORM, G-COMMS-EMAIL-SMS) e síntese

**Proposta (SD + CTO):** G-COMMS-PLATFORM avança por slices CM-0 a CM-5 apenas quando liberado. CM-0 (outbox, envelope, relay, NATS local) é o primeiro passo técnico, mas **só após liberação de código E0** e status do ADR resolvido. G-COMMS-EMAIL-SMS fica `abierto` até provedor escolhido com doc oficial e linha no stack-catalog.

**Crítica (Crítico):**
- C12. A regra "sem canal antes de preferência e horário" (ADR-020) depende de G-LEGAL-COMMS-HORARIO, que ainda não tem parecer. Ley 2300 arts. 3–4 aparecem em ADR-019 como decisão do CEO, mas a aplicabilidade a PH não está confirmada (ADR-019 l.82). Enviar e-mail/SMS sem isso é risco de contato fora de franja.
- C13. Mosquitto em `infra/mqtt/mosquitto.conf` tem `allow_anonymous true` e sem TLS, enquanto ADR-020 exige TLS/auth antes de produção. Não é código de produção hoje, mas é o broker que o staging usaria.
- C14. Nenhum provedor de e-mail/SMS no stack-catalog e nenhum cliente no código. Escolher fornecedor sem contrato, sem SLA e sem custo aprovado pelo CFO é decisão [CEO] + [EXTERNO].

**Decisão (SD + CTO + CSO):** G-COMMS-PLATFORM canônico `propuesto`. G-COMMS-EMAIL-SMS canônico `abierto`. Todos os itens de comunicação que dependem de Legal ou de fornecedor são **[EXTERNO]**. Nenhum código de comunicação antes de liberação E0 e decisão de status do ADR-020 **[CEO]**.

---

## Dossiê por gate

### G-TENANT
- **Critério GO** (tabela l.25, l.80): "RLS em domínio; test fuga cross-tenant CI merge blocker; prefijo tenant Redis/MQTT". Dependência: GA E1–E6.
- **Falta para cumprido:**
  1. RLS em todas as tabelas de domínio com `coproperty_id` (hoje só 3 tabelas: `coproperties`, `management_companies`, `memberships`).
  2. Pool Drizzle com transação por request e `SET LOCAL` (tx-scoped).
  3. Jobs/workers com conexão dedicada ou rol de serviço por tenant (ADR-001).
  4. Prefixo de tenant em Redis e MQTT: **não encontrado no repo**.
  5. Teste de fuga com dois usuários e dois `coproperty_id` cobrindo as tabelas novas (hoje 5 testes em `tenant-rls.test.ts`).
  6. Confirmar que `tenant-rls` é merge blocker em branch protection: `[NÃO VERIFICADO]`.
  7. Remover ou corrigir `0001_tenant_rls_skeleton.sql`.
- **Decisão CEO necessária:** sim. Pergunta exata: "Confirma G-TENANT como `en progreso` (canônico) e autoriza a remoção do arquivo órfão `0001_tenant_rls_skeleton.sql` e a atualização das linhas l.80, l.109 e l.127 da tabela-fonte?"
- **Ação externa:** nenhuma. Verificação de branch protection: CTO (interno, repositório).
- **Pronto para desenvolver quando liberado:**
  - Critérios: (a) toda tabela com `coproperty_id` tem `ENABLE ROW LEVEL SECURITY` e policy; (b) escrita sem contexto falha; (c) leitura de outro tenant retorna zero linhas; (d) job sem contexto falha fechado.
  - Testes: integração Postgres real para cada tabela nova; teste de inserção cruzada; teste de job sem `SET LOCAL`; teste de pool (contexto não vaza entre requisições).
  - ADR: **ADR-001 existente**. Não criar ADR novo; se a política de administradora L1 (`coproperty_management`) for implementada, requer revisão de ADR-001 (a criar).
- **Riscos abertos:**
  1. Módulos de domínio usam fixtures em memória: falsa sensação de isolamento até migração.
  2. SAC-L0 vê dados sem RLS (`critico-revisao-m32-m34.md:23`).
  3. Dev auth ligável por env (`GESTIAPH_E0_DEV_AUTH`).

### G-STAGING
- **Decisão (2026-12-10, por delegação do dono ao coordenador):** definição aceita: ambiente `staging` nomeado e isolado de dev, dev auth desligada (`GESTIAPH_E0_DEV_AUTH=0` com teste de boot, PLAT-9), tags fixadas (PLAT-8), backup e restore testados (PLAT-10), segredos fora do repo, dados sintéticos. Provedor e custo: CTO/Ops e CFO. Provisionamento é tarefa, não bloqueio de documentação.
- **Critério GO** (tabela l.26): "Staging Compose espelho antes día 45"; l.81: "Staging Compose operativo"; dependência: prod MQTT/auth.
- **Falta para cumprido:**
  1. Ambiente nomeado (ex.: `staging`) com provedor e dono operacional.
  2. Compose/infra de staging separado de `compose.yaml` (dev).
  3. Dev auth desligado (`GESTIAPH_E0_DEV_AUTH` não definido ou `0`).
  4. Imagens com tag fixada (postgres, mosquitto, redis, nats).
  5. Segredos fora do repo.
  6. Referência de E0 no blueprint (l.26) confirmada: `[NÃO VERIFICADO]` (blueprint não menciona staging).
- **Decisão CEO necessária:** sim. Pergunta exata: "Autoriza o ambiente de staging (provedor, custo mensal e dono operacional a definir pelo CTO/Ops) e aceita que dev auth fique proibido nele?"
- **Ação externa:** hospedagem/provedor de staging: CTO + Ops (contratação); custo aprovado pelo CFO.
- **Pronto para desenvolver quando liberado:**
  - Critérios: (a) subir staging do zero com um comando; (b) `GESTIAPH_E0_DEV_AUTH=1` falha o boot em staging; (c) health da API e do Postgres; (d) backup e restore testados (RPO 24 h, RTO 4 h, `mapa-contextos-nfr.md`).
  - Testes: smoke de health; teste de restore; teste de que dev auth não está ligado.
  - ADR: **a criar** "ADR de ambientes (dev/staging/prod)". Não criado agora.
- **Riscos abertos:**
  1. Dev auth default `1` no compose.
  2. Tags não fixadas.
  3. Sem staging, G-TENANT não é testado fora de CI.

### G-PATTERN-CATALOG
- **Critério GO** (tabela l.66): "Catálogo padrões/anti-padrões; checklist PR antes E1 amplo". Dependência: débito estrutural E1+.
- **Falta para cumprido:**
  1. Lint/import CI que impeça import de `service.ts`/`repository.ts` entre módulos (anti-padrão §3).
  2. Regra que impeça `elysia` em `service.ts` (§1).
  3. Checklist de PR com itens do catálogo (§2 multi-tenant, §5 testes).
  4. Teste de regressão cross-tenant por módulo com DB ou guard (§5): hoje só `tenant-guard.test.ts` (em memória).
- **Decisão CEO necessária:** não. Decisão de ferramenta de lint (ex.: dependency-cruiser ou biome) é do DP+CTO. Se a ferramenta exigir nova dependência, **[CEO]** aprova a inclusão.
- **Ação externa:** nenhuma.
- **Pronto para desenvolver quando liberado:**
  - Critérios: (a) CI falha ao importar `service`/`repository` entre módulos; (b) CI falha ao importar `elysia` em `service.ts`; (c) checklist de PR no template.
  - Testes: fixture de violação que o linter detecta (teste de regra, não de código de negócio).
  - ADR: **não necessário** (catálogo já é a fonte). Se for adotada nova ferramenta, registrar no catálogo §6.
- **Riscos abertos:**
  1. Regra sem ferramenta é só convenção.
  2. Dois módulos já usam fixtures em memória: refatoração estrutural pode vazar.
  3. Lint de importação pode gerar ruído se o grafo `graphify` não for usado como fonte.

### G-PLATFORM-ADMIN
- **Critério GO** (tabela l.63): "Roles L0 separados de L1/L2; sesión soporte auditada; PII enmascarada; API `platform/*`". Dependência: GA console interno.
- **Falta para cumprido:**
  1. Roles `platform_*` definidos no modelo de dados e policies `platform_role` (hoje não encontrado).
  2. Rota `/platform` e `/v1/platform/*` (não encontrado no repo).
  3. Sessão de suporte com `support_session_id`, motivo, TTL ≤ 4 h e log imutável.
  4. Mascaramento de PII no console.
  5. Dependência: G-TENANT aplicado às tabelas de plataforma.
- **Decisão CEO necessária:** sim. Pergunta exata: "Aprova o modelo de roles L0 (`platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`), a regra de não herança de L1/L2 e TTL máximo de 4 h para sessão de suporte?"
- **Ação externa:** parecer de Legal/DPO sobre mascaramento e retenção de logs de impersonação (**[EXTERNO]**).
- **Pronto para desenvolver quando liberado:**
  - Critérios: (a) role `platform_support` não lê dados de residentes sem sessão de suporte; (b) sessão expira em ≤ 4 h; (c) toda impersonação gera registro imutável com motivo; (d) PII mascarada nas telas de suporte.
  - Testes: integração de policy por role; teste de expiração de sessão; teste de log append-only; teste de máscara.
  - ADR: **a criar** "ADR de acesso L0 e impersonação". Não criado agora.
- **Riscos abertos:**
  1. SAC-L0 hoje vê metadados sem audit (`critico-revisao-m32-m34.md:23`).
  2. Impersonação sem motivo obrigatório vira bypass de RLS.
  3. Console L0 sem G-TENANT aplicado é inseguro.

### G-OBS-DASHBOARD
- **Critério GO** (tabela l.54): "Retenção uso; mascaramento PII; sem SIEM prometido v1"; PII em log de dashboard bloqueia GA (R37, l.175); falta ADR OTel export.
- **Falta para cumprido:**
  1. ADR de export OTel (a criar): backend de métricas e traces, OTLP, staging antes de produção.
  2. Política de retenção documentada: 24 meses uso, 90 dias métricas hot (M37 l.54); confirmação jurídica.
  3. Mascaramento de PII em logs e spans (`coproperty_id` em spans, sem e-mail/documento/biometria: catálogo §3).
  4. Hash de filtros no evento `dashboard.filter_changed` (M37 l.51) implementado: `[NÃO VERIFICADO]` (não há código de evento).
  5. Health RED por rota e checks DB/Redis/MQTT (debate-cto R5): não encontrado no repo.
- **Decisão CEO necessária:** sim. Pergunta exata: "Aprova a retenção de 24 meses para dados de uso de dashboard e 90 dias para métricas hot, sujeita a parecer de Legal?"
- **Ação externa:** parecer de Legal sobre retenção e mascaramento (**[EXTERNO]**); escolha de backend OTel: CTO (interno).
- **Pronto para desenvolver quando liberado:**
  - Critérios: (a) nenhum e-mail, documento ou biometria aparece em log/span (teste de busca em saída); (b) `coproperty_id` presente em spans; (c) retenção configurável e documentada; (d) OTel desligado em prod até overhead <5 % p95 (debate-cto R5).
  - Testes: teste de máscara sobre payload real de exemplo (fixture sintética); teste de atributos de span.
  - ADR: **a criar** "ADR OTel export". Não criado agora.
- **Riscos abertos:**
  1. PII em log de dashboard (R37 Alta).
  2. Retenção sem parecer jurídico.
  3. Sem métricas hoje: GA sem SLO observável.

### G-COMMS-PLATFORM
- **Critério GO** (tabela l.75): "Outbox + envelope versionado + consumidores idempotentes + preferências e horário aplicados antes de qualquer envio" (R58, l.196).
- **Falta para cumprido:**
  1. Decisão de status do ADR-020 (`proposed` vs `accepted`).
  2. Fechamento dos itens não decididos (§13 da spec): tenancy NATS, protocolo MQTT, retenção, limites.
  3. Outbox, envelope e `processed_event` (não encontrado no repo).
  4. Relay com `SKIP LOCKED` e consumidores idempotentes (não encontrado no repo).
  5. Parecer Legal sobre horário (`G-LEGAL-COMMS-HORARIO`) e retenção (`G-COMMS-RETENCION`).
  6. Testes da spec §11 (lista de 10 casos).
- **Decisão CEO necessária:** sim. Pergunta exata: "O ADR-020 está `accepted` ou `proposed`? Se aceito, confirma que os itens §13 seguem como decisões posteriores e autoriza CM-0 apenas após liberação de código E0?"
- **Ação externa:** Legal: horário de contato e retenção (**[EXTERNO]**); CTO+Legal: parecer sobre `crisis` (exceção a horário).
- **Pronto para desenvolver quando liberado:**
  - Critérios: (a) toda mensagem de evento tem `coproperty_id` (teste de rejeição); (b) consumidor duplicado não envia duas vezes; (c) opt-out impede envio; (d) agendamento fora de janela (Ley 2300 art. 3, se confirmado) não envia; (e) dead letter após backoff; (f) relay recupera crash entre PubAck e UPDATE.
  - Testes: os 10 da spec §11; teste de `kill -9` do `nats-server` (CM-0); teste de compatibilidade Bun (`[NÃO VERIFICADO]`).
  - ADR: **ADR-020 existente**. Subdecisões (tenancy NATS, MQTT) a criar como ADRs próprios quando decididas.
- **Riscos abertos:**
  1. Envio fora de franja (ADR-019/Ley 2300 aplicabilidade não confirmada).
  2. Envio duplicado sem idempotência.
  3. Compatibilidade Bun/NATS não verificada.

### G-COMMS-EMAIL-SMS
- **Critério GO** (tabela l.76): "Escolha com doc oficial, versão latest estável e linha no stack-catalog antes de código". Dependência: CM-5.
- **Falta para cumprido:**
  1. Comparação de fornecedores com doc oficial (não feita neste dossiê).
  2. Linha no `stack-catalog.md` (não encontrado).
  3. Aprovação de custo (CFO).
  4. Decisão de domínio de envio e SPF/DKIM: `[NÃO VERIFICADO]` (não é escopo do repo).
- **Decisão CEO necessária:** sim. Pergunta exata: "Aprova o orçamento mensal para provedor de e-mail e SMS e autoriza a escolha pelo CTO e CFO com comparação documentada?"
- **Ação externa:** contrato e SLA com fornecedor escolhido (**[EXTERNO]**); teste de envio em conta sandbox do fornecedor.
- **Pronto para desenvolver quando liberado:**
  - Critérios: (a) provedor com doc oficial e versão latest estável registrado no stack-catalog; (b) envio respeita opt-out e horário; (c) status de entrega persistido em `delivery_attempt`; (d) log sem conteúdo.
  - Testes: adaptador com mock HTTP e timeout; teste de status; teste de log sem corpo de mensagem.
  - ADR: **a criar** "ADR de provedor de e-mail/SMS" após escolha. Não criado agora.
- **Riscos abertos:**
  1. Sem provedor escolhido, CM-5 bloqueado.
  2. E-mail pode vazar assunto com PII (critico-consolidado, debate-sd R5: Google M38 logs).
  3. SMS sem fallback de horário (Ley 2300) se o parecer for positivo.

---

## Backlog de desenvolvimento preparado

Nenhum item é código. Cada item está preparado; execução só após liberação. Épica indicada como `E0` (única com código permitido), `E1+` (bloqueada por mandato) ou `Doc` (apenas documentação). Quando a épica não está na tabela-fonte: `[épica a confirmar]`.

| ID | Gate | Entregável | Dependência | Épica |
| --- | --- | --- | --- | --- |
| PLAT-1 | G-TENANT | Remover ou corrigir `0001_tenant_rls_skeleton.sql` órfão | CEO (autorização) | E0 |
| PLAT-2 | G-TENANT | RLS e policy nas tabelas de domínio com `coproperty_id` (uma migração por contexto) | PLAT-1; ADR-001 | E0 |
| PLAT-3 | G-TENANT | Pool Drizzle com transação por request e `SET LOCAL` | PLAT-2 | E0 |
| PLAT-4 | G-TENANT | Prefixo de tenant em Redis e MQTT | PLAT-3; decisão de tenancy NATS (G-NATS-TENANCY) | E1+ `[épica a confirmar]` |
| PLAT-5 | G-TENANT | Teste de fuga cross-tenant por tabela de domínio (Postgres real) | PLAT-2 | E0 |
| PLAT-6 | G-TENANT | Confirmar `tenant-rls` como merge blocker em branch protection | Acesso admin ao repo | Doc |
| PLAT-7 | G-STAGING | ADR de ambientes (dev/staging/prod) | CEO (provedor e custo) | Doc |
| PLAT-8 | G-STAGING | Compose/infra de staging sem dev auth, com tags fixadas | PLAT-7 | E0 (`[épica a confirmar]`) |
| PLAT-9 | G-STAGING | Teste de boot que falha se `GESTIAPH_E0_DEV_AUTH=1` em staging | PLAT-8 | E0 |
| PLAT-10 | G-STAGING | Backup e restore testados (RPO 24 h, RTO 4 h) | PLAT-8; `mapa-contextos-nfr.md` | E0 |
| PLAT-11 | G-PATTERN-CATALOG | Regra de lint/import: sem import de `service`/`repository` entre módulos | Decisão DP+CTO da ferramenta | E0 |
| PLAT-12 | G-PATTERN-CATALOG | Regra: sem `elysia` em `service.ts` | PLAT-11 | E0 |
| PLAT-13 | G-PATTERN-CATALOG | Checklist de PR com itens do catálogo §2 e §5 | Nenhuma | Doc |
| PLAT-14 | G-PLATFORM-ADMIN | ADR de acesso L0 e impersonação | CEO (modelo de roles, TTL 4 h) | Doc |
| PLAT-15 | G-PLATFORM-ADMIN | Roles `platform_*` e policies `platform_role` | PLAT-14; PLAT-2 | E1+ `[épica a confirmar]` |
| PLAT-16 | G-PLATFORM-ADMIN | Sessão de suporte com TTL ≤ 4 h e log imutável | PLAT-15 | E1+ `[épica a confirmar]` |
| PLAT-17 | G-PLATFORM-ADMIN | Mascaramento de PII no console L0 | Parecer Legal/DPO | E1+ `[épica a confirmar]` |
| PLAT-18 | G-OBS-DASHBOARD | ADR OTel export (backend de métricas e traces) | CTO | Doc |
| PLAT-19 | G-OBS-DASHBOARD | Política de retenção documentada (24 m uso, 90 d métricas) | CEO + parecer Legal | Doc |
| PLAT-20 | G-OBS-DASHBOARD | Máscara de PII em logs e spans, com teste de busca em saída | PLAT-18; PLAT-19 | E1+ `[épica a confirmar]` |
| PLAT-21 | G-OBS-DASHBOARD | Atributo `coproperty_id` em spans | PLAT-18 | E1+ `[épica a confirmar]` |
| PLAT-22 | G-OBS-DASHBOARD | Métricas RED por rota e health com checks DB/Redis/MQTT | PLAT-18 | E1+ `[épica a confirmar]` |
| PLAT-23 | G-COMMS-PLATFORM | Decisão de status do ADR-020 | CEO | Doc |
| PLAT-24 | G-COMMS-PLATFORM | Fechar itens §13 do ADR-020 (retenção, limites, tenancy NATS, MQTT) | PLAT-23; Legal; CFO+Ops; CTO | Doc |
| PLAT-25 | G-COMMS-PLATFORM | CM-0: outbox, envelope, relay `SKIP LOCKED`, NATS local | PLAT-23; liberação E0; PLAT-3 | E0 (CM-0) |
| PLAT-26 | G-COMMS-PLATFORM | Consumidor idempotente com `processed_event` | PLAT-25 | E0 |
| PLAT-27 | G-COMMS-PLATFORM | Testes da spec §11 (10 casos, incl. `kill -9` do NATS) | PLAT-25, PLAT-26 | E0 |
| PLAT-28 | G-COMMS-PLATFORM | Preferências e horário aplicados antes de envio | Parecer Legal (G-LEGAL-COMMS-HORARIO) | E1+ `[épica a confirmar]` |
| PLAT-29 | G-COMMS-EMAIL-SMS | Comparação documentada de provedores com doc oficial | CEO (orçamento); CFO | Doc |
| PLAT-30 | G-COMMS-EMAIL-SMS | Linha no `stack-catalog.md` do provedor escolhido | PLAT-29 | Doc |
| PLAT-31 | G-COMMS-EMAIL-SMS | Adaptador de envio com mock HTTP, timeout e status persistido | PLAT-30; PLAT-25 | E1+ CM-5 |

---

## Pendências para o CEO

1. **[CEO]** Estado canônico de G-TENANT (`en progreso`) e autorização para remover `0001_tenant_rls_skeleton.sql` e corrigir l.80, l.109, l.127 da tabela-fonte.
2. **[CEO]** Status do ADR-020 (`proposed` no frontmatter vs `accepted` no corpo l.44) e confirmação de que G-COMMS-PLATFORM segue `propuesto`.
3. **[CEO]** Autorizar ambiente de staging (provedor, custo, dono operacional) e confirmar proibição de dev auth nele.
4. **[CEO]** Modelo de roles L0 e TTL de 4 h para sessão de suporte (G-PLATFORM-ADMIN).
5. **[CEO] + [EXTERNO]** Retenção de 24 meses (uso) e 90 dias (métricas) para G-OBS-DASHBOARD: parecer de Legal.
6. **[CEO] + [EXTERNO]** Horário de contato e aplicabilidade da Ley 2300 a PH (G-LEGAL-COMMS-HORARIO): parecer de Legal, sem o qual `crisis` e horário de comunicação não fecham.
7. **[CEO] + [EXTERNO]** Orçamento e escolha de provedor de e-mail e SMS (G-COMMS-EMAIL-SMS): CTO + CFO.
8. **[CEO]** Confirmar que a ferramenta de lint de importação (G-PATTERN-CATALOG) pode entrar como dependência de desenvolvimento.
9. **[CEO]** Autorizar ADRs a criar (OTel, ambientes, acesso L0): ADRs não criados agora.
