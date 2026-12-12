# Parcerias / permuta / desconto / bônus / patrocínio — 03. Desenho, exemplo e spec executável

> **AUDITORIA-C (2026-12-12):** D21 (SAC canal único) não estava aplicada neste documento: todo contato residente↔condomínio e condomínio↔administradora passa pelo SAC no app; todo contato de saída do condomínio gera registro no SAC antes/junto do envio (M74 transporta, SAC registra); voz 100% transcrita com áudio vinculado. Avisos/escalonamentos/chat descritos aqui devem nascer como registro SAC, não como canal paralelo.


**Times C:** System Designer + Architect (desenho) · Database + Design Patterns (spec) ·
Security + FDE (governança e campo) · Integrations/API (fiscal/DIAN).
**Princípio permanente (Julio, 2026-12-12 14:27 -05):** tudo é analisado de todos os
lados das partes envolvidas; todos fazem parte do ecossistema da plataforma. Nenhuma
parte é externa ao desenho — a matriz da §2 é parte da spec, não enfeite: cada linha
vira permissão, tela, notificação ou teste.

Base: anexo 01 (estado atual: 13 arranjos, 0 com código operável, 5 só spec, 8 nada),
anexo 02 (16 arranjos CO, tributação e governança com fontes), receitas extras/fundos
(`../cobranca/05`), marketplace fornecedores (`../marketplace/`).

---

## 1. A regra central: nada é "grátis" fora da contabilidade

Toda contraprestação não monetária entra com **valor monetário equivalente lançado dos
dois lados**:

- **Lado que a copropiedad recebe** (serviço, material, obra, equipamento em uso,
  desconto condicionado, bônus): custo bruto na rubrica do presupuesto, com a mesma
  natureza de um contrato pago — SLA, glosa, garantia, evidência de entrega.
- **Lado que a copropiedad entrega** (espaço publicitário, uso de zona comum,
  exclusividade, naming, dados agregados nunca pessoais, prazo longo, volume
  garantido): receita bruta de exploração, com IVA/facturación quando a lei manda
  (anexo 02), e **líquido destinado ao fundo apropriado** pela matriz de destinação
  vigente — padrão 100% ao Fondo de inversión y mejoras, nunca ao fondo de
  imprevistos legal por padrão, nunca desconto informal na cuota.
- **Compensação é forma de pagamento, não ausência de lançamento.** O sistema gera os
  dois títulos (CxP do fornecedor e CxC do parceiro) e um lançamento de compensação
  que os baixa total ou parcialmente; o resíduo é caixa. Lançamento líquido silencioso
  ("pagamos só a diferença e pronto") é proibido por invariante de banco, não por
  recomendação de tela.
- **Desconto incondicional na factura** (o único que reduz base de IVA, anexo 02) é a
  exceção legítima ao bruto: ele nasce líquido porque o preço é aquele. Desconto
  condicionado (meta, fidelidade, pronto pago, rebate futuro) **não** reduz o custo na
  origem: vira direito contingente registrado e, quando se realiza, receita/desconto
  ganho com documento (nota crédito ou factura, conforme a causa — anexo 02).
- **Bonificação em espécie** (material extra, mês grátis): entra no estoque/ativo pelo
  valor de mercado com custo correspondente; "mês grátis" de serviço é custo do mês
  compensado por receita de bonificação, para o presupuesto não mentir o custo real do
  serviço na renovação.

Consequência prática: o presupuesto mostra o custo verdadeiro de operar, o fundo mostra
o que a exploração rendeu, a licitação compara propostas comparáveis e a assembleia
enxerga o que está entregando em troca. Permuta deixa de ser o lugar onde o dinheiro
some.

### 1.1 Valor de mercado: como se apura (obrigatório, anexo 02)

Hierarquia de evidência, registrada no arranjo e congelada em snapshot:

1. **Preço observável do mesmo bem/serviço** — tabela pública, factura recente a
   terceiro, cotação do marketplace GestiaPH na mesma categoria/cidade.
2. **Três cotações comparáveis** (a própria licitação M43 já as produz).
3. **Avaliação independente** — obrigatória quando a contrapartida supera o teto da
   §3, envolve naming/exclusividade/prazo >12 meses, ou não há comparável.
4. **Custo de reposição / valor contábil** para obra e equipamento (comodato: valor do
   bem + aluguel de mercado do uso, separados).

Sem evidência de valor, o arranjo não sai de `draft`. Subavaliação é o vetor clássico
de evasão e de apropriação; o agente sinaliza desvio >20% contra comparáveis e humano
decide (autonomia faixa B/C: agente nunca aprova valor nem arranjo).

## 2. Matriz por parte — todos dentro do ecossistema

| Parte | Interesse legítimo | Direitos no desenho | Deveres | O que vê | O que decide | O que ganha | O que arrisca | Como contesta |
|---|---|---|---|---|---|---|---|---|
| **Condomínio / copropietários** (assembleia) | Patrimônio comum valorizado, cuota justa, sem entregar bem comum barato | Aprovar exploração, exclusividade, naming, prazo longo e destinação do líquido (Ley 675 arts. 19/46); receber prestação de contas bruta | Deliberar com informação completa; não aprovar sem valor de mercado | Relatório anual de arranjos: bruto, líquido, fundo, contrapartidas vigentes e vencimentos | Arranjos acima dos tetos; regra de destinação; renovação de exclusividade | Receita ao fundo de investimento, serviço sem caixa, obra antecipada | Lock-in, bem comum subavaliado, qualidade sem preço | Voto em assembleia; impugnação de decisão (art. 49); pedir avaliação independente |
| **Residentes** (proprietários moradores e arrendatários) | Não pagar pela contrapartida com incômodo (ADS invasivo, zona ocupada, exclusividade que encarece) | Ser informado de exploração que afeta uso comum; privacidade (ADS contextual, nunca perfil/dado vendido); desconto de comércio local sem obrigação | Respeitar regras de uso aprovadas | Aviso no app: o que foi cedido, por quanto, para qual fundo; benefício quando houver (desconto local) | Nada individual sobre bem comum; opt-in/opt-out de benefício pessoal e de comunicações | Fundo que melhora o conjunto, descontos locais, serviço melhor | Publicidade excessiva, perda de zona, fornecedor exclusivo ruim | PQRS com SLA; petição ao consejo; assembleia via proprietário |
| **Consejo de administración** | Fiscalizar sem gerir; proteger a copropiedad entre assembleias | Aprovar faixa intermediária; exigir avaliação; declarar conflito próprio; acesso total de leitura | Não aprovar arranjo em que membro tem interesse; registrar ata da decisão | Fila de arranjos com valor, evidência, teto, conflito declarado, SLA | Arranjos dentro da banda delegada; glosa; suspensão por descumprimento | Governança defensável, trilha auditável | Responsabilidade por omissão; captura pelo fornecedor | Recusar/escalar à assembleia; pedir revisor |
| **Administrador** (pessoa/órgão da copropiedad) | Operar sem caixa quando falta, sem violar a lei | Propor e executar arranjo aprovado; assinar dentro da alçada | Nunca fechar sozinho exploração/exclusividade/naming; declarar qualquer benefício pessoal (bloqueio duro se oculto) | Console de arranjos, vencimentos, compensações pendentes | Arranjos pequenos dentro da banda e do presupuesto | Flexibilidade operacional legítima | Responsabilidade pessoal (art. 50) se extrapolar ou ocultar | Justificar com evidência; escalar ao consejo |
| **Administradora** (empresa gestora) | Eficiência multi-conjunto, reputação, receita declarada do seu serviço | Negociar em nome da copropiedad com mandato; receber só o honorário contratado e declarado | **Rebate de fornecedor pertence à copropiedad** salvo autorização expressa e revelada; declarar conflito; não vincular conjuntos sem ato de cada um | L1 multi-conjunto: arranjos por conjunto, vencimentos, concentração por fornecedor | Propõe; não aprova o que ela mesma negociou (segregação) | Operação padronizada, prova de boa gestão | Conflito de interesse, apropriação presumida, perda do contrato | Defesa com trilha completa; cláusula contratual clara |
| **Parceiro / fornecedor** | Acesso a cliente, espaço, volume, prazo, previsibilidade | Receber a contrapartida pactuada; factura e pagamento/compensação no prazo; SLA e glosa com devido processo e direito de resposta | Entregar com a mesma qualidade do contrato pago; declarar valor de mercado; cumprir SG-SST/PILA/licenças da categoria | Portal: contrato, contrapartidas, títulos, compensações, glosas, avaliações | Aceitar/recusar arranjo e tetos; propor valor com evidência | Canal, exclusividade quando aprovada, receita recorrente | Glosa, não renovação, exposição de preço | Resposta à glosa; contestação de avaliação; saída pactuada |
| **Comércio local** (parceria para residentes) | Cliente do bairro, fluxo, fidelidade | Aparecer na vitrine com regra clara; desconto que ele define | Não receber dado pessoal de residente; honrar desconto anunciado | Painel simples: oferta, resgates agregados | Oferta, vigência, teto de resgates | Demanda local mensurável agregada | Desconto sem retorno; dependência | Encerrar oferta com aviso; disputar resgate agregado |
| **Plataforma GestiaPH** | Ecossistema íntegro, receita declarada (assinatura/comissão parametrizada) | Cobrar pelo serviço da plataforma com regra pública; dados agregados anonimizados para comparável de preço | Nunca ser parte oculta do arranjo; comissão revelada às duas pontas; não vender dado de residente; trilha imutável | Operação do marketplace, qualidade, disputas | Regras do marketplace (não o arranjo do conjunto) | Receita de plataforma, liquidez, comparáveis | Ser vista como intermediária que captura valor do conjunto | Canal de disputa; auditoria da comissão |
| **Contador / revisor fiscal** | Fecho limpo, imposto certo, dictamen defensável | Acesso de leitura total; exigir documento suporte; travar fecho com arranjo sem valor | Classificar natureza fiscal; alertar subavaliação e rebate oculto | Livro de arranjos, FE dos dois lados, retenções, fundos | Classificação contábil/fiscal (não a conveniência) | Cliente organizado, menos retrabalho | Assinar fecho com permuta invisível | Ressalva no dictamen; exigência formal ao administrador |
| **Autoridade tributária / municipal** (DIAN, alcaldía) | Base tributável verdadeira, publicidade exterior regulada | Fiscalizar; exigir FE, retenções, registo PEV quando aplicável | — (não é usuária; é parte do desenho como regra) | O que a lei manda reportar (exógena, FE) | Norma e sanção | Arrecadação correta | Evasão via permuta subavaliada | Processo fiscal — o desenho previne, não contesta |

Regras que nascem da matriz:

- **Segregação proposta × aprovação:** quem negocia (administradora/administrador) nunca
  é quem aprova acima da banda mínima; consejo ou assembleia aprovam, contador
  classifica, plataforma registra. Nenhuma parte aprova o próprio benefício.
- **Revelação simétrica:** comissão da plataforma, rebate, desconto e contrapartida são
  visíveis às partes afetadas no nível certo — consejo vê tudo; residente vê o que afeta
  bem comum e o destino do dinheiro; fornecedor vê o que lhe diz respeito, nunca preço
  de concorrente selado.
- **Consentimento onde há pessoa:** benefício ao residente e comunicação comercial são
  opt-in; exploração de bem comum é decisão coletiva, não consentimento individual, mas
  gera dever de informação a todos.
- **Contestação para todos:** cada parte tem canal e prazo na spec (§5); arranjo sem
  canal de contestação não ativa.

## 3. Tetos, bandas e aprovações (padrões do produto, configuráveis só para mais estrito)

Padrões de desenho — não são lei; a lei (anexo 02) é o piso. Assembleia pode apertar,
nunca afrouxar abaixo da lei nem desligar o lançamento bruto.

| Faixa | Critério (o maior que se aplicar) | Aprova | Exigências extras |
|---|---|---|---|
| **A — operacional** | Contrapartida ≤10% do valor anual do contrato **e** ≤0,5× presupuesto mensal, sem exclusividade, sem naming, prazo ≤12m, sem bem comum cedido | Administrador, com ciência do consejo no ato | Valor com evidência nível 1–2; registo completo |
| **B — consejo** | Contrapartida ≤30% do contrato **ou** prazo 12–24m **ou** uso recorrente de zona comum | Consejo (ata) | 3 cotações ou comparável; cláusula de saída; revisão anual |
| **C — assembleia** | Contrapartida >30% do contrato, **ou** exclusividade, naming, revenue share, obra × prazo, prazo >24m, qualquer cessão de bem comum | Assembleia; 70% dos coeficientes totais quando a lei exige (art. 46) | Avaliação independente; minuta publicada antes; destino do líquido na ata |
| **Bloqueado** | Rebate/benefício à administradora ou ao administrador sem revelação e autorização expressa; venda de dado pessoal; permuta sem valor; exclusividade perpétua/sem saída | Ninguém — o sistema recusa | — |

- **Teto de permuta:** contrapartida não monetária >50% do valor total do contrato só
  com assembleia + avaliação independente + revisão semestral — acima disso o conjunto
  perdeu a referência de preço e a qualidade fica sem âncora.
- **Trial/piloto gratuito:** ≤90 dias, sem exclusividade, sem dado pessoal, com preço
  de conversão registrado na origem; virou permanente sem ato = arranjo não autorizado,
  o sistema alerta e bloqueia renovação silenciosa.
- **Desconto por antecipação a fornecedor** só se o retorno superar o custo de capital
  do conjunto e sem descapitalizar o fondo de imprevistos; desconto ganho é receita
  financeira registrada, não redução invisível de custo.
- **Saída sempre:** todo arranjo tem cláusula de saída com prazo, multa teto, destino de
  equipamento em comodato, retirada de ADS/naming e transição de serviço. Sem saída
  desenhada, não ativa.
- **SLA/glosa idênticos ao contrato pago:** permuta não compra indulgência. Check-points,
  OT com evidência e scorecard do fornecedor valem igual; glosa sobre a parte em
  espécie reduz a compensação ou gera título, com direito de resposta.

## 4. Comparação justa em licitação (M43)

Proposta deixa de ser um escalar (anexo 01) e vira **preço composto**:

```
custo_total_ajustado = caixa + valor_contrapartida_entregue × (1 − haircut_risco)
                       + custos_de_transição + custo_de_saída_esperado
                       − valor_benefícios_recebidos × (1 − haircut_risco)
```

- Cada proposta declara: caixa, contrapartida que pede (espaço, exclusividade, prazo),
  benefício que oferece (obra, equipamento, desconto, bônus), cada um com valor e
  evidência. Campo vazio = zero declarado, não "a combinar".
- **Haircut de risco** padrão 20% sobre valor não caixa (configurável pelo consejo,
  igual para todos os proponentes, publicado no edital interno antes da abertura).
- Comparação em **valor presente** no prazo total, incluindo renovação automática como
  custo se houver — prazo longo disfarçado de desconto aparece no número.
- O selo da proposta cobre o composto inteiro; abrir revela tudo ao comitê, nada ao
  concorrente. Adjudicação registra a conta que venceu; perdedor pode pedir a
  aritmética (sem preço alheio) — contestação do fornecedor prevista na matriz.
- Proposta só em permuta (caixa zero) é válida e comparável pelo mesmo número; o que
  não é válido é proposta sem valor.

## 5. Exemplo numérico fechando ao peso

Conjunto de 100 unidades, presupuesto $30.000.000/mês. Contrato de manutenção de
elevadores com permuta parcial por ADS no elevador e lobby (faixa C: cessão de bem
comum; assembleia aprovou, avaliação independente, líquido ao Fondo de inversión).

| Lado | Valor sem IVA | IVA 19% | Total documento |
|---|---:|---:|---:|
| Manutenção (fornecedor fatura à copropiedad) | $4.000.000 | $760.000 | **$4.760.000** |
| ADS elevador+lobby (copropiedad fatura ao parceiro) | $1.500.000 | $285.000 | **$1.785.000** |
| Compensação entre títulos | — | — | **$1.785.000** |
| Caixa que sai do banco (CxP residual) | — | — | **$2.975.000** |

Lançamentos do mês (débito = crédito, ao peso):

```
Dr  Gasto mantenimiento ascensores        4.000.000
Dr  IVA (descontable o mayor costo*)        760.000
    Cr  Cuentas por pagar — proveedor             4.760.000
Dr  Cuentas por cobrar — socio ADS        1.785.000
    Cr  Ingreso explotación ADS (→ FINV)          1.500.000
    Cr  IVA por pagar                               285.000
Dr  Cuentas por pagar — proveedor         1.785.000   (compensación)
    Cr  Cuentas por cobrar — socio ADS            1.785.000
Dr  Cuentas por pagar — proveedor         2.975.000   (caixa)
    Cr  Bancos                                    2.975.000
```
\* Se o IVA da manutenção não for descontável para a copropiedad, os $760.000 são maior
costo do gasto (total $4.760.000); a classificação é do contador conforme o regime
(anexo 02) — o total e o caixa não mudam.

Resultado visível a cada parte: presupuesto mostra custo real de $4.000.000 (+IVA conforme
regime) e não "elevador quase grátis"; **Fondo de inversión +$1.500.000** no mês;
IVA por pagar $285.000 recolhido; caixa $2.975.000. Cuota do mês inalterada — o líquido
só reduz cuota futura via presupuesto aprovado (regra das receitas extras).

Comparação que adjudicou (haircut 20%): proposta caixa pura $3.800.000/mês sem
contrapartida vs. esta: caixa equivalente $4.000.000 − $1.500.000×0,8 = **$2.800.000
ajustados** — vence por $1.000.000/mês mesmo descontado o risco; ponto de equilíbrio da
contrapartida seria $250.000 de valor real, muito abaixo dos $1.500.000 avaliados.
Sensibilidade registrada na ata de adjudicação.

## 6. Spec executável (sem módulo novo)

Enquadramento: extensão de **M24** (fornecedor/contrato/OC/CxP, dono do arranjo) +
**M43** (proposta composta comparável) + **M8/M45** (fundos/destinação, reusa
`extra_revenue_*` do anexo 05 de cobrança) + **M36** (aprovações) + **M34** (audit).
Nenhum módulo novo: arranjo é atributo governado do contrato, não um silo.

### 6.1 Tabelas (RLS regra C `TO gestiaph_app`, migration na fila viva, sem slot prometido)

Novas (7):
- `partnership_arrangement` — contrato, tipo (16 do anexo 02), faixa A/B/C, estado
  (draft→valuation→approval→active→suspended→closed), vigência, tetos, cláusula de saída.
- `arrangement_leg` — cada perna: direção (give/get), natureza (cash/service/goods/
  space/exclusivity/naming/revenue_share/discount/bonus/comodato), valor sem IVA, IVA,
  evidência, fundo destino quando receita.
- `valuation_evidence` — método (nível 1–4 da §1.1), fonte, comparáveis, avaliador,
  snapshot congelado, desvio sinalizado pelo agente.
- `arrangement_approval` — órgão (administrador/consejo/assembleia), quórum/coeficientes,
  ata, conflito declarado por aprovador, segregação proposta×aprovação.
- `conflict_declaration` — por pessoa/empresa e arranjo: benefício, relação com
  fornecedor, rebate revelado; ausência de declaração bloqueia aprovação B/C.
- `arrangement_settlement` — compensação entre CxP e CxC, resíduo em caixa, documentos
  (FE dos dois lados, nota crédito), período.
- `arrangement_disclosure` — o que foi revelado a quem e quando (consejo total,
  residente bem comum/destino, fornecedor o seu), opt-ins de benefício local.

Estendidas (5): `contracts` (M24: `arrangement_id`, preço composto), `bid_proposal`
(M43: pernas valoradas sob selo), `purchase_order`/`payable` (match aceita desconto
pactuado, factura zero compensada e quantidade bonificada como casos tipados — corrige
a rejeição atual do anexo 01), `extra_revenue_entry` (origem `arrangement_leg`),
`vendor_scorecard` (SLA/glosa de arranjo igual ao pago).

Invariantes duras (banco + teste):
1. Arranjo ativo sem valor de mercado evidenciado: impossível.
2. Perna receita sem fundo destino: impossível; destino padrão FINV, imprevistos só com
   ato e gate (regra do anexo 05 de cobrança).
3. Compensação sem os dois títulos brutos: impossível; lançamento líquido de permuta
   não existe como tipo.
4. Aprovação B/C sem declaração de conflito dos aprovadores: impossível.
5. Rebate com beneficiário administradora/administrador sem autorização expressa
   registrada: impossível de ativar (bloqueio duro).
6. Exclusividade/naming sem ato de assembleia e cláusula de saída: impossível.
7. Quem propôs não aprova (segregação) acima da faixa A.
8. Trial >90 dias sem conversão aprovada: suspende e alerta, não renova sozinho.

### 6.2 Contratos, rotas, telas

- **14 contratos Zod** (arranjo, perna, avaliação, aprovação, conflito, compensação,
  disclosure, proposta composta, comparação de licitação, relatório por parte) +
  3 estendidos (contrato, OC/CxP, receita extra).
- **~18 rotas**: CRUD arranjo/pernas, avaliação, submeter/aprovar por faixa, compensar
  período, relatório consejo/residente/fornecedor, vencimentos e alertas, contestação
  por parte (glosa, adjudicação, benefício local).
- **Telas por contexto (7)**: condomínio (arranjos e fundos), consejo (fila de
  aprovação com valor/conflito), administradora L1 (concentração e vencimentos
  multi-conjunto), residente (aviso de exploração + benefício local opt-in), fornecedor
  (portal: pernas, títulos, compensações, glosas), contador/revisor (livro e FE),
  plataforma (regras do marketplace e comissão revelada).
- **Seed es-CO** fechando ao peso: o exemplo da §5 + desconto condicionado + comodato
  de vending com revenue share, nos dois conjuntos demo.

### 6.3 Testes e aceite

- T-ARR: invariantes 1–8, incluindo tentativa por SQL direto.
- T-COMP: licitação caixa × permuta × mista com haircut e valor presente; selo cobre o
  composto; perdedor recebe aritmética sem preço alheio.
- T-SETTLE: compensação total/parcial, resíduo, nota crédito de rebate, desconto
  incondicional vs. condicionado com bases de IVA distintas.
- T-PARTE: cada linha da matriz §2 tem teste de visibilidade/permissão/contestação
  (residente não vê preço selado; fornecedor não vê concorrente; administradora não
  aprova o que negociou; consejo vê tudo; plataforma não é parte oculta).
- T-XTENANT/XROLE: arranjo de um conjunto invisível a outro; L1 só agrega com mandato.
- Aceite de campo (FDE): consejo aprova arranjo B em <10 min com a conta na tela;
  residente entende o aviso sem jargão; fornecedor contesta glosa pelo portal.

### 6.4 Épicos

| Épico | Escopo | Sem-equipe |
|---|---|---:|
| E-PAR-1 | Modelo de preço composto M24 + pernas + invariantes | 3 |
| E-PAR-2 | Proposta composta e comparação M43 (haircut/VP) | 3 |
| E-PAR-3 | Lançamento bruto, compensação, fundos, match tipado | 3 |
| E-PAR-4 | Aprovações por faixa, conflito, disclosure, matriz de partes | 3 |
| E-PAR-5 | Portal fornecedor + aviso residente + benefício local | 2 |
| E-PAR-6 | Relatórios por parte, vencimentos, seed, testes T-PARTE | 2 |

Total **~16 sem-equipe**, dentro de B2.11 (marketplace fornecedores) com dependência de
B1.3 (fundos) e B2.1 (contábil/DIAN) para FE/retenções plenas; corte vendável
E-PAR-1+3+4 = 9 sem (arranjo registrado, bruto lançado, aprovação governada) pode
antecipar junto ao corte do marketplace. Migration em 2 fatias na fila viva, regra C.

**Gate G-PAR:** revisão jurídica/contábil CO antes de vender validade — valor de mercado
e IVA na permuta por categoria, AIU em vigilância/aseo, PEV municipal de publicidade,
ICA, e a fronteira uso interno × exploração (anexo 02). Até o gate, arranjo opera com
classificação assistida e assinatura do contador do conjunto.

## Números crus

16 arranjos catalogados · estado atual 0 código / 5 spec / 8 nada (13 avaliados) ·
10 partes na matriz, todas com ver/decidir/contestar · 3 faixas de aprovação + 1
bloqueio duro · teto de permuta 30% consejo / >50% só assembleia+avaliação ·
haircut padrão 20% · exemplo $4.760.000 × $1.785.000 → caixa $2.975.000, FINV
+$1.500.000 · 7 tabelas novas + 5 estendidas · 14 contratos · ~18 rotas ·
6 épicos ~16 sem-equipe, corte 9 · gate G-PAR.
