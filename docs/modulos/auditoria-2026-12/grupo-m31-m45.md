---
snapshot: auditoria-2026-12
---

> **Snapshot imutável da auditoria de módulos 2026-12** (publicado 2026-12-12, dono C:
> Arquiteto). Fotografia datada: não editar — auditoria nova = pasta nova. Estado vivo
> mora no [índice único de módulos](../README.md) e no §9/frontmatter de cada spec.
> Caminhos `~/workspace/...` citados no texto são as fontes locais da auditoria.

# Auditoria de módulos GestiaPH — grupo M31–M45 (lente: segurança)

**Papel do autor:** segurança (carta do time em `~/workspace/gestiaph-time-papeis.md`; coordenação Lume).
**Snapshot auditado:** repo local `~/workspace/GestiaPH`, 2026-12-11, `main` até migration `0100_payment_intents`.
Depois do snapshot entraram 0101 (M52, #228), 0102 (M69, #576), 0103 (M75, #528), 0104 (#524) e 0105 (M11, #218) —
nenhuma fecha lacuna deste grupo; a única ajuda indireta é M52 (equipo operativo) como pré-requisito de M39/M42.
**Método:** só leitura, sem rodar código, sem GitHub. Fontes: `AGENTS.md`, `docs/programa/catalogo-modulos.md`,
`docs/programa/matriz-spec-codigo-2026-12-10.md`, `~/workspace/gestiaph-analise-completa.md`,
specs `docs/specs/modulos/M31…M45`, código em `apps/api`, `apps/web`, `packages/contracts`, migrations.
Contagens de teste = casos `test()/it()` contados estaticamente, não execução.
**M41 não existe — confirmado:** catálogo linha 1 ("M1–M53, sem M41"), linha 107 ("M41 | Lacuna; não usar"),
sem spec `M41-*` e sem código. Grupo real = **14 módulos** (M31–M40, M42–M45).

**Donos de lacuna** (um por lacuna, entre os papéis da carta): **SD** system designer · **ARQ** arquiteto de
soluções · **DP** design patterns · **BD** banco de dados · **SEG** segurança · **INT** integrações/API ·
**FDE** forward deployed engineer (só na seção de campo, §4).

**Régua do % honesto** (mesma para todos): spec vigente 10 · dados/RLS 15 · API/contratos 15 · telas 10 ·
seed 5 · testes 10 · integrações 10 · roles/segurança/auditoria 15 · es-CO 10. "Domínio puro testado sem
persistência/rota" conta em testes/spec, **não** em dados/API — é o padrão dominante deste grupo e a maior
fonte de % inflado se não for separado.

## 1. Tabela-resumo

| Módulo | Nome (es-CO) | Estado | % | Spec | Dados/RLS | API | Telas | Seed | Testes | Integrações | Prioridade |
|---|---|---|---|---|---|---|---|---|---|---|---|
| M31 | Cambio de administradora | spec-only + status `TRANSFERRING` no vínculo | **8%** | bloqueada D-1…D-15 | só `coproperty_management` (M1) | — | — | — | RLS do vínculo | Wompi/DIAN: — | P2, mas bloqueia M32-C |
| M32 | Rendición y licitaciones | 501 honesto + página; licitação vive no M43 | **15%** | fixture (defasada) | nenhuma tabela | `GET rendicion-status`→501 | `/consejo/rendicion` | aprovação `appr-002` | 403/501 | M36 parcial; M13/M8/M24 — | **P1** (transparência vende) |
| M33 | SAC multinivel | lista L2 persistida, resto spec | **20%** | parcial (defasada) | `sac_ticket` RLS, tier só `L2` | `GET /v1/sac/tickets` | card em `/admin` | 3 tickets | isolamento+403+contrato | WA/email/chat: — | P2 |
| M34 | Compliance y auditoría | domínio hash-chain + logs parciais | **25%** | spec-only (defasada) | `access_audit_log`; sem `audit_log` | só platform compliance | — | — | domínio 47 + compliance 5 | M53 consome; export puro | **P0 transversal** |
| M35 | Finanzas y conciliación | motor puro + 501 | **22%** | fixture (defasada) | nenhuma tabela | `GET month-close`→501 | `/consejo/finanzas` | — | domínio 41 + 403 | banco/Wompi/M13: — | **P1** (dinheiro) |
| M36 | Aprobaciones y firma | voto real; firma spec; **sem criar aprovação** | **45%** | parcial | `approval(_vote/_consumption)` RLS | list+vote | `/consejo/aprobaciones` | 2 aprovações | governance 19 + domínio 79 | envelope/OTP: — | **P0** (#536) |
| M37 | Observabilidad dashboards | RED/health/redação; uso spec | **30%** | spec-only (defasada) | sem `dashboard_event` | `/health`, `/metrics` (token) | — (plataforma parcial) | — | observability 32 | OTel: ADR pendente | P1 |
| M38 | Google Workspace | spec + stub de erro | **5%** | spec-only | — | `drive-links`→erro "não conectado" | — | — | — | Google: **zero** | P2 |
| M39 | Control de asistencia | contrato+regras; PRs fora da main | **12%** | spec-only (revisão 12-11) | nenhuma tabela na main | — na main (#514 fora) | — na main (#510 fora) | — | regras 4 | relógio/Buk/Siigo: — | **P1** (slot 0106) |
| M40 | Cliente de escritorio | spec-only | **3%** | spec-only | — | reusa sessão web | — | — | — | Tauri/Electron: — | P3 (adiar) |
| M42 | Agent OS (GAOS) | MCP/OpenBot + UI mock | **28%** | spec-only (defasada) | sem `AiRun`/fila | `/v1/agents/*`, openbot | `/agentes` **mock** | mock-data | agents 30 | LLM: — (3/5 tools 501) | P1, travado #124/#348 |
| M43 | Portal proveedor | **real, o mais maduro do grupo** | **70%** | real (0092) | 8 tabelas, selo, RLS restritiva | 6 rotas | `/proveedor/invitacion`, admin | fixture de selo (teste) | procurement 233 casos | email convite? ver §3 | P1 fechar |
| M44 | Calendario obligaciones | lista+range reais; CRUD spec | **40%** | parcial | `obligation` RLS (6 colunas) | `GET ?from&to` | `/consejo/calendario` | 2 obrigações | domínio 47 + range | lembretes M6/M38: — | P2 |
| M45 | Tesorería consejo/fondos | domínio puro rico, nada ligado | **18%** | spec-only (defasada) | nenhuma tabela | — | — (finanzas é M35) | — | domínio 101 | M35/M36/M10: — | P2 |

**Média do grupo ≈ 24%.** Nenhum módulo está "completo"; 1 real (M43), 3 parciais utilizáveis com ressalva
(M36 voto, M44 leitura, M33 lista), 5 com domínio puro testado e zero persistência (M34, M35, M39-regras,
M44-domínio, M45 — mais M36-firma), 4 essencialmente spec (M31, M38, M40 e, na main, M39).

## 2. Segurança transversal (lente do autor)

### 2.1 RLS e regra C (`TO gestiaph_app`)
- Snapshot: **160 policies** nas migrations; **156 `TO public`**, 3 `TO "gestiaph_app"`, 1 `TO "gestiaph_owner"`
  (contagem estática sobre `apps/api/db/migrations/*.sql`). Ou seja: a regra C (decisão híbrida de 2026-12-12:
  policy nova já nasce `TO gestiaph_app`, varredura no slot do #634, ~0107) ainda **não** se reflete no snapshot —
  é dívida conhecida, não surpresa. [dono: SEG, execução BD no #634]
- O risco real de `TO public` aqui é menor do que parece **se** os GRANTs forem o perímetro: o padrão do repo é
  `gestiaph_app` com grant mínimo por tabela/coluna (ex.: 0013 só `SELECT` em `obligation/sac_ticket`; 0092 grants
  por coluna em `vendor_invitations/vendor_bids`, `REVOKE UPDATE,DELETE` em bids/openings) + `FORCE ROW LEVEL
  SECURITY` nas tabelas de tenant (0020 e seguintes) + GUC `app.coproperty_id` via `withTenantContext`.
  Policy `TO public` + grant mínimo = qualquer role **com grant** passa pela policy; role sem grant nem chega.
  A varredura #634 continua necessária (defesa em profundidade, role nova criada por engano, `PUBLIC` em
  função), mas não é o gargalo de segurança do grupo. [dono: SEG]
- Exceções a vigiar na varredura: `bid_opening_index_owner_only` (0092) é `TO public USING (current_user =
  'gestiaph_owner')` — ao reescrever para `gestiaph_app` ela **quebra** se for mecânica; `vendor_bid_seal_keys`
  (0092) não tem RLS de propósito (tabela global de key-check, sem `coproperty_id`, grant `SELECT,INSERT`) —
  registrar como exceção documentada, não "corrigir". [dono: SEG → handoff BD]
- Toda tabela nova deste grupo (M31, M32, M34, M35, M39, M45) deve nascer `TO gestiaph_app` + FORCE + grant
  mínimo + teste cross-tenant A→B. É critério de aceite, não follow-up. [dono: SEG]

### 2.2 Roles/permissões
- `apps/api/src/auth/roles.ts`: 18 roles. Faltam, para este grupo: comissão de licitação (M32 D-7), SAC
  `helpdesk_admin/sac_agent` (M33 D-5; `platform_support` já existe), compliance de tenant (M34 — só existe
  `platform_compliance` L0), RH/asistencia (M39), agente como principal com mandato (M42). Sem role, handler
  novo tende a reusar `admin_ph/director` e alargar acesso em silêncio. [dono: SEG]
- Padrão bom já presente: allow-list por handler + `requireTenantContext` + 403 `forbiddenRole` es-CO;
  secretário do consejo lê mas **não vota** (`VOTING_ROLES` em `governance/handlers.ts`); `accountant` lê
  aprovações/rendição e nunca vota (decisão CEO 2026-12-10 registrada no código). [dono: SEG — manter]

### 2.3 Dados sensíveis / antifraude / auditoria
- M53 (antifraude, fora do grupo) já classifica toda rota mutável em `apps/api/src/security/critical-actions.ts`
  com `humanOnly` (ADR-019) — este grupo é o **alvo** dela: M36 é o ato que M53 retém e manda votar; M43 abertura
  de sobre; M35/M45 dinheiro; M31 troca de administradora. Lacuna: rotas futuras (criar aprovação, importar
  extrato, movimento de fundo, cutover M31) precisam entrar na matriz **no mesmo PR**. [dono: SEG]
- Auditoria hoje é fragmentada: `access_audit_log` (11 ações no CHECK, ampliado em 0092 para vendor),
  `fraud_audit_event` (0098), `document_access_log`, `platform_support_session`, `intranet_post_audit`,
  `oncall_contact_audit` — e **nenhum** `audit_log` genérico append-only com hash-chain persistido (M34-1,
  PR #597 fora da main). Cada módulo inventou o seu; M32/M36/M43/M45 dependem do genérico. [dono: SEG, com BD]
- PII: domínio M34 já proíbe chaves (documento, email, telefone, voto em claro…) e export M34/platform usa
  allow-list — padrão certo, mas só no domínio puro; quando persistir, a proibição tem que valer no INSERT
  (trigger/CHECK), não só na função. [dono: SEG]

## 3. Módulo a módulo

Formato: evidência → lacunas (com dono) → expansões (≠ lacuna) → design patterns → decisões/dependências.

### M31 — Cambio de administradora (traspaso) · 8% · P2
**Evidência:** spec completa (229 linhas, backlog M31-1…7, wireframe próprio) mas `bloqueado`/`spec-only`.
Código: nenhum handler/tabela/contrato/teste de traspaso (grep vazio). O único embrião real é o vínculo
`coproperty_management` (schema.ts:676, migration 0003+0084): status inclui `TRANSFERRING`, unique de vínculo
ativo, policies separadas de leitura (copropiedad **ou** administradora) e de update por parte, INSERT só do
owner (`gestiaph_owner`), UPDATE limitado a `status/ended_at` por grant de coluna, sem DELETE. Ou seja, o
"cutover" foi desenhado para **não** trocar `management_company_id` numa linha — troca-se o vínculo.
**Lacunas:**
- Consentimento tripartito, máquina de estados, inventário de 7 itens com hash, corte fiscal T0, troca de
  titular Wompi: nada existe. [dono: SD]
- Janela de leitura da saliente (7 dias provisório, D-3) sem enforcement: hoje, terminando o vínculo, a
  policy de leitura por `management_company_id` deixa de casar de imediato — ou vaza (se mantiver vínculo)
  ou corta seco (se terminar). Falta policy temporal auditada. [dono: SEG]
- Revogação de sessões/tokens/memberships da saliente e trilha em M34: não desenhado em código. [dono: SEG]
- Seed demo de traspaso (duas administradoras já existem no seed: MC_A/MC_B) não exercita `TRANSFERRING`. [dono: FDE→§4; execução SD]
**Expansões (não são lacuna):** fusão de conjuntos, migração de região/shard, automação notarial/judicial —
spec D-12…D-14 propõe fora do sistema; confirmar e fechar.
**Design patterns:** segue o padrão do repo (RLS por GUC, grant mínimo, status-guard por trigger); desvio:
spec fala em `management_company_id` nullable/cutover atômico, código já decidiu vínculo versionado —
**spec defasada** nesse ponto. [dono: DP → handoff via Lume ao SD]
**Decisões pendentes:** D-1 identidade (catálogo × transferências — na prática resolvida pelo catálogo atual,
fechar), D-2 nulabilidade (superada pelo vínculo), D-3 janela, D-5 titular Wompi, D-8 quórum, D-9 emisor
fiscal, D-10 PII/Ley 1581, D-11 acta de saldos. Gates G-MIGRATION-ADMIN, G-FISC, G-PAY.
**Dependências:** M1 (vínculo ✔), M8/M13 (saldos/corte), M36 (acta firmada), M34 (trilha), M28 (directorio).

### M32 — Rendición y licitaciones · 15% · P1
**Evidência:** `GET /v1/governance/rendicion-status` responde **501** `not_implemented_persistence` fora de
dev (honesto, sem fixture); widget do consejo devolve `null` nos três campos M32; página
`/consejo/rendicion` es-CO existe e trata o 501; contrato `rendicionStatusSchema` existe. Nenhuma tabela de
período/paquete/licitação/avaliação. A metade "licitação" existe de fato no M43 (sobre cerrado), sem vínculo
com processo M32. Matriz spec×código já apontava a spec descrevendo fixture que não existe mais.
**Lacunas:**
- Persistência de período/versões do paquete (Parte A conjunto, Parte C administradora→consejo) e composição
  a partir de M13/M8/M24: zero. [dono: BD]
- Publicação só após aprovação M36 `completado` (RN-2) e portal de transparência em 3 níveis com PII
  controlada (nome de adjudicatário pessoa natural, D-12): zero. [dono: SEG]
- Umbrales `UM_MENOR/UM_LICITACION` como dado versionado + `formal_process_required` + matriz 40/20/15/15/10 +
  declaração de conflito: zero; e dono dos umbrales disputado com M24 (D-6). [dono: SD]
- Role de comissão de licitação não existe em `roles.ts` (D-7). [dono: SEG]
- Seed: só a aprovação fixture `appr-002` "Aprobación rendición Q3 2025" — rendição em si não tem seed. [dono: SD]
**Expansões:** subasta inversa/e-procurement (GAP-17) fora, P2+ — já decidido, manter fora.
**Design patterns:** padrão "501 honesto em vez de fixture" (mesmo de M35) — bom; desvio: dois subdomínios
(accountability + procurement) num módulo só, com a implementação morando em `procurement/` (M43) e o status
em `governance/` — fronteira confusa para quem chega. [dono: DP]
**Decisões:** D-1/D-2 gate G-ACCOUNTABILITY, D-3 valores COP, D-4 quem aprova (consejo × asamblea), D-5
mecanismo (DUAL × BOARD_MAJORITY), D-10/D-11 destino de receitas/comissões. **Dep.:** M13, M8, M24, M36, M34, M31 (Parte C).

### M33 — SAC multinivel · 20% · P2
**Evidência:** `sac_ticket` persistida (0013) com RLS+FORCE, CHECK `tier in ('L2')` e `status in
('open','escalated')`, PK `(coproperty_id,id)`; `GET /v1/sac/tickets` com allow-list admin/director/staff;
contrato em `packages/contracts/src/operations.ts`; card+gráfico SAC em `/admin` (es-CO); seed com 3 tickets
L2; testes de isolamento, 403 e contrato. Spec §9 está defasada (diz "nenhuma tabela/contrato/teste").
**Lacunas:**
- Criar/responder/escalar/fechar ticket: **nenhuma rota de escrita** — SAC hoje é lista somente-leitura de
  seed. Sem `sac_ticket_event`, categoria, SLA policy, KB, CSAT. [dono: SD]
- Níveis L0/L1: CHECK impede tier ≠ L2; sem fila de plataforma/administradora, sem máscara de PII em L0,
  sem sessão de suporte auditada para ver conteúdo (existe `platform_support_session`, mas não ligada ao SAC). [dono: SEG]
- Roles SAC (`helpdesk_admin`, `sac_agent`) não existem; residente não abre nem vê o próprio ticket
  (sem coluna de solicitante — mesmo problema do PQRS M5). [dono: SEG]
- PR #233 (M33 tiers/SLA) preso na pilha F2 dirty — trabalho existe fora da main, risco de divergir. [dono: ARQ]
**Expansões:** chat ao vivo (excluído por decisão D-3), mesa externa de terceiros (fora, D-11).
**Design patterns:** mora dentro de `operations/` junto com M5/M7/M11/M21 (monólito de operações) em vez de
módulo próprio — desvio que encarece L0/L1 (escopo ≠ coproperty). [dono: DP]
**Decisões:** D-10 retenção Habeas Data por tier, D-12 CSAT público; roster P0 24×7 (ops). **Dep.:** M5 (vínculo PQRS), M34, M6/notificações, M37.

### M34 — Compliance y auditoría · 25% · P0 transversal
**Evidência:** spec diz `spec-only`, mas há: domínio puro `modules/audit-trail/domain.ts` (482 linhas, 47
casos) com hash-chain por tenant, genesis, chaves proibidas (PII/voto), atores user/agent/system;
`compliance/audit-export.ts` (allow-list) e `retention.ts` (12 meses acesso / 5 anos auditoria, provisório
PA-31); `access_audit_log` real com RLS; rota `GET /v1/platform/compliance/support-sessions` só
`platform_compliance`; `fraud_audit_event` append-only (0098). **Não há** tabela `audit_log` genérica,
programas de cumprimento, declaração de conflito, ROPA/consentimentos, telas, seed. PR #597 (audit_log
append-only + hash chain) fora da main, aguardando slot e revisão CISO.
**Lacunas:**
- Persistir a trilha (M34-1): tabela append-only, role sem UPDATE/DELETE, hash-chain verificável, escrita
  transacional com o ato (outbox/event_store já existe como base). Sem isso M32/M36/M43/M45 auditam cada um
  do seu jeito. [dono: SEG, com BD]
- Programas/checklists (LEY675, HABEAS-1581, DIAN-OPS, SST…), conflito de interés que bloqueia pontuação
  em M32, direitos do titular/ROPA/retenção executável (purge/crypto-shredding #270). [dono: SD]
- Leitura da trilha por tenant (consejo/revisor) com export allow-list: hoje só L0 vê sessões de suporte. [dono: SEG]
**Expansões:** WORM/backup-restore proof (M34-7) — depois da trilha existir.
**Design patterns:** domínio puro sem I/O + parâmetros injetados (retenção não é constante) = padrão certo do
repo; desvio: três trilhas paralelas (`access_audit_log`, `fraud_audit_event`, domínio M34) sem contrato
único de evento. [dono: DP]
**Decisões:** D-1…D-3, D-5…D-11 (retenção, WORM, escopo Habeas). **Dep.:** todos consomem; M37 export P6, M53 trilha.

### M35 — Finanzas y conciliación multicapa · 22% · P1
**Evidência:** motor puro `modules/conciliacion/domain/reconcile.ts` (502 linhas, 41 casos): bigint em
minor units, direção explícita, camadas de match injetadas, tolerância sem default (D-1 pendente CFO).
`GET /v1/finance/month-close` → 501 sempre; página `/consejo/finanzas` es-CO trata 501/403 e pede período
America/Bogota; contrato `monthCloseSchema` + schema do 501. Nenhuma tabela (bank_connection, statement,
movement, match, month_close), nenhum import OFX/CSV, nenhum adapter bancário/MCP, seed zero.
**Lacunas:**
- Importação idempotente de extrato (OFX/CSV) com hash de arquivo/linha e fila de exceção + match manual. [dono: INT]
- Persistência de match/cierre e ponte Wompi↔banco↔M13; cierre só com waiver assinado (quem/quórum aberto). [dono: BD]
- Segregação C-8 (quem registra não concilia) em roles/RLS — hoje nem há o que segregar. [dono: SEG]
- Credenciais bancárias/MCP (BCOL/DAV/BBOG) em vault, leitura somente, por copropiedad: desenho sem código. [dono: INT, revisão SEG]
**Expansões:** open banking automático além de arquivo — piloto decide (D-2).
**Design patterns:** domínio puro + 501 honesto (padrão do repo); desvio: handler em `finance/`, domínio em
`conciliacion/`, contrato em `finance.ts` — três nomes para um módulo. [dono: DP]
**Decisões:** D-1 tolerâncias, D-2 piloto banco, D-5/D-7…D-10. Gates G-FIN-RECON, G-FISC, G-PAY. **Dep.:** M8, M9/Wompi, M13, M45, M32.

### M36 — Aprobaciones y firma electrónica · 45% · P0
**Evidência:** o voto é real: `approval`+`approval_vote` (0012/0017) com RLS+FORCE, unique por votante,
`SELECT … FOR UPDATE`, `votes_cast` derivado por contagem, consumo único `approval_consumption` (0093) na
mesma transação do ato; list+vote com roles corretas (secretário não vota); página `/consejo/aprobaciones`;
seed com 2 aprovações; domínio de firma puro `approvals-signature/domain.ts` (641 linhas, modos
SINGLE…BOARD_QUORUM, ordem sequential/parallel/hybrid, envelope state machine, `assertHumanActor`) +
consumption guards (79 casos); M16 espelha `document_signature_request` com `m36_envelope_id` e gate que
responde `signature_flow_unavailable`. **Não há:** rota de **criar** aprovação (P0 #536 — só seed cria),
voto reject/abstain na API (só "aprovar" incrementa), envelope/signatário/OTP/selo/pacote de evidência,
`/v1/sign/*`, expiração, delegação.
**Lacunas:**
- Criação de aprovação por caminho de produção (quem cria, subject obrigatório, amount/moeda — hoje
  `amount_cop` bigint e `module_ref in (M36,M32,M10)` são constantes CO/módulo no schema). [dono: SD, schema BD]
- Voto com escolha (approve/reject/abstain), quórum por coeficiente (M10), prazo e cancelamento auditados. [dono: SD]
- Firma GestiaPH Sign: envelope persistido, OTP com hash+TTL+uso único, captura, selo temporal, evidência
  exportável; sem isso M10/M16/M32/M46 ficam com gate fechado. [dono: SEG, integração INT]
- Votação do consejo para ato retido por M53 (US-6) ponta a ponta com notificação M6. [dono: ARQ]
**Expansões:** firma de terceiro externo (proveedor) — spec aposta em módulo próprio; revalidar custo jurídico.
**Design patterns:** consumo único transacional e contagem derivada são padrões exemplares do repo; desvio:
domínio de firma (`approvals-signature/`) desconectado do store real (`governance/`) — dois modelos de
aprovação (quorum double/triple/plenary × modos) sem mapeamento. [dono: DP]
**Decisões:** D-1…D-6, D-8, D-10; G-LEGAL-ESIGN/ASM. 16 issues M36 abertas (análise 12-11). **Dep.:** M10, M16, M32, M34, M53, M6.

### M37 — Observabilidad y dashboards · 30% · P1
**Evidência:** spec diz `spec-only`, mas há `apps/api/src/observability/` (RED metrics por template de rota,
redação de log/PII/token em pathname, span attributes), `GET /health` com readiness de banco, `GET /metrics`
Prometheus atrás de `METRICS_TOKEN` (404 sem token), log estruturado com redação, 32 casos de teste;
plataforma tem ops health/incidentes/flags/jobs. **Não há:** evento de uso de dashboard/widget/export,
`dashboard_event`, shells `/observability` por persona, SLA de dashboard, alertas Wompi/MQTT/DIAN, export P6.
**Lacunas:**
- Auditoria de uso (quem viu/exportou o quê) — é insumo de M34-P6 e de detecção M53; sem ela, exportação de
  cartera/rendição não deixa rastro de leitura. [dono: SEG]
- ADR OpenTelemetry × logger próprio (D-1) e backend de métricas/traces fora do processo (hoje agregado em
  memória: reinicia e perde; multi-instância não soma). [dono: ARQ]
- Alertas operacionais com dono/runbook (Wompi webhook parado, fila, DIAN) via M6. [dono: INT]
**Expansões:** benchmark/analytics de uso — é M75, não duplicar aqui.
**Design patterns:** labels só com template de rota (sem id/PII) e redação centralizada = padrão certo;
desvio: métricas em memória sem contrato de exportação. [dono: DP]
**Decisões:** D-1, D-3, D-4, D-6…D-8; G-OBS-DASHBOARD. **Dep.:** M14, M34, M42 (custo AiRun), M75.

### M38 — Google Workspace L1/L2 · 5% · P2
**Evidência:** spec completa (246 linhas, wireframe, backlog M38-1…6), código zero de integração: grep
`googleapis|gmail|accounts.google` sem resultado de integração; único toque é `POST /v1/documents/drive-links`
respondendo erro es-CO "La copropiedad no tiene Google Workspace conectado" e login social Google na tela de
auth (identidade, **não** Workspace). Sem tabela de conexão/token, sem telas `/director/google`/`/admin/google`,
sem role.
**Lacunas:**
- OAuth por âmbito (administradora L1 × conjunto L2) com tokens separados, cifrados, revogáveis, escopos
  mínimos Gmail/Calendar/Drive e enforcement CRUD no servidor (RN-4). [dono: INT, revisão SEG]
- DPA Google + Ley 1581 para correio de residentes; indexação de Gmail é o item de maior risco de PII do
  grupo — decidir se entra mesmo. [dono: SEG]
- Taxonomia Drive/`official_documents` ligada a M16/M32 (actas não podem viver só no Drive do administrador). [dono: SD]
**Expansões:** Meet/Chat/Forms — fora até o núcleo existir.
**Design patterns:** stub de erro honesto (não finge conexão) segue o padrão 501; desvio: nenhum — é ausência.
**Decisões:** D-1, D-2, D-4…D-14 (quase todas), G-GOOGLE-WORKSPACE. **Dep.:** M2, M16, M32, M44 (lembretes), M46.

### M39 — Control de asistencia y marcación · 12% na main · P1
**Evidência:** na main só contrato Zod (`packages/contracts/src/attendance.ts`: source qr/app, kind
entry/exit, strict) + regras puras (`modules/attendance/rules.ts`, 46 linhas, 4 casos: skew de relógio ≤5min,
alternância entrada/saída, `human_only_action` para agente). Nenhuma tabela/rota/tela/seed na main.
Fora da main: **#514** time entries API (16/16, empilhado em branch antiga do #228, precisa retarget) e
**#510** UI es-CO com dados de exemplo até o endpoint existir — é o próximo da fila, slot **0106**.
**Lacunas:**
- Persistência de marcação com hora do servidor, correção auditada (nunca editar), posto/turno/exceção
  sobre o catálogo M52 (0101 já entrou: destrava). [dono: BD]
- Ingestão de relógio (ZKTeco/Hikvision/Dahua): idempotência por evento do fornecedor, `unmapped_staff`,
  biometria sob G-DPA-BIO-STAFF — zero código de device. [dono: INT, revisão SEG]
- Motor de tempo CST/Ley 2101 (recargos, jornada) e export de novidades para nómina (Buk/Siigo/Helisa):
  zero; regra trabalhista não pode ser constante no código, entra como dado `jurisdiction_rule`. [dono: SD]
- Anti-fraude de marcação (QR fotografado, marcação por outro, geofence opt-in G-DPA-GEO) e pré-aprovação
  de hora extra ligada a M36. [dono: SEG]
**Expansões:** reconhecimento facial próprio — não; depender do relógio e do gate de biometria.
**Design patterns:** contrato+regra pura antes da tabela (padrão do grupo); risco: #514 nascer com policy
`TO public` — aplicar regra C já no retarget. [dono: DP/SEG]
**Decisões:** D-2, D-5 (M52), D-6, D-7, D-8; gates G-RH-*, G-HW-OEM. **Dep.:** M52, M11, M36, M14, ERP nómina.

### M40 — Cliente de escritorio · 3% · P3
**Evidência:** spec (244 linhas) e nada mais: `apps/` = api/marketing/web, sem Tauri/Electron, sem tela
desktop. Reusa sessão web por cookie Better Auth e `/v1/session/memberships`.
**Lacunas:**
- Decisão de stack (Tauri × Electron × PWA instalada) e spikes S1–S5 antes de qualquer código; assinatura
  de binário, auto-update e pentest são custo recorrente, não feature. [dono: ARQ]
- Token de sessão em desktop (keychain do SO, nunca arquivo plano), seleção de copropiedad e notificações
  do SO sem vazar PII em lock screen. [dono: SEG]
**Expansões:** painel GAOS/assistente no desktop (M40-8) — depois de M42 existir.
**Design patterns:** nenhum desvio; recomendação de padrão: PWA primeiro, desktop só com demanda comprovada.
**Decisões:** D-1…D-12 (D-8 aceita); G-DESKTOP-CLIENT. **Dep.:** M2, M42, M19. **Recomendação: adiar sem culpa.**

### M42 — Agent OS plataforma (GAOS) · 28% · P1 travado
**Evidência:** spec diz `spec-only`, mas há superfície real: `/v1/agents/mcp`, agent-card/well-known,
`/v1/integrations/openbot/*` + `packages/openbot-plugin`; tools OpenBot: 2 funcionam (listar copropiedades,
abrir portal), **3 respondem `not_implemented`** (PQRS, cartera, rascunho); OAuth de agente responde
"not ready"; UI `/agentes` completa em es-CO mas sobre **`mock-data.ts`** rotulado; matriz M53
`critical-actions.ts` com `humanOnly` já classifica as rotas. **Não há:** `AiRun/ToolCall/ApprovalRequest/
AgentMandate`, fila/worker, kill switch, orçamento por tenant, painel L0 de custo. Fora da main: #348
(núcleo M42, migration fora do journal aguardando slot), pilha #124→#135→#587… (agent-runtime, bloqueada por
licença/workflow — não mergear), #244 (M19 LLM provider, fronteira com M42 por alinhar).
**Lacunas:**
- Trilha de execução de agente (AiRun append-only, tool call com RLS do tenant, mandato com escopo e
  expiração) — sem isso agente não pode tocar dado real. [dono: SEG, com BD]
- Kill switch por módulo/tenant e limites por plano antes de qualquer tool de escrita; `HUMAN_ONLY` enforced
  no servidor, não só classificado. [dono: SEG]
- UI `/agentes` sair do mock ou sair do menu: tela bonita com dado falso é risco comercial/jurídico. [dono: SD]
- Fronteira M19 (canais/LLM) × M42 (runtime) × M53 (avaliação) registrada em ADR. [dono: ARQ]
**Expansões:** plantillas por departamento, paralelismo por portafólio — depois do núcleo auditável.
**Design patterns:** tools com `not_implemented` explícito e agent-card honesto = padrão certo; desvio:
mock na UI sem flag de ambiente (só aviso na tela de detalhe). [dono: DP]
**Decisões:** D-1…D-7, D-10, D-11, D-15; G-AGENT-OS/IA. **Dep.:** M34, M36, M53, M19, M40, M52.

### M43 — Portal proveedor · 70% · P1 fechar
**Evidência:** o módulo mais completo do grupo. Migration 0092: 8 tabelas (`vendor_accounts`,
`vendor_invitations`, `vendor_bids`, `bid_openings`, `bid_opening_approvals`, `bid_opening_index`,
`vendor_bid_integrity_alerts`, `vendor_bid_seal_keys`), RLS+FORCE, policy **restritiva**
`vendor_bids_hidden_until_opened`, token só como hash com lookup por GUC, payload selado (chave mestra fora
do banco, falha fechada sem chave), abertura em dupla em duas requisições/sessões (ninguém nomeia o segundo
abridor no corpo), funções `SECURITY DEFINER` com `REVOKE … FROM PUBLIC` + grant pontual, rate-limit público
por IP e por token, token em header (fora de log), auditoria em `access_audit_log`, 6 rotas, telas pública
`/proveedor/invitacion` + admin de convites/ofertas em es-CO, 15 arquivos de teste/233 casos em `procurement/`.
O defeito antigo G-VENDOR-PII (`coproperty_id` no stub) não existe mais.
**Lacunas:**
- Ligação com o processo M32 (licitação, umbrales, avaliação 40/20/15/15/10, adjudicação, contrato M24):
  o portal recebe e abre sobre; não adjudica nem avalia. [dono: SD]
- Convite por email/WhatsApp com entrega rastreável e expiração/revogação de convite pela administração. [dono: INT]
- Conta do proveedor reutilizável entre conjuntos (hoje `vendor_accounts` por auth user) e cadastro/
  verificação do proveedor (NIT, documentos) — risco de proveedor fantasma é M53. [dono: SEG]
- Seed demo do portal (convite+oferta selada+abertura) para demo/onboarding; hoje só fixture de selo em teste. [dono: SD]
- Policies 0092 são `TO public`: entram na varredura #634 com cuidado redobrado (restritiva + definer). [dono: SEG]
**Expansões:** subasta inversa, catálogo de proveedores (M27) — fora.
**Design patterns:** é a referência do repo: use-cases puros + repository (Drizzle) + handlers finos,
fail-closed, grants por coluna, definer mínimo. Desvio: tamanho (7,6k linhas em `procurement/`) pede guia
para os outros módulos copiarem sem copiar a complexidade inteira. [dono: DP]
**Decisões:** D-1 rota singular/plural, D-3, D-7; G-VENDOR-PORTAL. **Dep.:** M32, M24, M34, M36 (countersign), M6.

### M44 — Calendario de obligaciones · 40% · P2
**Evidência:** `obligation` persistida (0013, RLS+FORCE, 6 colunas: id, coproperty, título, due_date, área
SST/DIAN/SEGURO/ASCENSOR/LEGAL, `council_signature_required`), `GET /v1/obligations?from&to` com validação
de data real e `invalid_range`, roles consejo+fiscal+admin+director (director entrou por D-4 CEO 2026-12-10),
página `/consejo/calendario` es-CO com vencimento em America/Bogota, seed com 2 obrigações, domínio puro
414 linhas/47 casos (datas, periodicidade, franja de lembrete como parâmetro). Grant do app é só `SELECT`.
**Lacunas:**
- CRUD (criar/editar), responsável (`owner_role`), status persistido, evidência documental M16 e fechamento
  com auditoria M34: zero — hoje obrigação só nasce por seed/owner. [dono: BD]
- Catálogo regulatório validado por asesor (`source_ref`, periodicidade DIAN/SST/ascensores) como dado
  versionado, sem prazo legal hardcoded. [dono: SD]
- Lembretes M6/M38 dentro da franja permitida (G-LEGAL-COMMS-HORARIO) e escalamento de vencida ao consejo. [dono: INT]
- `council_signature_required` sem ligação com M36 (flag decorativa). [dono: SEG]
**Expansões:** obrigações da administradora (L1) e da plataforma — depois do L2 completo.
**Design patterns:** domínio puro + leitura real; desvio: domínio usa roles próprias (`presidente`,
`tesorero`…) divergentes de `roles.ts` (`presidente_consejo`…) — mapear ou unificar antes de ligar. [dono: DP]
**Decisões:** D-1, D-7 CEO; D-3/D-6/Q-1 asesor. **Dep.:** M16, M34, M36, M6/M38, M26 (pólizas), M23 (activos).

### M45 — Tesorería del consejo y fondos · 18% · P2
**Evidência:** domínio puro forte (`modules/tesoreria/domain/funds.ts`, 842 linhas, 101 casos): saldo nunca
armazenado (abertura + soma assinada), correção só por reversão, bigint minor units, fundos
imprevistos/extraordinario, dupla aprovação, segregação registrante≠conciliador, mínimo Ley 675 art. 35
provisório. Nada ligado: sem tabela, rota, contrato, tela ou seed; `/consejo/finanzas` é o month-close M35.
Documento de produto é stub `draft`.
**Lacunas:**
- Persistência `funds/fund_movements` append-only com RLS regra C, saldo derivado e reversão transacional. [dono: BD]
- Entrada de extraordinaria só com acta M10 + aprovação M36 consumida uma vez; saída com dupla do consejo
  (tesorero registra, não aprova a própria saída). [dono: SEG]
- Conciliação com M35 por papel distinto e visão do sub-ledger para tesorero/consejo/revisor (admin fora). [dono: SD]
**Expansões:** fundo de reserva/investimentos (D-1/D-R5 fora), caixa menor (M13) — manter fora até decidir.
**Design patterns:** domínio exemplar (injeção de moeda/roles/limiar, sem constante de país); desvio: nenhum
— é o caso "domínio pronto esperando fila de migration". [dono: DP]
**Decisões:** D-1, D-2, D-6, D-R1/R2/R5. **Dep.:** M10, M35, M36, M13, M53.

## 4. Lacunas de campo (lente FDE — separadas das técnicas)

Realidade de copropiedad colombiana, por persona e primeira semana de implantação. Todas [dono: FDE],
handoff via centro (Lume) aos times técnicos.

- **M31:** a troca de administradora real chega com Excel, actas em papel e a saliente sem colaborar; sem
  playbook de traspaso assistido (checklist de documentos Ley 675, saldos, contratos vigentes) o módulo
  perfeito não é usado. Primeira semana pede: quem assina o quê, em que ordem, com que prova.
- **M32:** consejo quer "el paquete" em PDF para a asamblea e residente quer ver em que se gastou a cuota;
  rendición que não exporta/printa não existe para eles. Umbrales em COP precisam de exemplos por tamanho
  de conjunto (20 × 500 unidades).
- **M33:** residente não distingue SAC de PQRS e vai escrever no WhatsApp da administradora; sem canal e
  sem resposta, a lista L2 vira enfeite. Admin da primeira semana pede: abrir ticket em nome do residente.
- **M34:** revisor fiscal pede exportação da trilha para Excel e prova de que ninguém editou; compliance
  sem export legível não passa na primeira reunião com o consejo.
- **M35:** a administradora concilia hoje em Excel com extrato do banco (Bancolombia/Davivienda/BBVA) e
  arquivo de Wompi; import CSV/OFX tolerante a formato real vale mais que MCP bancário no dia 1.
- **M36:** consejero aprova pelo celular, entre reuniões, e pede "aprobar/rechazar" com um toque e prova
  de quem votou; firma com OTP que chega por email/WhatsApp, não app novo. Sem criar aprovação, nem isso.
- **M37:** ninguém abre dashboard de observabilidade na primeira semana; o pedido real é alerta no
  WhatsApp quando Wompi/pago falha. Priorizar alerta acionável sobre shell bonito.
- **M38:** conjunto pequeno vive no Gmail/Drive pessoal do administrador; conectar Workspace sem migrar
  actas históricas gera dois arquivos oficiais. Onboarding precisa de regra de qual é a fonte.
- **M39:** portería/vigilancia marca em relógio ou caderno; QR no posto é fotografável e turno de 12h com
  recargo é a regra, não exceção. Seed demo precisa de turnos reais (día/noche, domingo/festivo CO).
- **M40:** administrador pede desktop porque "el navegador se cierra"; PWA instalada + atalho resolve 90%
  sem custo de assinatura/update. Validar com 3 administradoras antes de construir.
- **M42:** diretor de administradora quer agente que responda PQRS e cobre cartera, mas com supervisor
  humano nomeado e botão de pausa visível; UI mock em demo sem aviso claro quebra confiança na primeira reunião.
- **M43:** proveedor colombiano responde convite pelo celular e anexa PDF da proposta; abertura em dupla
  precisa caber na agenda do consejo (janela de countersign) e o resultado precisa voltar ao proveedor.
- **M44:** o calendário só vale se nascer preenchido (DIAN, SST, ascensor, póliza) a partir do onboarding;
  calendário vazio é abandonado na primeira semana.
- **M45:** tesorero do consejo é voluntário e troca a cada asamblea; sub-ledger precisa de passagem de
  cargo (saldo de abertura assinado) e linguagem simples, sem jargão contábil.
- **Seed demo transversal:** hoje seed cobre tenants/usuários/operações/aprovações; faltam cenários
  realistas es-CO de M32/M35/M43/M44/M45 para demo e treinamento (regra do AGENTS.md: módulo com tabela/
  tela atualiza seed). [dono: FDE, execução SD/BD]

## 5. Plano executável (incompletos), respeitando a fila de migrations

Fila conhecida: próximo slot **0106 → #514 (M39)**; depois **#659** (unit_kind FK); **#634** varredura RLS
regra C em ~0107 — atenção: se #514=0106 e #659 ocupa o seguinte, o #634 renumera no turno dele (um turno
por vez, journal manda; não fixar número em corpo de PR). Policies novas já nascem `TO gestiaph_app` desde já.

1. **Sem migration (já):** criar aprovação M36 (#536) reusando tabelas atuais + voto reject/abstain [SD/SEG];
   tirar `/agentes` do mock ou do menu [SD]; specs defasadas (M31 vínculo, M33, M34, M35, M37, M42, M45)
   atualizadas no mesmo PR que tocar o módulo [DP]; matriz M53 para rotas novas [SEG].
2. **0106 #514 M39:** retarget para main pós-M52, policy regra C, seed de turnos, ligar #510 [BD/INT/FDE].
3. **#659** no turno seguinte; **#634** logo depois, com exceções documentadas (`bid_opening_index`,
   `vendor_bid_seal_keys`, support-session) e teste A→B por tabela do grupo [SEG/BD].
4. **M34-1 audit_log** (#597 revisado): destrava auditoria de M32/M36/M43/M45 — slot após #634 [SEG/BD].
5. **M35 import CSV/OFX + match persistido** e **M45 fundos** (domínios prontos, falta persistência) [INT/BD].
6. **M32 paquete + portal** sobre M36-criação e M34; **M44 CRUD+evidência+lembretes** [SD/BD/INT].
7. **M33 escrita/escalamento L2→L1** (recortar #233 da pilha F2) e **M43 adjudicação/avaliação** [SD/ARQ].
8. **M42 núcleo auditável** (#348 recortado, sem depender da pilha #124) e **M38 OAuth** só com DPA [SEG/INT].
9. **M31 traspaso** quando gates jurídicos fecharem; **M40** só com demanda FDE comprovada [ARQ/FDE].

## 6. Handoffs (via centro/Lume — hierarquia circular, papéis no mesmo nível)

- → **Banco de dados:** exceções da varredura #634 (§2.1); slots M34/M35/M45; `amount_cop`/`module_ref` M36.
- → **System designer:** fronteira M32×M43, M19×M42×M53, dono dos umbrales M32×M24, criação de aprovação.
- → **Design patterns:** três nomes M35, roles divergentes no domínio M44, guia a partir do M43.
- → **Integrações/API:** import bancário M35, relógio M39, OAuth M38, convite M43, lembretes M44.
- → **FDE:** validar §4 com administradoras/consejos reais e seed demo realista por módulo.
- → **Arquiteto:** pilha #124/#348/#233/#244 e ADR OTel M37; decisão M40.

## Assinatura

**C do time Segurança** — direção, revisão de risco e assinatura deste relatório.
Níveis ativados nesta auditoria: **C** (direção/decisão/assinatura) e **A** (levantamento de evidência,
mapeamento spec×código, contagens). **B e Worker não ativados** — não houve construção nem varredura
mecânica delegada; ativar B para o desenho do M34-1/#634 e Worker para a varredura de policies quando a
coordenação (Lume, centro do círculo) der o turno na fila.
