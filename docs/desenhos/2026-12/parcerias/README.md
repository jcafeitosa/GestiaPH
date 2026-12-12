# GestiaPH — Parcerias, permuta, descontos e contrapartidas em contratos

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/parcerias/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D20/D21:** contrapartida/comissão declarada nunca vira pagamento a terceiro pelo app (D20); contato condomínio↔administradora/parceiro institucional registrado no SAC (D21).


**Pedido do Julio (2026-12-12 14:24 -05):** analisar como a plataforma trata as parcerias
que os condomínios podem fechar com contratos de prestação de serviços ou fornecimento
de material com permutas, descontos e outros.
**Diretriz incorporada (14:27 -05, princípio permanente):** tudo analisado de todos os
lados das partes envolvidas — todos fazem parte do ecossistema; matriz explícita por
parte, nenhuma parte externa ao desenho.

**Anexos:** [01 · Estado atual com evidência](01-estado-atual-evidencia.md)
(System Designer/Database/Design Patterns C) ·
[02 · Catálogo de arranjos e legal CO](02-catalogo-arranjos-legal-co.md)
(Security/FDE/Integrations-API C) ·
[03 · Desenho, exemplo e spec](03-desenho-exemplo-spec.md)
(System Designer/Architect/Database/Design Patterns/Security/FDE C).

## Resposta em uma frase

Hoje a plataforma **não trata** permuta, desconto de fornecedor, bônus, patrocínio como
contrapartida, comodato nem rebate — 0 de 13 arranjos avaliados têm código operável e o
único fluxo de contratação com código (licitação M43) só aceita um preço escalar em
dinheiro, de modo que qualquer arranjo real nasceria dentro de um PDF, invisível,
incomparável e fora da contabilidade; o desenho corrige isso com uma regra só — **toda
contrapartida entra com valor de mercado lançado dos dois lados, custo bruto e receita
bruta ao fundo apropriado, compensação como forma de pagamento e nunca "grátis" fora
dos livros** — sem módulo novo, como atributo governado do contrato (M24+M43+M8/M45).

## Estado atual verificado (anexo 01, clone HEAD `176bc6ef`)

- **13 arranjos avaliados: 0 com código operável, 0 com domínio que os aceite, 5 só
  spec/desenho** (desconto de compra coletiva, patrocínio/naming como receita vendida,
  revenue share M51/M30, comércio local M30, glosa do marketplace), **8 nada** (permuta
  total/parcial, fidelidade, pronto pago a fornecedor, bônus em espécie, comodato,
  trial, contrapartida em obra). Dez termos com zero ocorrências em código+docs:
  permuta, barter, canje, trueque, comodato, bonificação, rebate, in-kind,
  sponsorship, contrapartida.
- **M43** é a única contratação ponta a ponta e a proposta é um escalar selado
  `{amount_minor, currency, document_ref}` — sem adjudicação, contrato, OC ou CxP.
  Arranjo só caberia no PDF anexo: incomparável na licitação por construção.
- **M24** é domínio testado órfão (sem tabela/rota/tela/seed) e o `threeWayMatch`
  atual **rejeita** os arranjos: exige valor >0, recusa desconto acima da tolerância,
  factura zero e quantidade bonificada. A spec de `contracts` não tem nenhum campo de
  arranjo.
- Patrocínio em código é um rótulo "Patrocinado" e uma camada recusada; nas specs é
  receita de mídia vendida (gate G-ADS aberto), nunca contrapartida dentro do contrato
  do fornecedor. Desconto em código só existe como sinal antifraude do pricing do SaaS.
- Onde quebra se lançado hoje: custo líquido sem receita bruta → sem IVA/facturación da
  exploração, fundo de investimento sem entrada, presupuesto mentindo o custo real do
  serviço, renovação sem referência de preço e rebate sem dono visível.

## Catálogo e lei (anexo 02, fontes primárias CO)

**16 arranjos** catalogados — permuta total e 3 parciais (serviço×ADS, material×
exclusividade, manutenção×uso de zona), descontos por volume/fidelidade/pronto pago,
bonificação em espécie, patrocínio/naming, comodato, revenue share
(antena/parqueadero/vending/ADS), piloto gratuito, obra×contrato longo, comércio local
para residentes, rebate à copropiedad e rebate à administradora. Cada um com exemplo
realista, apuração de valor, tributação, aprovação, risco e mitigação.

- **"Sem dinheiro" ≠ sem imposto:** permuta são duas operações onerosas — valor
  comercial obrigatório (ET arts. 90/447/453/463), IVA nos dois lados quando gravado,
  factura electrónica ×2, retenção cruzada, compensação só do líquido com registo
  bruto. **11/16 com IVA provável** em algum lado; **8/16 com FE dos dois lados** como
  desenho padrão.
- **Bem comum:** exploração só com autorização no regulamento, sem transferir domínio,
  contraprestação para benefício comum com destino da assembleia (Ley 675 art. 19 §2º);
  **70% dos coeficientes totais** (art. 46) para destinação/uso exclusivo — não dos
  presentes. **10/16 exigem assembleia por lei** em alguma configuração; 13/16 pela
  trava recomendada do produto.
- **Desconto:** só o efetivo, incondicional e na factura reduz base de IVA (ET 454);
  pronto pago/fidelidade/meta são condicionados e não reduzem. Vigilância/aseo
  qualificado usa base AIU ≥10% (ET 462-1).
- **Comodato e piloto só são gratuitos se puros:** exclusividade, compra mínima,
  publicidade ou revenue share requalificam para permuta/arrendamento gravado.
  Publicidade visível da via pública soma Ley 140/1994 (registo e imposto municipal).
- **Rebate muda de natureza pela causa** (redução de preço × comissão), e **rebate à
  administradora sem revelação/autorização expressa é o único bloqueio duro** do
  catálogo — é o vetor central de apropriação e conflito de interesse (7/16 arranjos
  com risco alto nesse eixo).

## Desenho (anexo 03)

- **Regra dos dois lados:** recebe = custo bruto com SLA/glosa iguais ao contrato pago;
  entrega = receita bruta de exploração com líquido ao fundo apropriado (padrão 100%
  Fondo de inversión y mejoras, separado do fondo de imprevistos legal). Compensação
  baixa os dois títulos; resíduo é caixa. Lançamento líquido de permuta não existe
  como tipo — invariante de banco.
- **Valor de mercado com evidência** em 4 níveis (preço observável → 3 cotações →
  avaliação independente → custo de reposição); sem evidência não sai de draft; agente
  sinaliza desvio >20%, humano aprova (nunca o agente).
- **Matriz das 10 partes** (condomínio/copropietários, residentes, consejo,
  administrador, administradora, parceiro/fornecedor, comércio local, plataforma,
  contador/revisor, autoridade tributária): interesses, direitos, deveres, o que cada
  um vê, decide, ganha, arrisca e como contesta — cada linha vira permissão, tela,
  notificação ou teste (T-PARTE). Regras derivadas: segregação proposta×aprovação,
  revelação simétrica (comissão da plataforma e rebate visíveis a quem é afetado),
  opt-in onde há pessoa, canal de contestação para todos, plataforma nunca parte
  oculta e nunca vende dado de residente.
- **Faixas de aprovação:** A operacional (administrador, ≤10% do contrato), B consejo
  (≤30%), C assembleia (>30%, exclusividade, naming, revenue share, obra×prazo,
  >24m; 70% quando a lei exige) e bloqueio duro (rebate oculto, venda de dado,
  permuta sem valor, exclusividade sem saída). Teto: contrapartida >50% do contrato
  só com assembleia + avaliação + revisão semestral. Trial ≤90 dias com preço de
  conversão registrado.
- **Licitação comparável:** proposta vira preço composto valorado sob selo; comparação
  por custo total ajustado com haircut de risco padrão de 20% sobre o não-caixa e
  valor presente no prazo total — proposta em permuta compete com proposta em dinheiro
  no mesmo número, e o perdedor pode pedir a aritmética sem ver preço alheio.
- **Exemplo fechando ao peso:** manutenção de elevadores $4.000.000 + IVA $760.000 =
  $4.760.000 contra ADS elevador/lobby $1.500.000 + IVA $285.000 = $1.785.000;
  compensação $1.785.000, **caixa $2.975.000, Fondo de inversión +$1.500.000**, cuota
  do mês inalterada. Na adjudicação, custo ajustado $2.800.000/mês contra $3.800.000
  da proposta caixa pura.
- **Spec sem módulo novo:** extensão M24+M43+M8/M45+M36+M34; 7 tabelas novas + 5
  estendidas (RLS regra C), 14 contratos Zod, ~18 rotas, telas nos 7 contextos, seed
  es-CO fechando ao peso, 8 invariantes duras, testes T-ARR/T-COMP/T-SETTLE/T-PARTE/
  T-XTENANT. **6 épicos E-PAR-1..6, ~16 sem-equipe** dentro de B2.11 (corte vendável
  9 sem), migration em 2 fatias na fila viva.
- **Gate G-PAR:** revisão jurídica/contábil CO (valor/IVA por categoria, AIU, PEV
  municipal, ICA, fronteira uso interno×exploração) antes de vender validade; até lá,
  classificação assistida com assinatura do contador do conjunto.

## Números crus para a barra

16 arranjos catalogados · estado atual **0 código / 5 spec / 8 nada** (13 avaliados) ·
11/16 com IVA provável · 8/16 FE dos dois lados · 10/16 assembleia por lei, 13/16 por
trava do produto · 1 bloqueio duro (rebate oculto à administradora) · 10 partes na
matriz, todas com ver/decidir/contestar · 3 faixas + teto 30%/50% · haircut 20% ·
exemplo $4.760.000 × $1.785.000 → caixa $2.975.000, FINV +$1.500.000 · 7+5 tabelas ·
14 contratos · ~18 rotas · 6 épicos ~16 sem-equipe (corte 9) · desenho/documentação,
não implementação.


## Anexos publicados

- [01-estado-atual-evidencia.md](01-estado-atual-evidencia.md)
- [02-catalogo-arranjos-legal-co.md](02-catalogo-arranjos-legal-co.md)
- [03-desenho-exemplo-spec.md](03-desenho-exemplo-spec.md)
