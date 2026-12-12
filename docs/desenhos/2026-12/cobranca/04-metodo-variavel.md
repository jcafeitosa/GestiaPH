# Método variável de cobrança — cuota que acompanha o custo real do mês

**Esclarecimento do Julio (2026-12-12 14:12 -05):** no "rateio" podemos dar
outro nome ao método, e o valor mensal do condomínio pode variar conforme os
custos não fixos, assim como acontece em qualquer empresa ou residência.

**Leitura do centro:** o esclarecimento não muda a base legal já desenhada
(anexos 01–03) — muda o enquadramento do produto. O método variável não é uma
exceção tolerada nem um híbrido disfarçado de fixo: é um dos dois modos
principais, com nome próprio, em que a cuota de cada mês nasce do custo real
daquele mês. O que a lei fixa continua fixo: quem aprova a regra (assembleia,
Ley 675 art. 38) e em que proporção cada unidade paga (coeficiente de
copropiedad, art. 25-3, ou módulo de contribuição, art. 31). O que varia é a
base temporal: custo real liquidado, não presupuesto congelado.

**Assinatura:** System Designer C + FDE C (desenho e campo), Architect C +
Database C (spec), Security C (limites legais). Autonomia total sob a Lume.

---

## 1. Nome do método

### 1.1 Recomendação

| Uso | Nome |
|---|---|
| Nome do método (produto, contrato, ata) | **Cuota variable por liquidación de costos** |
| Como o residente vê (app, cuenta de cobro, extrato) | **Cuota variable** — com a linha de origem: *"Liquidación de costos de [mes]"* |
| Par como o residente vê | **Cuota fija mensual** × **Cuota variable por costos** |
| Identificador técnico (código, contratos, enum) | `fixed` × `variable_liquidation` — sem letras A/B |

A última linha corrige uma inconsistência real do material anterior: o anexo
02 chama fixo de Modelo A e rateio de Modelo B, mas o seed da spec (anexo 03)
rotula `CO_A` = rateio e `CO_B` = fixo. Letra não carrega significado e já
divergiu uma vez; o produto usa nome que se explica sozinho, e A/B sai da
copy, dos contratos e do seed (ajuste registrado em §8).

### 1.2 Alternativas avaliadas

| Nome candidato | Veredito |
|---|---|
| **Cuota variable por liquidación de costos** | ✅ Recomendado. Diz as três coisas que o residente precisa saber: varia, nasce de liquidação (fechamento com evidência) e é custo, não margem. "Liquidación" já é palavra do vocabulário contábil/administrativo colombiano. |
| Expensas por liquidación mensual | Bom, mas "expensas" é termo jurídico que o residente não usa no dia a dia; serve como subtítulo formal na ata, não como nome de tela. |
| Cuota por costos reales | Curto e honesto; perde o sinal de que há fechamento mensal auditável. Aceitável como forma curta interna. |
| Cuota ajustable / cuota dinámica | ❌ "Ajustable" sugere que a administração ajusta quando quer; "dinámica" é jargão de precificação. Ambos escondem a regra e geram desconfiança. |
| Prorrateo / rateio | ❌ "Prorrateo" em es-CO é compreensível mas soa a repartição arbitrária de um bolo; não diz que o bolo é o custo real do mês. Era o nome provisório do Julio, substituído por este desenho. |
| Cuota según consumo | ❌ Confunde com medição individual (água/energia da unidade). Aqui o custo é comum e a fração é o coeficiente, não o consumo da unidade. |

### 1.3 Copy de escolha (onboarding / assembleia)

O conjunto escolhe um dos dois modos com esta explicação, em es-CO, sem letra
nem jargão:

> **Cuota fija mensual** — Paga el mismo valor cada mes durante la vigencia.
> Se calcula del presupuesto anual aprobado. Si los costos reales son mayores,
> la diferencia se cubre con caja, fondo o cuota extraordinaria aprobada.
>
> **Cuota variable por costos** — Cada mes paga su fracción (según su
> coeficiente) de los costos reales del mes anterior: vigilancia, aseo,
> servicios de zonas comunes, mantenimiento e insumos, con el detalle rubro
> por rubro en su cuenta de cobro. El valor sube y baja con los costos, como
> en una casa o una empresa. La asamblea aprueba de antemano qué rubros entran
> y hasta qué techo mensual se puede liquidar.

---

## 2. O desenho em uma página

```
Assembleia aprova (uma vez por vigência, em ata):
  presupuesto por rubrica  +  regra de liquidação  +  banda/teto
                │
Mês M: custos acontecem (contratos, serviços, manutenção, insumos)
                │  cada custo com evidência: fatura, medição, contrato
Fechamento (dia 1–5 de M+1): agente monta o pacote, humano confere
                │  custo sem evidência não entra; extraordinária não entra
Emissão (M+1): cuota da unidade = custo liquidável do mês M × coeficiente
                │  + fondo de imprevistos (linha própria) + extras
Residente vê: total do conjunto por rubrica → sua fração → sua cuota
```

Três invariantes, herdados dos anexos 01–03 e testáveis:

1. **Proporção nunca varia:** coeficiente (ou módulo) sempre. O método muda o
   total do mês, nunca quem paga quanto em relação aos outros.
2. **Soma fecha ao peso:** Σ cuotas do run = custo liquidável do mês, pelo
   maior-resto (anexo 02 §3.4).
3. **Emissão é ato humano:** agente prepara o fechamento com evidência;
   responsável aprova e emite. Dinheiro nunca automático.

---

## 3. Custos fixos × não fixos — catálogo de rubricas

A classificação não é decorativa: ela decide o que a assembleia aprova como
valor, o que aprova como faixa e o que nem entra na liquidação ordinária.
Cada rubrica do presupuesto recebe uma classe na configuração do conjunto
(`budget_line.cost_class`, §8):

| Classe | Natureza | Exemplos | O que a assembleia aprova | Como liquida |
|---|---|---|---|---|
| **F1 · Fixo contratual** | Valor de contrato, igual todo mês | Vigilância (contrato mensal), aseo (contrato), honorários da administradora, contador, software, prima de seguro mensalizada | Valor mensal do contrato | Valor do contrato causado no mês; reajuste só quando o contrato reajusta, com o documento anexado |
| **F2 · Semifixo** | Base fixa + parcela que oscila | Vigilância/aseo com horas extras e relevos, portería com recargos, manutenção com contrato base + chamados | Base + faixa mensal da parcela variável | Base + parcela real evidenciada (novedades de folha, ordem de serviço) |
| **V1 · Variável medido** | Consumo medido por fatura/medição | Energia e água de zonas comuns, gás, internet por consumo, combustível da planta | Estimado mensal + faixa (teto) | Valor da fatura do período de competência, com a fatura anexada |
| **V2 · Variável por evento** | Acontece quando acontece | Manutenção corretiva (bomba, portão, ascensor), insumos de aseo/piscina/jardinagem, reparos menores, poda, fumigação avulsa | Envelope mensal/anual por rubrica (teto) | Custo real causado com ordem de serviço + fatura; sem ordem, não liquida |
| **E1 · Estacional programado** | Previsível, concentrado em meses certos | Prima de seguro anual, manutenção preventiva semestral, pintura de fachada programada, revisão de ascensor | Valor anual e regra: mensalizar ou liquidar no mês | Recomendação: mensalizar (1/12 por mês) para não criar pico; liquidar no mês só se a ata disser expressamente |
| **X · Não liquidável no ordinário** | Não é custo ordinário do mês | Obra e melhoria (cuota extraordinaria), multa, uso individual (parqueadero atribuído, salão), gasto sem suporte, despesa de outro período já liquidada | Objeto próprio, fora da liquidação | Nunca entra; o sistema bloqueia e aponta a natureza correta (§7.3) |

Regras do catálogo:

- **Toda rubrica liquidável tem dono e evidência-tipo** definidos na
  configuração: quem lança, qual documento prova (fatura DIAN do fornecedor,
  medição, contrato, ordem de serviço com foto), e qual o teto da faixa.
- **Rubrica nova no meio da vigência** (ex.: passou a pagar jardineiro) só
  entra na liquidação depois de aprovada pelo consejo dentro da banda, ou
  pela assembleia se estourar a banda — nunca por lançamento silencioso do
  administrador. O fechamento marca rubrica nova como exceção (§5).
- **Fundo de imprevistos não é rubrica de custo:** é linha própria da fatura,
  ≥1% do presupuesto (art. 35), igual nos dois modos (anexo 02 §5). Não
  financia volatilidade ordinária (§6.2).
- **Taxas extras seguem as três naturezas** já desenhadas (extraordinária,
  uso/exploração, multa) e aparecem como linhas próprias nos dois modos.

---

## 4. Fechamento mensal de custos reais

### 4.1 Competência, não caixa

Liquida o custo **causado** no mês M (devengo), não o pago no mês M:

- Fatura de energia com período de consumo em M entra em M, mesmo vencendo
  em M+1.
- Contrato de vigilância de M entra em M, mesmo se a empresa fatura em M+1.
- Pagamento antecipado (ex.: prima anual paga em janeiro) entra pela regra
  E1 aprovada (mensalizado), não de uma vez no caixa de janeiro.
- Custo causado em M cuja fatura chega depois do fechamento entra no mês
  seguinte como **ajuste identificado** ("costo de [mes] liquidado en
  [mes+1]"), nunca reabre o run fechado.

É a mesma regra do anexo 02 §3.2, agora como regra central do método: sem
competência, o variável vira caixa disfarçado e o residente paga o atraso de
faturamento do fornecedor como se fosse custo do mês.

### 4.2 Evidência obrigatória

Nenhum custo entra na liquidação sem documento ligado ao lançamento:

| Rubrica | Evidência mínima |
|---|---|
| F1 contratual | Contrato vigente + fatura/conta de cobro do mês |
| F2 semifixo | Contrato + novedades (horas extras, relevos) com registro |
| V1 medido | Fatura do serviço público com período e consumo |
| V2 por evento | Ordem de serviço (abertura, foto antes/depois quando aplicável) + fatura do fornecedor |
| E1 estacional | Documento do valor anual + regra de mensalização da ata |

Custo sem evidência fica em **bolsa de pendentes** visível ao consejo: não
liquida, não some. Se a evidência não chega em X dias (config, sugestão 60),
o lançamento expira da bolsa e só volta com aprovação do consejo — impede
acumular "custos" velhos e despejar num mês só.

### 4.3 Calendário e defasagem

| Dia | O que acontece |
|---|---|
| Mês M | Custos acontecem e são lançados com evidência ao longo do mês |
| Dia 1–3 de M+1 | Corte: agente monta o pacote de fechamento (total por rubrica, comparação com estimado/faixa, exceções) |
| Dia 3–5 de M+1 | Administrador confere; consejo aprova se houver exceção (§5.2) |
| Dia 5–8 de M+1 | Emissão da cuenta de cobro: "Liquidación de costos de M" + fundo + extras; aviso M74 |
| Vencimento | Configurável (ex.: dia 15 de M+1, pronto pago até dia 10 — prática de campo, anexo 02b) |

A defasagem de um mês é estrutural: só se liquida custo que já aconteceu.
Consequência de caixa que o desenho assume em vez de esconder: **o conjunto
financia o primeiro mês**. Onboarding do método exige capital de giro
registrado em ata — saldo inicial de operação ou primeira cuota de arranque
igual à cuota de referência do presupuesto, aplicada como anticipo e
compensada na primeira liquidação (não é cobrança extra; é o mesmo dinheiro
entrando um mês antes). Sem isso, o método quebra no primeiro mês, como já
apontado para o B2 puro no anexo 02 §3.1. A diferença agora: isso é requisito
de ativação do modo no produto (checklist de onboarding), não recomendação.

Variante sem defasagem, para quem não quer financiar o mês: **anticipo +
ajuste** (o antigo B3) continua disponível como opção de suavização (§6.1),
mas deixa de ser "a forma vendável" e passa a ser o que é: uma opção.

---

## 5. Banda aprovada: o ato legitimador cobre a variação

### 5.1 O problema que a banda resolve

A assembleia aprova presupuesto e cuotas (art. 38). Se aprovasse um número
único e fechado, toda variação mensal seria, em tese, cobrança sem ato que a
sustente — foi o risco nomeado no anexo 01 para o rateio puro. A solução não
é fingir que o valor é fixo: é a assembleia aprovar, em ata, **a regra e a
faixa dentro da qual a liquidação mensal pode variar sem nova assembleia**.
Dentro da banda, a cuota variável está legitimada pelo ato; fora dela, para.

### 5.2 Desenho da banda (três tetos, o menor que estourar trava)

| Teto | O que limita | Sugestão de piloto (config, ata decide) |
|---|---|---|
| **Teto por rubrica** | Cada rubrica V1/V2/F2 liquida até o topo da sua faixa aprovada | Estimado +30% por rubrica/mês |
| **Teto mensal do conjunto** | Total liquidável do mês | Presupuesto mensal de referência +15% |
| **Teto acumulado da vigência** | Soma liquidada no ano vs. presupuesto anual aprovado | Presupuesto anual +5% (contingência aprovada em ata) |

Comportamento ao estourar — desenhado para nunca cobrar sem ato e nunca
esconder custo:

1. **Dentro da banda:** liquida normal. Consejo vê o fechamento; aprovação
   dele só é exigida se houver exceção (rubrica nova, evidência faltante
   acima de valor configurado, desvio de rubrica > faixa).
2. **Estoura teto de rubrica ou mensal, mas acumulado anual tem folga:**
   liquida até o teto; o excedente vai para **bolsa de liquidação diferida**,
   visível no extrato do consejo e resumida ao residente ("costos del mes
   pendientes de aprobación: $X"), e entra nos meses seguintes conforme a
   folga — com parcelamento automático do excedente em até N meses (config)
   para não criar pico. Consejo pode aprovar liberar acima do teto mensal
   uma vez, registrado; repetição vira pauta de assembleia.
3. **Estoura o acumulado anual:** para de liquidar acima do presupuesto.
   O excedente só entra por um dos caminhos legais já desenhados: fundo de
   imprevistos se for imprevisto e a assembleia aprovar o uso (art. 35),
   cuota extraordinaria se o fundo não alcança (70% se >4×, art. 46), ou
   reforma do presupuesto com nova banda prospectiva. O sistema apresenta o
   pacote com as três opções e os números; humano decide, assembleia aprova.
4. **Mês abaixo do estimado:** liquida o custo real menor, sem piso. Cuota
   variável que só sobe não é variável — é fixo com surpresa. Mês barato
   aparece barato na fatura, e é isso que constrói confiança no método.

A banda é configuração versionada com vigência e referência à ata
(`billing_policy` + faixas por rubrica, §8). Mudar banda é mudar regra de
cuota: assembleia, nunca toggle do administrador.

---

## 6. Suavização opcional — sem virar fixo disfarçado

Volatilidade é o preço honesto do método; suavizar é legítimo se for
transparente e com acerto. Duas opções, ambas desligadas por padrão:

### 6.1 Anticipo + ajuste (antigo B3)

Residente paga anticipo mensal igual à cuota de referência e, a cada
trimestre (config), o ajuste do desvio acumulado — a favor ou contra, com
teto por ajuste e parcelamento do excesso. É o modo para conjunto que quer
previsibilidade de caixa do residente sem abrir mão da verdade do custo.
Na fatura, anticipo e ajuste são linhas separadas e nomeadas; o extrato
mostra o custo real do trimestre por rubrica do mesmo jeito.

### 6.2 Reserva de estabilização (não confundir com fundo de imprevistos)

Envelope voluntário, aprovado em assembleia, alimentado nos meses abaixo do
estimado (ex.: completa até o estimado) e usado nos meses acima, com teto de
saldo (ex.: 0,5× presupuesto mensal) e ledger próprio, visível. Regras duras:

- **Não é o fondo de imprevistos** (art. 35): aquele é obrigatório, tem uso
  aprovado em assembleia e não financia volatilidade ordinária. Misturar os
  dois é a divergência "fundo como caixa" já recusada no anexo 02b.
- Saldo, entrada e saída aparecem na cuenta de cobro do mês ("reserva de
  estabilización: +$X / −$Y, saldo $Z"). Reserva invisível = fixo disfarçado.
- Acerto obrigatório no fim da vigência: saldo remanescente vira crédito
  rateado por coeficiente ou entra no presupuesto seguinte como linha
  explícita, conforme a ata. Nunca fica retido sem dono.
- Média móvel pura (cobrar média de 3 meses sem ledger de saldo) é
  **recusada**: sem saldo por liquidar visível, ninguém sabe quanto deve a
  quem, e o método perde exatamente a transparência que o justifica.

---

## 7. Transparência, riscos e proteções

### 7.1 O que o residente vê

A cuenta de cobro do método variável mostra, além das linhas de fundo e
extras (iguais ao fixo):

```
Liquidación de costos de marzo — total del conjunto $31.475.333
  Vigilancia y aseo (contratos)        $21.000.000
  Servicios zonas comunes              $ 5.125.333
  Mantenimiento correctivo             $ 2.600.000
  Insumos                              $ 1.050.000
  Otros costos operativos              $ 1.700.000
Su coeficiente: 1,20%  →  Su cuota variable de marzo: $377.704
(mes anterior: $343.710 · variación +9,9% — servicios y mantenimiento)
```

- Total do conjunto por rubrica, coeficiente da unidade e a multiplicação —
  o residente refaz a conta com uma calculadora.
- Variação vs. mês anterior com a rubrica que explica a maior parte dela,
  gerada pelo agente a partir do fechamento, aprovada pelo humano que emite.
- Acesso ao pacote de fechamento resumido (rubricas e evidências) no app;
  documento completo conforme política de dados do conjunto (fatura de
  fornecedor é do conjunto, não dado pessoal de residente).
- Bolsa de diferidos e reserva de estabilização, quando existirem, em linha
  própria — nada de custo escondido para "o mês que vem".

### 7.2 Volatilidade e inadimplência

- **Comunicação antes da primeira fatura:** onboarding mostra simulação com
  12 meses de custos reais do próprio conjunto (ou estimados) nos dois
  modos, incluindo o pior mês — conjunto escolhe sabendo o tamanho da
  oscilação. Simulação já prevista na spec (E-COB-1); aqui ela vira
  requisito de ativação do modo variável.
- **Pronto pago** continua aplicável sobre a cuota variável liquidada
  (desconto orçado, anexo 02 §2.4); mora com o mesmo teto legal (1,5× IBC).
- **Pico legítimo** (mês de corretiva grande dentro da banda): parcelamento
  do excedente acima de X% da cuota de referência é oferecido na própria
  fatura (config da ata), sem precisar renegociar caso a caso.
- **Inadimplência não muda de natureza:** título executivo pelo certificado
  do administrador discriminado quota a quota (art. 48) vale igual; a
  liquidação com evidência fortalece, não enfraquece, a cobrança.

### 7.3 Extraordinária disfarçada de variável

O risco clássico: obra ou melhoria lançada como "mantenimiento" para fugir
da assembleia e do quórum de 70%. Proteções em camadas:

1. **Classificação na origem:** ordem de serviço de V2 exige tipo
   (correctivo / preventivo / mejora). "Mejora" não liquida no ordinário —
   o sistema roteia para extraordinária.
2. **Limiar por evento:** custo único acima de valor configurado (ex.: 10%
   do presupuesto mensal) exige aprovação do consejo antes de liquidar,
   mesmo dentro da banda, com foto e justificativa.
3. **Agente sinaliza, humano decide:** agente compara rubrica vs. histórico
   e vs. faixa e marca desvio anômalo no pacote; quem classifica em última
   instância é o responsável humano, registrado. Agente nunca reclassifica
   sozinho para fazer caber na banda.
4. **Trilha completa:** lançamento, evidência, classificação, aprovador e
   run ficam ligados no ledger append-only; revisor fiscal e consejo veem a
   cadeia inteira.

### 7.4 Custo sem evidência e custo inflado

- Sem evidência não liquida (§4.2) — regra de sistema, não de boa vontade.
- Fornecedor recorrente com fatura sistematicamente acima do contrato/faixa
  gera exceção no fechamento e entra no relatório do consejo; marketplace e
  licitações (M43) são o caminho de correção, fora deste desenho.
- Quem lança não aprova o próprio fechamento quando há exceção: separação
  administrador × consejo configurável, registrada no run.

---

## 8. Spec — delta sobre o anexo 03

Sem módulo novo e sem tabela nova além de ajustes: o método variável usa o
que a spec já desenhou (`billing_policy`, `budget`/`budget_line`,
`billing_run` + `billing_run_expense_line`, motor maior-resto). Delta:

| Item | Ajuste |
|---|---|
| Enum de modelo | `fixed` \| `variable_liquidation` (+ opção `advance_adjustment` como suavização §6.1); remover rótulos A/B e corrigir seed `CO_A`/`CO_B` para nomes (`seed_fixed`, `seed_variable`) |
| `budget_line` | + `cost_class` (F1/F2/V1/V2/E1/X), `estimated_monthly`, `band_ceiling_monthly`, `evidence_kind`, `owner_role` |
| `billing_policy` | + banda: `monthly_ceiling_pct`, `annual_ceiling_pct`, `deferral_max_months`, suavização (`none`/`advance_adjustment`/`stabilization_reserve`) com parâmetros; referência à ata obrigatória para ativar variável |
| `billing_run_expense_line` | + `cost_class`, `evidence_ref` obrigatório para liquidar, `competence_period`, estado (`liquidated`/`deferred`/`pending_evidence`/`rejected`) com motivo |
| Bolsa de diferidos | Derivada das linhas `deferred` (sem tabela de saldo, invariante I6 do anexo 03); liberação gera linha de ajuste identificada no run seguinte |
| Reserva de estabilização | Ledger próprio append-only reutilizando o padrão do fundo (M45), `fund_kind = stabilization`, separado do `imprevistos` |
| Ativação do modo | Checklist de onboarding: ata com banda, capital de giro registrado, simulação de 12 meses apresentada, rubricas classificadas com evidência-tipo |
| Testes novos | T-VAR-1 fechamento 3 meses ao peso (§9); T-VAR-2 custo sem evidência não liquida; T-VAR-3 teto mensal difere excedente e libera com folga; T-VAR-4 teto anual bloqueia e exige caminho legal; T-VAR-5 mejora roteia para extraordinária; T-VAR-6 mês abaixo do estimado liquida menor, sem piso; T-VAR-7 reserva de estabilização acerta no fim da vigência |

Épicos: o delta entra nos E-COB existentes — classificação/banda no E-COB-1,
fechamento/bolsa no E-COB-2, reserva no E-COB-3, copy/simulação no E-COB-6 —
estimativa **+2 sem-equipe** sobre as ~19 (total ~21), sem fatia de migration
nova além das 3 já previstas. Gate jurídico/contábil CO do anexo 01 segue
valendo, incluindo validar a banda como ato legitimador suficiente.

---

## 9. Exemplo numérico — 3 meses variando, fechando ao peso

Mesmo conjunto do anexo 02 §7: 100 unidades (60 tipo A coeficiente 0,80% ·
30 tipo B 1,20% · 10 tipo C 1,60%), presupuesto de referência
$30.000.000/mês, fondo de imprevistos 5% = $1.500.000/mês (linha própria,
igual nos dois modos, fora da tabela abaixo). Banda ilustrativa: teto mensal
+15% = $34.500.000; teto acumulado da vigência +5%.

### 9.1 Custo real liquidável por rubrica

| Rubrica (classe) | Mês 1 | Mês 2 | Mês 3 |
|---|---:|---:|---:|
| Vigilância + aseo + administração (F1) | $21.000.000 | $21.000.000 | $21.350.000 |
| Serviços zonas comuns — energia/água (V1) | $3.842.517 | $5.125.333 | $6.418.206 |
| Manutenção corretiva (V2) | $1.450.000 | $2.600.000 | $3.350.000 |
| Insumos (V2) | $850.000 | $1.050.000 | $1.200.000 |
| Outros operativos (F2) | $1.500.000 | $1.700.000 | $1.600.000 |
| **Total liquidável do mês** | **$28.642.517** | **$31.475.333** | **$33.918.206** |
| Vs. presupuesto de referência | −4,5% | +4,9% | +13,1% |

Mês 3 é o mês caro (energia + corretiva de bomba), ainda dentro do teto
mensal de $34.500.000; acumulado do trimestre $94.036.056 vs. $90.000.000 de
referência (+4,5%), dentro da banda anual ilustrativa. Se o ritmo do mês 3
se repetisse, o teto acumulado travaria no segundo trimestre e o caminho
seria reforma de presupuesto — o sistema projeta e avisa antes, não depois.

### 9.2 Cuota por unidade (maior-resto, fecha ao peso)

| Tipo | Mês 1 | Mês 2 | Mês 3 | Fixo (comparação) |
|---|---:|---:|---:|---:|
| A (0,80%) ×60 | $229.140 | 43 un. $251.803 · 17 un. $251.802 | 56 un. $271.346 · 4 un. $271.345 | $240.000 |
| B (1,20%) ×30 | 7 un. $343.711 · 23 un. $343.710 | $377.704 | $407.018 | $360.000 |
| C (1,60%) ×10 | $458.281 | $503.605 | $542.691 | $480.000 |

Conferência mês 1: 60×229.140 + 7×343.711 + 23×343.710 + 10×458.281 =
**$28.642.517** ✓. Mês 2 confere com o anexo 02 §7.2 ($31.475.333, resíduo
73) ✓. Mês 3: 56×271.346 + 4×271.345 + 30×407.018 + 10×542.691 =
**$33.918.206** ✓.

### 9.3 Leitura para o residente tipo B

| | Mês 1 | Mês 2 | Mês 3 | Trimestre |
|---|---:|---:|---:|---:|
| Cuota variable | $343.710 | $377.704 | $407.018 | $1.128.432 |
| Cuota fija (se fosse o modo) | $360.000 | $360.000 | $360.000 | $1.080.000 |
| Diferença | −$16.290 | +$17.704 | +$47.018 | +$48.432 (+4,5%) |

O residente pagou menos no mês barato e mais no mês caro, sempre 1,20% do
custo real, com a rubrica que explica cada variação na fatura. No fixo,
pagaria $360.000 nos três meses e o conjunto absorveria a diferença de
$4.036.056 do trimestre via caixa/fundo/extraordinária — o custo é o mesmo;
o que muda é quem sente a variação e quando. É exatamente a escolha que a
assembleia faz ao optar pelo método, com a simulação na mesa.

---

## 10. Números crus

2 modos com nome de produto (cuota fija mensual × cuota variable por
liquidación de costos) · 6 classes de rubrica (F1/F2/V1/V2/E1/X) · 3 tetos de
banda (rubrica/mensal/acumulado) · defasagem estrutural de 1 mês com capital
de giro como requisito de ativação · exemplo 3 meses fechando ao peso
($28.642.517 / $31.475.333 / $33.918.206) · delta de spec sem tabela nova,
+2 sem-equipe sobre ~19 · 7 testes novos T-VAR.
