# 05 · Receitas extras e fundos — destinação ao fundo apropriado

**Decisão do Julio (2026-12-12 14:15 -05):** receitas extras como aluguéis,
estacionamento, ADS (publicidade) e outros devem entrar no fundo de
investimento apropriado. Âncora legal direta: Ley 675, art. 19, §2º — a
contraprestação da exploração de bem comum vai a expensas ou investimento,
conforme decida a assembleia; o padrão do produto é **investimento**, em
fundo separado do fondo de imprevistos legal.

**Assinaturas:** Security C + FDE C (catálogo e legal/tributário) ·
System Designer C + Architect C (arquitetura de fundos, matriz, exemplo) ·
Architect C + Database C + Design Patterns C (spec delta).

## Reconciliação do centro (leia antes das partes)

- **Default canônico: 100% do líquido ao Fondo de inversión y mejoras**
  (confirmado por Julio na **D24, 2026-12-13**: 100% do líquido da receita
  extra ao FINV, separado do fundo legal de imprevistos; divisão só com ata
  de assembleia). Split entre fundos (ex.: 70/20/10 do seed da spec) só
  existe se a assembleia aprovar regra de destinação versionada, com
  vigência futura.
- **Fondo de imprevistos não recebe receita extra por padrão** e a spec
  bloqueia essa destinação (mais estrito que o art. 35, que admite outros
  ingressos por decisão da assembleia): decisão do Julio + gate jurídico CO
  para reabrir como opção com ato — nunca contando para o piso de 1% nem
  para a suspensão aos 50%.
- **Exemplos são cenários distintos e ambos fecham ao peso:** o exemplo de
  desenho (§ fundos) usa o conjunto de 100 unidades/presupuesto $30M com
  líquido de $5.650.000 a 100% FINV; o seed da spec usa valores menores
  ($1.950.000) com split aprovado 70/20/10 para exercitar a regra.
- Multa → FINV subconta `convivencia` (nunca operação, nunca orçada);
  juro de mora → operativo líquido do custo de cobrança (compensação,
  nunca orçado). Multa e juros **não são receita extra orçável** (D24,
  2026-12-13) — não entram no orçamento de receita extra nem no default
  acima. Receita extra não mascara déficit, não substitui o piso
  legal e só reduz cuota via presupuesto aprovado — nunca desconto informal.
- Estimativas das partes: fundos +2 sem-equipe, spec +4 sem-equipe
  (E-COB-7a/b); total da frente de cobrança ≈ 25 sem-equipe dentro de B1.3.

---

# Receitas extras da copropiedad — catálogo exaustivo + natureza jurídica/tributária CO

**Parte para o anexo `05-receitas-extras-fundos.md`** (consolidação de outro time; este arquivo não é o anexo final).
**Time:** Security + FDE (C assinando), sob a Lume no centro · **Data:** 2026-12-12
**Decisão do Julio que este documento fundamenta (2026-12-12):** receitas extras — aluguéis, estacionamento, ADS/publicidade e outros — devem entrar no **fundo de investimento apropriado**, não sumir no caixa ordinário.
**Base herdada (não reaberta):** anexos 01 (legal CO) e 04 (método variável). Cuota fija × cuota variable sempre pelo coeficiente (Ley 675, art. 25-3); fondo de imprevistos obrigatório ≥1% do presupuesto (art. 35); extraordinária em assembleia.

> **Aviso:** enquadramento para desenho de produto, não parecer jurídico nem contábil. Pontos marcados ⚠️ **GATE** exigem validação de advogado/contador colombiano antes de ativar a receita num conjunto real — em especial a fronteira uso interno × exploração econômica do IVA (§2.2), que a DIAN redesenhou em 2025–2026.

**Convenção:** **[LEI]** = Ley 675 / Estatuto Tributario (ET) / norma correlata · **[REGULAMENTO/ASSEMBLEIA]** = espaço que a lei deixa ao reglamento de propiedad horizontal ou à decisão da assembleia · **[PRODUTO]** = escolha de desenho do GestiaPH dentro do espaço lícito. Cópia ao usuário em es-CO; conversa do time em pt-BR.

---

## 1. Veredito em uma página

1. **Explorar bem comum é lícito, mas não é livre.** [LEI] O regulamento pode autorizar a exploração econômica de bens comuns (sem transferir domínio) e a contraprestação se destina a **sufragar expensas ou a investimento, conforme decidir a assembleia** (Ley 675, art. 19, §2º). Sem autorização no regulamento/ata, administrador não aluga salão, terraço nem fachada por conta própria — ele executa e recauda (art. 51-8), não cria a receita.
2. **A decisão do Julio tem âncora legal direta:** "investimento" é um dos dois destinos que o art. 19, §2º prevê. [PRODUTO] O padrão GestiaPH é **fondo de inversión** (obras programadas/melhorias) como destino default de toda receita de exploração, com a assembleia podendo redirecionar em ata para redução de expensas — **não** para o fondo de imprevistos, cuja destinação a spec bloqueia (reconciliação no topo deste anexo). O que o produto **não** permite é receita extra sem fundo/destino registrado.
3. **Não confundir fondo de inversión com fondo de imprevistos.** [LEI] O de imprevistos (art. 35) é obrigatório (≥1%), só paga imprevisto e só com autorização da assembleia (art. 38-11). Jogar aluguel de antena lá dentro **trava** o dinheiro. [PRODUTO] São objetos separados: `imprevistos` (legal, travado), `inversión` (voluntário, destino da decisão do Julio), `estabilización` (anexo 04) e, se a assembleia quiser, redução direta de expensas no presupuesto seguinte.
4. **IVA olha a operação, não a pessoa.** [LEI] A copropiedad é pessoa jurídica civil sem fins lucrativos e não contribuinte de impostos nacionais **nas atividades do seu objeto social** (Ley 675, arts. 32–33), mas quem é isento de outros impostos **não** é isento de IVA (ET, art. 482). Exploração econômica de zonas comuns a terceiros é serviço gravado a **19%** (ET, arts. 420, 468), com **facturación electrónica**. Uso interno pelos copropietários, com custo na cuota ou compensação de custos, **não** causa IVA (doutrina DIAN 2025–2026, §2.2).
5. **Renda: residencial não paga; comercial/misto paga sobre a exploração.** [LEI] ET, art. 19-5: PH que destina bens/áreas comuns à exploração comercial/industrial gerando renda é contribuinte do regime ordinário de renda **e** de ICA — **exceto a de uso residencial** (parágrafo). Ou seja: conjunto residencial que aluga salão/antena continua não contribuinte de renda, mas cobra IVA. Comercial/misto declara renda só sobre a exploração (cuotas ficam fora da base).
6. **Explorar não faz perder a natureza sem fins lucrativos.** [LEI] Destinar bens a produzir renda para sufragar expensas **não desvirtua** a qualidade de pessoa jurídica sem fins lucrativos (Ley 675, art. 33, parágrafo). O que se perde, quando se perde, é o **benefício tributário sobre aquela atividade** — não a natureza civil. Distribuir excedente a copropietários como lucro, sim, romperia a lógica (excedente vai a fundo/expensas/investimento, nunca a dividendo).
7. **Multa e juros não são "receita comercial".** São recursos patrimoniais da pessoa jurídica (art. 34), sem IVA, sem factura de venda, com tetos e processo próprios (arts. 30, 59–60). Tratá-los como linha de negócio no produto é erro de desenho e de incentivo.

**Números crus deste catálogo:** **36 receitas** catalogadas · **24 com IVA 19%** na forma típica de exploração a terceiros · **7 sem IVA** (uso interno, multa, juros, energia excluída, rendimentos) · **5 depende/gate** (a forma de operar decide) · **31 de 36 exigem assembleia** para autorizar a exploração e/ou fixar o destino (as demais nascem da lei/regulamento) · **3 exigem 70%** com certeza (desafetação, venda de bem desafetado, uso exclusivo a pedido) e mais casos condicionais de 70% por mudança de destinação (art. 46-1).

---

## 2. Fundação jurídica/tributária comum (vale para todo o catálogo)

### 2.1 Quem pode explorar o quê — bem essencial × não essencial

| Figura | Base | Regra prática |
|---|---|---|
| Bem comum **essencial** (terreno, estrutura, fachadas, techos/cubiertas, circulações indispensáveis, instalações gerais) | [LEI] Art. 3 | Não se desafeta, não vira uso exclusivo de um só, não se restringe nem a moroso. **Mas pode ser explorado sem excluir ninguém** quando o uso é compatível: antena no terraço, publicidade na fachada, painel solar na cubierta — exploração que não retira o bem do uso comum. ⚠️ **GATE** quando a exploração passa a excluir ou a alterar a destinação (aí é art. 46-1, 70%). |
| Bem comum **não essencial** (salão, piscina, ginásio, BBQ, cancha, depósitos comuns) | [LEI] Arts. 3, 19 §2º, 22 | É o estoque natural de receitas: exploração autorizada pelo regulamento, destino decidido pela assembleia. Salões, recreação e parqueaderos de visitantes **não** viram uso exclusivo permanente (art. 22). |
| **Uso exclusivo** atribuído a um copropietário (terraço, patio, parqueadero, depósito) | [LEI] Arts. 22–23, 46-4 | Só bem não necessário ao gozo dos demais; atribuição a pedido exige **70%**; beneficiário paga **compensação econômica aprovada em assembleia** (art. 23-4) e reparos locativos. Não é aluguel de mercado — é compensação interna. |
| **Desafetação** (bem comum não essencial vira bem privado da pessoa jurídica) | [LEI] Arts. 20–21 | Autorização urbanística municipal + **70%** dos coeficientes + reforma do regulamento por escritura. Parqueadero de visitantes só desafeta **repondo** igual/maior número com a mesma destinação. Depois de desafetado, a PJ pode vender/arrendar como proprietária — e aí incidem todos os impostos da propriedade imobiliária. |
| Mudança de **destinação** de bem comum / diminuição sensível de uso e gozo | [LEI] Art. 46-1 | **70%** dos coeficientes do conjunto. É o gate que pega, por exemplo, transformar cancha em parqueadero pago ou salão em coworking permanente. |
| Reforma do **regulamento** para autorizar exploração nova | [LEI] Arts. 38-6, 46-5 | **70%**. Se o regulamento já autoriza genericamente ("la administración podrá explotar económicamente los bienes comunes no esenciales"), a assembleia ordinária (maioria do art. 45) aprova a operação concreta e o destino. ⚠️ **GATE:** ler o regulamento de cada conjunto no onboarding — a autorização não se presume. |

**Competência resumida [LEI]:** assembleia autoriza e destina (arts. 19 §2º, 38); consejo só fixa tabela/opera **se o regulamento delegar** (art. 55); administrador executa, cobra e recauda (art. 51-8), assina o contrato como representante legal e responde por dolo/culpa, com culpa leve presumida se viola lei/regulamento (art. 50). [PRODUTO] Toda receita extra nasce vinculada a um ato (cláusula do regulamento ou ata com quórum/votos) — sem ato, o sistema não ativa a receita. É a mesma trava dos anexos 01/04 aplicada ao lado da receita.

### 2.2 IVA — a fronteira uso interno × exploração econômica (doutrina DIAN 2025–2026)

Esta é a distinção que decide 29 das 36 receitas. Estado atual da doutrina oficial:

- **[LEI] Cuotas de administração não têm IVA.** São aportes, não venda nem serviço: Decreto 1625 de 2016, art. 1.3.1.13.5. Vale para ordinária, extraordinária e fundo. Não se emite factura por cuota — emite-se cuenta de cobro.
- **[LEI] Exploração econômica a terceiros tem IVA 19%.** Arrendar zonas comuns, prestar serviço de parqueadero em zonas comuns (ET, art. 462-2 — responsável é a PJPH ou quem preste diretamente), publicidade, coworking, concessão de espaço: serviço gravado (ET, art. 420), tarifa geral (art. 468), sem que a qualidade de não contribuinte proteja (art. 482). Conselho de Estado, Seção Quarta, sentenças 16866/2014 e 19445/2017; DIAN, Comunicado de Prensa 019 de 2025 e Concepto 007653 de 2025.
- **[LEI/doutrina] Uso interno pelos copropietários não tem IVA**, mesmo com cobro adicional, quando: (i) é uso legítimo do bem comum (atribuição equitativa de parqueadero por turnos/sorteio, reserva de salão/área recreativa por copropietário) e (ii) o cobro é **expensa ou compensação dos custos** de administração/conservação/manutenção, integrado à cuota. Conceptos DIAN 007653/2025, 011860/2025, 017893/2025 e Oficio 016143/2026.
- ⚠️ **GATE — a zona cinzenta é real e recente.** A mesma DIAN que em março/2025 disse "alquiler de zonas comunes está gravado, independiente de que quien alquile sea propietario, residente o visitante" (Comunicado 019/2025) passou a distinguir uso interno compensatório de exploração comercial. O critério que sobrou é **realidade econômica**: tarifa de mercado, oferta ao público, ánimo de lucro/utilidade → IVA; compensação de custo entre copropietários → sem IVA. [PRODUTO] O GestiaPH não decide isso sozinho: cada receita tem flag `iva_treatment` (`gravado` / `uso_interno` / `excluido` / `gate`) preenchida no onboarding com o contador do conjunto, e o padrão seguro para oferta a terceiros é **gravado**. Preço ao residente que imita preço de mercado empurra a receita para o lado gravado — o produto avisa quando a tarifa interna supera o custo documentado. ⚠️
- **[LEI] Excluídos que importam aqui** (ET, art. 476): arrendamiento de imóvel **para vivienda** (num. 15 — não cobre salão, local comercial nem parqueadero); interesses/rendimentos financeiros de operações de crédito (num. 16); serviços públicos de energia e a energia (num. 11 — relevante para solar/EV, §4.6).
- **[LEI] Responsável de IVA fatura eletronicamente.** Quem presta serviço gravado é responsável (ET, art. 437; pessoa jurídica não tem o limiar de "no responsable" da pessoa natural) e emite **factura electrónica de venta** validada pela DIAN (ET, arts. 615, 616-1; Resolução DIAN 000165 de 2023). [PRODUTO] Receita gravada sem FE configurada não ativa.

### 2.3 Renda, ICA e o que faz perder benefício

| Situação | Renda | ICA (municipal) | IVA |
|---|---|---|---|
| PH **residencial** explorando zonas comuns | **Não contribuinte, não declarante** (ET, art. 19-5, parágrafo; juntas de copropietários no art. 22) — mesmo alugando salão/antena/parqueadero | Não contribuinte nas atividades do objeto (Ley 675, art. 33); exploração a terceiros ⚠️ **GATE** municipal — cada município regula | Responsável pelos serviços gravados que prestar (art. 482) |
| PH **comercial/mista** explorando bens/áreas comuns | **Contribuinte do regime ordinário** (ET, art. 19-5), tarifa geral de PJ (35% na regra atual ⚠️ confirmar vigência), base **só** nas rentas da exploração — cuotas e seus custos fora da declaração (Decreto 1625, art. 1.2.1.5.3.2) | Contribuinte pela exploração (art. 19-5) | Idem |
| PH qualquer, atividade **fora do objeto social** | Risco de a DIAN/município tratar a atividade fora do benefício do art. 33 (Corte Constitucional, C-812/2009: cabe à DIAN/município revisar cada caso) ⚠️ **GATE** | Idem ⚠️ | Idem |

- **O que NÃO faz perder benefício:** destinar bem a produzir renda para sufragar expensas (art. 33, parágrafo) — a natureza sem fins lucrativos fica. [PRODUTO] Por isso o destino registrado (fundo de investimento/expensas) não é burocracia: é a prova de que a renda serve ao objeto social.
- **O que faz perder:** (i) ser comercial/misto e explorar → vira contribuinte ordinário **daquela exploração** (não é punição, é o regime); (ii) operar atividade estranha ao objeto como negócio autônomo (ex.: a PJPH virar operadora de coworking aberta ao público com empregados próprios) → risco de requalificação da atividade e de obrigações de comerciante ⚠️ **GATE**; (iii) distribuir excedentes a copropietários → rompe a natureza sem fins lucrativos. [PRODUTO] Excedente nunca vira crédito individual resgatável (mesma regra do fundo, anexo 01 §5.4).
- **RUT e responsabilidades formais:** explorar receita gravada exige atualizar o RUT (responsabilidade de IVA, atividade econômica) e, no comercial/misto, declarar renda/ICA. [PRODUTO] Checklist de ativação por receita inclui RUT/declarações — receita "informal" fora do RUT é exatamente o que a fiscalização DIAN 2025 foi buscar.

### 2.4 Retenções (quem paga retém da copropiedad; a copropiedad retém de quem ela paga)

Valores de referência do regime geral (Decreto 1625 de 2016, livro de retenções; bases mínimas alteradas pelo Decreto 572 de 2025, vigente desde jul/2026 segundo a doutrina citada ⚠️ **GATE:** confirmar bases/tarifas vigentes e o estado do litígio do Decreto 572 no Conselho de Estado antes de parametrizar):

| Conceito (pagamento **à** copropiedad) | Retenção na fonte (renda) | Base mínima ref. |
|---|---|---|
| Arrendamiento de inmuebles (local, terraço, antena, espaço) | **3,5%** | 10 UVT |
| Arrendamiento de bienes muebles (equipamentos) | **4%** | sem base |
| Serviços gerais (publicidade, coworking, parqueadero a empresa) | **4%** declarante / **6%** não declarante | 2 UVT |
| Comissões/honorários (marketplace, ADS) | **11%** PJ / 10% PN | sem base |
| Compras (recicláveis, tags) | **2,5%** declarante / 3,5% não declarante | 10 UVT |
| Rendimentos financeiros | **7%** (regra geral) | sem base |

- **ReteIVA:** pagador que é agente de retenção de IVA retém **15% do IVA** faturado pela copropiedad. **ReteICA:** tarifa municipal por atividade — varia por município ⚠️ **GATE** local.
- **[LEI] A copropiedad também é agente retentor** quando paga fornecedores/prestadores (vigilância, aseo, manutenção, administradora) — obrigação formal que já existe com ou sem receita extra; receita extra não a cria, mas aumenta a exposição se o conjunto opera informal.
- [PRODUTO] O preço de tabela de cada receita é **bruto**; o sistema projeta retenção sofrida por tipo de pagador (empresa × pessoa natural) para a assembleia decidir com o líquido na mesa. Retenção sofrida por PH residencial não contribuinte vira custo afundado (não há declaração onde creditá-la) ⚠️ **GATE** contábil — é argumento real na negociação de preço com empresas.

### 2.5 Destino e fundos — desenho que cumpre a decisão do Julio

| Fundo/destino | Natureza | Recebe o quê (padrão GestiaPH) |
|---|---|---|
| **Fondo de imprevistos** | [LEI] Obrigatório ≥1% (art. 35); uso só imprevisto autorizado (art. 38-11); assembleia pode aportar outros ingressos | **Não recebe receita extra por padrão** (D24, 2026-12-13; spec bloqueia — reabrir só com ata + gate jurídico, nunca contando para o piso de 1%); multa/juros também não vão para cá (ver reconciliação no topo) |
| **Fondo de inversión** (obras/melhorias programadas) | [REGULAMENTO/ASSEMBLEIA] Voluntário; é o "investimento" do art. 19, §2º | **Default de toda exploração** (100% do líquido, D24): aluguéis, parqueadero a terceiros, antenas, publicidade/ADS, concessões, comissão B2B declarada (item 24, D22/D23), venda de bem desafetado |
| **Redução de expensas** (presupuesto seguinte) | [REGULAMENTO/ASSEMBLEIA] O outro destino do art. 19, §2º | Só por decisão expressa em ata, com valor estimado no presupuesto — nunca abatimento silencioso mês a mês (quebraria a leitura cuota fija × variable dos anexos 01/04) |
| **Fondo de estabilización** | [PRODUTO] Anexo 04, só modo variável | Não recebe receita extra (é envelope de volatilidade de custo, não de receita) |

[PRODUTO] Ledger por fundo, append-only, com a receita etiquetada por origem (qual bem, qual contrato, qual ato). A cuenta de cobro mostra, em linha informativa, quanto o conjunto arrecadou de receitas extras e para qual fundo foi — transparência é o que impede a receita extra de virar caixa dois do administrador.

---

## 3. Tabela-resumo — 36 receitas

Legenda: **IVA** = tratamento na forma típica (19% = gravado; — = sem IVA; ⚠️ = depende da forma). **FE** = factura electrónica. **Aprovação** = quem autoriza a exploração/destino (operação pode ser delegada ao consejo/administrador dentro da autorização). **Fundo** = destino default [PRODUTO], assembleia pode redirecionar em ata.

| # | Receita (es-CO) | Natureza | IVA | FE | Aprovação | Fundo |
|---|---|---|---|---|---|---|
| 1 | Salón social — residente (compensação de custo) | Uso interno de bem comum | — | Não (cuenta) | Regulamento/assembleia fixa tarifa | Inversión |
| 2 | Salón social — terceros / eventos externos | Exploração, serviço de arrendamiento | 19% | Sim | Assembleia autoriza + destino | Inversión |
| 3 | Zona BBQ / terraza social | Uso interno ou exploração | ⚠️ | Se gravado | Assembleia | Inversión |
| 4 | Piscina / gimnasio / cancha — externos e clases | Exploração de serviço | 19% | Sim | Assembleia (70% se muda destinação) | Inversión |
| 5 | Parqueadero de visitantes — terceros por hora/día | Serviço de parqueadero (ET 462-2) | 19% | Sim | Assembleia; nunca uso exclusivo | Inversión |
| 6 | Parqueadero adicional — residente (atribuição) | Compensação/uso interno | — | Não (cuenta) | Assembleia aprova compensação | Inversión |
| 7 | Depósitos / bodegas | Compensação ou arrendamiento | ⚠️ | Se gravado | Assembleia (70% se uso exclusivo a pedido) | Inversión |
| 8 | Local comercial de la copropiedad | Arrendamiento de inmueble (bem desafetado ou comum explorado) | 19% | Sim | Assembleia; 70% + urbanismo se desafetar | Inversión |
| 9 | Antenas / telecom en terraza | Arrendamiento de espaço (bem essencial, uso compatível) | 19% | Sim | Assembleia | Inversión |
| 10 | Ductos / fibra — proveedor de internet | Arrendamiento/serviço a terceiro | 19% | Sim | Assembleia | Inversión |
| 11 | Publicidad en fachada / valla | Serviço de publicidade + uso de bem essencial | 19% | Sim | Assembleia + permissão municipal | Inversión |
| 12 | Publicidad interna — ascensor, carteleras, pantallas | Serviço de publicidade | 19% | Sim | Assembleia autoriza; consejo tabela se delegado | Inversión |
| 13 | ADS en la app de la plataforma (split) | Publicidade digital / comissão | 19% | Sim (quem fatura o anunciante) | Assembleia adere ao programa | Inversión |
| 14 | Máquinas vending | Concessão de espaço ou venda própria | ⚠️ | Se gravado | Assembleia | Inversión |
| 15 | Lavandería común | Serviço a residentes/terceiros | 19% ⚠️ | Sim | Assembleia | Inversión |
| 16 | Coworking / sala de reuniones | Arrendamiento/serviço | 19% | Sim | Assembleia (70% se muda destinação) | Inversión |
| 17 | Ferias, bazares, stands | Arrendamiento temporário de espaço | 19% | Sim | Assembleia autoriza calendário | Inversión |
| 18 | Filmaciones / fotografía comercial | Arrendamiento temporário + serviço | 19% | Sim | Assembleia autoriza; consejo caso a caso se delegado | Inversión |
| 19 | Multas de convivencia | Sanção (arts. 59–60), recurso patrimonial | — | Não | Assembleia ou consejo delegado, devido processo | FINV subconta `convivencia` (D24; nunca orçada) |
| 20 | Intereses de mora | Acessório da cuota (art. 30) | — | Não | Lei; assembleia só pode baixar a taxa | Operativo líquido do custo de cobrança (D24; nunca orçado) |
| 21 | Venta de reciclables / chatarra | Venda de bem móvel | 19% ⚠️ | Sim | Assembleia/consejo conforme regulamento | Inversión |
| 22 | Energía solar — excedentes AGPE | Venda de energia ao comercializador (CREG) | — (excluída, ET 476-11) ⚠️ | Documento do comercializador ⚠️ | Assembleia aprova o projeto (obra = extraordinária) | Inversión (amortiza o projeto) |
| 23 | Carga de vehículos eléctricos (EV) | Serviço + energia medida | 19% ⚠️ | Sim | Assembleia | Inversión |
| 24 | Comisiones de marketplace / proveedores | Comissão por intermediação — só fatia B2B declarada (D22/D23, 2026-12-13); nunca sobre serviço ao residente | 19% | Sim | Assembleia adere; transparência obrigatória | Inversión |
| 25 | Arrendamiento de techo/terraza (uso geral) | Arrendamiento de espaço | 19% | Sim | Assembleia (70% se exclui uso comum) | Inversión |
| 26 | Cajero automático / corresponsal bancario | Arrendamiento de espaço a entidade financeira | 19% | Sim | Assembleia | Inversión |
| 27 | Tienda / café / mini-market (concessão) | Arrendamiento de local/espaço | 19% | Sim | Assembleia (70% se desafetar/mudar destinação) | Inversión |
| 28 | Servicios de bienestar / pet (concessão) | Arrendamiento de espaço a operador | 19% | Sim | Assembleia | Inversión |
| 29 | Alquiler de mobiliario y equipos | Arrendamiento de muebles | 19% | Sim | Tabela assembleia/consejo delegado | Inversión |
| 30 | Rendimientos financieros del fondo | Rendimento de capital | — (excluído, ET 476-16) | Não | Política de investimento da assembleia | Segue o fundo de origem |
| 31 | Venta de bien desafectado / mueble obsoleto | Enajenação de ativo | ⚠️ | Sim | **70%** + urbanismo (imóvel); regulamento (móvel) | Inversión |
| 32 | Compensación por uso exclusivo (terraza/patio) | Compensação interna (art. 23-4) | — | Não (cuenta) | **70%** na atribuição a pedido; valor em assembleia | Inversión |
| 33 | Tags, controles y llaves adicionales | Venda de bem móvel | 19% | Sim ⚠️ | Tabela assembleia/consejo | Inversión |
| 34 | Patrocinio / naming de eventos y zonas | Publicidade/patrocínio | 19% | Sim | Assembleia | Inversión |
| 35 | Espacio para car-sharing / flotas | Arrendamiento/serviço de parqueadero | 19% | Sim | Assembleia; não pode comer parqueadero de visitantes | Inversión |
| 36 | Huerta comunitaria — parcelas | Uso interno ou arrendamiento | ⚠️ | Se gravado | Assembleia | Inversión |

**Receita recusada por desenho [PRODUTO]:** venda/cessão de dados de residentes para publicidade ou terceiros. Não é receita da copropiedad, viola a lógica de habeas data (Ley 1581 de 2012) e destrói a confiança que sustenta os ADS do item 13. ADS no app é mídia contextual do conjunto, nunca perfil de residente vendido.


---

## 4. Detalhe por receita

Formato compacto: **natureza/tributação** · **aprovação** · **contrato típico** · **risco principal**. O que é comum (IVA 19% + FE + retenções da §2.4 + destino ao fondo de inversión) não se repete em cada item.

### 4.1 Zonas sociais e recreativas (itens 1–4, 17–18)

**1. Salón social — residente.** Natureza: uso interno de bem comum não essencial; cobro como compensação de custos (aseo, energia, desgaste) integrado à cuenta de cobro → **sem IVA, sem FE** (Conceptos DIAN 007653/2025, 017893/2025). Aprovação: regulamento/assembleia fixa tarifa e regras (depósito de garantia, horário, capacidade); administrador opera reserva. Contrato: regulamento de uso + reserva aceita no app (não é arrendamiento). Risco: tarifa de mercado disfarçada de compensação → requalificação para exploração gravada ⚠️; dano ao bem sem depósito. [PRODUTO] Tarifa interna com custo documentado por trás (planilha de custo do salão) é a prova da natureza compensatória.

**2. Salón social — terceros/eventos externos.** Natureza: exploração econômica, serviço de arrendamiento de espaço → **IVA 19% + FE**, retenção de serviços/arrendamiento se o pagador for empresa. Aprovação: assembleia autoriza abrir a terceiros e fixa destino; consejo pode aprovar eventos dentro da política se delegado. Contrato: arrendamiento temporário de espaço com garantia, seguro de responsabilidade civil do evento, regras de ruído/horário (convivencia e norma municipal). Risco: conflito com residentes (ruído, parqueadero, segurança/portaria), responsabilidade civil por acidente de terceiro dentro do conjunto. [PRODUTO] Calendário com prioridade de residentes e teto de eventos externos/mês configurado em ata.

**3. Zona BBQ / terraza social.** Igual ao salão, com um agravante: fumaça/fogo. ⚠️ IVA segue o pagador e a tarifa (residente-compensação sem IVA; terceiro/mercado com IVA). Contrato de uso com regras de segurança (extintor, proibição de botijão, horário). Risco principal: incêndio e reclamação de vizinhos — seguro e depósito não são opcionais no desenho.

**4. Piscina / gimnasio / cancha — externos e clases.** Natureza: exploração de serviço recreativo/deportivo → **IVA 19% + FE** (passe de externo, aluguel de cancha por hora, aula com instrutor da copropiedad ou concessão a academia). Aprovação: assembleia; **70%** se a abertura a externos implicar mudança de destinação ou diminuição sensível do gozo dos residentes (art. 46-1) ⚠️ — ex.: cancha alugada toda noite. Contrato: concessão/arrendamiento ao operador (preferível [PRODUTO]: o operador assume instrutores, seguros e licenças) ou prestação direta. Risco: **o maior da família** — afogamento/lesão de terceiro, normas sanitárias de piscina, instrutor sem vínculo nem seguro. Prestação direta pela PJPH a público externo é o exemplo clássico de atividade fora do objeto ⚠️ **GATE**. Custo-base da piscina continua expensa comum por coeficiente (anexo 01 §6.4): receita de externo é extra, não substitui o custeio comum.

**17. Ferias, bazares, stands.** Arrendamiento temporário de espaço comum (hall, parqueadero em dia de feira, salão) a expositores → IVA 19% + FE por stand. Aprovação: assembleia autoriza o programa/calendário; operação delegável. Contrato: cessão temporária de espaço com regras de montagem, energia e aseo. Risco: comércio informal dentro do conjunto sem permissão municipal/uso do solo ⚠️, e stand virando local permanente sem desafetação.

**18. Filmaciones / fotografía comercial.** Arrendamiento temporário + serviços de apoio (portaria, ascensor, energia) → IVA 19% + FE; retenção de serviços/arrendamiento conforme o contrato. Aprovação: política da assembleia, caso a caso pelo consejo se delegado (valor alto e impacto alto não combinam com aprovação só do administrador). Contrato: locação de espaço para produção com seguro, garantia, horários, proteção de dados/imagem de residentes (ninguém é figurante sem consentimento). Risco: dano a bem comum, exposição de segurança do conjunto (filmagem revela portaria/câmeras), reclamação de residentes.

### 4.2 Parqueaderos e depósitos (itens 5–7, 32, 35)

**5. Parqueadero de visitantes — terceros.** Natureza: **serviço de parqueadero** prestado diretamente pela PJPH em zona comum → responsável de IVA expresso no ET, art. 462-2; **19% + FE** (documento equivalente/FE conforme o caso ⚠️). Aprovação: assembleia autoriza cobrar e fixa tarifa/destino; o parqueadero de visitantes **não** vira uso exclusivo (art. 22) nem se desafeta sem reposição (art. 20). Contrato: relação de serviço com o usuário (tarifa publicada, ticket/registro no app); se operar terceiro, concessão com repasse. Risco: cobrar de visitante de residente como se fosse público e gerar conflito + a fronteira DIAN uso interno × serviço ⚠️; tarifa municipal de parqueaderos públicos pode aplicar se abrir ao público ⚠️ **GATE** local. [PRODUTO] Separar no sistema: visitante de unidade (uso interno, pode ser gratuito/compensação) × público externo (serviço gravado).

**6. Parqueadero adicional — residente.** Atribuição de vaga comum a copropietário, idealmente equitativa (turnos/sorteio/lista de espera): compensação interna, **sem IVA** quando integrada à cuota como expensa/compensação (Concepto DIAN 011860/2025). Aprovação: assembleia aprova critério e compensação; se for uso exclusivo permanente a pedido, **70%** (art. 46-4) e figura do item 32. Contrato: ato de atribuição registrado, sem direito real, revogável conforme regulamento — nunca "venda" da vaga (bem comum é inalienável em separado, art. 19; proprietário inicial não pode vender uso exclusivo, art. 23, §2º). Risco: atribuição perpétua de fato que vira propriedade disfarçada e litígio entre copropietários.

**7. Depósitos / bodegas.** ⚠️ Dois regimes: depósito comum atribuído a residente = compensação interna sem IVA (como o item 6); bodega arrendada a terceiro ou a preço de mercado = arrendamiento gravado 19% + FE. Se o depósito é **bem privado** de um copropietário, a receita é dele, não da copropiedad — o produto não mistura. Aprovação: assembleia; 70% se uso exclusivo a pedido. Risco: armazenar inflamável/perigoso em depósito comum (regra de uso + seguro) e bodega comum virando negócio de storage aberto ao público sem uso do solo ⚠️.

**32. Compensación por uso exclusivo (terraza/patio/retiro).** Figura legal própria (arts. 22–23): compensação econômica aprovada em assembleia, **sem IVA** por ser relação interna de copropiedade (não é arrendamiento a terceiro) ⚠️ confirmar com contador se o valor for de mercado e o beneficiário explorar comercialmente o espaço — aí a natureza muda. Aprovação: **70%** para atribuir a pedido (art. 46-4); valor e reajuste em assembleia. Contrato: ato de atribuição com obrigações do art. 23 (sem alterações/construções, sem mudar destinação, reparos locativos por conta do beneficiário). Risco: obra irregular sobre o bem exclusivo e compensação congelada por décadas sem reajuste.

**35. Espacio para car-sharing / flotas.** Arrendamiento de vagas a operador de frota/car-sharing → serviço/arrendamiento gravado 19% + FE. Aprovação: assembleia; proibido comer parqueadero de visitantes exigido por norma urbanística ⚠️. Contrato: arrendamiento de vagas identificadas com acesso controlado. Risco: segurança (terceiros circulando), perda de vagas de residentes e requalificação urbanística do uso.

### 4.3 Imóveis e espaços da copropiedad (itens 8, 25, 27–28, 31)

**8. Local comercial de la copropiedad.** O caso clássico de renda relevante. Natureza: arrendamiento de imóvel **não residencial** → **IVA 19% + FE** (a exclusão do ET, art. 476-15 é só vivienda); retenção de arrendamiento 3,5% se pagador agente retentor. Se o local ainda é bem comum, explora-se pelo art. 19, §2º; se foi **desafetado** (art. 20: urbanismo + 70% + escritura), é bem privado da PJ e carrega predial e demais cargas de proprietário. Em PH comercial/mista, é a receita que dispara renda/ICA do art. 19-5; em residencial, não dispara renda, mas dispara IVA. Aprovação: assembleia autoriza arrendar e fixa piso de canon/destino; contrato longo ou com obra do arrendatário merece assembleia específica ⚠️. Contrato: arrendamiento comercial (Código de Comercio) com garantia, seguro, destino permitido conforme uso do solo. Risco: arrendatário inadimplente com direito de renovação comercial, atividade incompatível com o conjunto (ruído, olores, horário), canon abaixo de mercado aprovado sem avaliação — [PRODUTO] exigir avaliação/comparável registrado antes de assinar.

**25. Arrendamiento de techo/terraza (uso geral).** Terraço/cubierta é bem **essencial** (art. 3): pode-se arrendar uso compatível (antena, painel, horta, storage leve) sem excluir a função de cubierta; uso que exclui os demais ou altera destinação → **70%** (art. 46-1) ⚠️. IVA 19% + FE, retenção de arrendamiento. Contrato: arrendamiento de espaço com acesso, carga estrutural, impermeabilização e reversão. Risco: dano à cubierta/impermeabilização (a conta volta como extraordinária), sobrecarga estrutural sem cálculo.

**27. Tienda / café / mini-market (concessão).** Arrendamiento de local/espaço a operador → IVA 19% + FE sobre o canon (a venda ao público é do operador, com o IVA/INC dele). Aprovação: assembleia; 70% se desafetar bem comum ou mudar destinação. Contrato: arrendamiento/concessão com uso do solo, licenças sanitárias do operador, horário e manejo de resíduos. Risco: o conjunto virar centro comercial de fato sem norma urbanística, e a PJPH ser confundida com operadora (empregados, inventário) — [PRODUTO] concessão a operador sempre, operação direta nunca sem **GATE** jurídico/contábil.

**28. Servicios de bienestar / pet (concessão).** Idem item 27 em escala menor: yoga/pilates, peluquería, guardería/spa de mascotas operados por terceiro em espaço comum arrendada → canon com IVA 19% + FE. Risco: responsabilidade por animal/lesão, ruído/olores, instrutor/operador sem seguro. Se a PJPH prestar direto e cobrar por aula, é serviço gravado dela e atividade fora do objeto ⚠️.

**31. Venta de bien desafectado / mueble obsoleto.** Imóvel: só depois de desafetar (70% + urbanismo + escritura, arts. 20–21); venda como bem privado da PJ, com predial, registro e tributação de enajenação ⚠️ **GATE** (IVA na venda de imóvel depende de ser novo/usado e do regime; ganho ocasional/renda conforme o tipo de PH). Móvel comum não essencial obsoleto (equipamento, mobiliário): enajenação conforme o regulamento (art. 20, §2º), venda de bem móvel com IVA 19% + FE em regra. Destino: fondo de inversión (é capital, não receita operacional — gastar em expensa ordinária descapitaliza o conjunto). Risco: vender bem comum sem desafetação = ato nulo (inalienável em separado, art. 19).

### 4.4 Telecom, publicidade e ADS (itens 9–13, 34)

**9. Antenas / telecom en terraza.** Arrendamiento de espaço em bem essencial com uso compatível → **IVA 19% + FE**, retenção de arrendamiento 3,5%. Aprovação: assembleia (valor e prazo relevantes; contrato típico de 5–10 anos com renovação). Contrato: arrendamiento de espaço para estação com acesso 24/7 controlado, energia medida à parte, seguros, remoção e reversão, cláusula de radiação conforme norma nacional. Risco: prazo longo com canon congelado, acesso de técnicos sem controle, percepção de risco de saúde dos residentes (comunicação antes da assembleia), e a operadora ceder o contrato sem anuência. [PRODUTO] Reajuste anual indexado e teto de prazo com reaprovação em assembleia são cláusulas padrão sugeridas.

**10. Ductos / fibra — proveedor de internet.** Arrendamiento de espaço/ductos ou contraprestação por exclusividade de fato → IVA 19% + FE. Aprovação: assembleia; exclusividade que impeça outro provedor de atender residentes é sensível (concorrência e direito do residente de escolher) ⚠️ **GATE**. Contrato: cessão de uso de ductos/espaço técnico sem exclusividade de serviço ao residente. Risco: vender exclusividade que a copropiedad não pode garantir e travar o conjunto num provedor ruim.

**11. Publicidad en fachada / valla.** Fachada é bem essencial; publicidade exterior visual é regulada pela **Ley 140 de 1994** e pela norma municipal (registro/permissão, tamanho, distância, imposto municipal de publicidade exterior onde existir) ⚠️ **GATE** local. Natureza: serviço de publicidade/arrendamiento de espaço → **IVA 19% + FE**. Aprovação: assembleia (impacto estético e de destinação; 70% se a peça implicar alteração sensível da fachada ⚠️). Contrato: arrendamiento de espaço publicitário com a agência/anunciante responsável pela permissão e pela estrutura. Risco: peça sem permissão removida com multa ao conjunto, estrutura mal ancorada em fachada comum.

**12. Publicidad interna — ascensor, carteleras, pantallas.** Serviço de publicidade a anunciante local (padaria, academia, clínica do bairro) → IVA 19% + FE; retenção de serviços se pagador empresa. Aprovação: assembleia autoriza o programa e a política de conteúdo; consejo/administrador vende tabela se delegado. Contrato: ordem de publicidade com período, peça e política de conteúdo (nada que viole convivencia; lista de moradores/morosos nunca é mídia — art. 30, §). Risco: poluição visual interna e anunciante inadimplente; tela em ascensor é bem comum com custo de energia/manutenção que entra na conta.

**13. ADS en la app de la plataforma (split GestiaPH × copropiedad).** Natureza: publicidade digital. Quem fatura o anunciante define a tributação: se a GestiaPH vende e repassa parte à copropiedad, a parte da copropiedad é receita de publicidade/comissão → **IVA 19%** na fatura que ela emitir (ou retenção conforme o fluxo) ⚠️ **GATE** de desenho fiscal do split antes de lançar. Aprovação: assembleia adere ao programa de ADS e aprova política de conteúdo/categorias; residente não é produto (ver receita recusada, §3). Contrato: adesão da copropiedad ao programa com % de split, categorias permitidas/proibidas, frequência de anúncios. Risco: publicidade dentro da conta de cobro confundir o residente sobre o que é cuota e o que é anúncio — [PRODUTO] ADS nunca dentro da cuenta de cobro nem do certificado de dívida; só em superfícies de conteúdo do app, etiquetado como publicidade.

**34. Patrocinio / naming de eventos y zonas.** Patrocínio de festa do conjunto, torneio interno ou nome de salão/canchas → serviço de publicidade, IVA 19% + FE. Aprovação: assembleia (naming de bem comum é decisão de identidade do conjunto; prazo curto e revogável). Risco: marca associada a problema do conjunto e vice-versa; patrocínio que vira exclusividade comercial disfarçada.

### 4.5 Serviços operados ou concedidos (itens 14–16, 29, 33, 36)

**14. Máquinas vending.** ⚠️ Dois modelos: (a) **concessão de espaço** — operador instala, vende e repassa canon/% → canon com IVA 19% + FE da copropiedad; (b) **operação própria** — a PJPH vende produtos → venda de bens gravados/excluídos conforme o produto, inventário, FE por venda, atividade comercial fora do objeto. [PRODUTO] Só o modelo (a) sem **GATE**. Aprovação: assembleia autoriza espaço e modelo. Risco: máquina comendo energia comum sem medição, produto vencido com a marca do conjunto na frente.

**15. Lavandería común.** Serviço de lavanderia a residentes (ficha/app) e eventualmente terceiros → em regra **serviço gravado 19% + FE** ⚠️ a fronteira uso interno-compensação pode ser arguida se for só residente a preço de custo, mas lavanderia com tarifa por ciclo se parece com serviço de mercado — **GATE** contábil, padrão seguro = gravado. Aprovação: assembleia (obra/instalação pode ser extraordinária). Contrato: concessão a operador (preferível) ou operação com medição de água/energia. Risco: consumo de água/energia comum subsidiando o serviço sem medição; equipamento quebrado virando expensa de todos.

**16. Coworking / sala de reuniones.** Arrendamiento de espaço por hora/mês a residente ou externo → **IVA 19% + FE** (não é vivienda). Aprovação: assembleia; **70%** se converter salão/zona comum em coworking permanente (mudança de destinação, art. 46-1). Contrato: cessão de uso de espaço com regras de acesso, internet e silêncio; operador terceiro é alternativa. Risco: coworking aberto ao público mudando o perfil de segurança do conjunto e o uso do solo residencial ⚠️.

**29. Alquiler de mobiliario y equipos.** Mesas, cadeiras, som, projetor, ferramentas da copropiedad alugados a residente/terceiro → arrendamiento de muebles, **IVA 19% + FE**, retenção 4% sem base mínima se pagador agente retentor. Aprovação: tabela em assembleia/consejo delegado. Contrato: aluguel com depósito e inventário de entrega/devolução. Risco: bem comum que some/quebra sem depósito; alugar equipamento de segurança/manutenção que o conjunto precisa ter disponível.

**33. Tags, controles y llaves adicionales.** Venda de bem móvel ao residente → IVA 19% em regra + FE ⚠️ (valor pequeno não elimina a obrigação se a PJPH já é responsável de IVA; documento equivalente conforme o caso). Aprovação: tabela assembleia/consejo. Risco: tratar como "taxa" informal em efectivo sem registro — é exatamente o tipo de ingresso que a fiscalização e o revisor fiscal encontram. [PRODUTO] Estoque de tags com baixa por unidade, pagamento só por canal registrado.

**36. Huerta comunitaria — parcelas.** ⚠️ Parcela atribuída a residente com quota de custo (água, insumos) = uso interno sem IVA; arrendamento a terceiro ou venda de produção = exploração/venda gravada. Aprovação: assembleia define área (não pode ocupar bem essencial nem parqueadero exigido) e regras. Risco: uso de água comum sem medição, conflito por parcela abandonada, agroquímico em zona comum.

### 4.6 Energia, recicláveis e financeiro (itens 21–24, 30)

**21. Venta de reciclables / chatarra.** Venda de bem móvel (papelão, plástico, metal, equipamento sucateado) a reciclador → **IVA 19% + FE** em regra ⚠️ (alguns materiais podem ter tratamento específico — **GATE** contábil por material); retenção de compras 2,5%/3,5% se o comprador for agente retentor. Aprovação: assembleia/consejo conforme regulamento; quem separa e vende não pode ser o porteiro/aseo por conta própria com o material do conjunto. Contrato: venda recorrente a reciclador formal com pesagem registrada. Risco: receita em efectivo sem registro (clássico vazamento), e material reciclável que na verdade é de um copropietário/empresa do conjunto. [PRODUTO] Pesagem + FE + ingresso ao fundo, com relatório mensal — valor pequeno, controle grande.

**22. Energía solar — excedentes (AGPE).** Natureza regulada: autogeneración a pequeña escala com entrega de excedentes ao comercializador que atende o usuário, com crédito de energia e remuneração do excedente acima do importado (Resolução CREG 174 de 2021 e alterações; conceito CREG 2664/2024). Não há venda livre a outro usuário. Tributação: energia/serviço público de energia é **excluído de IVA** (ET, art. 476-11) ⚠️ confirmar o documento que suporta a remuneração do excedente com o comercializador e o tratamento na renda conforme o tipo de PH — **GATE**. Aprovação: assembleia aprova o projeto (painéis em cubierta comum; investimento tende a ser extraordinária com gate de 70% se superar 4× mensais ou for não-necessário, art. 46) e o destino da remuneração (amortizar o projeto no fondo de inversión). Contrato: conexão AGPE com operador de rede/comercializador; se terceiro instala e opera (modelo ESCO), vira arrendamiento de cubierta + compra de energia ⚠️. Risco: dimensionar para vender em vez de autoconsumir (excedente paga preço de energia, autoconsumo economiza tarifa cheia), dano à cubierta, e prometer ao residente "cuota zero" que a regulação não entrega.

**23. Carga de vehículos eléctricos (EV).** Natureza mista: energia medida + serviço de carga/uso de vaga equipada. ⚠️ Energia como serviço público é excluída (ET, art. 476-11), mas a PJPH não é prestadora de serviço público: cobrar kWh + margem como "venda de energia" a residente/terceiro precisa de **GATE** regulatório/tributário; o desenho seguro é **serviço de carga gravado 19% + FE** sobre a tarifa total, com medição por sessão. Aprovação: assembleia (instalação em parqueadero comum, capacidade elétrica, critério de acesso). Contrato: concessão a operador de carga (preferível) ou operação com medidor por carregador. Risco: sobrecarga da rede comum, residente subsidiando carga de terceiro via expensa, vaga de visitante convertida em vaga EV exclusiva.

**24. Comisiones de marketplace / proveedores.** Fonte restrita pela **D22/D23 (Julio, 2026-12-13)**: só a fatia **B2B declarada** — comissão de insumo faturada pela plataforma ao fornecedor (fatura declarada plataforma→fornecedor, declarada ao consejo, faixa 2–5% "a testar", 0% sobre contrato recorrente), **nunca** retenção/split sobre pagamento/CxP do condomínio e **nunca** sobre serviço ao residente (classe residente sem comissão transacional; lead fee/assinatura fora do app). Nesse fluxo → **serviço de intermediação gravado 19% + FE**, retenção de comissões 11%. Aprovação: assembleia adere ao programa sabendo o % — comissão escondida do administrador/administradora sobre contrato do conjunto é conflito de interesse, não receita. [PRODUTO] Toda comissão é da copropiedad, declarada no relatório do consejo, com destino ao fundo; comissão para pessoa física da administração é proibida por desenho. Risco: fornecedor embutir a comissão no preço que o conjunto paga (a "receita" sai da própria expensa) — comparar preço com e sem comissão antes de aderir.

**30. Rendimientos financieros del fondo.** CDT, fiducia ou conta remunerada do fondo de imprevistos/inversión → rendimento **excluído de IVA** (ET, art. 476-16), retenção de rendimentos financeiros em regra 7% ⚠️; na renda, segue o regime da PH (residencial não contribuinte; comercial/misto avalia se entra na base da exploração ⚠️ **GATE**). Aprovação: política de investimento aprovada em assembleia (prazo, risco, liquidez — fundo de imprevistos precisa estar disponível para o imprevisto, não preso em papel longo). Contrato: produto financeiro em nome da PJPH, nunca do administrador. Risco: rendimento virar desculpa para especular com dinheiro comum; rendimento pertence ao fundo de origem, não ao caixa ordinário.

### 4.7 Sanção e acessório — não são negócio (itens 19–20)

**19. Multas de convivencia.** [LEI] Sanção por obrigação não pecuniária, com devido processo, tetos de **2× expensas mensais por multa e 10× no acumulado** (arts. 59–60); impõe assembleia ou consejo delegado; comité de convivencia não sanciona. Tributação: **sem IVA, sem FE** — é sanção, não venda/serviço; entra como recurso patrimonial (art. 34) na cuenta de cobro discriminada. Destino (D24, 2026-12-13): FINV subconta `convivencia` — multa não é receita extra orçável, nunca vai a imprevistos/operação nem entra no orçamento como receita prevista. Risco de desenho: multa como meta de arrecadação corrompe a convivencia e a legalidade — [PRODUTO] nenhum relatório de "receita de multas" como KPI positivo; multa executoriada entra no certificado de dívida (art. 48) como as quotas.

**20. Intereses de mora.** [LEI] Acessório legal da quota vencida, teto de **1,5× interés bancario corriente** (art. 30; anexo 01 §7.1). **Sem IVA** (segue a obrigação principal, que não é gravada; interesses de crédito são excluídos pelo ET, art. 476-16), sem FE, discriminado na cuenta de cobro e no certificado executivo. Destino (D24, 2026-12-13): operativo líquido do custo de cobrança — juros não são receita extra orçável, nunca vão a imprevistos nem entram no orçamento como receita prevista. Risco: juros acima do teto ou capitalização sem base ⚠️ (anexo 01), e acordo de condonação sem ato de assembleia.

---

## 5. Regras de produto derivadas (hard rules para o anexo 05 consolidar)

1. **Nenhuma receita extra sem ato:** cláusula do regulamento ou ata (quórum/votos) autorizando a exploração + destino ao fundo. Administrador não ativa receita sozinho.
2. **Destino default = fondo de inversión** (decisão do Julio, âncora no art. 19, §2º); redirecionar para redução de expensas só em ata; para imprevistos é bloqueado pela spec (reconciliação no topo). Receita sem fundo não existe no sistema.
3. **Flag fiscal por receita** (`gravado_19` / `uso_interno` / `excluido` / `gate`) preenchida com o contador do conjunto; oferta a terceiros nasce `gravado_19` + FE obrigatória. Tarifa interna acima do custo documentado dispara aviso de requalificação.
4. **Preço bruto com líquido projetado:** retenções sofridas (arrendamiento 3,5%, serviços 4/6%, comissões 11%, reteIVA 15% do IVA, reteICA municipal) mostradas à assembleia antes de aprovar tabela/contrato.
5. **Gates de 70% automáticos:** desafetação, uso exclusivo a pedido, mudança de destinação/diminuição sensível de gozo, reforma de regulamento (arts. 20, 46-1/4/5). Parqueadero de visitantes nunca vira exclusivo nem se desafeta sem reposição.
6. **Concessão > operação direta:** vending, tienda, lavanderia, coworking aberto, piscina a externos e EV nascem como concessão/arrendamiento a operador; operação direta pela PJPH exige **GATE** jurídico/contábil (atividade fora do objeto, empregados, licenças).
7. **ADS fora da cuenta de cobro**, etiquetado, com política de conteúdo aprovada em assembleia; dados de residentes nunca são receita.
8. **Multa e juros fora do funil comercial:** sem meta, sem KPI de arrecadação, com processo e tetos dos arts. 30/59–60.
9. **Checklist de ativação por receita:** ato de autorização → RUT atualizado (IVA/atividade) → FE configurada → contrato modelo → seguro/garantia quando houver terceiro → fundo de destino → relatório mensal ao consejo.

## 6. Pontos ⚠️ para gate jurídico/contábil CO antes de ativar

1. Fronteira uso interno × exploração no IVA para cada conjunto (tarifa interna, salão/BBQ/lavanderia/parqueadero de visitante de residente) à luz dos Conceptos DIAN 007653/2025, 017893/2025 e Oficio 016143/2026.
2. ICA municipal sobre exploração em PH residencial (cada município) e reteICA por atividade.
3. Split fiscal dos ADS do app (quem fatura o anunciante, retenções, % da copropiedad) e comissão de marketplace.
4. EV charging: serviço de carga × venda de energia; solar AGPE: documento e tributação da remuneração de excedentes.
5. Bases/tarifas de retenção vigentes (Decreto 572 de 2025 e seu litígio) e retenção sofrida por PH residencial não contribuinte (custo sem crédito).
6. Venda de bem desafetado: IVA/ganho conforme o bem e o tipo de PH; permissão municipal de publicidade exterior e de parqueadero aberto ao público; uso do solo para tienda/coworking/feiras.
7. Exclusividade de provedor de internet/ductos e limites de prazo/canon em antenas e locais (renovação comercial).

## 7. Fontes

**Primárias/oficiais:**
- Ley 675 de 2001, texto compilado oficial (Secretaría Distrital de Hacienda, Bogotá): https://compilacionjuridica.shd.gov.co/compilacion/docs/ley_0675_2001.htm — arts. 3, 19–23, 30, 32–35, 38, 45–46, 51, 55, 59–60.
- DIAN, Comunicado de Prensa 019 de 2025 (IVA no aluguel de zonas comuns): https://www.dian.gov.co:443/Prensa/Paginas/NG-Comunicado-de-Prensa-019-2025.aspx?sfnsn=scwspmo
- DIAN, Concepto 007653 de 2025 (IVA em PH, uso interno × exploração): https://normograma.dian.gov.co/dian/compilacion/docs/oficio_dian_7653_2025.htm
- DIAN, Concepto 017893 de 2025 (parqueaderos e salones a copropietarios): https://normograma.dian.gov.co/dian/compilacion/docs/oficio_dian_17893_2025.htm
- DIAN, Concepto 011860 de 2025 (atribuição interna de parqueadero): https://normograma.dian.gov.co/dian/compilacion/docs/oficio_dian_11860_2025.htm
- DIAN, Oficio 16044 de 2018 (parqueadero/salón, evolução renta/IVA): https://normograma.dian.gov.co/dian/compilacion/docs/oficio_dian_16044_2018.htm
- DIAN, Concepto 005987 de 2024 (ET art. 19-5, rendimientos, PH residencial excluída): https://normograma.dian.gov.co/dian/compilacion/docs/oficio_dian_5987_2024.htm
- DIAN, Oficio 0031 de 2018 (base de renda só sobre exploração, Decreto 1625 art. 1.2.1.5.3.2): https://normograma.dian.gov.co/dian/compilacion/docs/oficio_dian_0031_2018.htm
- Estatuto Tributario, art. 476 (serviços excluídos de IVA): https://estatuto.co/476 — arts. 19-5, 420, 437, 462-2, 468, 482, 615, 616-1 citados via doutrina DIAN acima.
- CREG, Concepto 2664 de 2024 (excedentes AGPE, Resolução CREG 174 de 2021): https://gestornormativo.creg.gov.co/gestor/entorno/docs/concepto_creg_0002664_2024.htm
- DIAN, Concepto 010721 de 2025 (retenção arrendamiento inmuebles 3,5%, base 10 UVT, Decreto 572 de 2025): https://estatuto.co/doctrina/concepto-10721-2025

**Secundárias (prática/doutrina comentada, nunca acima da lei):** guias tributários de PH (Gerencie, firmas de advogados/contadores) usados só para nomear a prática de mercado e localizar a doutrina DIAN 2025–2026; Ley 140 de 1994 (publicidade exterior visual) citada pelo texto legal.

---

*Security C + FDE C — catálogo de receitas extras e natureza jurídica/tributária para o anexo 05. Números crus: 36 receitas · 24 com IVA 19% · 7 sem IVA · 5 depende/gate · 31 exigem assembleia · 3 exigem 70% com certeza (+ condicionais por mudança de destinação).*


---

# Arquitetura de fundos e destinação das receitas extras — parte para o anexo 05

**Time:** System Designer + Architect (C assinando) · **Coordenação:** Lume (centro) · **Data:** 2026-12-12
**Decisão do Julio (2026-12-12):** receitas extras como aluguéis, estacionamento, ADS/publicidade e outros devem entrar no fundo de investimento apropriado.
**Base já estabelecida (não reaberta):** cuota fija mensual × cuota variable por liquidación de costos, sempre pelo coeficiente (Ley 675 art. 25-3); fondo de imprevistos obrigatório ≥1% do presupuesto, conta separada, uso aprovado em assembleia (art. 35); reserva de estabilização da cuota variable com ledger próprio (anexo 04 §6.2); extraordinária em assembleia. Exploração econômica de bens comuns pode ser autorizada pelo regulamento/assembleia e a contraprestação vai a expensas ou investimento conforme decidir a assembleia (art. 19, na leitura do anexo 01); multas, juros e demais ingressos são recursos patrimoniais da pessoa jurídica (art. 34). O detalhe legal/tributário de cada fonte é do time que consolida o anexo 05; aqui vai o desenho de fundos, destinação, proteções e governança.
**Copy ao residente em es-CO; conversa do time em pt-BR.**

---

## 0. Tese em uma página

1. **Quatro fundos, quatro naturezas, nenhum dinheiro "solto".** Toda receita da copropiedad entra classificada numa fonte, vira líquido destinável por uma cascata fixa (imposto → custo direto incremental → líquido) e o líquido é alocado a um fundo por regra versionada aprovada em assembleia. Não existe "caixa geral onde cai o aluguel do salão".
2. **Default da decisão do Julio (confirmado na D24, 2026-12-13):** receita de exploração de bem comum (aluguel, parqueadero, ADS, antena, comissão B2B declarada de marketplace/fornecedores — D22/D23, nunca serviço ao residente —, solar, EV) entra **100% líquida no Fondo de inversión y mejoras**, separado do fundo legal de imprevistos; divisão só com ata de assembleia. É o fundo que transforma renda de ativo comum em patrimônio: obra, melhoria e reposição de ativo, reduzindo extraordinária futura — não desconto informal na cuota de hoje.
3. **Multa e juro de mora não são receita de exploração** e não seguem o default acima: multa vai a subconta restrita de convivencia dentro do fundo de investimento (nunca vira meta de arrecadação nem financia operação); juro de mora recompõe o fundo operacional (compensa atraso e custo de cobrança). Nenhum dos dois é orçado como receita esperada.
4. **Receita extra não substitui o piso legal.** O recargo do fondo de imprevistos (≥1% do presupuesto anual, art. 35) é calculado e cobrado integralmente como se receita extra não existisse. Receita extra não vai ao fondo de imprevistos nem ao operativo sem ata de assembleia (D24) — e a spec bloqueia a destinação a imprevistos por padrão (reabrir só com ata + gate jurídico); se reaberta, é **adicional** ao recargo, nunca cumprimento dele.
5. **Efeito na cuota só via presupuesto aprovado.** Receita extra só barateia a cuota por duas portas, ambas com ata e linha explícita: (a) receita recorrente contratada prevista de forma conservadora como *otros ingresos* no presupuesto da vigência seguinte, reduzindo o monto a recolher por coeficiente; ou (b) saldo de fundo de investimento financiando projeto que, sem ele, seria cuota extraordinaria. Fora dessas portas, cuota não muda por causa de receita extra — e o relatório ao residente diz isso com todas as letras.
6. **Regra muda só para o futuro.** A matriz de destinação é configuração versionada com ata e vigência; mudança vale para recebimentos de competência posterior à vigência, nunca retroativa, e saldo já destinado não migra entre fundos por edição de regra.
7. **Dinheiro nunca automático.** O agente classifica, propõe a alocação, monta o relatório e sinaliza anomalia; humano aprova fechamento, uso de fundo e qualquer transferência. O agente não move dinheiro entre fundos, não paga e não concede desconto.

### Nomes (produto × técnico)

| Fundo | Como o residente vê (es-CO) | Identificador técnico |
|---|---|---|
| Imprevistos legal | **Fondo de imprevistos** (linha própria na cuenta de cobro) | `fund_kind = imprevistos` |
| Investimento/melhorias | **Fondo de inversión y mejoras** | `fund_kind = inversion` |
| Estabilização da cuota variable | **Reserva de estabilización** (linha própria, só no modo variável) | `fund_kind = stabilization` |
| Operacional | **Fondo operativo** (capital de trabajo; residente vê no relatório, não como linha de cobrança) | `fund_kind = operativo` |

"Fondo de inversión" aqui é investimento no patrimônio comum (obra, melhoria, reposição), não aplicação financeira especulativa. Rendimentos de aplicações conservadoras do saldo seguem o fundo de origem (§2.3).

---

## 1. Arquitetura de fundos

### 1.1 Os quatro fundos

| | **Fondo de imprevistos** (legal) | **Fondo de inversión y mejoras** | **Reserva de estabilización** | **Fondo operativo** |
|---|---|---|---|---|
| **Finalidade** | Obrigação/expensa **imprevista** (art. 35): reparo urgente de bem comum essencial, obrigação legal inesperada, sinistro descoberto. Intocável para outro fim | Transformar receita de ativo comum em patrimônio: melhorias, obras programadas, reposição de ativos (incl. os que geram a receita), eficiência energética/mobilidade | Suavizar a cuota variable: acumula no mês abaixo do estimado, cobre no mês acima (anexo 04 §6.2). Só existe no modo variável com a opção ativada | Capital de giro da operação: financiar a defasagem de 1 mês do método variável, absorver descasamento recaudo × despesa e custo de cobrança |
| **Fontes** | Recargo ≥1% do presupuesto anual por coeficiente (linha própria); receita extra **não** entra aqui por padrão (D24; spec bloqueia — reabrir só com ata + gate jurídico, nunca contando para o piso de 1%) | Líquido das receitas de exploração (default 100%, §3) + extraordinária de projeto quando saldo não alcança + doações restritas a melhoria | Completação até o estimado nos meses baratos (regra da ata) + destinação configurada de receita extra, se a assembleia quiser | Cuota ordinária (capital de giro inicial em ata), juros de mora líquidos, recuperação de custos (certificados, tags), excedente varrido por decisão anual |
| **Conta / ledger** | **Conta bancária separada** em nome/NIT da copropiedad + ledger append-only segregado, conciliação própria | Conta separada ou subconta bancária identificada + ledger próprio com **subcontas por finalidade** (§1.2) | Ledger próprio append-only; subconta lógica no mínimo, conta separada recomendada quando saldo relevante | Conta operacional da copropiedad (a que paga fornecedores) + ledger de capital de giro separado do fluxo do mês |
| **Meta / teto** | Piso de recargo 1%/ano; **suspensão do recargo só com saldo ≥50% do presupuesto ordinario anual e ato de assembleia** (art. 35). Meta de gestão pode ser menor (ex.: 3 meses), mas entre a meta de gestão e os 50% o recargo pode cair só até o piso de 1%, nunca a zero | Sem teto legal. **Meta dinâmica** = soma dos projetos aprovados dos próximos 24 meses + contingência de projeto (sugestão 10%). **Teto suave de alerta:** 25% do presupuesto anual sem plano aprovado → assembleia obrigada a decidir destino (projeto, presupuesto seguinte ou redução de tarifas de uso) | **Teto:** 0,5× o presupuesto mensal de referência (anexo 04). Meta de trabalho: 0,25×. Ao atingir o teto, a completação para e o excedente do mês barato volta a baratear a cuota — reserva cheia não continua cobrando | **Faixa:** 0,5× a 1,0× o presupuesto mensal (modo variável: mirar 1,0×, é a defasagem estrutural; modo fixo: 0,5× basta). **Teto:** 1,5× — acima disso, excedente é varrido por decisão de assembleia (FINV ou presupuesto seguinte), não fica parado |
| **Quem aprova uso** | **Assembleia, sempre** (art. 38-11). Emergência: administrador compromete até teto pré-aprovado em ata (sugestão ≤0,25× presupuesto mensal) com ratificação na assembleia/consejo seguinte; sem ata prévia, sem atalho | Assembleia aprova **projeto e envelope** (maioria qualificada quando a lei exigir: despesa não-necessária / >4×, art. 46). Consejo libera tranches dentro do envelope aprovado; administrador executa contrato aprovado. Finalidade nova = assembleia nova | Ninguém "aprova saque" caso a caso: a **regra** é aprovada em assembleia e aplicada no fechamento mensal aprovado por humano. Uso fora da regra (ex.: cobrir déficit estrutural) é proibido — isso é reforma de presupuesto | Administrador dentro do presupuesto aprovado; consejo acima de limiar configurado (sugestão: gasto não orçado >0,05× presupuesto mensal); estouro de banda = assembleia (reforma) |
| **Reposição** | Recargo continua/retoma até a meta; usado o fundo, plano de reposição (prazo e recargo) vai na rendição. Receita extra não entra aqui por padrão (D24; só se reaberta com ata + gate jurídico, e aí acelera, não substitui) | Receitas extras seguintes; se projeto aprovado > saldo, extraordinária pelo restante (com a checagem de fundo insuficiente quando for imprevisto, art. 35 par.) | Meses abaixo do estimado seguintes; se esvaziar e a volatilidade persistir, assembleia pode aprovar recargo temporário identificado — nunca saque do fondo de imprevistos | Cuota ordinária dos meses seguintes e juros de mora; déficit operacional recorrente não se repõe com fundo — se corrige com presupuesto |
| **Venda da unidade** | **Sem devolução nem crédito ao vendedor**; fundo é patrimônio da pessoa jurídica (art. 34). Comprador entra no estado em que o fundo está; acerto econômico é negociação privada no preço | Idem: sem resgate. Projeto aprovado com extraordinária parcelada segue a unidade e aparece discriminado no paz y salvo | Idem: saldo é coletivo, sem crédito individual. Se o acerto de fim de vigência já tiver gerado crédito lançado no ledger da unidade, esse crédito segue a unidade e consta no paz y salvo | Idem: sem resgate; dívidas e acordos da unidade seguem a regra do art. 29 e constam no paz y salvo |

### 1.2 Subcontas do fondo de inversión (finalidade restrita dentro do fundo)

O fundo de investimento não é um bolo único: cada entrada carrega subconta, e uso respeita a subconta salvo transferência aprovada em assembleia.

| Subconta | Recebe | Uso |
|---|---|---|
| `mejoras` (geral) | Aluguéis, parqueadero, ADS, antena, marketplace, venda de ativo obsoleto | Obras e melhorias aprovadas, redução de extraordinária futura |
| `reposicion_activos` | Parcela de desgaste embutida na cascata (§2.1) de salão, parqueadero, telas ADS, carregadores EV, painéis solares | Reposição/manutenção maior do ativo gerador — o ativo que gera a renda se paga primeiro |
| `convivencia` | Multas de convivencia (§3.2) | Melhorias de convivencia/segurança aprovadas (iluminação, sinalização, áreas de mascotas); nunca operação |
| `ambiental_energia` | Recicláveis, excedente solar vendido, margem EV | Eficiência energética, mobilidade, gestão de resíduos |
| `proyecto:<id>` | Extraordinária e destinação carimbada para projeto aprovado | Só aquele projeto; sobra ao fim volta a `mejoras` por ato de encerramento |

### 1.3 Invariantes de arquitetura (testáveis)

1. **Todo peso tem fundo:** Σ saldos dos 4 fundos + passivos identificados (depósitos reembolsáveis, IVA a recolher, CxP) = saldo bancário conciliado. Peso sem fundo ou sem passivo é exceção de conciliação, não "caixa".
2. **Ledger append-only por fundo:** entrada, saída, transferência e estorno são lançamentos novos ligados a documento (FE, contrato, ata, ordem de serviço). Saldo é derivado, nunca editado.
3. **Transferência entre fundos é evento raro e aprovado:** exige ato (assembleia; consejo só dentro de delegação expressa do regulamento), motivo e lançamento espelhado nos dois ledgers. **Saída do fondo de imprevistos para outro fundo é impossível no sistema** — só sai para uso imprevisto aprovado. Saída da reserva de estabilização fora da regra/fim de vigência, idem.
4. **Dinheiro na conta da copropiedad (NIT próprio), nunca na plataforma/administradora** — mesma regra do recaudo (anexo 02 §8.4). Comissão de administradora sobre receita extra, se existir, é linha de custo explícita aprovada em contrato, nunca retenção invisível.
5. **Depósito reembolsável não é receita nem fundo:** passivo até devolução/baixa aprovada (anexo 02 §5.3). Idem IVA destacado em FE de exploração: passivo fiscal, nunca entra na cascata como receita.

---

## 2. Da receita bruta ao líquido destinável

### 2.1 Cascata obrigatória (antes da matriz)

A matriz (§3) distribui o **líquido**, nunca o bruto. Ordem fixa, sem exceção configurável:

```
Receita bruta (contrato / tarifa aprovada, com FE quando exploração)
  − IVA destacado e retenções aplicáveis        → passivo fiscal (não é receita)
  − Custos diretos incrementais comprovados      → limpeza, segurança extra, energia,
                                                    comissão de recaudo, operação do ativo
  − Parcela de desgaste/reposição do ativo       → subconta reposicion_activos
  = Líquido destinável                           → matriz de destinação (§3)
```

Regras da cascata:

- **Custo direto só deduz se for incremental e comprovado** (documento ligado). Custo já incluído no presupuesto/liquidação do mês **não deduz de novo** — deduzir duas vezes esconde receita; não deduzir custo real infla o fundo e subsidia o terceiro com dinheiro da cuota.
- **Desgaste é custo, não lucro:** salão alugado desgasta mobiliário, parqueadero desgasta portão/piso, tela ADS consome energia e vida útil. A parcela de reposição (valor ou % por fonte, aprovado com a tarifa) entra em `reposicion_activos` antes de qualquer "lucro" ir a `mejoras`.
- **Tarifa abaixo do custo é subsídio visível:** se a assembleia quiser salão barato para residente, a diferença aparece como subsídio aprovado no relatório — nunca como líquido negativo silencioso comido pela cuota.
- **Receita sem contrato/tarifa aprovada e sem documento não entra:** efectivo sem recibo, "acordo verbal" com anunciante, comissão por fora — bloqueado no desenho; o agente sinaliza, humano regulariza ou devolve.

### 2.2 O que não é receita extra (não passa pela matriz)

| Item | Natureza real | Tratamento |
|---|---|---|
| Depósito reembolsável (salão, trasteo, obra) | Passivo | Ledger de passivo; vira receita só na baixa aprovada por dano, e aí é ressarcimento (§3.3) |
| Consumo medido da unidade (água/energia com medidor do conjunto, kWh EV a custo) | Reembolso de custo | Recompõe quem pagou o custo (operativo/presupuesto); só a **margem** acima do custo é receita extra |
| Economia de autoconsumo solar | Custo evitado, não caixa | Reduz a rubrica de energia no presupuesto/liquidação; contar também como "receita" é dupla contagem proibida |
| Indenização de seguro / ressarcimento por dano a bem comum | Reposição | Repõe o bem ou o fundo que pagou o reparo; nunca receita livre |
| Extraordinária de projeto | Contribuição por coeficiente | Subconta `proyecto:<id>`; sobra só muda de destino por ato de encerramento |
| Pronto pago "financiado" por receita extra | Desconto orçado | Custo do desconto é linha do presupuesto (anexo 02 §2.4); receita extra não o paga por fora |

### 2.3 Rendimentos financeiros

Rendimento de aplicação do saldo **segue o fundo de origem** (rendimento do fondo de imprevistos fica no fondo de imprevistos e não conta como cumprimento do recargo de 1%; idem os demais). Aplicação só em instrumento conservador aprovado em ata/consejo, liquidez compatível com a finalidade (reserva de estabilização e operativo: liquidez imediata). Rendimento nunca é orçado como receita garantida.

---

## 3. Matriz de destinação

### 3.1 Default por tipo de receita (líquido, após a cascata do §2.1)

Default seguro do produto = decisão do Julio: exploração de bem comum → **100% fondo de inversión**. Desvios são configuração da assembleia (§3.4), com os tetos de proteção do §4.

| Fonte (líquido) | Natureza | Default | Por quê |
|---|---|---|---|
| Aluguel de local comum / espaço comercial do conjunto | Exploração | 100% FINV `mejoras` | Renda de ativo patrimonial de longo prazo; virar desconto de cuota cria dependência de um inquilino |
| Antena de telecomunicações / rooftop / servidão remunerada | Exploração | 100% FINV `mejoras` (desgaste de cubierta na cascata) | Contrato longo, risco concentrado; patrimônio, não operação |
| ADS/publicidade (telas ascensor/lobby, fachada, app, naming de zona) | Exploração | 100% FINV `mejoras` | Receita volátil e reputacional; não pode sustentar despesa recorrente |
| Salão social / BBQ / canchas a terceiro | Exploração | 100% FINV `mejoras` | Uso intensivo de bem comum por não-proprietário |
| Salão/espaço a residente (tarifa de uso) | Uso interno/exploração conforme flag do contador | 100% FINV `mejoras` | Tarifa acima do custo é renda do ativo comum; subsídio, se houver, é explícito (§2.1) |
| Parqueadero de visitantes / terceiro | Exploração | 100% FINV `mejoras` | Idem salão; demanda oscila com o entorno |
| Parqueadero comum atribuído/sorteado (mensalidade) e depósito comum atribuído | Uso interno | 100% FINV `mejoras` | Quem usa bem escasso compensa o patrimônio de todos; não barateia a cuota de quem não usa via desconto informal |
| Coworking, sala de reuniões, locker, bicicletero, piscina/gimnasio (convidado, aula) | Uso/exploração | 100% FINV `mejoras` | Renda de amenidade comum |
| Lavanderia comum (margem) | Uso/exploração | 100% FINV `mejoras` | Margem sobre custo; custo de água/energia na cascata |
| Marketplace: comissão B2B declarada de fornecedores/insumos (D22/D23 — nunca sobre serviço ao residente, nunca retenção sobre CxP), referral B2B, loja do conjunto | Exploração/intermediação | 100% FINV `mejoras` | Conflito de interesse potencial (administradora/plataforma) exige destino patrimonial e divulgação, nunca operação |
| Excedente solar vendido / créditos de energia | Exploração de ativo | 100% FINV `ambiental_energia` (reposição de inversor na cascata) | Ativo tem vida útil e reposição cara; renda financia o próprio ciclo |
| Recarga EV — margem sobre energia | Uso/exploração | 100% FINV `ambiental_energia` | Idem solar; kWh a custo é reembolso (§2.2) |
| Recicláveis, compost, chatarra, óleo usado | Venda de resíduo | 100% FINV `ambiental_energia` | Valor pequeno e irregular; fecha o ciclo ambiental sem virar rubrica orçada |
| Venda de ativo comum obsoleto | Alienação patrimonial | 100% FINV `mejoras` | Patrimônio vira patrimônio; nunca paga despesa do mês |
| Doação/subsídio sem restrição | Liberalidade | 100% FINV `mejoras` | Sem destino do doador, destino patrimonial é o conservador |
| Doação/subsídio **com restrição** | Liberalidade restrita | Subconta da finalidade do doador | Restrição do doador manda; desvio exige autorização dele/ato |
| **Multa de convivencia** | **Sanção** (arts. 59–62) | 100% FINV `convivencia` | §3.2 — natureza distinta, incentivo perverso se financiar operação |
| **Juros de mora** | **Compensação** (art. 30) | 100% FOP (líquido do custo de cobrança) | §3.2 — recompõe caixa e custo do atraso |
| Certificados, chave/tag/cartão (margem sobre custo) | Recuperação de custo | 100% FOP até o custo; excedente anual varrido a FINV | Não é exploração; preço é custo + administração aprovada, não lucro |
| Rendimentos financeiros | Acessório do saldo | Fundo de origem | §2.3 |

### 3.2 Multa e juro: natureza distinta, tratamento distinto

- **Multa não é receita de exploração nem meta.** Nasce só de caso de convivencia concluído com devido processo (anexo 02 §5), tetos 2×/10×. Destino restrito a `convivencia` para que sancionar nunca financie a operação nem alivie a cuota de quem sanciona — incentivo a multar para fechar o mês é a divergência que o desenho recusa. **Multa esperada nunca entra no presupuesto** como receita prevista, em nenhuma hipótese.
- **Juro de mora é compensação, não lucro.** Compensa o conjunto pelo atraso (caixa financiado pelos pontuais) e paga o custo de cobrança. Vai ao fondo operativo líquido desse custo; se o operativo estiver no teto, o excedente anual é varrido ao FINV por decisão de assembleia/rendição. **Juro esperado também não se orça**: presupuesto feito sobre recaudo esperado (anexo 02 §2.4), não sobre mora projetada como renda.
- **Nenhum dos dois substitui o piso de 1%** nem é lançado como "desconto" para pontuais. Pontualidade se premia com pronto pago orçado, não com multa alheia.

### 3.3 Ressarcimento e indenização (destino = origem do dano)

Dano a bem comum causado por unidade/terceiro e indenização de seguro **repõem**: pagam o reparo ou recompõem o fundo que o financiou (imprevistos, inversión ou operativo, conforme quem pagou). Só sobra comprovada após reposição integral vira líquido destinável pela matriz. Tratar indenização como receita livre enquanto o bem continua danificado é proibido.

### 3.4 Regra configurável pela assembleia (com padrões seguros)

A assembleia pode mudar a destinação — é dela o destino da contraprestação (art. 19) — dentro de trilhos de produto. **D24 (Julio, 2026-12-13):** o padrão é 100% do líquido ao FINV; qualquer divisão (inclusive para operativo/presupuesto) só com ata de assembleia, e receita extra não vai a imprevistos/operativo sem ata.

1. **Objeto versionado `destination_rule`:** fonte → percentuais por fundo/subconta somando 100%, ata que aprovou, vigência (data de início), autor e simulação de impacto apresentada. Sem ata vinculada, regra não ativa.
2. **Só vigência futura:** vale para recebimentos cuja competência seja ≥ vigência. Mudança nunca reclassifica recebimento passado nem move saldo já destinado; migração de saldo é transferência aprovada (§1.3.3), ato separado e mais solene.
3. **Contrato em curso:** receita de contrato assinado sob regra anterior segue a regra nova só a partir da vigência (a regra é do conjunto, não do contrato), salvo cláusula aprovada em ata que carimbe aquele contrato a um projeto — carimbo também só prospectivo.
4. **Tetos de proteção não configuráveis para baixo:**
   - Destinação ao **operativo/presupuesto** só de receita **recorrente contratada** (aluguel, antena, ADS com contrato), limitada a **10% do presupuesto anual** e orçada com **haircut**: no máximo 70% do realizado médio dos últimos 12 meses ou do valor contratado, o menor. Receita eventual (salão avulso, reciclável, multa, juro) nunca financia presupuesto.
   - Destinação à **reserva de estabilização** só no modo variável e até o teto de 0,5×; ao atingir o teto, o fluxo **transborda automaticamente pela regra** para o FINV (transbordo previsto na regra não é transferência discricionária).
   - Destinação ao **fondo de imprevistos** é bloqueada por padrão (D24; reconciliação no topo) — só reabre com ata + gate jurídico CO, nunca contando para o piso de 1%; se reaberta, é sempre adicional ao recargo ≥1% (§4.2) e, ao atingir 50% do presupuesto ordinario anual, o fluxo destinado a ele transborda ao FINV até a assembleia decidir sobre suspensão do recargo.
   - **Nenhuma regra destina a desconto individual, crédito por unidade ou devolução a proprietário.** Percentual para "baixar a cuota" só existe na forma do §4.4 (presupuesto da vigência seguinte).
5. **Split é permitido e visível:** ex.: assembleia decide 70% FINV / 30% estabilização para parqueadero de visitantes enquanto a reserva não atinge a meta. O relatório mostra o split aplicado recebimento a recebimento.
6. **Revisão anual obrigatória na rendição:** regra vigente, realizado por fonte, desvios e proposta de manutenção/ajuste vão à assembleia ordinária junto com o presupuesto — destinação de receita extra é pauta de presupuesto, não decisão solta de administrador/consejo.

---

## 4. Proibições e proteções

### 4.1 Receita extra não mascara déficit operacional

- O relatório mensal do consejo mostra **resultado operacional antes de receitas extras** (cuotas + fondo operativo vs. custo real/presupuesto) e só depois as entradas extras por fundo. Conjunto que só fecha o mês com aluguel de salão aparece como deficitário com receita extra, não como equilibrado.
- **Teste de equilíbrio estrutural** na aprovação do presupuesto: despesa ordinária recorrente ≤ cuota a recolher + receita recorrente contratada dentro do teto/haircut do §3.4.4. Fora disso, o sistema marca o presupuesto como dependente de receita eventual e exige ata ciente do risco.
- Alerta de dependência: se receitas extras destinadas à operação passarem de 10% do presupuesto anual realizado, ou uma única fonte passar de 5%, o pacote do consejo sinaliza concentração (perder o anunciante/inquilino vira crise de cuota).

### 4.2 Não substitui o piso legal de 1%

- Recargo do fondo de imprevistos calculado sobre o presupuesto anual e cobrado por coeficiente **independentemente** de qualquer receita extra, saldo do FINV ou rendimento.
- Por padrão receita extra **não** é destinada ao fondo de imprevistos (D24; spec bloqueia, reabrir só com ata + gate jurídico). Se essa destinação for reaberta, o valor soma ao saldo e pode antecipar o atingimento dos 50% que **habilita** a assembleia a suspender o recargo (art. 35) — mas nunca conta para o piso de 1%, e enquanto a assembleia não suspender por ato, o recargo continua; suspensão nunca decorre de saldo do FINV/estabilização/operativo, só do próprio fondo de imprevistos.
- Acima do piso, a assembleia pode reduzir o recargo voluntário (ex.: de 5% para 2%) considerando receitas extras — decisão registrada, prospectiva, nunca abaixo de 1% fora dos casos potestativos da lei.

### 4.3 Não vira desconto informal na cuota

Proibido no desenho (sistema não oferece o caminho):

- Crédito proporcional na cuenta de cobro ("sua parte do aluguel do salão: −$X").
- Isenção/waiver de cuota, fundo ou extraordinária paga com receita extra fora de objeto de isenção aprovado com cobertura explícita (anexo 02 §3.8).
- Pronto pago, desconto ou "mês grátis" financiado por fora do presupuesto.
- Devolução em dinheiro a proprietário, inclusive na venda da unidade (§1.1).

A fração informativa por coeficiente pode aparecer no relatório **como escala** ("o saldo do fondo de inversión equivale a $288.000 para uma unidade de coeficiente 1,20%"), sempre com a frase de que não é saldo individual nem resgatável (§6.3).

### 4.4 As duas únicas portas para a cuota baixar

| Porta | Mecanismo | Condições |
|---|---|---|
| **A. Presupuesto da vigência seguinte** | Receita recorrente contratada prevista como *otros ingresos* reduz o monto a recolher: `a recolher = gastos + recargo fundo − otros ingresos aprovados`; cuota por coeficiente sobre o líquido | Teto 10% + haircut 70% (§3.4.4); linha explícita no presupuesto e na cuenta de cobro ("otros ingresos aprobados: −$X no total do conjunto"); se a receita falhar, déficit aparece e se corrige por reforma/fundo operativo — não some |
| **B. Projeto financiado pelo FINV** | Saldo do fondo de inversión paga melhoria/obra que seria extraordinária | Projeto e envelope aprovados em assembleia; relatório mostra "extraordinária evitada: $X" como informação, não como crédito |

Fora dessas portas, receita extra do mês **não muda a cuota do mês** — nem no fixo (presupuesto congelado) nem no variável (custo real liquidado; receita extra não é custo negativo na liquidação). Lançar receita extra como rubrica negativa na liquidação variável é proibido: mistura custo com financiamento e destrói a leitura "cuota = fração do custo real" do anexo 04.

### 4.5 Outras proteções

- **Fundo não é garantia:** saldo de fundo não garante empréstimo nem é penhorado por dívida da administradora; qualquer gravame exige ato e revisão legal (gate do anexo 01).
- **Conflito de interesse divulgado:** comissão de administradora/plataforma sobre marketplace, ADS ou aluguel é linha de custo na cascata, com contrato aprovado; quem indica o fornecedor/anunciante não aprova sozinho o contrato.
- **Conteúdo ADS e uso de fachada/telas** seguem política aprovada (categorias proibidas, horários, consentimento de imagem de residentes) — receita não compra o lobby sem regra; detalhe legal/convivencia fora desta parte.
- **Tarifa de uso não pode virar expensa disfarçada:** cobrar de todos, via tarifa obrigatória, o que é custo comum necessário foge do coeficiente (fronteira do anexo 01 §6.5); tarifa é por uso opcional ou exploração, nunca por existir.

---

## 5. Governança e transparência

### 5.1 Alçadas (quem prepara, quem aprova, quem executa)

Dinheiro nunca automático: agente prepara pacote com evidência; humano aprova; execução é de humano ou de regra pré-aprovada aplicada em fechamento aprovado.

| Ato | Agente | Administrador | Consejo | Assembleia |
|---|---|---|---|---|
| Classificar recebimento e propor alocação pela regra vigente | Prepara | Confere e aprova no fechamento mensal | Vê exceções e contratos >0,1× presupuesto mensal | — |
| Novo contrato de exploração (aluguel, antena, ADS) | Prepara comparativo e minuta | Negocia dentro de política aprovada | Aprova dentro da política/limiar do regulamento | Aprova política, contratos longos e os casos de maioria qualificada |
| Mudar regra de destinação | Simula impacto | Propõe | Revisa | **Aprova (ata, vigência futura)** |
| Uso do fondo de imprevistos | Monta dossiê do imprevisto | Executa após aprovação; emergência até teto pré-aprovado | Ratifica emergência | **Aprova sempre (art. 38-11)** |
| Projeto com FINV | Monta envelope, saldo e extraordinária evitada | Executa contrato aprovado | Libera tranches dentro do envelope | **Aprova projeto/envelope** |
| Aplicação da reserva de estabilização | Calcula completação/saque pela regra | Aprova fechamento do mês | Aprova se houver exceção | Aprovou a regra (ata) |
| Gasto operativo fora do presupuesto | Sinaliza desvio | Até limiar configurado | Acima do limiar | Reforma de presupuesto / estouro de banda |
| Transferência entre fundos | Prepara justificativa e saldos | Propõe | Só com delegação expressa | **Aprova** (saída de imprevistos/estabilização fora da regra: impossível, §1.3.3) |
| Varrimento de excedente (operativo/juros) | Calcula excedente | Propõe na rendição | Revisa | Aprova na rendição/presupuesto |

Separação de funções: quem lança recebimento não aprova sozinho o fechamento com exceção; conciliação bancária mensal é conferida por pessoa distinta de quem movimenta (contador/revisor fiscal onde houver).

### 5.2 Relatórios por público

| Público | Cadência | Conteúdo por fundo |
|---|---|---|
| **Residente** | Mensal, junto à cuenta de cobro/app | Saldo de cada fundo, entradas do mês por fonte (agregado), usos aprovados no mês, % da meta/teto, regra de destinação vigente em uma frase, e o aviso de que receita extra não baixou a cuota do mês e por quê (§6.3). Sem dado de outra unidade |
| **Consejo / governo** | Mensal (pacote de fechamento) | Ledger por fundo e subconta, recebimento a recebimento com cascata, contratos de exploração vigentes e vencimentos, resultado operacional antes de extras (§4.1), dependência/concentração, exceções e conciliação |
| **Assembleia** | Anual na rendição + extraordinária quando houver uso/projeto | Rendição por fundo (saldo inicial, entradas por fonte, usos aprovados com ata, saldo final), regra de destinação proposta para a vigência seguinte, projetos FINV e extraordinária evitada, decisão sobre recargo/suspensão do fondo de imprevistos |
| **Revisor fiscal / contador** | Mensal/anual | Trilha completa: FE, contratos, atas, lançamentos, flags tributárias por fonte, passivos (IVA, depósitos) separados dos fundos |

### 5.3 Alertas automáticos (agente sinaliza, humano decide)

Fundo de imprevistos abaixo de trajetória para a meta · FINV acima do teto suave sem plano · reserva de estabilização no teto ou zerada com volatilidade alta · operativo abaixo de 0,5× · contrato de exploração vencendo em 90 dias · fonte única >5% do presupuesto · recebimento sem documento há mais de X dias · custo direto de uma fonte subindo mais rápido que a receita dela (ativo virando subsídio).

---

## 6. Exemplo numérico — um mês com salão + parqueadero de visitantes + ADS

Mesmo conjunto-exemplo dos anexos 02/04: **100 unidades** (60 tipo A coeficiente 0,80% · 30 tipo B 1,20% · 10 tipo C 1,60%), presupuesto de referência **$30.000.000/mês** ($360.000.000/ano), fondo de imprevistos ativado a **5%** = $1.500.000/mês (piso legal 1% = $300.000/mês), modo **cuota variable** com reserva de estabilização ativada. Mês do exemplo = mês 1 do anexo 04 (custo liquidável $28.642.517, abaixo do estimado).

### 6.1 Cascata das três receitas extras do mês

Valores sem IVA; IVA destacado na FE de exploração é passivo fiscal e não entra no fundo (ilustrado a 19% só para fechar o caixa: $6.800.000 × 19% = $1.292.000 a recolher). Custos diretos são incrementais e comprovados, fora da liquidação de custos do mês (§2.1).

| Fonte | Bruto sem IVA | Custos diretos incrementais | Líquido → FINV `mejoras` |
|---|---:|---:|---:|
| Aluguel do salão social a terceiro | $2.000.000 | $350.000 (limpeza, segurança extra, utilidades, desgaste) | **$1.650.000** |
| Parqueadero de visitantes | $3.600.000 | $600.000 (controle, comissão de recaudo, desgaste) | **$3.000.000** |
| ADS — telas de ascensor e lobby | $1.200.000 | $200.000 (energia, manutenção das telas) | **$1.000.000** |
| **Total do mês** | **$6.800.000** | **$1.150.000** | **$5.650.000** |

Conferência de caixa: entram $6.800.000 + IVA $1.292.000 = $8.092.000; saem custos $1.150.000 e IVA a recolher $1.292.000; restam **$5.650.000** ao fondo de inversión ✓. Destinação pela regra default (§3.1): 100% FINV. **Nada foi para operação, nada baixou a cuota do mês, nada substituiu o recargo do fondo de imprevistos.**

### 6.2 Saldos dos fundos: antes → depois

Movimentos ordinários do mesmo mês, separados das receitas extras: recargo do fondo de imprevistos $1.500.000 (5%, com o piso de $300.000 dentro dele) e completação da reserva de estabilização até o estimado ($30.000.000 − $28.642.517 = **$1.357.483**, regra do anexo 04 §6.2). Sem uso aprovado de fundo no mês. Fondo operativo sem movimento de receita extra no exemplo (juros de mora do mês: $0).

| Fundo | Saldo antes | Entradas do mês | Saídas aprovadas | Saldo depois | Meta/teto de referência |
|---|---:|---:|---:|---:|---|
| Fondo de imprevistos | $42.000.000 | +$1.500.000 (recargo 5%) | $0 | **$43.500.000** | Suspensão legal aos $180.000.000 (50% de $360M) → 24,2% do teto |
| Fondo de inversión y mejoras | $18.350.000 | +$5.650.000 (salão $1.650.000 + parqueadero $3.000.000 + ADS $1.000.000) | $0 | **$24.000.000** | Meta dinâmica por projetos; teto suave $90.000.000 (25% do presupuesto anual) |
| Reserva de estabilización | $4.200.000 | +$1.357.483 (completação do mês barato) | $0 | **$5.557.483** | Teto $15.000.000 (0,5× presupuesto mensal) → 37,0% do teto |
| Fondo operativo | $12.000.000 | $0 | $0 | **$12.000.000** | Faixa $15M–$30M (0,5×–1,0×); abaixo da faixa → alerta ao consejo (§5.3) |
| **Total em fundos** | **$76.550.000** | **+$8.507.483** | **$0** | **$85.057.483** | Δ = $1.500.000 + $5.650.000 + $1.357.483 ✓ |

Leitura: o mês de receitas extras fortes ($5.650.000 líquidos = 18,8% do presupuesto mensal) **não** virou alívio de cuota; virou patrimônio no FINV. Se esse ritmo se mantivesse e a assembleia quisesse efeito em cuota, o caminho seria a porta A do §4.4 no presupuesto seguinte — e só com a parcela recorrente contratada, teto de 10% ($36.000.000/ano) e haircut de 70%: mesmo com $5.650.000/mês realizados, o orçamento só poderia prever no máximo o menor entre o teto e 70% do realizado médio, nunca os $5.650.000 cheios.

### 6.3 Reflexo na cuenta de cobro e no relatório do residente (unidade tipo B, coeficiente 1,20%)

Cuenta de cobro do mês (linhas de fundo iguais nos dois modos; aqui, modo variável, mês 1 do anexo 04):

```
Liquidación de costos del mes — total del conjunto $28.642.517
Su coeficiente: 1,20%  →  Su cuota variable                    $343.710
Reserva de estabilización (completa hasta el estimado)         $ 16.290
Fondo de imprevistos 5% (mínimo legal 1%)                      $ 18.000
Total del mes                                                  $378.000
```

Conferência da completação por tipo: A $10.860 ×60 + B (7 un. $16.289 + 23 un. $16.290) + C $21.719 ×10 = $651.600 + $488.693 + $217.190 = **$1.357.483** ✓ (unidade B do exemplo é uma das 23 com cuota $343.710 + $16.290 = $360.000, a referência do mês; as 7 com $343.711 completam $16.289 — maior-resto do anexo 04 §9.2).

Bloco de fundos no relatório mensal ao residente (es-CO):

```
Fondos de su copropiedad — saldo al cierre del mes
Fondo de imprevistos            $43.500.000  (24,2% del tope legal de suspensión)
Fondo de inversión y mejoras    $24.000.000
Reserva de estabilización       $ 5.557.483  (37,0% del tope)
Fondo operativo                 $12.000.000

Ingresos extra de este mes: alquiler del salón $1.650.000 netos,
parqueadero de visitantes $3.000.000 netos, publicidad en pantallas
$1.000.000 netos. Total $5.650.000 → Fondo de inversión y mejoras,
según la regla aprobada por la asamblea (acta vigente).
Estos ingresos no bajaron su cuota de este mes: fortalecen el fondo
que financia mejoras sin cuota extraordinaria. Solo bajan la cuota
cuando la asamblea los incluye en el presupuesto aprobado.
El saldo del fondo de inversión equivale a $288.000 para una unidad
con coeficiente 1,20% — es una referencia de escala, no un saldo
individual ni reembolsable.
```

Conferência da referência de escala: $24.000.000 × 1,20% = $288.000 ✓; entrada do mês na mesma escala: $5.650.000 × 1,20% = $67.800 (informativo, não crédito).

---

## 7. Spec — delta mínimo

Sem módulo novo: estende o padrão de fundo já desenhado (M45 / anexo 03) e o `fund_kind = stabilization` do anexo 04.

| Item | Ajuste |
|---|---|
| `fund` / `fund_ledger_entry` | `fund_kind ∈ {imprevistos, inversion, stabilization, operativo}` + `subaccount` (obrigatória em `inversion`); ledger append-only, saldo derivado, lançamento sempre com documento e, quando uso/transferência, aprovação vinculada |
| `revenue_source` | Catálogo por conjunto a partir da matriz §3.1: natureza (`explotacion`/`uso_interno`/`sancion`/`compensacion`/`recuperacion_costo`/`reposicion`), flag tributária do contador, tarifa/contrato vigente, parcela de desgaste |
| `revenue_receipt` + `revenue_allocation` | Recebimento com cascata registrada (bruto, IVA/passivo, custos diretos com documento, desgaste, líquido) e alocações por fundo/subconta somando o líquido ao peso; regra aplicada (`destination_rule_id`) gravada no recebimento |
| `destination_rule` | Versionada: fonte → percentuais (Σ=100%), ata, vigência; validação de trilhos do §3.4.4 (teto operativo, haircut, transbordo de tetos, proibição de desconto individual) |
| `fund_use_approval` | Uso/transferência com aprovador, alçada, ata/envelope; saída de `imprevistos` sem aprovação de assembleia e saída de `stabilization` fora da regra são impossíveis por constraint, não por UI |
| Relatórios | Visões residente/consejo/assembleia do §5.2 derivadas do ledger; resultado operacional antes de extras como KPI de primeira classe |
| Testes | T-FON-1 cascata fecha ao peso (exemplo §6.1); T-FON-2 alocações somam o líquido e respeitam regra vigente na competência; T-FON-3 mudança de regra não reclassifica passado; T-FON-4 recargo ≥1% cobrado mesmo com receita extra destinada a imprevistos; T-FON-5 multa/juro nunca orçados nem destinados a operación/presupuesto; T-FON-6 transbordo ao atingir teto de estabilização/imprevistos vai ao FINV; T-FON-7 transferência sem ato impossível e saída de imprevistos para outro fundo impossível; T-FON-8 saldo por fundo + passivos = banco conciliado; cross-tenant/cross-papel |

Épicos: entra nos E-COB existentes (fundos no E-COB-3, catálogo de fontes junto às taxas extras, relatórios no E-COB-6) — estimativa **+2 sem-equipe** sobre as ~21 do relatório principal, sem fatia de migration nova além das já previstas. Gates jurídico/contábil do anexo 01 seguem valendo (flag IVA por fonte, maiorias para exploração de longo prazo, gravame de fundo).

---

## 8. Decisões que restam (só do Julio / asesor)

- Teto suave do FINV (sugerido 25% do presupuesto anual) e teto/haircut da porta A (sugeridos 10% / 70%): confirmar como default de produto ou deixar só como sugestão de ata.
- Emergência do fondo de imprevistos: teto pré-aprovado sugerido ≤0,25× presupuesto mensal — validar com asesor frente ao art. 38-11.
- Multa em `convivencia` × prática de mercado de mandar multa ao fondo de imprevistos: recusa **confirmada pela D24 (Julio, 2026-12-13)** — multa vai ao FINV subconta `convivencia`, fora do orçamento de receita extra.

## 9. Números crus

4 fundos (imprevistos legal · inversión y mejoras · estabilización · operativo) · 5 subcontas do FINV · cascata de 4 degraus antes da matriz · 20 fontes na matriz com default (exploração 100% FINV; multa 100% `convivencia`; juro 100% operativo) · regra versionada com ata, vigência futura, teto operativo 10% do presupuesto anual e haircut 70% · exemplo do mês: bruto $6.800.000 − custos $1.150.000 = líquido $5.650.000 ao FINV; fundos $76.550.000 → $85.057.483 (Δ $8.507.483) fechando ao peso · delta de spec +2 sem-equipe, 8 testes T-FON.

**Assinatura: System Designer C + Architect C** — sob coordenação da Lume, autonomia total dentro da missão.


---

# GestiaPH — Receitas extras e fundos: spec delta executável (parte para o anexo 05)

**Assinatura:** Architect C + Database C + Design Patterns C, sob a Lume (centro).
**Data:** 2026-12-12. **Parte** para consolidação no anexo
`05-receitas-extras-fundos.md` (outro time consolida; este arquivo não é o anexo).
**Base:** delta sobre `03-spec-executavel.md` (sem módulo novo: M8 + M45 + M9 +
M1; 18 tabelas + 1 estendida, RLS regra C, 22 contratos, 26 rotas, emissão ato
humano), reconciliado com `04-metodo-variavel.md` (reserva de estabilização,
§6.2) e `01-legal-co.md` (art. 19 §2º exploração de bens comuns, art. 23-4
compensação por uso exclusivo, art. 35 fondo de imprevistos).
**Decisão do Julio (2026-12-12), não reaberta:** receitas extras (aluguéis,
estacionamento, ADS/publicidade e outros) entram no fundo de investimento
apropriado. Fundos: legal de imprevistos intocável, investimento/melhorias,
estabilização da cuota variable, operacional. Destinação configurável pela
assembleia com padrões seguros; receita não mascara déficit nem substitui o
piso legal; efeito na cuota só via presupuesto aprovado.

> **Números crus do delta:** **0 módulo novo** · **5 tabelas novas**
> (`extra_revenue_source`, `extra_revenue_entry`, `extra_revenue_allocation`,
> `revenue_destination_rule`, `revenue_destination_split`) · **5 tabelas do
> anexo 03 estendidas** (`reserve_fund`→`fund`, `reserve_fund_movement`→
> `fund_movement`, `extra_charge_catalog`, `billing_charge`, `budget_line`) ·
> 4 fundos singleton por copropiedad + 1 por levy extraordinário · destinação
> padrão **100% investimento** · **12 contratos Zod novos + 3 estendidos** ·
> **14 rotas novas** · 5 eventos · telas em 4 contextos (administrador,
> consejo, residente, L1 administradora) · seed com 1 mês de aluguel +
> parqueadero + ADS fechando ao peso · **+4 sem-equipe** sobre as ~21
> (19 do anexo 03 + 2 do anexo 04), dentro de **B1.3** como E-COB-7.

---

## 0. Decisão de arquitetura em uma página

1. **Receita extra de terceiro não é charge de residente.** Aluguel de local
   comum, parqueadero explorado por operador, ADS no ascensor, antena: quem
   deve é uma contraparte (arrendatário, anunciante, operador), não uma
   unidade. Por isso objetos próprios (`extra_revenue_source` = contrato/fonte,
   `extra_revenue_entry` = lançamento causado/recebido) em M8/M45 — reusar
   `billing_charge` com unidade falsa destruiria cartera, aging e paz y salvo.
2. **Um motor de destinação para toda receita extra.** Terceiro
   (`extra_revenue_entry`), residente (extra de uso do catálogo do anexo 03
   §3.4: parqueadero atribuído, salão, depósito) e multa passam pela mesma
   `revenue_destination_rule` versionada e aprovada em assembleia. A regra
   vigente **na data do fato** (competência do lançamento / período do charge)
   é congelada em snapshot; mudar a regra depois não re-roteia o passado.
3. **Sem fundo de destino, o lançamento não existe.** `destination_rule_id
   NOT NULL`, alocações por fundo somando o líquido ao centavo (trigger
   diferido), e fundo de investimento criado no onboarding com regra padrão
   segura (100% investimento) pendente de ratificação — nunca «caixa geral»
   como destino implícito.
4. **Quatro fundos, quatro naturezas, um ledger.** `legal_reserve`
   (imprevistos, art. 35), `investment` (melhorias), `stabilization` (cuota
   variable, anexo 04 §6.2), `operational` (envelope para operação via
   presupuesto) + `extraordinary` por levy (anexo 03 §3.5). Saldo sempre
   derivado de `fund_movement` append-only (I6 do anexo 03); causado,
   recebido e disponível sempre separados (§7.5 do anexo 03, estendido).
5. **O fundo legal não recebe desvio nem financia operação.** Destinação de
   receita extra para `legal_reserve` é impossível por CHECK; saída do fundo
   legal só para imprevisto com ato de assembleia (art. 38-11); transferência
   a partir dele não existe no produto. O recargo do piso (≥1% provisório,
   art. 35) incide sobre o presupuesto **bruto** — receita extra não reduz a
   base, não conta como recargo e não dispara a suspensão dos 50%.
6. **Receita extra não baixa cuota sozinha.** Ela acumula em fundo; só entra
   na cuota quando o presupuesto aprovado traz linha `other_income` com saque
   autorizado de um fundo (a fórmula A1 do anexo 03 §5.3 já previa «− outros
   ingresos aprovados» — este delta define de onde eles vêm e o teto deles).
   Relatório sempre mostra resultado operacional **antes** da receita extra,
   a receita, e o depois — déficit não se mascara.

## 1. Conceitos e fronteiras

### 1.1 O que é receita extra (e o que não é)

| Natureza | Exemplo | Objeto | Destinação |
|---|---|---|---|
| Exploração de bem comum por terceiro (art. 19 §2º) | Aluguel de local/salão a terceiro, ADS/publicidade, antena, concessão de parqueadero de visitantes a operador | `extra_revenue_source` + `extra_revenue_entry` (novo) | Regra de destinação |
| Uso por residente (art. 19 §2º / 23-4) | Parqueadero atribuído, depósito, salão, compensação por uso exclusivo | `extra_charge_catalog` + assignment (anexo 03 §3.4) | Regra de destinação (delta §3.3) |
| Multa de convivencia | Sanção com devido processo M25 | Charge `multa` (anexo 03) | Regra de destinação, padrão investimento |
| Mora/juros de cuota | Intereses de mora art. 30 | `interest_accrual` (anexo 03) | **Fora** da regra: natureza operacional, reportada em linha própria do presupuesto (compensa o atraso; não é exploração) |
| Cuota ordinária/extraordinária, recargo do fundo legal | Expensas | Motor do anexo 03 | Fora: já têm destino por natureza |
| Venda de ativo, indenização de seguro, doação | Eventual | `extra_revenue_source kind='other'` com ato | Regra de destinação; indenização vinculada a sinistro pode ter regra de escopo próprio aprovada |

Fronteira com módulos vizinhos: M56 Parqueadero e M7 Reservas **produzem** o
fato (hora de visitante, reserva de salão) e entregam agregado mensal com
`source_ref`; quem causa, destina e concilia é M8/M45 aqui. Marketplace de
fornecedores e licitações (M43) contratam o operador; o contrato financeiro
vive em `extra_revenue_source`. FE/IVA da exploração é B2.1 (E07): aqui só
`taxable`, valores brutos/imposto/líquido e `invoice_ref` — nenhum CUFE nasce
nesta spec.

### 1.2 Os fundos

| `fund.kind` | Natureza | Entra | Sai | Quem autoriza a saída |
|---|---|---|---|---|
| `legal_reserve` | Fondo de imprevistos (art. 35), patrimônio segregado, intocável | Só o recargo da cuota (anexo 03 §3.3) | Só imprevisto, com ato de assembleia | Assembleia (art. 38-11) + dupla aprovação M36 |
| `investment` | Melhorias e investimento do conjunto (destino padrão da receita extra) | Destinação de receita extra; transferência de outro fundo não-legal com ato | Obra/melhoria aprovada (projeto, CxP M24) | Assembleia ou consejo delegado no regulamento, dupla aprovação M36 |
| `stabilization` | Suavização da cuota variable (anexo 04 §6.2), teto padrão 0,5× presupuesto mensal | Destinação (se assembleia configurar) + completação em mês abaixo do estimado | Liberação para compensar liquidação acima do estimado, dentro da banda | Regra aprovada em ata (automática dentro da regra, visível na fatura); acerto no fim da vigência |
| `operational` | Envelope de receita extra destinada à operação, aguardando presupuesto | Destinação, **só se a assembleia configurar** (padrão 0%) | Saque mensal autorizado por linha `other_income` do presupuesto aprovado | Presupuesto aprovado (o saque executa o ato, não o substitui) |
| `extraordinary` | Um por levy (anexo 03 §3.5) | Parcela da cuota extraordinária | Finalidade do levy | Assembleia que aprovou o levy + dupla aprovação |

Regras duras derivadas da tabela (testáveis, §8):

- **F1.** Nenhum split de destinação, alocação ou transferência tem
  `legal_reserve` como destino de receita extra. Incrementar o fundo legal
  além do piso é ato próprio (assembleia eleva o recargo na config, art. 38-4),
  nunca desvio de receita. ⚠️ Gate jurídico: o art. 35 admite «otros ingresos
  que decida la asamblea» no fundo legal; o produto é deliberadamente mais
  estrito que a lei (decisão do Julio) até revisão CO dizer o contrário.
- **F2.** Saída de `legal_reserve` com finalidade operacional é impossível:
  matriz `fund_kind × purpose_kind` em CHECK no movimento (§3.2).
- **F3.** Transferência entre fundos não-legais exige ato de assembleia +
  dupla aprovação e gera par `transfer_out`/`transfer_in` com
  `transfer_group_id`; transferência **a partir** de `legal_reserve` não tem
  rota nem enum.
- **F4.** `stabilization` só aceita destinação se o modelo vigente for
  `variable_liquidation` com suavização aprovada (anexo 04); no modelo fixo,
  split para estabilização é recusado na ativação da regra com sugestão de
  investimento — fundo de estabilização sem cuota variable é caixa disfarçado.
- **F5.** Saldo de fundo nunca fica negativo: saída > disponível é recusada
  pelo domínio M45 (já desenhado) e por teste de concorrência.

## 2. Regra de destinação (`revenue_destination_rule`)

Versionada como a config de cobrança (anexo 03 §3.2): uma vigente por período,
vigência só para frente, ativação exige ato.

- **Escopo:** `scope ('all'|'source_kind'|'source')` — regra geral da
  copropiedad, regra por tipo de receita (ex.: ADS 100% investimento,
  parqueadero 50/50) ou por fonte/contrato específico. Resolução do fato:
  `source` > `source_kind` > `all`; sem regra aplicável = lançamento
  impossível (mas a regra `all` padrão do onboarding garante que sempre há
  uma, §2.1).
- **Splits:** linhas `revenue_destination_split` (`fund_kind`, `bps`), soma
  **10.000 bps** exata (trigger diferido), `fund_kind <> 'legal_reserve'`
  (CHECK, F1), no máximo uma linha por fundo. Split para `operational` ou
  `stabilization` acima de 0 exige `assembly_act_ref` na regra (não basta
  consejo) — sair do padrão seguro é decisão de assembleia.
- **Vigência na data do fato:** lançamento com competência `2026-11` usa a
  regra vigente em `2026-11`, mesmo se lançado em dezembro e mesmo se a regra
  mudou em dezembro. `destination_rule_id` + splits em bps são snapshot no
  lançamento/charge. Lançamento retroativo para período sem regra vigente
  (anterior ao onboarding) é recusado: regularização de receita antiga entra
  como lançamento da competência atual com `regularization_ref` e motivo,
  visível ao consejo — nunca reescreve o passado com regra de hoje fingindo
  ser de ontem.
- **Simulação antes de aprovar:** `POST /v1/funds/destination-rules/simulations`
  reaplica a regra candidata sobre a receita extra dos últimos 12 meses e
  mostra por fundo o delta vs. regra vigente — assembleia decide vendo o
  dinheiro, padrão da simulação de modelo do anexo 03.
- **Teto de estabilização:** split que levaria `stabilization` acima do teto
  configurado (padrão 0,5× presupuesto mensal, anexo 04) não bloqueia o
  lançamento: o excedente transborda para `investment` no mesmo lançamento,
  com linha de alocação marcada `overflow_from='stabilization'` e aviso ao
  consejo. Dinheiro nunca fica sem destino por causa de teto.

### 2.1 Padrão seguro de onboarding

Na criação da copropiedad (ou na ativação de M8/M45), o sistema cria os 4
fundos singleton e a regra `all` **100% `investment`**, marcada
`is_safe_default=true`, `status='active'`, `ratification_pending=true`.
Enquanto pendente: receita entra e destina normalmente (não trava a operação),
mas o consejo/L1 veem alerta «regla de destinación pendiente de ratificación
en asamblea» e nenhuma mudança de split é aceita sem ato. Ratificar é
registrar o ato na regra vigente (sem nova versão); mudar split é nova versão
com ato. Conjunto que nunca teve receita extra não é incomodado: o alerta só
aparece após o primeiro lançamento.

## 3. Modelo de dados — delta sobre as 18 tabelas

Convenções herdadas sem exceção (anexo 03 §4): `id uuid PK`,
`coproperty_id NOT NULL`, `country_code`, `UNIQUE(id, coproperty_id)` para FK
composta, ENABLE + **FORCE RLS**, policy única
`"<tabela>_tenant_isolation" FOR ALL TO gestiaph_app` (regra C), grant mínimo
(ledgers `SELECT, INSERT` — sem `UPDATE/DELETE`). Dinheiro `*_cents bigint`;
receita de terceiro admite centavos (taxa bancária, retenção), diferente da
cobrança a residente que é peso inteiro (I1 do anexo 03) — o fechamento da
destinação é ao centavo, resíduo 0.

### 3.1 Tabelas novas (5)

| # | Tabela | Dono | Colunas centrais / unicidade / invariantes |
|---|---|---|---|
| N1 | `extra_revenue_source` | M8 | `code` único por copropiedad; `kind ('rent'\|'parking'\|'advertising'\|'antenna'\|'concession'\|'event_space'\|'other')`; contraparte `counterparty_name`, `counterparty_tax_id` (NIT, opcional), `counterparty_kind ('third_party'\|'operator'\|'resident_unit')` + `unit_id` quando residente; `asset_ref` (bem comum explorado); `contract_ref` + `assembly_act_ref` — **obrigatório** para `rent/advertising/antenna/concession` (exploração art. 19 §2º, CHECK por kind); `expected_monthly_pesos` (previsão, não promessa), `periodicity ('monthly'\|'per_event'\|'annual'\|'variable')`; `taxable` + `tax_bps` (config, B2.1 emite FE); vigência `valid_from/to_period`; `status (draft\|active\|ended\|suspended)` |
| N2 | `extra_revenue_entry` | M8/M45 | Lançamento causado, append-only: `source_id` FK composta; `competence_period` (YYYY-MM); `gross_cents > 0`, `tax_cents ≥ 0`, `withholding_cents ≥ 0`, `net_cents = gross − tax − withholding` (CHECK); `due_date`; `evidence_ref` obrigatório (contrato/fatura/comprovante); `external_id` único parcial por copropiedad (conciliação M35, dedupe); **`destination_rule_id NOT NULL`** (regra do fato, snapshot); `idempotency_key`; `regularization_ref` + motivo quando competência ≠ período de lançamento; reversão = lançamento espelho `reverses_entry_id` + motivo/ator. Status **derivado** (causado/recebido parcial/recebido/vencido) da soma dos movimentos — sem coluna editável (I6) |
| N3 | `extra_revenue_allocation` | M45 | Destino do líquido, append-only: `entry_id`, `fund_id` + `fund_kind` snapshot com FK composta `(fund_id, coproperty_id, fund_kind)` → `fund`; `bps_snapshot`; `amount_cents`; `kind ('allocation'\|'reversal')`, `reverses_id`; `overflow_from` nulo ou `'stabilization'`. CHECK `fund_kind <> 'legal_reserve'` (F1); trigger diferido: `Σ amount = entry.net_cents` e ≥1 linha — commit sem destino ou com soma errada é impossível, inclusive via SQL direto |
| N4 | `revenue_destination_rule` | M45 | §2: `scope`, `source_kind`/`source_id` conforme escopo (CHECK), vigência por período, `status (draft\|approved\|active\|superseded)`, `assembly_act_ref`, `is_safe_default`, `ratification_pending`, `supersedes_id`; unique parcial: 1 ativa por (escopo, alvo, período) sem sobreposição |
| N5 | `revenue_destination_split` | M45 | `rule_id` FK composta, `fund_kind` CHECK `<> 'legal_reserve'`, `bps 1..10000`, unique `(rule_id, fund_kind)`; trigger diferido `Σ bps = 10000` |

### 3.2 Tabelas estendidas (5) — nenhuma duplicada

Nada do anexo 03 foi implementado ainda (0 tabelas no código), então renomear
e generalizar agora custa zero migration; se F1/F3 já tiverem mergeado quando
este delta executar, estende-se no lugar mantendo os nomes antigos.

| Tabela (anexo 03) | Delta |
|---|---|
| `reserve_fund` → **`fund`** | `kind ('legal_reserve'\|'investment'\|'stabilization'\|'operational'\|'extraordinary')` (mapeia `imprevistos`→`legal_reserve`, `extraordinario`→`extraordinary`); `purpose_es_co`; `target_pesos`/`cap_pesos` (meta/teto, ex. estabilização 0,5× presupuesto); `draw_policy ('assembly_only'\|'consejo_dual'\|'budget_approved'\|'rule_automatic')`; `assembly_act_ref` de criação/ativação; unique parcial: 1 singleton aberto por kind (exceto `extraordinary`, 1 por `levy_id`); `UNIQUE(id, coproperty_id, kind)` para FK composta com kind |
| `reserve_fund_movement` → **`fund_movement`** | + `fund_kind` snapshot (FK composta com kind); `kind` ganha `destination_inflow` (entrada de receita extra), `budget_draw`, `stabilization_release`, `improvement_outflow`; + `purpose_kind ('legal_imprevisto'\|'improvement'\|'stabilization_release'\|'operational_budget_draw'\|'extraordinary_purpose'\|'transfer'\|'reversal')` com **CHECK de matriz**: `legal_reserve` só aceita `legal_imprevisto`; `operational_budget_draw` só de `operational`; `stabilization_release` só de `stabilization`; etc. (F2); + `extra_revenue_allocation_id` (entrada), `budget_line_id` + `run_id` (saque/liberação na emissão), `transfer_group_id`, `approval_id` (M36) |
| `extra_charge_catalog` | − `fund_kind` destino livre (permitia `imprevistos`, contra F1); + `destination_rule_id` opcional (nulo = resolve por escopo `source_kind` mapeado da categoria: parqueadero/salon/deposito → regra; multa → regra). Catálogo não escolhe fundo: quem escolhe é a assembleia na regra |
| `billing_charge` | + `destination_rule_id` snapshot na emissão para charges `extra`/`multa` (regra do período do charge). Na imputação do pagamento, o capital gera `fund_movement destination_inflow` por split da regra snapshot — pagamento atrasado após troca de regra destina pela regra do fato, não pela do caixa |
| `budget_line` | + `line_kind ('expense'\|'other_income'\|'legal_reserve_recargo')`; linha `other_income`: `fund_id` obrigatório (só `operational`/`investment`/`stabilization`), `monthly_draw_pesos`; linha `legal_reserve_recargo` separada para o piso ser auditável. Validação na aprovação do presupuesto (§4) |

Sem tabela de saldo, sem tabela de «caixa geral»: dinheiro de receita extra
existe em exatamente um fundo desde o lançamento causado, e vira disponível
quando recebido.

### 3.3 Fluxo do dinheiro (causado → recebido → disponível → saque)

1. **Causação:** lançamento criado (manual pelo administrador com evidência,
   ou gerado de contrato recorrente como rascunho confirmado por humano —
   dinheiro nunca automático) resolve a regra da competência, grava entry +
   allocations por maior resto sobre os bps (§5). Fundo mostra **causado**
   (a receber destinado), saldo disponível ainda não muda.
2. **Recebimento:** conciliação bancária (M35), pasarela (M9) ou registro
   manual com suporte gera `fund_movement destination_inflow` por alocação.
   Recebimento parcial distribui proporcionalmente com arredondamento
   cumulativo determinístico: cada recebimento parcial fecha ao centavo e o
   último fecha o total exato das alocações (sem resíduo órfão). Só o
   recebido entra no **disponível**.
3. **Vencimento sem recebimento:** entry derivado `overdue` entra em cartera
   de terceiros (relatório próprio, não mistura com aging de residente);
   cobrança à contraparte é processo do administrador — o sistema não baixa
   nem perdoa: baixa por incobrável exige ato + lançamento de reversão
   motivado, visível ao consejo/revisor.
4. **Saque/uso:** conforme `draw_policy` do fundo (§1.2). Saque operacional e
   liberação de estabilização acontecem **na emissão do run** como movimentos
   ligados a `budget_line_id`/`run_id`, e aparecem nos totais do run: custo
   bruto, ingreso aplicado, líquido a cobrar. Se o disponível do fundo não
   cobre o saque orçado (receita não chegou), o preview bloqueia com exceção
   nomeada — consejo decide reforma/correção; o motor nunca completa com
   cuota maior silenciosa nem com saque fictício.
5. **Reversão:** estorno bancário/erro gera movimentos espelho e, se a
   causação estava errada, entry de reversão; fundo pode ficar com disponível
   negativo **só** por reversão de recebimento já sacado — nesse caso saque
   novo bloqueia até recompor e o consejo é avisado (M74). Histórico intacto.

## 4. Presupuesto, piso legal e anti-mascaramento

- **Piso intocado:** base do recargo legal = presupuesto anual de gastos
  comuns **bruto** (linhas `expense`), antes de qualquer `other_income`.
  Exemplo seed (§7): presupuesto $64.800.012/ano → piso 1% = $648.000/ano
  (alvo mensal $54.000 do anexo 03), ainda que a receita extra do mês seja
  $1.950.000. Ativar config com recargo abaixo do piso segue recusado
  (anexo 03 §3.3), com ou sem receita extra.
- **Teto do `other_income` orçado:** na aprovação do presupuesto, saque anual
  orçado por fundo ≤ disponível na data da aprovação + receita **contratada**
  recorrente do ano × fator de prudência configurável (padrão 8.000 bps =
  80%). ADS sem contrato, aluguel «esperado» e parqueadero otimista não
  orçam. Acima do teto, presupuesto não aprova (422 listando a linha).
- **Efeito na cuota só pelo presupuesto:** no fixo A1, `T = gastos + recargo
  legal − other_income aprovado` (anexo 03 §5.3); no variable, o saque mensal
  aprovado abate a liquidação como linha visível do run («Ingresos por
  explotación aplicados: −$195.000», agregado do conjunto; a fração por
  unidade já está no coeficiente). Receita recebida no meio da vigência
  **não** altera cuota vigente: acumula em fundo até reforma de presupuesto
  ou próxima vigência.
- **Anti-mascaramento (relatório, não só regra):** todo fechamento mensal e
  rendição (B1.7) mostra três linhas inseparáveis: resultado operacional sem
  receita extra (cuotas − gastos), receita extra destinada por fundo, e
  resultado com receita extra. Cobertura fijo×presupuesto (anexo 03 §3.1) é
  calculada **sem** receita extra. Se o operacional sem receita for negativo
  por 3 meses seguidos, alerta ao consejo/L1: «la operación depende de
  ingresos por explotación» — dependência é decisão consciente ou é déficit
  escondido; o produto força a primeira.
- **Estabilização não é receita:** liberação de estabilização abate a
  liquidação do mês como suavização (anexo 04), reportada separada de
  `other_income`; misturar os dois no relatório é proibido por contrato
  (campos distintos em `revenueReportSchema`).

## 5. Motor de destinação (função pura, padrão do anexo 03 §5)

`allocateDestination(net_cents, splits_bps, fund_balances, caps)` em
`modules/tesoreria/domain/destination.ts` (M45), sem I/O, `bigint`:
maior resto (Hamilton) sobre pesos = bps, desempate determinístico
(bps desc, ordem fixa de kind `investment > stabilization > operational`,
`fund_id` asc). Propriedades: `Σ alocações = net_cents` resíduo **0**,
desvio < 1 centavo do exato, determinismo com entrada embaralhada.
Transbordo de teto de estabilização aplicado antes do maior resto (bps do
excedente migra para investimento e a alocação marca `overflow_from`).
Exemplo dourado: líquido $100.001, splits 70/20/10 → exatos
70.000,7 / 20.000,2 / 10.000,1 → **70.001 / 20.000 / 10.000 = 100.001** ✓.
Recebimento parcial usa a mesma função sobre o acumulado recebido
(`alocado_acumulado(recebido_total) − já_movimentado`), garantindo fechamento
exato no último centavo sem estado escondido.

Recusas fail-closed (lista fechada): fonte inativa/fora de vigência na
competência · sem regra aplicável · regra com split para fundo inativo
(estabilização sem variable) · exploração sem `assembly_act_ref` ·
lançamento sem evidência · `net ≤ 0` · duplicidade de `external_id` ·
competência anterior ao onboarding sem `regularization_ref`. Erro lista todas
as causas em es-CO, sem gravar nada.

## 6. Contratos, rotas, eventos, permissões

### 6.1 Contratos Zod — 12 novos + 3 estendidos (`packages/contracts/src/finance.ts`)

Novos: `fundKindSchema`, `fundSchema`, `fundStatementSchema` (causado/
recebido/disponível + movimentos), `extraRevenueSourceSchema`,
`createExtraRevenueSourceSchema`, `extraRevenueEntrySchema`,
`createExtraRevenueEntrySchema`, `receiveExtraRevenueSchema`,
`revenueDestinationRuleSchema`, `destinationSplitSchema` (refine: soma
10.000, sem `legal_reserve`), `fundDrawRequestSchema`,
`revenueReportSchema` (antes/receita/depois, §4). Estendidos:
`budgetLineSchema` (+`line_kind`, `fund_id`, `monthly_draw_pesos`),
`extraChargeCatalogSchema` (−`fund_kind`, +`destination_rule_id`),
`reserveFundMovementSchema`→`fundMovementSchema` (+`purpose_kind`, refs).
Dinheiro em string de centavos no fio, padrão do anexo 03 §8.1.

### 6.2 Rotas — 14 novas, tenant context + papel

| Grupo | Rotas |
|---|---|
| Fundos (4) | `GET /v1/funds` · `GET /v1/funds/:id/statement` · `POST /v1/funds/:id/draws` (saída c/ aprovação M36) · `POST /v1/funds/transfers` (só não-legais, com ato) |
| Destinação (4) | `GET /v1/funds/destination-rules` · `POST /v1/funds/destination-rules` · `POST /v1/funds/destination-rules/:id/activate` · `POST /v1/funds/destination-rules/simulations` |
| Fontes/lançamentos (5) | `GET/POST /v1/extra-revenues/sources` · `POST /v1/extra-revenues/entries` (Idempotency-Key) · `POST /v1/extra-revenues/entries/:id/receipts` · `POST /v1/extra-revenues/entries/:id/reversal` |
| Relatório (1) | `GET /v1/funds/revenue-report?period=` (antes/receita/depois + cartera de terceiros) |

OpenAPI no mesmo PR. Eventos pelo outbox (M73): `extra_revenue.accrued`,
`extra_revenue.received`, `fund.destination.applied`, `fund.draw.executed`,
`fund.transfer.executed` — consumidores M13 (journal/PUC + FE da exploração
em B2.1), M74 (aviso ao consejo), B1.7 (rendição).

### 6.3 Permissões (papéis reais, delta sobre anexo 03 §8.3)

| Ação | residente | admin_ph/director | accountant | consejo | revisor_fiscal | plataforma |
|---|---|---|---|---|---|---|
| Ver fundos agregados + receita por tipo | ✔ leitura agregada | ✔ | ✔ | ✔ | ✔ | ✖ |
| Criar fonte/lançamento, registrar recebimento | ✖ | ✔ | ✔ | ✖ | ✖ | ✖ |
| Propor regra de destinação / simular | ✖ | ✔ propõe | ✔ propõe | ✔ propõe | ✖ | ✖ |
| Ativar regra / ratificar padrão | ✖ | registra ato | ✖ | ✔ com ato de assembleia | ✖ | ✖ |
| Saída de investimento / transferência | ✖ | ✖ | ✖ | tesorero registra + 2 aprovam (M36) | ✔ leitura | ✖ |
| Saída do fundo legal | ✖ | ✖ | ✖ | só com ato de assembleia registrado | ✔ leitura | ✖ |
| Contraparte, NIT, contrato | ✖ (só agregado por tipo) | ✔ | ✔ | ✔ | ✔ | ✖ |

## 7. Telas por contexto (copy es-CO)

- **Administrador** (`features/administracion/`): «Ingresos por explotación»
  — fontes/contratos com vigência e ato, lançamentos do mês
  (causado/recebido/vencido), conciliação pendente, regra de destinação
  vigente com simulação de mudança, fundos com causado/recebido/disponível,
  saque de investimento com fluxo de aprovação. Exceções em fila: lançamento
  sem evidência, receita vencida de contraparte, regra pendente de
  ratificação, saque orçado sem cobertura.
- **Consejo** (`features/consejo/`): «Fondos del conjunto» — saldo e meta de
  cada fundo (legal com piso e % da suspensão, investimento, estabilização
  com teto, operacional), receita extra do mês por tipo e para onde foi
  («Publicidad $300.000 → Inversión $210.000 · Estabilización $60.000 ·
  Operación $30.000»), relatório antes/receita/depois com alerta de
  dependência (§4), aprovações pendentes (saídas, transferências, regra).
- **Residente** (`features/residente/`): transparência agregada no extrato/
  informe mensal — «Este mes el conjunto recibió $1.950.000 por alquiler,
  parqueadero y publicidad. Se destinó a: fondo de inversión $1.365.000,
  estabilización $390.000, operación $195.000. Saldo fondo de inversión:
  $X.» Sem contraparte, sem NIT, sem termo contratual. Quando o presupuesto
  aplicar `other_income`, a conta mostra a linha agregada do conjunto; a
  cuota da unidade não ganha «desconto de ADS» individual — o benefício é do
  conjunto, pelo coeficiente.
- **L1 administradora** (`features/administracion/`, multi-conjunto):
  semáforo por conjunto — receita extra/mês, % destinado a investimento,
  fundos (legal % do teto de suspensão, estabilização % do teto), conjuntos
  com regra não ratificada, receita vencida de terceiros, alerta de
  dependência operacional. Drill-down auditado; sem vínculo ACTIVE, conjunto
  invisível (anexo 03 §8.3).

## 8. Seed delta (sobre o seed do anexo 03 §10, idempotente)

**CO_A (variable/coeficiente, presupuesto $5.400.001/mês):** fundos singleton
criados; regra aprovada em ato seed: **70% investimento / 20% estabilização /
10% operacional**. Um mês completo de receita extra, recebido e conciliado:

| Fonte | Líquido do mês | Investimento 70% | Estabilização 20% | Operacional 10% |
|---|---:|---:|---:|---:|
| Aluguel local comercial (`rent`, ato seed) | $1.200.000 | $840.000 | $240.000 | $120.000 |
| Parqueadero visitantes via operador (`parking`) | $450.000 | $315.000 | $90.000 | $45.000 |
| Publicidade ascensor (`advertising`, ato seed) | $300.000 | $210.000 | $60.000 | $30.000 |
| **Total** | **$1.950.000** | **$1.365.000** | **$390.000** | **$195.000** |

Fecha ao peso ✓. Estabilização $390.000 abaixo do teto seed
0,5 × $5.400.001 = $2.700.000 ✓. Fundo legal intocado: recargo do mês segue
$54.000 (piso sobre presupuesto bruto) e saldo legal não inclui 1 peso da
receita extra. Cuota do mês **não muda** (presupuesto vigente não tem
`other_income`); seed inclui simulação de próximo presupuesto com saque
operacional de $195.000/mês → líquido a liquidar $5.400.001 − $195.000 =
**$5.205.001**, para a tela de simulação demonstrar o único caminho de efeito
na cuota. Extra de residente existente no seed (parqueadero $80.000 × 2
unidades) passa a destinar pela mesma regra ao ser pago.
**CO_B (fixo):** só o padrão seguro 100% investimento pendente de ratificação
+ 1 lançamento de ADS $150.000 recebido → investimento $150.000, alerta de
ratificação visível; split para estabilização recusado (modelo fixo, F4)
como caso demonstrável. CO_C/CO_D sem receita (cross-tenant).

## 9. Testes nomeados (aceite técnico mínimo)

- **T-DEST-1 (propriedade):** destinação com líquidos/splits aleatórios
  (incl. $0,01, split 100/0/0, bps ímpares): Σ = líquido, resíduo 0 centavos,
  desvio < 1 centavo, determinismo embaralhado. ≥1.000 casos.
- **T-DEST-2 (regra do fato):** regra muda em dezembro; lançamento de
  competência novembro lançado em dezembro destina pela regra de novembro;
  charge extra de novembro pago em janeiro idem; lançamento retroativo
  pré-onboarding sem regularização recusado.
- **T-DEST-3 (escopo):** regra `source` vence `source_kind` vence `all`;
  simulação de regra nova bate com a aplicação real sobre os mesmos 12 meses.
- **T-DEST-4 (transbordo):** estabilização no teto: excedente vai a
  investimento com `overflow_from`, total fecha, consejo avisado.
- **T-PROIB-1 (fundo legal):** split/alocação/transferência para
  `legal_reserve` falha em Zod, domínio, CHECK e SQL direto; saída legal com
  `purpose_kind` operacional falha na matriz; não existe rota de transferência
  a partir do legal.
- **T-PROIB-2 (piso):** presupuesto com `other_income` alto mantém recargo
  ≥ piso sobre o bruto; receita extra não altera saldo legal nem dispara
  suspensão dos 50%; config abaixo do piso recusada mesmo com receita extra.
- **T-PROIB-3 (mascaramento):** cobertura e resultado operacional calculados
  sem receita extra; 3 meses de operacional negativo com receita positiva
  disparam alerta; `other_income` acima do teto de prudência não aprova.
- **T-PROIB-4 (sem destino):** entry sem regra, sem alocação ou com Σ ≠
  líquido não commita (trigger diferido), inclusive via SQL direto; fonte de
  exploração sem ato não ativa.
- **T-FLUXO-1:** causado não muda disponível; recebimento parcial em 3
  parcelas fecha alocações ao centavo; vencido entra em cartera de terceiros,
  não no aging de residente; reversão de recebimento já sacado bloqueia saque
  novo e avisa.
- **T-FLUXO-2 (saque na emissão):** saque operacional aprovado aparece nos
  totais do run e abate o líquido; fundo sem cobertura bloqueia preview com
  exceção; receita recebida no meio da vigência não altera cuota emitida.
- **T-FUNDO-1:** saldo de cada fundo = Σ movimentos após destinação, saque,
  transferência e reversão; saída > disponível recusada sob concorrência;
  dupla aprovação e ato exigidos conforme `draw_policy`.
- **T-XTENANT:** cross-tenant nas 5 tabelas novas e nas estendidas (A
  invisível em B, inclusive via L1 sem ACTIVE e via FK composta forjada);
  residente não lê contraparte/NIT; plataforma não lê fundo; policy nova
  `TO public` reprova CI (B0.3); audit em ativar regra, lançar, receber,
  sacar, transferir, reverter.

## 10. Aceite verificável (campo)

1. Conjunto piloto lança um mês real de aluguel + parqueadero + ADS; consejo
   confere destino por fundo peso a peso contra extrato bancário, e o fundo
   legal não se moveu por receita extra.
2. Assembleia muda a destinação (ex.: 100% → 70/20/10) com simulação na mesa;
   meses anteriores permanecem destinados pela regra antiga, demonstrável na
   tela do consejo.
3. Presupuesto seguinte com `other_income` aprovado reduz a cuota pelo
   coeficiente, com a linha visível; sem presupuesto novo, cuota não muda —
   residente entende os dois estados pela copy.
4. Relatório do mês mostra déficit operacional sem receita extra mesmo com
   caixa positivo por ADS — contador e revisor aprovam a leitura.
5. Checks verdes, 0 policy `TO public` nova, seed idempotente, specs M8/M45
   atualizadas no mesmo PR de cada fatia.

## 11. Estimativa e entrada no backlog B1.3

Delta dentro de **B1.3** (orçamento/cartera M8+M45), como **E-COB-7** após
E-COB-3 (fundo/extras) e em paralelo a E-COB-4 (pagamento/imputação, de quem
depende o `destination_inflow` de extra de residente). Migration: estende a
fatia **F1** (kind de fundo, regra/splits de destinação) e adiciona fatia
**F4** após F3 (source/entry/allocation + colunas de movimento), um turno por
fatia na fila viva, sem slot prometido, regra C desde o nascimento.

| Fatia | Escopo | Est. |
|---|---|---|
| E-COB-7a (corte vendável) | Fundos generalizados, regra padrão 100% investimento + ratificação, fonte/lançamento/recebimento, destinação de extra de residente, relatório antes/depois, telas administrador/consejo/residente | 2 sem |
| E-COB-7b | Splits configuráveis com simulação, estabilização/operacional com saque via presupuesto, transferências, L1 multi-conjunto, cartera de terceiros | 2 sem |

**Total +4 sem-equipe** (frente de cobrança: ~19 + 2 variável + 4 = **~25**).
Sem E-COB-7, conjunto com aluguel/ADS volta ao Excel para a receita extra —
ou seja, na prática entra antes do primeiro piloto com exploração de bem
comum, junto de E-COB-3.

```markdown
## Receitas extras e fundos — destinação por assembleia (2026-12-12, decisão do Julio)
Delta sobre a spec de cobrança (anexo 03) e o método variável (anexo 04), sem
módulo novo (M8+M45): receita de exploração de bem comum (aluguel, parqueadero,
ADS/publicidade, antena) e extra de uso de residente/multa destinam por regra
versionada aprovada em assembleia, vigente na data do fato, padrão seguro 100%
fundo de investimento. Quatro fundos singleton (legal de imprevistos intocável
— não recebe desvio de receita nem financia operação, piso sobre presupuesto
bruto —, investimento/melhorias, estabilização da cuota variable,
operacional) + extraordinário por levy, um ledger append-only, causado/
recebido/disponível separados. Lançamento sem fundo de destino é impossível
(NOT NULL + trigger de soma ao centavo). Receita não mascara déficit
(relatório antes/receita/depois, cobertura sem receita) nem baixa cuota fora
de presupuesto aprovado com linha other_income e teto de prudência.
5 tabelas novas + 5 estendidas, 12 contratos novos + 3 estendidos, 14 rotas,
telas administrador/consejo/residente/L1, seed mês aluguel+parqueadero+ADS
$1.950.000 → 70/20/10. E-COB-7a/b, +4 sem-equipe dentro de B1.3, migration
estende F1 + nova F4 na fila viva, regra C TO gestiaph_app.
Gate: produto mais estrito que o art. 35 (receita extra fora do fundo legal)
até revisão jurídica/contábil CO; FE/IVA da exploração é B2.1.
```

## 12. Riscos e gates

| # | Item | Tratamento |
|---|---|---|
| R1 | Art. 35 admite outros ingressos no fundo legal se a assembleia decidir | Produto proíbe desvio (F1) por decisão do Julio; gate jurídico CO pode reabrir como opção com ato — nunca como padrão, e nunca contando para o piso |
| R2 | IVA/FE/retenção na exploração (arrendamento, publicidade) | Valores brutos/imposto/líquido e `taxable` aqui; emissão FE e apuração em B2.1; seed usa líquido com imposto 0 marcado como config, não como regra fiscal |
| R3 | Contraparte inadimplente virar «receita» no papel | Causado ≠ disponível; saque só sobre recebido; cartera de terceiros visível; baixa só com ato |
| R4 | ADS/aluguel de bem comum sem autorização do regulamento/assembleia | Fonte de exploração não ativa sem ato (art. 19 §2º); uso exclusivo sem compensação aprovada idem (art. 23-4) |
| R5 | Dependência operacional de receita volátil (ADS some, cuota explode) | Teto de prudência no `other_income`, alerta de dependência, estabilização como colchão — nunca orçamento sobre receita não contratada |
| D-J | Decisões só do Julio | **Decidido — D24 (Julio, 2026-12-13):** padrão 100% do líquido ao FINV, separado do fundo legal de imprevistos; divisão só com ata de assembleia; operacional só com presupuesto que o justifique. Multa de convivencia (→ FINV `convivencia`) e juros de mora (→ operativo líquido do custo de cobrança) não são receita extra orçável. Nenhuma decisão restante bloqueia E-COB-7a |

---

**Assinatura:** Architect C + Database C + Design Patterns C — delta pronto
para o centro consolidar no anexo 05 e fatiar em PRs por E-COB-7/fatia de
migration, respeitando a fila viva e um dono por arquivo/PR. Nenhum arquivo do
backlog, do clone ou o anexo 05 final foi editado por esta frente.
