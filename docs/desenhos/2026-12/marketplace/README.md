# GestiaPH — Marketplace de fornecedores B2B (insumos e serviços para condomínios)

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/marketplace/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D20/D21 + decisão D22/D23 (2026-12-13):** classe condomínio paga via CxP do condomínio; comissão de insumo só como **fatura declarada plataforma→fornecedor**, declarada ao consejo — **nunca retenção/split/desconto sobre pagamento/CxP** — e **0% sobre contrato recorrente** (faixa 2–5% "a testar", percentual não fixado, D-MKT-1 aberta). Classe residente nunca paga pelo app e **nunca** gera comissão sobre serviço ao residente — sem Wompi com retenção nem comissão transacional, só dados de pagamento/comprovante/confirmação e monetização por lead fee/assinatura fora do app (D20+D23). D4 fechada por inteiro. Contato condomínio↔administradora/fornecedor institucional registrado conforme D21.


> **AUDITORIA-C (2026-12-12), atualizada por D22/D23 (2026-12-13):** D20: classe residente sem pagamento pelo app nem comissão transacional (lead fee/assinatura); comissão de insumo classe condomínio **decidida** — fatura declarada plataforma→fornecedor, retenção/split sobre CxP proibidos. Ver banners nos anexos 02/03.


Ordem do Julio (2026-12-12 13:17 -05): expandir o marketplace para empresas
fornecedoras de insumos e prestação de serviços para os condomínios.
Times sob a Lume no centro, autonomia total. Spec executável pronta para os
agentes codarem, no padrão de manutenção preventiva e check-points.

## Entregas
- `01-catalogo-categorias-mercado.md` — FDE C + System Designer C
- `02-modelo-monetizacao-regras.md` — Architect + Security + Integrations/API C
- `03-spec-executavel.md` — Database + Design Patterns + Architect C
- Backlog atualizado: `../blueprint/06-backlog-ondas.md` (B2.11 ampliado + seção marketplace)

## Números crus
```
Categorias        64 (28 insumos + 36 serviços) · gate legal duro 19 · médio 26 · baixo 19
Preço com fonte   9/64 (14%) · 55 SF — preencher com cotação do piloto, sem inventar
Hoje no código    M43 licitação 70% · M24 fornecedor/OC/CxP 20% órfão · M27 vitrine 25% backend 0
Desenho           16 tabelas novas + vendor_accounts estendida · ~34 rotas · 16 contratos Zod
Épicos            9 (E-MKT-1..9) · ~24 sem-equipe · corte vendável 8 sem
Contextos         7 (fornecedor dentro do contexto 6, sem 8º shell)
```

## Tese
Fornecedor-empresa **não é terceira classe nem módulo novo**: é a classe
condomínio expandida de pessoa para empresa, ligando três peças existentes —
M43 licitação selada/RFQ (ativo real, 8 tabelas, 233 testes), M24
cadastro/OC/CxP (domínio órfão que vira backend) e o padrão de catálogo
opt-in M27/M28/M30. O que falta não é vitrine: é a **cadeia fiduciária
completa** — verificar, cotar comparável, comprar, receber com evidência,
conferir fatura DIAN, pagar da conta da copropiedad sem custódia da
plataforma, e prestar contas ao consejo.

## Catálogo (64 categorias)
28 insumos (limpeza, piscina/químicos, jardinería, ferragens/elétrica/
hidráulica, EPP/uniformes, papelaria, combustível, peças ascensor/bombas,
sinalização, mobiliário, CCTV/citofonía e mais) + 36 serviços de empresa
(vigilância, aseo, fumigación, ascensores, bombas, planta eléctrica, RCI,
obras, impermeabilização, pintura, contabilidade/revisoría, jurídico,
seguros, administração delegada e mais). Cada linha: unidade de compra
comparável, recorrência, ticket CO e gate legal. Preço só com fonte:
vigilância 24h COP 19.306.879/mês sem arma (tarifa mínima SuperVigilancia),
ACPM COP 11.320/galão, SMMLV 2026 COP 1.750.905 como piso laboral,
administração 10%, software COP 1.000–1.600/unidade/mês. Gate duro bloqueia
listagem sem licença (SuperVigilancia, fumigação, ONAC ascensor/gás/RETIE,
contador/revisor/advogado, RESPEL/RCD).

## Modelo
- **Verificação V0–V3 proporcional ao risco**: NIT/RUT, cámara <30 dias,
  representante legal, conta bancária titular = NIT (troca de conta = MFA +
  alerta ao consejo), licenças setoriais, SG-SST, pólizas cumplimiento/RC,
  PILA mensal como condição de liberar CxP; documento vencido suspende
  novos contratos com devido processo; operário verificado individualmente
  com credencial de portería.
- **Catálogo comparável**: taxonomia única, unidade normalizada, preço em
  3 camadas (lista pública opt-in / negociado tenant-scoped / benchmark
  anonimizado), estoque honesto em 3 níveis, cobertura/lead time/MOQ.
- **4 vias de compra numa trilha**: direta até umbral, RFQ comparável cega
  sobre o motor M43, licitação formal selada, contrato recorrente/marco +
  compra coletiva L1. Avaliação publicada antes das ofertas, anti-colusão,
  anti-fatiamento de umbral.
- **Match de 3 vias**: OC numerada × recebimento (QR portería <60s, foto,
  divergência, aceite segregado solicita≠aprova≠recebe≠paga) × fatura
  eletrônica DIAN/CUFE/RADIAN com OCR propondo e humano confirmando.
  Retenções/exógena, CxP com dupla autorização saindo da conta da
  copropiedad — plataforma não custodia na classe condomínio.
- **SLA/glosa**: check-points alimentam cumprimento, teto contratual,
  contraditório 48h, nunca sanção automática.
- **Recorrência com teto pré-aprovado**: plano de manutenção preventiva
  gera demanda de insumo/serviço, estoque mínimo gera sugestão; estouro de
  orçamento bloqueia e escala.
- **Compra coletiva L1**: administradora agrega demanda multi-conjunto,
  mas OC/fatura/pagamento por NIT de cada conjunto, opt-in, economia e
  receita declaradas na rendição. Desconto em vigilância nunca fura a
  tarifa mínima legal.

## Monetização — decidida por Julio (D22/D23, 2026-12-13; fecha D4/D4-B2B)
Aritmética: % sobre contrato recorrente grande vira pedágio (vigilância
COP 30 mi × 2% = 600 mil ≈ 2–3× o SaaS do conjunto) — exatamente o que a
D22 quer evitar; comissão baixa em insumo transacional, por fatura declarada, é canal normal.
**Híbrido decidido**: comissão só em insumo (2–5% a testar — percentual não
fixado, D-MKT-1 segue aberta), cobrada **só por fatura declarada
plataforma→fornecedor**, declarada ao consejo, **nunca** por retenção/split/
desconto sobre pagamento/CxP do condomínio; 0% em contrato
recorrente/técnico/liberal + assinatura do fornecedor, lead fee em
emergência/RFQ, patrocinado rotulado fora de licitação selada; classe residente
sem comissão transacional (D23). Alternativas 0% total e % total ficam como
histórico descartado no anexo 02. Motor parametrizado por categoria: fixar o
percentual depois não reescreve. Anti-desintermediação proporcional
(valor dentro da plataforma; proibido ler WhatsApp ou reter CxP),
transparência total ao consejo (quem ganha o quê, conflito/rebate da
administradora declarado), Ley 1581.

## Isolamento e spec
Fornecedor **não é tenant nem membership**. Três planos: global
(identidade/catálogo/verificação, leitura pública só via view estreita
opt-in), engagement classe condomínio (tenant + GUC `app.vendor_account_id`
com policy restritiva às próprias linhas, vigência e declaração de conflito
obrigatórias) e transação classe residente (legível só pelos participantes;
administração vê ingresso na portería, nunca preço/chat). Mesma identidade
vende às duas classes sem duplicar; contexto fornecedor é perfil dentro do
contexto 6 — total continua 7. Seed es-CO: 12 categorias, 8 fornecedores
verificados + 1 pendente + 1 suspenso, engagements nos 2 conjuntos demo
provando isolamento. Migration em 3 fatias na fila viva, regra C
`TO gestiaph_app` (depende do helper B0.3).

## Mercado / FDE
O dinheiro está no contrato mensal licenciado, mas a **frequência e o
hábito estão no consumível semanal** — lançamento por liquidez: Onda 1
consumível (9 categorias), Onda 2 agenda técnica, Onda 3 contrato/projeto.
Recrutamento em 5 fases (âncora → oferta curada → concierge → técnica →
contrato) com incentivo real: demanda pagadora, rota densa, comissão zero
temporária. Marketplace vazio: 7 mitigações e métrica de liquidez no
anexo 01.

## Pendentes (não travam o corte vendável)
D-MKT-1 faixa percentual da comissão de insumo (2–5% a testar) · gate
fiscal/jurídico sobre a **fatura declarada** plataforma→fornecedor (retenção/
split sobre pagamento/CxP e retenção Wompi na classe residente são proibidos
por D20/D22/D23, não gate) · normas municipais (ascensor/poda Bogotá) e
resoluções piscina/RETIE 2026 conferir texto oficial antes de validação
dura · fronteira conserje×vigilante validar com Segurança antes de listar.


## Anexos publicados

- [01-catalogo-categorias-mercado.md](01-catalogo-categorias-mercado.md)
- [02-modelo-monetizacao-regras.md](02-modelo-monetizacao-regras.md)
- [03-spec-executavel.md](03-spec-executavel.md)
