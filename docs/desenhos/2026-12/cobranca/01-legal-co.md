# GestiaPH — Enquadramento legal CO da cobrança a residentes

**Time:** Security + FDE (C assinando), sob a Lume no centro · **Data:** 2026-12-12
**Decisão do Julio que este documento fundamenta:** a plataforma oferece duas formas de cobrar — **valor fixo mensal** ou **rateio**; nos dois, o condomínio pode ativar **fundo de reserva** e adicionar **taxas extras**.
**Método (reforço do Julio, 2026-12-12):** a análise legal é a **base do desenho, não anexo**. Cada modo/variante nasce mapeado ao artigo que o sustenta ou ao limite que a lei impõe. Onde a prática de mercado diverge da lei, o desenho segue a lei e a divergência é nomeada.

> **Aviso:** enquadramento para desenho de produto, não parecer jurídico. Antes de vender a um conjunto real, validar com advogado colombiano (propiedad horizontal) — em especial os pontos marcados ⚠️.

---

## 0. Veredito em uma página

| Pergunta | Resposta |
|---|---|
| "Valor fixo mensal **igual para todas as unidades**" é compatível com a Ley 675? | **Não**, se os coeficientes diferem. É a variante (i) — risco jurídico **alto**: decisão de assembleia assim é impugnável e já foi declarada nula por tribunal (caso real, §3.1). Só é lícita quando *resulta* de coeficientes iguais, ou nas exceções estreitas da lei (§3.4). |
| E "valor fixo mensal" **por unidade, calculado pelo coeficiente e congelado no período**? | **Sim — é exatamente o modelo legal.** É a variante (ii), risco **baixo**. A assembleia aprova o presupuesto anual; a quota de cada unidade = presupuesto ÷ 12 × coeficiente, fixa durante a vigência. O residente vê um valor fixo mensal; a lei vê proporcionalidade. **Esta é a recomendação** (§3.5). |
| E fixo **por tipo de unidade** (ex.: casas X, apartamentos Y)? | **Não** como regra de expensas, se dentro do tipo os coeficientes diferem — variante (iii), risco **alto**, e é literalmente o fato do caso anulado. Só vale se o tipo coincidir com coeficiente idêntico, ou para cobranças que **não são expensas** (uso opcional, consumo medido — §6). |
| Rateio mensal das despesas reais é lícito? | **Sim, com conciliação.** A lei exige presupuesto anual aprovado (art. 38-4); ela não proíbe liquidar pelo gasto real, mas o rateio puro sem presupuesto aprovado deixa a cobrança sem o ato que a legitima. Desenho lícito: presupuesto aprovado como teto/moldura + liquidação pelo real + regularização (§4). |
| Fundo de reserva é opcional? | **Não.** O *fondo de imprevistos* é **obrigatório**: recargo **≥1%** sobre o presupuesto anual (art. 35). "Ativar fundo" no produto = configurar percentual ≥1% e, se quiser, um fundo voluntário **acima** do mínimo. Desativar abaixo de 1% viola a lei (exceção: VIS/VIP ≤5 unidades). |
| Taxas extras: quem cria? | Depende da natureza (§6): expensa não-necessária e extraordinária grande → assembleia (70% nos casos do art. 46); uso opcional/exploração de bem comum → regulamento/assembleia autoriza, consejo/administrador opera dentro da autorização; multa → só assembleia ou consejo com devido processo, teto 2 quotas/multa e 10 no total (art. 59). Administrador **não** cria cobrança nova sozinho. |

**Recomendação de desenho (não frustra a decisão do Julio, muda só o rótulo interno):**

- **Modo A — "Cuota fija mensual"** = variante (ii): valor fixo por unidade durante a vigência, derivado de `presupuesto anual aprovado ÷ 12 × coeficiente`. Na tela do residente e na venda: "valor fixo mensal". No motor: proporcionalidade legal auditável.
- **Modo B — "Rateio / cuota variable"** = liquidação mensal pelo gasto real, também **× coeficiente**, dentro da moldura do presupuesto aprovado, com regularização periódica.
- Nos dois modos, o **coeficiente é o índice de rateio inegociável** para expensas. O que o condomínio escolhe é *a base temporal* (presupuesto congelado vs. gasto real), nunca *o índice de distribuição* das expensas.
- Igualdade de valor entre unidades só aparece no produto onde a lei a permite: coeficientes iguais, cobranças de uso opcional (salão, parqueadero de visitantes por hora), consumo medido por unidade e compensação por uso exclusivo aprovada em assembleia.

---

## 1. Fontes

Texto oficial usado como base (consultado em 2026-12-12):

1. **Ley 675 de 2001** (3-ago-2001, Diario Oficial 44.509), texto compilado oficial — Compilación Normativa Hacendaria Distrital (Secretaría Distrital de Hacienda, Bogotá): https://compilacionjuridica.shd.gov.co/compilacion/docs/ley_0675_2001.htm
2. Mesma lei, compilação da Secretaría del Senado: http://www.secretariasenado.gov.co/senado/basedoc/ley_0675_2001_pr001.html
3. **Ley 2079 de 2021**, arts. 42–46 (alterações aos arts. 8, 25, 29, 35, 36 da Ley 675 — exceção VIS/VIP ≤5 unidades), via texto compilado acima.
4. **Superintendencia Financiera**, certificação do interés bancario corriente de dez/2026 (Resolución 1908 de 2026): https://www.superfinanciera.gov.co/publicaciones/10116342/superfinanciera-certifica-el-interes-bancario-corriente/
5. **Tribunal Superior del Distrito Judicial de Manizales**, Sala Civil Familia, 13-nov-2020, rad. 17174-31-12-001-2019-00084-01 (nulidade de quota uniforme casas/apartamentos): https://www.ramajudicial.gov.co/documents/16093629/54221143/4.+2018-84.pdf/b7150d39-0221-45b8-8868-3c08c5b39d44
6. **CTCP** (Consejo Técnico de la Contaduría Pública), conceito 2022-0019 e Orientación Técnica 15 — fundo de imprevistos como ativo de destinação específica, conta separada: https://www.ctcp.gov.co/CMSPages/GetFile.aspx?guid=5212897e-dcc7-4a9d-aae5-77caebe8ddc8
7. **Minvivienda**, conceito jurídico 2021EE0012798 (cobro de cuotas morosas, acordos): https://www.minvivienda.gov.co/sites/default/files/conceptos_juridicos/2021ee0012798.pdf
8. **Código General del Proceso (Ley 1564 de 2012)**, arts. 382 (impugnação de decisões de assembleia, 2 meses) e 422 (título executivo: obrigação clara, expressa e exigível) — citados via decisão do item 5 e do art. 48 da Ley 675.
9. Corte Constitucional, **C-782 de 2004** (proporcionalidade pelo coeficiente é critério de equidade, não viola igualdade) e **C-522 de 2002** (voto por coeficiente nas decisões econômicas em vivienda) — citadas via decisão do item 5.

Fontes secundárias (prática de mercado, nunca acima da lei): guias de administradoras e imprensa jurídica sobre pronto pago e fundo — usadas só para nomear divergências (§7).

**Convenção deste documento:** cada regra é etiquetada **[LEI]** (obrigação/proibição da Ley 675 ou norma correlata), **[REGULAMENTO/ASSEMBLEIA]** (espaço que a lei deixa ao reglamento de propiedad horizontal ou à decisão da assembleia) ou **[PRODUTO]** (escolha de desenho do GestiaPH dentro do espaço lícito).

---

## 2. Fundação: artigo → o que obriga/permite/proíbe → consequência no desenho

Esta é a tabela-mestra. Todo o resto do documento é desdobramento dela.

| Artigo (Ley 675) | O que obriga / permite / proíbe | Consequência direta no desenho |
|---|---|---|
| **Art. 3** — definições | **[LEI]** *Expensas comunes necesarias* = erogações da administração e dos serviços comuns essenciais (manutenção, reparo, reposição, reconstrução, vigilância, serviços públicos essenciais). Expensa **não** necessária só é obrigatória se aprovada pela maioria qualificada. *Coeficiente* define participação nos bens comuns, na assembleia **e** "la proporción con que cada uno contribuirá en las expensas comunes". *Módulos de contribución* só para setores em uso comercial/misto. | O catálogo de rubros do produto nasce classificado: **necessária** vs. **não-necessária** (a segunda exige gate de 70%). Coeficiente é campo-mestre da unidade, não parâmetro opcional de cobrança. Módulo de contribuição é feature só de comercial/misto. |
| **Art. 5, §1º** | **[LEI]** Regulamento que viola norma imperativa da lei "se entenderá no escrito" (tem-se por não escrito). | Configuração do condomínio **não pode** sobrescrever regra imperativa. O produto deve **bloquear** config ilegal (ex.: fundo <1%, juros > teto, quota igual com coeficientes distintos), não só avisar. |
| **Art. 19, §2º** | **[LEI/REGULAMENTO]** Regulamento pode autorizar **exploração econômica de bens comuns** (sem transferir domínio); a contraprestação vai a expensas ou investimento, como decidir a assembleia. | Base legal das taxas de uso (salão, parqueadero de visitantes, antenas, publicidade): cobrança por uso, valor igual por uso é lícito porque **não é expensa**. Receita entra como ingresso da copropiedade, destino definido pela assembleia. |
| **Art. 22–23** | **[LEI]** Parqueaderos de visitantes, salões e recreação **não** podem ser de uso exclusivo. Quem tem uso exclusivo de bem comum paga "compensaciones económicas por el uso exclusivo, según lo aprobado en la asamblea general" (art. 23-4). | Taxa de parqueadero atribuído/terraço = compensação aprovada em assembleia, pode ser valor fixo por vaga — não é expensa, não segue coeficiente. Produto exige registrar o ato de aprovação. |
| **Art. 25** (redação Ley 2079/2021) | **[LEI]** O regulamento **deverá** señalar os coeficientes; eles determinam (1) direitos sobre bens comuns, (2) participação na assembleia, (3) "el índice de participación con que cada uno… ha de contribuir a las expensas comunes… mediante el pago de cuotas ordinarias y extraordinarias", salvo módulos de contribuição previstos no regulamento. | **O artigo central.** Ordinária **e** extraordinária seguem coeficiente. Não há terceira via legal de distribuição de expensas em residencial. Os dois modos do Julio distribuem por coeficiente; diferem só na base (presupuesto vs. real). |
| **Art. 26–27** | **[LEI]** Coeficiente = área privada construída da unidade ÷ área privada total (residencial). Parqueadero/depósito podem ponderar área + destinação. Comercial/misto: ponderação objetiva área + destinação/características, critérios expressos no regulamento. | Importação de coeficientes vem da escritura/regulamento (fonte da verdade), com validação soma = 100%. Produto não "calcula" coeficiente por conta própria para cobrar diferente do regulamento. |
| **Art. 28** | **[LEI]** Modificar coeficientes exige **70%** e só em 4 eventos taxativos (erro aritmético/parâmetro legal ignorado; adição de bens privados; extinção parcial; mudança de destinação considerada no cálculo). | "Corrigir" quota desigual mudando a regra de cobrança **não** é caminho; o caminho é reformar coeficientes pelo art. 28 (escritura + registro). Produto: fluxo de reforma de coeficientes separado do fluxo de cobrança. |
| **Art. 29** | **[LEI]** Proprietários **obrigados** a contribuir às expensas necessárias "de acuerdo con el reglamento". Solidariedade: proprietário ↔ tenedor (ordinárias); vendedor ↔ comprador (dívidas na transferência). Notário exige **paz y salvo** na escritura; sem ele, consta a solidariedade. Obrigação vale mesmo sem ocupar/usar (§2º). Exceção: 1º piso sem uso de ascensor não paga ascensor (§3º). VIS/VIP ≤5 un.: assembleia decide quais expensas assumem (§4º, Ley 2079). | Devedor no sistema = unidade/proprietário, com tenedor solidário nas ordinárias. Paz y salvo é documento legal com efeito notarial (§2.6). Flag de isenção de ascensor por unidade. Regime especial VIS/VIP ≤5 como tipo de tenant com regras próprias. |
| **Art. 30** | **[LEI]** Atraso gera **juros de mora = 1,5 × interés bancario corriente** certificado pela Superfinanciera; assembleia pode fixar **inferior** (nunca superior). Lista de morosos pode ser publicada só onde não há trânsito constante de visitantes. | Teto de juros é **hard cap** no motor, alimentado pela certificação mensal da Superfinanciera. Config só para baixo, com ato de assembleia registrado. Publicação de morosos: feature com restrição de audiência (só copropietários autenticados). |
| **Art. 31** | **[LEI]** Em comercial/misto, regulamento deve setorizar bens/serviços não gerais; expensas do setor são dos proprietários do setor, pelos módulos; recursos do setor só pagam sua destinação, previstos no presupuesto. | Rateio setorial é o único "rateio parcial" legal — e só comercial/misto. Em residencial, não existe "só quem usa a piscina paga a piscina" como expensa (ver §6.4). |
| **Art. 32, §** | **[LEI]** Pessoa jurídica pode ser usuária única de serviços públicos das zonas comuns (medidor comum ou diferença medidor geral − individuais). Medidores individuais novos exigem 70%. | Consumo medido de zona comum entra no presupuesto; consumo individual medido é cobrança por consumo real da unidade, fora do coeficiente (§6.5). |
| **Art. 34** | **[LEI]** Recursos patrimoniais = expensas ordinárias e extraordinárias, multas, juros, **fondo de imprevistos** e demais ingressos. | Plano de contas do produto espelha esta lista; fundo é patrimônio da pessoa jurídica, não depósito do proprietário (§5.4). |
| **Art. 35** | **[LEI]** Fundo de imprevistos **obrigatório**: recargo **≥1%** sobre o presupuesto anual de gastos comuns + outros ingressos que a assembleia decidir. Assembleia pode **suspender** a cobrança quando o saldo atingir **50%** do presupuesto ordinário do ano. Administrador só dispõe com aprovação da assembleia, conforme regulamento. Extraordinária adicional só se o fundo for insuficiente (§1º). VIS/VIP ≤5: fundo potestativo (§2º). | "Ativar fundo de reserva" = percentual configurável **com piso de 1%**; suspensão automática/manual ao atingir 50% é regra de estado; uso exige ato de aprovação; extraordinária exige checagem prévia de insuficiência do fundo (§5). |
| **Art. 37–38** | **[LEI]** Assembleia é o órgão de direção; decisões legais/reglamentares obrigam ausentes e dissidentes. Funções: aprovar estados financeiros e **presupuesto anual** (38-2); aprovar presupuesto e **cuotas ordinárias/extraordinárias** e incrementar o fundo (38-4); autorizar **qualquer** erogação do fundo (38-11); reformar regulamento (38-6); sancionar (38-9). | Nenhuma quota nasce sem ato de assembleia vinculado no sistema (ata + quórum + votação). Presupuesto e quotas são objetos versionados com vigência. |
| **Art. 39** | **[LEI]** Assembleia ordinária ≥1×/ano, nos 3 meses após o fim do período orçamentário se o regulamento silenciar; convocação ≥15 dias corridos; convocação traz relação de devedores. Extraordinária: administrador, consejo, revisor ou ≥1/5 dos coeficientes. | Calendário do ciclo de cobrança ancora na assembleia ordinária; o produto agenda convocação com pauta de presupuesto e lista de devedores. |
| **Art. 45** | **[LEI]** Quórum: >50% dos coeficientes; decisão: metade +1 dos coeficientes representados. Nenhuma maioria exigível >70% (salvo extinção); decisão contra este artigo é **absolutamente nula**. | Motor de votação por coeficiente (decisões econômicas; C-522/2002). Validação de quórum é gate para registrar aprovação de presupuesto/quota. |
| **Art. 46** | **[LEI]** Maioria qualificada de **70% dos coeficientes do conjunto** para, entre outros: (2) expensas extraordinárias cujo total na vigência supere **4×** as expensas necessárias mensais; (3) expensas comuns **não-necessárias**; (5) reforma de regulamento; (4) uso exclusivo solicitado por copropietário. Não pode ser em reunião não presencial nem 2ª convocação sem atingir os 70%. | Gates automáticos: o sistema calcula se a extraordinária cruza 4×/vigência e se o rubro é não-necessário → exige registro de 70% antes de liquidar. |
| **Art. 48** | **[LEI]** Cobro judicial executivo: anexos **somente** poder, certificado de existência/representação, **certificado do administrador como título executivo** "sin ningún requisito ni procedimiento adicional" e certificado de juros da Superfinanciera (ou trecho do regulamento com juros inferior). Não exige esgotar solução de conflitos. | O produto gera o **certificado de dívida** com força de título executivo: precisa ser claro, expresso e exigível por quota (valor, vencimento, juros) — é o dossiê jurídico (§2.6). |
| **Art. 49 + CGP 382** | **[LEI]** Administrador, revisor e proprietários podem **impugnar** decisão de assembleia contrária à lei/regulamento; prazo de **2 meses** (caducidade). | Toda decisão de cobrança guarda trilha impugnável: ata, quórum, votos por coeficiente, presupuesto. Janela de risco de 2 meses após cada assembleia que aprova quotas. |
| **Art. 50–51** | **[LEI]** Administrador representa e **cobra/recauda** quotas ordinárias/extraordinárias, multas e qualquer obrigação pecuniária, "iniciando oportunamente el cobro judicial… sin necesidad de autorización alguna" (51-8). Prepara presupuesto detalhado e contas (51-1, 51-4). Expede **paz y salvo** a cada troca de tenedor/proprietário (51-13). Responde por dolo/culpa; culpa leve presumida se viola lei/regulamento (art. 50). | Administrador executa, não cria cobrança. Paz y salvo é função legal do administrador — emissão no produto com assinatura/responsabilidade dele. Cobrança judicial não precisa de autorização prévia da assembleia. |
| **Art. 53–55** | **[LEI/REGULAMENTO]** Consejo: obrigatório em comercial/misto >30 bens privados; potestativo em residencial >30. Funções: as que o regulamento lhe der para a pessoa jurídica cumprir seus fins (art. 55). | Consejo só pode o que o regulamento delegar. Produto: permissões do consejo são configuráveis **a partir do regulamento**, nunca presumidas. |
| **Art. 58–62** | **[LEI]** Sanções por obrigação **não pecuniária**: publicação de infratores; **multas sucessivas ≤2× expensas mensais do infrator cada uma, soma ≤10×**; restrição de bens comuns **não essenciais**. Nunca restringir bem essencial nem de uso exclusivo. Impõe assembleia ou consejo **se o regulamento lhe atribuir**, com devido processo, defesa, proporcionalidade (art. 60). Comité de convivencia não sanciona. | Módulo de multas com tetos duros (2×/10×), workflow de devido processo e proibição de bloquear bem essencial (portaria, ascensor, acesso). Multa não é "taxa extra" livre. |

---

## 3. Pergunta central: valor fixo igual para todos × coeficiente

### 3.1 O que a lei manda

O índice de contribuição às expensas — ordinárias **e** extraordinárias — é o coeficiente de copropiedad (art. 25-3), calculado pela área privada construída relativa (art. 26) e fixado no regulamento/escritura (arts. 5-6, 25). A única exceção de distribuição prevista é o módulo de contribuição setorial em uso comercial/misto (arts. 3, 25-3, 31) e a isenção de ascensor do 1º piso (art. 29, §3º). Norma de regulamento ou decisão de assembleia que contrarie norma imperativa tem-se por não escrita (art. 5, §1º) e é impugnável em 2 meses (art. 49; CGP art. 382).

A Corte Constitucional (C-782/2004, citada na decisão abaixo) sustenta que a proporcionalidade é critério de equidade: quem tem imóvel maior contribui mais; um critério estritamente igualitário seria *menos* equitativo. Ou seja: igualdade de valor não é o princípio da lei — **proporcionalidade é**.

**Caso real que decide a questão:** o Tribunal Superior de Manizales (13-nov-2020, rad. 17174-31-12-001-2019-00084-01) anulou decisão de assembleia do Condominio El Aeropuerto que fixou quota uniforme de COP 250.000 para casas e COP 150.000 para apartamentos, sem considerar coeficientes. Fundamentos: (i) o índice legal é o coeficiente (art. 25-3); (ii) a assembleia aprova presupuesto e quotas, mas "debe estarse a los lineamientos legales y reglamentarios… so pena de nulidad"; (iii) nem coeficientes errados/anacrônicos autorizam desviar — o caminho é reformar coeficientes pelo art. 28; (iv) a decisão contrariava "normas de orden público" e o próprio regulamento. Note: a votação tinha quórum (71,43% de coeficientes) e maioria (53,63%) — **o vício foi de substância, não de forma**. Nem unanimidade informal salva com segurança: a fonte secundária que sugere "válido se todos aprovarem" diverge da lei e da jurisprudência acima; pelo reforço do Julio, **o desenho segue a lei e nomeia a divergência** (§7).

### 3.2 Variante (i) — fixo igual para todas as unidades

- **Compatibilidade:** incompatível quando os coeficientes diferem. Substitui o índice legal (art. 25-3) por 1/N.
- **Risco jurídico: ALTO.** Impugnação por qualquer proprietário em 2 meses (art. 49/CGP 382) com precedente direto de nulidade; quotas cobradas sob decisão nula geram discussão de restituição/reliquidação; certificado de dívida (art. 48) baseado em quota ilegal enfraquece o cobro executivo; administrador exposto à presunção de culpa leve por violar a lei (art. 50). Para o GestiaPH: vender/featurear o modo como opção normal cria risco reputacional e de responsabilidade por induzir o cliente ao ilícito.
- **Quando o valor igual é lícito:** quando ele é *resultado*, não regra — todas as unidades com o mesmo coeficiente (ex.: torres de apartamentos idênticos); VIS/VIP ≤5 unidades no regime potestativo (arts. 25 §1º, 29 §4º, 35 §2º) ⚠️ validar alcance com advogado; cobranças que não são expensas (§6).

### 3.3 Variante (iii) — fixo por tipo de unidade

- **Compatibilidade:** incompatível como regra de expensas se dentro do tipo (ou entre tipos) o valor não reproduz os coeficientes. É exatamente o fato anulado em Manizales (casas vs. apartamentos).
- **Risco jurídico: ALTO** (mesmo da variante i), com agravante de ser o padrão já julgado.
- **Quando é lícito:** tipo = grupo de coeficiente idêntico (o fixo por tipo apenas exibe o resultado do cálculo por coeficiente); ou cobrança não-expensa por tipo de uso (ex.: compensação de parqueadero por vaga, art. 23-4; tarifa de salão por evento, art. 19 §2º).

### 3.4 Variante (ii) — fixo por unidade, pelo coeficiente, congelado no período ✅

- **Compatibilidade:** é o modelo que a lei descreve. Assembleia aprova presupuesto anual e quotas (art. 38-2/4); cada unidade paga `presupuesto anual ÷ 12 × coeficiente` (+ fundo ≥1% e extraordinárias aprovadas, também por coeficiente). O valor é **fixo mensal para aquela unidade** durante a vigência — previsibilidade total para o residente, proporcionalidade total para a lei.
- **Risco jurídico: BAIXO**, residual apenas de execução: quórum/maioria corretos (arts. 45–46), coeficientes conforme regulamento, ata registrada (art. 47), fundo ≥1% (art. 35), juros ≤ teto (art. 30).
- **Números crus (exemplo):** presupuesto anual COP 1.200.000.000 → mensal COP 100.000.000. Unidade com coeficiente 0,50% paga COP 500.000/mês; unidade com 0,25% paga COP 250.000/mês; unidade com 1,00% paga COP 1.000.000/mês. Fundo mínimo: 1% × 1.200.000.000 = COP 12.000.000/ano (COP 1.000.000/mês no conjunto; COP 5.000/mês na unidade de 0,50%). Suspensão do fundo quando o saldo atingir 50% do presupuesto ordinário = COP 600.000.000 neste exemplo.

### 3.5 Recomendação de desenho

1. **[PRODUTO]** Modo A chama-se, para o cliente, **"cuota fija mensual"**; internamente é `presupuesto_aprovado × coeficiente`, congelado na vigência. A tela mostra o valor fixo da unidade e, em detalhe auditável, presupuesto, coeficiente e ato de aprovação.
2. **[PRODUTO]** **Não oferecer** "igual para todos" nem "por tipo" como regra de expensas. Se o conjunto insistir (prática comum em conjuntos pequenos), o produto registra que a configuração é contrária ao art. 25-3, exige ciência formal e **não** a apresenta como opção suportada — ou bloqueia. Decisão de risco do Julio; recomendação Security+FDE: **bloquear** para expensas, permitir valor igual só nas cobranças do §6. ⚠️
3. **[PRODUTO]** Se os coeficientes do conjunto estão errados e geram a demanda por "igualar", o fluxo oferecido é o legal: diagnóstico + reforma de coeficientes (art. 28: 70% + um dos 4 eventos + escritura/registro), não atalho de cobrança.
4. **[REGULAMENTO/ASSEMBLEIA]** Arredondamento da quota (ex.: ao milhar) é espaço de regulamento/assembleia, desde que determinístico, igual para todos e com resíduo auditado — arredondamento não pode virar redistribuição disfarçada.

---

## 4. Rateio das despesas reais × presupuesto aprovado

### 4.1 O que a lei exige

- **[LEI]** Presupuesto anual de ingressos e gastos aprovado pela assembleia (art. 38-2/4), preparado detalhadamente pelo administrador, incluindo primas de seguros (art. 51-1/4), e quotas para atender expensas ordinárias/extraordinárias aprovadas no mesmo ato (art. 38-4).
- **[LEI]** A lei **não** fixa percentual de aumento anual nem indexa a quota a IPC/salário mínimo: quem decide é a assembleia sobre o presupuesto. Também não proíbe liquidar pelo gasto real — ela regula *quem aprova* (assembleia), *como distribui* (coeficiente) e *para quê* (expensas necessárias; não-necessárias com 70%).
- **[LEI]** Gasto fora do presupuesto não vira automaticamente quota: ou é imprevisto coberto pelo fundo (art. 35, com autorização da assembleia — art. 38-11), ou é extraordinária aprovada (art. 38-4; 70% se >4× mensais na vigência ou se não-necessária — art. 46-2/3).

### 4.2 Como conciliar rateio real com presupuesto aprovado

Desenho lícito do Modo B (rateio), em três camadas:

1. **Moldura:** assembleia aprova presupuesto anual estimado + regra de liquidação variável ("cuota mensual = gasto real do mês × coeficiente, dentro do presupuesto aprovado, com regularização trimestral/anual"). A aprovação da *regra* é o ato do art. 38-4; sem ela, rateio puro é cobrança sem ato legitimador.
2. **Liquidação mensal:** gasto real apurado por rubro (necessário vs. não-necessário), distribuído por coeficiente (ou módulo setorial em comercial/misto, art. 31). Rubro não-necessário só entra se aprovado com 70% (art. 46-3).
3. **Regularização:** diferença acumulado real × presupuesto é reportada à assembleia (execução orçamentária, art. 51-4); estouro relevante exige extraordinária ou reforma do presupuesto em assembleia extraordinária (art. 39); sobra vira excedente destinado pela assembleia (fundo, investimento ou redução de quotas futuras — decisão registrada, nunca apropriação pelo administrador).

**Riscos do rateio puro sem moldura:** quota de mês alto sem aprovação específica → impugnação; impossibilidade de emitir certificado executivo limpo (valor não decorre de ato de assembleia); fundo de 1% sem base (1% *de quê*, se não há presupuesto? — art. 35 ancora no presupuesto anual). Por isso o Modo B do GestiaPH **exige** presupuesto aprovado como pré-condição de ativação, igual ao Modo A. A diferença entre os modos é só o gatilho de variação do valor mensal.

**[PRODUTO]** Nos dois modos: presupuesto versionado (rascunho do administrador → aprovação com quórum/votos → vigência), execução vs. aprovado por rubro, e trava: liquidar acima do presupuesto sem extraordinária/fundo autorizado gera alerta bloqueante, não quota silenciosa.

---

## 5. Fundo de reserva = fondo de imprevistos (art. 35)

### 5.1 Mínimo legal vs. voluntário

- **[LEI]** Obrigatório constituir fundo para obrigações/expensas imprevistas, formado por recargo **não inferior a 1% sobre o presupuesto anual de gastos comuns**, mais outros ingressos que a assembleia considerar pertinentes (art. 35). Logo: "ativar fundo" no produto não é ligar/desligar — é configurar **≥1%**. Abaixo de 1% só no regime VIS/VIP ≤5 unidades, onde é potestativo (art. 35, §2º).
- **[REGULAMENTO/ASSEMBLEIA]** Percentual acima de 1%, aportes de outras receitas (exploração de bens comuns, multas, juros) e um **fundo voluntário adicional** (ex.: reserva para obra futura programada) são decisão da assembleia. Fundo voluntário para gasto *previsto* não é fondo de imprevistos: contabilmente é provisão/reserva com destinação própria — o produto deve separá-los para não misturar regimes de uso. ⚠️ (orientação contábil CTCP, fonte 6)
- **[LEI]** Assembleia pode **suspender** a cobrança quando o saldo disponível atingir **50% do presupuesto ordinário** do ano (art. 35). Suspender é faculdade, não obrigação; retomar quando cair abaixo é o comportamento esperado. **[PRODUTO]** estado do fundo: `acumulando → suspenso (≥50%) → retomado`, com ato registrado.
- **[LEI]** Extraordinária adicional ao recargo só pode ser aprovada quando os recursos do fundo forem **insuficientes** para as erogações a seu cargo (art. 35, §1º). **[PRODUTO]** gate: antes de aprovar extraordinária para imprevisto, mostrar saldo do fundo e registrar a insuficiência.

### 5.2 Conta separada, destinação e uso

- **[LEI]** O art. 35 não diz literalmente "conta bancária separada". Diz: fundo constituído pela pessoa jurídica, para imprevistos, uso pelo administrador **prévia aprovação da assembleia** e conforme regulamento; e o art. 38-11 dá à assembleia autorizar **qualquer** erogação com cargo ao fundo.
- **[REGULAMENTO/ASSEMBLEIA + prática contábil]** A Orientación Técnica 15 do CTCP trata o fundo como **ativo com destinação específica, mantido em conta de poupança/fiduciária separada**, apresentado separadamente nos estados financeiros, com a quota discriminando a parcela do fundo. **[PRODUTO]** adotar conta/rubro segregado e discriminação na conta de cobrança como padrão — é a leitura segura e auditável; apresentar como exigência de desenho/contábil, não como letra do art. 35.
- **[LEI]** Destinação: obrigações ou expensas **imprevistas**. Usar para tapar déficit ordinário previsível ou inadimplência desvirtua o fundo (prática divergente nomeada no §7). Urgência real não dispensa autorização: o regulamento pode prever procedimento urgente (ex.: consejo aprova e assembleia ratifica) ⚠️ — sem previsão, vale art. 38-11.
- **Reposição:** após uso, o recargo ≥1% continua até nova suspensão aos 50%; se o uso derrubar o saldo, a cobrança suspensa retoma. **[PRODUTO]** reposição é automática pela regra de estado, não decisão nova a cada mês.

### 5.3 Quem aprova o quê (fundo)

| Ato | Quem | Base |
|---|---|---|
| Criar/configurar percentual ≥1% | Assembleia (no presupuesto) | Arts. 35, 38-4 |
| Suspender cobrança (saldo ≥50%) | Assembleia | Art. 35 |
| Gastar do fundo | Assembleia autoriza; administrador executa | Arts. 35, 38-11 |
| Extraordinária por insuficiência do fundo | Assembleia (70% se >4×/não-necessária) | Arts. 35 §1º, 38-4, 46 |

### 5.4 Titularidade na venda da unidade

- **[LEI]** O fundo é recurso patrimonial **da pessoa jurídica** (art. 34), não depósito individual do proprietário. A lei não prevê devolução da parcela acumulada ao vendedor nem crédito ao comprador: quem compra entra na copropiedade com o fundo existente; quem vende não retira "sua parte". O que a lei regula na transferência é a **dívida**: solidariedade vendedor↔comprador pelas expensas não pagas e paz y salvo notarial (art. 29).
- **[REGULAMENTO/ASSEMBLEIA]** Regulamento que prometa devolução do fundo na venda colide com a natureza patrimonial do art. 34 ⚠️ — não suportar no produto. Acerto econômico entre vendedor e comprador sobre o fundo é negociação privada no preço, fora da copropiedade.
- **[PRODUTO]** Estado de conta da unidade mostra contribuições ao fundo como histórico, com legenda de que não são saldo resgatável. Paz y salvo não inclui "crédito de fundo".

---

## 6. Taxas extras: quem pode criar o quê

Regra geral: **administrador não cria cobrança** (executa e recauda — art. 51-8); **consejo só pode o que o regulamento delegar** (art. 55); **assembleia cria** o que a lei lhe reserva (art. 38). Classificação por natureza:

### 6.1 Expensa extraordinária (gasto comum fora do ordinário)

- **[LEI]** Assembleia aprova quotas extraordinárias (art. 38-4), distribuídas por coeficiente (art. 25-3), com finalidade e prazo definidos no ato.
- **[LEI]** **70% dos coeficientes do conjunto** se o total na vigência superar **4× as expensas necessárias mensais** (art. 46-2) ou se for expensa **não-necessária** (art. 46-3; art. 3). Abaixo disso e sendo necessária: maioria ordinária (art. 45).
- **[LEI]** Se for imprevisto, antes checar insuficiência do fundo (art. 35, §1º).
- **Números crus:** expensas necessárias mensais de COP 100.000.000 → extraordinárias acumuladas na vigência acima de COP 400.000.000 exigem 70%. Uma extraordinária única de COP 450.000.000, ou três de COP 150.000.000, cruzam o gate.

### 6.2 Uso opcional e exploração de bens comuns (salão, parqueadero de visitantes, etc.)

- **[LEI/REGULAMENTO]** Regulamento pode autorizar exploração econômica de bens comuns; destino da receita (expensas ou investimento) decide a assembleia (art. 19, §2º). Salões/parqueaderos de visitantes não viram uso exclusivo (art. 22).
- **[REGULAMENTO/ASSEMBLEIA]** Tarifa por uso (hora/evento/vaga) pode ser **valor igual para todos os usuários** — não é expensa, é contraprestação por uso opcional. Quem fixa a tabela: assembleia ou, se o regulamento delegar, consejo; administrador opera (reserva, cobrança, recaudo — art. 51-8).
- **[PRODUTO]** Taxa de uso exige vínculo com a autorização (regulamento/ata) e entra como ingresso da copropiedade com destino registrado. Tributação dessa receita (IVA/fatura) é tema do módulo fiscal — fora deste anexo, já mapeado no blueprint.

### 6.3 Compensação por uso exclusivo (parqueadero atribuído, terraço, depósito)

- **[LEI]** Uso exclusivo de bem comum não essencial (art. 22); atribuição solicitada por copropietário exige **70%** (art. 46-4); beneficiário paga compensação econômica **segundo o aprovado em assembleia** (art. 23-4) e arca com reparos locativos (art. 23-3).
- **[PRODUTO]** Valor fixo por vaga/terraço é lícito aqui. Registrar ato de atribuição + compensação; sem ato, não liquidar.

### 6.4 "Taxa só de quem usa" sobre serviço comum (piscina, ginásio, ascensor)

- **[LEI]** Se o serviço é bem/serviço comum do conjunto, seu custo é expensa comum distribuída por coeficiente, e a obrigação vale mesmo sem uso efetivo (art. 29, §2º). Cobrar só de usuários como *expensa* desvia do art. 25-3 — **risco alto**, mesma família da variante (i). Exceções legais: ascensor 1º piso (art. 29, §3º) e setores comerciais/mistos (art. 31).
- **[REGULAMENTO/ASSEMBLEIA]** O que pode existir: tarifa de uso opcional *adicional* (aula, reserva exclusiva de horário, convidado) como exploração (art. 19, §2º), sem retirar o custo-base comum do presupuesto. ⚠️ Fronteira fina: se a "tarifa" substitui o custeio comum, volta a ser expensa disfarçada.

### 6.5 Consumo medido

- **[LEI]** Serviços públicos de zonas comuns: pessoa jurídica pode ser usuária única por medidor comum/diferença (art. 32, §) → custo comum no presupuesto, por coeficiente. Medidores individuais: instalação exige 70% se ainda não houver (art. 32, §).
- **[REGULAMENTO/ASSEMBLEIA]** Consumo individual medido (água quente, gás, energia de unidade, recarga de veículo) cobra-se pelo **consumo real da unidade** — não é expensa comum, não segue coeficiente. Exige base no regulamento/ata, medidor e tarifa documentada (custo + eventual taxa de administração aprovada).
- **[PRODUTO]** Linha de consumo separada na conta, com leitura inicial/final e tarifa; nunca misturar com quota ordinária no certificado de dívida sem discriminação.

### 6.6 Multas de convivencia

- **[LEI]** Só por descumprimento de obrigação **não pecuniária** prevista em lei/regulamento, prévio requerimento escrito (art. 59). Tetos: **cada multa ≤2× as expensas necessárias mensais do infrator; soma das sucessivas ≤10×** (art. 59-2). Restrição só de bem comum **não essencial**; nunca bem essencial nem de uso exclusivo (art. 59-3 e §).
- **[LEI]** Impõe assembleia ou consejo **se o regulamento lhe atribuir** a faculdade, com devido processo, defesa/contradição/impugnação, proporcionalidade e graduação (art. 60). Comité de convivencia **não** sanciona (art. 58, §2º). Administrador faz cumprir sanção executoriada (arts. 51-12, 61).
- **Números crus:** unidade com expensas mensais de COP 500.000 → multa máxima por imposição COP 1.000.000; teto acumulado das sucessivas COP 5.000.000.
- **[PRODUTO]** Multa nasce de processo (requerimento → defesa → decisão → notificação → executória), nunca de lançamento direto do administrador. Teto 2×/10× é hard cap calculado sobre a expensa mensal da unidade infratora.

### 6.7 Resumo: matriz de competência

| Cobrança | Assembleia | Consejo | Administrador | Índice |
|---|---|---|---|---|
| Quota ordinária (presupuesto) | **Aprova** (38-4) | Revisa/propõe se regulamento mandar | Prepara, cobra (51-1/8) | Coeficiente |
| Extraordinária ≤4× e necessária | **Aprova** maioria ordinária | — | Cobra | Coeficiente |
| Extraordinária >4×/vigência ou não-necessária | **Aprova 70%** (46-2/3) | — | Cobra | Coeficiente |
| Fundo ≥1% / suspensão / gasto | **Aprova/autoriza** (35, 38-11) | Se regulamento delegar etapa prévia | Executa com autorização | Coeficiente (recargo sobre presupuesto) |
| Tarifa de uso opcional / exploração | Autoriza/destina receita (19 §2º) | Fixa tabela **se delegado** | Opera e recauda | Por uso (igual é lícito) |
| Compensação uso exclusivo | **Aprova** (23-4; 70% se atribuição a pedido, 46-4) | — | Cobra | Fixo aprovado |
| Consumo medido individual | Base em ata/regulamento | Se delegado | Lê, liquida, cobra | Consumo real |
| Multa convivencia | **Impõe** (ou consejo delegado) | Impõe **se delegado** (60) | Executa executoriada (51-12) | Teto 2×/10× da expensa mensal |
| Juros de mora < teto | **Fixa inferior** (30) | — | Aplica | ≤1,5× IBC |
| Pronto pago/desconto | **Cria** (§2.5) | Se delegado expressamente ⚠️ | Aplica a regra | % sobre quota, geral |

---

## 7. Juros de mora, pronto pago, título executivo e paz y salvo

### 7.1 Juros de mora (art. 30)

- **[LEI]** Atraso causa juros equivalentes a **1,5 × interés bancario corriente** certificado pela Superfinanciera; assembleia, com o quórum do regulamento, pode estabelecer **inferior**. Superior é ilegal; regulamento/ata nesse sentido tem-se por não escrito (art. 5, §1º).
- **Modalidade de referência:** a lei diz "interés bancario corriente" sem especificar modalidade. A prática consolidada usa **crédito de consumo y ordinario** ⚠️ (confirmar com advogado; o produto deve deixar a modalidade explícita e versionada, não implícita).
- **Número cru atual:** dez/2026, IBC consumo y ordinario = **19,51% E.A.** (Resolución 1908 de 2026, Superfinanciera) → teto de mora = 1,5 × 19,51% = **29,27% E.A.** ≈ **2,16% ao mês** [(1,2927)^(1/12)−1 = 2,1625%] ≈ 0,0704% ao dia. Sobre quota vencida de COP 500.000, 30 dias de mora no teto ≈ **COP 10.663**.
- **Cálculo [PRODUTO]:** juros por quota vencida, desde o vencimento até o pagamento, sobre o capital da quota (não capitalizar juros sobre juros salvo base legal/contratual expressa ⚠️), com a taxa certificada de cada mês de mora (a certificação é mensal) ou a taxa inferior aprovada, o que for menor. Guardar a certificação usada em cada liquidação — ela é anexo do cobro executivo (art. 48).
- **[LEI]** Publicação de morosos: permitida só em lugar sem trânsito constante de visitantes, garantindo conhecimento dos copropietários (art. 30, §); ata de assembleia inclui quem está em mora (art. 30). **[PRODUTO]** lista só em área autenticada de copropietários; nunca página pública, nunca portaria aberta.

### 7.2 Pronto pago / desconto por pagamento antecipado

- **[LEI]** A Ley 675 **não regula** pronto pago: nem ordena, nem proíbe expressamente. Não está entre as decisões de maioria qualificada do art. 46.
- **[REGULAMENTO/ASSEMBLEIA]** Quem pode criar: a **assembleia**, ao aprovar presupuesto e quotas (art. 38-4), por maioria ordinária (art. 45), registrada em ata e idealmente no regulamento; conceitos de Minvivienda/CTCP e prática jurídica convergem que desconto válido nasce de decisão de assembleia, não de iniciativa do administrador. Consejo só se houver delegação expressa ⚠️.
- **Condições de desenho [PRODUTO]:** (i) benefício **geral** — qualquer unidade que pague até a data ganha, sem favor individual; (ii) **orçado**: se todos pagarem com desconto, o presupuesto ainda fecha (o desconto é custo previsto ou a quota-base é calculada já considerando a adesão esperada); (iii) incide sobre quota ordinária (extraordinária/fundo só se a ata disser); (iv) **não** pode ser recargo disfarçado: "pague X até o dia 5 ou X+5% depois" em que X+5% é a quota aprovada e o "desconto" só evita punição — se o valor pós-data supera a quota aprovada, o excedente é juros de mora e obedece ao teto do art. 30.
- **Acordo/condonação de dívida existente** é outra figura: transação sobre capital/juros de moroso exige base de assembleia/regulamento e registro; administrador não condona por conta própria ⚠️ (conceito Minvivienda, fonte 7).

### 7.3 Título executivo e cobrança judicial (art. 48)

- **[LEI]** No processo executivo por multas ou obrigações de expensas ordinárias/extraordinárias + juros, o juiz só pode exigir como anexos: poder, certificado de existência/representação, **certificado expedido pelo administrador como título executivo** (sem requisito/procedimento adicional) e cópia do certificado de juros da Superfinanciera ou do trecho do regulamento que autorize juros inferior. Não é preciso esgotar mecanismos de solução de conflitos (art. 48).
- **[LEI]** Administrador cobra e inicia cobro judicial **sem necessidade de autorização** (art. 51-8), diretamente ou por apoderado.
- **[PRODUTO]** O certificado gerado precisa sustentar obrigação **clara, expressa e exigível** (CGP art. 422, aplicado pelos juízes a estes certificados): por unidade e por quota — conceito (ordinária/extraordinária/fundo/multa), período, valor, vencimento, juros e taxa/certificação, ato de assembleia que aprovou presupuesto/quota, coeficiente aplicado. Certificado genérico ("deve COP X") já foi motivo de denegação de mandamiento em decisões de primeira instância — discriminação é requisito de desenho, não enfeite.
- **Pré-condição silenciosa:** quota ilegal na origem (variante i/iii, extraordinária sem 70%, multa sem devido processo) contamina o título. O gate legal na criação da cobrança é o que torna o certificado executável depois.

### 7.4 Paz y salvo e estado de conta (arts. 29, 51-13)

- **[LEI]** Na escritura de transferência, o notário **exige paz y salvo** de expensas expedido pelo representante legal; sem ele, consta na escritura a solicitação ao administrador e a solidariedade do novo proprietário pelas dívidas existentes (art. 29). Administrador expede paz y salvo a cada troca de tenedor ou proprietário (art. 51-13).
- **[PRODUTO]** Paz y salvo só com saldo zero; com acordo de pagamento vigente, emitir **estado de conta** que declare o acordo (nunca "limpo" com acordo quebrado ou saldo aberto). Documento com validade, código de verificação e histórico por unidade — alinhado ao blueprint (E03). Retenção indevida de paz y salvo para forçar pagamento de rubro ilegal é risco do conjunto e do administrador (art. 50) ⚠️.

---

## 8. Divergências mercado × lei (o desenho segue a lei)

| Prática comum de mercado | O que a lei diz | Desenho GestiaPH |
|---|---|---|
| Quota igual para todos "por acordo" em conjunto pequeno | Art. 25-3 manda coeficiente; decisão uniforme já anulada (Manizales 2020), mesmo com quórum/maioria | Não oferecer como regra de expensas; oferecer reforma de coeficientes (art. 28) |
| Quota por tipo (casa/apartamento, torre A/B) | Idem — é o fato do caso anulado | Só se tipo = coeficiente idêntico (exibição), ou cobrança não-expensa |
| Fundo "opcional" ou de 0,5% "para não pesar" | Mínimo 1% obrigatório (art. 35), salvo VIS/VIP ≤5 | Piso de 1% travado na configuração |
| Fundo usado para cobrir inadimplência/déficit ordinário | Destinação é imprevisto, com autorização da assembleia (arts. 35, 38-11) | Uso exige ato + justificativa de imprevisto; déficit vai a extraordinária/reforma de presupuesto |
| Administrador/consejo cria "taxa" nova ou sobe quota | Quota nasce de presupuesto aprovado em assembleia (art. 38-4); consejo só o delegado (art. 55) | Nenhuma cobrança sem ato vinculado; permissões por delegação do regulamento |
| Extraordinária aprovada por maioria simples sendo >4× ou obra não-necessária | 70% dos coeficientes (art. 46-2/3) | Gate automático de 70% antes de liquidar |
| Juros de mora "2,5%/mês" fixos no regulamento | Teto 1,5× IBC certificado, variável mensal (art. 30); dez/2026 = 29,27% E.A. ≈2,16%/mês | Teto dinâmico pela certificação Superfinanciera; config só para baixo |
| "Desconto" que é recargo após a data | Excedente sobre a quota aprovada é mora e obedece ao art. 30 | Pronto pago orçado e geral; recargo disfarçado bloqueado |
| Multa lançada direto pelo administrador / bloqueio de portaria ou ascensor | Devido processo, assembleia/consejo delegado, tetos 2×/10×, nunca bem essencial (arts. 59–60) | Workflow de sanção com tetos duros e proibição de bloquear essencial |
| Lista de morosos na portaria/elevador | Só onde não há trânsito constante de visitantes (art. 30, §) | Lista só autenticada para copropietários |
| Devolução do fundo ao vendedor | Fundo é patrimônio da pessoa jurídica (art. 34); sem devolução prevista | Sem saldo resgatável; acerto é privado entre vendedor/comprador |
| Rateio mensal do gasto real sem presupuesto aprovado | Presupuesto e quotas aprovados em assembleia (art. 38-2/4); fundo ancora no presupuesto (art. 35) | Modo rateio exige presupuesto-moldura + regularização |

---

## 9. Consequências consolidadas para os dois modelos, fundo e taxas

### Modo A — Cuota fija mensual (variante ii)
- Pré-condições: coeficientes do regulamento importados (soma 100%), presupuesto anual aprovado com quórum/maioria registrados, fundo ≥1% incluído ou suspenso por ato (saldo ≥50%).
- Liquidação: `quota_unidade = (presupuesto_anual/12 × coeficiente) + (fundo_mensal × coeficiente) + extraordinárias_vigentes × coeficiente + linhas não-expensa da unidade` (uso, consumo, compensação, multa executoriada), cada linha discriminada.
- Congelamento: valor ordinário fixo na vigência; muda só por novo presupuesto, extraordinária aprovada ou suspensão/retomada do fundo — sempre com ato.

### Modo B — Rateio (cuota variable)
- Mesmas pré-condições + regra de liquidação variável aprovada em assembleia.
- Liquidação: `quota_unidade = gasto_real_mês × coeficiente` por rubro classificado (necessário/não-necessário aprovado), + fundo sobre presupuesto (não sobre gasto real, para manter a base do art. 35) + linhas não-expensa.
- Regularização periódica contra presupuesto; estouro → extraordinária ou reforma; sobra → destino decidido em assembleia.

### Fundo de reserva (nos dois modos)
- Config: percentual ≥1% (piso travado), conta/rubro segregado, discriminação na conta, estado acumulação/suspensão ≥50%/retomada, uso só com autorização da assembleia, extraordinária por imprevisto só com insuficiência registrada. Fundo voluntário adicional é objeto separado, com destinação própria aprovada.

### Taxas extras (nos dois modos)
- Toda taxa nasce classificada numa das categorias do §6, com competência e índice próprios; o sistema impede lançar como "extra genérica" sem categoria, ato e índice. Multa nunca é taxa: é sanção com processo e teto.

### Travas de produto derivadas da lei (hard rules)
1. Coeficiente é o único índice de expensas em residencial; módulo setorial só comercial/misto.
2. Sem ato de assembleia (ata, quórum, votos por coeficiente) não há presupuesto, quota, extraordinária, gasto de fundo nem pronto pago.
3. Gates de 70%: extraordinária >4×/vigência, expensa não-necessária, reforma de regulamento/coeficientes, uso exclusivo a pedido, medidores individuais novos.
4. Fundo: piso 1%, suspensão só ≥50% com ato, uso só autorizado.
5. Juros: teto dinâmico 1,5× IBC (consumo y ordinario ⚠️), config só para baixo com ato.
6. Multa: processo + tetos 2×/10× + nunca bloquear bem essencial.
7. Paz y salvo só com saldo zero; certificado de dívida discriminado por quota para valer como título executivo (art. 48).
8. Morosos: visibilidade restrita a copropietários (art. 30, §).

---

## 10. Pontos ⚠️ para validação com advogado CO antes de vender

1. Modalidade do IBC de referência do art. 30 (consumo y ordinario é prática, a lei não especifica).
2. Alcance exato do regime VIS/VIP ≤5 unidades (arts. 25 §1º, 29 §4º, 35 §2º) para quota/fundo.
3. Procedimento urgente de uso do fundo previsto em regulamento (consejo aprova, assembleia ratifica) vs. art. 38-11.
4. Delegação ao consejo para pronto pago e tabelas de uso; limites da delegação (art. 55).
5. Capitalização de juros de mora e prescrição da ação executiva de expensas.
6. Fronteira tarifa de uso opcional × expensa disfarçada em amenidades (piscina/ginásio).
7. Responsabilidade do GestiaPH se o cliente configurar cobrança ilegal fora das travas (termos de uso e registro de ciência).

---

*Security + FDE (C) — fundação legal para o desenho dos modos de cobrança. Próximos anexos devem referenciar as hard rules do §9 em vez de rediscuti-las.*
