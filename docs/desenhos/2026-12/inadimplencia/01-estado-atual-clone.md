# GestiaPH — Inadimplência (mora/cartera/cobro): estado atual verificado no clone

**Frente:** Arquiteto de soluções + Banco de dados (C assina) · Coordenação: Lume
**Data da verificação:** 2026-12-12 · **Clone:** `GestiaPH`, HEAD `176bc6ef` (2026-12-12 19:22 UTC, `docs(fde): persona manuals and audience index`), migrations até `0108_fix_rls_policies_to_app_role.sql` (76 arquivos `.sql` em `apps/api/db/migrations/`)
**Método:** só leitura. Grep em `apps/`, `packages/`, `docs/`, `e2e/` pelos termos `mora, cartera, cobro, deudor, moroso, overdue, delinquen, acuerdo, intereses, dunning, paz y salvo, título ejecutivo, prejuridico, juridico, restriccion, sancion, multa` (+ variantes com acento e `centrales de riesgo, pronto pago, honorarios, estado de cuenta, proceso ejecutivo`), leitura do código/spec encontrado, schema Drizzle (`apps/api/src/db/schema.ts`, 2.744 linhas, 87 tabelas), rotas em `apps/api/src/app.ts` (único arquivo de registro de rotas HTTP), telas em `apps/web/src/features/` (55 `*Page.tsx`), seed em `apps/api/src/db/seed/`, contratos em `packages/contracts/src/`. Cruzamento com a auditoria `gestiaph-modulos-relatorio.md` + `grupo-*.md` (snapshot 2026-12-11, main até migration 0100 + merges conhecidos até 0105).

> Convenção: identificadores de código em inglês; produto em es-CO (`cartera`, `mora`, `estado de cuenta`); relatório em pt-BR. "Não encontrado" = grep sem resultado nos caminhos citados.

---

## 1. Conclusão executiva

**Não existe módulo dedicado a inadimplência operável.** O tema está fragmentado em **5 módulos do catálogo** (M8, M9, M22, M54, M58) + **8 adjacentes** que o tocam (M6/M74, M13, M35, M45, M25, M18, M14/M75, M55), e nenhum fecha o circuito:

- **Dono nominal:** **M8 Cartera** (`docs/programa/catalogo-modulos.md`: "Cuotas, estados de cuenta", épica E3). É dono do aging, dos juros de mora, da alocação de pagamento e dos acuerdos — **mas só como domínio puro órfão**: 3 arquivos, 51 testes, **zero chamador** fora dos próprios testes, zero tabela, zero rota, zero tela, zero seed.
- **Único pedaço com persistência real** é do **M9 Pagos en línea (Wompi)**: tabelas `payment_intents` (migration 0100) e `wompi_webhook_events` (0002/0009) + 3 rotas. Mas ninguém cria intent (a função `insertPaymentIntent` não tem chamador) e o webhook só armazena o evento — não aplica pagamento a cargo nenhum (comentário no código: *"mapping to PaymentIntent and the ledger (M8/M9) is not implemented (E3 NO-GO)"*, `apps/api/src/payments/wompi-routes.ts:202`).
- **Cobro jurídico/prejurídico (M22), cobrança Ley 2300 (M54) e score de morosidad (M58) são só spec/proposta**, com uma exceção: a regra pura de janela de contato Ley 2300 existe em código (`apps/api/src/comms/contact-window.ts`, 19 testes), também sem chamador.
- **Notificação de mora não existe**: M74 não tem spec nem código; M6 tem avisos genéricos persistidos (`announcement`) sem envio por canal; push tem assinatura (`push_subscription`, 0050) e provider, mas nenhum envio é disparado por mora (nem por qualquer evento de cartera — não há evento de cartera).
- **Paz y salvo, restricciones a morosos, título ejecutivo, centrales de riesgo, pronto pago**: paz y salvo só aparece como assunto de fixture PQRS/SAC; título ejecutivo e pronto pago **não encontrados nem em docs** (0 arquivos); restricciones só em spec; centrales de riesgo e honorarios só em docs de produto/spec.

**Buraco estrutural (o padrão da auditoria, confirmado):** domínio puro testado sem fatia vertical. O triângulo do dinheiro M8↔M9↔M13 está desenhado nas specs e nos tipos (o journal fiscal já aceita "output of the cartera allocation"), mas nenhuma aresta está ligada em runtime.

### Números crus

| Dimensão | Real (código executável/persistido) | Só spec/proposta |
|---|---|---|
| Módulos do catálogo que tocam o tema | 2 com algum código ligado a rota/tabela (M9 parcial, M6 genérico) + 4 com domínio puro órfão (M8, M13, M35, M45) + 1 regra pura órfã (M54 via `contact-window`) | M22, M58, M74, M55, M25, M18 (0 código do tema) |
| Tabelas de inadimplência/cartera | **0** (`billing_charges`, `ledger_allocations`, `payment_agreements`, `collection_contact_log` não existem) | 4+ desenhadas nas specs M8/M54 |
| Tabelas vizinhas reais | 2 de pagamento (`payment_intents`, `wompi_webhook_events`) + `announcement`, `push_subscription`, `jurisdiction_rule` (genéricas) | — |
| Rotas API do tema | **3** Wompi (merchant-config, checkout-signature, webhook) + 1 stub 501 (`GET /v1/finance/month-close`) + tool OpenBot `not_implemented` | todas as de cartera/estado de cuenta/acuerdo/jurídico |
| Telas web do tema | **0** (a única tela financeira, `ConsejoFinanzasPage`, exibe o 501 do month-close) | estado de cuenta residente/admin, centro jurídico, evidência Ley 2300 |
| Seed demo do tema | **0** (só 1 frase de intranet e 1 evento "solo propietarios con cuota al día" como texto) | — |
| Testes de domínio do tema | 51 (M8) + 27 (M9 domínio) + 19 (janela Ley 2300) = **97** casos puros, todos sem I/O | — |
| Contratos Zod do tema | 0 de cartera (só `monthCloseSchema` do 501 e shapes Wompi em `agents.ts`) | `cartera.ts` não existe em `packages/contracts/src/` |

---

## 2. Mapa do tema no catálogo (números reais)

Fonte: `docs/programa/catalogo-modulos.md` (tabela mestra; próximo ID livre M76, 2026-12-10).

| ID | Nome (es-CO) | Papel no tema | Estado no catálogo |
|---|---|---|---|
| **M8** | Cartera | **Dono**: cuotas, estado de cuenta, aging/mora, acuerdos | P1 leitura / P2 edição, E3 |
| **M9** | Pagos en línea | Recebimento Wompi (PSE/wallets) que deveria baixar a cartera | P2, E3 |
| **M22** | Gestión jurídica | Cobro prejurídico/judicial, centro jurídico (cobranza L1/L2), expedientes | P2, E6 ext., gate G-LEGAL-COBRANZA |
| **M54** | Cobranza compatible Ley 2300 | Janelas/frequência de contato, log, plantillas | **Proposta** (backlog 1.º), spec em `docs/specs/propostas/` |
| **M58** | Score de morosidad explicable | Priorização de cobrança | **Proposta** pós-piloto (backlog 5.º) |
| M6 | Comunicaciones | Canal dos avisos (push/email/WhatsApp) | P0, E1–E2 |
| M74 | Notificaciones | Entrega por canal sobre eventos M73 | "Em redação pelo CTO (ADR-034); **sem spec ainda**" |
| M13 | Fiscal/contabilidad/DIAN | Causación da cuota, asiento do recaudo, FE | P2, E4 |
| M35 | Finanzas y conciliación | Conciliação banco↔Wompi↔M13, cierre mensual | P2, E4 ext. |
| M45 | Tesorería consejo/fondos | Fundos (imprevistos/extraordinario) que recebem a alocação | P2, E4 ext. |
| M25 | Convivencia y sanciones | Multas/sanciones que viram cargo; escalada a M22 | P2, E6 ext. |
| M18 | Mudanzas y censos | Paz y salvo na mudança/entrega | P2, E1 ext. |
| M14 / M75 | Dashboards / Visión 360 | KPI de mora/recaudo, comparativo de cartera | M14 P0 slice; M75 proposta |
| M55 | Pagos y conciliación Bre-B | Canal de pagamento alternativo | **Proposta** (backlog 2.º) |
| M60 | Facturación SaaS L0 | **Não é** inadimplência de residente: fatura da GestiaPH às administradoras (ver §5.9) | L0 |
| M53 | Anti-fraude | Só enum: `billing.charge_waived` / subject `billing_charge` | provisório |

Não há módulo "inadimplência" como ID próprio; o recorte aprovado é M8 (cartera) + M22 (jurídico) + M54 (regra de contato) + M58 (score).

---

## 3. Evidência por módulo

### 3.1 M8 Cartera — domínio puro órfão (o dono, sem corpo)

| Camada | Existe | Evidência |
|---|---|---|
| Domínio | ✅ puro, testado | `apps/api/src/modules/cartera/domain/cartera.ts` (310 l.), `domain/dunning.ts` (78 l.), `adapters/wompi.ts` (36 l.) |
| Testes | ✅ 51 casos | `cartera.test.ts` 38 + `dunning.test.ts` 10 + `adapters/wompi.test.ts` 3 |
| Tabela/migration | ❌ nenhuma | grep `cartera\|mora\|cobro\|dunning\|acuerdo\|overdue\|delinquen` em `apps/api/db/migrations/*.sql`: **0 arquivos**; nenhuma tabela de cargo/ledger no `schema.ts` |
| Rota API | ❌ nenhuma | nenhuma rota `/v1/cartera*` ou `/v1/billing*` em `apps/api/src/app.ts`; tool OpenBot `gestiaph_portfolio_summary` ("Delinquency summary…", `packages/openbot-plugin/src/tools.ts:25-28`) responde `not_implemented` em `apps/api/src/integrations/openbot/tools.ts:36-40` |
| Tela web | ❌ nenhuma | só mock "Agente de cartera / Analista de cartera" em `apps/web/src/features/agentes/mock-data.ts:18-22` |
| Seed demo | ❌ | `apps/api/src/db/seed/modules/` tem 8 arquivos (attendance, intranet, memberships, residents, spatial, tenants, users, workforce); nenhum de cartera. Únicas menções: texto de post de intranet ("consultar el estado de cuenta de cartera…", `seed/modules/intranet.ts:66`) e evento com "Solo participan los propietarios con cuota al día" (`intranet.ts:85`) — texto, não dado |
| Contrato Zod | ❌ | sem `cartera.ts` em `packages/contracts/src/`; só o enum `PORTAL_MODULES = ["pqrs","cartera","dashboard","settings"]` em `contracts/src/agents.ts:16` |
| Chamador em runtime | ❌ **órfão** | grep por `modules/cartera`, `allocatePayment`, `lateInterest`, `agingStatus`, `planDunning` fora de `modules/cartera/`: **0 resultados** em `apps/`+`packages/` |

**O que o domínio já resolve** (bem desenhado, dinheiro em `bigint` centavos, sem float):
- Estados de cartera: `al_dia`, `mora_1_30`, `mora_31_60`, `mora_61_90`, `mora_mas_90`, `acuerdo`, `prejuridico`, `judicial`, `sin_regla_aprobada` (`CARTERA_STATUS`, `cartera.ts:16-26`). Status derivado de dias, não armazenado; `acuerdo/prejuridico/judicial` são por política, não por dias.
- Aging bands padrão 1–30/31–60/61–90/+90 **só para relatório** (decisão CEO D-2, 2026-12-10, revogável); não travam juros.
- `lateInterest`: juros simples `capital × rateBps × dias / (10000×365)`, taxa **obrigatória e injetada** (sem default; teto de usura Superfinanciera/Ley 675 art. 30 marcado `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`, texto da lei não lido). Sem cap e sem parada aos 90 dias no código.
- `allocatePayment`: antiguidade (vencimento mais antigo primeiro; no mesmo dia, `ordinaria` antes de `extraordinaria`), dentro do cargo juros antes do capital (citado Código Civil art. 1653, **não verificado**), separação por `fundKind`, resto vira crédito (`unapplied`). Decisão CEO D-1.
- `planReversal` (motivo+ator obrigatórios, teto reversível), `canApplySettledPayment` (idempotência RN-1/RN-2) e adapter Wompi (`APPROVED`→apply; `DECLINED/VOIDED/ERROR`→record_only; `PENDING`→wait).
- `planDunning` (`dunning.ts`): plano de cobrança por degraus `minDaysLate` injetados, nunca repete degrau nem desce de degrau já enviado. **Não envia nada** — só propõe ações (`recordatorio` etc.); nenhum notificador consome.

**O que é só spec** (`docs/specs/modulos/M8-cartera.md`, 230 l.): geração de cargos por unidad (cuota + extraordinarias), estado de cuenta por unidad/residente, acuerdos de pago e pagos parciales (P2), consolidado da administradora, tabelas desenhadas `billing_charges`, `ledger_allocations`, `payment_agreements` (§5 da spec, com RLS por `coproperty_id`), permissões por papel (§3). Gates: G-LEGAL-COBRANZA, G-PAY, G-TENANT. **A spec está defasada**: declara `spec-only`/"Não existe módulo de cartera no código" — o domínio existe desde 2026-12-11 (`0681ca1d` #195, `ce89355b` #525 dunning). Também cita stub OpenBot `delinquent_units: 0` que hoje já é `not_implemented` honesto.

**Não encontrado no M8 (nem código nem spec executável):** cálculo de cuota a partir de coeficiente/orçamento, desconto por pronto pago (0 arquivos em código **e** docs), geração mensal automática, estado de cuenta renderizável, paz y salvo, reporte a centrales de riesgo (só docs de produto, 5 arquivos; spec M8 §14 o exclui), honorarios de cobrança (RN-8 da spec, `[PENDENTE-ASESOR]`).

### 3.2 M9 Pagos en línea (Wompi) — o único pedaço persistido, sem entrada nem saída

| Camada | Existe | Evidência |
|---|---|---|
| Domínio | ✅ puro, órfão | `apps/api/src/modules/pagos/domain/payments.ts` + `split.ts`; 27 testes (16+11). Grep de importadores de `modules/pagos` fora dele: **0** |
| Tabela | ✅ 2 | `payment_intents` (migration `0100_payment_intents.sql`; schema `schema.ts:2466-2494`: `id, coproperty_id, reference, amount_in_cents bigint, currency='COP', status pending/approved/declined/voided/error, created_by_user_id, created_at`, unique `(coproperty_id, reference)`, FORCE RLS) e `wompi_webhook_events` (`0002` + deny-all `0009`, escrita via função `SECURITY DEFINER wompi_record_event`) |
| Rota API | ✅ 3 | `GET /v1/payments/wompi/merchant-config`, `POST /v1/payments/wompi/checkout-signature`, `POST /v1/webhooks/wompi` (`app.ts:702-713`; handlers em `apps/api/src/payments/wompi-routes.ts`, 213 l.) |
| Tela web | ❌ | nenhuma tela de pagamento; `ResidentePage.tsx` (119 l.) sem menção a pago/cuota/saldo (grep vazio) |
| Seed demo | ❌ | nenhum intent/evento semeado |

**Os dois buracos que desligam o M9 da inadimplência:**
1. **Ninguém cria intent.** `insertPaymentIntent` (`apps/api/src/payments/intents.ts:31-47`) não tem nenhum chamador em `apps/` (grep só encontra a definição e `findPaymentIntent` usado no checkout). Sem cargo de M8 não há de onde derivar o valor — o comentário da função já exige isso ("callers must derive it from the charge, not a request"). Na prática, o checkout só assina intents que alguém inseriu manualmente no banco. A tabela também **não tem `unit_id` nem `charge_id`** — um intent pago não sabe de qual unidad/cargo é.
2. **Webhook não baixa nada.** `handleWompiWebhook` valida checksum, persiste o evento idempotente (chave = checksum recalculado) e responde 200; não atualiza `payment_intents.status`, não cria `ledger_allocation`, não emite evento. Comentário explícito em `wompi-routes.ts:202`: *"Events are stored only: mapping to PaymentIntent and the ledger (M8/M9) is not implemented (E3 NO-GO)."*

Spec `docs/specs/modulos/M9-pagos-en-linea.md` (348 l.) também defasada: diz "No existe persistencia de `payment_intents`… El webhook responde 200 sin persistir" — ambos existem desde 2026-12-11 (`f36721e8` #615). Settlement, comprobante ao residente, Nequi/Bancolombia, pago parcial: só spec. Credencial Wompi é global de ambiente (`apps/api/src/wompi/config.ts`), não por copropiedad — outra lacuna para multi-tenant real (registrada na auditoria).

### 3.3 M22 Gestión jurídica — 0 código (cobro jurídico/prejurídico só no papel)

- Spec `docs/specs/modulos/M22-gestion-juridica.md` (310 l.), `spec-only`, `bloqueado` (G-LEGAL-OPS, G-LEGAL-COBRANZA, G-LEGAL-MSA sem dictamen).
- Escopo desenhado: expediente `cobro_cartera_judicial` entre 8 tipos, centro jurídico `/director/centro-juridico` e `/admin/centro-juridico` com abas Asesoría/Cobranza, modos de provedor A/B/C, prazos com alertas 90/60/30, export ZIP probatorio. Produto `accepted` (`docs/product/modulo-gestion-juridica.md`, `modulo-dashboard-asesoria-juridica-cobranza.md`, plantilla de contrato L1/L2).
- Código: **não encontrado** — grep `juridico` em `apps/`+`packages/` retorna 1 arquivo (falso positivo de rota/fixture, sem módulo jurídico); sem tabela, rota, tela, papel `abogado` em `apps/api/src/auth/roles.ts` (existem `accountant` e `tesorero_consejo`), sem seed. Único rastro de estado jurídico no código é o enum `prejuridico`/`judicial` do domínio M8 (§3.1) — sem transição implementada.
- **Título ejecutivo / proceso ejecutivo: não encontrado em código nem em docs** (0 arquivos para as duas grafias e para `proceso ejecutivo`). O funil mora→prejurídico→judicial existe como estados na spec M8 (RN-6: acordo descumprido → `prejuridico` só com política aprovada; autorização `[PENDENTE-ASESOR]`) e no doc de produto do centro jurídico, sem máquina de estados executável, sem geração de documento executivo, sem cálculo de honorarios (24 arquivos em docs, 0 em código).

### 3.4 M54 Cobranza Ley 2300 — proposta com 1 regra pura real e órfã

- Spec-proposta `docs/specs/propostas/M54-cobranza-ley-2300.md` (176 l.), `spec-only`, preparação `documentado`; estende M8+M22+M6; G-LEGAL-COBRANZA aberto bloqueia copy e envio automático.
- **Real:** `apps/api/src/comms/contact-window.ts` (225 l., 19 testes) — janela Seg–Sex 07:00–19:00, Sáb 08:00–15:00 America/Bogota, sem domingo/feriado CO, **máx. 1 contato de cobrança/dia** (Ley 2300 art. 3), bypass só `physical_safety` com auditoria. Marcado `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`; horários hardcoded provisórios (a spec pede tabela `collection_contact_rules` por jurisdição).
- **Órfã:** nenhum importador fora do próprio teste (grep `contact-window` em `apps/api/src` só acha o arquivo e o teste). Não está ligada ao `planDunning` do M8, nem a canal algum.
- Só spec: log imutável de contatos (`collection_contact_log`), plantillas aprovadas versionadas, bloqueio por acordo/reclamo/opt-out, relatório de evidência. Zero tabela/rota/tela/seed. (A §9 da spec está defasada ao afirmar que não há regra de horário — há, é a de cima. Também há uma segunda implementação de janela em `apps/api/src/modules/obligations/domain.ts:324-353`, M44, com valores via `jurisdiction_rule` — duplicidade a reconciliar.)

### 3.5 M58 Score de morosidad — só proposta

`docs/specs/propostas/M58-score-morosidad.md` (159 l.), `spec-only`, pós-piloto; pré-requisito de 6 meses de histórico de cartera por unidad (que não existe). Código/tabela/rota/tela/seed: **não encontrado** (grep `score`+`moros` sem resultado em `apps/`; `moroso` tem 0 arquivos em código, 10 em docs).

### 3.6 M6 Comunicaciones + M74 Notificaciones — canal genérico sem envio, mora sem aviso

| Camada | Existe | Evidência |
|---|---|---|
| M6 avisos | ✅ persistido, sem canal | tabela `announcement` (migration 0094; `schema.ts` ~`announcement`: layer/title/body/audience jsonb/crisis_category), rotas `GET/POST /v1/communications/announcements` (`app.ts:476-477`), evento `communications.notice.published.v1` no event store (`modules/communications/store.ts:12`). Spec M6: "Sem envio por nenhum canal, sem contratos, sem UI, sem recibos de entrega" |
| Push | ◐ assinatura+provider, sem disparo | `push_subscription` (migration 0050), rotas `GET /v1/push/vapid-public-key`, `POST/DELETE /v1/push/subscriptions` (`app.ts:707-709`), provider web-push (`apps/api/src/push/web-push-provider.ts`) **sem chamador** de envio fora de teste |
| M74 | ❌ | sem spec (catálogo: "sin spec aún", ADR-034 citado não existe no clone — grep `M74` em `docs/specs`+`docs/architecture` só acha menções em M75/README/ADR-035), sem tabela `notification*`, sem rota, sem WhatsApp/FCM/APNs (0 código) |
| Aviso de mora | ❌ | nenhum template, evento ou job de mora; `planDunning` (M8) não tem consumidor; `contact-window` (M54) não tem consumidor |

Ou seja: mesmo que a cartera existisse, **não há como avisar o moroso** pelo sistema hoje — nem push, nem email, nem WhatsApp.

### 3.7 Vizinhos financeiros M13 / M35 / M45 — domínios puros órfãos, 1 stub 501

- **M13 Fiscal:** domínio contábil puro `apps/api/src/modules/fiscal/domain/journal.ts` (592 l., 73 testes) já modela causación da cuota (`FeeAccrualInput`) e o asiento do recaudo a partir das alocações da cartera (`ChargeAllocationInput`, comentário "Output of the cartera allocation", `journal.ts:89`), com comissão do gateway como despesa. Providers DIAN manuais (`fiscal/providers/`). Sem tabela de diário/PUC/fatura, sem rota `/contador`, sem chamador (grep de importadores de `modules/fiscal` fora dele: 0). Spec declara `spec-only` (defasada quanto ao domínio).
- **M35 Conciliación:** domínio puro `modules/conciliacion/domain/reconcile.ts` (502 l., 41 testes), órfão. Única rota financeira do tenant é o stub honesto `GET /v1/finance/month-close` → **501 `not_implemented`** sempre (`modules/finance/handlers.ts:14-36`, comentário: "Month close needs bank reconciliation, Wompi matching and ledger close (M8/M9). None of them is persisted yet"), contrato `packages/contracts/src/finance.ts` documentando o 501, e a tela `ConsejoFinanzasPage.tsx` (106 l.) que exibe esse estado indisponível. Spec M35 ainda diz `fixture` com snapshot fixo — defasada (hoje é 501, melhor que fixture).
- **M45 Tesorería:** domínio puro `modules/tesoreria/domain/funds.ts` (842 l., 101 testes; fundos `imprevistos`/`extraordinario`, saldo derivado de movimentos, reversões), órfão, sem tabela/rota/tela/seed. É o destino conceitual do `fundKind` das alocações M8 — ligação só no desenho.
- `jurisdiction_rule` (migration 0003, global, leitura para `gestiaph_app`) é a tabela onde deveriam viver taxa de mora/janelas por país; hoje só é lida para `document.package` (`modules/documents/service.ts:75-81`) — **nenhuma regra de mora/cobrança semeada** (grep de inserts/regra de mora nas migrations: não encontrado).

### 3.8 Restrições a morosos, paz y salvo, multas (M7/M3/M10/M18/M25/M5/M33)

- **Restricción a morosos** (reservas, zonas comunes, voto, portería): **não encontrado em código** (`restriccion`: 0 arquivos em código, 7 em docs; `suspensión de servicios`: 0/0). Reserva (M7, parcial com tabela `reservation`) e portería (M3, `visitor_log`) não consultam cartera — nem poderiam, ela não persiste. Assembleia (M10) tem domínio de quórum/voto sem checagem de mora (`modules/assembly/domain.ts` só coeficientes). Tudo isso é só spec/produto.
- **Paz y salvo:** código só como **assunto de fixture**: PQRS "Constancia de paz y salvo" (`modules/operations/store.ts:815`, teste em `pqrs.test.ts:97`) e ticket SAC "Solicitud de paz y salvo" (`store.ts:978`). Não há emissão, documento, nem verificação de saldo — é um pedido que entra na fila e ninguém resolve pelo sistema. Docs: 31 arquivos (M18 mudanzas, produto).
- **Multas/sanciones (M25):** `spec-only`, 0 código de convivência; único vínculo é roteamento `PQRS-DEN → M25`. Multa que viraria cargo de cartera: só spec (grep `multa`: 5 arquivos em código, nenhum módulo de sanção; `sancion`: 1).
- **Mudanzas (M18):** `spec-only`, sem tabela/rota/tela; paz y salvo de entrega só no papel.
- **Papéis/cargos:** existem `accountant` e `tesorero_consejo` (`auth/roles.ts:14,17`) e cargo de staff `cartera_apoyo` ("Cartera de apoyo", `modules/workforce/catalog.ts:39`, M52) — vocabulário pronto, sem fluxo atrás.

### 3.9 M14/M75 (KPI de mora) e M60 (não confundir)

- **M14 Dashboards:** `GET /v1/council/dashboard-summary` real (`modules/council/handlers.ts`), mas sem widget de cartera/mora (grep no módulo: vazio); spec `fixture`/parcial. KPI "recaudo/mora" que o consejo quer: só spec.
- **M75 Visión 360:** núcleo analítico persistido (migration 0103, tabelas `analytics_*`), mas **nenhuma métrica de cartera/mora** semeada ou projetada (grep `cartera|mora` em `0103_m75_analytics_core.sql`: vazio) — sem fonte (M8 não emite evento), não há o que projetar.
- **M60 Facturación SaaS L0:** fatura da GestiaPH às administradoras (`platform_invoice`, migration 0039; rotas `/v1/platform/finance/invoices|credit-notes|mrr`, tela `plataforma/pages/BillingPage.tsx`). É inadimplência **B2B da plataforma**, não do residente; nem ela tem dunning/overdue implementado (grep `overdue|due_date` em `modules/platform/billing.ts`: vazio; suspensão de cliente é manual via rota). Não contar como cobertura do tema.
- **M53 Anti-fraude:** só vocabulário — `billing.charge_waived` e subject `billing_charge` nos CHECKs/enums (`schema.ts:2339-2343`, `contracts/src/fraud.ts:13-17`), sem tabela de cargo por trás.
- **M55 Bre-B:** proposta `spec-only` (`docs/specs/propostas/M55-bre-b-pagos-conciliacion.md`); zero código Bre-B.

---

## 4. Tabela-resumo de evidência

Legenda: ✅ real e ligado · ◐ real mas órfão/genérico · ❌ não encontrado · 📄 só spec/proposta

| Módulo | Domínio+testes | Tabela/migration | Rota API | Tela web | Seed demo | Veredito |
|---|---|---|---|---|---|---|
| M8 Cartera | ◐ 424 l., 51 testes, 0 chamador | ❌ | ❌ (OpenBot `not_implemented`) | ❌ (mock de agente) | ❌ | **domínio órfão** |
| M9 Pagos Wompi | ◐ 27 testes domínio órfão + handlers reais | ✅ `payment_intents` 0100, `wompi_webhook_events` 0002 | ✅ 3 rotas | ❌ | ❌ | **persistido mas desligado** (sem criar intent, sem baixar) |
| M22 Jurídica | ❌ | ❌ | ❌ | ❌ | ❌ | 📄 spec-only |
| M54 Ley 2300 | ◐ `contact-window` 225 l., 19 testes, 0 chamador | ❌ | ❌ | ❌ | ❌ | 📄 proposta + regra órfã |
| M58 Score | ❌ | ❌ | ❌ | ❌ | ❌ | 📄 proposta |
| M6 Comunicaciones | ✅ avisos | ✅ `announcement` 0094 | ✅ 2 rotas | ❌ | ◐ texto intranet | genérico, **sem envio** |
| M74 Notificaciones | ❌ | ❌ (`push_subscription` 0050 é do push solto) | ◐ 3 rotas push (assinatura) | ❌ | ❌ | 📄 nem spec tem |
| M13 Fiscal | ◐ journal 592 l., 73 testes, órfão | ❌ | ❌ | ❌ | ❌ | domínio órfão |
| M35 Conciliación | ◐ reconcile 502 l., 41 testes, órfão | ❌ | ◐ stub 501 month-close | ◐ tela do 501 | ❌ | domínio órfão + stub honesto |
| M45 Tesorería | ◐ funds 842 l., 101 testes, órfão | ❌ | ❌ | ❌ | ❌ | domínio órfão |
| M25 Sanciones | ❌ | ❌ | ❌ | ❌ | ❌ | 📄 spec-only |
| M18 Mudanzas | ❌ | ❌ | ❌ | ❌ | ❌ | 📄 spec-only (paz y salvo só fixture PQRS/SAC) |
| M14/M75 KPI mora | ◐ dashboard/analytics genéricos | ◐ `analytics_*` 0103 | ✅ genéricas | ◐ shells | ❌ | sem métrica de mora |
| M55 Bre-B | ❌ | ❌ | ❌ | ❌ | ❌ | 📄 proposta |

**Contagem do tema:** 14 módulos tocam (5 do núcleo + 9 adjacentes); **0 completos, 1 com persistência do tema (M9, desligado), 5 com domínio/regra pura órfã (M8, M54, M13, M35, M45), 6 só spec/proposta (M22, M58, M74, M55, M25, M18)**, resto genérico sem dado de mora. Tabelas reais do tema: **0 de cartera/cobro** (+2 de pagamento). Rotas reais do tema: **3** (+1 stub 501). Telas reais do tema: **0**. Seed do tema: **0**.

### Termos buscados (arquivos com o termo)

| Termo | Código (`apps/`+`packages/`) | Docs (`docs/`) | Leitura |
|---|---|---|---|
| cartera | 23 | 210 | código = domínio M8 + mocks/enums |
| mora | 7 | 100 | código = domínio M8 + falsos positivos |
| cobro | 6 | 84 | idem |
| overdue / delinquen | 9 / 2 | 7 / 13 | código = obrigações M44 + tool OpenBot |
| acuerdo / intereses | 2 / 1 | 28 / 5 | código = enum `acuerdo` do M8 |
| deudor / moroso | **0 / 0** | 7 / 10 | o devedor nem tem nome no código |
| paz y salvo | 2 | 31 | código = fixture PQRS/SAC |
| título ejecutivo / proceso ejecutivo | **0 / 0** | **0 / 0** | não existe nem no papel |
| pronto pago | **0** | **0** | idem |
| centrales de riesgo / honorarios | **0 / 0** | 5 / 24 | só produto/spec |
| restriccion | **0** | 7 | só spec |
| prejuridico / juridico | 1 / 1 | 3 / 37 | código = enum do M8 |

---

## 5. Cruzamento com a auditoria de módulos (2026-12-12)

Snapshot da auditoria: clone 2026-12-11, main até migration 0100 + merges conhecidos até 0105. Clone verificado aqui: HEAD 2026-12-12, migrations até 0108. **Nenhuma divergência material no tema** — 0106 (M39), 0107 (unit_type FK) e 0108 (RLS `TO gestiaph_app`) não tocam inadimplência. Confirmado ponto a ponto:

- M8 "parcial (domínio) 18%, zero tabela/rota/tela/seed" (grupo M1–M14) ✔ — inclusive os ~51 testes e o 501 do month-close.
- M9 "40%, sem criar intent por API, settlement, credencial por copropiedad, UI" ✔.
- M22 "0% na main", M25 "0% main", M54 "15% (contact-window sem rota)", M58 "3%" ✔.
- Padrões estruturais ✔: "domínio puro órfão é o padrão dominante: M8, M10, M13, M34, M35, M44, M45"; "M74 notificações é o gargalo — push solto, WhatsApp e FCM/APNs zero"; "triângulo do dinheiro M8↔M9↔M13 nenhum fecha o circuito".
- Specs defasadas ✔ (≥15 na auditoria): M8/M9/M13/M35/M54 declaram menos do que existe em domínio/persistência — detalhe nas §3.1/3.2/3.4/3.7. O índice `docs/specs/README.md` ainda lista M8 como `spec-only` e M35 como `fixture`.
- A auditoria já posiciona o tema na fila: P0 "M8 cartera sem persistência; M9 sem criar intent" e "M74 notificações"; ordem de migrations "…→ núcleo M74 → … → M8/M9 dinheiro → …". Nada neste levantamento muda essa ordem; ele a fundamenta com evidência arquivo a arquivo.

Divergência menor de vocabulário: a auditoria chama M8 de "parcial (domínio)"; pelo critério do próprio `docs/specs/README.md` (`parcial` = parte implementada com persistência), M8 é domínio órfão — mais perto de `spec-only`+domínio. Recomendo registrar assim para não inflar a barra de progresso.

---

## 6. Onde estão os buracos (síntese para o desenho)

1. **Não há cargo** (`billing_charges`): sem geração de cuota desde coeficiente (M1) + extraordinarias (M10), não há dívida, aging, estado de cuenta nem paz y salvo possíveis. É a tabela-mãe que falta.
2. **Não há ledger** (`ledger_allocations`): pagamento aprovado não baixa cargo; webhook Wompi é um beco sem saída (armazena e para). `payment_intents` sem `unit_id`/`charge_id` e sem criador.
3. **Não há acordo** (`payment_agreements`): estado `acuerdo` existe no enum, sem entidade, parcelas, aceite ou quebra.
4. **Não há transição para jurídico**: `prejuridico`/`judicial` são strings num enum; M22 é papel, título executivo não existe nem em docs, honorarios sem regra.
5. **Não há aviso**: dunning planeja, contact-window regula, M6 publica aviso interno, push assina — nada envia. M74 sem spec é o gargalo nomeado.
6. **Não há leitura**: sem estado de cuenta (residente/admin), sem aging consolidado da administradora, sem KPI de mora (M14/M75), sem evidência Ley 2300 (M54), sem score (M58).
7. **Não há regra parametrizada**: taxa de mora, faixas, janelas e honorarios vivem como decisão CEO provisória/comentário `[RESOLVIDO-PROVISÓRIO]`; `jurisdiction_rule` existe e está vazia para o tema; gate G-LEGAL-COBRANZA aberto bloqueia copy/envio/jurídico.
8. **Não há demo**: seed sem cartera — a demo quebra exatamente onde o cliente olha primeiro (recaudo/mora), como a auditoria já apontava.

**Dono atual, em uma frase:** o tema tem dono nominal (M8, com M22/M54/M58 como satélites desenhados) e dono de fato nenhum — o que existe é um domínio de cartera bem testado e isolado, um trilho Wompi persistido e desligado nas duas pontas, e o resto em spec.

---

*Assinatura: C — Arquiteto de soluções + Banco de dados (time GestiaPH, coordenação Lume). Verificação só-leitura do clone em 2026-12-12; nenhum código alterado, nenhum commit/PR.*
