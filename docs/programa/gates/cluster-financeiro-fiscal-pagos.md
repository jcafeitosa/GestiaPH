# Cluster Financeiro: dossiê e debate

> Debate simulado por papel (CFO, CTO, Legal, CCS, Crítico). **Não é decisão do CEO.** Decisões marcadas **[CEO]** ou **[EXTERNO]** dependem de ação fora deste cluster. Este documento não emite parecer jurídico nem fiscal: lista perguntas para o asesor externo.

Fonte de verdade: `docs/programa/critico-consolidado.md` (tabela 2026-12-09, linhas 20–95; cópias posteriores em 97–138 e 297–342).

## Escopo e gates

| Gate | Dimensão | Estado canônico proposto | Estado na tabela fonte (conflitos) | Dono | Dependência externa |
| --- | --- | --- | --- | --- | --- |
| G-FISC | DIAN / NIIF | `en progreso` | `en progreso` (l.31, 113, 134); `abierto` (l.86, 333). Critério diverge em l.31 (ADR FE; habilitação sandbox por `coproperty_id`) e l.134 (ADR + sandbox + aislamiento NIT) | CFO + CTO | PT DIAN (RFP, contrato, habilitação NIT no sandbox) |
| G-PAY | Pagos / wallets | `en progreso` | `en progreso` (l.32, 135); `abierto` (l.87, 334). Critério diverge: l.32 "recibo ≠ FE"; l.87 "API agnóstica; tokenização"; l.135 "contrato Wompi + diseño PCI" | CFO + CTO | Contrato Wompi; KYC do piloto (Judge D1) |
| G-MIGRATION-ADMIN | Traspaso administradora (M31) | `en progreso` | `en progreso` (l.69); `abierto` (l.122) | Legal + CTO + CFO | Dictamen de asesor externo L1–L4 sobre o tripartito |
| G-CAMBIO-VINCULOS | Cambio de contador e abogado | `propuesto` | `propuesto` (l.70), única linha. Texto da mesma linha diz "decisiones D1–D5 abiertas"; `modulo-cambio-contador-abogado.md` diz D1–D5 "cerradas 2026-12-08" | Legal + CFO + CTO | Revisão de asesor externo sobre D1–D5 (sem validação registrada) |
| G-ACCOUNTABILITY | Rendición / licitación (M32) | `doc cumplido` | `doc cumplido` (l.72); `en progreso` (l.124). Log: l.260 `en progreso` antes de l.264 `doc cumplido` (posterior) | Legal + CFO + CPO | Dictamen de asesor externo (umbrales de compra; copy do portal). Só bloqueia GA |

**Totais**: 5 gates. Conflitos de estado: G-FISC em 5 linhas com 2 estados; G-PAY em 4 linhas com 2 estados e 3 critérios diferentes; G-MIGRATION-ADMIN em 2 linhas com 2 estados; G-ACCOUNTABILITY em 2 linhas com 2 estados; G-CAMBIO-VINCULOS em 1 linha, mas com texto contraditório sobre D1–D5.

**Justificativa dos estados propostos**
- **G-FISC `en progreso`**: ADR-003 está `accepted` no próprio arquivo (`ADR-003-dian-strategy.md:3`), com implementação condicionada a G-FISC. A ata de execução (`acta-milestone-g-fisc-ejecucion-ceo.md`) registra H1–H6 e piloto sandbox, mas sem nome de PT, sem RFP enviado e sem contrato. Não é `cumplido`. `abierto` é anterior à ata.
- **G-PAY `en progreso`**: ADR-002 `accepted` com implementação condicionada a "gate 4 + G-PAY piloto" (`ADR-002-wompi-payment-flow.md:3`). Judge D1 decidido. Checklist de onboarding pronto. Não há contrato Wompi nem KYC de piloto.
- **G-MIGRATION-ADMIN `en progreso`**: `modulo-cambio-administradora.md` está em estado de desenho; `acta-tipo-traspaso-administradora.md` é borrador; a própria fonte (l.69) registra "falta dictamen abogado L1–L4". `abierto` (l.122) é cópia antiga.
- **G-CAMBIO-VINCULOS `propuesto`**: documento `proposed` (`modulo-cambio-contador-abogado.md`, cabeçalho). Estado confirmado pela fonte. A divergência sobre D1–D5 deve ser resolvida antes de qualquer `en progreso`: o documento registra decisões tomadas; a linha da fonte diz abertas.
- **G-ACCOUNTABILITY `doc cumplido`**: `acta-cierre-doc-g-accountability-ceo.md` é o registro mais recente (l.264 do log) e fecha só a parte documental. "Doc cumplido" não equivale a GO de GA: a própria linha da fonte exige dictamen Legal para GA.

Nota: as linhas 86–138 e 297–342 são cópias do mesmo gate que não batem com a tabela de 2026-12-09. [INFERENCIA] São snapshots desatualizados. A linha canônica deve ser única; o CCO/Main deve consolidar.

## Evidência verificada

Legenda: **[código]** existe em `apps/`; **[doc]** existe só em documentação; **[não encontrado]** = "não encontrado no repo".

### Pagos Wompi
- **[código]** `apps/api/src/app.ts:179–186`: rotas `GET /v1/payments/wompi/merchant-config`, `POST /v1/payments/wompi/checkout-signature`, `POST /v1/webhooks/wompi`.
- **[código]** `apps/api/src/payments/wompi-routes.ts:12–20`: 503 `wompi_not_configured` quando faltam `WOMPI_*`.
- **[código]** `apps/api/src/payments/wompi-routes.ts:44–77`: checkout-signature valida `reference` e `amountInCents` inteiro > 0 (l.56–64) e devolve assinatura de integridade (l.65–71).
- **[código]** `apps/api/src/payments/wompi-routes.ts:100–156`: webhook valida formato (l.106–119), verifica checksum (l.122–123; inválido → 403 `invalid_checksum`) (auditoria anterior a LF-41: **devolvia 200 sem persistir**; hoje persiste). Linha 108 (histórico, pre-LF-41): `// TODO(cartera): map envelope.data.transaction → PaymentIntent + ledger`. Não há idempotência nem ledger neste handler.
- **[código]** `apps/api/src/wompi/webhook.ts:44–59`: `verifyWompiEventChecksum` (SHA-256 sobre propriedades + timestamp + secret; aceita checksum do corpo ou do header `X-Event-Checksum`); `timingSafeEqualHex` em l.61–68.
- **[código]** `apps/api/src/wompi/integrity.ts:4–13`: SHA-256 de `reference + amountInCents + currency + integritySecret`.
- **[código]** `apps/api/src/wompi/config.ts:18–38`: carrega env. **l.28–30**: se `WOMPI_ENV` não for `production`, cai em `sandbox` silenciosamente.
- **[código]** `apps/api/src/wompi/client.ts:36–66`: `getMerchantAcceptance` (l.38–47) e `createTransaction` (l.49–66). `createTransaction` não é chamado em `apps/` fora de testes (grep).
- **[código]** Testes: `apps/api/src/wompi/webhook.test.ts:5–48` (checksum com amostra da doc Wompi); `apps/api/src/wompi/integrity.test.ts`. Não há teste de idempotência, persistência ou 200-após-commit.
- **[doc]** `docs/architecture/adr/ADR-002-wompi-payment-flow.md:14–16, 32–42`: PaymentIntent server-side; `unique(provider, provider_event_id)` em `payment_webhook_events`; persistir → 200 → worker aplica cartera; reversões exigem nota crédito DIAN.
- **[doc]** `docs/engineering/integracion-wompi.md:53–54, 71`: idempotência por `transaction.id`; referência = id interno.
- **[doc]** `docs/programa/checklist-onboarding-wompi-copropiedad.md` (sections 1–5; §4 tests 4.1–4.5). **Cópia duplicada** em `docs/integrations/checklist-onboarding-wompi-coproperty.md` (existe). Ver conflitos.
- **[não encontrado]** `PaymentIntent`, `PaymentSettlement`, `payment_webhook_events` em `apps/api/src` e `apps/api/db/migrations`. Não existe `apps/api/src/modules/payments`.

### Finanças e fechamento
- **[código, fixture]** `apps/api/src/modules/finance/handlers.ts:31–48`: `GET /v1/finance/month-close` lê `getMonthClose(...)` de `dev-fixtures.ts`; sem snapshot, devolve `false` para `bank_reconciled`, `wompi_matched` e `ledger_closed`.
- **[código, fixture]** `apps/api/src/modules/domain/dev-fixtures.ts:17–29` (tipo com `wompi_matched`, `ledger_closed`) e `155–170` (dados fixos).
- **[código, fixture]** `apps/api/src/modules/governance/handlers.ts:54–72`: `rendicion-status` lê `getRendicionOpenPeriod` do fixture.
- **[código]** `apps/web/src/pages/ConsejoFinanzasPage.tsx:53–54` exibe "Libro cerrado" a partir da API; `apps/web/src/api/governance.ts:19–21` consome `rendicion-status`.

### DIAN / FE / NIIF
- **[doc]** `docs/architecture/adr/ADR-003-dian-strategy.md` (accepted; implementação condicionada a G-FISC; fase C2 via PT API; numeração por `coproperty_id`; sem produção DIAN até G5).
- **[doc]** `docs/programa/template-rfp-pt-dian.md` (draft; §6 liberado após ata H3–H6; requisitos R1–R9).
- **[doc]** `docs/programa/acta-milestone-g-fisc-ejecucion-ceo.md` (decidida; H1–H6 ✅; PT-A/PT-B sem nome; FE de produção bloqueada até contrato PT + habilitação DIAN + G-FISC cumprido).
- **[doc]** `docs/programa/acta-milestone-g-fisc.md` (template; H3–H6 aparecem duplicados com ☐ e ✅; sem assinaturas).
- **[doc]** `docs/product/modulo-contabilidad-dian-niif.md:43, 136–137, 152` (RADIAN como roadmap; GAP-12); `docs/engineering/dian-radian-recepcion-fe.md` (existe).
- **[doc]** `docs/programa/debates/debate-cfo.md:75` (Siigo/Facturatech/PT como referência; emisor = NIT do conjunto ou administradora, a definir); `:155` (exógena: GestiaPH exporta, não presenta).
- **[código]** `apps/api/src/modules/domain/dev-fixtures.ts:37, 186`: área "DIAN" em fixture de tarefa; nada mais.
- **[não encontrado]** cliente de PT/FE, CUFE, numeração, RADIAN, emisión de factura, nota crédito, ElectronicInvoice, em `apps/api/src` e `apps/web/src` (grep `dian|cufe|electronic.?invoice|radian|numeraci`).

### Traspaso e vínculos
- **[código]** `apps/api/src/db/schema.ts:11–60`: tabelas `management_companies`, `coproperties`, `memberships` com RLS por `app.management_company_id`/`app.coproperty_id` (comentário l.6–8). `apps/api/db/migrations/0000_better_auth_core.sql`, `0001_tenant_rls.sql`, `0001_tenant_rls_skeleton.sql`: mesmas tabelas e auth, sem tabela de traspaso, consentimento, histórico de administradora ou vínculo contador/abogado.
- **[código]** `apps/api/src/tenant/rls.ts:41`: `set_config('app.management_company_id', ...)`.
- **[doc]** `docs/product/modulo-cambio-administradora.md` (M31; estados `BLOCKED_CONSENT`, `DATA_EXPORT`, `FISCAL_CUT`, `PAYMENT_HANDOFF`, `RLS_SWITCH`, `ACTIVE`, `DISPUTE`; troca por transação lógica: `coproperty.management_company_id`, revoga memberships, ativa entrante; §"Wompi — titular y cutover" l.300–316; checklist G-MIGRATION-ADMIN l.317–328; hypercare 14 dias l.330–334).
- **[doc]** `docs/programa/acta-tipo-traspaso-administradora.md` (borrador).
- **[doc]** `docs/product/modulo-cambio-contador-abogado.md` (`proposed`; garantias G1–G8; D1–D5 "cerradas 2026-12-08"; §11 implementação pendente de E1+).
- **[doc]** `docs/programa/debates/debate-ccs.md:51, 177–229` (DPT-17; "switch `management_company_id` só após G-MIGRATION-ADMIN"; co-visibilidade saliente máx. 7 dias, read-only).
- **[não encontrado]** `migration_admin`, `transfer_decision`, `coproperty_management_history`, `contador_ph`, `abogado_externo`, `consent` em `apps/`.

### Rendición / licitação (M32)
- **[doc]** `docs/product/plantillas-rendicion-m32.md` (accepted; T-A-MEN/TRI/ANU/EXT; T-C-TRI/ANU; `UM_MENOR` < 3.000.000 COP e `UM_LICITACION` ≥ 15.000.000 COP, marcados "validar con contador/abogado" antes de GA).
- **[doc]** `docs/programa/acta-cierre-doc-g-accountability-ceo.md` (`doc cumplido`; pendentes: dictamen Legal sobre umbrales e copy; piloto banco M32↔M35; implementação API `accountability` após gate 4).
- **[doc]** `docs/product/matriz-portal-transparencia-m32.md` (borrador R32).
- **[não encontrado]** API `accountability`, cálculo de umbral de compra, publicação de portal L3, prestação L1→L2 em `apps/api/src`. Existe só leitura de fixture (`governance/handlers.ts`).

### Decisões de base
- **[doc]** `docs/programa/judge-avaliacao-decisoes.md`: D1 = NIT da copropiedade como titular Wompi em produção v1 (GestiaPH não custodia fundos; agregador proibido); D2 = shortlist de 2 PT, SLA ≥ 99,5%, RFP em 30 dias; D5 = MQTT; G-SCOPE ratificado.
- **[doc]** `docs/programa/paquete-brief-cfo-fiscal-pagos.md` (links para o checklist Wompi).

### Conflitos encontrados nos documentos
1. **Titular Wompi**: D1 diz NIT da copropiedade em v1 de produção; `modulo-cambio-administradora.md` l.306 diz que em L1 o titular é "cuenta administradora o cuenta conjunto, según contrato". Precisa de decisão [CEO].
2. **ADR-003 status**: `accepted` no arquivo (`ADR-003-dian-strategy.md:3`); `proposed` em `debates/debate-cfo.md:265` e citado como "ADR-003 proposed" em `critico-consolidado.md:134`.
3. **D1–D5**: fonte l.70 "abiertas"; `modulo-cambio-contador-abogado.md` "cerradas 2026-12-08".
4. **Checklist Wompi duplicado** em `docs/programa/` e `docs/integrations/` (mesmo tema, nomes diferentes).
5. **ADR-002** cita "gate 4" como condição; a tabela de gates não define "gate 4" com esse nome [INFERENCIA: é a numeração de fases do roadmap; confirmar com Main].
6. **Ata G-FISC** duplica H3–H6 com ☐ e ✅ (`acta-milestone-g-fisc.md`).
7. **Webhook Wompi** persiste idempotente (`wompi-routes.ts:137–149`, LF-41); mapeamento a cartera pendente. ADR-002 exige persistir antes de 200. Conflito entre doc aceito e código.

## Debate

> Simulação por papel. Cada rodada tem Proposta → Crítica → Decisão por papel. O Crítico numera as objeções (C1–C13). Decisões **[CEO]** e **[EXTERNO]** ficam marcadas.

### Rodada 1: estado canônico dos gates

**CFO**
- *Proposta*: um único estado por gate na tabela de 2026-12-09; as linhas duplicadas de l.86–138 e 297–342 saem ou viram nota de histórico.
- *Crítica*: cópias com estados diferentes são risco de leitura errada em GO de E4. Duplicado mistura "abierto" (pré-ata) com "en progreso" (pós-ata).
- *Decisão*: aprovar o estado canônico da tabela deste dossiê. **[CEO]** confirmar.

**CTO**
- *Proposta*: o código não deve ler estado de gate; gate é processo. Nenhuma feature deve depender de string em markdown.
- *Crítica*: sem fonte única, o mandato "sem GA E1–E6 até gates fecharem" não tem como ser checado por máquina.
- *Decisão*: manter o gate em markdown por ora. Sem automação até o CEO liberar código (mandato: só E0).

**Legal**
- *Proposta*: nenhum gate legal pode aparecer como `cumplido` sem parecer escrito de asesor externo.
- *Crítica*: `doc cumplido` de G-ACCOUNTABILITY pode ser lido como cumprimento legal. Não é.
- *Decisão*: `doc cumplido` significa "documento aceito"; dictamen externo é condição separada. **[EXTERNO]** ação: asesor para umbrais e copy.

**CCS**
- *Proposta*: cada gate com dono operacional visível para o time de suporte (quem responde ao cliente se o gate atrasar).
- *Crítica*: a tabela não diz quem comunica ao cliente o atraso de M31 e de pagos.
- *Decisão*: dono de comunicação = CCS, registrado no dossiê de cada gate. Sem prazo de cliente até gate fechar.

**Crítico**
- **C1.** G-FISC aparece em 5 linhas com 2 estados (`en progreso` e `abierto`). Quem lê a tabela acha dois gates diferentes.
- **C2.** G-PAY tem 3 critérios GO diferentes (l.32, 87, 135). Sem critério único, não há como declarar cumprimento.
- **C3.** G-CAMBIO-VINCULOS diz "decisiones D1–D5 abiertas" na fonte, mas o documento diz "cerradas". Um dos dois está errado.
- **Decisão do Crítico**: bloquear qualquer `en progreso` ou `cumplido` até a linha canônica ser única. **[CEO]** ratificar.

### Rodada 2: G-FISC e G-PAY, sequência técnica e de contrato

**CFO**
- *Proposta*: G-FISC só avança com PT contratada e habilitação sandbox por `coproperty_id`. G-PAY só avança com contrato Wompi e KYC do NIT da copropiedade.
- *Crítica*: sem contrato, a "habilitação sandbox" é só teste de API, não prova de emissão FE.
- *Decisão*: GO de G-FISC exige sandbox DIAN por NIT com numeração isolada. **[EXTERNO]** PT e DIAN.

**CTO**
- *Proposta*: o webhook Wompi deve persistir o evento com `unique(provider, provider_event_id)` antes de responder 200. Depois, worker aplica cartera.
- *Crítica*: o código atual (`wompi-routes.ts:99–115`) responde 200 sem persistir. Wompi não reenvia após 200: evento perdido. Isso contradiz ADR-002 aceito.
- *Decisão*: implementar só após liberação. Pedido a [CEO]: autorizar E0 para essa correção (único código permitido).

**Legal**
- *Proposta*: pagos a condomínio exigem contrato com a PSP que deixe claro quem é o titular e quem responde por reembolso.
- *Crítica*: sem isso, "titular NIT copropiedad" (D1) pode conflitar com a responsabilidade da administradora sobre contas.
- *Decisão*: perguntas para asesor externo na seção de dossiê de G-PAY. **[EXTERNO]**.

**CCS**
- *Proposta*: o piloto de pagos deve começar com um conjunto, com comunicação ao residente antes do primeiro cobro.
- *Crítica*: sem mensagem pronta, o residente vê cobrança sem explicação.
- *Decisão*: copy em es-CO fica para o gate de pagos; não é pré-requisito do dossiê.

**Crítico**
- **C4.** O código de webhook aceita evento válido e retorna 200 persiste idempotente (`wompi-routes.ts:137–149`, LF-41). Isso é perda silenciosa de pagamento, não só um TODO.
- **C5.** `WOMPI_ENV` cai em `sandbox` se não estiver definido (`config.ts:28–30`). Em produção sem a variável, o sistema fala com sandbox sem erro.
- **C6.** G-FISC depende de PT escolhida, mas os nomes PT-A e PT-B não estão preenchidos em nenhum documento. RFP "em 30 dias" (D2) não tem data fixa.
- **Decisão do Crítico**: G-PAY e G-FISC não avançam para GA até (a) webhook persistente com teste de idempotência, (b) WOMPI_ENV obrigatório em produção, (c) PT nomeada.

### Rodada 3: titular Wompi, NIT e M31

**CFO**
- *Proposta*: D1 vale para v1: titular = NIT da copropiedade. Para M31, o novo titular é definido no tripartito, com KYC antes do corte.
- *Crítica*: `modulo-cambio-administradora.md` l.306 permite titular "cuenta administradora" em L1. Isso contradiz D1.
- *Decisão*: D1 prevalece, mas precisa de confirmação. **[CEO]**: confirmar que D1 substitui a opção de cuenta administradora em L1.

**CTO**
- *Proposta*: o cutover de M31 é transação lógica única: atualizar `coproperty.management_company_id`, revogar memberships saindo, ativar entrante.
- *Crítica*: no repo, `memberships` (schema l.50+) tem `management_company_id` mas não há tabela de histórico nem de consentimento. Sem trilha, o corte não é auditável.
- *Decisão*: histórico de administradora é pré-requisito de M31. Spec só, sem código até liberação.

**Legal**
- *Proposta*: o tripartito precisa de assinatura das três partes e arquivo, antes de qualquer `RLS_SWITCH`.
- *Crítica*: a acta tipo é borrador e não tem dictamen de asesor externo (fonte l.69).
- *Decisão*: sem parecer externo, M31 não entra em GA. **[EXTERNO]**: asesor revisa acta tipo L1–L4.

**CCS**
- *Proposta*: hypercare de 14 dias e co-visibilidade saliente de 7 dias read-only.
- *Crítica*: o plano de comunicação T-24h existe (checklist l.326), mas não há dono nomeado para cada rollback.
- *Decisão*: CCS é dono da comunicação; CTO é dono do rollback. Registrado no dossiê de G-MIGRATION-ADMIN.

**Crítico**
- **C7.** Há duas definições do titular Wompi em L1 (D1 vs. M31). Enquanto não for resolvido, o checklist Wompi e o M31 descrevem fluxos diferentes.
- **C8.** O checklist Wompi existe em duas pastas (`docs/programa/` e `docs/integrations/`). Quem for implementar pode seguir a cópia errada.
- **Decisão do Crítico**: D1 só vale para M31 depois de o CEO confirmar a regra e o checklist ser consolidado em um só arquivo.

### Rodada 4: traspaso (G-MIGRATION-ADMIN) e vínculos (G-CAMBIO-VINCULOS)

**CFO**
- *Proposta*: o corte fiscal de M31 exige ata de saldos assinada pelo CFO antes de `FISCAL_CUT`.
- *Crítica*: não há no repo nenhuma estrutura de saldo de corte. Não é regressão; é ausência.
- *Decisão*: spec de ata de corte como entregável doc. **[CEO]** aprovar o modelo da ata.

**CTO**
- *Proposta*: revogação de acesso do contador e do abogado em ≤ 1 h, com ownership por entidade (G-CAMBIO-VINCULOS).
- *Crítica*: não existe no código nenhum vínculo contador/abogado nem mecanismo de revogação. `memberships` não diferencia papel de vínculo externo.
- *Decisão*: spec de inventário e ownership antes de E1; implementação só após liberação.

**Legal**
- *Proposta*: a decisão de troca de contador/abogado vai por expediente jurídico. O produto só registra.
- *Crítica*: D1–D5 de `modulo-cambio-contador-abogado.md` estão "cerradas", mas sem parecer externo. Se forem fechadas sem asesor, o registro vira prova de decisão sem respaldo.
- *Decisão*: **[EXTERNO]** asesor revisa D1–D5 antes de o status ir a `accepted`. **[CEO]** decide o status.

**CCS**
- *Proposta*: o suporte precisa de roteiro para quando o contador sai no meio do mês.
- *Crítica*: sem roteiro, o cliente fica sem responsável fiscal até o novo entrar.
- *Decisão*: roteiro CCS entra como entregável do backlog FIN-14 (doc).

**Crítico**
- **C9.** `docs/programa/critico-consolidado.md:70` diz "decisiones D1–D5 abiertas", mas o documento de cambio diz "cerradas". Se o CEO aceitar a tabela sem corrigir, a fonte fica errada.
- **C10.** M31 não tem trilha de consentimento no repo (sem tabela, sem estado). Não se pode provar triplo consentimento sem ela.
- **Decisão do Crítico**: G-MIGRATION-ADMIN fica `en progreso`. Não pode passar a `cumplido` sem tabela de consentimento e parecer externo.

### Rodada 5: G-ACCOUNTABILITY e fechamento

**CFO**
- *Proposta*: umbrais de compra ficam como configuração, não constante. Só o valor depende do dictamen.
- *Crítica*: `UM_MENOR` (< 3.000.000 COP) e `UM_LICITACION` (≥ 15.000.000 COP) estão em `plantillas-rendicion-m32.md`, marcados "validar con contador/abogado". Se virarem constante no código, o erro fica em produção.
- *Decisão*: valores sem dictamen não entram no código. **[EXTERNO]** asesor valida os números.

**CTO**
- *Proposta*: teste de fronteira para os umbrais (2.999.999 / 3.000.000 / 14.999.999 / 15.000.000).
- *Crítica*: os testes só valem depois do dictamen, senão testam número que pode mudar.
- *Decisão*: spec de teste pronta; implementação só após liberação.

**Legal**
- *Proposta*: copy do portal de transparência passa por revisão externa antes de publicar.
- *Crítica*: `doc cumplido` não cobre o copy. A fonte l.124 e l.72 dizem que falta dictamen Legal para GA.
- *Decisão*: **[EXTERNO]** asesor revisa copy e umbrais. Sem isso, GA M32 não ocorre.

**CCS**
- *Proposta*: prestação L1→L2 (administradora) comunicada ao conjunto antes do primeiro ciclo de rendición.
- *Crítica*: sem data, o conjunto não se prepara.
- *Decisão*: data depende de GA; fica como risco aberto.

**Crítico**
- **C11.** `doc cumplido` de G-ACCOUNTABILITY pode ser lido como GO. A fonte exige dictamen para GA. Isso precisa estar explícito no nome do estado.
- **C12.** O piloto banco M32↔M35 (acta, pendente) não tem banco, data nem contrato nomeado.
- **C13.** Em `critico-consolidado.md` a tabela 2026-12-09 e as cópias têm estados diferentes para o mesmo gate, sem marca de data em cada cópia. Não se sabe qual é a última versão aceita.
- **Decisão do Crítico**: G-ACCOUNTABILITY permanece `doc cumplido`, com nota explícita "não é GO de GA". G-PAY, G-FISC e G-MIGRATION-ADMIN permanecem `en progreso`. G-CAMBIO-VINCULOS permanece `propuesto`.

### Síntese das decisões do debate
| Decisão | Quem decide | Marcação |
| --- | --- | --- |
| Estado canônico único dos 5 gates | CEO (ratificação) | **[CEO]** |
| Webhook Wompi persistente antes de 200 (correção de código) | CEO autoriza E0 | **[CEO]** |
| D1 prevalece sobre "cuenta administradora" em L1 | CEO | **[CEO]** |
| Nome de PT-A/PT-B e data de RFP (≤ 30 dias) | CEO + CFO | **[CEO]** e **[EXTERNO]** (PT) |
| Dictamen Legal sobre tripartito, D1–D5, umbrais e copy | Asesor externo | **[EXTERNO]** |
| Contrato Wompi e KYC do piloto | Wompi/PSP + CFO | **[EXTERNO]** |
| Status de `modulo-cambio-contador-abogado.md` | CEO após parecer | **[CEO]** |

## Dossiê por gate

### G-FISC: DIAN / NIIF
- **Critério GO** (copiado da fonte, l.31): "ADR FE; habilitación sandbox por `coproperty_id`". Critério complementar (l.113): "falta RFP assinado + piloto".
- **Falta para cumprido**:
  1. Nomear PT-A e PT-B (shortlist D2) com SLA ≥ 99,5%.
  2. Enviar RFP (template `template-rfp-pt-dian.md`, requisitos R1–R9).
  3. Contrato assinado com PT escolhido.
  4. Habilitação sandbox de DIAN por `coproperty_id`, com numeração separada por NIT (ADR-003).
  5. Ata `acta-milestone-g-fisc.md` fechada com H3–H6 em uma só forma e assinaturas.
  6. Definir emisor: NIT do conjunto ou da administradora (debate-cfo.md:75).
- **Decisão CEO necessária**: **sim**. Pergunta exata: "Confirmar os nomes PT-A e PT-B da shortlist D2 e a data de envio do RFP (≤ 30 dias após a decisão D2)?"
- **Ação externa**: enviar RFP e negociar contrato com PT (responsável: CFO). Solicitar à DIAN habilitação de sandbox (responsável: CTO com PT). Asesor fiscal externo valida o emisor e a regra de numeração por NIT.
- **Pronto para desenvolver quando liberado**:
  - Aceitação: (a) numeração de FE isolada por `coproperty_id` (teste: duas copropiedades geram números independentes); (b) produção bloqueada por flag até G-FISC `cumplido` (teste: flag desligada → emissão rejeitada); (c) nota crédito obrigatória para reversão (teste: reversão sem nota → rejeitada).
  - Testes que devem existir: testes de numeração por tenant; teste de bloqueio de produção; teste de reversão com nota.
  - ADR: **ADR-003** (existente, accepted). Não criar ADR de PT agora; criar só após escolha da PT.
- **Riscos abertos**:
  1. Sem PT nomeada, o prazo de E4 não tem base.
  2. Código de emissão FE inexistente no repo (`[não encontrado]`): o esforço é todo novo.
  3. Contrato com PT pode impor regra de numeração diferente de ADR-003.

### G-PAY: pagos / wallets
- **Critério GO** (copiado da fonte, l.32): "PSP CO; tokenización; recibo ≠ FE". Critérios divergentes: l.87 "API agnóstica; tokenización"; l.135 "contrato Wompi + diseño PCI".
- **Falta para cumprido**:
  1. Contrato Wompi com titular NIT da copropiedade (D1).
  2. KYC do piloto concluído (checklist `checklist-onboarding-wompi-copropiedad.md` §1–5, em especial §4.1–4.5).
  3. Webhook persistente com `unique(provider, provider_event_id)` e 200 apenas após commit (`wompi-routes.ts:137–149`: persiste idempotente; falta 200 apenas após commit verificado por teste).
  4. `WOMPI_ENV` obrigatório em produção (`config.ts:28–30` hoje cai em sandbox).
  5. `PaymentIntent` e `PaymentSettlement` implementados (hoje não encontrado no repo).
  6. Recibo separado de FE (critério l.32): recibo interno ≠ factura DIAN.
  7. CFO assina o conjunto dos itens 1–5 do checklist.
- **Decisão CEO necessária**: **sim**. Pergunta exata: "Autorizar (ou não) a correção do webhook Wompi para persistir antes de responder 200, como única entrega de código em E0, e confirmar que D1 (NIT da copropiedade como titular) vale em produção v1?"
- **Ação externa**: contrato e KYC com Wompi (responsável: CFO); asesor legal define responsabilidade por reembolso e titularidade (responsável: Legal).
- **Pronto para desenvolver quando liberado**:
  - Aceitação: (a) evento com checksum válido gravado em `payment_webhook_events` e resposta 200 só após commit; (b) reenvio do mesmo `provider_event_id` não gera segundo `PaymentSettlement`; (c) checksum inválido → 403 e nada gravado; (d) `WOMPI_ENV` ausente em produção → erro de configuração, não sandbox; (e) `amountInCents` ≤ 0 rejeitado (já existe em `wompi-routes.ts:64`).
  - Testes que devem existir: idempotência do webhook; falha de banco → resposta não-200 (Wompi reenvia); configuração sem `WOMPI_ENV` em produção; teste de checksum com amostra da doc (já existe em `webhook.test.ts`).
  - ADR: **ADR-002** (existente, accepted). Não criar ADR novo agora.
- **Riscos abertos**:
  1. Pagamentos reais podem ser perdidos hoje se o endpoint for exposto em produção (`C4`).
  2. Titular NIT conflita com contas da administradora em L1 (`modulo-cambio-administradora.md:306`).
  3. Três critérios GO diferentes na fonte impedem declarar cumprimento.

### G-MIGRATION-ADMIN: traspaso da administradora (M31)
- **Critério GO** (copiado da fonte, l.69): "Triple consentimiento; acta adjunta; corte contable; playbook soporte". Complemento (l.69): "falta dictamen abogado L1–L4".
- **Falta para cumprido**:
  1. Dictamen de asesor externo sobre o tripartito (L1–L4).
  2. Acta tipo fechada (hoje `acta-tipo-traspaso-administradora.md` é borrador).
  3. Tabela de consentimento e histórico de administradora (hoje não encontrado no repo).
  4. Ata de corte contable e saldos assinada pelo CFO (`modulo-cambio-administradora.md:317–328`).
  5. Titular Wompi do novo administrador ativo ou plano de pagos manuais (`:300–316`).
  6. Runbook de rollback testado (CTO); comunicação T-24h (CCS).
- **Decisão CEO necessária**: **sim**. Pergunta exata: "Confirmar que o titular Wompi em L1 segue D1 (NIT da copropiedade), e não a conta administradora, para o cutover de M31?"
- **Ação externa**: asesor externo revisa tripartito e acta tipo (responsável: Legal); CFO assina ata de corte.
- **Pronto para desenvolver quando liberado**:
  - Aceitação: (a) troca de `management_company_id` só com consentimento tripartito arquivado (teste: sem consentimento → `BLOCKED_CONSENT`); (b) transição de estados na ordem `BLOCKED_CONSENT → DATA_EXPORT → FISCAL_CUT → PAYMENT_HANDOFF → RLS_SWITCH → ACTIVE` (teste de ordem e de estado inválido); (c) rollback restaura administradora anterior (teste).
  - Testes: máquina de estados; troca atômica com RLS; co-visibilidade saliente read-only por 7 dias.
  - ADR: **não existe ADR de traspaso**. Criar só após liberação de E0/E1 e parecer externo. Não criar agora.
- **Riscos abertos**:
  1. Sem tabela de consentimento, o corte não é auditável.
  2. Corte sem parecer externo gera responsabilidade para administradora e conjunto.
  3. Hypercare sem dono de rollback nomeado (CTO).

### G-CAMBIO-VINCULOS: cambio de contador e abogado
- **Critério GO** (copiado da fonte, l.70): "Inventario, ownership por entidad, revocación ≤1 h, decisión por expediente jurídico". Complemento: "Spec antes de E1".
- **Falta para cumprido**:
  1. Resolver divergência sobre D1–D5 (fonte "abiertas" vs. doc "cerradas").
  2. Parecer externo sobre D1–D5 e garantias G1–G8.
  3. Documento `modulo-cambio-contador-abogado.md` passar de `proposed` para `accepted` (CEO).
  4. Spec de inventário e ownership por entidade.
  5. Spec de revogação ≤ 1 h com medição.
- **Decisão CEO necessária**: **sim**. Pergunta exata: "Confirmar se D1–D5 de `modulo-cambio-contador-abogado.md` estão fechadas e autorizar o status `accepted` após parecer externo?"
- **Ação externa**: asesor externo revisa D1–D5 (responsável: Legal).
- **Pronto para desenvolver quando liberado**:
  - Aceitação: (a) cada vínculo tem entidade dona (teste de ownership); (b) revogação em ≤ 1 h medida por teste; (c) troca de contador/abogado exige referência a expediente jurídico (teste de bloqueio sem expediente).
  - Testes: ownership por entidade; SLA de revogação; bloqueio sem expediente.
  - ADR: **não existe**. Criar só após aceite do documento e parecer externo.
- **Riscos abertos**:
  1. Sem código de vínculo no repo (`[não encontrado]`), o trabalho começa do zero.
  2. D1–D5 com status contraditório podem ser usadas como base de decisão sem respaldo.
  3. Revogação ≤ 1 h depende de mecanismo de sessão que não foi verificado no repo.

### G-ACCOUNTABILITY: rendición / licitação (M32)
- **Critério GO** (copiado da fonte, l.72): "Plantillas rendición; umbrales compra; portales L3 + prestación L1→L2". Versão l.124: "umbrales compra sin sobrepromesa; portal transparencia".
- **Falta para cumprido** (para GA):
  1. Dictamen de asesor externo sobre UM_MENOR (< 3.000.000 COP) e UM_LICITACION (≥ 15.000.000 COP).
  2. Dictamen sobre copy do portal de transparência.
  3. Piloto banco M32↔M35 (acta; banco não nomeado).
  4. API `accountability` (hoje não encontrado no repo; só fixture de leitura).
- **Decisão CEO necessária**: **sim**. Pergunta exata: "Confirmar que `doc cumplido` não libera GA de M32 sem dictamen externo sobre umbrais e copy, e aprovar o nome do estado como `doc cumplido (sem GO de GA)`?"
- **Ação externa**: asesor externo emite dictamen (responsável: Legal); banco para piloto (responsável: CFO).
- **Pronto para desenvolver quando liberado**:
  - Aceitação: (a) umbrais em configuração, não constante; (b) teste de fronteira: 2.999.999 → menor; 3.000.000 → regra padrão; 14.999.999 → regra padrão; 15.000.000 → licitação; (c) portal L3 publica só itens aprovados; (d) prestação L1→L2 gera registro com data.
  - Testes: fronteiras de umbrais; publicação só após aprovação; prestação com data.
  - ADR: **não existe ADR de accountability**. Criar após dictamen. Não criar agora.
- **Riscos abertos**:
  1. Umbrais sem dictamen podem ser publicados errados.
  2. Copy do portal sem revisão externa pode gerar obrigação não intencional.
  3. Piloto sem banco nomeado: data de GA sem base.

## Backlog de desenvolvimento preparado

IDs `FIN-<n>`. Itens de documento não exigem código. Itens de código ficam pendentes de liberação do CEO (só E0 é permitida; épica de cada item indicada). Nenhum item contém código.

| ID | Gate | Entregável | Dependência | Épica |
| --- | --- | --- | --- | --- |
| FIN-1 | G-PAY, G-FISC, G-MIGRATION-ADMIN, G-CAMBIO-VINCULOS, G-ACCOUNTABILITY | Consolidar linha canônica única por gate em `critico-consolidado.md`; remover cópias ou marcar como histórico | Decisão [CEO] sobre estado canônico | Doc (sem épica) |
| FIN-2 | G-PAY | Spec de persistência de webhook Wompi antes de 200 (`payment_webhook_events`, `unique(provider, provider_event_id)`) | ADR-002 | Spec agora; código: E0 se [CEO] autorizar |
| FIN-3 | G-PAY | Spec de testes de idempotência e falha de banco no webhook | FIN-2 | Spec agora; código: E0 |
| FIN-4 | G-PAY | Spec de `WOMPI_ENV` obrigatório em produção (sem fallback para sandbox) | ADR-002 | Spec agora; código: E0 |
| FIN-5 | G-PAY | Spec de `PaymentIntent` e `PaymentSettlement` (modelo de dados e estados) | FIN-2 | E4 (pagos) |
| FIN-6 | G-PAY | Contrato Wompi e KYC do piloto com NIT da copropiedade | [EXTERNO] Wompi; decisão [CEO] de D1 | Externo (sem épica) |
| FIN-7 | G-PAY | Dossiê de recibo interno separado de FE (critério l.32) | FIN-5 | E4 |
| FIN-8 | G-FISC | Nomear PT-A e PT-B; enviar RFP conforme `template-rfp-pt-dian.md` (R1–R9) | Decisão [CEO]; prazo D2 | Externo (sem épica) |
| FIN-9 | G-FISC | Spec de numeração de FE isolada por `coproperty_id`, com bloqueio de produção por flag | ADR-003 | E4 |
| FIN-10 | G-FISC | Spec de reversão com nota crédito DIAN | ADR-002, ADR-003 | E4 |
| FIN-11 | G-FISC | Fechar `acta-milestone-g-fisc.md` (H3–H6 em forma única; assinaturas) | FIN-8 | Doc (sem épica) |
| FIN-12 | G-FISC | Spec de RADIAN recepção (GAP-12) como roadmap pós-E4 | `dian-radian-recepcion-fe.md` | Pós-E4 (doc) |
| FIN-13 | G-MIGRATION-ADMIN | Fechar `acta-tipo-traspaso-administradora.md` com parecer externo | [EXTERNO] Legal | Externo (sem épica) |
| FIN-14 | G-MIGRATION-ADMIN | Spec de máquina de estados M31 (`BLOCKED_CONSENT` → `ACTIVE`, incluindo `DISPUTE` e rollback) | modulo-cambio-administradora.md | M31 (spec) |
| FIN-15 | G-MIGRATION-ADMIN | Spec de tabela de consentimento tripartito e histórico de administradora | FIN-14 | M31 (spec) |
| FIN-16 | G-MIGRATION-ADMIN | Spec de teste: troca de `management_company_id` só com consentimento arquivado; rollback | FIN-14, FIN-15 | M31 (código: após liberação) |
| FIN-17 | G-CAMBIO-VINCULOS | Revisão de D1–D5 e mudança de status após parecer externo | [EXTERNO] Legal; [CEO] status | Antes de E1 (doc) |
| FIN-18 | G-CAMBIO-VINCULOS | Spec de inventário de vínculos e ownership por entidade | FIN-17 | E1 (spec) |
| FIN-19 | G-CAMBIO-VINCULOS | Spec de revogação ≤ 1 h com medição | FIN-18 | E1 (spec) |
| FIN-20 | G-ACCOUNTABILITY | Dictamen externo sobre UM_MENOR e UM_LICITACION e sobre copy do portal | [EXTERNO] Legal | GA M32 (externo) |
| FIN-21 | G-ACCOUNTABILITY | Spec de umbrais como configuração e testes de fronteira (2.999.999 / 3.000.000 / 14.999.999 / 15.000.000) | FIN-20 | GA M32 (spec) |
| FIN-22 | G-ACCOUNTABILITY | Nomear banco e contrato do piloto M32↔M35 | [EXTERNO] CFO | GA M32 (externo) |
| FIN-23 | Transversal | Consolidar checklist Wompi em um só arquivo (`docs/programa/` ou `docs/integrations/`) | Decisão de Main | Doc (sem épica) |
| FIN-24 | G-PAY | Remover fixture de `month-close` (`modules/finance/handlers.ts:31–48`) ao ligar dados reais | FIN-5 | E4 (código: após liberação) |

## Pendências para o CEO

1. **Estado canônico dos 5 gates** (tabela deste dossiê): confirmar e autorizar o CCO a remover as cópias de `critico-consolidado.md`.
2. **Titular Wompi em L1 e M31**: confirmar que D1 (NIT da copropiedade) prevalece sobre "cuenta administradora" (`modulo-cambio-administradora.md:306`).
3. **Correção do webhook Wompi**: autorizar código em E0 para persistir antes de responder 200 (`wompi-routes.ts:137–149`; ya persiste desde LF-41).
4. **PT-A e PT-B e data do RFP** (D2, ≤ 30 dias).
5. **Status de `modulo-cambio-contador-abogado.md`** após parecer externo sobre D1–D5.
6. **Significado de `doc cumplido`** para G-ACCOUNTABILITY: confirmar que não libera GA sem dictamen externo.

Não resolvido neste dossiê: parecer jurídico (asesor externo), nomes de PT e banco, contrato Wompi, prazos legais. Nenhum deles foi inventado.
