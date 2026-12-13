# Modelos de cobrança aos residentes — cuota fija mensual e cuota variable por costos, fundo de reserva e taxas extras

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/cobranca/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D20/D21:** cuota/fundos/taxas são pagamento do condomínio e acontecem no app (D20); nenhum valor de terceiro entra nesse trilho. Todo contato de cobrança gera registro no SAC antes/junto do envio e voz é transcrita com áudio vinculado (D21), respeitada a Ley 2300.


**Decisão do Julio (2026-12-12):** a plataforma fornece duas formas de cobrar aos
residentes — valor fixo mensal ou rateio — e nos dois casos o condomínio pode
ativar o fundo de reserva e adicionar taxas extras. **Reforços:** pesquisar como
os condomínios colombianos cobram na prática; e desenhar os modos a partir da
lei — cada modo nasce mapeado ao artigo que o sustenta. **Esclarecimento
(2026-12-12 14:12 -05):** o "rateio" ganha outro nome e o valor mensal pode
variar conforme os custos não fixos, como em qualquer empresa ou residência —
refino no anexo 04.

**Anexos:** `01-legal-co.md` (Security + FDE C) ·
`02-desenho-modelos.md` + `02b-pesquisa-campo.md` (System Designer + Architect C) ·
`03-spec-executavel.md` (Architect + Database + Design Patterns C) ·
`04-metodo-variavel.md` (System Designer + FDE C, Architect/Database/Security C) ·
`05-receitas-extras-fundos.md` (Security + FDE C, System Designer + Architect C,
Architect + Database + Design Patterns C).

## A resposta em uma frase

Os dois modelos existem e são legais — desde que o índice de distribuição seja
sempre o **coeficiente de copropiedad** (Ley 675, art. 25-3): o condomínio
escolhe a base temporal (presupuesto congelado = **cuota fija mensual**; custo
real do mês liquidado = **cuota variable por liquidación de costos**), nunca
quem paga quanto em relação aos outros.

## Método variável (anexo 04)

Nome de produto recomendado: **cuota variable por liquidación de costos**
(residente vê "cuota variable"; par: cuota fija mensual × cuota variable por
costos; técnico: `fixed` × `variable_liquidation`, sem letras A/B — que já
divergiram entre anexo 02 e seed da spec). A cuota do mês nasce do custo real
causado no mês anterior, classificado em 6 classes de rubrica (fixo
contratual, semifixo, variável medido, variável por evento, estacional
programado, não liquidável), cada custo com evidência obrigatória — sem
evidência não liquida. O ato legitimador é a assembleia aprovar presupuesto
por rubrica + regra de liquidação + **banda de variação** (tetos por rubrica,
mensal e acumulado da vigência): dentro da banda liquida sem nova assembleia;
estourou, excedente difere com visibilidade ou segue caminho legal
(fundo/extraordinária/reforma) — nunca cobra sem ato. Defasagem estrutural de
1 mês exige capital de giro como requisito de ativação. Suavização opcional
(anticipo+ajuste ou reserva de estabilização com ledger próprio, distinta do
fondo de imprevistos) sem virar fixo disfarçado; média móvel sem saldo é
recusada. Exemplo de 3 meses fechando ao peso no anexo 04 §9. Delta de spec
sem tabela nova, +2 sem-equipe sobre ~19.

## O que a lei impõe ao desenho

- **Fixo igual para todas as unidades: incompatível, risco alto.** Já foi
  anulado em caso real (Tribunal Superior de Manizales, 2020: quota uniforme
  mesmo com quórum e maioria — vício de substância). Fixo por tipo idem. O
  modelo legal é o fixo por unidade pelo coeficiente, congelado na vigência:
  `presupuesto anual aprovado ÷ 12 × coeficiente`. Recomendação: bloquear
  igual/por-tipo como regra de expensas no produto; só valem para cobrança que
  não é expensa (uso opcional, consumo medido).
- **Fundo de reserva não é opcional:** fondo de imprevistos obrigatório ≥1% do
  presupuesto anual (art. 35); "ativar" é configurar a partir do piso.
  Suspensão só com saldo ≥50% do presupuesto ordinário e ato de assembleia;
  uso só com autorização da assembleia; extraordinária por imprevisto só se o
  fundo for insuficiente. Fundo é patrimônio da pessoa jurídica: sem devolução
  na venda da unidade.
- **Extraordinária:** assembleia sempre, por coeficiente; 70% dos coeficientes
  se o total na vigência passar de 4× as expensas mensais ou for despesa
  não-necessária.
- **Mora:** teto de 1,5× o IBC certificado (art. 30) — dez/2026 ≈ 2,16%/mês;
  assembleia só pode baixar. **Multas:** devido processo, teto 2× a expensa
  mensal por multa e 10× somadas, nunca bloquear bem essencial.
- **Pronto pago:** a lei silencia; cria a assembleia ao aprovar o presupuesto,
  com o desconto orçado (5% típico custa ~$1,5M/mês num conjunto de $30M se
  todos pagarem cedo — tem de estar no orçamento).
- **Título executivo:** certificado do administrador basta (art. 48), mas
  discriminado quota a quota; paz y salvo notarial na venda só com saldo zero.
- **Variável puro sem presupuesto** deixa a cobrança sem ato legitimador e o
  fundo sem base: variável legal vive dentro da moldura do presupuesto
  aprovado por rubrica + regra de liquidação + banda de variação aprovada em
  ata (anexo 04 §5). Anticipo+ajuste é suavização opcional, não o método.

## Os dois modelos

Exemplo conferido (100 unidades, coeficientes somando 100%, presupuesto
$360M/ano): fixo gera quotas de $240.000/$360.000/$480.000 por tipo; fundo a
5% soma $1.500.000/mês (piso legal $300.000); liquidação variável de
$31.475.333 fecha **ao peso** pelo maior-resto (resíduo de 73 pesos
distribuído deterministicamente). Fatura linha a linha nos dois modelos,
pagamento parcial com ordem de imputação, mora sem anatocismo e paz y salvo
trabalhados no anexo 02.

Taxas extras em três naturezas com regras próprias: extraordinária (assembleia,
coeficiente), uso/exploração — parqueadero, salão, depósito (valor por uso,
IVA/fatura eletrônica DIAN) e multa (devido processo, tetos). Administrador
nunca cria cobrança; consejo só o que o regulamento delegar.

## Pesquisa de campo

Prática dominante na Colômbia é exatamente o fixo por coeficiente; pronto pago
típico de 5% até o dia 10; canais em transição do comprovante por WhatsApp para
PSE/Nequi/Wompi; Bre-B ainda não aparece em propiedad horizontal. Nenhum
concorrente SaaS vende os dois modelos com base legal por variante nem fundo
com meta/pausa — diferenciação. Dez divergências mercado × lei nomeadas e
recusadas pelo desenho (igual sem base, multa direta na fatura, fundo como
caixa, lista de morosos como pressão, etc.).

## Spec

Sem módulo novo: estende M8 (dono) + M45 fundo + M9 pagamentos + M1 coeficiente.
18 tabelas novas + 1 estendida, RLS regra C, ledgers append-only, 22 contratos,
26 rotas, seed com um conjunto em cada modelo, motor maior-resto fechando ao
peso. 6 épicos, ~21 sem-equipe com o delta do método variável (anexo 04 §8),
dentro do B1.3 do blueprint. Emissão é ato
humano — o agente prepara a prévia, o responsável aprova (dinheiro nunca
automático). Estado real: zero tabelas de cobrança no código hoje; domínio
M8/M45 órfão mas testado e reutilizado.

**Gates:** percentuais/tetos legais como configuração provisória até revisão
jurídica/contábil colombiana (7 pontos ⚠️ no anexo 01); quota é cuenta de
cobro, não fatura eletrônica DIAN (só exploração emite FE).

## Receitas extras e fundos (anexo 05)

Decisão do Julio (2026-12-12 14:15 -05): receitas extras — aluguéis,
estacionamento, ADS/publicidade e outros — entram no fundo de investimento
apropriado. Âncora legal: Ley 675, art. 19, §2º (exploração de bem comum vai
a expensas ou investimento conforme a assembleia); padrão do produto é
100% do líquido ao **Fondo de inversión y mejoras**, separado do fondo de
imprevistos legal, que não recebe receita extra por padrão (spec bloqueia;
reabrir só com ato e gate jurídico, nunca contando para o piso de 1%).
**Confirmado por Julio na D24 (2026-12-13):** 100% do líquido da receita
extra ao FINV; divisão só com ata de assembleia; receita extra não vai a
imprevistos/operativo sem ata. Multa de convivencia (→ FINV subconta
`convivencia`) e juros de mora (→ operativo líquido do custo de cobrança)
não são receita extra orçável. Comissão de marketplace, quando existir como
receita extra, é só a fatia B2B declarada (D22/D23, 2026-12-13) — nunca
sobre serviço ao residente nem retenção sobre pagamento/CxP do condomínio.
Catálogo de 36 receitas com natureza jurídica/tributária (24 com IVA 19% na
exploração a terceiros + facturación electrónica; uso interno como
compensação de custo sem IVA pela doutrina DIAN 2025–2026; residencial não
contribuinte mesmo explorando, comercial/misto contribuinte só sobre a
exploração; 31/36 exigem assembleia). Arquitetura de 4 fundos (imprevistos
legal, investimento/melhorias com subcontas, estabilização da cuota
variable, operativo) com cascata bruto → líquido destinável, matriz de
destinação configurável por assembleia com padrões seguros e vigência só
futura, proibições duras (não mascarar déficit, não substituir o piso, sem
desconto informal; cuota só baixa via presupuesto aprovado). Exemplo de
100 unidades: salão + parqueadero + ADS = $5.650.000 líquidos, 100% FINV,
cuota do mês inalterada e relatório ao residente explicando. Spec delta sem
módulo novo: 5 tabelas novas + 5 estendidas, 12 contratos novos, 14 rotas,
testes T-DEST/T-PROIB; frente vai a ~25 sem-equipe dentro de B1.3.


## Anexos publicados

- [01-legal-co.md](01-legal-co.md)
- [02-desenho-modelos.md](02-desenho-modelos.md)
- [02b-pesquisa-campo.md](02b-pesquisa-campo.md)
- [03-spec-executavel.md](03-spec-executavel.md)
- [04-metodo-variavel.md](04-metodo-variavel.md)
- [05-receitas-extras-fundos.md](05-receitas-extras-fundos.md)
