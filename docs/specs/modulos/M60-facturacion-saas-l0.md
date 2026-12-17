---
modulo: M60
estado: parcial
completude: 55
dono: ARQ
prioridade: P1
---

# M60 Facturación y finanzas SaaS (L0): especificação técnica

> **Estado auditado (2026-12-12):** `parcial` · 55% · P1 · dono ARQ — [índice único de módulos](../../modulos/README.md). Invoice/line/credit_note (0039) FORCE RLS; preços placeholder no código; sem tela finance nem cobrança real. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Não há tabela de assinatura nem de fatura SaaS no repo.
Status de preparação: `bloqueado` (G-PLATFORM-ADMIN; G-TENANT para agregados; decisões D-1 a D-6).
Jurisdição: `CO` (DIAN, faturação eletrônica; COP). Contexto: plataforma.

## 1. Escopo

Entra: assinatura e licenças dos clientes GestiaPH (administradora e copropiedad autogestionada), faturação mensal ou anual, emissão de fatura eletrônica da própria GestiaPH, cobrança da assinatura, conciliação de pagamentos de licença, MRR e receita, notas de crédito, revenue share de Ads (M29) em agregado.
Não entra: cota de residente e cartera do conjunto (M8, contexto copropiedad); pagamento de residente (M9); faturação de honorários da administradora ao conjunto (M35, contexto administradora); tesouraria L0 (M35).
Público: `platform_finance` (escrita), `platform_operator` (leitura), `platform_compliance` (leitura de documentos fiscais).
Épica: E4 ext.

## 2. Bloqueios

| Gate | Estado | Efeito |
| --- | --- | --- |
| G-PLATFORM-ADMIN | `abierto` | Papel `platform_finance` ainda não validado. |
| G-TENANT | `en progreso` | Agregados por cliente dependem de RLS validada. |
| G-FISCAL-PT | `[PENDENTE-ASESOR]` | Enquadramento final da FE da GestiaPH. |

## 3. Atores, permissões e matriz de partes

| Ação | platform_finance | platform_operator | platform_compliance | Cliente |
| --- | --- | --- | --- | --- |
| Ver fatura e MRR | ✔ | ✔ (leitura) | ✔ | ✔ própria conta (fatura da assinatura) |
| Emitir fatura | ✔ | ✖ | ✖ | ✖ |
| Nota de crédito | ✔ com dupla aprovação | ✖ | ✔ aprova | ✖ |
| Ver documentos fiscais | ✔ | ✖ | ✔ | ✔ própria conta |
| Ver dado de pagamento de residente | ✖ | ✖ | ✖ | ✖ (fora do L0) |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| platform_finance | cobrar a assinatura | emitir fatura; nota de crédito com dupla aprovação | fatura imutável (RN-1), idempotência por período (RN-3) | faturas, MRR, documentos fiscais | emitir, creditar | — | — |
| platform_operator | operar o SaaS | leitura de fatura e MRR | não emitir | fatura e MRR | — | — | — |
| platform_compliance | conformidade fiscal | aprovar nota de crédito; ler documentos | não emitir | documentos fiscais | aprova crédito | — | apontar irregularidade |
| Administradora cliente | previsibilidade de custo | ver fatura da própria conta | pagar a assinatura | própria fatura | — | assinatura GestiaPH | via SAC/contrato |
| Conjunto autogestionado | idem | idem | idem | própria fatura | — | assinatura GestiaPH | via SAC/contrato |
| Residente | cota justa | pagamento de cota fora do L0 (RN-4, D20) | pagar cota ao conjunto | nada do L0 | — | cota ao conjunto, nunca ao L0 | via SAC/PQRS |
| DIAN/PT | fatura eletrônica válida | — | — | documentos fiscais emitidos | — | — | rejeição fiscal |
| Plataforma (GestiaPH) | receita recorrente | — | MRR honesto, sem dupla cobrança | receita e MRR | preço do plano | custo fiscal/PT | — |

## 4. Histórias e regras de negócio

- US-1: Como financeiro, quero emitir a fatura mensal de cada cliente, para cobrar a assinatura.
- US-2: Como financeiro, quero ver MRR por plano e por país, para decidir.
- M60-R001 (RN-1): Fatura emitida é imutável; correção é nota de crédito mais nova fatura. Uma fatura pode receber várias notas de crédito parciais; a soma delas nunca passa do total da fatura (trigger `platform_credit_note_total_guard`, #400).
- M60-R002 (RN-2): Cada fatura carrega `country_code` e moeda (COP nesta fase).
- M60-R003 (RN-3): Cobrança de licença usa `Idempotency-Key` por período.
- M60-R004 (RN-4): O L0 não recebe pagamento de residente: pagamentos de cota ficam no contexto copropiedad (D-E11).
- M60-R005 (RN-5) (caller FE, #297): emitir fatura SaaS cria, na mesma transação, o documento FE da plataforma em `platform_fiscal_document` via o adaptador de M13 (`billing-fiscal.ts`). Sem configuração do emissor (env `GESTIAPH_FE_*`: NIT, nombre legal, prefijo/rango DIAN, medio de pago) ou sem documento fiscal do cliente (`platform_client_account.tax_id_type/tax_id`), o documento nasce `pendente_configuracao` com `reason` estável — nunca inventa NIT, resolução ou documento do cliente, e nunca marca como faturada sem registro do portal DIAN (RN-5/RN-6 de M13). A nota de crédito cria seu documento FE `nota_credito`: reversão total (crédito igual ao total da fatura) tem base e IVA exatos da fatura original e referencia o FE original quando este está `registrada`; crédito parcial fica `pendente_configuracao` (`partial_credit_tax_split_pending`) até o contador definir a regra de rateio do IVA — não se inventa rateio.

## 5. Modelo de dados

| Tabela | Colunas principais | Tenant | PII | Notas |
| --- | --- | --- | --- | --- |
| `platform_subscription` | id, account_id, plan_code, period, status, starts_at, ends_at | `platform_id` | não | FK `platform_client_account` (M59) |
| `platform_invoice` | id, account_id, number, period, subtotal_minor, tax_minor, total_minor, currency, country_code, status, issued_at, fe_cufe | `platform_id` | não | imutável após emissão; valores `bigint` em unidade menor (#295) |
| `platform_invoice_line` | id, invoice_id, description, amount_minor | `platform_id` | não | |
| `platform_payment` | id, invoice_id, provider_ref, amount_minor, status, received_at | `platform_id` | não | `provider_ref` sem dado de cartão |
| `platform_credit_note` | id, invoice_id, amount_minor, reason, approved_by | `platform_id` | não | dupla aprovação; várias notas por fatura, soma ≤ total (#400) |
| `platform_fiscal_document` | id, invoice_id, credit_note_id, document_type (`factura`/`nota_credito`), state (`pendente_configuracao`/`a_emitir`/`registrada`/`faturada`/`anulada`), reason, pre_invoice (jsonb), emission_record (jsonb), created_by | `platform_id` | não (documento fiscal do cliente só como dado do adquirente DIAN) | ledger FE da plataforma (#297, migration 0140); uma `factura` por fatura e uma `nota_credito` por nota; guard de transições pendente→a_emitir→registrada |

Índices: `unique(account_id, period)` em `platform_subscription`; `unique(number)` em `platform_invoice`.

## 6. API

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/platform/finance/invoices` | finanças, operador, compliance | filtros | lista | 403 |
| POST | `/v1/platform/finance/invoices` | finanças | `account_id`, `period` | fatura | 409 (período já faturado) |
| POST | `/v1/platform/finance/credit-notes` | finanças | `invoice_id`, `reason`, `amount_minor` (opcional: saldo restante) | nota | 409, 422 |
| GET | `/v1/platform/finance/fe-documents?invoice_id=` | finanças, operador, compliance | `invoice_id` (obrigatório) | documentos FE da fatura (`factura` + `nota_credito`) com estado, pré-fatura e registro | 400, 403 |
| POST | `/v1/platform/finance/fe-documents/:id/register` | finanças | `{prefix, consecutive, cufe, xmlSha256, pdfSha256, issuedOn}` do portal DIAN | documento `registrada` | 404, 409 (estado/consumido/config), 422 |
| GET | `/v1/platform/finance/mrr` | finanças, operador | `period` | agregado | 403 |

`Idempotency-Key` obrigatório em POST de fatura e nota de crédito.

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload | Entrega |
| --- | --- | --- | --- | --- |
| `platform.invoice.issued` | M60 | M59 (estado de cobrança), e-mail ao cliente | invoice_id, account_id, total | outbox |
| `platform.payment.received` | M60 | M59, M63 | invoice_id, status | outbox |

## 8. Requisitos não funcionais

Auditoria de toda emissão e nota (M34). Retenção de documentos fiscais conforme Código de Comércio, art. 28 (`[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`). Fuso `America/Bogota`. Valores em unidade menor inteira (`amount_minor`, `bigint`; helper `packages/contracts/src/money.ts`). Textos ao cliente em es-CO.

## 9. Estado real no repo

Faturamento L0 real em `apps/api/src/modules/platform/billing.ts` (emitir, listar, nota de crédito, MRR) com valores `bigint` em unidade menor (#295). O caller de produção do FE existe (#297): `handleIssueInvoice`/`handleCreditNote` criam o `platform_fiscal_document` na mesma transação via `billing-fiscal-queue.ts`, que monta a pré-fatura com `platformInvoiceToPreInvoice` quando há configuração do emissor (env `GESTIAPH_FE_*`) e documento fiscal do cliente (`platform_client_account.tax_id*`); sem isso o documento fica `pendente_configuracao` com motivo estável, observável em `GET /v1/platform/finance/fe-documents`. O registro do retorno do portal DIAN (`POST .../fe-documents/:id/register`) valida faixa e não-reuso pelo mesmo port de M13. Arredondamento do IVA: half-up em unidade menor (decisão P27 provisória até validação do contador), aplicado igual em `billing.ts` e em `manual-dian.ts` para o adaptador nunca divergir do billing. Pendente externo e explícito: NIT/resolução/habilitação DIAN da GestiaPH, documento fiscal do cliente no cadastro (onboarding ainda não o coleta), rateio de IVA do crédito parcial, dupla aprovação da nota (D-3) e retenções — ver `docs/engineering/integracion-wompi.md`. O split de receita própria segue em `apps/api/src/modules/pagos/domain/platform-split.ts`, só em sandbox.

## 10. Testes

- T-1 (RN-1): alterar fatura emitida falha com 409.
- T-2 (RN-3): repetir POST com a mesma `Idempotency-Key` não emite segunda fatura.
- T-3 (RN-4): payload de pagamento de residente é rejeitado pela API L0.
- T-4 (permissão): `platform_operator` tentando emitir recebe 403.
- T-5 (valor): soma de linhas diferente do total falha (valor monetário).

## 11. Debate e decisões

Debate simulado com a equipe completa (não são decisões do CEO). CFO: emissão mensal automática com aprovação; Legal: FE e prazo de guarda `[PENDENTE-ASESOR]`; CTO: idempotência obrigatória; Crítico: receita por cliente vazar para o cliente errado.

| D-n | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Assinatura e fatura no contexto plataforma, sem dado de residente | D-E9, D-E11 | aceita (CEO delegado) |
| D-2 | Fatura imutável; correção por nota de crédito | RN-1 | aceita (CEO delegado) |
| D-3 | Idempotência obrigatória em escrita financeira | RN-3; política do programa | aceita (CEO delegado) |
| D-4 | Enquadramento da FE da GestiaPH | DIAN | pendente asesor `[PENDENTE-ASESOR]` |
| D-5 | Primeiro ciclo emitido manualmente com revisão; a partir do segundo, emissão automática | Debate CFO | aceita (CEO, 2026-12-10) |
| D-6 | Revenue share de Ads (M29) fica em M35; M60 cobre só a assinatura SaaS | M29, M35 | aceita (CEO, 2026-12-10) |

C-1 (Crítico): fatura de um cliente aparecer no painel de outro. Resposta: a fatura é consultada por `account_id` e o teste T-4 e um teste de isolamento por conta cobrem.

## 12. Perguntas abertas

- A GestiaPH emite FE por cada assinatura ou por lote mensal? Dono: asesor `[PENDENTE-ASESOR]`.
- Qual o período de faturação padrão (mensal ou anual) por plano? Dono: CEO.

## 13. Riscos e dependências

1. Enquadramento fiscal indefinido (mitigação: emissão bloqueada até D-4).
2. Dependência de M59 (conta cliente).
3. Divergência entre pagamento e licença; mitigação: conciliação diária.

## 14. Fora de escopo

- Cota e cartera do conjunto: M8 (contexto copropiedad).
- Pagamento de residente: M9.
- Honorários da administradora: M35.
- Tesouraria L0: M35.

## 15. Backlog

| ID | Item | Épica | Dependência |
| --- | --- | --- | --- |
| M60-1 | Tabelas de assinatura, fatura e linha | E4 ext. | M59-1 |
| M60-2 | Emissão com idempotência e imutabilidade | E4 ext. | M60-1, D-4 |
| M60-3 | Nota de crédito com dupla aprovação | E4 ext. | M60-2 |
| M60-4 | MRR agregado | E4 ext. | G-TENANT |

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-1:** `platform_finance` emite a fatura mensal da assinatura por cliente/período com linhas, subtotal, imposto e total em unidade menor inteira (`bigint`, `amount_minor`); período já faturado retorna 409 e a emissão publica `platform.invoice.issued` via outbox. Valor acima de 2^31 é aceito (#295).
- [ ] **RN-1 (T-1):** fatura emitida é imutável — alterar retorna 409; correção é nota de crédito com dupla aprovação (`platform_finance` emite, `platform_compliance` aprova) mais nova fatura, nunca edição da original. Nota parcial não bloqueia outra nota da mesma fatura; a soma acima do total é recusada (trigger, #400).
- [ ] **RN-2 (T-5):** cada fatura carrega `country_code` e moeda do pacote (COP nesta fase), soma das linhas igual ao total (divergência é rejeitada) e documento fiscal/`fe_cufe` quando aplicável, com retenção conforme a regra fiscal vigente.
- [ ] **RN-3 (T-2):** POST de fatura e de nota de crédito exigem `Idempotency-Key` por período; repetir a mesma chave não emite segunda fatura nem segundo crédito.
- [ ] **RN-5/FE (#297):** emitir fatura cria o documento FE na mesma transação (`a_emitir` com pré-fatura do emissor plataforma quando há config+documento do cliente; `pendente_configuracao` com motivo quando falta); nota de crédito de reversão total cria `nota_credito` referenciando o FE original `registrada`; crédito parcial fica pendente do rateio de IVA do contador; registrar consecutivo consumido ou fora da faixa é recusado (409/422). Emissão real na DIAN segue bloqueada até NIT/resolução/habilitação externos.
- [ ] **US-2:** MRR por plano e por país é agregado honesto das assinaturas ativas do período, sem dupla cobrança nem fatura de cliente em `provisioning`/suspenso fora da regra de M59/M62.
- [ ] **Cross-role (T-4):** só `platform_finance` emite; `platform_operator` lê fatura/MRR mas recebe 403 ao emitir; `platform_compliance` lê documentos e aprova crédito sem emitir; cliente (administradora/conjunto autogestionado) vê só a fatura e os documentos da própria conta.
- [ ] **RLS regra C:** tabelas `platform_subscription`/`platform_invoice`/`platform_payment`/`platform_credit_note` nascem com `ENABLE` + `FORCE ROW LEVEL SECURITY` e policy `TO gestiaph_app` (nunca `TO public`) no escopo `platform_id`; fatura de um cliente nunca aparece para outro e `provider_ref` não carrega dado de cartão.
- [ ] **Seed demo es-CO:** clientes fictícios colombianos com assinatura ativa, fatura emitida em COP com linhas e imposto, nota de crédito aprovada em dupla e pagamento registrado, usuários `platform_finance`/`platform_operator`/`platform_compliance` e textos ao cliente em es-CO.
- [ ] **Verificação D20 (RN-4/T-3):** o L0 cobra só a assinatura GestiaPH da administradora/conjunto; pagamento de cota de residente é rejeitado pela API L0 e fica no contexto da copropiedad (M8/M9) — residente nunca paga ao L0 nem tem dado de pagamento exposto aqui.
