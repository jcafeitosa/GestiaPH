# GestiaPH — Cobertura total, Frente B: dinheiro, pessoas, legal

**Data:** 2026-12-12 · **Natureza:** varredura de cobertura + desenho das lacunas
reais. Não é implementação, não é assessoria jurídica/contábil colombiana e não
edita backlog nem relatório-mestre — é o anexo da Frente B para a coordenação
(Lume) reconciliar. Produto es-CO, código EN, documentação pt-BR.

**Fontes lidas:** cobrança (`gestiaph-cobranca-residentes-relatorio.md` +
`../cobranca/01–05`), inadimplência (relatório + `../inadimplencia/01–05`),
parcerias/permuta (relatório + `../parcerias/01–03`), pontuação, faltas,
contestação e autonomia (relatórios-mestre), blueprint `03-servicos-dinheiro-legal.md`
(E01–E17), specs-stub `spec-b1-dinheiro-cartera-recaudo.md`,
`spec-b2-contabil-dian.md`, `spec-b2-juridico-convivencia.md`,
`spec-b2-seguros-patrimonio-sgsst.md`, `spec-b1-assembleia.md`,
`06-backlog-ondas.md` e `07-decisoes.md` (D1–D19, gates de asesor).

## 0. Veredito em uma página

A Frente B tem **dois andares muito diferentes**:

1. **Andar desenhado de verdade (spec executável):** cobrança aos residentes
   (cuota fija, cuota variable, fundos, receitas extras), inadimplência,
   permuta/contrapartidas e o bloco de pessoas (pontuação, faltas, contestação,
   autonomia do agente). São os temas que receberam ordem direta do Julio em
   2026-12-12 e ganharam anexos com tabelas, contratos, rotas, seed, testes e
   aceite. **Código operável, porém, é ~zero** nesses temas: domínio órfão
   testado (M8/M9/M24/M52 parcial), 0 tabelas de cartera, `payment_intents` e
   webhook Wompi desligados nas duas pontas.
2. **Andar só resumido (blueprint E01–E17 + spec-stub de 17 linhas):**
   tesouraria/conciliação, contabilidade/DIAN, jurídico geral, convivência,
   seguros/sinistro, patrimônio, SG-SST, assembleia, handover, censos, revisor
   fiscal, M77 cumplimiento e M78 ambiental. O blueprint 03 §3–§4 dá escopo,
   tabelas candidatas, telas, contratos candidatos, seed, testes e aceite em
   ~10 linhas por épico — isso é **resumo de spec, não spec executável**: um
   Worker ainda teria de adivinhar estados, invariantes, permissões por parte,
   formatos de arquivo, regras de cálculo e bordas. As `spec-b*.md` são stubs
   genéricos idênticos (17 linhas) que apontam para o resumo; não acrescentam
   desenho. **É aqui que estão as lacunas reais da Frente B** — não em tema
   ausente do catálogo, mas em profundidade insuficiente para codar sem
   reinventar.

Regra de leitura usada nesta varredura (mesma do blueprint 03 §0):
**código** = operável ponta a ponta · **spec pronta** = Worker/B codifica sem
adivinhar (tabelas+RLS, contratos, rotas, telas, seed, testes, aceite) ·
**resumo** = E01–E17 do blueprint 03 (direção certa, detalhe faltando) ·
**só nomeado** = aparece em catálogo/backlog sem desenho · **ausente/fora** =
não existe ou foi recusado por decisão registrada.

**Matriz de partes (princípio do ecossistema, Julio 2026-12-12 14:27):**
presente e explícita em inadimplência (12 partes, 9 tensões, 24 deltas) e
permuta (10 partes); presente por vínculo/regime em pontuação (56 tipos, 4
regimes), faltas (matriz falta×vínculo) e contestação (por vínculo);
presente por domínio em autonomia (139 ações, 11 domínios). **Faltante como
matriz explícita** em cobrança/fundos/receitas extras (há permissões por papel
no anexo 05, mas não interesses/direitos/deveres/contestação por parte) e em
todos os temas do andar resumido. Cada lacuna da §2 traz a matriz de partes
mínima que a spec detalhada deve fechar.

## 1. Matriz de cobertura

| # | Tema | Estado | Código hoje | Dono / onda (backlog) | Matriz de partes | Spec existente (apontar, não duplicar) |
|---|---|---|---|---|---|---|
| 1 | Cuota fija mensual (presupuesto÷12×coeficiente) | **Spec pronta** | 0 tabelas; domínio M8 órfão testado | Banco de Dados C · B1.3, Onda 1 | Faltante explícita (ver G-B14) | `../cobranca/02,03`; relatório-mestre |
| 2 | Cuota variable por liquidación de costos (banda, evidência, defasagem) | **Spec pronta** (delta sem tabela nova) | 0 | System Designer+FDE C · B1.3, Onda 1 | Faltante explícita | `../cobranca/04` (+03) |
| 3 | Fundos (imprevistos ≥1%, inversión y mejoras, estabilização, operativo) | **Spec pronta** | 0; M45 domínio órfão | Banco de Dados C · B1.3, Onda 1 | Parcial (permissões anexo 05) | `../cobranca/05` |
| 4 | Receitas extras (36 receitas, IVA/FE, destinação) | **Spec pronta**; emissão FE depende de B2.1/PT | 0 | FDE+Segurança C · B1.3 desenho, exploração E17 Onda 3 | Parcial (idem) | `../cobranca/05`; gate fiscal do split ADS |
| 5 | Inadimplência / gestão de mora (E0–E8, Ley 2300, acordo, hardship) | **Spec pronta** (fatia do M8, sem módulo novo) | 0 tabelas/telas/seed; 97 testes órfãos | FDE C · B1.5 Onda 1 (corte) + B2.2 jurídico | **Presente: 12 partes** | `../inadimplencia/01–05`; gate G-MOR |
| 6 | Permuta, descontos, contrapartidas em contratos | **Spec pronta** (extensão M24+M43+M8/M45) | 0/13 arranjos; M43 só preço escalar | SD/Architect C · B2.11 | **Presente: 10 partes** | `../parcerias/01–03`; gate G-PAR |
| 7 | Pontuação de colaboradores (base 1000, M52) | **Spec pronta** | Workforce parcial (0101, seed); ledger 0% | Banco de Dados C · B2.9, Onda 2 | Presente por regime (56 tipos, 4 regimes) | Relatório pontuação + anexos `../pontuacao/` |
| 8 | Faltas e consequências (204 faltas, 4 níveis) | **Spec pronta** | 0 | FDE+SD C · B2.9, Onda 2 | Presente (falta×vínculo) | Relatório faltas + `../faltas/`; gate G-FAL |
| 9 | Contestação de pontos / avaliação do responsável | **Spec pronta** | 0 | Architect+DB C · B2.9, Onda 2 | Presente por vínculo | Relatório contestação + `../contestacao/` |
| 10 | Autonomia do agente (A/B/C/C⊘/D, policy engine) | **Spec pronta** (transversal M34+M36+M74) | 0 (audit M34 é fundação B0.6) | Architect+DB C · transversal | Presente por domínio (139 ações) | Relatório autonomia + `../autonomia/`; gates G-AUT-1/2 |
| 11 | Paz y salvo / estado de conta / certificado de dívida | **Spec pronta como fatia** (limpo, com ressalva, certificado; saldo zero p/ notarial) | Só assunto de fixture | Banco de Dados/FDE C · B1.3/B1.5, Onda 1 | Dentro das 12 partes da inadimplência | Cobrança 02/03, inadimplência 03/04, blueprint E03. Delta de verificação pública: G-B13 |
| 12 | Orçamento anual (elaboração, aprovação, reforma, execução) | **Parcial**: objeto e derivação da cuota na spec de cobrança; processo orçamentário só no resumo E01/E05 | `presupuesto` = 0 arquivos | Banco de Dados C · B1.3/B1.7, Onda 1 | Faltante | Cobrança 02/03/04; blueprint §3.1, E01, E05 → G-B2 |
| 13 | Tesouraria, bancos, conciliação, CxP, caixa menor, fluxo | **Resumo** E02 (tabelas candidatas, sem formato de extrato, matching, dupla autorização detalhada) | `payment_intents` (0100) sem chamador; webhook só armazena | Integrações C · B1.4, Onda 1 | Faltante | Blueprint §3.1, E02; stub `spec-b1-dinheiro…` → G-B1 |
| 14 | Contabilidade NIIF/PUC, DIAN, retenções, exógena, FE exploração, Siigo/Helisa | **Resumo** E07; PT DIAN não assinado (D7) | M13 25% domínio, M47/M48 5%, INT-DIAN stub | Banco de Dados C · B2.1, Onda 2 | Faltante | Blueprint §3.2, E07; stub `spec-b2-contabil-dian` → G-B3 |
| 15 | Provisão de cartera e castigo contábil | **Só nomeado** com regra (evidência objetiva NIIF; castigo ≠ condonação, `debt_extinguished=false`) | 0 | Banco de Dados+contador · B2.1 (com B1.5) | Parcial (contador/revisor nas 12 partes) | Inadimplência 02/03/04 → desenho contábil em G-B3 |
| 16 | Jurídico: cobro jurídico | **Spec pronta na fatia de mora** (título art. 48, dossiê, prescrição 5+5) | M22 0% | FDE C · B2.2, Onda 2 | Dentro das 12 partes | Inadimplência 02–04; blueprint E08 |
| 17 | Jurídico geral (conceitos, tutelas, petições, prazos, minutas) | **Resumo** E08 (2 linhas) | 0 ocorrências | FDE C · B2.2, Onda 2 | Faltante | Blueprint §3.4, E08 → G-B4 |
| 18 | Convivência (manual versionado, comitê, sanção/multa c/ devido processo) | **Resumo** E09; tetos de multa na cobrança | M25 0% | System Designer C · B2.3, Onda 2 | Faltante | Blueprint §3.4, E09; cobrança 01 (multas) → G-B4 |
| 19 | Seguros (póliza obrigatória art. 15, complementares, renovação) + **sinistro** | **Resumo** E10; sinistro só nomeado (aviso→indenização→tesouraria) | M26 0% | System Designer C · B2.4, Onda 2 | Faltante | Blueprint §3.5, E10; stub `spec-b2-seguros…` → G-B5 |
| 20 | Patrimônio / inventário de bens comuns | **Resumo** E10 (liga manutenção preventiva e valor segurado) | M23 0% | System Designer C · B2.4, Onda 2 | Faltante | Blueprint §3.5, E10 → G-B5 |
| 21 | SG-SST (M76 novo) | **Resumo de mínimo viável** E11; completo não desenhado | Sem dono hoje (RF-150/#422) | FDE C · B2.5, Onda 2 | Faltante | Blueprint §3.6, E11 → G-B6 |
| 22 | Assembleia (convocação, poderes, quórum coeficiente, voto único, ata hash, impugnação, evento avulso) | **Resumo** E04; atos que legitimam cobrança/fundos já pressupõem a assembleia | M10 15% domínio, M46 15% shell, M65 LiveKit 60% sem assembleia | System Designer C · B1.6, Onda 1 | Faltante | Blueprint §3.3, E04; stub `spec-b1-assembleia` → G-B7 |
| 23 | Folha / PILA / nómina electrónica | **Fora por decisão** (D11, ADR-007); export de novedades só no resumo E14 | M39 12% fora da main (#514) | Banco de Dados C · B2.9, Onda 2 | Faltante (empregador×contador×colaborador) | Blueprint §3.9, E14, §7 → G-B8 (execução recusada, export desenhado) |
| 24 | Handover / traspaso de administradora (+ provisória, recebimento do construtor) | **Resumo** E13 | M31 8% spec | System Designer C · B2.8, Onda 2 | Faltante | Blueprint §3.8, E13 → G-B9 |
| 25 | Censos (pet, veículo, ocupação, bicicletas/depósitos, trabalhadores da unidade, apoio emergência) + trasteos/obras/parqueadero | **Resumo** E12 | M18 0%, M56 5% | FDE C · B2.7, Onda 2 | Faltante | Blueprint §3.7, E12 → G-B10 |
| 26 | Revisor fiscal (eleição, leitura financeira, plano, achados, dictamen) | **Resumo/nomeado** E13; hoje só role | Role sem fluxo | System Designer C · B2.8, Onda 2 | Parcial (nas 12 partes da mora) | Blueprint §3.8, E13 → G-B9 |
| 27 | Cumplimiento M77 (alcaldía/certificado, SARLAFT triagem, RNBD, direitos Ley 1581) | **Só nomeado** (catálogo 77 + linha B2.6) | 0 | Segurança C · B2.6, Onda 2 | Faltante | Blueprint 01 §2 (M77), 03 §3.4/§3.8, backlog B2.6 → G-B11 |
| 28 | Ambiental M78 (resíduos, reciclagem, shut, consumo bem comum) | **Só nomeado** (catálogo + linha B3.4) | 0 | System Designer C · B3.4, Onda 3 | Faltante | Blueprint 01 §2 (M78), backlog B3.4 → G-B12 |
| 29 | Rendição de contas e aprovações do conselho | **Resumo** E05 (criar aprovação M36 ausente, #536) | M32 15% fixture, M36 sem criar | System Designer C · B1.7, Onda 1 | Faltante | Blueprint §3.1, E05 → fecha com G-B1/G-B2 (não duplicar épico) |

**Leitura dos números da matriz:** 29 temas · **11 spec pronta** (1–11, com 11
como fatia) · **1 parcial** (12) · **13 resumo E01–E17** (13, 14, 17–26, 29) ·
**3 só nomeados** (15, 27, 28) · **1 fora por decisão com export a desenhar**
(23) · **0 completos em código** · matriz de partes explícita em **6/29**
temas. Os stubs `spec-b*.md` (5 arquivos × 17 linhas, texto genérico idêntico)
não mudam nenhum estado acima — registram dono e aceite em uma frase.

**Inconsistência encontrada na varredura (higiene, G-B15):** o relatório-mestre
de cobrança recomenda **bloquear** cuota igual para todas/por tipo como expensa
(risco alto, caso Manizales 2020 citado nas fontes), mas a spec executável
`../cobranca/03` ainda descreve variantes A2/A3 (igual/por tipo) como
"variante declarada com base registrada" e usa letras A/B que o anexo 04 já
aposentou (`fixed` × `variable_liquidation`). Antes de codar B1.3, a spec
precisa ser reconciliada com o relatório — senão o Worker implementa a
variante que o desenho jurídico recusou.

## 2. Lacunas reais — brainstorm, veredito, desenho e spec executável

Convenções de todas as lacunas: tabelas com `coproperty_id`, FK composta de
tenant, **RLS regra C `TO gestiaph_app` + FORCE RLS**, dinheiro em pesos
inteiros (centavos onde a spec de cobrança já usa), ledger append-only onde
move dinheiro/direito, `audit_log` M34 em toda escrita financeira/de direito,
notificação M74 (Baileys D6, opt-in) ao residente afetado, contratos Zod em
`packages/contracts` com parse runtime, rotas `/v1/...` es-CO na copy e EN no
código, seed demo realista, testes cross-tenant + cross-papel, migration só no
slot confirmado da fila viva. Estimativa em sem-equipe (time completo da
disciplina), **incremental sobre o resumo E01–E17** — não somar ao backlog sem
deduplicar com o tamanho L/XL já lançado em B1/B2. Gate jurídico CO: citar só
o que as fontes já dizem e marcar validação pendente; nenhuma lei inventada.

### G-B1 · Tesouraria, bancos, conciliação e CxP (B1.4 / E02)

- **Brainstorm:** (a) só recaudo online e deixar banco no Excel — recusado: é
  exatamente o núcleo fiduciário que o concorrente vende e onde mora o risco
  "dinheiro na conta errada"; (b) open banking desde o piloto — recusado por
  ora, o blueprint já decide extrato importado no piloto; (c) tesouraria como
  módulo novo — recusado, dono é M9+M35+M45+M55 como no E02.
- **Veredito:** entra, Onda 1, é metade do "mês fecha sem Excel" (B1.3+B1.4).
  Sem conciliação desenhada, a spec de cobrança fecha a cuota mas não prova
  que o dinheiro entrou.
- **Desenho:** contas bancárias **da copropiedad** (merchant/credencial por
  NIT, nunca conta da plataforma/administradora); importação de extrato com
  perfil por banco (layout configurável, hash do arquivo, reimportação
  idempotente); matching em cascata determinística (referência de recaudo →
  valor+unidade+data → sugestão do agente faixa B, humano confirma);
  não-identificado vira exceção com dono e prazo, nunca ajuste silencioso;
  CxP nasce do contrato/OC (M43/M24, incl. contrapartida da permuta) →
  causação → aprovação M36 por teto → pagamento com **dupla autorização**
  (prepara ≠ autoriza, faixa C do agente: nunca débito automático); caixa
  menor com teto, suporte e arqueo; fluxo de caixa projetado (recaudo
  esperado pela aging da mora × compromissos); fechamento de mês com trava
  (período fechado estorna, não edita) alimentando rendição E05 e journal E07.
- **Matriz de partes a fechar:** copropiedad/consejo (aprova teto, vê fluxo),
  administrador (prepara), administradora L1 (exceções multi-conjunto, sem
  custódia), residente (comprovante do seu pagamento), fornecedor (estado do
  seu CxP, sem ver caixa alheio), contador/revisor (leitura conciliada),
  banco/pasarela (webhook assinado, settlement), plataforma (sem acesso
  nominal a saldo — mesmo padrão da mora).
- **Spec executável:** tabelas `bank_account`, `bank_statement_import`,
  `bank_statement_line`, `reconciliation_match`, `payable`,
  `payable_approval`, `petty_cash_fund`, `petty_cash_entry`, `month_close`
  (+ estende `payment_intents` com `unit_id`/`charge_id`); invariantes:
  linha de extrato casa no máximo 1×, soma dos matches = valor da linha,
  pagamento CxP sem 2 autorizações distintas impossível, mês fechado rejeita
  escrita; contratos `BankStatementImport`, `ReconciliationMatch`,
  `PayableApproval`, `MonthClose`; rotas `POST /v1/bank-statements/import`,
  `POST /v1/reconciliation/matches`, `POST /v1/payables/:id/approve`,
  `POST /v1/month-close`; telas ADM exceções multi, CON conciliação/CxP/fluxo,
  GOV aprovar acima do teto, RES comprovante, PC estado do pagamento; seed:
  extrato sintético com match exato, parcial, duplicado, não identificado e
  CxP de vigilância/aseo/ascensor; testes: reimportação idempotente, webhook
  repetido não duplica, credencial de um NIT não cobra outro tenant,
  cross-tenant de extrato; **aceite:** mês real conciliado sem planilha,
  diferença não identificada com dono/prazo visível ao conselho.
- **Dono C:** Integrações/API (Banco de Dados + Segurança apoio) · **Onda 1**
  · **~14 sem-equipe** incrementais.

### G-B2 · Orçamento anual como processo (delta B1.3/B1.7, E01/E05)

- **Brainstorm:** orçamento só como número que gera cuota (já na spec de
  cobrança) × orçamento como ciclo governado (elaboração por rubrica PUC,
  cenários IPC/SMLMV, discussão, aprovação em assembleia, reforma no meio da
  vigência, execução vs. aprovado, rendição). Só o segundo sustenta cuota
  variable (banda aprovada em ata), fundo ≥1% e extraordinária.
- **Veredito:** delta entra na Onda 1 junto de B1.3; não é épico novo.
- **Desenho:** estados `draft → in_review (consejo) → approved (ata E04) →
  in_force → reformed/closed`; rubrica ligada a conta PUC e à classe do
  método variável (fixo/semifixo/variável medido/evento/estacional/não
  liquidável); cenário de reajuste é simulação, nunca reajuste automático;
  reforma exige novo ato (assembleia; 70% quando a fonte de cobrança indica
  para extraordinária/despesa não necessária) e vigência só futura; desvio
  por rubrica com alerta e explicação obrigatória na rendição; pronto pago
  orçado como linha (desconto não orçado = déficit disfarçado, fontes de
  cobrança).
- **Partes:** administrador elabora, consejo revisa, assembleia aprova,
  residente lê versão aprovada e execução agregada, contador valida rubro
  PUC, revisor fiscal lê sem editar, administradora L1 compara conjuntos só
  em agregado.
- **Spec:** estende tabelas de orçamento da spec de cobrança com
  `budget_version`, `budget_scenario`, `budget_execution_snapshot`;
  invariante: cuota só emite contra orçamento `in_force` (ou banda do
  variável); rotas `POST /v1/budgets/:id/submit|approve|reform`,
  `GET /v1/budgets/:id/execution`; telas CON elaboração/execução, GOV
  aprovação, RES orçamento aprovado legível; seed: orçamento com reforma no
  mês 7 e desvio explicado; testes: reforma retroativa rejeitada, emissão
  sem orçamento aprovado rejeitada; **aceite:** assembleia aprova orçamento
  que vira objeto e a rendição do mês bate rubrica a rubrica.
- **Dono C:** Banco de Dados (FDE apoio) · **Onda 1** · **~6 sem-equipe**.

### G-B3 · Contabilidade, DIAN, provisão e castigo (B2.1 / E07)

- **Brainstorm:** (a) livro interno completo primeiro — recusado por D18
  (export/sync Siigo/Helisa primeiro, livro coexiste na Onda 2); (b) só export
  para sempre — recusado, sem journal gerado de evento a rendição e o revisor
  ficam reféns do contador externo; (c) FE para cuota — recusado nas fontes:
  quota é cuenta de cobro, FE só da exploração de zonas comuns.
- **Veredito:** entra Onda 2 em duas vias que coexistem (blueprint §3.2), com
  a provisão/castigo desenhados aqui — hoje só nomeados na inadimplência.
- **Desenho:** PUC PH parametrizado (Grupo 2 NIIF / Grupo 3 NIF conforme a
  copropiedad, como dizem as fontes); journal de partida dobrada **gerado
  dos eventos** (liquidação, recaudo, CxP, permuta dois lados, receita extra,
  folha externa importada), lançamento manual só do contador com suporte;
  período com fecho/trava e estados financeiros; retenções na fonte/ICA na
  CxP e informação exógena (PH não contribuinte no objeto, agente de
  retenção — art. 33 citado nas fontes); FE só exploração com IVA via PT
  (D7: manual declarado no piloto, PT assinado antes da Onda 2); import/export
  `.xlsx` Siigo/Helisa com amostra oficial do contador do piloto;
  **provisão de cartera** por evidência objetiva (aging da mora, acordo
  quebrado, jurídico) com política versionada aprovada por consejo/contador,
  **castigo** como ato contábil que não extingue a dívida
  (`debt_extinguished=false`, sem DELETE, recuperação posterior reverte);
  OCR de fatura de fornecedor só com provedor e amostra real (D8).
- **Partes:** contador (dono do journal/fecho), administrador (eventos, não
  digita), consejo (estados), revisor fiscal (leitura + dictamen, G-B9),
  assembleia (aprova estados), residente (estados publicados, sem dado
  nominal alheio), DIAN/PT (FE/exógena), fornecedor (certificado de retenção),
  plataforma (sem lançamento em nome do tenant).
- **Spec:** tabelas `chart_account`, `journal_entry`, `journal_line`,
  `accounting_period`, `tax_withholding`, `withholding_certificate`,
  `exogenous_report`, `electronic_invoice`, `erp_sync_run`,
  `provision_policy`, `provision_entry`, `writeoff_entry`; invariantes:
  partida dobrada fecha sempre, período fechado trava, quota nunca gera FE,
  provisão sem política vigente não lança, castigo não apaga cargo; contratos
  `JournalEntry`, `PeriodClose`, `ErpSyncExport`, `ProvisionRun`; rotas
  `POST /v1/journal-entries`, `POST /v1/accounting-periods/:id/close`,
  `POST /v1/erp-sync/export`, `POST /v1/provisions/run`; telas CNT
  multi-conjunto, CON/GOV estados, ADM semáforo tributário; seed: mês
  E01+E02 virando journal + retenção em CxP de vigilância + provisão de
  cartera +90; testes: journal de permuta com os dois lados brutos, FE
  recusada para cuota, export bate com journal; **aceite:** contador fecha e
  gera exógena/retenções sem redigitar; divergência com Siigo explicada linha
  a linha. **Gate:** contador CO valida PUC, retenções, exógena e política de
  provisão antes de vender validade; PT DIAN é bloqueio externo registrado.
- **Dono C:** Banco de Dados (Integrações + FDE apoio) · **Onda 2** ·
  **~20 sem-equipe** (maior lacuna da frente).

### G-B4 · Jurídico geral e convivência (B2.2/B2.3, E08/E09)

- **Brainstorm:** cobro jurídico já tem spec na fatia de mora; o que falta é
  (a) gestão jurídica geral (conceitos, petições, tutelas, representação,
  prazos) e (b) convivência com devido processo que termina em multa na
  cartera. Alternativa "só dossiê de cobro" deixa tutela/prazo em email do
  administrador — recusada; alternativa "escritório próprio" recusada nas
  fontes (plataforma não advoga, advogado parceiro classe condomínio assina).
- **Veredito:** entra Onda 2; sanção sem devido processo é proibida por
  desenho (multa direta na fatura é divergência mercado×lei já recusada na
  pesquisa de cobrança).
- **Desenho:** caso jurídico genérico com tipo, contraparte, prazos com
  alerta M44/M74, documentos M16, honorários/gastos por caso e estado;
  convivência: manual/regulamento versionado e publicado (vigente único por
  data), queixa → descargos → comitê de convivencia → mediação registrada →
  sanção/multa dentro dos tetos das fontes (2× expensa mensal por multa, 10×
  somadas, nunca bloquear bem essencial) → recurso; multa só vira `charge`
  com origem rastreável ao processo concluído; ruído/mascota/parqueadero
  ligam aos censos G-B10 sem expor dado além do caso.
- **Partes:** residente reclamante e reclamado (descargos, recurso, privacidade
  mútua), comitê/consejo (decide, não expõe), administrador (instrui),
  advogado parceiro (conceito/assinatura), administradora L1 (recorrência
  agregada), plataforma (registro, nunca juiz — mesmo padrão da contestação
  de pontos).
- **Spec:** tabelas `legal_case` (estende o de cobro), `legal_deadline`,
  `legal_document_ref`, `regulation_version`, `coexistence_case`,
  `coexistence_hearing`, `sanction`; invariantes: sanção sem descargos
  impossível, multa acima do teto rejeitada no banco, manual vigente único;
  rotas `POST /v1/legal-cases`, `POST /v1/coexistence-cases`,
  `POST /v1/coexistence-cases/:id/sanction`; telas CON casos/comitê, GOV
  comitê, RES manual/descargos/recurso, PC advogado; seed: ruído com
  mediação, sanção com recurso, tutela com prazo; testes: multa sem processo
  impossível, prazo vencendo alerta, cross-papel reclamante×reclamado;
  **aceite:** caso real com trilha completa e zero multa manual fora do fluxo.
  **Gate:** advogado CO valida plantillas, tetos e rito antes de ativar
  sanção em tenant real (mesma lógica do G-MOR/G-FAL).
- **Dono C:** FDE (jurídico) + System Designer (convivência) · **Onda 2** ·
  **~14 sem-equipe**.

### G-B5 · Seguros, sinistro e patrimônio (B2.4 / E10)

- **Brainstorm:** póliza como PDF anexado (estado atual implícito) × póliza
  como objeto com cobertura, valor segurado vs. avalúo, vigência, prêmio no
  orçamento/CxP e semáforo 60/30/15; sinistro como email ao corretor × fluxo
  aviso→documentos→estado→indenização→tesouraria/fundo. PDF/email recusados:
  vencimento descoberto por acaso é o risco que o E10 nomeia.
- **Veredito:** entra Onda 2; corretor parceiro contrata/assina, plataforma
  prepara cotação comparável e registra (receita R5 declarada, sem take
  oculto).
- **Desenho:** póliza obrigatória incêndio/terremoto (art. 15 citado nas
  fontes) e complementares (RC, água, manejo, equipamentos); alerta de
  subseguro (valor segurado < avalúo do inventário); sinistro com checklist
  documental por tipo, prazos da seguradora como configuração, indenização
  entra na tesouraria com destinação registrada (reparação/fundo, nunca caixa
  livre sem ato); patrimônio: inventário de bens comuns com foto, estado,
  responsável, baixa com aprovação, vínculo com manutenção preventiva,
  check-points QR do ativo e entrega no handover G-B9.
- **Partes:** consejo (cobertura vs. avalúo), administrador (aviso de
  sinistro), corretor/seguradora (cotação, estado), residente afetado (estado
  do seu sinistro, sem dado de terceiros), contador (prêmio/indenização),
  fornecedor de reparação (OT ligada), plataforma (semáforo, não vende
  póliza por conta própria).
- **Spec:** tabelas `insurance_policy`, `insurance_coverage`,
  `insurance_claim`, `claim_document`, `common_asset`, `asset_disposal`;
  invariantes: preventivo/certificado vencido não fecha como cumprido,
  indenização sem destinação não baixa, baixa de ativo sem aprovação
  impossível; rotas `POST /v1/insurance-policies`, `POST /v1/insurance-claims`,
  `PATCH /v1/insurance-claims/:id/stage`; telas ADM semáforo legal multi, CON
  patrimônio/sinistros, GOV cobertura, PC corretor, RES aviso; seed: póliza
  vencendo em 45 dias, sinistro de água, inventário com baixa aprovada;
  testes: alerta 60/30/15, subseguro alerta, cross-tenant; **aceite:**
  renovação real com cotação comparável registrada e nenhum vencimento legal
  descoberto por acaso.
- **Dono C:** System Designer (FDE apoio) · **Onda 2** · **~10 sem-equipe**.

### G-B6 · SG-SST completo — M76 (B2.5 / E11)

- **Brainstorm:** mínimo viável do E11 (perigos, plano, exames, EPP,
  incidentes, contratistas) × SG-SST completo por tamanho/risco (Decreto
  1072/2015, Res. 0312/2019 citados nas fontes): política, objetivos,
  indicadores, comitês (COPASST/vigia, convivencia), capacitação, gestão de
  mudanças, auditoria anual, revisão pela direção, plano de emergência ligado
  a E16. Consultoria SST própria recusada nas fontes; especialista parceiro
  assina o conteúdo técnico.
- **Veredito:** entra Onda 2 como módulo M76 com o mínimo operável **e** o
  mapa do completo como configuração por tamanho/risco — sem prometer
  cumprimento que depende de especialista.
- **Desenho:** matriz de perigos por posto/área ligada a check-points e
  pontuação D7; plano anual com responsáveis e evidência; exames só
  estado/vencimento (**nunca diagnóstico**); EPP/dotação com entrega assinada;
  investigação de incidente/acidente com ações corretivas; verificação de
  contratista (PILA, pólizas, SST) como condição para OT/contrato — altura e
  elétrico sem verificação não autorizam; indicadores mínimos e semáforo
  junto a póliza/ascensor/contratos; acidente grave escala para humano e
  autoridade (faixa D da autonomia), agente nunca classifica gravidade legal.
- **Partes:** colaborador (exame/EPP/capacitação próprios), empregador
  (copropiedad/administradora/empresa — quem emprega responde), consejo
  (indicadores agregados), contratista (comprova), especialista SST parceiro
  (conteúdo), ARL/autoridade (externos, registro), residente (só aviso de
  obra/risco que o afeta).
- **Spec:** tabelas `sst_risk_matrix`, `sst_plan_item`, `sst_committee`,
  `training_record`, `medical_exam_status`, `ppe_delivery`, `sst_incident`,
  `contractor_compliance`; invariantes: diagnóstico sem coluna para existir,
  OT de altura sem compliance vigente rejeitada; rotas `POST /v1/sst/plan-items`,
  `POST /v1/contractors/:id/compliance`, `POST /v1/sst/incidents`; telas ADM
  semáforo SST multi, CON plano/vencimentos, PC especialista/contratista, GOV
  indicadores; seed: porteiro/todero com exame e EPP, contratista de fachada
  com PILA vencida bloqueado; testes: OT bloqueada, exame vencido alerta,
  cross-tenant; **aceite:** auditoria SST de conjunto empregador respondida
  com registros da plataforma, sem pasta paralela. **Gate:** especialista SST
  CO valida matriz/plano por tamanho/risco antes de vender cumprimento.
- **Dono C:** FDE (Segurança + SD apoio) · **Onda 2** · **~14 sem-equipe**.

### G-B7 · Assembleia detalhada e matriz de partes (B1.6 / E04)

- **Brainstorm:** assembleia é a cunha comercial (evento avulso R1) e o ato
  que legitima orçamento, fundo, extraordinária, destinação de receita extra
  e permuta faixa C — mas só tem resumo E04. Alternativas: só presencial com
  ata em Word (recusada, é o estado atual); voto virtual sem gate (recusado
  nas fontes: voto virtual/poder é gate de asesor em `07-decisoes.md` §C).
- **Veredito:** entra Onda 1 com spec detalhada antes de vender evento;
  impugnação e maiorias qualificadas são o produto, não enfeite.
- **Desenho:** convocação com pauta/documentos e recibo por canal M74;
  snapshot auditado de coeficientes congelado; poderes digitais com limite
  por apoderado conforme regulamento (configuração); paz y salvo/voz e voto
  conforme norma — padrão seguro das fontes de mora: moroso vota, sinalização
  privada à mesa; check-in presencial + virtual LiveKit M65; quórum por
  coeficiente ao vivo; maiorias simples/qualificadas por tipo de decisão
  (incl. 70% dos coeficientes totais onde as fontes exigem); voto único por
  unidade entre presencial/virtual/poder, secreto quando aplicável sem perder
  auditoria de quórum; ata gerada da sessão, assinada, hash-chain M34,
  publicada com recibo; janela de impugnação registrada; tarefas derivadas
  (orçamento aprovado vira objeto G-B2, contrato autorizado vira CxP G-B1);
  modo evento avulso para não-cliente sem contaminar o tenant.
- **Partes:** copropietário residente/não residente (convocação, poder, voto,
  ata, impugnação), arrendatário (voz conforme regulamento, sem voto de
  proprietário), apoderado (limite), consejo/presidente/secretário (condução,
  assinatura), administrador (convoca, não vota pelo conjunto), revisor
  fiscal (dictamen na ordinária), administradora L1 (calendário multi),
  plataforma (evento, faturamento, nunca voto — faixa C).
- **Spec:** tabelas `assembly`, `assembly_agenda_item`, `assembly_document`,
  `coefficient_snapshot` (reusa cobrança), `proxy_power`,
  `assembly_attendance`, `ballot`, `vote`, `assembly_minutes`,
  `assembly_challenge`; invariantes: voto duplicado presencial+virtual
  impossível, poder acima do limite rejeitado, ata imutável após assinatura,
  quórum por coeficiente nunca por cabeça; rotas `POST /v1/assemblies`,
  `POST /v1/assemblies/:id/proxies`, `POST /v1/assemblies/:id/votes`,
  `POST /v1/assemblies/:id/minutes/sign`; telas ADM calendário multi, CON
  conduzir, GOV pauta/ata, RES convocação/poder/votar/ata, PLAT evento;
  seed: ordinária com orçamento, poder, voto secreto e qualificado, 2ª
  convocação; testes: quórum, poder, voto único, ata hash; **aceite:**
  assembleia real (ou réplica com coeficientes reais) sem ata paralela em
  Word. **Gate:** asesor CO valida voto virtual, poder e maiorias antes de
  prometer validade (07 §C).
- **Dono C:** System Designer (FDE + Integrações apoio) · **Onda 1** ·
  **~12 sem-equipe**.

### G-B8 · Folha/PILA: execução recusada, export de novedades desenhado (B2.9 / E14)

- **Brainstorm:** folha própria (liquidação, IBC/PILA, nómina electrónica) ×
  externa com export conferido. **Recusada a execução** com motivo registrado
  nas fontes: D11 + ADR-007 — regulado, já resolvido pelo contador/
  administradora, sem diferencial; folha própria externa por integração
  também foi a conclusão da paridade com concorrentes. O que falta desenhar é
  a fronteira: novedades que nascem na plataforma (marcação M39, turnos,
  horas extras/recargos, vacaciones/licencias/incapacidades, dotação/exames
  M76) e a conferência de retorno.
- **Veredito:** export entra Onda 2 com B2.9; nenhuma promessa de folha no
  piloto.
- **Desenho:** período de novedades com corte, aprovação do administrador,
  arquivo/planilha no formato do sistema externo do contador (perfil
  configurável, como extrato bancário G-B1), hash e recibo de envio, retorno
  conferido (total por colaborador × marcações, divergência vira exceção com
  dono); credenciais de vigilância (licença da empresa, credencial/curso do
  guarda — DL 356/1994 citado nas fontes de faltas) como registro com
  vencimento; colaborador vê suas marcações/novedades e contesta registro
  (não liquidação, que é do empregador/contador); glosa nunca abaixo da
  tarifa mínima (fontes de pontuação/faltas).
- **Partes:** colaborador (marca, vê, contesta registro), empregador
  (copropiedad/administradora/empresa aprova novedades), contador/sistema
  externo (liquida, devolve conferência), consejo (custo agregado),
  administradora L1 (multi-conjunto), plataforma (export, nunca liquida).
- **Spec:** tabelas `attendance_mark` (M39), `shift`, `payroll_novelty`,
  `payroll_export_run`, `payroll_return_check`, `guard_credential`;
  invariantes: export sem aprovação impossível, reexportação do mesmo período
  versionada (não sobrescreve), PIN revogado perde acesso no ato; rotas
  `POST /v1/attendance-marks`, `POST /v1/payroll-novelties/export`,
  `POST /v1/payroll-novelties/return-check`; telas ADM pessoal multi, CON
  escala/marcação, staff PIN, PC empresa de vigilância; seed: equipe
  portería/aseo com hora extra e novidade exportada/conferida; testes: export
  bate com marcações, divergência de retorno gera exceção, cross-tenant;
  **aceite:** mês de novedades aceito pelo contador/sistema externo sem
  redigitação.
- **Dono C:** Banco de Dados (FDE apoio) · **Onda 2** · **~6 sem-equipe**.

### G-B9 · Handover de administradora, revisor fiscal, alcaldía e provisória (B2.8 / E13)

- **Brainstorm:** traspaso como checklist em PDF × entrega inventariada com
  saldos que batem com cartera/tesouraria, credenciais transferidas sem senha
  em chat e residente que não perde acesso. PDF recusado: é onde a memória do
  conjunto se perde e o moroso "some". Revisor como role decorativo × função
  com leitura financeira real, plano, achados e dictamen publicado.
- **Veredito:** entra Onda 2; depende de G-B1/G-B3/G-B5 (saldos, leitura,
  inventário) e do desacoplamento residente×gestão (B0.5).
- **Desenho:** handover com itens por categoria (documentos/livros, saldos e
  cartera por unidade, contratos e pólizas, credenciais banco/pasarela/DIAN/
  portais via cofre/transferência assistida, inventário patrimonial, chaves/
  acessos), responsável que entrega/recebe, ressalva assinada para item
  crítico pendente, ata de entrega hash; administração provisória e 1ª
  assembleia pós-construtora com recebimento técnico de zonas comuns
  (inventário + garantias do construtor); certificado de existência/
  representação (alcaldía) com vencimento no semáforo M44/M77; revisor
  fiscal: eleição em assembleia registrada (obrigatório comercial/misto,
  residencial se assembleia decidir — fontes §3.8), independência declarada,
  acesso de leitura financeira sem editar lançamento, plano de auditoria,
  achados com resposta da administração, dictamen assinado e publicado ao
  residente; auditoria forense como projeto parceiro (R14), não função base.
- **Partes:** administradora que sai e que entra (entrega/recebe, sem acesso
  pós-traspaso da que saiu), consejo (aceita ressalvas), residente
  (continuidade sem novo cadastro, dictamen legível), contador (saldos),
  revisor (independência, leitura), construtora (provisória/garantias),
  alcaldía (certificado), plataforma (transferência sem custódia de senha).
- **Spec:** tabelas `handover`, `handover_item`, `credential_transfer`,
  `fiscal_reviewer_term`, `reviewer_finding`, `fiscal_reviewer_opinion`,
  `legal_certificate`; invariantes: handover não fecha com item crítico
  pendente sem ressalva assinada, revisor não edita lançamento (403 testado),
  acesso da administradora anterior revogado no ato da assinatura; rotas
  `POST /v1/handovers`, `POST /v1/handovers/:id/sign`,
  `POST /v1/reviewer-opinions`; telas ADM entrada/saída, CON/GOV ata e
  dictamen, CNT/revisor leitura, RES continuidade; seed: traspaso com saldo
  batendo E01 e credencial transferida; testes: residente mantém acesso,
  revogação pós-traspaso, cross-tenant; **aceite:** troca real (ou simulada
  com dados reais) sem perda de memória nem senha em chat. **Gate:** asesor CO
  valida alcance do dictamen e do certificado antes de prometer validade.
- **Dono C:** System Designer (Segurança + Banco de Dados apoio) · **Onda 2**
  · **~10 sem-equipe**.

### G-B10 · Censos pet/veículo/ocupação e vida do conjunto (B2.7 / E12)

- **Brainstorm:** censo como formulário de papel da administradora × cadastro
  pelo residente no app com finalidade declarada e acesso mínimo. Papel
  recusado no aceite do E12; censo como vigilância do residente também
  recusado — dado de apoio em emergência (mobilidade) com acesso restrito e
  finalidade, Ley 1581.
- **Veredito:** entra Onda 2; mascota/veículo são o censo que a portería usa
  todo dia, não cadastro morto.
- **Desenho:** ocupação por unidade, mascotas (foto, vacina, regras —
  regular, não proibir trânsito, Ley 1801 art. 117 citado nas fontes),
  veículos/bicicletas/depósitos/llaves/medidores com dono no catálogo,
  trabalhadores por unidade M72 (cadastro, pase, vigência), trasteos e obras
  locativas (autorização, depósito, reserva de ascensor, vistoria antes/
  depois), parqueadero M56 (inventário privado/comum/visitante, atribuição/
  sorteio auditável, tarifa de visitante com caixa e FE quando exploração —
  liga receitas extras), atualização anual pelo residente com confirmação,
  expiração de pase/vacina com aviso M74.
- **Partes:** residente (cadastra o seu, contesta regra), portería (confere
  pase/placa, sem ver dado sensível), administrador (autoriza trasteo/obra),
  consejo (regras como configuração, não proibição ilegal), trabalhador da
  unidade (pase próprio), visitante (parqueadero tarifado), plataforma
  (minimização Ley 1581).
- **Spec:** tabelas `pet`, `vehicle`, `census_entry`, `unit_worker`,
  `move_request`, `renovation_request`, `parking_spot`,
  `parking_assignment`; invariantes: limite de mascotas é configuração com
  base no regulamento, sorteio reproduzível com seed auditada, pase vencido
  nega acesso; rotas `POST /v1/pets`, `POST /v1/vehicles`,
  `POST /v1/move-requests`, `POST /v1/parking-assignments`; telas CON censos/
  autorizações, RES cadastrar/pedir, portería conferir, ADM ocupação multi;
  seed: censo completo, sorteio, trasteo com depósito; testes: pase vencido,
  sorteio auditável, cross-papel portería sem dado sensível; **aceite:**
  censo anual real pelo residente no app, sem formulário de papel.
- **Dono C:** FDE (System Designer apoio) · **Onda 2** · **~10 sem-equipe**.

### G-B11 · Cumplimiento M77 — alcaldía, SARLAFT triagem, RNBD, Ley 1581 (B2.6)

- **Brainstorm:** M77 só nomeado no catálogo 77 e numa linha do backlog.
  SARLAFT pleno recusado por decisão nas fontes (peso regulatório
  desproporcional ao piloto, blueprint §7) — entra triagem/registro. Ley 1581
  como política em PDF × direitos do titular operáveis (acesso, retificação,
  supressão com radicado e prazo), que a contestação de pontos e a mora já
  pressupõem.
- **Veredito:** entra Onda 2 como módulo M77; sem ele, DSAR e certificado
  viram favor manual e o gate SARLAFT de `07-decisoes.md` §C fica aberto.
- **Desenho:** registro de bases de dados (RNBD) como inventário vivo ligado
  às tabelas reais, política de tratamento versionada e publicada, direitos
  do titular com radicado/prazo/resposta auditada, retenção executada por
  tabela (prazos já definidos em pontuação/faltas/mora), certificado de
  existência/representação e atos ante alcaldía com vencimento M44,
  SARLAFT só triagem/registro (consulta a listas como configuração com fonte
  e data, decisão humana, nunca bloqueio automático de residente),
  habeas data de cartera conforme fontes de mora (centrais desligadas por
  padrão).
- **Partes:** titular/residente/colaborador (direitos), administrador
  (responde no prazo), consejo (política aprovada), administradora L1
  (semáforo multi), autoridade (RNBD/alcaldía, registro), plataforma
  (encarregado/responsável conforme contrato — a definir no gate, não
  presumir), fornecedor que trata dado (contrato de tratamento).
- **Spec:** tabelas `data_processing_registry`, `privacy_policy_version`,
  `data_subject_request`, `retention_rule`, `compliance_certificate`,
  `sarlfat_screening` (nome final segue convenção do repo); invariantes:
  DSAR sem resposta no prazo escala e fica visível, supressão não apaga
  ledger financeiro com obrigação de retenção (anonimiza o que pode),
  triagem nunca bloqueia sozinha; rotas `POST /v1/data-subject-requests`,
  `GET /v1/compliance/certificates`; telas ADM semáforo cumplimiento multi,
  CON bases/política, RES direitos, PLAT registro; seed: DSAR respondido,
  certificado vencendo, triagem com falso positivo resolvido por humano;
  testes: prazo DSAR, retenção executada, cross-tenant; **aceite:**
  certificado e DSAR operáveis ponta a ponta. **Gate:** asesor CO define
  alcance SARLAFT e papéis Ley 1581 antes de vender cumprimento (07 §C).
- **Dono C:** Segurança (SD apoio) · **Onda 2** · **~10 sem-equipe**.

### G-B12 · Ambiental M78 — resíduos, reciclagem, consumo do bem comum (B3.4)

- **Brainstorm:** M78 só nomeado; operação ambiental diária (resíduos,
  reciclagem, shut, consumo água/energia do bem comum) × receita de energia
  M50 (fronteira já registrada no blueprint 01). Executar coleta própria
  recusado (físico orquestrado, §7); registrar escala, evidência e consumo é
  o produto.
- **Veredito:** entra Onda 3, sem bloquear núcleo; desenho agora para não
  nascer como planilha do administrador.
- **Desenho:** plano de resíduos por tipo com escala de aseo/reciclagem,
  registro de entrega/coleta com evidência (check-point QR do shut/área),
  consumo de água/energia do bem comum por medidor com leitura e desvio vs.
  orçamento (liga cuota variable, classe variável medido), metas e reporte
  ao residente em agregado, contratista de resíduos verificado (M43/M76),
  norma municipal como configuração por copropiedad (nunca código).
- **Partes:** residente (separação, reporte agregado), equipe de aseo
  (registro, pontuação D9/D11), administrador (plano/desvio), consejo
  (metas), contratista (coleta comprovada), autoridade municipal (norma
  configurada), plataforma (sem vender dado de consumo identificável).
- **Spec:** tabelas `waste_stream`, `waste_collection_log`, `utility_meter`,
  `utility_reading`; invariantes: leitura sem evidência não fecha o mês do
  variável, consumo por unidade privada fora do M78 (é da empresa de
  serviços); rotas `POST /v1/waste-collections`, `POST /v1/utility-readings`;
  telas CON plano/consumo, RES reporte, staff registro QR; seed: mês de
  coletas + leitura com desvio explicado; testes: desvio alerta, cross-tenant;
  **aceite:** mês ambiental registrado sem papel e consumo do bem comum
  batendo com a rubrica do orçamento.
- **Dono C:** System Designer (FDE apoio) · **Onda 3** · **~10 sem-equipe**.

### G-B13 · Paz y salvo: delta de verificação (fatia já spec pronta)

- **Veredito:** **não é lacuna de desenho** — emissão, ressalva, certificado
  de dívida e saldo zero para escritura estão na cobrança/inadimplência.
  Delta pequeno: verificação por terceiro (notaria/comprador/arrendador) com
  código/hash sem expor saldo nem dado pessoal além de válido/inválido e
  vigência; validade curta configurável; revogação se saldo mudar após
  emissão; histórico de emissões auditado. Partes: proprietário, comprador/
  notaria (verifica sem ver cartera), administrador (emite, ato humano),
  arrendatário (só o seu recorte). Spec: estende `peace_certificate` com
  `verification_code_hash`, `valid_until`, `revoked_at`; rota pública de
  verificação com rate-limit e resposta mínima; testes: código expirado/
  revogado, verificação não vaza saldo; **aceite:** notaria verifica sem
  ligar para a administradora.
- **Dono C:** Banco de Dados · **Onda 1** (com B1.3/B1.5) · **~2 sem-equipe**.

### G-B14 · Matriz de partes explícita da cobrança/fundos/receitas extras

- **Veredito:** lacuna documental, não de cálculo. Cobrança nasceu antes da
  diretriz das 14:27 ganhar forma de matriz; há permissões por papel, falta
  interesses/direitos/deveres/vê-decide-paga-contesta por parte e as tensões
  (em-dia × fundo, contraparte de receita extra × residente, administradora
  × destinação, plataforma ADS × copropiedad). Desenho: matriz no padrão da
  inadimplência (12 partes adaptadas + contraparte de exploração + anunciante)
  com deltas verificáveis de permissão/tela/notificação; nenhuma tabela nova
  prevista, só delta de spec/teste T-PARTE como na permuta.
- **Dono C:** System Designer + FDE · **Onda 1** (antes de codar B1.3) ·
  **~2 sem-equipe**.

### G-B15 · Reconciliação spec de cobrança × relatório (higiene pré-código)

- **Veredito:** corrigir `../cobranca/03` antes do primeiro PR de B1.3:
  aposentar letras A/B por `fixed` × `variable_liquidation` (anexo 04) e
  alinhar cuota igual/por tipo ao relatório-mestre (bloqueada como expensa;
  só uso opcional/consumo medido), ou registrar decisão contrária com gate
  jurídico. Sem isso o Worker implementa variante recusada.
- **Dono C:** Architect + Segurança · **Onda 0/1** · **~1 sem-equipe**.

### Recusadas com motivo (não são lacuna)

| Tema | Motivo registrado nas fontes | O que existe no lugar |
|---|---|---|
| Folha/PILA/nómina electrónica (execução) | D11, ADR-007: regulado, resolvido pelo contador | Export de novedades + conferência (G-B8) |
| SARLAFT pleno | Blueprint §7: peso desproporcional ao piloto | Triagem/registro no M77 (G-B11) |
| Cuota igual/por tipo como expensa | Risco jurídico alto nas fontes de cobrança (coeficiente, Ley 675 art. 25-3) | Fixo por coeficiente; igual só uso opcional/consumo |
| Média móvel sem saldo na cuota variable | Anexo 04: vira fixo disfarçado sem ledger | Anticipo+ajuste ou reserva de estabilização com ledger |
| Lista pública de morosos, central de risco por padrão | Fontes de mora: desligado por padrão, sem tabela/rota pública | Régua privada Ley 2300, log, acordo |
| Rebate oculto à administradora | Bloqueio duro do catálogo de permuta | Disclosure e autorização expressa ou não existe |
| Módulo novo para mora/permuta/pontuação | Dono dos dados já existe (M8/M24+M43/M52); módulo duplicaria ledger/identidade | Fatia nomeada dentro do dono |
| Venda de dado/benchmark identificável | Ley 1581 e confiança (blueprint §7) | Agregado anonimizado só com base e gate futuros |

## 3. Números crus

```
Temas varridos (Frente B)        29
Spec pronta (codar sem adivinhar) 11  (cobrança 4 + mora + permuta + pessoas 4 + paz y salvo fatia)
Parcial                           1   (orçamento anual)
Resumo E01–E17 (direção, sem detalhe) 13
Só nomeado                        3   (provisão, M77, M78)
Fora por decisão c/ export        1   (folha/PILA)
Completos em código               0
Matriz de partes explícita        6/29 temas
Stubs spec-b*.md                  5 arquivos × 17 linhas (genéricos, não mudam estado)
Lacunas desenhadas nesta frente   15  (G-B1..G-B15; 2 documentais/higiene, 1 delta, 12 de desenho)
Estimativa incremental            ~141 sem-equipe (deduplicar c/ L/XL já lançados em B1/B2)
  maior: contabilidade/DIAN ~20 · tesouraria ~14 · jurídico/convivência ~14 · SG-SST ~14
  assembleia ~12 · seguros/patrimônio ~10 · handover/revisor ~10 · censos ~10 · M77 ~10 · M78 ~10
  orçamento delta ~6 · export folha ~6 · paz y salvo delta ~2 · matriz cobrança ~2 · higiene ~1
Ondas: Onda 1 = G-B1, G-B2, G-B7, G-B13, G-B14, G-B15 (~37 sem)
       Onda 2 = G-B3, G-B4, G-B5, G-B6, G-B8, G-B9, G-B10, G-B11 (~94 sem)
       Onda 3 = G-B12 (~10 sem)
Gates abertos que travam promessa (não construção): G-MOR, G-PAR, G-FAL,
  G-AUT-1/2, PT DIAN (D7), voto virtual/poder, SARLAFT/Ley 1581 (07 §C),
  contador CO (PUC/retenções/provisão), especialista SST, advogado CO
  (convivência/sanção, dictamen revisor)
```

**Barra de cobertura da Frente B (spec pronta / 29):**
`████████░░░░░░░░░░░░ 11/29 · 38% spec pronta · 13 resumo · 3 só nomeados · 0 código completo`

Fecha a Frente B quando: G-B1+G-B2+G-B7 detalhados antes dos PRs de Onda 1
(dinheiro+assembleia vendáveis), G-B3–G-B11 detalhados antes da Onda 2
(administradora completa) e G-B12 antes da Onda 3 — cada um com matriz de
partes fechada e gate CO registrado, sem editar este anexo no backlog: quem
reconcilia é a coordenação.
