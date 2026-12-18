# GestiaPH — Inadimplência (mora en expensas comunes): marco legal colombiano e desenho sensível

**Frente:** Segurança (jurídico/compliance) + FDE (campo CO) — **C assina**
**Data:** 2026-12-12 · **Idioma:** pt-BR, termos legais em es-CO
**Escopo:** prevenção, juros, comunicação de cobrança, acordo, restrições, cobro prejurídico/jurídico, provisão, vulnerabilidade, contestação e reporte a centrais de risco.

> **Aviso de validade:** este documento é desenho de produto ancorado em fontes primárias/oficiais pesquisadas na web em 2026-12-12. **Não é parecer jurídico.** Toda afirmação marcada **[VALIDAR ADVOGADO CO]** exige validação de advogado colombiano de *propiedad horizontal* antes de ser vendida como conformidade, incluída em contrato, ou automatizada como regra dura. Onde a lei é silente e a prática diverge, dizemos isso explicitamente — não inventamos teto, prazo ou permissão.

**Legenda usada em todo o texto:**
- **[LEI]** = norma/jurisprudência com fonte citada.
- **[PRODUTO]** = decisão de desenho do GestiaPH (pode ser mais restritiva que a lei; nunca mais permissiva).
- **[VALIDAR ADVOGADO CO]** = ponto controverso, dependente de *reglamento de propiedad horizontal* (RPH) concreto, ou sem fonte primária fechada.

---

## 0. Resumo executivo — os pontos legais duros

| Tema | Regra dura | Fonte |
|---|---|---|
| Juros de mora | **1,5 × *interés bancario corriente* (IBC)** certificado pela Superintendencia Financiera; assembleia pode fixar **inferior, nunca superior**. Dez/2026: IBC consumo/ordinário **19,51% E.A.** → teto **29,27% E.A. ≈ 2,16% mensal** | Ley 675/2001 art. 30; Res. SFC 1908/2026 |
| Capitalização | **Proibida**: *anatocismo* — juros atrasados não produzem juros. Juros só sobre capital de cada cuota | Código Civil arts. 1617-3ª e 2235 |
| Publicação de morosos | **Permitida só dentro** do edifício/conjunto, enquanto durar a mora, em local **sem trânsito constante de visitantes**; obrigatória na convocatória e na ata. Fora (redes sociais, fachada, grupos abertos) = proibido por desenho e risco habeas data | Ley 675 art. 30 e parágrafo, art. 39 par. 2; C-328/19; SU-509/01 |
| Voto em assembleia | Lei **não** retira voto do moroso (art. 37: todos votam por coeficiente). Restrição só se RPH previr + jurisprudência — **controverso** | Ley 675 art. 37; SU-509/01, T-568/02, T-633/03 vs. leitura imperativa do art. 37 **[VALIDAR]** |
| Serviços essenciais | **Nunca** suspender: acesso à unidade/garagem, *citofonía*, correspondência (recepção), água/luz/gás de rede de terceiro, bens comuns essenciais | SU-509/01; Ley 675 art. 59 (bens não essenciais) |
| Zonas não essenciais | Piscina, salão social, ginásio, quadras: restrição possível **se RPH previr**, proporcional, com devido processo | T-454/98, SU-509/01, T-596/03 |
| Cobrança (Ley 2300) | Só canais **autorizados**; seg–sex **7h–19h**, sáb **8h–15h**, **domingos/feriados proibido**; após contato direto: **1×/dia e 1 canal/semana**; **nunca** referências/terceiros | Ley 2300/2023 arts. 1–4 |
| Título ejecutivo | **Só** o certificado do administrador, sem requisito adicional (+ poder, existência/representação, certificado de juros SFC ou RPH com taxa inferior). Sem conciliação prévia obrigatória | Ley 675 art. 48 |
| Prescrição | Ação executiva **5 anos** por cuota desde exigibilidade; converte-se em ordinária por **+5 anos** (total 10). Não opera de ofício: deve ser alegada | Código Civil arts. 2535–2536 (Ley 791/2002) |
| Centrais de risco | Só com **autorização prévia expressa**, convênio com operador, aviso prévio **20 dias corridos** (2 avisos se ≤15% SMLMV), reporte em até **18 meses** da mora, permanência máx. **4 anos** após pagamento | Ley 1266/2008 arts. 8, 12, 13; Ley 2157/2021 |
| Honorários de cobro | **Sem tarifa legal**. Mercado PH: prejurídico ~**10–15,5%**, jurídico ~**20%** + radicação. Repasse ao devedor só se RPH/lei/costas judiciais sustentarem — não automático | Prática de mercado; CGP costas/agências em derecho **[VALIDAR]** |
| Dados pessoais | Autorização prévia/expressa/informada, finalidade, segurança; consulta **10 dias úteis**, reclamo **15 dias úteis**; multa SIC até **2.000 SMMLV** | Ley 1581/2012 arts. 4, 8–9, 14–15, 23 |

---

## 1. Prevenção: lembrete pré-vencimento, pronto pago, débito automático

### 1.1 [LEI] Base da obrigação
- O proprietário deve contribuir às *expensas comunes necesarias* conforme RPH, **mesmo sem ocupar** a unidade ou sem usar o bem/serviço comum (Ley 675 art. 29 e par. 2). Fonte: texto oficial Ley 675 — https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/ley_0675_2001_pr001.htm
- A *copropiedad* é pessoa jurídica sem fins lucrativos (arts. 32–33); orçamento e cuotas são aprovados pela assembleia (art. 38). O administrador executa, não inventa cuota, desconto ou taxa.
- Solidaridade: comuneros proindiviso respondem solidariamente; na transferência, exige-se *paz y salvo* ou constância da dívida e solidariedade do novo proprietário (art. 29). **[PRODUTO]** No onboarding de unidade, registrar titular, comuneros, arrendatário/tenedor (quem paga na prática ≠ quem responde legalmente) e canal autorizado — sem confundir os papéis na cobrança.

### 1.2 [LEI + PRODUTO] Lembrete pré-vencimento
- **[LEI]** Lembrete **antes** do vencimento, sobre cuota ainda não vencida, não é *gestión de cobranza* de dívida vencida no sentido estrito da Ley 2300 — mas a fronteira é fina: se a mensagem cobra saldo vencido, vira cobrança e cai nos horários/canais da §3. **[VALIDAR ADVOGADO CO]** a classificação de lembrete misto (cuota atual + saldo anterior).
- **[PRODUTO]** Desenho conservador: tratar **toda** mensagem financeira proativa como sujeita a Ley 2300 + Ley 1581 (canal autorizado, horário 7–19/8–15, sem domingo/feriado), mesmo pré-vencimento. Cadência sugerida: T-5 (cuenta de cobro disponível), T-1 (vence amanhã), D+1 (vencida, sem tom sancionatório), depois régua da §3. Um contato/dia no máximo; deduplicar canais.
- Conteúdo mínimo: identificação da copropiedad, período, vencimento, link autenticado para detalhe. **Sem valor em canal inseguro** (ver WhatsApp Baileys, §3.4) por desenho, não por exigência literal da Ley 2300.

### 1.3 [LEI] Desconto por *pronto pago*
- **[LEI]** Ley 675 **não regula expressamente** desconto por pronto pago: não ordena nem proíbe. Quem cria é a **assembleia** (art. 38, maioria simples salvo RPH exigir outra; não está nas maiorias qualificadas de 70% do art. 46), registrado em ata/RPH, com orçamento que financie o desconto. Conceitos CTCP/Minvivienda citados na literatura admitem quando nasce de decisão válida da assembleia, não do administrador sozinho. Fontes secundárias: https://bellium.com.co/descuento-por-pronto-pago-en-propiedad-horizontal.html ; https://www.eltiempo.com/economia/finanzas-personales/los-arreglos-en-los-parqueaderos-grietas-en-los-apartamentos-y-el-pronto-pago-en-las-cuotas-de-administracion-3490306
- **[LEI] Armadilha:** "desconto" invertido vira recargo de mora disfarçado. Se quem paga depois paga X% a mais sobre a cuota base, esse X% funciona como juros de mora e está sujeito ao teto do art. 30 (§2). Desconto típico de mercado: 5–10% (sem teto legal expresso), mas abusivo se desfinancia o orçamento ou pune desproporcionalmente. **[VALIDAR]** percentual concreto vs. orçamento.
- **[PRODUTO]** Modelar pronto pago como regra da assembleia versionada (percentual, janela de dias, aplica a ordinária/extraordinária?, exige estar *al día* em saldos anteriores?), nunca como toggle do administrador. Mostrar na cuenta: cuota cheia, desconto, valor com desconto, data-limite. Se perder a janela, volta à cuota cheia + juros só após vencimento — sem "multa por perder desconto".

### 1.4 [LEI + PRODUTO] Débito automático / *débito automático, PSE, tarjeta*
- **[LEI]** Não há norma PH que imponha ou proíba débito automático. Vale o regime geral: autorização prévia expressa do titular da conta/cartão, revogável, com dados sob Ley 1581; o GestiaPH **não** deve armazenar PAN/CVV — usar provedor de pagamentos (tokenização). Falha de débito não gera mora automática sem vencimento e sem aviso: juros correm do retardo (§2), mas cobrar juros por falha do banco/provedor é risco de consumidor/tutela. **[VALIDAR]** cláusulas de autorização e estorno com o provedor escolhido.
- **[PRODUTO]** Opt-in separado (não embutido no aceite do RPH), valor = cuota do mês (não saldo histórico sem autorização específica), pré-aviso T-3 com valor e data, retry limitado (ex.: 1 retry em 3 dias úteis), pausa fácil no app, recibo imediato. Nunca debitar acordo parcelado + cuota corrente em cobrança duplicada sem mostrar os dois conceitos.

---

## 2. Juros de mora: teto exato, desde quando, capitalização

### 2.1 [LEI] Fórmula e teto
Texto do art. 30, Ley 675/2001:

> "El retardo en el cumplimiento del pago de expensas causará intereses de mora, equivalentes a **una y media veces el interés bancario corriente, certificado por la Superintendencia Bancaria** [hoje Financiera], sin perjuicio de que la asamblea general, con quórum que señale el reglamento de propiedad horizontal, establezca un interés inferior."

Fonte oficial: https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/ley_0675_2001_pr001.htm · Constitucionalidade: Sentencia C-153/04 — http://www.secretariasenado.gov.co/senado/basedoc/c-153_2004.html (taxa é supletiva/teto; coincide com usura e com art. 884 Código de Comercio).

**Fórmula operacional:**
```
teto_EA(mês) = 1,5 × IBC_consumo_y_ordinario_EA(mês)   [certificado mensalmente pela SFC]
taxa_mensal  = (1 + teto_EA)^(1/12) − 1                [NUNCA teto_EA/12]
juros_cuota  = capital_cuota × taxa_mensal × (dias_mora/30)   [ou pro-rata diária equivalente, documentada]
```
- **[LEI]** Modalidade: Ley 675 não distingue modalidade de crédito; prática consolidada usa **crédito de consumo y ordinario**. **[VALIDAR ADVOGADO CO]** se algum RPH/assembleia fixou referência distinta.
- **Número cru vigente na data deste documento (dez/2026):** Resolución SFC 1908 de 30/11/2026 — IBC consumo/ordinário **19,51% E.A.** (1–31 dez/2026); teto/usura **29,27% E.A.**; mensal equivalente **≈2,16%**. Nov/2026: IBC 18,89% → teto 28,34% (≈2,10% mensal). Out/2026: 19,06% → 28,59% (≈2,12%). Fonte oficial SFC: https://www.superfinanciera.gov.co/publicaciones/10116342/superfinanciera-certifica-el-interes-bancario-corriente/
- **[PRODUTO]** Tabela de taxas versionada por mês com fonte (nº resolução, vigência, URL), importada/revisada mensalmente — **nunca taxa fixa digitada** pelo administrador. Se assembleia fixou taxa inferior, guardar ata, quórum e vigência; sistema aplica `min(taxa_assembleia, teto_legal_do_mês)`. Alerta se taxa configurada > teto: bloquear liquidação.
- Cobrar acima do teto: excesso inexigível/devolvível; discussão penal de usura (Código Penal art. 305) recai sobre pessoa natural que atua por outro — não transformar em ameaça de cobrança. Fonte secundária: https://www.gerencie.com/intereses-moratorios-en-la-propiedad-horizontal.html **[VALIDAR]** exposição concreta.

### 2.2 [LEI] Desde quando correm
- Do **retardo**: dia seguinte ao vencimento fixado em RPH/assembleia/cuenta de cobro. Se RPH não fixa prazo, a literatura/conceitos exigem constituição em mora prévia do devedor antes dos juros. Fonte: conceito DADEP citando art. 30 — https://dadep.gov.co:443/sites/default/files/marco-legal/2022-11/005-concepto-pago-de-administracion-oegr-final.pdf **[VALIDAR]** RPH sem data de vencimento.
- Aplica a ordinárias **e** extraordinárias (ambas *expensas*). Multas por obrigações não pecuniárias **não** são expensas: só geram essa taxa se RPH previr expressamente; sem previsão, discussão de juros legais civis de 6% anual (Código Civil art. 1617). **[VALIDAR]** — não aplicar 1,5×IBC a multa por padrão no produto.
- **[PRODUTO]** Cada cuota é obrigação autônoma com vencimento, capital e juros próprios (importa para prescrição §6 e imputação de pagamentos). Imputação padrão documentada e visível: salvo acordo/RPH diverso, pagamento parcial imputa primeiro a juros vencidos mais antigos, depois capital mais antigo — **[VALIDAR]** regra de imputação (Código Civil arts. 1653 ss.) vs. prática da copropiedad; o essencial é não imputar de forma oculta que infle juros futuros.

### 2.3 [LEI] Capitalização proibida (*anatocismo*)
- Código Civil art. 2235: "Se prohíbe estipular intereses de intereses"; art. 1617-3ª: "Los intereses atrasados no producen interés". Fontes: https://www.corteconstitucional.gov.co/relatoria/2007/C-112-07.htm ; conceito CRA 47161/2022 — https://normas.cra.gov.co/gestor/docs/concepto_cra_0047161_2022.htm
- Exceções mercantis (Código de Comercio art. 886: demanda judicial ou acordo posterior com juros vencidos ≥1 ano) **não** são a regra da cuota PH civil. **[VALIDAR]** qualquer "refinanciamento" que capitalize juros em novo capital no acordo (§4) — desenho padrão: **não capitalizar**.
- **[PRODUTO]** Motor de liquidação: juros sempre sobre capital original de cada cuota, nunca sobre juros acumulados, honorários ou multas. Teste automatizado anti-anatocismo + memória de cálculo exportável (cuota, vencimento, dias, IBC do mês, teto, taxa aplicada). Erro clássico a bloquear: dividir E.A. por 12.

---

## 3. Comunicação de cobrança

### 3.1 [LEI] Ley 2300/2023 — "dejen de fregar"
Vigente desde 10/10/2023 (Diario Oficial 52.452). Aplica a entidades vigiadas pela SFC **e a todas as pessoas naturais/jurídicas que façam gestão de cobrança direta, por terceiros ou por cessão** (art. 1 e parágrafo). Copropiedad/administradora cobrando expensas está, por desenho, dentro do perímetro. **[VALIDAR ADVOGADO CO]** tese contrária (relação não-consumerista PH) — não apostar o produto nela.
Texto oficial: http://www.secretariasenado.gov.co/senado/basedoc/ley_2300_2023.html · https://gestornormativo.creg.gov.co/gestor/entorno/docs/ley_2300_2023.htm

Regras duras:
1. **Canais autorizados (art. 2):** só contactar pelos canais que o consumidor **autorizar**, previamente informados/socializados para escolha. Sem autorização registrada = sem canal.
2. **Horários (art. 3):** seg–sex **7:00–19:00**, sáb **8:00–15:00**, **domingos e feriados: nenhum contato**. Horário diverso só por manifestação expressa em instrumento **distinto** do contrato/RPH e posterior a ele.
3. **Periodicidade (art. 3):** estabelecido contato direto, não contactar por **vários canais na mesma semana** nem **mais de 1 vez no mesmo dia**. Interpretação operacional conservadora **[PRODUTO]**: 1 tentativa de cobrança/dia, 1 canal/semana por devedor, contando e-mail/SMS/WhatsApp/ligação/carta digital; resposta do devedor não conta como nova cobrança, mas não autoriza rajada.
4. **Terceiros (art. 4):** **em nenhum caso** contactar referências pessoais ou de outra índole. **[PRODUTO]** Extensão obrigatória: nunca vizinhos, porteiro como recadeiro de dívida, empregador, familiares não co-devedores, grupo de WhatsApp do conjunto. Co-proprietário solidário e fiador/garante formal são devedores, não "referência" — registrar o título antes de contactar.
5. **Tom (art. 3):** respeitoso, sem afetar intimidade pessoal/familiar. Ameaça de embargo/reporte/suspensão que a copropiedad não pode cumprir é prática abusiva e risco SIC/tutela.

**[PRODUTO] Motor de régua com travas, não templates livres:**
- Calendário CO de feriados + fuso America/Bogota; fila que **segura** envio fora de janela (não envia às 19:01 "porque foi agendado às 18:59" — vale a entrega).
- Ledger de contatos por devedor (canal, timestamp, template, operador/agente, resultado) auditável; deduplicação entre administradora, advogado prejurídico e GestiaPH — o limite é por devedor, não por remetente. Contrato com terceiro de cobrança deve impor o mesmo ledger.
- Opt-out de canal = revogação imediata daquele canal; manter ao menos canal formal para notificação legal (endereço registrado) sem transformar em cobrança diária.

### 3.2 [LEI] Ley 1581/2012 — habeas data do devedor
- Princípios (art. 4): legalidade, finalidade, liberdade (consentimento prévio/expresso/informado), veracidade, transparência, acesso/circulação restrita, segurança, confidencialidade. Autorização prévia e informada por meio consultável depois (art. 9), salvo exceções legais (art. 10). Direitos do titular (art. 8): conhecer, atualizar, retificar, prova de autorização, revogar/suprimir quando cabível.
- Prazos: consulta **10 dias úteis** (art. 14), reclamo **15 dias úteis** (art. 15), prorrogáveis nos termos da lei. Vigilância SIC; sanções até **2.000 SMMLV**, suspensão e fechamento (art. 23). Texto: https://relatoria.colombiacompra.gov.co/normativa/ley-1581-de-2012/?print=pdf
- Papéis: copropiedad = *Responsable del Tratamiento*; administradora/GestiaPH/advogado de cobrança = *Encargado* (ou responsável conjunto conforme contrato — **[VALIDAR]**). Exige política de tratamento, aviso de privacidade, contrato de transmissão, registro de autorizações, segurança e reporte de incidentes à SIC.
- **[PRODUTO]** Minimização: tela de cobrança mostra só o necessário; exportação de cartera com log e marca d'água; proibido baixar lista de morosos para celular pessoal; retenção definida (cartera prescrita/castigada não vira dossiê eterno — ver §7). Dado de saúde/desemprego (§8) é sensível: consentimento reforçado, acesso restrito, nunca em lista/ata detalhada.

### 3.3 [LEI] Exposição pública / lista de morosos — permitida dentro, proibida fora
Corrigir o mito nos dois sentidos:
- **[LEI] Permitido/obrigatório dentro:** art. 30 — enquanto subsistir o descumprimento, a situação **pode ser publicada no edifício/conjunto**, só em lugares **sem trânsito constante de visitantes**, garantindo conhecimento dos copropietários (parágrafo). Ata da assembleia **inclui** proprietários em mora (art. 30). Convocatória **contém relação** dos que devem expensas (art. 39 par. 2).
- **[LEI] Jurisprudência:** SU-509/01 e C-328/19 declararam que publicar lista interna, por diretriz da assembleia, não viola por si intimidade/bom nome/habeas data: mora é fato certo, dado semiprivado, de interesse da comunidade que financia os bens comuns. C-328/19: https://www.corteconstitucional.gov.co/relatoria/2019/c-328-19.htm
- **[LEI/PRODUTO] Limites:** todos os morosos (não só o maior, sem perseguição seletiva), dado mínimo (unidade, proprietário, valor e corte — sem documento, telefone, motivo pessoal), retirar/atualizar ao pagar ou firmar acordo vigente, nunca fachada/portaria aberta a visitantes, redes sociais, grupos de mensageria, site público ou "muro da vergonha" digital indexável. Informação sensível/personalíssima nunca.
- **[PRODUTO] Decisão sensível:** o GestiaPH **não** oferece lista pública nem ranking de morosos. Oferece: (a) relação para convocatória/ata (obrigatória, acesso autenticado de copropietários), (b) publicação interna opcional **desligada por padrão**, ativável só com registro da decisão da assembleia/RPH e aviso prévio ao devedor com janela de retificação (boa prática derivada de C-328/19, mesmo quando não exigida literalmente). **[VALIDAR]** se assembleia pode dispensar publicação do art. 30 ("podrá" = faculdade).

### 3.4 [PRODUTO — decisão D6] WhatsApp via Baileys (biblioteca não oficial)
Decisão do Julio (D6): sem WhatsApp oficial; Baileys com número da administradora, opt-in, ritmo conservador, fallback e abstração de canal no M74. Desenho sensível para cobrança:
- **[LEI]** WhatsApp é canal como outro: exige autorização Ley 2300 + Ley 1581 específica para esse número/canal; horários e periodicidade idênticos. Termos do WhatsApp/Meta proíbem automação não oficial — risco de ban do número é contratual/operacional, assumido em D6, **não** transfere risco legal de cobrança ao devedor.
- **[PRODUTO] Travas obrigatórias:**
  1. Opt-in granular ("aceito lembretes e cobrança por WhatsApp neste número"), revogável por "SALIR"/app; sem opt-in, sem mensagem — nem "só um aviso".
  2. Número da administradora/copropiedad identificado, nunca número pessoal de funcionário; conversa 1:1, nunca grupo, lista de transmissão com devedores visíveis, status ou catálogo com dívida.
  3. **Sem valor, saldo, documento, PDF de estado de cuenta ou dado sensível na mensagem.** Modelo: identificação + "tiene una comunicación de [copropiedad]; consúltela en [link autenticado] o en administración". Detalhe só atrás de autenticação.
  4. Janela Ley 2300 + 1/dia + 1 canal/semana contando WhatsApp; ritmo humano, sem rajada para dezenas de devedores no mesmo minuto (ban + aparência de spam).
  5. Fallback e-mail/carta quando banido/sem opt-in; ledger único (§3.1) para não duplicar contato por outro canal na mesma semana.
  6. Não usar Baileys para notificação formal com efeito jurídico (requerimento que interrompe prescrição, aviso Ley 1266, citação) sem prova de entrega/leitura validada. **[VALIDAR ADVOGADO CO]** valor probatório de captura de WhatsApp não oficial.
- Vender como "WhatsApp oficial" ou prometer entrega é proibido comercialmente: transparência D6 no contrato.

---

## 4. Acordo / parcelamento (*acuerdo de pago*)

### 4.1 [LEI] Quem aprova
- **[LEI]** Ley 675 não regula acordo de pago em detalhe. Competência deriva de RPH + funções: administrador representa legalmente e cobra (arts. 50–51, incluindo levar cartera à assembleia); conselho orienta/fiscaliza; assembleia decide política geral, condonação e orçamento (art. 38). Condonar capital/juros sem competência = disposição de patrimônio comum sem autorização.
- **[PRODUTO] Matriz de alçadas sugerida (configurável por RPH/ata):** administrador: parcelar até X cuotas sem condonar; conselho: prazo maior, redução de juros até piso da assembleia; assembleia: condonação de capital/juros, prazo excepcional, castigo (§7). Registrar fundamento (ata/RPH) em cada acordo. **[VALIDAR]** alçadas contra RPH concreto antes de ativar.

### 4.2 [LEI + PRODUTO] Efeitos e desenho
- Acordo escrito/eletrônico assinado: reconhecimento discriminado da dívida (capital por cuota, juros até a data, honorários se houver), número/valor/vencimento das parcelas, imputação, taxa durante o acordo (suspender, reduzir ou manter juros sobre saldo — explícito), cuota corrente **separada** (acordo não congela expensas futuras), cláusula de descumprimento, canais autorizados.
- **[LEI]** Reconhecimento da dívida e acordo podem **interromper prescrição** (§6) e, se celebrado em conciliação, prestar mérito ejecutivo próprio. Acordo privado bem redigido vale como título/contrato conforme conteúdo. **[VALIDAR]** forma (conciliación ante centro autorizado vs. documento privado) por valor/risco.
- Enquanto acordo **vigente e cumprido**: **[PRODUTO]** pausar régua de cobrança agressiva, publicação interna e restrições não essenciais; não reportar como mora nova a centrais pelo saldo acordado (§10); manter lembrete de parcela na janela legal. Juros: se acordo silencia, não presumir condonação nem capitalização.
- **Descumprimento:** vencimento antecipado do saldo só se pactuado; retomar cobrança/processo pelo saldo, com juros recalculados sem anatocismo; pagamentos feitos não se perdem. **[PRODUTO]** Carência curta e aviso antes de declarar descumprido (ex.: 5 dias corridos, 1 contato na janela), especialmente §8. Segundo acordo após descumprimento exige alçada superior.

---

## 5. Restrições permitidas e proibidas

### 5.1 [LEI] Pode (com RPH, proporcionalidade e devido processo)
- Restringir **bens/serviços comuns não essenciais**: piscina/zonas úmidas, salão social, ginásio, quadras, salão de jogos, reserva de espaços, parqueadero de visitantes. Base: jurisprudência T-454/98, SU-509/01, T-596/03; art. 59 prevê restrição de uso de bens comuns não essenciais como sanção por obrigações não pecuniárias — extensão à mora pecuniária depende de RPH e jurisprudência. **[VALIDAR]** cláusula concreta.
- Publicar internamente e listar em convocatória/ata (§3.3). Cobrar juros (§2), acordo (§4), prejurídico/jurídico (§6), negar *paz y salvo* (é constância de dívida, não sanção discricionária — emitir estado de cuenta verdadeiro sempre).
- Exigir retirada de correspondência na portaria (SU-509/01) — sem reter.

### 5.2 [LEI] Nunca pode
- **Acesso à unidade e ao conjunto**, incluindo obstaculizar garagem/parqueadero privado: risco a vida/segurança e livre locomoção (SU-509/01). Trocar fechadura, bloquear tag de acesso pedestre/veicular essencial, impedir entrada de morador/visita essencial = proibido. **[PRODUTO]** Integração com controle de acesso **nunca** recebe flag de mora para bloquear acesso essencial.
- ***Citofonía*:** elemento de necessidades vitais (avisos urgentes, segurança de crianças/idosos) — suspensão proibida independentemente da distância à portaria (SU-509/01, replanteando T-630/97).
- **Correspondência:** impedir recepção proibido; só organizar entrega.
- **Serviços públicos essenciais** prestados por terceiro (água, energia, gás de rede matriz): copropiedad não é prestadora nem pode cortar como pressão. Distribuição interna de gás/água pela copropiedad é zona cinzenta histórica (SU-509/01 admitiu hipóteses) — **[PRODUTO] proibido por desenho** cortar água/luz/gás essencial por mora, mesmo interno, sem parecer específico e alternativa vital. **[VALIDAR ADVOGADO CO]** antes de qualquer exceção.
- Bens comuns **essenciais** (estrutura, circulação, segurança, portaria, elevador quando essencial à acessibilidade — **[VALIDAR]** caso concreto: idoso/deficiência em andar alto), serviços de emergência, coleta de lixo quando afeta salubridade.
- Sanção sem devido processo: requerimento escrito, oportunidade de defesa e órgão competente (conselho/assembleia conforme RPH, arts. 58–60 para sanções). Restrição automática por algoritmo sem decisão humana registrada = proibido no produto.

### 5.3 [LEI] Voto em assembleia — ponto controverso
- Art. 37: todos os proprietários participam e votam, voto = coeficiente. Lei não diz "moroso não vota"; consequências legais da mora são juros, lista, convocatória/ata e executivo (arts. 30, 39, 48).
- Jurisprudência citada na prática (SU-509/01, T-568/02, T-633/03): voto não é direito fundamental, é legal, e RPH poderia restringi-lo ao moroso. Leitura oposta: cláusula contrária a norma imperativa entende-se não escrita (art. 5 par. 1) e restringir convida impugnação da assembleia (art. 49, prazo de 2 meses — **[VALIDAR]**).
- **[PRODUTO] Padrão seguro: moroso vota**, salvo RPH expresso + parecer registrado no tenant; sistema mostra alerta, não bloqueia voto sozinho. Nunca impedir **assistência/deliberação** mesmo quando voto restringido por RPH validado. Quórum (art. 45) calculado por coeficientes representados conforme regra validada — documentar no ata o fundamento aplicado.

---

## 6. Cobro prejurídico e jurídico

### 6.1 [LEI] Prejurídico
- Não é requisito legal para demandar (art. 48: ação executiva não supeditada a mecanismos de solução de conflitos; conciliação prévia não exigida — Ley 2220/2022 art. 68 excepciona executivo, **[VALIDAR]**). É boa prática e prova de gestão: liquidação, requerimento escrito, oferta de acordo, aviso de consequências reais.
- Requerimento escrito do credor pode **interromper prescrição** (Código Civil art. 2539, modificado Ley 791/2002 — **[VALIDAR]** forma/notificação idônea). **[PRODUTO]** Guardar prova de envio/recebimento; WhatsApp Baileys sozinho não basta (§3.4).
- Terceiro de cobrança/advogado fica sujeito a Ley 2300 + Ley 1581 (§3); contrato proíbe contato a terceiros, ameaça ilegal e honorário cobrado direto do devedor sem base.

### 6.2 [LEI] Título ejecutivo e processo ejecutivo
- **Art. 48 Ley 675:** anexos exigíveis só: poder, certificado de existência/representação (demandante e demandada se pessoa jurídica), **título ejecutivo = somente certificado expedido pelo administrador sem requisito adicional**, e cópia do certificado de juros SFC ou parte do RPH que autorize juros inferior. Fonte oficial §0. Constitucionalidade discutida em C-929/07 (inibição) — http://www.secretariasenado.gov.co/senado/basedoc/c-929_2007.html
- **[PRODUTO]** Certificado gerado com discriminação por cuota (período, capital, vencimento, juros, pagamentos, saldo), assinatura do representante legal, suporte de atas que aprovaram cuotas/extraordinárias arquivado (mesmo que art. 48 não exija anexar, o devedor pode excepcionar e o juiz pedir esclarecimento). Certificado falso/inflado = responsabilidade do administrador.
- Processo: *proceso ejecutivo* CGP (Ley 1564/2012) arts. 422 ss. (obrigação clara, expressa, exigível), mandamiento de pago, notificação, exceções de mérito (pagamento, prescrição, acordo, erro de liquidação), sentença de seguir execução, liquidação do crédito e costas. Competência por quantia/domicílio — **[VALIDAR]** com advogado do caso; produto não promete prazo judicial.
- **Medidas cautelares:** embargo e secuestro (CGP arts. 599, 593, 595): imóvel (inscrição ORIP, fora de comércio), veículo, contas, salário (1/5 do excedente do SMLMV em regra geral), com limite de valor (em regra até dobro do crédito+juros+costas, art. 599) e bens inembargáveis (art. 594: SMLMV, monto inembargável de poupança certificado anualmente pela SFC, *patrimonio de familia inembargable* / *afectación a vivienda familiar* salvo exceções de financiamento). Caução para levantar: valor da execução + 50% (art. 602). Remate só após avalúo e trâmite — nunca ameaçar "remate em X dias" no prejurídico.
- Insolvência de pessoa natural (Ley 1564 arts. 531 ss.) pode suspender execução — **[PRODUTO]** flag de insolvência/acordo de reorganização pausa cobrança e exige revisão jurídica.

### 6.3 [LEI] Custos e honorários — quem paga
- **Sem tarifa legal** para cobro prejurídico/jurídico PH; honorário é pactuado entre copropiedad e advogado/empresa. Mercado observado (fontes comerciais, não norma): prejurídico **10%** sobre gerido ou **15,5%** sobre recuperado; jurídico **20%** sobre recuperado + ~COP 150.000 de radicação; outra oferta: 10% prejurídico / 20% jurídico sobre recuperado. Fontes: https://www.sgb-abogados.com.co/ ; https://vindicar.com.co/cuanto-cobra-una-empresa-de-cobro-de-cartera/ Cuota litis não pode superar o que recebe o cliente (teto prático 50% — **[VALIDAR]** norma ética aplicável).
- **Repasse ao devedor:** não automático. Só (a) se RPH válido previr gastos de cobrança a cargo do moroso, (b) se acordo assinado aceitar, ou (c) via **costas/agencias en derecho** fixadas pelo juiz no executivo (CGP arts. 361 ss., tarifas do Consejo Superior de la Judicatura — valor judicial ≠ % contratado). Cobrar % prejurídico do devedor sem base = risco de cobrança indevida/tutela/SIC.
- **[PRODUTO]** Separar três bolsos visíveis: dívida (capital+juros), honorário contratado (custo da copropiedad), valor repassável ao devedor (com fundamento linkado). Nunca somar honorário ao capital para gerar juros.

### 6.4 [LEI] Prescrição
- Código Civil art. 2536 (Ley 791/2002 art. 8): ação executiva **5 anos**, ordinária **10**; executiva converte-se em ordinária por +5. Conta desde exigibilidade de cada cuota (art. 2535) — **cuota a cuota**, juros seguem a sorte do capital. Jurisprudência de juzgados PH aplica 5 anos ao executivo com certificado art. 48. Fontes: https://www.gerencie.com/prescripcion-de-las-cuotas-de-administracion.html ; sentença Rama Judicial — https://www.ramajudicial.gov.co/documents/35837702/111284280/2019-01334+SentenciaEjecutivoCuotasAdministracion.pdf/b1793cfd-08f0-452e-a3fe-9cdde2292e93
- Interrupção: demanda com notificação tempestiva (CGP art. 94: efeito desde apresentação se mandamiento notificado dentro de 1 ano da notificação ao demandante), requerimento escrito do credor, reconhecimento/acordo do devedor (arts. 2539–2541 CC — **[VALIDAR]** cada ato). Interrompida, recomeça contagem.
- Prescrição deve ser **alegada** pelo devedor; juiz não a declara de ofício em regra. **[PRODUTO]** Mesmo assim: semáforo por cuota (verde <4 anos, âmbar 4–5, vermelho >5 executivo / >10 total), fila de decisão antes de prescrever, e **proibido** cobrar como executiva cuota prescrita conhecida sem revisão jurídica — ética de produto acima do "se não alegar, paga".

---

## 7. Provisão contábil, castigo e cessão de cartera

### 7.1 [LEI] Deterioro/provisão (NIIF)
- Copropiedades classificam-se em geral no **Grupo 3** (microentidades) ou Grupo 2 conforme tamanho — marco do Decreto 2420/2015 (Ley 1314/2009). **[VALIDAR CONTADOR CO]** grupo de cada tenant; produto não fixa grupo.
- Grupo 2 (NIIF para PYMES seção 11): deteriorar quando há **evidência objetiva** de perda; castigo quando incobrável/sem expectativa razoável, baixando ativo contra deterioro. CTCP Conceito 0169/2025: https://cijuf.org.co/normatividad/concepto/2025/concepto-0169.html ; Conceito 60/2025 (castigo 100% provisionado sem perda adicional): https://accounter.co/normatividad/tratamiento-del-castigo-de-cartera-ctcp-concepto-60-de-2025
- PH Grupo 3: CTCP Conceito 0153/2025 trata cartera >360 dias, cobro jurídico e acordos descumpridos como evidência objetiva que exige estimar deterioro e apresentar valor líquido recuperável, sem sobreestimar ativo/patrimônio; fundo de imprevistos (art. 35, ≥1% do orçamento) é ativo restrito/reserva, não gasto nem cobertura automática de cartera. https://cijuf.org.co/normatividad/concepto/2025/concepto-0153.html
- Fiscal ≠ contábil: Estatuto Tributario arts. 145–146 (dedução deterioro: individual até 33%/ano se >1 ano e requisitos; geral 5/10/15% por antiguidade) — relevância limitada para PH sem fins lucrativos/Régimen Tributario Especial. **[VALIDAR]** DIAN/contador; não vender benefício fiscal.
- **[PRODUTO]** Política de deterioro configurável por faixas de antiguidade + fatores qualitativos (acordo cumprido, processo com embargo, insolvência, prescrição), aprovada por assembleia/contador, com memória. Juros de mora de cartera duvidosa: avaliar não reconhecer receita sem recuperabilidade (contas de ordem/controle) — decisão contábil registrada, sem apagar direito de cobrança.

### 7.2 [LEI + PRODUTO] Castigo / write-off
- Castigo contábil ≠ condonação jurídica. Baixar do balanço não extingue dívida salvo decisão expressa competente de condonar/transigir. **[PRODUTO]** Estados separados: `deteriorada`, `castigada_contablemente`, `condonada`, `prescrita`, `cedida` — nunca deletar histórico.
- Quem aprova: assembleia (política e castigos relevantes) com conceito de contador/revisor fiscal e gestão de cobro documentada. Castigar para "limpar" antes de assembleia sem gestão = maquillagem.

### 7.3 [LEI] Venda/cessão de cartera a terceiros
- **[LEI]** Cessão de créditos é figura civil geral (Código Civil arts. 1959–1972): cedente transfere direitos, entrega título, notifica devedor para eficácia contra ele/terceiros. Factoring (Decreto 2669/2012) é compra onerosa de direitos creditícios certos por factor (pessoa jurídica registrada; vigilância Supersociedades se atividade exclusiva) — conceito Supersociedades 220-088384 discute factoring com copropietários sem fechar permissão genérica para PH vender cartera vencida. https://www.arielapp.co/es/biblioteca/documento/ss-oficio-220-088384-1dbf664f
- **Riscos PH específicos:** (1) título art. 48 é certificado do administrador da copropiedad — cessionário pode não herdar a via executiva privilegiada igual; (2) assembleia deve autorizar dispor de ativo comum, com preço/desconto justificado (vender a 20% do valor sem avaliação = dano patrimonial); (3) transferência de dados pessoais ao comprador exige base Ley 1581/1266 e contrato; (4) comprador fica sujeito a Ley 2300; (5) devedor conserva exceções (prescrição, pagamento, erro) contra cessionário; (6) reputação/convivência: terceiro agressivo dentro do conjunto.
- **[PRODUTO] Não oferecer marketplace de venda de cartera PH na v1.** Permitir registrar cessão aprovada externamente com checklist jurídico. **[VALIDAR ADVOGADO CO + CONTADOR]** qualquer cessão, factoring de cuotas futuras ("pronto pago via factor") ou garantia sobre cartera.

---

## 8. Vulnerabilidade / hardship

### 8.1 [LEI] O que a lei exige vs. boa prática
- **[LEI]** Não há regime PH geral que exonere cuota por desemprego, doença ou idade. Tutela não ordena pagamento nem exoneração de cuotas; conflito econômico vai ao juiz civil (SU-509/01). Proteção constitucional aparece como **limite de meios** (não cortar essencial, dignidade, mínimo vital) e proteção reforçada de sujeitos especiais (idoso, deficiência, criança) na ponderação — não como perdão automático.
- Exceções históricas temporárias (ex.: Decreto 579/2020 pandemia: pagar sem juros em janela definida) não são regra vigente. Insolvência de pessoa natural e acordos são as vias formais de alívio.
- **[VALIDAR]** normas locais/estrato, subsídios, adulto mayor em risco e deveres de reporte social aplicáveis ao município do conjunto.

### 8.2 [PRODUTO] Desenho sensível (boa prática, vendável como humanidade — não como obrigação legal)
- Canal discreto de hardship no app/administração, sem exposição em ata/lista com motivo. Triagem humana (não algoritmo negando), documentos mínimos e sensíveis com acesso restrito (§3.2).
- Menu aprovado por política da assembleia: parcelamento longo, carência de capital com juros reduzidos/suspensos dentro da competência, pagamento parcial programado, pausa de restrições/publicação enquanto cumprir plano, encaminhamento a conciliação/insolvência/assistência social quando couber.
- Nunca exigir prova humilhante, visita domiciliar de cobrança, ou revelar doença/desemprego a conselho inteiro/vizinhos. Decisão registrada por código (`acuerdo_hardship_aprobado`), motivo detalhado fora do relatório geral.
- Métrica de sucesso: recuperação sustentável e permanência, não só dias de mora. Alerta de reincidência por choque de renda ≠ "mal pagador" no rótulo do sistema — linguagem neutra em toda UI (`en mora`, `acuerdo vigente`, nunca `moroso` como identidade).

---

## 9. Contestação da dívida pelo residente

### 9.1 [LEI]
- Devedor pode controverter liquidação, pagamentos não aplicados, cuota extraordinária não aprovada, juros acima do teto, prescrição. Vias: petição/reclamo à administração (responder — administrador deve resolver petições de copropietários, jurisprudência SU-509/01), reclamo habeas data (Ley 1581: 15 dias úteis), impugnação de decisão de assembleia (art. 49), exceções no executivo, tutela só se direito fundamental ameaçado (não para discutir valor).
- **[LEI]** Contestação, por si, **não suspende** automaticamente exigibilidade/juros nem processo, salvo acordo, medida judicial ou regra específica (ex.: reporte a centrais com reclamo em curso, §10). **[VALIDAR]** efeito de reclamo formal sobre publicação interna.
- Erro confirmado: corrigir liquidação, estornar juros/honorários indevidos, retirar de lista/convocatória futura, retificar reporte a central, devolver ou compensar pagamento a maior. Erro de dado pessoal: retificação Ley 1581.

### 9.2 [PRODUTO]
- Botão "Controvertir estado de cuenta" com protocolo, anexo de comprovante, SLA interno (ex.: 5 dias úteis primeira resposta, sem prometer prazo legal que não existe), estado `en revisión`.
- Durante revisão de boa-fé com prova prima facie: **pausar** publicação interna nova, restrições não essenciais e reporte a central sobre o valor controvertido; manter cuota corrente separada. Decisão fundamentada com memória de cálculo refeita; se improcedente, retomar régua sem punição por ter contestado (sem honorário de "reclamo infundado").
- Trilha completa: quem liquidou, quem corrigiu, antes/depois. Correção em lote quando erro sistêmico (taxa errada) — recalcular todos, não só quem reclamou.

---

## 10. Reporte a centrais de risco (*centrales de riesgo*)

### 10.1 [LEI] Pode a copropiedad reportar?
Sim **em tese**, como *fuente de información*, mas só cumprindo Ley 1266/2008 (habeas data financeiro) modificada por Ley 2157/2021 — na prática, maioria das PH **não cumpre** os pré-requisitos e reporta ilegalmente. Requisitos cumulativos:
1. **Autorização prévia, expressa e informada** do titular para consulta/reporte (art. 8 Ley 1266; art. 9 Ley 1581), conservável e provável. RPH/assembleia sozinhos não substituem autorização individual — **[VALIDAR ADVOGADO CO]** tese de autorização estatutária; produto exige autorização individual.
2. **Convênio/contrato com operador** (DataCrédito Experian, TransUnion etc.) e qualidade de fonte, atualização mensal, segurança.
3. **Comunicação prévia** ao último endereço físico/eletrônico registrado para pagar ou controvertir valor/exigibilidade; reporte só **20 dias corridos** após envio (art. 12). Se obrigação ≤**15% SMLMV**: **2 comunicações** em dias diferentes, 20 dias da última (art. 13 par. 2, Ley 2157).
4. Reportar negativo em até **18 meses** da constituição em mora (art. 8-11); permanência: dobro do tempo de mora, **máximo 4 anos** desde pagamento/extinção (Ley 2157 art. 3). Retirar/corrigir se aviso falhou, dívida paga, controvertida ou de terceiro.
Fontes: síntese com arts. citados — https://aurix.dlrbaq.com/guias/reportar-a-centrales-de-riesgo ; PH especificamente — https://asesoresaj.com/blog/quien-puede-reportar-en-datacredito-conjuntos-colegios-catalogo/ **[VALIDAR]** texto oficial Ley 1266/2157 na Secretaría del Senado antes de implementar.

### 10.2 [PRODUTO]
- **Desligado por padrão; não vender como feature de pressão.** Ativar só com checklist: autorização individual arquivada, convênio vigente, template de aviso prévio, cálculo 15% SMLMV, bloqueio por contestação/acordo cumprido/hardship, atualização mensal e canal de reclamo.
- Nunca ameaçar reporte se copropiedad não reporta de fato. Nunca reportar arrendatário por dívida do proprietário (ou vice-versa) sem título. Valor reportado = capital+juros exigíveis discriminados, sem honorário não repassável.

---

## 11. Matriz de implementação — travas do produto

| # | Trava | Tipo |
|---|---|---|
| 1 | Taxa mensal SFC versionada; bloquear >1,5×IBC; conversão E.A.→mensal por raiz 12 | LEI |
| 2 | Juros só sobre capital por cuota; teste anti-anatocismo | LEI |
| 3 | Régua Ley 2300: canal autorizado, janela, feriados CO, 1/dia, 1 canal/semana, ledger único entre atores | LEI |
| 4 | Sem contato a referências/vizinhos/grupo; co-devedor só com título | LEI |
| 5 | WhatsApp Baileys: opt-in, 1:1, sem valor/documento, link autenticado, fallback | PRODUTO/D6 |
| 6 | Lista interna opcional desligada; convocatória/ata obrigatórias autenticadas; nada público | LEI+PRODUTO |
| 7 | Acesso/citofonía/correspondência/essenciais nunca bloqueados por mora | LEI |
| 8 | Restrição não essencial só com RPH + decisão humana + devido processo | LEI |
| 9 | Voto do moroso permitido por padrão; bloqueio só com RPH+parecer no tenant | PRODUTO seguro |
| 10 | Acordo com alçada, sem capitalizar juros, pausa de pressão se cumprido | PRODUTO |
| 11 | Honorário separado; repasse só com fundamento (RPH/acordo/costas) | LEI |
| 12 | Semáforo prescrição 5/10 anos por cuota; interrupções registradas | LEI |
| 13 | Deterioro/castigo/condonação/cessão como estados distintos | LEI contábil |
| 14 | Contestação com pausa de exposição/reporte do valor controvertido | PRODUTO |
| 15 | Centrais de risco desligado; checklist Ley 1266 para ativar | LEI+PRODUTO |
| 16 | Hardship discreto, dado sensível restrito, linguagem neutra | PRODUTO |

## 12. O que exige validação de advogado CO antes de vender validade
1. Aplicabilidade plena Ley 2300 à cobrança PH e classificação lembrete pré-vencimento/misto.
2. Modalidade IBC, imputação de pagamentos, juros sobre multas, RPH sem vencimento.
3. Voto do moroso e quórum; restrição de zonas por mora pecuniária em RPH concreto.
4. Corte de serviço essencial de distribuição interna; elevador/acessibilidade.
5. Repasse de honorários prejurídicos por cláusula RPH; tarifas de agencias en derecho.
6. Forma do acordo (mérito ejecutivo), interrupção de prescrição por requerimento/acordo.
7. Autorização para centrais de risco (individual vs. estatutária) e texto oficial Ley 1266/2157.
8. Cessão/factoring de cartera PH e sobrevivência do título art. 48.
9. Papéis Ley 1581 (responsável/encargado) entre copropiedad, administradora e GestiaPH; valor probatório WhatsApp Baileys.
10. Grupo NIIF, deterioro e efeitos DIAN por tenant (contador CO).

## Fontes principais
- Ley 675/2001 (texto oficial): https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/ley_0675_2001_pr001.htm
- Ley 2300/2023: http://www.secretariasenado.gov.co/senado/basedoc/ley_2300_2023.html
- Ley 1581/2012: https://relatoria.colombiacompra.gov.co/normativa/ley-1581-de-2012/?print=pdf
- SFC IBC dez/2026 Res. 1908: https://www.superfinanciera.gov.co/publicaciones/10116342/superfinanciera-certifica-el-interes-bancario-corriente/
- C-328/19: https://www.corteconstitucional.gov.co/relatoria/2019/c-328-19.htm
- C-153/04 (art. 30): http://www.secretariasenado.gov.co/senado/basedoc/c-153_2004.html
- C-929/07 (art. 48): http://www.secretariasenado.gov.co/senado/basedoc/c-929_2007.html
- Anatocismo CC 1617/2235: https://www.corteconstitucional.gov.co/relatoria/2007/C-112-07.htm
- CTCP deterioro/castigo: https://cijuf.org.co/normatividad/concepto/2025/concepto-0169.html · PH Grupo 3: https://cijuf.org.co/normatividad/concepto/2025/concepto-0153.html
- Prescrição (síntese + sentença): https://www.gerencie.com/prescripcion-de-las-cuotas-de-administracion.html

---
**Assinatura: C — Segurança (jurídico/compliance) + FDE (campo CO), time GestiaPH sob coordenação da Lume.**
*Desenho sensível: cobrar o que sustenta os bens comuns, sem transformar vizinho em inimigo nem o sistema em instrumento de exposição. Onde a lei permite pressionar, o produto escolhe o mínimo necessário; onde a lei proíbe, o produto bloqueia.*
