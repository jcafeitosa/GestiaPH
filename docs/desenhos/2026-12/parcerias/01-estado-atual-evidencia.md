# Parcerias / permuta / desconto / bônus / patrocínio em contratos — 01. Estado atual verificado (evidência)

> Anexo parcial, autônomo. Produto es-CO; documento em português. Não edita relatório-mestre nem backlog.
> Data da verificação: 2026-12-12. Clone verificado: `GestiaPH` HEAD `176bc6ef`
> (`docs(fde): persona manuals and audience index`).
> Times C responsáveis: **System Designer C · Banco de Dados C · Design Patterns C** (coordenação Lume).

**Veredito em uma frase:** hoje a plataforma **não tem nenhum arranjo de parceria operável em contrato de
prestação de serviços ou fornecimento de material** — nem permuta, nem desconto estruturado, nem bônus,
nem patrocínio como contrapartida, nem comodato, nem revenue share de fornecedor. O que existe é:
(1) uma licitação selada que só conhece **um número** (`amount_minor`); (2) um domínio de fornecedores
testado e órfão (sem tabela/rota/tela); (3) specs que tratam patrocínio/revenue share apenas como
**receita de publicidade/exploração de bem comum** (M20/M29/M30/M51, anexo de cobrança 05) e glosa/SLA
como desenho de marketplace — nenhum deles como **componente do preço de um contrato de fornecedor**.

---

## 1. Inventário com evidência concreta

### 1.1 Método de busca (para o que não foi achado, é isto que foi procurado)

Busca textual case-insensitive em `apps/`, `packages/`, `docs/` do clone (`.ts/.tsx/.md/.sql/.json`),
mais leitura dirigida das fontes obrigatórias. Termos e resultado bruto:

| Termo | Código (`.ts/.tsx` em apps+packages) | Docs do repo | Leitura |
|---|---|---|---|
| `permuta` | 0 arquivos | 0 | inexistente em qualquer camada |
| `barter` | 0 | 0 | inexistente |
| `canje` / `trueque` | 0 / 0 | 0 / 0 | inexistente (nem o vocabulário es-CO) |
| `comodato` | 0 | 0 | inexistente |
| `bonifica*` | 0 | 0 | inexistente |
| `rebate` | 0 | 0 | inexistente |
| `in-kind` | 0 | 0 | inexistente |
| `sponsorship` | 0 | 0 | inexistente |
| `contrapartida` | 0 | 0 | inexistente |
| `patrocin*` | 8 arquivos | 35 | só rótulo/camada de anúncio (ver 1.4) |
| `revenue share` | 0 | 21 | só spec (M30/M51/blueprint), zero código |
| `descuento/desconto/discount` | 3 ocorrências, 1 arquivo | — | só sinal antifraude de pricing SaaS (ver 1.5) |
| `cupon/cupom/coupon` | 0 | (M30 spec) | cupom só na spec M30 |
| `trial/gratuito` | só `facturador-gratuito` DIAN | — | nenhum trial de fornecedor |
| `glosa` | 0 | — | só desenho marketplace (ver 1.6) |

Nas fontes fora do clone (`../marketplace/`, `../cobranca/05`, `../blueprint/`,
`gestiaph-modulos-relatorio.md`) os mesmos termos foram buscados: `permuta/comodato/bonifica/canje`
**não aparecem**; `desconto` aparece só como glosa e como alegação de mercado de contratação coletiva;
`patrocínio/naming/revenue` aparecem como receita extra/publicidade.

### 1.2 M43 — licitação/portal do fornecedor: CÓDIGO real, preço = um escalar

É a única peça de contratação de fornecedor com código ponta a ponta (auditoria de módulos: M43 ≈70%).

- **Schema Drizzle** (`apps/api/src/db/schema.ts:1303-1580`): `vendorAccounts`, `vendorInvitations`,
  `vendorBids`, `bidOpenings`, `bidOpeningIndex`, `vendorBidIntegrityAlerts`, `bidOpeningApprovals`,
  `vendorBidSealKeys`. **Não há** tabela de contrato, adjudicação, OC, CxP, desconto ou contrapartida.
- **Proposta** (`vendorBids`, schema.ts:1371): payload selado AES-256-GCM de
  `{amount_minor, currency, document_ref}` — comentário literal: *"No clear amount"*. Ou seja, a oferta
  é **um valor monetário único + referência a documento**. Não há campo para: preço de lista × desconto,
  componente em espécie, meses grátis, equipamento em comodato, % de revenue share, obra de contrapartida.
  Qualquer arranjo desses só caberia **dentro do PDF** (`document_ref`), invisível ao sistema.
- **Contrato Zod** (`packages/contracts/src/procurement.ts`, 85 linhas): `vendorBidSubmitBodySchema =
  {amount_minor: int, document_ref: string}`; `vendorBidOpenedSchema = {bid_id, amount_minor, currency,
  document_ref, submitted_at, opened_at, opened_by_roles}`. Convite: `{scope_title, contact_email,
  closes_at}` — nem escopo estruturado, nem critério de avaliação, nem modelo de preço.
- **Rotas** (`apps/api/src/app.ts:691-698`): lookup/submit público por token, criar convite, abertura em
  dupla (presidente+secretario consejo), listar abertas/pendentes. **Não há rota de adjudicação**,
  de contrato, de OC ou de pagamento — o fluxo termina na abertura do sobre.
- **Telas** (`apps/web/src/features/proveedor/`): `BidSubmitForm.tsx`, `VendorBidsTable.tsx`,
  `AdminOfertasPage.tsx`, `AdminInvitacionesPage.tsx`, `InvitacionPage.tsx` — formulário de um valor,
  tabela de valores abertos. Sem tela de comparação multicritério, contrato ou contrapartida.
- **Testes**: suíte extensa em `apps/api/src/modules/procurement/` (seal, commitment, integrity,
  use-cases, handlers, portal-contract, PII) — todos sobre sigilo/abertura; nenhum sobre preço composto.
- **Seed**: `apps/api/src/db/seed.ts` + `seed/` — **nenhuma** ocorrência de vendor/proveedor; sem dado
  demo de licitação/contrato.

### 1.3 M24 — fornecedores/contratos/OC: DOMÍNIO testado órfão + SPEC, zero persistência

- **Domínio puro** (`apps/api/src/modules/proveedores/domain/vendors.ts` + `vendors.test.ts`): status do
  fornecedor, identidade tributária, elegibilidade/documentos, máquina de estados da OC
  (`PURCHASE_ORDER_STATUS`), `planReceipt`, `threeWayMatch` (OC × recebimento × fatura, tolerância em
  bps), alçadas de aprovação. É o padrão "domínio órfão" da auditoria: **sem tabela, sem rota, sem tela,
  sem seed** — não há `vendors`, `contracts` nem `purchase_orders` no schema (lista completa de
  `pgTable` conferida: ~78 tabelas, nenhuma dessas).
- **`threeWayMatch` pressupõe preço cheio e positivo**: `assertPositive(unitPriceMinor)`,
  `assertPositive(amountMinor)`, esperado = `unitPrice × quantityInvoiced`, divergência só dentro da
  tolerância. Consequências diretas: fatura com **desconto** maior que a tolerância = `amount_out_of_tolerance`;
  fatura de **permuta total (valor 0)** = `INVALID_INPUT`; bonificação em espécie (recebeu mais do que
  faturou) = `quantity_exceeds_ordered/received`. O domínio, como está, **rejeita** os arranjos.
- **Spec M24** (`docs/specs/modulos/M24-proveedores.md`, 322 linhas): planeja `vendors`, `contracts`
  (`vendor_id`, vigência, `sla jsonb`, `framework_amount_minor`, `currency_code`, `document_id` M16,
  status), `approval_thresholds`, `purchase_orders` (`amount_minor > 0`), `vendor_evaluations`.
  A própria spec diz: *"Estado real: nenhuma existe"* (§5) e *"Planejado. Nenhuma rota existe"* (§6).
  Mesmo o modelo planejado **não tem** campo de desconto, permuta, bônus, comodato ou revenue share —
  `contracts` é vigência + SLA opaco em jsonb + teto financeiro. SLA não tem estrutura (jsonb livre),
  e não há glosa/penalidade no modelo.
- **Telas M24**: só fichas de intranet (`IntranetProveedoresPage.tsx`, `IntranetProveedorFichaPage.tsx`),
  sem contrato/preço.

### 1.4 Patrocínio: existe como RÓTULO de anúncio, recusado como camada — nunca como contrapartida contratual

- **M6 comunicações**: `announcement.layer` aceita `'patrocinio'` no CHECK do schema
  (`schema.ts:1942-1966`, migration `0094_m6_announcements.sql`), mas a regra **recusa** a camada:
  `apps/api/src/modules/communications/announcement-rules.ts:6-10` — *"patrocinio is refused until its
  own PR"*. Testes confirmam a recusa (`announcement-rules.test.ts`, `announcements-http.test.ts`).
- **Wi-Fi portal** (`apps/api/src/modules/wifi/portal-banner.ts:2,27,82`): banner M29 com
  `label: "Patrocinado"` + anunciante — código de exibição/rotulagem, sem campanha, sem contrato,
  sem valor, sem split.
- **Specs M29 ads / M20 medios indoor / M30 parceiros**: patrocínio = mídia paga com rótulo obrigatório,
  gate **G-ADS aberto** bloqueando campanha paga e slot patrocinado; M30 Capa B é catálogo moderado
  **sem** revenue share e Capa C (revenue share) depende de decisão fiscal D-2/D-3 pendente
  (`docs/specs/modulos/M30-parceiros.md:18-21,137,185`). Cupom de comércio local só existe nessa spec
  (RN-8, rótulo "Patrocinado"), sem código: `packages/contracts/src/vitrine.ts` não tem preço, cupom
  nem desconto — só profissional, review e contato.
- **Cobrança 05** (`../cobranca/05-receitas-extras-fundos.md`): item 34 do catálogo de 36 receitas
  extras — *"Patrocinio / naming de eventos y zonas"* como **serviço de publicidade** (IVA 19% + factura
  electrónica, assembleia aprova, destino fondo de inversión). É receita **vendida** pela copropiedad,
  não contrapartida **recebida dentro** de um contrato de fornecedor. Permuta/comodato/bônus não estão
  no catálogo de 36 receitas.

### 1.5 Desconto: só como sinal antifraude do pricing do SaaS (não do fornecedor)

- Únicas ocorrências em código: `apps/api/src/security/critical-actions.ts:964,969,1006` — sinais
  `discount`/`list_price_delta` sobre proposta comercial da **plataforma** (venda do SaaS, ADR-019,
  "human only"), com `amount_cents` livre em `packages/contracts/src/platform-sales.ts:111-124`.
  Não é desconto de fornecedor, não tem percentual, vigência, condição (volume/fidelidade/antecipado)
  nem lançamento contábil.
- **Financeiro da copropiedad**: `packages/contracts/src/finance.ts` tem 18 linhas (só month-close);
  `apps/api/src/modules/finance/handlers.ts` responde **501** ("None of them is persisted yet").
  Não há CxP, contas a receber, journal/PUC nem nota crédito em código. As rotas
  `/v1/platform/finance/*` (`app.ts:651-677`, invoices/credit-notes/MRR) são do **SaaS** (L0), não da
  copropiedad — nota crédito ali não serve para glosa/desconto de fornecedor.
- **Fundos**: domínio `apps/api/src/modules/tesoreria/domain/funds.ts` (+ teste) — só
  `imprevistos`/`extraordinario`, movimentos `inflow/outflow/transfer/reversal`, saldo derivado.
  Sem tabela/rota/tela; sem `inversion` (o fundo destino das receitas extras do anexo 05 ainda é só
  desenho: `fund`/`fund_ledger_entry` planejados em 05 §design, linhas 633/755/833).

### 1.6 O que as specs/desenhos fora do repo dizem (e o que não dizem)

- **Marketplace fornecedores** (`gestiaph-marketplace-fornecedores-relatorio.md`,
  `../marketplace/01..03`): desenho executável, não implementação. Trata: match de 3 vias e
  causação (§7.2), pagamento sem custódia (§7.3), **glosa/desconto por SLA** como *"nota crédito ou
  desconto discriminado na CxP aprovada pelo consejo, nunca pagamento menor sem explicação"* (§7.3) e
  glosa como cláusula prévia com teto e contraditório de 48h (§8.1); destaque pago só rotulado
  "Patrocinado" e **fora** de licitação selada (§8.2, tabela §9); desconto de contratação coletiva
  citado como **alegação de mercado** (até 15% vigilância/12% aseo, não auditado, nunca abaixo da
  tarifa mínima de vigilância — `01-catalogo:157`). **Não trata** permuta, comodato, bônus em espécie,
  trial, contrapartida em obra nem revenue share de fornecedor como componente de preço.
- **Blueprint** (`../blueprint/03,05,06`): épico B2.11 (marketplace B2B: RFQ, OC×recebimento
  QR×fatura DIAN, CxP sem custódia, SLA/glosa) e R7/R9 (sem comissão sobre CxP do condomínio;
  publicidade indoor como aluguel/revenue share declarado, DEPOIS com parceiro de mídia).
  Regra dura: ranking pago disfarçado = NUNCA (05 §1 #16). Nenhum épico cobre permuta/comodato/bônus.
- **M51 locação de espaços ociosos** (`docs/specs/modulos/M51-locacion-espacios-ociosos.md`): único
  lugar com revenue share **modelado** — `lease_kind ∈ {monthly_fixed, revenue_share, hourly_block}`,
  `revenue_share_bp`, `lease_revenue_entries` com destino obrigatório — mas é **arrendamento de bem
  comum** (receita), spec sem código, e com gates D-5/Q-8. Não se aplica a contrato de fornecedor.
- **M16 documentos/contratos**: código de repositório documental (`documentFolders/Assets/Versions/
  Publications/SignatureRequests…`, `apps/api/src/modules/documents/`); "contrato" aqui é **arquivo
  versionado e assinável**, sem cláusulas estruturadas, valores ou contrapartidas. Serve para guardar
  o PDF onde um arranjo hoje se esconderia — e é só isso.
- **Manutenção preventiva / check-points** (relatórios próprios): SLA/glosa aparecem como evidência
  (OT, QR, foto) que alimentaria glosa; nenhum dos dois modela desconto/permuta. Relevância: são a
  fonte de evidência, não o lançamento.

---

## 2. Matriz: arranjo × suporte atual × lacuna

Legenda suporte: **CÓDIGO** = operável hoje · **DOMÍNIO** = função pura testada, sem persistência ·
**SPEC** = desenhado, sem código · **RÓTULO** = só exibição/rotulagem · **NADA** = nem spec.

| # | Arranjo | Suporte atual | Evidência | Lacuna central |
|---|---|---|---|---|
| 1 | Permuta total (serviço/material × uso de bem comum, publicidade, espaço) | **NADA** | 0 ocorrências de permuta/canje/trueque/barter em código, docs e desenhos | Sem conceito: oferta M43 exige `amount_minor`; match exige valor >0; receita em espécie não entra em fundo nenhum |
| 2 | Permuta parcial (parte dinheiro, parte espécie) | **NADA** | idem | Preço não decompõe em componente monetário + não monetário; incomparável na licitação |
| 3 | Desconto por volume / coletiva | **SPEC parcial** (alegação de mercado + coletiva L1 no marketplace) | `../marketplace/01:157`; B2.11 | Sem faixa/escala no contrato, sem preço de lista de referência, sem apuração por volume real |
| 4 | Desconto por fidelidade / prazo / renovação | **NADA** | 0 ocorrências | Sem vigência de condição, sem gatilho de renovação, sem registro do desconto concedido |
| 5 | Desconto por pagamento antecipado / pronto pago | **NADA** | 0 ocorrências; CxP nem existe em código | Sem condição de pagamento estruturada (prazo, desconto %, data de corte) na OC/CxP |
| 6 | Bonificação em espécie (mês grátis, insumo extra, equipamento incluso) | **NADA** | `bonifica*` = 0; match rejeita quantidade excedente | Recebimento sem custo não tem como entrar: vira divergência de match ou estoque sem origem |
| 7 | Patrocínio / naming como contrapartida do contrato | **SPEC como receita vendida; RÓTULO em código** | Cobrança 05 item 34; M29/M20 gate G-ADS; `portal-banner.ts` label; M6 layer recusada | Não existe como perna do contrato do fornecedor (ex.: vigilância patrocina a festa / nomeia a cancha abatendo a mensalidade); só como venda separada de mídia |
| 8 | Comodato de equipamento (câmeras, lavadora, gerador, telas) | **NADA** | `comodato` = 0 em tudo | Sem ativo de terceiro no inventário M23, sem posse/responsabilidade/seguro/devolução, sem valor de uso |
| 9 | Revenue share (fornecedor opera e reparte: parqueadero, lavandería, antena, EV, tienda) | **SPEC só para arrendamento (M51) e parceiros (M30 Capa C, bloqueada)** | M51 `revenue_share_bp`/`lease_revenue_entries`; M30 D-2/D-3 pendentes; blueprint R9 | Não existe como modelo de contrato de serviço: sem base de cálculo (bruto/líquido), sem reporte/auditoria do bruto, sem mínimo garantido |
| 10 | Trial / período gratuito / implantação grátis | **NADA** | nenhum `trial` de fornecedor; match exige valor >0 | Mês a zero não fatura, não causa, não aparece na rendição — some do custo real do serviço |
| 11 | Contrapartida em obra/melhoria (fornecedor constrói/reforma em troca de prazo/exclusividade) | **NADA** | `contrapartida` = 0 | Obra recebida sem custo não capitaliza, não entra em fundo de inversión, não tem aceite/garantia ligados ao contrato |
| 12 | Parceria com comércio local (cupom/desconto ao residente via contrato do conjunto) | **SPEC (M30 Capa B/C) + RÓTULO** | M30 RN-8 cupom+rótulo; vitrine sem preço/cupom em código | Sem cupom resgatável, sem medição, sem regra de exclusividade/conflito com contrato vigente |
| 13 | Glosa / desconto por descumprimento de SLA *(adjacente, incluído por ser o único "desconto" desenhado)* | **SPEC (marketplace §8.1) + DOMÍNIO de tolerância** | `../marketplace/02:424,440-455`; `threeWayMatch` toleranceBps | Sem cláusula estruturada, sem cálculo, sem nota crédito de CxP em código; SLA do M24 é jsonb livre |

**Leitura da matriz:** dos 13 arranjos, **0 têm código operável**, 0 têm domínio que os aceite (o domínio
existente os rejeita), 5 têm algum desenho em spec (3, 7, 9, 12, 13 — e todos fora do contrato de
fornecedor ou bloqueados por gate), **8 são nada** (1, 2, 4, 5, 6, 8, 10, 11).

---

## 3. Como um desconto/permuta seria lançado hoje — e onde quebra

### 3.1 O caminho que as specs desenham (quando o dinheiro é dinheiro)

Segundo marketplace §7 + cobrança 05: OC × recebimento/aceite × fatura DIAN conferem (match 3 vias) →
causação gera lançamento (M13 PUC ou export Siigo/Helisa) com retenções → CxP aprovada (consejo acima
do umbral) → pagamento da conta da copropiedad com dupla autorização. Receita extra (exploração de bem
comum) entra **bruta**, com IVA 19% + factura electrónica quando é serviço a terceiro, retenção sofrida
projetada, e destino obrigatório: **100% do líquido ao Fondo de inversión y mejoras** (decisão Julio
2026-12-12), ledger append-only por fundo, linha informativa na cuenta de cobro. Glosa entra como nota
crédito ou desconto discriminado na CxP. Regras de ouro do desenho: *nenhuma receita extra sem ato e
sem fundo; preço bruto com líquido projetado; nunca abatimento silencioso na cuota* (05 §2.5/§5).

### 3.2 Onde quebra com desconto/permuta (hoje, e mesmo no desenho atual)

1. **Custo líquido sem receita bruta (a quebra-mãe).** Se a empresa de aseo cobra COP 8 mi em vez de
   10 mi porque usa o salão para treinar equipe / põe a marca na cancha, o sistema só enxerga — quando
   enxergar — uma fatura de 8 mi. Os 2 mi de exploração de bem comum **não viram receita**, não pagam
   IVA, não entram no fondo de inversión, não aparecem na rendição. Viola frontalmente o desenho do
   anexo 05 ("receita sem fundo não existe") e esconde do consejo/assembleia o preço real dos dois
   lados. É exatamente o "abatimento silencioso" que o 05 proíbe — só que do lado do custo.
2. **Fundo sem entrada / presupuesto mentiroso.** O presupuesto e a cuota variable (anexo 04) passam a
   refletir custo subsidiado sem registrar o subsídio: quando o arranjo vence, o custo "sobe" sem
   explicação; o fondo de inversión perde a entrada que financiaria a obra que a contrapartida prometeu.
   Comparar anos e administradoras vira impossível.
3. **Licitação incomparável.** M43 compara um escalar selado. Proposta A: 10 mi/mês. Proposta B:
   8 mi/mês + câmeras em comodato + 2 meses grátis + naming da cancha. No sistema, B é só "8.000.000"
   (ou o que o proponente decidir declarar) e o resto vive no PDF. A abertura em dupla protege o sigilo,
   mas a **comparabilidade** — razão de existir da licitação — não existe: não há valor presente,
   custo total do contrato nem valoração da perna em espécie. Pior: incentiva esconder preço em
   contrapartida não valorada, canal clássico de direcionamento.
4. **Match de 3 vias rejeita o arranjo.** Como visto em 1.3: desconto acima da tolerância, fatura zero
   (permuta total/trial) e quantidade bonificada são **erros** no domínio atual. Na prática o operador
   contornaria: fatura "cheia" com desconto fora do sistema, OC adulterada para o líquido, recebimento
   não registrado. Cada contorno destrói a trilha que o match existe para criar.
5. **Tributário/DIAN sem perna.** Exploração de bem comum a terceiro tem IVA 19% + FE (05 §2.3);
   permuta é, em substância, duas operações. Sem modelar a perna de receita, a copropiedad não fatura,
   não recolhe IVA, não sofre retenção projetada e a exógena não fecha com o contrato. (Tratamento
   fino = gate contador/asesor, não inventado aqui.)
6. **Ativo e responsabilidade órfãos (comodato/obra).** Equipamento em comodato não entra no
   inventário (M23), não tem responsável, seguro, manutenção nem devolução; obra de contrapartida não
   capitaliza nem gera garantia/aceite. Se o fornecedor sai, o conjunto descobre que a câmera, a
   lavadora ou a reforma "não eram dele" sem registro do que foi pactuado.
7. **Conflito de interesse invisível.** O desenho já proíbe comissão escondida do administrador
   (05 item 24: comissão é da copropiedad, declarada) e ranking pago disfarçado (blueprint #16).
   Permuta/desconto não registrado é o mesmo risco com outra roupa: benefício negociado fora do preço
   é onde o desvio mora, e hoje não há campo onde declará-lo.

---

## 4. Lacunas priorizadas (P0/P1/P2) com dono (time C)

> Prioridade = risco de o arranjo acontecer fora do sistema e corromper preço, fundo e licitação.
> Dono = time C que lidera o desenho; execução segue a hierarquia C/B/A/Worker da carta do time.

### P0 — sem isto, qualquer arranjo nasce fora do sistema

| # | Lacuna | Dono C | Depende de |
|---|---|---|---|
| P0-1 | **Modelo de preço composto do contrato** (M24 `contracts`): componente monetário + componentes não monetários valorados (espécie, meses grátis, comodato, obra, mídia), cada um com valor de referência, vigência e destino (fundo). Sem isso não há onde declarar permuta/desconto/bônus | System Designer C + Banco de Dados C | M24 sair do domínio órfão (tabela/rota) |
| P0-2 | **Oferta comparável na licitação M43**: payload selado passa a carregar preço composto estruturado e o sistema calcula custo total/valor presente comparável na abertura; contrapartida fora do payload = proposta incompleta | Design Patterns C + System Designer C | P0-1; regra "patrocinado fora de licitação selada" mantida |
| P0-3 | **Lançamento bruto dos dois lados**: custo bruto na CxP + receita bruta da contrapartida com destino ao fondo de inversión (ledger 05), nunca líquido silencioso; nota crédito/desconto discriminado como único redutor | Banco de Dados C + System Designer C | CxP/M13 existirem; fundo `inversion` sair do desenho |
| P0-4 | **Match que aceita o arranjo**: `threeWayMatch` e OC admitem desconto pactuado, fatura zero de permuta/trial e quantidade bonificada como casos tipados — não como divergência | Design Patterns C | P0-1 |

### P1 — sem isto, o arranjo registrado não é governável

| # | Lacuna | Dono C | Depende de |
|---|---|---|---|
| P1-1 | Condições de desconto estruturadas (volume/coletiva, fidelidade/renovação, pronto pago) com gatilho, apuração e teto — incluindo piso de tarifa mínima de vigilância | System Designer C | P0-1, P0-3 |
| P1-2 | Comodato ligado ao inventário M23: posse, responsável, seguro, manutenção, devolução e valor de uso mensal | Banco de Dados C | M23 recorte |
| P1-3 | Revenue share de serviço (não só arrendamento M51): base bruto/líquido, reporte do operador, auditoria, mínimo garantido, destino ao fundo | System Designer C + Banco de Dados C | M51/M30 decisões D-2/D-3/D-5 |
| P1-4 | Glosa/SLA estruturado: cláusula com % e teto, evidência (check-points/OT), contraditório 48h, nota crédito na CxP (marketplace §8.1 virar modelo) | Design Patterns C | SLA sair do jsonb livre do M24 |
| P1-5 | Trial/implantação grátis como período tipado do contrato (custo de referência visível na rendição, conversão/renovação sem surpresa) | System Designer C | P0-1 |

### P2 — valor real, mas depois da fundação

| # | Lacuna | Dono C | Depende de |
|---|---|---|---|
| P2-1 | Patrocínio/naming como perna de contrato de fornecedor (além da venda separada de mídia do item 34), com assembleia e prazo revogável | System Designer C | Gate G-ADS (M29) |
| P2-2 | Parceria comércio local operável: cupom resgatável, medição, exclusividade e conflito com contrato vigente (M30 Capa B/C) | Design Patterns C | M30 sair da spec; D-2/D-3 |
| P2-3 | Contrapartida em obra com aceite, garantia e capitalização ligadas ao contrato e ao fondo de inversión | Banco de Dados C + System Designer C | P0-3, M11/M23 |
| P2-4 | Seed demo e telas de comparação/contrato com preço composto (hoje: zero seed de fornecedor, tela só de valor único) | Design Patterns C | P0-1/P0-2 |

---

## Números crus

- **13 arranjos** avaliados (12 pedidos + glosa/SLA adjacente).
- **0 com código operável** · **0 com domínio que os aceite** (o domínio M24 os rejeita) ·
  **5 só spec/desenho** (desconto coletiva, patrocínio/naming como receita, revenue share M51/M30,
  comércio local M30, glosa marketplace) · **8 nada** (permuta total, permuta parcial, fidelidade,
  pronto pago, bônus em espécie, comodato, trial, contrapartida em obra).
- Termos com **zero ocorrências** em código+docs+desenhos: permuta, barter, canje, trueque, comodato,
  bonificação, rebate, in-kind, sponsorship, contrapartida (10 termos).
- Oferta de licitação hoje = **1 escalar** (`amount_minor`) + PDF; contrato M24 planejado =
  vigência + SLA jsonb + teto, **0 campos** de arranjo; CxP/fundos `inversion` = **0 tabelas** em código
  (financeiro responde 501; fundos só domínio imprevistos/extraordinário).
- Patrocínio em código = **1 rótulo** ("Patrocinado", portal Wi-Fi) + **1 camada recusada** (M6).

*Assinam: System Designer C · Banco de Dados C · Design Patterns C — times GestiaPH sob coordenação da Lume.*
