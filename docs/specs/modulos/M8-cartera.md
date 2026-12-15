---
modulo: M8
estado: dominio
completude: 18
dono: SD
prioridade: P0
---

# M8 Cartera: especificação técnica

> **Estado auditado (2026-12-12):** `dominio` · 18% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Domínio puro testado (aging, alocação, mora, dunning); zero tabela/rota/tela/seed próprios. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `parcial` (atualização 2026-12-14, #293/#298: domínio + persistência base de cartera + liquidação Wompi + estado de conta; ainda sem cargo pela API, reversão nem acordos). O parágrafo abaixo é o registro da revisão anterior.
Status de preparação: `bloqueado` (decisões pendentes: D-1 (CEO + contador) e D-2 (CEO + asesor); gates abaixo).
Jurisdição aplicável: `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1) (D-9); ver Requisitos não funcionais, seção "Jurisdição (multi-país)".

Única evidência de implementação relacionada: o webhook Wompi (M9) valida checksum e persiste idempotente em `wompi_webhook_events` (`apps/api/src/payments/wompi-routes.ts`, LF-41); falta mapeo a cartera/PaymentIntent. A rota de webhook é `POST /v1/webhooks/wompi` (`apps/api/src/app.ts:185`). O stub `apps/api/src/integrations/openbot/tools.ts:33-37` devolve `delinquent_units: 0` fixo e `note_es_co: "Stub E5: cartera M8 pendiente."`: é fixture, não produto.

## 1. Escopo

Entra: cargos por unidad (cuota de administración y extraordinarias aprobadas), estado de cuenta por unidad y por residente, aplicación de pagos a cargos (`LedgerAllocation`), aging y clasificación de mora, acuerdos de pago y pagos parciales, consolidado por copropiedad para la administradora.

Não entra (módulo dono ou §14): cobranza judicial (M22); cobranza automática sin política aprobada (RN-5, D-2, G-LEGAL-COBRANZA); factura electrónica DIAN y asiento contable (M13). Scoring externo e reporte a centrales de riesgo: §14.

Fonte de escopo: `docs/product/modulo-pagos-residente.md:11-14,78-82` (conceptos y entidades), `docs/product/modulo-dashboard-asesoria-juridica-cobranza.md:136-153` (embudo y transiciones).

Épica: E3. Sequência de entrega: P1 lectura + pagos aplicados; P2 acuerdos y pagos parciales (`modulo-pagos-residente.md:124-125`). As duas etapas estão em escopo.

## 2. Bloqueios

| Gate | Estado | Efeito em M8 | Evidência |
| --- | --- | --- | --- |
| G-TENANT | `en progreso` | Sem RLS real por `coproperty_id`; bloqueia E3 (NO-GO) | `docs/programa/critico-consolidado.md:21` |
| G-PAY | `en progreso` | Sem contrato/KYC piloto Wompi; pagos reales bloqueados | `critico-consolidado.md:32` |
| G-LEGAL-COBRANZA | `en progreso` | Estados de mora/acuerdo/prejurídico e honorarios sem texto aprobado | `critico-consolidado.md:44`; `docs/product/modulo-dashboard-asesoria-juridica-cobranza.md:194-195` |

Liberação: nenhuma linha de código de cartera de produção antes de G-TENANT e G-PAY. Desenvolvimento em ambiente de teste com dados sintéticos pode começar após D-1 e D-2 fechadas.

## 3. Atores, permissões e matriz de partes

| Ação | Residente | Admin PH | Contador | Consejo (`tesorero_consejo`) | Administradora (empresa) |
| --- | --- | --- | --- | --- | --- |
| Ver estado de cuenta propio (unidad propia) | ✔ | ✖ | ✖ | ✖ | ✖ |
| Ver estado de cuenta de la copropiedad | ✖ | ✔ | ✔ | ✔ (lectura) | ✔ (consolidado) |
| Crear/editar cargo | ✖ | ✔ | ✖ | ✖ | ✖ |
| Aplicar pago manual | ✖ | ✔ | ✔ | ✖ | ✖ |
| Reverso de aplicación (motivo obligatorio) | ✖ | ✖ | ✔ | ✖ | ✖ |
| Crear acuerdo de pago (P2) | ✖ | ✔ | ✖ | ✖ | ✖ |
| Aceptar acuerdo (P2) | ✔ (propia unidad) | ✖ | ✖ | ✖ | ✖ |

Fonte: `docs/product/modulo-pagos-residente.md:88` (reverso solo contador), `:95-97` (admin, administradora). Papel `tesorero_consejo` existe em `apps/api/src/auth/roles.ts:13`. RBAC de cartera não está implementado; o único controle real é `requireTenantContext` (`apps/api/src/modules/finance/handlers.ts`).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | estado de conta claro | ver própria unidad, aceitar acordo de pago | pagar cota por coeficiente (Ley 675) | próprio estado de conta | aceitar acordo | cota fixa/variable do condomínio (D20) | PQRS/SAC sobre cargo/mora |
| Admin_ph | cartera cobrável | criar/editar cargo, aplicar pago, acordo | cargo só aprovado; cobrança com política e Ley 2300 (RN-5) | cartera do conjunto | cargos e acordos | — | — |
| Contador | aplicação correta | aplicar pago, reverso com motivo | reverso só contador, auditado | cartera do conjunto | reverso | — | apontar cargo indevido |
| Consejo (tesorero) | fiscalização da mora | leitura da cartera | não criar cargo nem aplicar pago | cartera e aging | — | — | apontar divergência |
| Administradora | consolidado da carteira | consolidado por copropiedad | não expor unidade a outro conjunto | consolidado | política de cobrança com consejo | assinatura (M60) | via SAC/contrato |
| Asamblea | extraordinária legítima | aprovar cota extraordinária | acta registrada (M10) | orçamento aprovado | cota extraordinária | — | — |
| Abogado de cobrança (M22) | recuperação judicial | expediente do caso asignado | devido processo; honorários fora do app (D20) | caso asignado | estratégia jurídica | — | — |
| Plataforma (GestiaPH) | ledger íntegro, sem scoring externo | — | aging sem reporte a centrales (§14) | métricas sem PII | — | custo da operação | — |

## 4. Histórias e regras de negócio

- US-1: como residente, quiero ver mi estado de cuenta, para saber qué debo y desde qué periodo.
- US-2: como admin PH, quiero que un pago aprobado se aplique a los cargos correctos, para que la cartera refleje el recaudo.
- US-3: como contador, quiero revertir una aplicación con motivo, para corregir errores con trazabilidad.
- US-4: como administradora, quiero ver mora consolidada por copropiedad, para gestionar varias copropiedades.
- US-5 (P2): como residente, quiero aceptar un acuerdo de pago en la app, para regularizar mi mora en cuotas.

- RN-1: un `transaction.id` de Wompi se aplica como máximo una vez. Fuente: `docs/engineering/integracion-wompi.md` (Idempotencia).
- RN-2: solo transacciones con `APPROVED` generan `LedgerAllocation`; `DECLINED`, `VOIDED` y `ERROR` actualizan el `PaymentIntent` pero no reducen saldo. Fuente: `integracion-wompi.md` (estados finales).
- RN-3: todo reverso exige motivo no vacío y registra usuario y fecha. Fuente: `modulo-pagos-residente.md:88`.
- RN-4: orden de aplicación de pagos a cargos: **una sola regla**, la de D-1: el pago se aplica solo al cargo indicado explícitamente por `charge_id` (o a la lista explícita, en su orden), sin imputación automática por antigüedad ni por prioridad. `allocatePayment` no reordena; la vista de cartera puede ordenar por antigüedad con `compareChargesByDueDate` solo para mostrar. La parte contable/legal sigue pendiente del contador (PA-102).
- RN-5: clasificación de mora por días de vencimiento: **pendiente, ver D-2**.
- RN-6: un acuerdo vigente cambia el estado de la unidad a `acuerdo` mientras cumple; incumplimiento lleva a `prejuridico` solo con política aprobada. Fuente: `modulo-dashboard-asesoria-juridica-cobranza.md:147-153`. Autorización de prejurídico y judicial `[PENDENTE-ASESOR]`.
- RN-7: contacto de cobranza respeta franjas horarias de Ley 2300/2023 (regra de CO, em `jurisdiction_rule`). Valores en el doc de producto (`modulo-dashboard-asesoria-juridica-cobranza.md:185`) no son validez jurídica: `[PENDENTE-ASESOR]`. A janela é definida só no M54 (`collection_contact_rules`, RN-2 — dono único RF-121); o M8 apenas a referencia.
- RN-8: honorarios por caso (`fee_per_collection_case`) con tope y acta: `[PENDENTE-ASESOR]` (G-LEGAL-COBRANZA).
- RN-9: los montos se guardan en centavos de la moneda de la jurisdicción (CO: COP) como entero (`bigint`), igual que Wompi (`integracion-wompi.md`, paso 2). Sin `float`. Nombre único de columna y campo: `amount_minor`; el helper compartido es `packages/contracts/src/money.ts` (#294).
- RN-10: receita extra do conjunto (locação, concessões, antenas/energia/telecom e afins) vai 100% líquida ao Fondo de inversión y mejoras (FINV), separado do fundo legal de imprevistos (≥1%); split só com ata de assembleia; nunca imprevistos/operativo por padrão e não reduz a cuota direto — só via presupuesto aprovado; multas/juros ficam fora do orçamento de receita extra (D24, 2026-12-13; destino registrado em M45, lançamento em M13). M8 não compensa receita extra contra cargos da unidad.
- RN-11: juros de mora = 1,5 × `interés bancario corriente` certificado (Ley 675 art. 30), nunca acima da usura certificada pela Superfinanciera. A taxa e o teto vêm da linha `jurisdiction_rule` `interest.late` (`annualRateBps`, `usuryAnnualRateBps`, `source_ref`, `valid_from`); sem taxa certificada o cálculo falha com código estável, nunca usa default. A função pura é `apps/api/src/modules/cartera/domain/late-interest.ts` (#298). [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]

## 5. Modelo de dados

Nenhuma tabela de cartera existe. `apps/api/src/db/schema.ts` tem `managementCompanies` (L11), `coproperties` (L29), `memberships` (L50). As migrations existentes (`apps/api/db/migrations/0000_better_auth_core.sql`, `0001_tenant_rls.sql`) não criam tabelas de cobrança.

Tabelas planejadas (proposta de engenharia, `D-7`):

| Tabela | Colunas principais | Tenant | Índice / unicidade |
| --- | --- | --- | --- |
| `billing_charges` | `id`, `coproperty_id`, `country_code`, `unit_id`, `period` (date, primeiro dia do mês), `concept`, `amount_minor` bigint > 0, `fund_kind` (vocabulário único: `operativo`, `imprevistos`, `extraordinario`, `inversion`, `estabilizacion`), `due_date`, `status` (`open`, `settled`, `void`), `created_by`, `created_at` | `coproperty_id` | `(coproperty_id, unit_id, period, concept)` único; índice `(coproperty_id, status, due_date)`; índice `(coproperty_id, fund_kind)` |
| `payment_intents` | Definida em M9. M8 só lê: `id`, `country_code`, `wompi_transaction_id` (único), `status`, `amount_minor`, `coproperty_id`, `unit_id` | `coproperty_id` | `wompi_transaction_id` único (RN-1) |
| `ledger_allocations` | `id`, `coproperty_id`, `country_code`, `charge_id`, `payment_intent_id` nulo, `amount_minor` bigint, `fund_kind` (snapshot do cargo), `kind` (`payment`, `reversal`), `reversal_of` nulo, `reason` nulo (obrigatório se `reversal`), `created_by`, `created_at` | `coproperty_id` | índice `(charge_id)`; `reversal_of` único; check `kind='reversal' ⇒ reason <> ''` |
| `payment_agreements` (P2) | `id`, `coproperty_id`, `country_code`, `unit_id`, `total_minor`, `installments`, `status` (`proposed`, `active`, `breached`, `closed`), `accepted_by`, `accepted_at` | `coproperty_id` | índice `(unit_id, status)` |

Convenção monetária (CEO, 2026-12-10): todo valor é inteiro em unidade menor (`amount_minor`, `bigint`) com a moeda da jurisdição; nunca `float`, nunca `numeric` decimal. O helper compartilhado é `packages/contracts/src/money.ts`. O vocabulário de fundos é `packages/contracts/src/funds.ts` (`FUND_KIND`): M8, M45 e M13 usam os mesmos valores, sem enum local. `fund_kind` no cargo é o destino do capital; a alocação grava o snapshot para que uma mudança posterior de regra não reescreva o histórico (#299).

`AccountStatement` é leitura derivada (view ou consulta), não tabela no P1. Decisão de materializar fica para D-8.

Chave de tenant: `coproperty_id` com RLS (G-TENANT). Sem RLS, nenhuma das tabelas acima pode ir a produção.

`country_code` (`char(2)`, ISO 3166-1 alpha-2, não nulo; `CO` hoje) nas quatro tabelas abaixo, por carregarem valor monetário e regra de jurisdição. A coluna `coproperties.country_code` é adição de M1-1 (`M1-directorio.md:70`).

Estados do aging (`status` derivado, não armazenado): `al_dia`, `mora_1_30`, `mora_31_60`, `mora_61_90`, `prejuridico`, `judicial`, `acuerdo` (ver D-2).

## 6. API e contratos

Nenhuma rota de cartera existe (`apps/api/src/app.ts`). `packages/contracts/src/finance.ts:3-9` só tem `monthCloseSchema`.

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/billing/my-account` | residente | `as_of?` | `{ units: [{ unit_id, as_of, balance_minor, aging_status, interest_status, charges[], allocations[] }] }` | 200 com lista vazia sem unidade; 401 sem sessão |
| GET | `/v1/billing/units/:unitId/statement` | residente (própria), admin, contador, consejo | `as_of?` | `{ unit_id, as_of, balance_minor, aging_status, interest_status, charges[], allocations[] }` | 403 unidad ajena; 404 unidad |
| GET | `/v1/billing/coproperties/:id/aging` | admin, contador, consejo, administradora | `as_of` (date) | lista por unidad con `aging_status`, `balance_minor`, `days_overdue` | 403 |
| POST | `/v1/billing/charges` | admin | `unit_id`, `period`, `concept`, `amount_minor`, `due_date` | 201 `charge` | 409 cargo duplicado; 422 monto ≤ 0 |
| POST | `/v1/billing/allocations` | admin, contador | `charge_id`, `payment_intent_id` ou `amount_minor` | 201 `allocation` | 409 `Idempotency-Key` repetida con cuerpo distinto; 422 excede saldo |
| POST | `/v1/billing/allocations/:id/reversal` | contador | `reason` (obrigatório) | 201 `allocation` reversa | 400 sin motivo (RN-3); 403 otro papel |
| POST | `/v1/webhooks/wompi` | Wompi (checksum) | evento Wompi | 200 | 403 checksum inválido (ya existe, `wompi-routes.ts:98-106`) |

Todas as escritas financeiras exigem `Idempotency-Key`. Formato de erro: `{ error: { code, message_es_co } }`; mensagens ao usuário em es-CO.

## 7. Integrações e eventos

- Entrada: webhook do adaptador Wompi (M9; Wompi é o primeiro `PaymentProvider`, ver [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) §1) cria ou atualiza `payment_intents` e chama a aplicação em `ledger_allocations` dentro de uma transação de banco. Hoje o `TODO(cartera)` em `wompi-routes.ts:108` marca o ponto.
- Entrada (M25, RF-122): consome `convivencia.charge.requested.v1` (produtor M25) **só** com `approval_acta_id` e cria um `billing_charge` de multa de convivencia para a unidad do sancionado (`amount_minor` do evento, idempotente por `charge_request_id`/`sanction_id` — D-12). Sem acta aprovada o M25 não emite o evento (M25 RN-1) e o M8 não cria cargo.
- Saída (planejada): `billing.charge.created`, `billing.allocation.created`, `billing.allocation.reversed`, `billing.statement.updated`. Entrega por outbox no mesmo banco (ADR-020: `docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md`). Sem evidência de emissão de evento no código.
- Dependência de M13 (contabilidade): o asiento contable da aplicación é consumidor de `billing.allocation.created`. Não implementado.
- Dependência de M6 (comunicações) para recordatorios de mora: depende de ADR-020 e de G-LEGAL-MKT para plantillas.

## 8. Requisitos não funcionais

- Idempotência: escrita de pagos por `transaction.id` (RN-1) e por `Idempotency-Key` (API).
- Consistência: aplicação de pagos e atualização de saldo na mesma transação; saldo nunca negativo sem cargo de crédito explícito (`[PENDENTE-ASESOR]` se houver saldo a favor).
- Retenção: registros de pagos e reversos conforme política de retenção por país: `[PENDENTE-ASESOR]` (Q-3; regra em `jurisdiction_rule`).
- Auditoria: toda aplicación e reverso com usuário, timestamp e motivo.
- Fuso: dado de jurisdição (CO = `America/Bogota`) para `due_date` e cálculo de días de mora.
- Locale: dado de jurisdição (CO = `es-CO`) para textos ao usuário.


### Jurisdição (multi-país)

Jurisdição aplicável: `CO`, implementação atual. Expansão para América Latina exceto Brasil (fora do sistema, D-O1) exige ADR própria e revisão de gates legais por país ([README](README.md), seção "Jurisdição (multi-país)").

- Específico da Colômbia, não reutilizável sem adaptação:
  - Ley 675 de 2001 (propiedad horizontal): cuotas de administración e extraordinarias aprobadas. Artigos e regra de cálculo: `[PENDENTE-ASESOR]` (Q-7).
  - Ley 2300 de 2023: franjas de contacto de cobranza (RN-7, Q-5). Os valores de `modulo-dashboard-asesoria-juridica-cobranza.md:185` não têm validez jurídica.
  - DIAN: factura electrónica e nota crédito, fora deste módulo (M13; `docs/architecture/adr/ADR-003-dian-strategy.md`).
  - COP como moeda (CO = `COP`); montos em centavos `bigint`.
  - `America/Bogota` para `due_date` e días de mora; `es-CO` para textos ao usuário.
  - Wompi em COP (PSE, CARD) como adaptador de CO.
  - Honorarios de cobranza e autorización judicial (Q-6): `[PENDENTE-ASESOR]`.
- Reaproveitável em outro país:
  - Modelo com `country_code`; máquina de estados de cargos, pagos e acuerdos.
  - Idempotência por `transaction.id` (RN-1) e `Idempotency-Key`; RLS por `coproperty_id`; RBAC; outbox; aging como read model.
  - Contrato de adaptador de pagamento `PaymentProvider` (`../../architecture/multi-pais-nucleo-y-adaptadores.md`, §1, item 2). M9 usa `PaymentGateway` (D-5 pendente): a escolha do nome fica com M9.
- Regra por país, não constante: faixas de mora (D-2), franjas de contacto (RN-7), prazo de retención (Q-3) e honorarios (RN-8) entram como linhas de `jurisdiction_rule` por `country_code`, com `source_ref`. Nenhum `if (country === 'CO')` no código deste módulo.
- Por país novo: PSP e adaptador, moeda ISO 4217, documento de cobrança, autoridade de proteção de dados, residência de dados e transferência internacional (`[PENDENTE-ASESOR]` por país). Expansão exige ADR própria.

## 9. Estado real no repo (evidência)

- Domínio puro em `apps/api/src/modules/cartera/domain/` (aging, alocação, mora com usura, dunning) com testes.
- Persistência base (#293): `billing_charge`, `payment_settlement` e `payment_allocation` em `apps/api/src/db/schema.ts` (migration 0135, ver `docs/engineering/banco-de-dados/fila-migrations.md`), RLS por `coproperty_id`.
- Liquidação Wompi: `apps/api/src/payments/settlement.ts` consome o evento assinado (referência embute a copropriedade), aplica a transação uma única vez (`wompi_transaction_id` único) e emite `finance.payment.confirmed.v1` no event store.
- Rotas: `GET /v1/billing/my-account` e `GET /v1/billing/units/:unitId/statement` (`apps/api/src/modules/cartera/handlers.ts`); `POST /v1/webhooks/wompi` segue em `apps/api/src/app.ts`.
- Mora (#298): `apps/api/src/modules/cartera/domain/late-interest.ts` lê `jurisdiction_rule` `interest.late` e nunca excede a usura; `apps/api/src/modules/cartera/service.ts` carrega a regra.
- `apps/api/src/modules/finance/handlers.ts`: `month-close` já responde checklist real (200) do período: `wompi_matched` pelos `payment_intents` persistidos; `bank_reconciled`/`ledger_closed` falsos até essas fontes existirem (#402). `apps/api/src/modules/finance/month-close.ts` é puro; `store.ts` lê sob RLS.
- `apps/api/src/modules/cartera/domain/cartera.ts`: `allocatePayment` aplica na ordem explícita informada (sem reordenar); `compareChargesByDueDate` é só exibição.
- A criar cargo pela API, reversão de alocação e acordos de pagamento ainda não existem (M8-1 em diante).

## 10. Testes

- T-1 (RN-1, US-2): um `transaction.id` aprovado cria uma `ledger_allocation` e reduz o saldo; o reenvio do mesmo `transaction.id` não cria segunda linha.
- T-2 (RN-2): transação `DECLINED` não altera saldo.
- T-3 (RN-3): reverso sem motivo retorna 400 e não cria linha.
- T-4 (isolamento, G-TENANT): residente da unidade A recebe 403/404 em `/v1/billing/units/<B>/statement`; consulta direta no banco com o contexto de outra copropiedad não retorna linhas.
- T-5 (RN-5): cuota vencida há 31 dias aparece no estado definido por D-2, não num estado genérico.
- T-6 (RN-6): acuerdo vigente mostra `acuerdo`; incumplimiento sem política aprovada não muda para `prejuridico`.
- T-7 (API): escrita financeira sem `Idempotency-Key` retorna 400.
- T-8 (RN-9): valor com decimal rejeitado na API; soma de cargos com centavos exata.
- T-9: nenhum valor de cartera de produção vem de fixture (`apps/api/src/integrations/openbot/tools.ts` não é fonte).

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Origem: `docs/programa/debates/debate-cfo.md`, `debate-coo.md`, `debate-integracoes.md`.

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 e D-2 neste debate. | Escolha pendente |
| CTO | Aplicação de pagos em transação de banco; idempotência por `transaction.id` e `Idempotency-Key`. | Sem RLS (G-TENANT) não entra em produção |
| SD | Contexto `cobranza` separado; M9 é upstream, M13 downstream; aging é read model. | Não misturar aging com ledger |
| SA | Webhook Wompi chama serviço de cartera; não escreve direto nas tabelas. | Caminho único de escrita por `coproperty_id` |
| DP | Strategy para classificação de aging; Command para aplicação; uma só regra compartilhada entre API e dashboard. | Duplicar regra de mora em dois lugares |
| CPO | P1: estado de cuenta e pagos aplicados. P2: acuerdos. Faixas de mora iguais às do dashboard. | Alinhar D-2 com o dashboard |
| CFO | Aplicação de pagos deve seguir a regra que o contador aprova; recibo Wompi não é factura DIAN. | D-1 depende de contador e revisor fiscal |
| COO | Reversos e cargos manuais com trilha de auditoría; operação diária do admin PH. | Motivo obrigatório (RN-3) |
| CMO | Sem promessa de recuperación; textos de mora em es-CO aprovados antes de publicar. | Copy de mora pendente de G-LEGAL-MKT |
| CHRO | Sem impacto direto de RH; papel contador precisa de provisionamento de acceso. | Nenhuma |
| CCO | Consolidado para administradora; honorarios de cobranza ficam fora deste módulo. | Comissão e honorarios pendentes de G-LEGAL-COBRANZA |
| CCS | Residente abre ticket de mora (M33) ligado à unidad; SAC não altera saldo. | Ticket não escreve em cartera |
| CSO | Dados de deuda são PII; acceso por papel; trilha; segredos Wompi fora de logs. | Retenção pendente (Q-3) |
| Legal | Sem parecer. Autorização judicial, honorarios, franjas de Ley 2300 e retención ficam `[PENDENTE-ASESOR]`. | Q-3 a Q-6 |
| Crítico | Aprovado com bloqueios: G-TENANT, G-PAY, G-LEGAL-COBRANZA. D-1 e D-2 são conflito real entre fontes. | C-1 a C-3 abaixo |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Orden de aplicación de pagos: antigüedad (este doc) vs mora → vigente → extraordinaria (`modulo-pagos-residente.md:82`). | conflito entre fontes | `decidida-provisória` [DECIDIDO-CEO 2026-12-11, revogável]: solo cargo explícito (`charge_id`), sin orden automática; parte contable/legal `pendente contador` (PA-102) |
| D-2 | Faixas de mora: M8 diz "31 días = mora"; dashboard usa 1–30 / 31–60 / 61–90. | conflito entre fontes | `pendente CEO` + asesor |
| D-3 | Pago parcial só em P2. | `modulo-pagos-residente.md:125` | `aceita` |
| D-4 | Idempotência por `transaction.id` único. | `integracion-wompi.md` | `aceita` |
| D-5 | Escrita financeira exige `Idempotency-Key`. | proposta CTO | `aceita` (engenharia) |
| D-6 | Reverso só para contador, com motivo. | `modulo-pagos-residente.md:88` | `aceita` |
| D-7 | Montos em centavos `bigint`; tablas propuestas acima. | proposta CTO, alinhada a Wompi | `aceita` (engenharia) |
| D-8 | `AccountStatement` como leitura derivada no P1. | proposta SD/SA | `aceita` (engenharia) |
| D-9 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou canal brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |
| D-10 | Scoring externo fora do sistema. | [INFERÊNCIA]: lista "Não entra" da versão anterior deste arquivo; sem fonte de decisão localizada | `pendente CEO` (+ asesor, Q-8) |
| D-11 | Reporte a centrales de riesgo fora do sistema. | [INFERÊNCIA]: lista "Não entra" da versão anterior; base legal em Q-8 | `pendente CEO` + asesor (Q-8, [PENDENTE-ASESOR]) |
| D-12 | Consumidor da multa de convivencia do M25: o **M8** consome `convivencia.charge.requested.v1` do M25 e cria o cargo (§7); a firma M36 é a do acta que autoriza, não um caminho paralelo de cobrança. Sem `approval_acta_id` não há evento nem cargo (M25 RN-1). | [M25-convivencia](./M25-convivencia.md) §7 (eventos) e RN-1 | `aceita` (reconciliação RF-122, 2026-12-14) |

Objeções do Crítico (C-n):
- C-1: pagar sem RLS (G-TENANT) expõe saldos entre copropiedades. Bloqueio de produção.
- C-2: aging sem regra aprobada gera cobros indebidos. D-2 e RN-5 pendientes; nenhuma mora sem regra.
- C-3: "acuerdo" sem texto legal valida compromisos sem respaldo. `[PENDENTE-ASESOR]` em RN-6 e RN-8.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- | --- |
| Q-1 | ¿La orden de aplicación de pagos es mora → vigente → extraordinaria, o antigüedad? (D-1) | CEO + contador |
| Q-2 | ¿Las faixas de mora son 1–30 / 31–60 / 61–90 / prejurídico / judicial? (D-2) | CEO + asesor legal |
| Q-3 | ¿Cuál es el plazo de retención de registros de pagos y reversos? | asesor legal |
| Q-4 | ¿Un saldo a favor se aplica a cargos futuros o se devuelve? | CEO + asesor legal |
| Q-5 | ¿Qué franjas horarias de contacto de cobranza aplican bajo Ley 2300/2023? | asesor legal |
| Q-6 | ¿Qué condiciones de autorización judicial y honorarios (`fee_per_collection_case`) son válidas? | asesor legal (G-LEGAL-COBRANZA) |
| Q-7 | ¿Qué artículos de la Ley 675 de 2001 rigen las cuotas de administración y extraordinarias (base, aprobación y regla de cálculo) para la cobranza de M8? | asesor legal |
| Q-8 | ¿Scoring externo y reporte a centrales de riesgo entran en el sistema? (D-10, D-11) | CEO + asesor legal |

## 13. Riscos e dependências (máx 5)

1. Sem RLS real (G-TENANT): vazamento entre copropiedades.
2. Depende de M9 persistir pagos; hoje o webhook não persiste nada.
3. G-PAY sem contrato Wompi/KYC piloto: pagos reais bloqueados.
4. G-LEGAL-COBRANZA: estados de cobranza e honorarios precisam texto aprobado.
5. Ley 2300: franjas de contacto são texto de producto, não validez jurídica.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-9).
- Scoring externo: dono CEO. Estado: `pendente CEO` (D-10; Q-8).
- Reporte a centrales de riesgo: dono CEO + asesor legal. Estado: `pendente CEO` (D-11; Q-8, [PENDENTE-ASESOR]).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-4): residente da unidad A recebe 403/404 no estado de conta de B e o consolidado da administradora (US-4) não mistura copropiedades; regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em cargos/`ledger_allocation`/acordos.
- [ ] Cross-role 403: residente não cria cargo, não aplica pagamento nem reverte; consejero/tesorero só lê cartera/aging; reverso só `accountant` (US-3) — demais papéis 403 `forbidden_role`.
- [ ] US-1: estado de conta da própria unidad mostra cargos, saldo e período de origem, com cuota fija/variable por coeficiente de copropiedad (Ley 675) e fondo de imprevistos ≥1% separado do Fondo de inversión y mejoras (D24, 2026-12-13).
- [ ] US-2/RN-1/T-1: `transaction.id` aprovado gera uma só `ledger_allocation` e reduz o saldo; reenvio do mesmo id não duplica (idempotência também na API, T-7: escrita financeira sem `Idempotency-Key` → 400).
- [ ] RN-2/T-2: transação `DECLINED`/`VOIDED`/`ERROR` atualiza o intento sem reduzir saldo; só `APPROVED` aloca.
- [ ] RN-3/T-3: reverso sem motivo → 400 sem linha nova; com motivo grava usuário, data e vínculo à alocação original (nunca apaga).
- [ ] RN-5/T-5 + RN-6/T-6: aging/mora segue a classificação decidida (D-2) por dias de vencimento; acordo vigente (US-5) marca `acuerdo` e descumprimento só vai a `prejuridico` com política aprovada.
- [ ] RN-7/RN-8: contato de cobrança respeita franjas da Ley 2300/2023 via `jurisdiction_rule` e sai pelo SAC (D21: saída registrada, voz transcrita); honorários de cobrança nunca são pagos pelo residente no app (D20).
- [ ] RN-9/T-8,T-9: montos em centavos inteiros COP (`bigint`, sem `float`; decimal na API é recusado) e nenhum valor de produção vem de fixture; D20: no app só se paga o condomínio (cuota/extraordinária), nunca serviço de terceiro.
- [ ] RN-11 (#298): cálculo de mora lê `jurisdiction_rule` `interest.late` com `source_ref`; teste prova que nunca excede a usura, mesmo com regra acima do teto, e que taxa não certificada falha sem default.
- [ ] Seed demo es-CO: unidad `A-101` com cuota fija, cuota variable liquidada, extraordinária aprovada em assembleia, um pago parcial, um acordo vigente e mora de 31/61/91 días em COP; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog (IDs `<ID>-<n>`)

- M8-1: tablas `billing_charges`, `ledger_allocations`, con RLS por `coproperty_id`. Épica E3. Depende de G-TENANT.
- M8-2: consumo de `payment_intents` desde M9 con aplicación idempotente. Épica E3. Depende de G-PAY, D-1.
- M8-3: estado de cuenta residente (P1, lectura). Épica E3. Depende de G-TENANT.
- M8-4: aging y clasificación. Épica E3. Depende de D-2 y G-LEGAL-COBRANZA para textos.
- M8-5: acuerdos de pago (P2). Épica E3. Depende de G-LEGAL-COBRANZA.
- M8-6: consolidado para administradora. Épica E3. Depende de G-TENANT.
