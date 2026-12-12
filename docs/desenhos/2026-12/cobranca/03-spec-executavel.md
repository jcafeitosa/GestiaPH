# GestiaPH — Modelos de cobrança a residentes: spec executável (fixo × rateio, fundo de reserva e taxas extras)

> **Auditoria B (2026-12-12) — D21:** emissão/aviso/lembrete/mora geram registro SAC (`sac_record_id`) antes/junto do envio via M74; voz transcrita com áudio vinculado. Spec anterior à D21, sem SAC — delta pendente do dono C.

**Assinatura:** Database C + Design Patterns C + Architect C, sob a Lume (centro).
**Data:** 2026-12-12. **Anexo 03** da frente de cobrança.
**Base lida e reconciliada:** `../blueprint/06-backlog-ondas.md` (B1.3
orçamento/cartera XL, B1.4 recaudo/conciliação L, B1.5 cobrança Ley 2300,
B2.1 contábil/DIAN), `spec-b1-dinheiro-cartera-recaudo.md`,
`spec-b2-contabil-dian.md`, `03-servicos-dinheiro-legal.md` §3.1/E01–E03/E07,
`gestiaph-modulos-relatorio.md` (M8/M9 órfãos, P0), fila viva de migrations
(journal do clone já em **0108** — ver §1.2) e clone `GestiaPH`
(somente leitura, head `1a8bb333`).
**Reconciliado com as frentes irmãs** `01-legal-co.md` (Security+FDE) e
`02-desenho-modelos.md` (System Designer+Architect): a semântica legal dos
modelos é a delas (§3.1) — fixo padrão = presupuesto÷12×coeficiente
congelado (A1), rateio = liquidação pelo gasto real/true-up × coeficiente
(B1–B3); «igual para todos» é variante declarada com risco marcado, nunca
default. Esta spec é a camada executável (dados/motor/contratos) dessa tese.
**Regras vigentes:** sem módulo novo · RLS regra C `TO gestiaph_app` + FORCE
RLS · dinheiro `bigint` em centavos, cobrança em **pesos inteiros** · contratos
Zod em `packages/contracts` · seed demo es-CO idempotente · D6 Baileys (sem
WhatsApp oficial) · fila de migrations viva, **nenhum slot prometido**.

> **Números crus:** **0 módulo novo** · 2 modelos de cuota ordinária
> (`fijo` × `coeficiente`) · fundo de reserva e taxas extras **nos dois** ·
> **18 tabelas novas + 1 estendida** (`payment_intents`) · **22 contratos Zod**
> · **26 rotas** · 9 eventos de domínio · telas em 4 contextos pedidos
> (residente, consejo, administradora L1, plataforma) · seed com 1 conjunto
> em cada modelo (CO_A rateio, CO_B fixo) · **6 épicos E-COB-1..6,
> ~19 sem-equipe**, dentro de B1.3/B1.4 (Onda 1) · migration em **3 fatias**
> na fila viva · algoritmo de maior resto fecha o total **ao peso, resíduo 0**.

> ⚠️ **Gate jurídico/contábil (não bloqueia construir, bloqueia vender como
> validade legal):** percentual e teto do fundo de imprevistos (Ley 675
> art. 35), suspensão aos 50%, taxa de mora até o teto de usura (art. 30),
> cuota fixa sem coeficiente quando o regulamento manda coeficiente, e
> natureza da «cuenta de cobro» (quota **não** é fatura eletrônica DIAN)
> seguem `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` — os valores
> são **configuração por copropiedad/jurisdição**, nunca constante no código
> (princípio P6 do blueprint 03). O motor não embute nenhum percentual legal.

---

## 0. Decisão de arquitetura em uma página

1. **Um motor, dois modelos, variantes explícitas.** A cuota ordinária mensal
   sai de **uma** função pura determinística com estratégia plugável
   (`BillingModelStrategy`: `fijo` variantes A1–A3 | `coeficiente` variantes
   B1–B3 do desenho 02 §2–3), no padrão já usado pelo
   domínio órfão de M8/M45 (funções puras, `bigint`, sem I/O, sem vocabulário
   de provedor). Fundo de reserva, cuota extraordinária e taxas extras são
   **componentes ortogonais** somados depois, idênticos nos dois modelos —
   trocar de modelo não toca fundo, extras nem histórico.
2. **Rateio fecha ao peso.** No modelo `coeficiente`, cada componente com
   total-alvo (orçamento mensal, fundo, extraordinária) é repartido por
   **maior resto (Hamilton)** sobre pesos inteiros em micro-unidades:
   `Σ linhas = total-alvo`, resíduo **0 pesos**, desvio de cada unidade
   **< 1 peso** do valor exato, desempate determinístico auditável (§5.2).
3. **Fixo não finge orçamento.** No modelo `fijo`, a cuota é o valor
   aprovado (por unidade, por tipo de unidade ou único) e o orçamento
   continua existindo como objeto de planejamento: o sistema mostra
   **cobertura** (recaudo esperado × orçamento) e alerta déficit — nunca
   ajusta a cuota sozinho para «fechar» o orçamento.
4. **Fatura é documento, charge é obrigação.** `billing_invoice` +
   `billing_invoice_line` são a conta de cobrança do mês (snapshot
   apresentável, inclui saldo anterior e mora causada como linhas
   informativas); `billing_charge` é a obrigação imputável que o pagamento
   baixa. Saldo anterior **não** vira charge novo (sem dupla contagem).
5. **Nada se apaga.** Emissão mensal idempotente por
   `(copropiedad, período)`; correção é **run de ajuste** com charges
   delta assinados; anulação só antes de qualquer pagamento; pagamento,
   imputação, desconto e fundo são ledgers append-only com reversão
   motivada. Histórico é a defesa (blueprint 03, tese 5).
6. **Fundo é dinheiro segregado, não linha bonita.** O fundo de reserva
   (imprevistos, M45) tem ledger próprio: entra **quando o pagamento é
   imputado** à linha do fundo (caixa), sai só com aprovação dupla M36
   (domínio M45 já desenhado), e a suspensão automática por teto é regra
   configurável avaliada a cada emissão.

## 1. Enquadramento e estado real verificado

### 1.1 Módulos existentes que esta spec estende (sem módulo novo)

| Módulo | Papel nesta spec | Onda/épico |
|---|---|---|
| **M8 Cartera** (dono) | Configuração de cobrança, orçamento, motor, emissão, fatura/charge, estado de conta, aging, paz y salvo | B1.3 |
| **M45 Tesorería/fondos** | Fundo de imprevistos e extraordinário: ledger, saldo derivado, saída com dupla aprovação, `validateReservePolicy` | B1.3 |
| **M9 Pagos** | `payment_intents` estendido (unidade/fatura), Wompi/PSE, webhook idempotente → pagamento → imputação | B1.4 |
| **M1 Directorio** | `unit`, `coefficient_version/value` (snapshot da emissão), `unit_membership` (quem deve/vê) | base |
| **M10 Assembleia + M36 Aprovações** | Aprovação de orçamento, modelo, cuota extraordinária e saída do fundo (acta/aprovação vinculada) | B1.6/B1.7 |
| **M54 Cobrança Ley 2300** | Consome aging/mora; régua e acordos fora desta spec (B1.5) | B1.5 |
| **M35 Conciliação** | Pagamento manual/bancário conciliado entra como `payment` com origem | B1.4 |
| **M13/M47 Contábil/DIAN** | Consome eventos `billing.*`/`payment.*` para journal/PUC; quota não gera FE | B2.1 |
| **M34 Audit + M74 Notificações** | Trilha de toda escrita financeira; conta de cobrança e recibo ao residente (Baileys D6 + in-app/email) | B0.6/B1.1 |
| **M25 Convivência / M7 Reservas / M56 Parqueadero** | Produtores de taxas extras (multa com devido processo, salão, parqueadero) via catálogo/atribuição | B2.3/B1.9/B2.7 |

Justificativa de **não** criar módulo: cobrança é o coração de M8 (spec
`docs/specs/modulos/M8-cartera.md` já prevê `billing_charges`,
`ledger_allocations`, estado de conta e aging) e o fundo já é M45. Um
módulo «billing» novo duplicaria dono, permissão e ledger. Nomes novos
usam prefixo `billing_*`/`reserve_*` dentro de M8/M45; a spec M8 chamava a
tabela de `billing_charges` (plural) — aqui `billing_charge` (singular,
convenção das tabelas recentes: `unit`, `payment_intents` é exceção
histórica) e o centro reconcilia o nome na publicação da spec do repo.

### 1.2 Estado real do código (clone, somente leitura, head `1a8bb333`)

Verificado em 2026-12-12 no clone; re-checar o head vivo antes de executar.

| Fato | Evidência |
|---|---|
| **0 tabelas** de cobrança/orçamento/fatura/charge/fundo | 132 `CREATE TABLE` nas migrations; só `coefficient_version/value` (0003), `platform_invoice(_line)` (0039, SaaS da plataforma — **não** é cobrança a residente) e `payment_intents` (0100) tocam dinheiro |
| Journal até **0108** (`0108_fix_rls_policies_to_app_role`, varredura #634 já no clone) | `apps/api/db/migrations/meta/_journal.json`; fila viva do workspace ainda dizia 0105 — **o clone manda** |
| Helper RLS já gera regra C | `copropertyIsolation` em `apps/api/src/db/schema.ts:34-39` (`to: "gestiaph_app"`) |
| Domínio M8 órfão, testado, reutilizável | `modules/cartera/domain/cartera.ts` (310 linhas): `agingStatus`, `lateInterest` (simples, bps, sem teto embutido), `allocatePayment` (antiguidade, juros antes de capital, `fundKind` por charge), `planReversal`; `dunning.ts` (78) |
| Domínio M45 órfão, testado, reutilizável | `modules/tesoreria/domain/funds.ts` (842 linhas): `FUND_KIND imprevistos/extraordinario`, saldo = soma de movimentos, `validateReservePolicy` (mínimo 1% provisório, injetável), dupla aprovação, reversão, conciliação por papel distinto |
| Domínio M9 parcial | `modules/pagos/domain/payments.ts` (127) + `split.ts` (105); `payments/intents.ts` grava intent **sem `unit_id`/`invoice_id`**; webhook Wompi persiste evento, não imputa a charge nenhum |
| Contratos de finanças = 18 linhas | `packages/contracts/src/finance.ts`: só `monthCloseSchema` + 501; rota `GET /v1/finance/month-close` responde **501** (`modules/finance/handlers.ts`) |
| Coeficiente existe e é percentual | `coefficient_value.value numeric(10,6)`, soma validada = **100** no publish (M1); micro-unidades `bigint` em `modules/assembly/domain.ts:108` (`coefficientToMicro`) |
| 0 telas de cobrança | Web tem `residente/` (2 páginas), `consejo/` (incl. `ConsejoFinanzasPage`, 106 linhas, sobre o 501), `administracion/` (sem carteira), `plataforma/` (billing do SaaS) |
| Seed demo sem dinheiro | 4 copropiedades (CO_A Dev A, CO_B Dev B, CO_C Edificio Demo Norte, CO_D Demo Sur), 6 apartamentos cada, 0 coeficiente/cuota/pagamento semeado |
| Papéis reais | 18 papéis em `auth/roles.ts` (`admin_ph`, `director`, `accountant`, 4 de consejo, `revisor_fiscal`, `residente`, `copropietario`, plataforma ×5, portería/staff) — a matriz do §8.3 usa só estes |

Conclusão crua: **o desenho de domínio está ~metade pronto e testado; a
persistência é zero.** Esta spec é majoritariamente tabelas + motor de
emissão + contratos/rotas/telas ligando domínios que já existem.

## 2. Princípios e invariantes (testáveis)

- **I1 — Peso inteiro na cobrança, centavo no ledger.** Toda linha de
  fatura/charge tem `amount_cents % 100 = 0` (CHECK). O ledger guarda
  centavos `bigint` (RN-9 M8, compatível Wompi `amount_in_cents`), mas o
  motor calcula em **pesos inteiros** e multiplica por 100 na gravação.
  Nenhum `float` em nenhum caminho de dinheiro.
- **I2 — Fechamento por componente.** Para cada componente com total-alvo
  `T` (ordinária-rateio, fundo, extraordinária): `Σ charges do componente
  no run = T` exatamente. Para o fixo: `Σ = Σ valores aprovados` (o total
  é consequência, não alvo) e a cobertura vs. orçamento é reportada.
- **I3 — Determinismo.** Mesma entrada (snapshot de config + orçamento +
  coeficientes + atribuições + versão do algoritmo) ⇒ mesmas linhas, peso
  a peso, em qualquer máquina/ordem de leitura do banco. O run grava
  `input_hash` (SHA-256 do JSON canônico ordenado) e `algorithm_version`.
- **I4 — Snapshot, não referência viva.** A emissão congela modelo,
  valores, coeficiente usado, taxa de mora, regra de pronto pago e preço
  de extra. Mudar config/coeficiente depois **não** reescreve fatura
  emitida; só afeta runs futuros ou run de ajuste explícito.
- **I5 — Append-only onde move dinheiro.** `billing_charge` emitido,
  `payment`, `payment_allocation`, `reserve_fund_movement`,
  `unit_credit_ledger`, `interest_accrual`: sem UPDATE de valor, sem
  DELETE (grant sem DELETE; correção = reversão/ajuste com motivo+ator).
- **I6 — Saldo derivado, nunca editável.** Saldo da unidade, do fundo e
  aging são somas de ledgers (padrão M45 RN-2 / M8 status derivado).
  Colunas de total em fatura/run são snapshot de emissão conferível por
  soma, não fonte de verdade do saldo.
- **I7 — Tenant em tudo.** Toda tabela nova: `coproperty_id NOT NULL`,
  FK composta `(id, coproperty_id)` onde referenciada, FORCE RLS, policy
  `TO gestiaph_app` (regra C), grant mínimo. Administradora L1 lê vários
  conjuntos por membership — nunca por policy frouxa (§8.3).
- **I8 — Configuração, não código.** Percentuais, tetos, prazos, dias de
  vencimento/pronto pago, ordem de imputação e janela de cobrança são
  config da copropiedad (com default de jurisdição em `jurisdiction_rule`)
  versionada e aprovada — o código só impõe invariantes matemáticas.

## 3. Os dois modelos e a configuração por copropiedad

### 3.1 Comparação operacional

| Aspecto | `fijo` (valor fixo mensal) | `coeficiente` (rateio) |
|---|---|---|
| Fonte da cuota ordinária | **A1 (padrão legal):** presupuesto anual aprovado ÷12 × coeficiente, congelado na vigência. A2 igual p/ todos / A3 por tipo = variante declarada c/ base registrada e desvio vs. A1 exibido (02 §2.2) | **B1** presupuesto mensal × coeficiente c/ true-up mensal · **B2** gasto real causado do mês × coeficiente · **B3 (recomendado)** anticipo fixo + ajuste periódico c/ teto |
| Total mensal | = presupuesto mensal a recolher (A1) ou `Σ valores` declarados (A2/A3, cobertura reportada) | = total rateável do mês (presupuesto ou gasto real causado), ao peso (I2) |
| Papel do orçamento | É a fonte da cuota (A1); divergência real vira true-up anual/reforma (02 §2.4) | Moldura/teto aprovado; gasto real acima do teto exige aprovação antes de ratear |
| Precisa de coeficiente publicado | Sim no A1 (é o índice legal, art. 25-3); A2 só conforme se coeficientes iguais/módulo válido | Sim — emissão bloqueia sem versão publicada vigente |
| Reajuste | Novo presupuesto/reforma aprovada; sem reajuste automático (IPC/SMLMV = cenário) | Regra/teto aprovados em assembleia; coeficiente só muda com nova versão M1 |
| Fundo de reserva | % sobre a cuota fixa ou valor fixo/unidade (§3.3) | % sobre o total ordinário, rateado (§3.3) |
| Taxas extras / extraordinária | Idênticas nos dois modelos (§3.4/§3.5) | Idênticas nos dois modelos |
| Risco típico | Cuota defasada vs. custo real → déficit silencioso (mitigado pelo alerta de cobertura) | Coeficiente errado/desatualizado → impugnação (mitigado por snapshot + versão M1) |

### 3.2 `billing_config_version` — modelo com vigência

Uma linha por versão aprovada; **no máximo uma vigente por período**
(EXCLUDE/unique parcial sobre faixa de períodos). Campos centrais:
`model ('fijo'|'coeficiente')`, `valid_from_period`/`valid_to_period`
(`YYYY-MM`, fim nulo = aberta), `status
(draft|approved|active|superseded)`, `due_day` (1–28), `issue_day`,
`early_payment_*` (§7.3), `late_interest_annual_bps` + `grace_days` +
`interest_cap_bps_of_capital` (§7.2), `reserve_*` (§3.3),
`allocation_order` (default D-1 do domínio M8), `variant
('A1'|'A2'|'A3'|'B1'|'B2'|'B3')`, `legal_basis
('coefficient'|'module'|'equal_declared')` + `legal_basis_ref`
(obrigatório fora de A1/B1–B3), `rateio_basis
('presupuesto'|'gasto_real'|'anticipo_trueup')`, `trueup_cadence_months`,
`trueup_cap_bps_of_cuota`, `monthly_cap_pesos` (teto B2/B3),
`assembly_act_ref`
(acta M10) ou `approval_id` (M36), `approved_by/at`, `supersedes_id`.

Regras:
- **Vigência só para frente:** versão nova vale do próximo período ainda
  não emitido; proibido `valid_from_period` ≤ último período emitido
  (422 `billingConfigRetroactive`). Troca de modelo no meio do ano é
  permitida exatamente assim — histórico, fundo, extras e saldos
  atravessam intactos (§11, teste T-TROCA).
- **Aprovação registrada:** ativar exige acta ou aprovação M36 vinculada
  (quem aprovou, quando, documento). Sem isso fica `draft` e o motor
  recusa emitir (fail-closed, padrão da casa).
- **Simulação antes de aprovar:** `POST /v1/billing/simulations` roda o
  motor em memória para um período com config candidata (inclusive o
  outro modelo) e devolve por unidade o delta vs. modelo vigente —
  consejo/assembleia decide vendo o impacto, sem gravar nada.
- **Validação por modelo na ativação:** A1/B1–B3 exigem orçamento aprovado
  cobrindo o período + coeficiente publicado somando 100 (tolerância de
  `jurisdiction_rule`, default 0 — D-M1-1); A2/A3 exigem regra de valor
  para **toda** unidade ativa (§3.2.1), `legal_basis_ref` e exibição do
  desvio máximo vs. A1 a quem aprova — sem isso não ativa (02 §2.2).
  B2 exige ainda capital de giro/anticipo inicial registrado em acta
  (caixa financia o mês, 02 §3.1) ou warning duro do consejo.

#### 3.2.1 `billing_unit_fee_rule` — valores do fixo e overrides

Linhas da versão de config: `scope ('all'|'unit_kind'|'unit')`,
`unit_kind_code` (catálogo `unit_kind`, migration 0107), `unit_id`,
`amount_pesos ≥ 0`, `reason` (obrigatório se `amount = 0` — isenção).
Resolução por unidade: `unit` > `unit_kind` > `all`; sem regra aplicável
= erro de ativação listando as unidades descobertas.
No modelo `coeficiente`, regra `scope='unit'` é **override**: a unidade
paga o valor fixo (0 = isenta, com acta) e sai do rateio; o alvo dos
demais vira `T − Σ overrides` (erro se negativo). É o caso real da
unidade da administração/portería sem inventar coeficiente falso.

### 3.3 Fundo de reserva (fondo de imprevistos) nos dois modelos

Config na versão: `reserve_mode
('percent_of_ordinary'|'fixed_per_unit'|'included_in_budget'|'none')`,
`reserve_bps`, `reserve_fixed_pesos`, `reserve_suspend_threshold_bps`
(default provisório 5000 = 50% do orçamento ordinário anual, blueprint
03 §3.1), `reserve_min_bps_of_annual_budget` (default provisório 100 =
1%, art. 35, via `validateReservePolicy` M45 — injetável, não constante).

- `coeficiente` + `percent_of_ordinary`: alvo mensal do fundo =
  `round_half_up(orçamento_mensal × bps/10000)` pesos, rateado por maior
  resto como componente próprio (fecha ao peso, I2). Com 100 bps × 12
  meses ≈ 1% do orçamento anual se o recaudo for integral.
- `fijo` + `percent_of_ordinary`: por unidade,
  `round_half_up(cuota_fixa × bps/10000)` — determinístico por unidade,
  sem total-alvo (o total é a soma; reportado no run).
- `fixed_per_unit`: valor igual por unidade (ou regra por tipo reusando
  `billing_unit_fee_rule` com `component='fondo'`).
- `included_in_budget`: o orçamento já traz rubro do fundo
  (`budget_line.fund_kind='imprevistos'`); o motor **não** soma de novo —
  a linha do fundo na fatura é a fatia rateada desse rubro, separada da
  ordinária para o ledger do fundo receber a imputação certa. Sem este
  modo, conjuntos que já orçam o fundo cobrariam em dobro.
- **Suspensão por teto:** se `saldo_recaudado_do_fundo ≥ threshold` na
  data da emissão, o componente fundo do run nasce **0 com motivo**
  `reserve_suspended_threshold` (linha visível na fatura, valor 0),
  notifica consejo (M74) e retoma automaticamente quando o saldo cair
  abaixo. Suspensão é decisão da regra aprovada, registrada no run —
  nunca edição manual de fatura.
- **Fundo não é opcional abaixo do piso (01 §0, art. 35):** ativar config
  com fundo abaixo do mínimo configurado é **recusado**, salvo exceção
  potestativa registrada (`reserve_exempt_basis`, ex.: VIS ≤5 unidades,
  art. 25 par. 1) com acta. «Ativar fundo» no produto = configurar
  percentual/valor **acima** do piso, meta e pausa. Suspensão por teto
  (§3.3) só aplica automaticamente se a regra estiver pré-aprovada em
  acta na config; sem pré-aprovação, o sistema **propõe** a suspensão ao
  consejo/assembleia (art. 38-11) e segue cobrando até aprovar.

### 3.4 Taxas extras (cargos extra) nos dois modelos

Dois objetos, porque «extra» mistura duas coisas distintas no campo:

1. **`extra_charge_catalog`** — o que pode ser cobrado: `code` único por
   copropiedad, `name_es_co`, `category
   (parqueadero|deposito|salon_social|gimnasio|servicio|multa|dano|otro)`,
   `pricing ('fixed'|'quantity_x_unit_price'|'percent_of_ordinary')`,
   `unit_price_pesos`, `percent_bps`, `recurrence
   (monthly|one_off|per_event)`, `fund_kind` destino
   (`operativo|imprevistos|extraordinario`), `taxable` + `tax_bps`
   (exploração de zona comum/IVA é B2.1/B3.2 — aqui só marca, não emite
   FE), `requires_source` (multa exige caso M25; salão exige reserva M7),
   `active`.
2. **`extra_charge_assignment`** — quem paga, desde quando: `unit_id`,
   `catalog_id`, `quantity`, `price_override_pesos` (snapshot; nulo =
   preço do catálogo na emissão, congelado na linha), `valid_from_period`,
   `valid_to_period`, `source_ref` (reserva/caso/contrato), `status
   (active|ended|cancelled)`, motivo de cancelamento.

O run mensal inclui toda atribuição ativa no período (recorrente ou
`one_off` daquele período). Extra avulso fora do run (dano, multa) entra
como charge direto com fatura complementar (`run_kind='extra'`, §6) —
mesma trilha, sem esperar o mês seguinte. Multa **nunca** nasce de
clique livre: `requires_source` + devido processo M25 (B2.3) ou fica
bloqueada; o catálogo não é atalho para sancionar.

### 3.5 Cuota extraordinária (`extraordinary_levy`)

Aprovada em assembleia, com finalidade e prazo (blueprint 03 §3.1):
`purpose_es_co`, `assembly_act_ref` obrigatório, `method
('coeficiente'|'fijo_por_unidad'|'fijo_por_tipo')` — **independente** do
modelo ordinário —, `total_target_pesos` ou `per_unit_pesos`,
`installments ≥ 1`, `start_period`, `fund_kind='extraordinario'`,
`status (approved|collecting|completed|cancelled)`,
`fund_insufficient_attested` (art. 35 par.: extraordinária só quando o
fundo não alcança) e `qualified_majority_ref` quando o total anual
supera 4× a expensa mensal (70%, art. 46-2) — sem os dois quando
aplicáveis, o levy não entra em coleta.
Alvo de cada parcela = maior resto igualitário de `total_target` em
`installments` meses (parcelas diferem ≤ 1 peso, soma = total); dentro
do mês, rateio por coeficiente ou fixo conforme `method`. O run mensal
inclui a parcela do período automaticamente; cancelar levy futuro não
apaga parcelas já emitidas (ajuste, §6.3).

### 3.6 Orçamento (`budget` + `budget_line`)

Objeto anual versionado (E01): `year`, `version`, `status
(draft|approved|superseded)`, `assembly_act_ref`, linhas por rubro
(`code` PUC opcional p/ B2.1, `name_es_co`, `annual_amount_pesos`,
`fund_kind`, `monthly_override_pesos` p/ sazonalidade — ex.: seguro em
1 mês). Mensal derivado: maior resto igualitário do anual em 12 meses
(meses diferem ≤ 1 peso, soma = anual), salvo override explícito.
Reforma de orçamento = nova versão vigente para frente; run emitido
guarda `budget_id` + snapshot dos totais. No modelo `fijo` o orçamento
é obrigatório mesmo assim (cobertura/rendição B1.7 dependem dele), mas
não dirige a cuota.

## 4. Modelo de dados — 18 tabelas novas + 1 estendida

Convenções de **todas** as tabelas novas (sem exceção, gate de CI B0.3):
`id uuid PK`, `coproperty_id uuid NOT NULL` FK→`coproperties`,
`country_code char(2) NOT NULL` (carrega regra/valor de jurisdição, padrão
M1/M8), `created_at/by`, `UNIQUE(id, coproperty_id)` para FK composta dos
filhos, **ENABLE + FORCE RLS**, policy única
`"<tabela>_tenant_isolation" FOR ALL TO gestiaph_app USING/WITH CHECK
(coproperty_id = nullif(current_setting('app.coproperty_id',true),'')::uuid)`,
grant mínimo a `gestiaph_app` (ledgers: `SELECT, INSERT` — sem
`UPDATE/DELETE`). Dinheiro: `*_cents bigint` com CHECK de sinal e, em
charge/linha, `% 100 = 0` (I1); valores de config em `*_pesos bigint ≥ 0`.

| # | Tabela | Dono | Colunas centrais / unicidade |
|---|---|---|---|
| 1 | `billing_config_version` | M8 | §3.2; unique parcial 1 ativa por período; CHECK vigência coerente |
| 2 | `billing_unit_fee_rule` | M8 | §3.2.1; `component ('ordinaria'\|'fondo')`; unique por (config, component, scope, alvo) |
| 3 | `budget` | M8 | §3.6; unique `(coproperty_id, year, version)` |
| 4 | `budget_line` | M8 | rubro, anual, `fund_kind`, override mensal; FK composta→budget |
| 5 | `extra_charge_catalog` | M8 | §3.4; unique `(coproperty_id, code)` |
| 6 | `extraordinary_levy` | M8/M45 | §3.5; acta obrigatória (CHECK não-vazio) |
| 7 | `reserve_fund` | M45 | `kind ('imprevistos'\|'extraordinario')`, `levy_id` nulo p/ imprevistos, `opening_balance_cents ≥ 0`, `status`; unique parcial 1 imprevistos aberto por copropiedad |
| 8 | `billing_run` | M8 | §6; `period`, `run_kind ('monthly'\|'extra'\|'correction')`, `status`, `input_hash`, `algorithm_version`, snapshots (config/budget/coef. version ids), totais por componente, `idempotency_key`; unique parcial 1 `monthly` emitido por período |
| 9 | `billing_invoice` | M8 | unidade, período, `number` consecutivo por copropiedad (unique), `due_date`, totais snapshot, `status (issued\|partially_paid\|paid\|void\|superseded)` derivado p/ leitura, `supersedes_id` |
| 10 | `billing_invoice_line` | M8 | apresentação: `kind (ordinaria\|fondo\|extraordinaria\|extra\|multa\|mora_causada\|saldo_anterior\|ajuste\|descuento_info)`, `label_es_co`, `amount_cents` assinado, `charge_id` nulo nas informativas, snapshot de coeficiente/quantidade/preço |
| 11 | `billing_charge` | M8 | obrigação: unidade, período, `kind (ordinaria\|fondo_imprevistos\|extraordinaria\|extra\|multa\|ajuste)`, `fund_kind`, `amount_cents` (>0; `ajuste` assinado ≠0), `due_date`, origem (`run_id`/`levy_id`/`assignment_id`/`corrects_charge_id`), `status` derivado |
| 12 | `extra_charge_assignment` | M8 | §3.4; vigência por período, `source_ref` |
| 13 | `interest_accrual` | M8 | append-only: charge, período, capital base, dias, `annual_bps` snapshot, `amount_cents`; unique `(charge_id, period)` |
| 14 | `payment` | M9/M8 | unidade, `amount_cents > 0`, `method (wompi\|pse\|nequi\|daviplata\|bre_b\|transferencia\|efectivo\|cheque)`, `external_id` unique por copropiedad (RN-1), `intent_id`, `received_at`, `status (confirmed\|reversed)` |
| 15 | `payment_allocation` | M8 | append-only: payment, charge, `kind (payment\|pronto_pago_discount\|credit_application\|reversal)`, `interest_cents`, `capital_cents`, `reversal_of_id`, motivo/ator |
| 16 | `unit_credit_ledger` | M8 | append-only: unidade, valor assinado, origem (pagamento excedente/ajuste), `payment_id`/`charge_id` |
| 17 | `reserve_fund_movement` | M45 | append-only, espelha domínio M45: fund, `kind (inflow\|outflow\|transfer_in\|transfer_out\|reversal)`, valor assinado, `source_ref` (acta/aprovação), `allocation_id` na entrada, `reverses_id`, registrado/aprovado/conciliado por |
| 18 | `billing_run_expense_line` | M8 | pacote de fechamento B2/B3: rubro causado do mês, valor, `source_ref` (CxP M24/causação M13), `rateable` sim/não c/ motivo; o total rateável é a soma das rateáveis — gasto sem suporte não rateia (02 §3.2) |
| + | `payment_intents` (estendida) | M9 | `+ unit_id`, `+ invoice_id`, `+ purpose ('cuota'\|'extra'\|'acuerdo')`; FK composta tenant; policy já nasce corrigida pela 0108 no clone — conferir no turno |

Notas de desenho (Design Patterns + Architect):
- **Módulos de contribución (art. 31, mixto/torres — 02 §3.7)** ficam fora
  dos E-COB-1..6, mas o motor já nasce pronto: `ratear(T, pesos)` aceita
  qualquer conjunto de pesos por componente, então módulo = uma chamada
  por módulo com snapshot próprio somando 100% dentro dele. Quando entrar,
  são 2 tabelas (`contribution_module` + vínculo unidade-módulo) e
  `legal_basis='module'` — sem tocar charges/ledger.
- **Sem tabela de saldo** (I6): estado de conta, aging e saldo do fundo
  são consultas sobre ledgers com índices `(coproperty_id, unit_id,
  due_date)` em charge, `(charge_id)` em allocation/accrual,
  `(fund_id, posted_on)` em movement. Materializar só com medição
  (D-8 da spec M8 continua aberta, com gatilho: statement p95 > 300 ms
  com 500 unidades × 24 meses).
- **Número de fatura** consecutivo por copropiedad alocado dentro da
  transação de emissão com lock da linha de config vigente — sem
  sequência global (não vaza volume entre tenants) e sem buraco por
  rollback. É «cuenta de cobro» interna; **não** é FE DIAN (E07).
- **Eventos** pelo outbox existente (M73): `billing.config.activated`,
  `billing.run.issued`, `billing.invoice.issued`,
  `billing.charge.created`, `payment.confirmed`,
  `payment.allocated`, `payment.reversed`, `reserve.fund.movement`,
  `billing.statement.updated` — consumidor M13 (journal), M74 (aviso),
  M54 (aging), M32 (rendição).

### 4.1 Migration em 3 fatias na fila viva (sem slot prometido)

| Fatia | Tabelas | Por quê nesta ordem |
|---|---|---|
| F1 — configuração | 1–7 (config, fee_rule, budget, budget_line, catalog, levy, reserve_fund) | Sem dinheiro emitido; destrava telas de configuração/simulação e seed |
| F2 — emissão | 8–13 + 18 (run, invoice, line, charge, assignment, accrual, expense_line) | Motor emite e residente vê a conta; ainda sem baixa |
| F3 — baixa | 14–17 + alter `payment_intents` | Pagamento/imputação/fundo/crédito; fecha o ciclo B1.3+B1.4 |

Cada fatia: um turno na fila viva (journal do clone em 0108; próximo slot
é o que a fila confirmar no turno — **não** escrever número nesta spec),
snapshot regenerado a partir da main do turno, policy nova já
`TO gestiaph_app` (gate B0.3 reprova `TO public`), seed da fatia no mesmo
PR, testes cross-tenant da fatia verdes antes do merge.

## 5. Motor de cálculo determinístico

Função pura em `apps/api/src/modules/cartera/domain/billing-engine.ts`
(novo arquivo no módulo existente), sem I/O: recebe snapshot completo,
devolve linhas por unidade/componente + totais + hash. O handler só lê o
snapshot em transação, chama o motor, grava run/faturas/charges.

### 5.1 Entrada (snapshot) e saída

Entrada: config vigente do período, regras de valor, orçamento aprovado
(totais mensais por `fund_kind`), coeficientes publicados
(`unit_id → micro bigint`, via `coefficientToMicro` existente),
unidades ativas, atribuições de extra ativas, levies coletando no
período, saldo do fundo (p/ suspensão), mora causada até a emissão
(charges vencidos com capital aberto), saldo anterior por unidade.
Saída por unidade: componentes
`ordinaria | fondo | extraordinaria[] | extra[] | ajuste[]`, cada um com
`amount_pesos`, origem e explicação (`basis_es_co`: ex. «Coeficiente
19,250000 % sobre $5.400.001» / «Cuota fija aprobada, acta 2026-03») —
a explicação vai para a linha da fatura; residente não precisa confiar,
ele confere.

### 5.2 Rateio por maior resto (o algoritmo, sem ambiguidade)

```
ratear(T: pesos inteiros ≥ 0, pesos w_i: micro bigint > 0) -> a_i
  S = Σ w_i                                  # não assume 100 nem 1: normaliza
  exato_i = T * w_i / S                      # racional exato, bigint
  piso_i  = floor(exato_i);  resto_i = (T*w_i) mod S
  faltam  = T - Σ piso_i                     # 0 ≤ faltam < n, sempre
  ordem   = resto_i desc, w_i desc, unit_code asc, unit_id asc
  a_i     = piso_i + 1 para os primeiros `faltam` da ordem; senão piso_i
```

Propriedades (provadas por teste de propriedade, §11): `Σ a_i = T`
(resíduo 0); `|a_i − exato_i| < 1` peso; monotonia (coeficiente maior
nunca paga menos que coeficiente menor no mesmo componente, salvo
override); determinismo total (desempate não depende de ordem do banco,
hash de UUID nem relógio). Overrides (§3.2.1) saem antes: `T' = T −
Σ overrides`, rateia `T'` entre os demais. Unidade com coeficiente 0
não existe (D-M1-2); unidade nova sem coeficiente na versão publicada
**bloqueia** a emissão listando-a — nunca rateia «no escuro».
`T < n` é válido: algumas unidades recebem 0 naquele componente (linha
0 visível), sem charge (charge exige > 0; linha informativa fica).

Exemplo conferido (seed CO_A, §10): orçamento mensal **$5.400.001**,
coeficientes 22,5 / 19,25 / 18,75 / 16,5 / 12,25 / 10,75 (%):
exatos 1.215.000,225 / 1.039.500,1925 / 1.012.500,1875 / 891.000,165 /
661.500,1225 / 580.500,1075 → pisos somam 5.400.000, falta **1 peso**,
maior resto é a unidade de 22,5% → **1.215.001 / 1.039.500 / 1.012.500 /
891.000 / 661.500 / 580.500 = 5.400.001** ✓. Fundo a 100 bps: alvo
$54.000, rateio exato sem resto (12.150 / 10.395 / 10.125 / 8.910 /
6.615 / 5.805) ✓.

### 5.3 Componente ordinária

- **A1 `fijo` padrão:** `T` = presupuesto mensal a recolher (operativo +
  recargo do fundo − outros ingresos aprovados); ratear (§5.2) **uma vez
  na ativação** e congelar os valores por unidade em
  `billing_unit_fee_rule` — o mês só lê o congelado, por isso é «fixo»
  para o residente e proporcional para a lei. Reforma de presupuesto =
  nova versão, novos congelados, prospectivo (retroativo só com acta,
  como charge de ajuste, 02 §2.3).
- **A2/A3 `fijo` declarado:** valor resolvido por unidade (§3.2.1);
  total = soma; cobertura `Σ fijo / presupuesto_mensal` e desvio vs. A1
  gravados no run; cobertura < 100% alerta consejo/administradora.
- **B1/B2/B3 `coeficiente`:** `T` = presupuesto mensal (B1), gasto real
  causado rateável do fechamento (B2, soma de
  `billing_run_expense_line.rateable`), ou anticipo B1 + true-up do
  desvio acumulado na cadência configurada (B3, teto
  `trueup_cap_bps_of_cuota`, excesso parcelado como ajuste). Ratear
  (§5.2) a cada emissão. `T` acima de `monthly_cap_pesos` bloqueia a
  emissão até aprovação consejo/assembleia registrada no run.

### 5.4 Componentes fundo, extraordinária e extras

Fundo conforme §3.3 (rateio com alvo, ou por unidade no fixo, ou fatia
do orçamento, ou 0 suspenso com motivo). Extraordinária conforme §3.5
(parcela do mês pelo método do levy). Extras conforme §3.4:
`fixed`/`quantity_x_unit_price` direto em pesos;
`percent_of_ordinary` = `round_half_up(ordinaria_da_unidade × bps/10000)`
sobre a ordinária **já calculada** daquela unidade (nos dois modelos —
é por isso que extra percentual funciona igual no fixo e no rateio).
Arredondamento por unidade (`round_half_up`) só existe onde **não há
total-alvo** (fundo no fixo, extra percentual, pronto pago, mora);
onde há alvo, é maior resto. Essa é a regra única de arredondamento da
spec — nenhum outro `round` é permitido no motor.

### 5.5 O que o motor recusa (fail-closed, lista fechada)

Sem config ativa no período · config `fijo` com unidade sem regra ·
config `coeficiente` sem orçamento aprovado ou sem coeficiente
publicado cobrindo todas as unidades · soma de coeficientes fora da
tolerância · override > alvo · levy sem acta · extra `requires_source`
sem `source_ref` · multa acima do teto configurado (2×/10× expensa,
arts. 59–62) · levy sem atestado de fundo insuficiente/maioria
qualificada quando aplicável · período já emitido (devolve o run existente, §6.1) ·
qualquer valor negativo fora de `ajuste`. Erro lista **todas** as causas
de uma vez (admin corrige numa passada), em es-CO, sem gravar nada.

## 6. Emissão mensal, idempotência, reemissão e correção

### 6.1 Ciclo do run

`preview` (dry-run: motor roda, nada grava além do preview com hash e
totais; consejo confere unidade a unidade) → `issued` (transação única:
run + faturas + linhas + charges + accruals de mora + outbox; lock por
copropiedad) → período `closed` quando o mês fecha (M35/B1.4; fechado
não edita, só ajusta no mês aberto). **Emissão é ato humano** (autonomia: dinheiro nunca automático, 02 §3.3):
o job agendado (`issue_day`) só prepara o preview e avisa; admin_ph/
director aprova a emissão, consejo aprova quando o total desvia acima
do teto configurado ou há rubro novo no fechamento. Qualquer exceção
do §5.5 para e avisa, nunca improvisa valor.

**Idempotência em três camadas:** (1) unique parcial
`(coproperty_id, period) WHERE run_kind='monthly' AND status='issued'`;
(2) `Idempotency-Key` obrigatória na rota (mesma chave + mesmo corpo =
mesma resposta; mesma chave + corpo distinto = 409, padrão spec M8 §6);
(3) `input_hash`: reemitir com snapshot idêntico devolve o run existente
com `already_issued: true` — clique duplo, retry de job e webhook
repetido são o mesmo fato, não três faturas.

### 6.2 Fatura do mês

Uma por unidade com qualquer linha (inclusive só saldo anterior/mora —
quem deve recebe conta mesmo sem cuota nova; unidade isenta com tudo 0
recebe fatura 0 se houver saldo, senão fica fora do run com registro no
preview). Linhas: componentes do mês (com `charge_id`), `mora_causada`
(informativa, detalha por charge vencido), `saldo_anterior`
(informativo), `descuento_info` (pronto pago disponível até a data,
valor potencial — vira desconto de verdade só no pagamento, §7.3).
`total_due_at_issue` = soma das linhas; o **saldo vivo** no estado de
conta é sempre derivado (capital aberto + mora causada − crédito),
porque mora cresce depois da emissão — a fatura é foto, o estado de
conta é o filme, e a tela diz isso em es-CO sem juridiquês.

### 6.3 Correção sem apagar histórico (reemissão)

| Situação | Caminho | Efeito |
|---|---|---|
| Erro achado no preview | Corrigir config/atribuição, novo preview | Nada emitido, nada a desfazer |
| Emitido, **nenhum** pagamento imputado, mesmo período aberto | `void` do run inteiro ou da fatura (motivo+ator, aprovação consejo) + reemissão | Faturas `void` ficam consultáveis; charges anulados por charge `ajuste` negativo espelho; números de fatura não reusam |
| Emitido, já há pagamento (ou período fechado) | **Run de correção** (`run_kind='correction'`, referencia o original): motor recalcula o período com snapshot corrigido e grava só o **delta** por unidade/componente como charge `ajuste` assinado + fatura complementar | Quem pagou a mais ganha crédito (§7.4); quem pagou a menos deve a diferença com vencimento novo; original intacto |
| Charge avulso errado (extra/multa) | Charge `ajuste` negativo referenciando o original + motivo | Mesmo princípio, granularidade de um charge |

Proibido por grant e por teste: UPDATE/DELETE em charge, allocation,
movement, accrual. «Reemitir» nunca significa apagar e refazer igual —
significa documento novo que referencia o anterior (`supersedes_id`).

## 7. Pagamento, imputação, mora, pronto pago, crédito e fundo

### 7.1 Pagamento e imputação (reusa domínio M8/M9)

`payment` confirmado nasce de: webhook Wompi aprovado (M9, dedupe por
`external_id`, RN-1/RN-2 — só `APPROVED` imputa), conciliação bancária
(M35) ou registro manual (admin_ph/accountant, com suporte; efectivo
com recibo). Na mesma transação, `allocatePayment` (domínio existente)
imputa: **charge mais antigo primeiro; no mesmo vencimento, ordinária
antes de extraordinária; dentro do charge, mora causada antes de
capital** (D-1 provisório, ordem configurável na config e registrada na
allocation). Pagamento parcial é cidadão de primeira classe: imputa o
que der, o resto continua aberto e envelhecendo no aging — sem
«pagamento recusado por ser parcial». Residente pode indicar fatura
alvo ao pagar (intent com `invoice_id`); a indicação ordena a fila mas
**não** fura a regra de mora antiga sem config que permita — dinheiro
não escolhe esconder dívida velha por padrão.

### 7.2 Mora (intereses de mora)

Reusa `lateInterest` existente: simples, `capital_aberto × bps_anual ×
dias / (10000×365)`, `bigint`, piso ao centavo → **piso ao peso** na
causação (I1). Taxa vem da config (snapshot no accrual), teto legal de
`jurisdiction_rule` valida na ativação da config (acima do teto = 422,
não «cobra e vê»). Dias contam de `due_date + grace_days` (America/
Bogota, datas de calendário). **Sem anatocismo:** mora não incide sobre
mora nem sobre multa/extras salvo config expressa com acta — base é
capital de ordinária/fundo/extraordinária. Causação materializada
mensalmente em `interest_accrual` (e sob demanda no estado de conta,
sem gravar, com o mesmo cálculo — um só código). Teto opcional
`interest_cap_bps_of_capital` para acordo/política aprovada. Exemplo:
capital $862.750, 2.400 bps/ano, 30 dias → **$17.018** de mora.

### 7.3 Pronto pago (descuento por pronto pago)

Config: `early_payment_bps` ou `early_payment_fixed_pesos`,
`early_payment_until_day`, `early_payment_scope
('ordinaria'|'ordinaria_fondo'|'total_mes')`,
`early_payment_requires_current` (sem mora anterior). É **desconto
condicional realizado no pagamento**, não linha negativa antecipada:
se o pagamento confirmado até a data cobre o escopo do mês, grava
`payment_allocation kind='pronto_pago_discount'` pelo valor
(`round_half_up` §5.4) baixando o charge como se fosse dinheiro, com
origem visível no recibo. Pagou parcial dentro do prazo: desconto
proporcional só se config disser (`proportional: true`); default é
tudo-ou-nada sobre o escopo, dito na fatura («Pague $X hasta el día D y
ahorre $Y»). Exemplo fixo: cuota $850.000, 300 bps → desconto **$25.500**
pagando ordinária+fundo até o dia configurado. Desconto nunca gera
crédito (teto = valor do escopo) e reverte junto se o pagamento reverter.

### 7.4 Crédito a favor, reversão e paz y salvo

Excedente de pagamento (ou ajuste a favor) vira `unit_credit_ledger`
positivo e é aplicado automaticamente no próximo run/pagamento
(`credit_application`), visível no estado de conta — saldo a favor
nunca some nem vira «arredondamento da administradora». Reversão de
pagamento (chargeback, erro, cheque devuelto): allocations reversas
espelho com motivo+ator (accountant, RN-3; `planReversal` existente),
mora volta a causar do vencimento original, desconto de pronto pago
cai junto, fundo recebe movement de reversão (§7.5) e M74 avisa o
residente com o motivo em es-CO. **Paz y salvo** (B1.5/E03 consome):
emitível só com saldo derivado = 0 ou acordo vigente marcado como tal;
esta spec entrega a consulta de saldo e o certificado lê dela — nunca
de um campo «al día» editável.

### 7.5 Ledger do fundo de reserva

Entrada: cada allocation de capital a charge `fondo_imprevistos`/
`extraordinaria` gera `reserve_fund_movement inflow` no fundo certo, na
mesma transação (dinheiro segregado desde o nascimento; `fundKind` já
viaja na allocation do domínio M8). Saída: só pelo fluxo M45 existente —
registro do tesorero, **dupla aprovação** consejo (M36), motivo, suporte,
conciliação por papel distinto de quem registrou; saída > saldo
recaudado é recusada pelo domínio. Três números sempre separados nas
telas: **causado** (cobrado), **recaudado** (imputado = saldo do
ledger), **disponível** (recaudado − saídas aprovadas pendentes).
Misturar causado com disponível é como fundo «some» no Excel — aqui é
impossível por construção.

## 8. Contratos Zod, rotas, eventos e permissões

### 8.1 Contratos — 22 schemas em `packages/contracts/src/finance.ts`

Estende o arquivo existente (18 linhas hoje; sem novo export no
`package.json`), parse runtime na API, dinheiro como string de centavos
no fio (`bigint` não serializa em JSON) com helper único de conversão,
período `YYYY-MM` validado por regex+calendário, erro
`{error:{code,message_es_co}}` (padrão spec M8 §6):

`billingModelSchema`, `billingConfigVersionSchema`,
`createBillingConfigSchema`, `billingUnitFeeRuleSchema`,
`budgetSchema`, `budgetLineSchema`, `extraChargeCatalogSchema`,
`extraChargeAssignmentSchema`, `extraordinaryLevySchema`,
`billingSimulationRequest/ResultSchema`, `billingRunSchema`,
`billingInvoiceSchema`, `billingInvoiceLineSchema`,
`billingChargeSchema`, `unitStatementSchema`, `agingReportSchema`,
`createPaymentSchema`, `paymentAllocationSchema`,
`reserveFundSchema`, `reserveFundMovementSchema`,
`billingSummaryL1Schema` — **22** contando request/result da simulação
como dois. Todo schema de escrita exige os campos de aprovação/motivo
que a regra pede; Zod recusa antes de tocar o banco.

### 8.2 Rotas — 26, todas sob tenant context + papel

| Grupo | Rotas |
|---|---|
| Configuração (6) | `GET/POST /v1/billing/configs` · `POST /v1/billing/configs/:id/activate` · `PUT /v1/billing/configs/:id/fee-rules` · `POST /v1/billing/simulations` · `GET /v1/billing/configs/current` |
| Orçamento (3) | `GET/POST /v1/budgets` · `POST /v1/budgets/:id/approve` |
| Extras/levy (5) | `GET/POST /v1/billing/extra-catalog` · `POST /v1/billing/extra-assignments` · `DELETE /v1/billing/extra-assignments/:id` (encerra vigência, não apaga) · `POST /v1/billing/levies` |
| Emissão (4) | `POST /v1/billing/runs/preview` · `POST /v1/billing/runs` (emitir, Idempotency-Key) · `POST /v1/billing/runs/:id/void` · `POST /v1/billing/runs/:id/corrections` |
| Leitura (4) | `GET /v1/billing/units/:unitId/statement` · `GET /v1/billing/invoices/:id` · `GET /v1/billing/aging?as_of=` · `GET /v1/billing/summary` (L1 multi-conjunto, §9) |
| Pagamento/fundo (4) | `POST /v1/billing/payments` (manual) · `POST /v1/billing/payments/:id/reversal` · `GET /v1/billing/reserve-fund` · `POST /v1/billing/reserve-fund/movements` (saída, dupla aprovação M36) |

Intent de pagamento online reusa M9 (`POST /v1/payments/wompi/...`
existente) com `unit_id/invoice_id` novos; webhook existente passa a
chamar a imputação (§7.1) no ponto hoje marcado como pendente.
OpenAPI atualizado no mesmo PR (critério de pronto do backlog).

### 8.3 Permissões (papéis reais de `auth/roles.ts`)

| Ação | residente/copropietario | admin_ph/director | accountant | consejo (4) | revisor_fiscal | plataforma |
|---|---|---|---|---|---|---|
| Ver própria conta/fatura, pagar | ✔ (só a sua unidade) | — | — | — | — | ✖ |
| Ver carteira/aging do conjunto | ✖ | ✔ | ✔ | ✔ leitura | ✔ leitura | ✖ (sem drill-down financeiro) |
| Configurar modelo/orçamento/extras (draft) | ✖ | ✔ | ✔ propõe | ✔ propõe | ✖ | ✖ |
| Ativar config / aprovar orçamento / levy | ✖ | registra acta | ✖ | ✔ aprova (M36) | ✖ | ✖ |
| Emitir/anular/corrigir run | ✖ | ✔ emite; anula c/ consejo | ✖ | ✔ aprova anulação | ✖ | ✖ |
| Pagamento manual / reversão | ✖ | ✔ manual | ✔ manual+reversão | ✖ | ✖ | ✖ |
| Saída do fundo | ✖ | ✖ | ✖ | tesorero registra + 2 aprovam | ✔ leitura | ✖ |
| Resumo L1 multi-conjunto | ✖ | ✔ (só conjuntos da sua administradora) | ✔ idem | ✖ | ✖ | agregado SaaS sem unidade |

Residente vê **só** unidades do seu `unit_membership` vigente (403 em
unidade alheia do mesmo conjunto — cross-role dentro do tenant);
administradora L1 só conjuntos com `coproperty_management` ACTIVE da
sua empresa; plataforma não lê fatura de residente (separação SaaS ×
dinheiro do conjunto, risco nº 1 do blueprint 03).

## 9. Telas por contexto (copy es-CO, BFF por shell, padrão 05 §3)

- **Residente/copropietario** (`features/residente/`): «Mi cuenta» —
  saldo vivo, fatura do mês linha a linha com a explicação `basis`
  («Cuota fija aprobada en asamblea» / «Coeficiente 19,25 %»), pronto
  pago com data e valor do desconto, mora causada detalhada, botão
  pagar (intent M9), histórico de pagos/recibos, saldo a favor quando
  houver. Sem jargão: nada de «charge», «run», «allocation» na tela.
- **Consejo** (`features/consejo/`, substitui o `ConsejoFinanzasPage`
  sobre 501): orçamento vs. ejecutado, preview de emissão com totais
  por componente e exceções, aprovação de config/orçamento/levy,
  fundo (causado/recaudado/disponível + suspensão), aging agregado
  **sem** expor dado pessoal além do necessário (E03), saídas do fundo
  em dupla aprovação.
- **Administradora L1** (`features/administracion/`): semáforo por
  conjunto (modelo vigente, % recaudo do mês, mora por faixas, fundo,
  cobertura fijo×orçamento), fila de exceções (emissão bloqueada §5.5,
  pagamento sem imputar, config vencendo), drill-down auditado ao
  conjunto; configurar modelo com simulação comparativa fixo×rateio
  antes de levar à assembleia. Fecha parte do 0/12 da administradora
  (B1.10) sem prometer as 12 telas aqui.
- **Plataforma** (`features/plataforma/`): só agregado operacional do
  SaaS (conjuntos por modelo, runs emitidos/falhados, volume) **sem**
  dado financeiro de unidade/residente — suporte diagnostica «emissão
  bloqueada por coeficiente» sem ver quanto cada vizinho deve.
- Contador (contexto profissional-condomínio) lê statement/aging/export
  do conjunto via papel `accountant`; tela multi-conjunto do contador é
  B2.10, fora daqui.

## 10. Seed demo es-CO idempotente (um conjunto em cada modelo)

Novo módulo `apps/api/src/db/seed/modules/billing.ts`, IDs estáveis,
`onConflictDoNothing`, roda 2× sem duplicar (teste de seed existente):

- **CO_A «Conjunto Residencial Dev A» — modelo `coeficiente`:** 6
  unidades com coeficientes 22,5/19,25/18,75/16,5/12,25/10,75 (soma
  100), orçamento anual $64.800.012 (mensal $5.400.001 — o peso ímpar
  exercita o maior resto, §5.2), fundo 100 bps, extra parqueadero
  $80.000 em 2 unidades, levy extraordinária «Impermeabilización de
  cubierta» $10.800.000 em 6 parcelas por coeficiente, 3 meses emitidos:
  mês 1 todos pagam, mês 2 uma unidade paga parcial, mês 3 uma em mora
  com accrual — aging e statement demonstráveis sem SQL manual.
- **CO_B «Conjunto Residencial Dev B» — modelo `fijo` A1:** coeficientes
  iguais (16,666667/16,666666 %, soma 100), presupuesto mensal
  $5.100.000 → cuota fixa congelada **$850.000/unidade** (A1 e A2
  coincidem porque os coeficientes são iguais — o seed não ensina a
  divergência como normal), fundo 150 bps ($12.750/unidade), pronto pago 300 bps
  até o dia 10 (desconto $25.500), extra salón social avulso, 1 unidade
  isenta com motivo+acta, 1 pagamento excedente gerando crédito, 1
  reversão motivada — cada regra do §7 tem um caso vivo.
- CO_C/CO_D ficam sem cobrança semeada (provam o estado «não
  configurado» e o cross-tenant: carteira de A invisível em B/C/D).

## 11. Testes (aceite técnico mínimo por fatia)

- **T-FECHA (propriedade):** rateio com alvos/coeficientes aleatórios
  (incl. T=0, T<n, coeficiente mínimo 0,000001): `Σ=T`, desvio <1 peso,
  determinismo com entrada embaralhada, monotonia. ≥1.000 casos gerados.
- **T-MODELO:** A1 congela e não muda com gasto real; A2/A3 sem
  `legal_basis_ref` não ativam e desvio vs. A1 é exibido; B1 true-up
  mensal, B2 gasto real c/ rubro não-rateável fora e teto bloqueando,
  B3 anticipo+ajuste c/ teto e parcelamento do excesso; override e
  override>alvo recusado; cobertura A2/A3<presupuesto alerta.
- **T-FUNDO:** 4 modos nos dois modelos; suspensão ao atingir teto e
  retomada; `included_in_budget` sem dupla cobrança; saída sem dupla
  aprovação recusada; saldo = soma do ledger após reversão.
- **T-EXTRA:** catálogo 3 pricings, atribuição com vigência, avulso
  fora do run, multa sem fonte recusada, levy parcela fecha total e
  método independe do modelo ordinário.
- **T-EMISSÃO:** preview não grava; emitir 2× (clique/job/retry) = 1
  run, mesmas faturas; hash igual com snapshot igual; §5.5 lista todas
  as causas; número de fatura sem buraco/duplicado sob concorrência.
- **T-CORREÇÃO:** void sem pagamento; correção com pagamento gera delta
  e crédito; período fechado recusa void; UPDATE/DELETE em ledger
  falha por grant.
- **T-TROCA:** conjunto emite 3 meses `fijo`, troca p/ `coeficiente`
  (e o inverso): saldos, fundo, extras, levy e mora atravessam;
  simulação prévia bate com a emissão real peso a peso.
- **T-PAGAMENTO:** parcial imputa na ordem D-1 (mora→capital, antigo→
  novo); webhook repetido não duplica; excedente vira crédito e aplica
  no mês seguinte; reversão restaura mora/desconto/fundo.
- **T-MORA/PRONTO:** mora com graça/teto/sem anatocismo; pronto pago
  dentro/fora do prazo, parcial com/sem proporcional, exigindo estar
  em dia; exemplos do §7.2/§7.3 como casos dourados.
- **T-SEGURANÇA:** cross-tenant em toda tabela nova (A invisível em B,
  inclusive via L1 sem vínculo ACTIVE); cross-role (residente em
  unidade alheia 403, consejo não emite, plataforma não lê fatura,
  tesorero não aprova a própria saída); policy nova `TO public`
  reprova CI (B0.3); audit presente em ativar/emitir/anular/reverter.

## 12. Aceite verificável (campo, não só CI)

1. Um conjunto real (ou réplica com coeficientes/valores reais) emite o
   mês nos **dois** modelos em simulação e o consejo escolhe vendo o
   delta por unidade; o modelo escolhido emite e o total bate com o
   Excel atual **peso a peso**, cada diferença explicada pela linha.
2. Residente paga parcial pelo canal online e vê a imputação
   (mora/capital) no estado de conta sem intervenção da administradora;
   webhook repetido não duplica.
3. Fundo de reserva: causado/recaudado/disponível conferem com o
   extrato; suspensão por teto acontece sozinha e é anunciada.
4. Correção de um mês já pago fecha com delta+crédito, sem apagar a
   fatura original — contador e revisor aprovam a trilha.
5. Checks verdes, 0 policy `TO public` nova, seed idempotente, docs da
   spec M8/M45 atualizadas no mesmo PR de cada fatia.

## 13. Épicos (dono C, estimativa, onda) — reconciliados com B1 dinheiro

Esta frente **não cria onda nem épico paralelo**: detalha o miolo de
**B1.3** (orçamento/cartera M8+M45, XL) e a metade de imputação de
**B1.4** (recaudo M9+M35, L). B1.5 (cobrança Ley 2300) consome aging/
mora daqui; B2.1 (contábil/DIAN) consome os eventos — nenhum dos dois
entra nestes épicos.

| Épico | Dono C | Escopo | Depende | Est. | Aceite |
|---|---|---|---|---|---|
| E-COB-1 Configuração e orçamento | Database | F1 (7 tabelas), config versionada c/ vigência, fee-rules, orçamento, simulação fixo×rateio | B0.5, M1 coeficiente | 3 sem | Ativar os 2 modelos no seed; simulação = emissão futura |
| E-COB-2 Motor e emissão | Design Patterns + Database | Motor maior-resto, preview/emitir idempotente, fatura/linhas/charges (F2) | E-COB-1 | 4 sem | T-FECHA/T-EMISSÃO; mês fecha ao peso |
| E-COB-3 Fundo, extras e extraordinária | Database | 4 modos de fundo + suspensão, catálogo/atribuições, levy | E-COB-2 | 3 sem | T-FUNDO/T-EXTRA nos dois modelos |
| E-COB-4 Pagamento e imputação | Integrações + Database | F3, intent c/ unidade/fatura, webhook→imputação, parcial/crédito/reversão, ledger do fundo | E-COB-2, B1.4 pasarela | 4 sem | Cuota→pago→imputado sem duplicar |
| E-COB-5 Mora, pronto pago e correção | FDE + Database | Accrual, desconto condicional, void/correção delta, estado de conta/paz y salvo (leitura) | E-COB-4 | 2 sem | T-MORA/PRONTO/T-CORREÇÃO; exemplos dourados |
| E-COB-6 Telas e seed completo | System Designer + FDE | Residente/consejo/L1/plataforma (§9), seed CO_A/CO_B, copy es-CO | E-COB-2..5 | 3 sem | Aceite de campo §12 com consejo real |

**Total ≈19 sem-equipe.** Corte vendável mínimo: E-COB-1+2+4 (11 sem)
emite e baixa cuota nos dois modelos; fundo/extras (E-COB-3) entram
antes de vender a conjunto que já cobra fundo/extra no Excel — ou seja,
na prática, antes do primeiro piloto sério. Ordem dentro da Onda 1:
depois de B0.5/B0.6 (papéis/audit) e em paralelo a B1.1 (M74 avisa a
fatura) e B1.6 (assembleia aprova orçamento/modelo); B1.7 rendição só
promete depois de E-COB-4 fechar um mês (regra já registrada no
blueprint 03 §5).

### 13.1 Entrada pronta para o backlog (o centro reconcilia — não editado aqui)

```markdown
## Modelos de cobrança a residentes — fixo × rateio, fundo e extras (2026-12-12, ordem do Julio)
**Sem módulo novo:** detalha o miolo de B1.3 (M8 carteira + M45 fundos) e a
imputação de B1.4 (M9); B1.5 consome aging/mora, B2.1 consome eventos.
Dois modelos de cuota ordinária por copropiedad com vigência versionada —
`fijo` A1 (presupuesto÷12×coeficiente congelado; A2/A3 declarado c/ base
e desvio exibido) e `coeficiente` B1–B3 (presupuesto/gasto real/anticipo+
true-up rateado por maior resto, fecha ao peso, resíduo 0, desvio <1
peso/unidade) — com fundo de reserva
(4 modos, suspensão por teto, ledger segregado M45) e taxas extras
(catálogo+atribuição, cuota extraordinária por método próprio) idênticos
nos dois modelos. Emissão mensal idempotente c/ preview e hash de
snapshot; correção por delta sem apagar histórico; pagamento parcial,
mora sem anatocismo, pronto pago condicional e crédito a favor em
ledgers append-only. 18 tabelas novas + `payment_intents` estendida, 22
contratos Zod, 26 rotas, telas residente/consejo/L1/plataforma, seed
CO_A rateio + CO_B fixo. 6 épicos E-COB-1..6, ~19 sem-equipe, Onda 1
dentro de B1.3/B1.4 (corte E-COB-1+2+4 = 11 sem). Spec executável em
`03-spec-executavel.md`. Migration em 3
fatias na fila viva, sem slot prometido; regra C `TO gestiaph_app`.
**Gate:** percentuais/tetos legais (fundo art. 35, mora art. 30, cuota
fixa vs. regulamento) são config provisória até revisão jurídica/contábil
CO; quota não é fatura eletrônica DIAN.
```

## 14. Riscos, gates e decisões

| # | Item | Tratamento nesta spec |
|---|---|---|
| R1 | «Igual para todos» com coeficientes diferentes (impugnável, caso real em 01 §3.1) | A2/A3 só com `legal_basis_ref`, desvio vs. A1 exibido e marca `equal_declared` auditável; nunca default, nunca vendido como equivalente ao A1 |
| R2 | Fundo: 1%/50% são leitura provisória (art. 35 não lido na fonte) | Defaults injetáveis via `jurisdiction_rule`/config, warning duro abaixo do mínimo; `validateReservePolicy` já marca provisório |
| R3 | Mora acima do teto de usura | Teto de jurisdição valida na ativação; sem teto cadastrado, config não ativa com mora > 0 (fail-closed) |
| R4 | Coeficiente soma 100 (M1) vs. fração 0,5 do quórum (M10) — inconsistência real do repo | Motor normaliza por `S=Σw_i` (§5.2), imune à escala; centro deve reconciliar M1×M10 fora daqui |
| R5 | Dinheiro na conta errada / plataforma vendo fatura | Merchant por NIT é B1.4; aqui: plataforma sem leitura financeira de unidade (§8.3), L1 só com vínculo ACTIVE |
| R6 | Multa virar sanção sem devido processo | `requires_source` + M25; catálogo não sanciona |
| R7 | Fatura interna confundida com FE DIAN | Nome «cuenta de cobro», sem CUFE/numeração DIAN; FE só exploração (B2.1/E07) |
| D-J | Decisões só do Julio | Nenhuma bloqueia E-COB-1..6. Recomendação registrada: default de conjunto novo = **A1 fixo por coeficiente** (regra geral da PH, 01/02); rateio B3 como escolha explícita com acta e capital de giro — o onboarding pergunta, não presume |

---

**Assinatura:** Database C + Design Patterns C + Architect C — desenho
pronto para o centro fatiar em PRs por E-COB/fatia de migration,
respeitando a fila viva e um dono por arquivo/PR. Nenhum arquivo do
backlog ou do clone foi editado por esta frente.
