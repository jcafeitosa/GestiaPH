# GestiaPH — Desenho dos modelos de cobrança a residentes

> **Auditoria B (2026-12-12) — D21:** todo contato de saída ao residente (emissão, lembrete, mora, comunicado) gera registro no SAC antes/junto do envio; M74/Baileys transporta, SAC registra. Este anexo é anterior à D21 e não tinha SAC.

**Time:** System Designer + Architect (C assinando) · **Coordenação:** Lume (centro) · **Data:** 2026-12-12
**Decisão do Julio:** duas formas de cobrança — **valor fixo mensal** ou **rateio**; nos dois, **fundo de reserva ativável** e **taxas extras**.
**Pesquisa de campo:** [02b-pesquisa-campo.md](02b-pesquisa-campo.md) — prática real na Colômbia e concorrentes, com fontes.
**Base interna:** blueprint B1 dinheiro (`../blueprint/03-servicos-dinheiro-legal.md` E01–E03), dashboards (7 contextos), autonomia do agente (dinheiro nunca automático; agente prepara, humano aprova emissão), D6 WhatsApp via Baileys (não oficial, risco assumido).

> **Regra de desenho (reforço do Julio, 2026-12-12):** os modos nascem da **lei**, não do mercado. Cada modo/variante cita o artigo da **Ley 675 de 2001** (ou norma correlata) que o sustenta ou o limite que respeita, separando três camadas: **[LEI]** obrigação legal · **[REG/ASM]** espaço do regulamento de PH / assembleia · **[PRODUTO]** escolha nossa. Onde a prática de mercado diverge da lei, o desenho segue a lei e nomeia a divergência (§9 e 02b §7). Isto não é assessoria jurídica: gates de asesor do blueprint (teto de juros, Ley 2300 × expensas) continuam valendo antes de prometer.

---

## 0. Tese em uma página

1. **Os dois modelos do Julio são os dois lados do mesmo objeto legal.** A Ley 675 manda: assembleia aprova **presupuesto anual** e **cuotas ordinarias/extraordinarias** (art. 38 num. 2 e 4); cada proprietário contribui **segundo o coeficiente de copropiedad**, salvo **módulos de contribución** do regulamento (art. 25 num. 3). O **Modelo A (fixo)** é a cuota derivada do presupuesto aprovado, congelada no período — é o modo legal padrão colombiano. O **Modelo B (rateio)** é a mesma obrigação liquidada sobre a despesa real (ou presupuesto com ajuste/true-up) — legal se a assembleia aprovar a regra de liquidação e o teto, porque o que a lei fixa é *quem decide* (assembleia) e *em que proporção* (coeficiente/módulo), não que o valor seja imutável mês a mês.
2. **"Igual para todos" não é um terceiro modelo legal: é um coeficiente igual.** Se todas as unidades têm o mesmo coeficiente (casas idênticas, regulamento assim), fixo-igual = coeficiente. Se os coeficientes diferem e mesmo assim cobra-se igual, isso **diverge do art. 25 num. 3** salvo módulo de contribuição válido no regulamento — o produto permite configurar, mas marca o risco e exige registro da base (regulamento/ata) antes de emitir (§2.2).
3. **Fundo de reserva = fondo de imprevistos do art. 35**, não invenção de produto: recargo **≥1% do presupuesto anual de gastos comunes**, assembleia pode suspender ao atingir **50% do presupuesto ordinario anual**, uso com aprovação da assembleia (art. 38 num. 11) e cuota extraordinária só quando o fundo **não alcança** (art. 35 parágrafo). "Ativável" no produto = ativar acima do mínimo, com %/valor, meta e pausa — nunca abaixo do piso legal, salvo os casos potestativos da própria lei (VIS ≤5 unidades, art. 25 par. 1 — configurar, não presumir).
4. **Taxas extras têm três naturezas jurídicas distintas** e o sistema não as mistura: (a) **cuota extraordinaria** (assembleia, coeficiente, 70% se >4× expensa mensal no ano — art. 46 num. 2); (b) **cobro por uso/exploração de zona comum** (parqueadero visitante, salão a terceiro — pode gerar IVA + fatura eletrônica DIAN); (c) **multa/sanção de convivencia** (só com devido processo, arts. 59–62, teto 2×/10× expensa mensal). Cobrar multa como se fosse cuota, ou salão como expensa, é a divergência de mercado que o desenho recusa.
5. **Dinheiro nunca automático** (autonomia): o agente **prepara** a liquidação (calcula, confere coeficientes somando 100%, projeta mora/pronto pago, monta o pacote), um **humano aprova a emissão** (administrador; conselho acima de teto), e só então M74/Baileys avisa. Reversão é lançamento compensatório append-only, nunca delete.
6. **Um ledger, duas políticas de liquidação.** Modelo A e B compartilham charges, ledger por unidade, fundo segregado, taxas extras, cartera, imputação de pagamento e paz y salvo. Trocar de modelo é trocar a **política de liquidação vigente** com transição auditada (§4.5), não migrar de sistema.

### Mapa legal rápido (o que sustenta cada peça)

| Peça do desenho | [LEI] Ley 675 | [REG/ASM] | [PRODUTO] |
|---|---|---|---|
| Presupuesto anual + cuotas | Art. 38 num. 2, 4 (assembleia aprova) | Rubros, vigência, reforma | Objeto presupuesto versionado, vínculo com ata |
| Proporção de cada unidade | Art. 25 num. 3 coeficiente; arts. 26 (residencial, área privada) / 27 (comercial/mixto, ponderado) | Coeficientes no regulamento (art. 5 num. 6) | Snapshot de coeficientes, soma=100% travada |
| Módulos/torres/setores | Art. 31 (comercial/mixto); art. 25 num. 3 exceção | Sectores e módulos no regulamento (art. 5 num. 5–6) | Árvore de módulos com coeficiente próprio por módulo |
| Obrigação mesmo sem usar/vazia | Art. 29 par. 2 | — | Sem isenção automática por vacância/obra |
| Solidariedade proprietário×tenedor; venda | Art. 29 (ordinárias solidárias; comprador solidário; paz y salvo p/ escritura) | Contrato de arrendamento reparte internamente | Paz y salvo verificável, saldo segue a unidade |
| Juros de mora | Art. 30: 1,5× interés bancario corriente certificado, salvo assembleia fixar menor | Assembleia pode baixar; regulamento prazos | Teto legal configurável, taxa versionada por mês, sem anatocismo |
| Fundo de imprevistos | Art. 35 (≥1%; suspensão aos 50%; uso aprovado art. 38 num. 11) | % acima do mínimo, destino aprovado | Ledger segregado, meta/pausa automática proposta |
| Cuota extraordinaria | Art. 38 num. 4; art. 46 num. 2 (70% se >4×/ano); art. 35 par. (só se fundo insuficiente) | Finalidade, parcelas, prazo | Objeto com finalidade e saldo próprio |
| Sanções/multas | Arts. 59–62 (teto 2× cada, 10× total; devido processo; quem impõe) | Condutas tipificadas no regulamento/manual | Multa só nasce de caso de convivencia concluído |
| Cobro jurídico | Art. 48 (certificado do administrador = título executivo) | — | Certificado gerado do ledger, dossiê p/ advogado |
| Pronto pago | Não regulado expressamente (nem ordena nem proíbe) | Assembleia cria e orça o desconto (art. 38) | Desconto só sobre cuota ordinária, com custo no presupuesto |
| Conta de cobro vs fatura | PH não contribuinte no objeto (art. 33); exploração gera IVA/FE (DIAN) | — | Cuota = conta de cobro; exploração = FE via PT |

---

## 1. Conceitos e objetos (compartilhados pelos dois modelos)

| Objeto | Definição | Base |
|---|---|---|
| `presupuesto` | Presupuesto anual de ingresos y gastos aprovado, versionado (inicial/reforma), rubros por conta PUC, vínculo com ata da assembleia | [LEI] art. 38 num. 2 · [PRODUTO] objeto, não planilha |
| `coefficient_snapshot` | Coeficientes vigentes por unidade (e por módulo), congelados por período; soma por escopo = 100% | [LEI] arts. 25–27, 31 · [REG] regulamento |
| `billing_policy` | Política de liquidação vigente: modelo A ou B, variante, vigência, regra de reajuste/ajuste, aprovação (ata) | [REG/ASM] assembleia · [PRODUTO] versionada |
| `billing_run` | Liquidação de um período: entradas (presupuesto ou despesa real), cálculo por unidade, arredondamento, aprovação humana, emissão | [PRODUTO] idempotente por período |
| `charge` | Cobrança individual: cuota ordinária, fundo, extraordinária, taxa extra, juros, multa — cada uma com origem, vencimento e regra própria | [LEI] natureza distinta por tipo (§6) |
| `unit_ledger_entry` | Lançamento append-only por unidade (débito/crédito, imputação, reversão compensatória) | [PRODUTO] dinheiro em centavos inteiros, sem float |
| `reserve_fund` | Fundo de imprevistos segregado: saldo, meta, recargo vigente, usos aprovados | [LEI] art. 35 |
| `extra_charge_catalog` | Catálogo de taxas extras do conjunto com natureza, aprovação e vencimento por tipo | §6 |
| `payment` / imputação | Pagamento (Wompi/Bre-B/transferência/efectivo) alocado a charges por regra registrada | §7.4 |
| `peace_certificate` | Paz y salvo com validade e código de verificação | [LEI] art. 29 |

**Invariantes (testáveis):** coeficientes somam 100% por escopo antes de qualquer run; soma dos charges de um run = total liquidado ao peso (§4.3); charge emitido não edita (estorna e reemite); período fechado não reabre (ajuste no período seguinte); toda emissão tem aprovador humano registrado; fundo nunca mistura com caixa ordinário no ledger, mesmo se estiver na mesma conta bancária (subconta lógica; conta separada é [PRODUTO] recomendado).


---

## 2. Modelo A — Valor fixo mensal

**Definição:** a assembleia aprova o presupuesto anual; a cuota mensal de cada unidade é **fixa durante a vigência** (tipicamente 12 meses), derivada do presupuesto mensalizado. É o modo dominante na prática colombiana (02b §2) e o caminho legal direto: art. 38 (assembleia aprova presupuesto e cuotas) + art. 25 num. 3 (proporção por coeficiente/módulo).

`cuota_mensal(unidade) = (presupuesto_anual_a_recolher ÷ 12) × coeficiente(unidade)` — onde "a recolher" = gastos comunes + recargo do fundo − outros ingresos aprovados (exploração, saldos a favor aplicados por decisão da assembleia).

### 2.1 Variantes

| Variante | Como calcula | Base legal | Quando faz sentido |
|---|---|---|---|
| **A1 · Fixo por coeficiente** (padrão) | Presupuesto mensal × coeficiente da unidade | [LEI] arts. 25 num. 3, 26/27, 38 | Default para todo conjunto; é a regra geral |
| **A2 · Fixo igual para todos** | Presupuesto mensal ÷ nº de unidades | [LEI] só é conforme se os coeficientes forem iguais ou houver módulo válido (arts. 25 num. 3, 31); fora disso, **divergência nomeada** (§2.2) | Casas idênticas; conjuntos onde o regulamento de fato igualou coeficientes |
| **A3 · Fixo por tipo/faixa** | Valor fixo por tipo de unidade (ex.: tipo A/B/C), derivado dos coeficientes médios do tipo e congelado | [REG/ASM] aceitável como *apresentação* se o total por tipo respeita a soma dos coeficientes do tipo; se arredondar tipo a tipo desvia do coeficiente individual, é aproximação que a assembleia aprova e o sistema quantifica | Conjuntos grandes com poucos tipos; comunicação simples ("tipo B paga $X") |
| **A4 · Fixo por módulo/torre** | Cada módulo tem presupuesto próprio (geral + setor) e cuota fixa dentro do módulo | [LEI] art. 31 (comercial/mixto); em residencial puro, módulo só se o regulamento o previr — senão é A1 com centro de custo informativo | Mixto/comercial, torres com serviços próprios (ascensor, portería de torre) |

**[PRODUTO]** A variante é campo da `billing_policy`, não do conjunto para sempre: A1 é o default de onboarding; A2/A3 exigem anexar a base (trecho do regulamento ou ata) e exibem o desvio máximo por unidade vs. A1 antes da aprovação humana.

### 2.2 O limite do "igual para todos" (divergência de mercado nomeada)

A prática de cobrar o mesmo valor de unidades com coeficientes diferentes existe (02b §2, §7). O desenho **não a proíbe no software** — o conjunto pode ter base no regulamento que não vemos — mas: (1) exige registro da base legal invocada; (2) mostra, na tela de aprovação, quanto cada unidade paga a mais/menos que pagaria por coeficiente; (3) marca a política como `legal_basis: coefficient | module | equal_declared` para auditoria/revisor; (4) nunca é o default. Seguir a lei aqui = não apresentar como equivalente o que a lei trata como exceção.

### 2.3 Vigência, aprovação e reajuste

- **Vigência:** período do presupuesto (ano fiscal do conjunto, tipicamente jan–dez). Cuota nova só com presupuesto novo ou reforma aprovada. [LEI] art. 38; assembleia ordinária nos 3 meses seguintes ao fim do período se o regulamento não fixar outra data (art. 39).
- **Aprovação:** assembleia geral (quórum >50% dos coeficientes; decisão metade+1 dos representados, art. 45, salvo regulamento exigir mais). Administrador prepara, conselho revisa, assembleia aprova — o agente prepara cenários, nunca aprova (§8.5).
- **Reajuste:** a Ley 675 **não fixa índice nem teto de aumento** — quem decide é a assembleia sobre o presupuesto. IPC/SMLMV são [REG/ASM]/[PRODUTO] como *referência de cenário*, nunca reajuste automático silencioso:
  - **IPC:** cenário "presupuesto × (1+IPC ano anterior)" com rubros que sobem diferente (vigilância/aseo por SMLMV) destacados.
  - **SMLMV:** contratos de pessoal/vigilância reajustam pelo salário mínimo; o sistema projeta o impacto por rubro antes da assembleia.
  - **Manual:** presupuesto linha a linha (histórico real + contratos renegociados + preventivo programado).
  - **[PRODUTO]** Cláusula de reajuste intra-ano só se a assembleia a aprovar expressamente (ex.: "+X% em julho"), registrada na política com data e teto; sem isso, cuota fixa é fixa.
- **Retroatividade:** se a assembleia aprova em março o presupuesto do ano, a diferença jan–mar pode ser cobrada como ajuste retroativo **se a ata assim decidir**; o sistema gera o charge de ajuste separado (nunca reescreve charges emitidos), com parcelamento configurável. Prática comum, base = decisão da assembleia, não presunção do software.

### 2.4 Se a despesa real divergir do presupuesto

O fixo transfere o risco da variação para o caixa do conjunto durante o ano. O desenho trata os três desfechos sem quebrar a promessa "fixo":

| Cenário | Mecanismo | Base |
|---|---|---|
| **Superávit** (gastou menos / arrecadou mais) | Saldo vira excedente do período; assembleia decide: reduzir cuota do ano seguinte, reforçar fundo, ou obra. Nunca devolução automática nem desconto silencioso | [REG/ASM] art. 38; rendição de contas |
| **Déficit pequeno** (desvio dentro da margem) | Caixa/fundo de operação absorve; alerta de desvio por rubro ao conselho (ex.: >10% do rubro ou >5% do presupuesto mensal, configurável); reforma de presupuesto se persistir | [PRODUTO] alerta; [REG/ASM] reforma |
| **Déficit estrutural / gasto imprevisto** | 1º fundo de imprevistos (se for imprevisto e assembleia aprovar o uso — art. 35/38 num. 11); 2º cuota extraordinaria só se o fundo não alcança (art. 35 par.), com 70% se >4× expensa mensal no ano (art. 46 num. 2); 3º reforma do presupuesto com cuota nova prospectiva | [LEI] arts. 35, 38, 46 |
| **Morosidade alta** (presupuesto certo, recaudo não) | Presupuesto deve ser feito sobre **recaudo esperado**, não faturamento teórico (02b §2); o sistema mostra cobertura: cuota emitida × recaudo projetado por aging; déficit de caixa ≠ déficit de presupuesto e aparece separado no dashboard do conselho | [PRODUTO] |

**Ajuste anual (fechamento):** no fim da vigência, rendição compara presupuesto × executado × arrecadado; o excedente/déficit acumulado entra como linha explícita do presupuesto seguinte ("saldo a favor/en contra del periodo anterior"), rateado por coeficiente — é o true-up anual do Modelo A, uma vez por ano, com ata.

---

## 3. Modelo B — Rateio

**Definição:** a cuota do mês nasce da **despesa do mês** (real ou presupuestada com ajuste), repartida por coeficiente/módulo. A lei não proíbe: fixa quem aprova a regra (assembleia, art. 38) e a proporção (coeficiente/módulo, arts. 25/31). O que a lei **não** permite é o administrador ratear por conta própria sem regra aprovada, nem ratear gasto que não é expensa común necesaria (art. 3) como se fosse.

### 3.1 Variantes

| Variante | Como calcula | Base / limite |
|---|---|---|
| **B1 · Rateio do presupuesto** | Presupuesto mensal aprovado ÷ coeficiente, com **ajuste mensal** (true-up) da diferença vs. real no mês seguinte | [LEI] art. 38 + 25; é A1 com ajuste frequente — ponte entre os modelos |
| **B2 · Rateio da despesa real** (mês vencido) | Soma das expensas reais do mês fechado × coeficiente; cobra-se no mês seguinte | [REG/ASM] assembleia aprova a regra, o teto mensal e o que entra como rateável; exige fechamento mensal disciplinado |
| **B3 · Rateio híbrido (recomendado)** | **Anticipo fixo** mensal (= B1/A1) + **ajuste** trimestral/semestral do desvio acumulado, com teto por ajuste e parcelamento do excesso | [PRODUTO] previsibilidade do fixo + verdade do rateio; ajuste nunca maior que X% da cuota sem assembleia (config) |
| **B4 · Rateio por módulo** | Despesa geral por coeficiente geral + despesa de setor só entre o setor (módulo) | [LEI] art. 31; em residencial, só com base no regulamento |

**[PRODUTO] Recomendação do time:** B3 como forma vendável do rateio. B2 puro gera cuota que oscila (mês de póliza/prima, mês de obra) e chega depois do gasto — caixa do conjunto financia o mês; sem capital de giro inicial, B2 quebra no primeiro mês. O onboarding de B2/B3 exige saldo inicial de operação ou primeiro anticipo reforçado, registrado em ata.

### 3.2 O que entra no rateio (e o que não entra)

- **Entra:** expensas comunes necesarias (art. 3): administração, vigilância, aseo, serviços de zonas comuns, manutenção, seguros (prima mensalizada ou no mês do pagamento — regra aprovada, recomendação: mensalizar), honorários, fundo (linha separada, §5).
- **Não entra no rateio ordinário:** cuota extraordinaria (objeto próprio), multa (caso próprio), cobro por uso individual (parqueadero atribuído, salão, depósito — charge da unidade), exploração a terceiros (receita, não despesa), gasto sem suporte/aprovação (CxP sem causação não rateia).
- **Despesa real = despesa causada e suportada**, não caixa: fatura do fornecedor causada no mês entra, mesmo se paga no mês seguinte; pagamento antecipado entra no mês da causação. Regra [PRODUTO] alinhada à contabilidade de causação PUC; o conselho vê a lista de rubros rateados antes da emissão.

### 3.3 Fechamento mensal

1. Corte do mês (dia configurável, ex.: último dia): CxP causadas, folha/novedades, serviços, contratos recorrentes.
2. Agente prepara o pacote: total rateável por módulo, comparação vs. presupuesto, rubros com desvio, proposta de charges por unidade. **[Autonomia: prepara, não emite.]**
3. Administrador revisa; conselho aprova se o total desviar acima do teto configurado ou houver rubro novo.
4. Emissão dos charges com vencimento próprio; M74 avisa (Baileys + fallback).
5. Mês fechado trava: despesa tardia entra no mês seguinte como ajuste identificado, nunca reabre o run.

### 3.4 Arredondamento ao peso fechando 100%

Dinheiro em centavos inteiros internamente; cuota exibida/cobrada em **pesos inteiros**. Método determinístico **maior resto (largest remainder)**:

1. Valor exato por unidade = total × coeficiente (precisão racional, sem float).
2. Cada unidade recebe o piso em pesos.
3. Os pesos restantes (total − soma dos pisos) vão, um a um, às unidades com maior fração; empate desempata por ordem estável (código da unidade), registrado no run.
4. **Soma dos charges = total rateado, ao peso, sempre.** O resíduo não vai para "a administração" nem some: fica distribuído e auditável unidade a unidade.

Exemplo completo em §7.2 (resíduo de 73 pesos distribuído). O mesmo método vale para A3, extraordinária, fundo e ajuste.

### 3.5 Sobra, falta e ajuste

- **Sobra** (anticipo > real, em B1/B3): crédito da unidade no ajuste seguinte ou saldo a favor no ledger — nunca some; residente vê "saldo a favor" no extrato.
- **Falta** (real > anticipo): charge de ajuste identificado ("ajuste de rateio — período X"), com o mesmo vencimento/regra de mora da cuota ordinária se a assembleia assim aprovar; teto por ajuste com parcelamento automático do excesso (config).
- **Em B2 puro** não há sobra/falta de anticipo, mas há **risco de caixa**: o dashboard mostra "despesa causada não cobrada" como recebível em formação.

### 3.6 Troca de modelo no meio do ano (transição)

Trocar A↔B é decisão de assembleia (muda a regra de cuota, art. 38), não toggle do administrador:

1. **Ata** aprova novo modelo, variante, data de vigência (primeiro dia de um mês) e tratamento do saldo acumulado.
2. **Corte:** último run do modelo antigo fecha; superávit/déficit acumulado até o corte é apurado e vira linha de transição (crédito/débito rateado por coeficiente, parcelável).
3. **Sem dupla cobrança:** mês de transição tem um único run, já no modelo novo, com o ajuste de transição como charge separado e identificado.
4. **Fundo e extras não mudam** de natureza na troca; saldos seguem.
5. Comunicação ao residente com exemplo do impacto na sua unidade antes da primeira emissão (M74 + dashboard), preparada pelo agente, aprovada por humano.

### 3.7 Condomínio misto, módulos e torres

- **Mixto/comercial:** coeficientes ponderados por área + destinação/características (art. 27); gastos de setor (ex.: ascensor comercial, parqueadero comercial, portería de torre) por **módulos de contribución** (art. 31) — só paga o setor que usa. Revisor fiscal obrigatório em comercial/mixto (art. 56) vê o rateio por módulo.
- **Estrutura:** árvore `conjunto → módulo/setor → unidade`; cada módulo tem snapshot de coeficientes próprio somando 100% **dentro do módulo**; cuota da unidade = parcela geral + Σ parcelas dos módulos a que pertence. Parqueadero/depósito privados com matrícula própria têm coeficiente próprio e somam à unidade (prática e lei alinhadas, 02b §5).
- **Torres residenciais:** se o regulamento não cria módulos, torre é centro de custo informativo; ratear ascensor só da torre sem base no regulamento é divergência — o sistema permite como módulo declarado com a mesma marcação de risco do §2.2.

### 3.8 Unidade isenta, coeficiente zero, em obra ou vazia

- **Vazia / em obra / sem usar serviço:** paga igual. [LEI] art. 29 par. 2 — a obrigação não depende de ocupação nem de uso. Desconto por vacância só se assembleia/regulamento criarem, e aí quem cobre a diferença aparece explicitamente (os demais ou o fundo), nunca buraco silencioso.
- **Coeficiente zero:** só existe se o regulamento assim o fixar (ex.: unidade da própria copropiedad, portería). Unidade com coeficiente zero não entra no denominador; o snapshot registra o motivo. Coeficiente zero "de favor" sem base = divergência marcada.
- **Isenção temporária** (ex.: sinistro, acordo judicial): objeto com motivo, prazo, aprovador e fonte de cobertura; vencida a isenção, volta a cobrar automaticamente — o agente alerta, humano confirma.
- **Unidade da construtora / não entregue:** contribui conforme o regulamento e a etapa (administração provisória); o sistema suporta pagador = construtora sem misturar com carteira de residentes.


---

## 4. Fundo de reserva (fondo de imprevistos) — nos dois modelos

**Natureza:** [LEI] art. 35. A pessoa jurídica **deve** constituir fundo para obrigações/expensas imprevistas, formado com recargo **não inferior a 1% sobre o presupuesto anual de gastos comunes** e demais ingresos que a assembleia decidir. A assembleia pode **suspender** o recargo quando o disponível atingir **50% do presupuesto ordinario anual**. Uso exige aprovação da assembleia (art. 38 num. 11). Cuota extraordinária só quando o fundo não alcança (art. 35 parágrafo).

> "Ativável" (decisão do Julio) = o produto permite ativar/configurar o recargo **acima do piso** e gerir meta/pausa/uso. Desativar abaixo de 1% só nos casos potestativos da lei (VIS/prioritário ≤5 unidades — art. 25 par. 1) ou com o fundo já nos 50% e decisão de assembleia registrada. O toggle nunca finge que o piso legal não existe.

### 4.1 Configuração

| Parâmetro | Opções | Base |
|---|---|---|
| Recargo | % do presupuesto anual (≥1%) **ou** valor fixo mensal por unidade/coeficiente que resulte ≥ piso | [LEI] piso art. 35 · [REG/ASM] acima do piso |
| Reparto | Por coeficiente (padrão) ou módulo; igual só com a marcação do §2.2 | [LEI] art. 25 num. 3 |
| Meta/teto | Default legal de suspensão: 50% do presupuesto ordinario anual; meta menor é [REG/ASM] como meta de gestão, mas a suspensão do recargo mínimo segue a lei | [LEI] art. 35 |
| Pausa automática | Ao atingir a meta, o sistema **propõe** a pausa e para de gerar o recargo após aprovação registrada (assembleia/conselho conforme ata que criou a regra); retomada automática proposta se o saldo cair abaixo de X% da meta (histerese, ex.: 90%) | [PRODUTO] sobre [REG/ASM] |
| Linha na fatura | Sempre linha separada ("Fondo de imprevistos"), nunca diluída na cuota | [PRODUTO] transparência |

**Nos dois modelos:** no A, o recargo entra no presupuesto e a linha é fixa; no B, o recargo é calculado sobre o presupuesto aprovado (não sobre a despesa real do mês, para não oscilar) e aparece como linha própria do run — a base legal é o presupuesto anual, nos dois casos.

### 4.2 Ledger separado, uso, reposição, relatório

- **Ledger segregado:** saldo, entradas (recargo, rendimentos, ingresos decididos), saídas (uso aprovado) e compromissos. Conta bancária separada é recomendada [PRODUTO]; no mínimo, subconta lógica com conciliação própria. Fundo não paga despesa ordinária recorrente — isso é presupuesto, não imprevisto.
- **Uso permitido:** obrigação/expensa imprevista (art. 35): reparo urgente de bem comum essencial, obrigação legal inesperada, sinistro descoberto. Uso para obra planejada/expensa diferente da necessária segue a maioria qualificada aplicável (art. 46) e, se o fundo não alcança, extraordinária pelo restante.
- **Aprovação:** assembleia (art. 38 num. 11). **[PRODUTO]** Emergência: administrador pode comprometer até teto pré-aprovado em ata (ex.: X SMLMV) com ratificação na assembleia/conselho seguinte — sem ata prévia, não há atalho; o agente prepara o dossiê, humano decide.
- **Reposição:** usado o fundo, o recargo continua/retoma até a meta; o plano de reposição (prazo, recargo) vai na rendição.
- **Relatório:** saldo, % da meta, entradas/saídas do período e usos aprovados — no dashboard do conselho e na rendição; residente vê o saldo agregado do fundo (não dado de outra unidade).
- **Venda da unidade:** o fundo é da copropiedad, não da unidade: **não há devolução nem crédito ao vendedor**; o comprador entra no estado em que o fundo está. O paz y salvo (art. 29) certifica a unidade, não uma quota do fundo. [PRODUTO] O extrato da unidade mostra o histórico de contribuições ao fundo para transparência, sem criar direito de resgate.

### 4.3 Exemplo (conjunto-tipo do §7)

Presupuesto anual $360.000.000 → piso legal 1% = **$3.600.000/ano = $300.000/mês** (tipo A $2.400 · B $3.600 · C $4.800). Se a assembleia ativar **5%**: $18.000.000/ano = **$1.500.000/mês** (A $12.000 · B $18.000 · C $24.000). Teto de suspensão legal: 50% × $360M = **$180.000.000** — a 5% sem uso, 10 anos para atingir; por isso a meta de gestão costuma ser menor (ex.: 3 meses de presupuesto = $90M) e a pausa acima do mínimo é decisão da assembleia, registrada.

---

## 5. Taxas extras — catálogo completo (nos dois modelos)

Toda taxa extra nasce classificada numa das três naturezas (§0.4). A natureza define aprovação, reparto, vencimento, mora, tributo e o que acontece na venda. **[PRODUTO]** Catálogo por conjunto a partir deste mestre; ativar um item exige preencher natureza + base + aprovação — item sem base não emite.

### 5.1 Catálogo mestre

| # | Taxa | Natureza | Recorrente/única | Reparto | Aprovação | Venc./mora próprios | IVA/FE |
|---|---|---|---|---|---|---|---|
| 1 | Obra extraordinária (fachada, cubiertas, ascensor) | Cuota extraordinaria | Única parcelável | Coeficiente/módulo | Assembleia; 70% se >4×/ano (art. 46); só se fundo insuficiente (art. 35 par.) | Sim, por parcela | Não (expensa) |
| 2 | Parqueadero privado (matrícula própria) | Expensa da unidade | Recorrente | Coeficiente próprio soma à unidade | Regulamento | Junto à cuota | Não |
| 3 | Parqueadero comum atribuído/sorteado | Cobro por uso interno | Recorrente | Valor fixo por vaga | Assembleia/regulamento | Sim | Ver §5.2 (uso interno × exploração) |
| 4 | Parqueadero visitante/terceiro | Exploração zona comum | Por uso/mensal | Quem usa | Assembleia autoriza exploração | Imediato | **Sim** (DIAN) |
| 5 | Depósito privado / comum atribuído | Como parqueadero (2/3) | Recorrente | Coeficiente ou fixo | Regulamento/assembleia | Sim | §5.2 |
| 6 | Mascota (registro/censo) | **Não é taxa por ter mascota**; só custo real (ex.: placa, dano) | — | Unidade | Regulamento regula, não proíbe trânsito (Ley 1801 art. 117) | — | Não |
| 7 | Salão social / BBQ / canchas (residente) | Uso interno ou exploração conforme desenho | Por reserva | Quem reserva (+ depósito reembolsável separado) | Assembleia tarifa | Pré-pago na reserva | §5.2 |
| 8 | Salão/espaço a terceiro, antena, publicidade, local comum | Exploração | Contrato | Terceiro paga; receita do conjunto | Assembleia (contrato longo/maioria qualificada conforme caso) | Contrato | **Sim** |
| 9 | Multa convivencia | Sanção arts. 59–62 | Por caso (sucessiva com teto) | Unidade infratora | Assembleia/conselho se regulamento der a faculdade, **com devido processo** | Sim, sem virar cuota | Não |
| 10 | Água/energia/gás de zonas comuns | Expensa ordinária | Recorrente | Coeficiente (dentro do presupuesto/rateio) | Presupuesto | Junto | Não |
| 11 | Água/energia da unidade (medidor do conjunto) | Consumo individual | Recorrente | Leitura × tarifa + cargo fixo aprovado | Assembleia/regulamento | Sim | Conforme serviço; configurar com contador |
| 12 | Seguro (prima póliza art. 15 e complementares) | Expensa ordinária | Anual mensalizada | Coeficiente | Presupuesto (prima incluída) | Junto | Não (prêmio é gasto) |
| 13 | Chave, controle, tag, cartão de acesso | Reposição a custo | Única | Unidade | Tabela aprovada conselho/assembleia | Imediato | Conforme venda; configurar |
| 14 | Trasteo / obra locativa (depósito, ascensor) | Depósito reembolsável + taxa de uso se aprovada | Por evento | Unidade | Regulamento | Pré-pago | §5.2 |
| 15 | Bicicletero / locker / paqueteria especial | Uso interno | Recorrente/uso | Unidade | Assembleia/regulamento | Sim | §5.2 |
| 16 | Piscina/gimnasio (acesso, aula, convidado) | Uso interno/exploração | Uso/mensal | Quem usa | Assembleia | Pré-pago | §5.2 |
| 17 | Coworking / sala de reuniões | Uso/exploração | Uso | Quem usa | Assembleia | Pré-pago | §5.2 |
| 18 | Dano a bem comum causado por unidade | Ressarcimento | Única | Unidade causadora | Dossiê + decisão; cobrança como obrigação identificada | Sim | Não |
| 19 | Honorários de cobrança / gastos de cobro jurídico | Conforme regulamento/contrato e decisão judicial | Por caso | Devedor, se base válida | Regulamento/assembleia; nunca automático do agente | Sim | Conforme prestador |
| 20 | Certificados (paz y salvo, estado de conta especial) | Serviço administrativo | Única | Solicitante | Tabela aprovada; paz y salvo de venda não pode virar barreira abusiva | Imediato | Configurar |
| 21 | Cuota de ingreso / vinculação (clube, zonas) | Só se regulamento previr | Única | Unidade nova | Regulamento/assembleia | Sim | Configurar |
| 22 | Energia solar / recarga VE | Consumo/uso | Uso | Quem consome | Assembleia (instalação pode ser extraordinária) | Sim | Configurar |
| 23 | Aseo/vigilância adicional p/ evento da unidade | Serviço por uso | Evento | Unidade | Tabela aprovada | Pré-pago | Conforme prestador |

### 5.2 Uso interno × exploração (IVA/FE) — onde o mercado erra

[LEI/DIAN] Cuota ordinária/extraordinária não gera IVA nem fatura eletrônica (conta de cobro basta). Exploração econômica de zonas comuns (aluguel de parqueadero, salão, antena a terceiros) gera **IVA + fatura eletrônica**, mesmo em conjunto residencial (DIAN, comunicado 019/2025; conceito 7653/2025 — 02b §6). Uso interno por proprietários, com custo incluído na cuota ou compensação de custos de manutenção, tem tratamento distinto e foi objeto de precisões da DIAN. **[PRODUTO]** Cada item do catálogo tem flag tributária `expensa | uso_interno | exploracion` definida com o contador do conjunto; item `exploracion` só emite com FE via provedor tecnológico (PT) e entra na declaração de IVA; o sistema **nunca** decide a flag sozinho — propõe, contador confirma.

### 5.3 Regras comuns das extras

- **Vencimento e mora próprios:** cada extra tem vencimento e regra de mora; juros de mora da cuota (art. 30) não se estendem automaticamente a multa/depósito — a base de cada um fica registrada. Depósito reembolsável **não é receita**: ledger de passivo até devolução/baixa aprovada.
- **Isenção:** só com objeto de isenção (§3.8) — motivo, prazo, aprovador, cobertura. Isenção de extraordinária para uma unidade desloca o custo: o sistema mostra quem cobre.
- **Pronto pago** não se aplica a multa nem a extraordinária salvo decisão expressa da assembleia; default [PRODUTO]: só cuota ordinária.
- **Na venda:** extraordinária e demais obrigações da unidade seguem a unidade (solidariedade do comprador, art. 29); multa pessoal do tenedor segue a regra do caso (proprietário responde conforme regulamento/arts. 59–62 e, em unidade fechada, solidariedade do art. 79) — o paz y salvo discrimina por natureza para a escritura não ser surpreendida.


---

## 6. Fatura (conta de cobro) e extrato — linha a linha

**Natureza do documento:** cuota é expensa, não venda: emite-se **conta de cobro / extrato**, sem IVA e sem fatura eletrônica DIAN [LEI art. 33 + DIAN]. Item de exploração (§5.2) gera documento fiscal próprio (FE) e aparece no extrato como referência, não misturado à expensa.

### 6.1 Linhas obrigatórias (os dois modelos)

Cabeçalho: copropiedad (nome, NIT), unidade, proprietário/tenedor, coeficiente (e módulo), período, modelo/variante vigente, data de emissão, **vencimento**, data-limite do pronto pago, canais de pagamento e referência única de recaudo.

| Linha | Modelo A | Modelo B |
|---|---|---|
| Cuota ordinária | Valor fixo + "presupuesto anual $X ÷ 12 × coeficiente Y%" | Valor rateado + "despesa rateável do mês $X × coeficiente Y%" (+ link ao detalhe de rubros) |
| Ajuste (retroativo/rateio/transição) | Se houver, linha separada com período de origem | Idem; em B3, ajuste do trimestre identificado |
| Fondo de imprevistos | Linha separada, % e saldo agregado do fundo | Idem (base presupuesto) |
| Cuota extraordinaria | Finalidade, parcela n/N, saldo restante da obra | Idem |
| Taxas extras de uso | Item a item (parqueadero, salão, depósito…) com período | Idem |
| Multa | Só com nº do caso de convivencia e decisão | Idem |
| Saldo anterior / saldo a favor | Aging resumido + detalhe no extrato | Idem |
| Juros de mora acumulados | Base, taxa do mês e dias | Idem |
| **Total a pagar** | **Com pronto pago** (valor e data) e **sem desconto** | Idem |
| Rodapé | Como contestar (PQRS), onde ver presupuesto/rendição, verificação do documento (QR/hash) | Idem + onde ver rubros rateados |

**Extrato (estado de cuenta):** ledger da unidade por período — charges, pagamentos com imputação linha a linha, saldos por natureza e aging. Residente vê só a sua unidade; conselho vê agregado e, com papel apropriado, detalhe; administradora L1 vê por conjunto via troca de contexto auditada (dashboards).

---

## 7. Exemplo numérico completo — conjunto-tipo de 100 unidades

**Premissas (iguais nos dois modelos):**

| Tipo | Unidades | Coeficiente cada | Soma |
|---|---:|---:|---:|
| A | 60 | 0,80% | 48,00% |
| B | 30 | 1,20% | 36,00% |
| C | 10 | 1,60% | 16,00% |
| **Total** | **100** | — | **100,00%** |

Presupuesto anual de gastos comunes **$360.000.000** → mensal **$30.000.000**. Fundo ativado em **5%** (piso legal 1% = $300.000/mês; ativado = **$1.500.000/mês**). Obra extraordinária aprovada de **$60.000.000 em 12 parcelas** = $5.000.000/mês. Pronto pago **5% sobre a cuota ordinária** pagando até o dia 10 e sem mora anterior (decisão de assembleia, custo orçado).

### 7.1 Modelo A — mês típico (fixo por coeficiente, A1)

| Linha mensal | Tipo A (0,80%) | Tipo B (1,20%) | Tipo C (1,60%) | Total conjunto |
|---|---:|---:|---:|---:|
| Cuota ordinária | $240.000 | $360.000 | $480.000 | $30.000.000 |
| Fondo de imprevistos 5% | $12.000 | $18.000 | $24.000 | $1.500.000 |
| Extraordinária obra (parcela) | $40.000 | $60.000 | $80.000 | $5.000.000 |
| **Subtotal sem extras de uso** | **$292.000** | **$438.000** | **$584.000** | **$36.500.000** |
| Pronto pago (−5% da ordinária) | −$12.000 | −$18.000 | −$24.000 | −$1.500.000 se todos pagarem cedo |

Conferência: 60×292.000 + 30×438.000 + 10×584.000 = 17.520.000 + 13.140.000 + 5.840.000 = **$36.500.000** ✓. Note o desenho do pronto pago: se 100% pagarem cedo, o conjunto recolhe $1.500.000 a menos no mês — esse custo **tem de estar no presupuesto** (presupuesto a recolher maior ou rubro de desconto), senão o desconto vira déficit (§2.4). Prática de dar desconto sem orçar = divergência nomeada (02b §7).

**Variante A2 (igual para todos), para contraste:** $30.000.000 ÷ 100 = $300.000 por unidade — o tipo A pagaria $60.000 a mais (+25%) e o C $180.000 a menos (−37,5%) que por coeficiente. É esse desvio que a tela de aprovação mostra (§2.2).

**Reajuste IPC ilustrativo:** IPC de 5,2% aprovado como cenário → presupuesto mensal $31.560.000; cuota A $252.480 · B $378.720 · C $504.960. Só vale com ata; não é automático (§2.3).

**Divergência anual:** se a despesa real média for $31.200.000/mês, déficit de $1.200.000/mês = **$14.400.000/ano** — coberto por caixa, fundo (se imprevisto e aprovado), extraordinária (se fundo insuficiente) ou reforma; se for $28.800.000/mês, superávit simétrico de $14.400.000 entra como saldo a favor no presupuesto seguinte (§2.4).

### 7.2 Modelo B — mês de rateio da despesa real (B2/B3), fechando ao peso

Despesa rateável real do mês: **$31.475.333** (vigilância, aseo, serviços, manutenção, prima mensalizada etc., causada e suportada).

| Tipo | Valor exato/unidade | Cobrado/unidade | Unidades |
|---|---:|---:|---:|
| A (0,80%) | $251.802,664 | 43 un. × $251.803 · 17 un. × $251.802 | 60 |
| B (1,20%) | $377.703,996 | 30 un. × $377.704 | 30 |
| C (1,60%) | $503.605,328 | 10 un. × $503.605 | 10 |

Arredondamento maior-resto (§3.4): pisos somam $31.475.260; resíduo **73 pesos** → 30 para as unidades B (fração ,996) e 43 para as primeiras A por ordem estável (fração ,664); C (fração ,328) não recebe. Conferência: 43×251.803 + 17×251.802 + 30×377.704 + 10×503.605 = **$31.475.333** ✓ ao peso.

Fundo ($1.500.000, base presupuesto), extraordinária ($5.000.000) e extras de uso entram como linhas próprias, iguais ao Modelo A. Em **B3 híbrido**, o anticipo teria sido o valor do Modelo A ($240.000/$360.000/$480.000) e o ajuste do mês seria A +$11.803/+$11.802 · B +$17.704 · C +$23.605, cobrado no ajuste do período com teto configurado.

### 7.3 Fatura de uma unidade tipo B com extras (os dois modelos)

Unidade B com parqueadero comum atribuído ($150.000/mês) e reserva de salão no mês ($200.000 + depósito reembolsável de $300.000 fora do total de receita):

| Linha | Modelo A | Modelo B (mês do §7.2) |
|---|---:|---:|
| Cuota ordinária / rateio | $360.000 | $377.704 |
| Fondo de imprevistos 5% | $18.000 | $18.000 |
| Extraordinária obra — parcela 4/12 | $60.000 | $60.000 |
| Parqueadero comum atribuído | $150.000 | $150.000 |
| Salão social (reserva) | $200.000 | $200.000 |
| **Total do mês** | **$788.000** | **$805.704** |
| Com pronto pago até dia 10 (−5% ordinária) | $770.000 | $786.819* |
| Depósito salão (passivo, não receita) | $300.000 à parte | $300.000 à parte |

\*5% de $377.704 = $18.885,20 → desconto $18.885 (arredondamento registrado); $805.704 − $18.885 = $786.819.

### 7.4 Mora, pagamento parcial e ordem de imputação

- **Juros de mora:** [LEI] art. 30 — 1,5× o interés bancario corriente certificado, salvo assembleia fixar menor. [PRODUTO] Taxa mensal equivalente versionada por mês (fonte: certificação Superfinanciera), aplicada **só sobre capital vencido, sem anatocismo** (juros não geram juros), a partir do dia seguinte ao vencimento. Ilustração com taxa hipotética de 1,80%/mês: unidade B do Modelo A que atrasa 30 dias a cuota+fundo ($378.000) deve $378.000 × 1,80% = **$6.804** de juros do mês. Multa de mora fixa ("multa por atraso" além dos juros) só com base em regulamento/assembleia e sem duplicar sanção pelo mesmo fato — default do produto é **só juros do art. 30** (divergência de mercado nomeada, 02b §7).
- **Pagamento parcial:** aceito sempre (recusar abono é prática arriscada); a unidade continua em mora pelo saldo. **Ordem de imputação** [PRODUTO, registrada e configurável por assembleia, alinhada à prática contábil e às regras de imputação do Código Civil]: 1) juros de mora vencidos → 2) capital ordinário mais antigo → 3) fundo → 4) extraordinária mais antiga → 5) extras de uso → 6) multa. Se o pagador indicar imputação válida ao pagar, registra-se a indicação. Exemplo: unidade B deve juros $6.804 + cuota/fundo $378.000 + extraordinária $60.000 e paga **$200.000** → imputa $6.804 a juros, $193.196 à cuota/fundo; saldo $184.804 + extraordinária $60.000, mora continua sobre o capital restante.
- **Acordo de pagamento:** parcelas com quebra automática e reativação de juros conforme o acordo aprovado por humano; acordo vigente aparece no paz y salvo como tal, nunca como "limpo".

### 7.5 Paz y salvo

[LEI] art. 29: na venda, comprador responde solidariamente pelas expensas não pagas e o notário exige paz y salvo. [PRODUTO] Emissão por rota com validade (ex.: 30 dias), código/QR de verificação e discriminação por natureza (ordinária, fundo, extraordinária futura parcelada, multa, acordo vigente). Regras: saldo zero → paz y salvo limpo; acordo vigente e em dia → paz y salvo **com ressalva do acordo**; saldo em aberto → não emite limpo, emite **estado de conta/certificado de dívida** (que, assinado pelo administrador, é título executivo — art. 48). Agente prepara, administrador assina/emite.

---

## 8. Integração

### 8.1 Presupuesto, assembleia e governança
Presupuesto e política de cobrança nascem de ata (E04 assembleia): snapshot de coeficientes congelado para votação e para liquidação é o mesmo objeto. Reforma de presupuesto, troca de modelo, extraordinária e uso do fundo são decisões com maioria própria (arts. 38, 45, 46) registradas como aprovação vinculada — charge sem decisão vinculada não emite quando a natureza exige.

### 8.2 Contabilidade PUC e DIAN
Cada charge/pagamento gera lançamento por evento (causação): cuota/fundo/extraordinária como ingreso de expensas (PUC de entidades sem fins lucrativos, grupo conforme NIIF/NIF), fundo como passivo/reserva segregada até o uso, depósito como passivo, exploração como ingreso gravado com IVA. Export/sync Siigo/Helisa primeiro (decisão D18), livro interno coexistindo (E07). DIAN: cuota sem FE; exploração com FE via PT (D7); retenções/exógena na CxP; a flag tributária por item é do contador (§5.2).

### 8.3 Cartera e cobrança
Aging (corrente, 1–30, 31–60, 61–90, +90) por natureza; régua persuasiva dentro da Ley 2300 (horário/frequência/canal, log de contato — E03); acordo e quebra; certificado de dívida (art. 48) para cobro jurídico com advogado parceiro. Publicar lista de morosos só nos termos da lei/regulamento e com devido processo quando for sanção (arts. 59–62) — nunca como pressão automática do sistema.

### 8.4 Recaudo: Wompi, Bre-B e canais reais
Intent de pagamento por charge/extrato com referência única; PSE, Nequi, Daviplata, Botón Bancolombia, cartão via Wompi; **Bre-B** como trilho via provedor quando amadurecer (D9), intent agnóstico desde já. Merchant/conta **por NIT da copropiedad** — dinheiro nunca na conta da plataforma/administradora. Webhook idempotente, settlement e taxa visíveis, quem assume a comissão é decisão registrada (conjunto ou residente, mostrado antes de confirmar). Transferência/efectivo com comprovante e aprovação humana continuam suportados (realidade de campo, 02b §4) com conciliação por extrato (E02).

### 8.5 M74 Baileys, dashboards e autonomia
- **M74/Baileys (D6):** aviso de emissão, lembrete antes do vencimento, confirmação de pagamento e alerta de mora por WhatsApp **não oficial** com opt-in por finalidade, número da administradora/conjunto, ritmo conservador, fallback email/push/SMS e abstração de canal. Baileys não prova identidade nem inicia prazo legal; cobrança respeita Ley 2300 mesmo no WhatsApp.
- **Dashboards:** residente (extrato, pagar, pronto pago, paz y salvo, rubros do rateio); consejo/governo (presupuesto × executado, fundo % da meta, cartera/aging, aprovações); administradora L1 (multi-conjunto agregado via views KPI + drill-down com troca de contexto, sem cruzar RLS); condomínio L2 (run do mês, exceções de conciliação); contador CNT (PUC, fecho, DIAN).
- **Autonomia (dinheiro nunca automático):** agente **prepara** run, cenários de presupuesto/reajuste, pacote de desvio, proposta de pausa do fundo, minuta de comunicado e dossiê de cobrança; **humano aprova** emissão, extraordinária, uso do fundo, acordo, paz y salvo e qualquer desconto/isenção. Faixas A/B/C do relatório de autonomia valem: cálculo e conferência = A; emissão e cobrança = B (humano aprova com pacote de evidência); sanção, acordo jurídico e débito = C.

### 8.6 Dados e contratos (resumo executável)
Tabelas novas/estendidas com RLS regra C `TO gestiaph_app`, FK composta por tenant, dinheiro em centavos: `budget`, `budget_line`, `coefficient_snapshot`, `contribution_module`, `billing_policy`, `billing_run`, `charge`, `unit_ledger_entry`, `reserve_fund`, `reserve_fund_entry`, `extra_charge_catalog`, `payment`, `payment_allocation`, `payment_agreement`, `peace_certificate`. Contratos Zod + rotas `/v1/budgets`, `/v1/billing-policies`, `/v1/billing-runs` (idempotente por período), `/v1/units/:id/statement`, `/v1/units/:id/peace-certificate`; eventos `budget.approved`, `billing_run.issued`, `charge.issued`, `payment.settled`, `reserve_fund.threshold_reached`. Seed: conjunto-tipo do §7 nos dois modelos + mixto com módulos + morosidade realista. Testes: soma de coeficientes, maior-resto fechando ao peso, idempotência de run/webhook, imputação, fundo piso/pausa, extraordinária 70%, multa sem devido processo impossível, cross-tenant/cross-papel.

---

## 9. Divergências mercado × lei (o desenho segue a lei)

Detalhe e fontes em [02b §7](02b-pesquisa-campo.md). Resumo das recusas do desenho:

1. **Igual para todos com coeficientes diferentes** sem base no regulamento → permitido configurar com marcação de risco e desvio visível; nunca default (§2.2).
2. **Multa de convivencia lançada direto na fatura** sem devido processo → impossível no sistema; multa só nasce de caso concluído (arts. 59–62).
3. **"Multa por mora" fixa além dos juros** sem base → default só juros art. 30.
4. **Pronto pago sem orçar o custo** → desconto exige linha no presupuesto e medição de recaudo.
5. **Fundo usado como caixa ordinário / sem aprovação da assembleia** → ledger segregado, uso aprovado (art. 38 num. 11).
6. **Extraordinária sem verificar fundo insuficiente** ou sem 70% quando >4× → trava de emissão (arts. 35 par., 46).
7. **Salão/parqueadero cobrado sem IVA/FE quando é exploração** → flag tributária do contador, FE via PT (§5.2).
8. **Cortar serviços essenciais / restringir acesso por mora** → fora do desenho; sanção só nos termos dos arts. 59–62.
9. **Cobrar de unidade vazia/em obra desconto automático** → art. 29 par. 2: paga; isenção só objeto aprovado com cobertura.
10. **Reajuste automático por IPC/SMLMV sem assembleia** → cenário, não automação; cuota muda com ata (art. 38).

## 10. Decisões que restam (só do Julio / asesor)

- Default comercial: vender A1 como padrão e B3 como rateio recomendado? (Recomendação do time: sim.)
- Teto de ajuste em B3 e parcelamento automático: % sugerido para o piloto.
- Comissão de recaudo (Wompi/Bre-B): conjunto ou residente como default de onboarding.
- Gates de asesor já registrados: teto/equivalência dos juros art. 30 na prática, alcance da Ley 2300 sobre expensas, flag IVA uso interno × exploração por tipo de conjunto.
