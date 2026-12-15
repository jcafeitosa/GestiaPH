# GestiaPH Blueprint 03 — Serviços, dinheiro e legal: receita acessória + cobertura dos 88 serviços

> **Reconciliação D20 (2026-12-12):** R6 comissão 10–15% sobre serviço de terceiro está supersedida — sem pagamento pelo app não há comissão transacional; lead fee/assinatura. Classe condomínio segue 0% sobre CxP.
> **Decisões D22–D24 (Julio, 2026-12-13):** comissão de insumo só como fatura declarada plataforma→fornecedor, declarada ao consejo, nunca retenção/split sobre pagamento/CxP do condomínio, 0% sobre contrato recorrente, faixa 2–5% "a testar" (D22); comissão como receita extra nunca sobre serviço ao residente, só fatia B2B declarada — classe residente sem comissão transacional, lead fee/assinatura fora do app (D23); receita extra 100% do líquido ao Fondo de inversión y mejoras, separado do fundo legal de imprevistos, divisão só com ata de assembleia (D24).


**Frente:** blueprint · **Times:** FDE (C lidera e assina) + System Designer · **Coordenação:** Lume
**Data:** 2026-12-12 · **Mercado inicial:** Colômbia — propiedad horizontal, Ley 675 de 2001
**Base:** `gestiaph-administradoras-servicos-relatorio.md` + `../administradoras/` (jurídico-financeiro, operação, comercial, cobertura interna) · `gestiaph-modulos-relatorio.md` (74 módulos, 0 completos, ≈27%) · `gestiaph-dashboards-relatorio.md` (7 contextos, administradora 0/12) · `gestiaph-time-papeis.md`
**Natureza:** desenho pronto para virar spec/PR por épico. Não é assessoria jurídica/contábil; norma municipal e regulamento interno são **configuração por copropiedade**, nunca código.

---

## 0. Tese em uma página

1. **Hoje não vendemos "administradora completa".** 88 serviços catalogados: **0 completos, 24 parciais operáveis (27%), 38 só spec/domínio (43%), 18 sem cobertura (20%), 8 físicos com suporte parcial (9%)**. A casca é forte (M1 directorio 70%, M2 roles 75%, M16 documentos 75%, M43 portal proveedor 70%, M7 reservas 65%); o **núcleo fiduciário/legal** — cartera, contabilidade, tesouraria, rendição, assembleia, jurídico — é domínio testado sem tabela/rota/tela. Concorrentes CO (Conjuntia, HOMYCO, HolaJuntos, Houzapp) já vendem exatamente esse núcleo como pacote.
2. **SaaS sozinho não paga a conta.** Âncora CO publicada ≈ COP 1.000–1.600/unidade/mês (alegação de fornecedor). A margem está no **attach**: assembleia por evento, cobrança por êxito, pagamentos, seguros via parceiro, marketplace de profissionais, exploração de zonas comuns — sempre com receita **declarada e repartida**, nunca take oculto (destrói a confiança que é o produto).
3. **Ordem de venda ≠ ordem de retenção.** Assembleia é a cunha (dor anual, evento pago, vende sem trocar o sistema inteiro); dinheiro ponta a ponta é a retenção (sem cartera/contabilidade a administradora não troca de sistema). As duas frentes correm em paralelo, com M74 notificações e M34 audit log como fundação comum.
4. **Orquestrar, não executar o físico nem o regulado.** Vigilância, aseo, jardinería: registrar/escalar/auditar. Advogado, corretor de seguros, revisor fiscal, contador: parceiro regulado contrata e assina; a plataforma prepara o dossiê, registra e cobra pelo fluxo. Folha/PILA continua externa (ADR-007) com export de novedades; SG-SST, ao contrário, **entra** como módulo novo **M76** (obrigação da copropiedade empregadora, hoje sem dono).
5. **Transparência é a feature.** Sem superintendência de PH, o registro é a defesa de todos: rendição legível, trilha de auditoria, 3 cotações comparáveis, aprovação do conselho. Cada épico abaixo nasce com audit, seed realista e aceite de campo — ou não nasce.

### Barra de progresso e cobertura alvo por onda

Definições: **completo** = operável ponta a ponta (dados+RLS regra C, API, telas por contexto, seed demo, testes cross-tenant, aceite de campo); **completo-orquestrado** = serviço físico executado por terceiro com escala/registro/auditoria completos na plataforma; **parcial operável** = tabela+rota com uso real parcial; **fora por decisão** = deliberadamente não executado (ver §7).

```
HOJE        completo ░░░░░░░░░░  0/88 ·  0%   parcial 24 · spec/domínio 38 · sem cobertura 18 · físico parcial 8
ONDA 1 P0   completo ██░░░░░░░░ 21/88 · 24%   + parcial operável sobe p/ ~44/88 (50%) — dinheiro + assembleia operáveis
ONDA 2 P1   completo ███████░░░ 64/88 · 73%   núcleo legal/contábil/SST/censos/traspaso fechados
ONDA 3 P2   completo █████████░ 81/88 · 92%   7 fora/parcial por decisão (folha, imobiliário, Airbnb, execução física, SARLAFT pleno, reforma executada)
```

| Categoria (88) | Hoje completo | Onda 1 | Onda 2 | Onda 3 | Fora por decisão |
|---|---:|---:|---:|---:|---|
| A Governança e representação (10) | 0 | 4 | 8 | 10 | 0 |
| B Financeiro, contabilidade e cobrança (16) | 0 | 7 | 14 | 16 | 0 |
| C Jurídico, contratos e compliance (10) | 0 | 1 | 8 | 9 | 1 (SARLAFT pleno; triagem entra) |
| D Operação e manutenção (18) | 0 | 2 | 12 | 16 | 2 (execução física aseo/jardinería) |
| E Segurança e portería (10) | 0 | 2 | 7 | 9 | 1 (execução de vigilância) |
| F Residentes e comunicação (10) | 0 | 3 | 8 | 10 | 0 |
| G Pessoal e prestadores (6) | 0 | 1 | 4 | 5 | 1 (folha/PILA) |
| H Comercial e receita acessória (8) | 0 | 1 | 3 | 6 | 2 (arrendamento/venda, Airbnb) |
| **Total** | **0/88** | **21/88 · 24%** | **64/88 · 73%** | **81/88 · 92%** | **7** |

> A Onda 1 não é "24% e pronto": é o mínimo para a frase comercial mudar de "promessa fundamentada" para "fecha o mês de um conjunto real sem Excel e roda a assembleia ordinária". Cobertura sem esse aceite não conta.

---

## 1. Princípios de desenho (valem para todos os épicos)

| # | Princípio | Consequência prática |
|---|---|---|
| P1 | Tenant = copropiedad; administradora é **vínculo**, não pai | Nenhuma consulta L1 cruza `coproperty_id` por baixo do RLS; agregado multi-conjunto só via views KPI estreitas + drill-down com troca de contexto auditada |
| P2 | Regra C desde o nascimento | Toda policy nova `TO gestiaph_app`; helper corrigido antes de módulo novo; varredura #634 não é desculpa para policy nova errada |
| P3 | Dinheiro é inteiro e idempotente | COP em centavos (inteiro), sem float; toda escrita financeira com chave de idempotência, origem e reversão (nunca delete) |
| P4 | Evento + notificação são espinha | M73 publica, M74 entrega (WhatsApp oficial com opt-in, push/PWA, email); serviço que avisa sem M74 nasce degradado e é marcado como tal |
| P5 | Audit em tudo que move dinheiro ou direito | M34 `audit_log` persistido com hash-chain; quem/quando/antes/depois; leitura do conselho/revisor sem pedir à administradora |
| P6 | Configuração, não código | Coeficientes, pronto pago, juros até teto legal, prazos PQRS, regras de parqueadero/mascotas, maiorias: config por copropiedade com default Ley 675 |
| P7 | Parceiro regulado assina | Advogado (cobro jurídico), corretor/seguradora (póliza), revisor fiscal (dictamen), contador (estados), PT DIAN (fatura). Plataforma prepara, registra, cobra pelo fluxo |
| P8 | Seed que parece copropiedad real | Todo módulo com tabela nasce com seed demo (conjunto VIS + conjunto estrato alto, morosidade realista, assembleia, póliza vencendo) — regra do AGENTS.md hoje violada em massa |
| P9 | Aceite de campo, não de demo | Cada P0/P1 fecha com um conjunto real (ou réplica fiel) executando o ciclo sem Excel/papel paralelo |
| P10 | Receita declarada | Toda receita acessória com aprovação (assembleia/conselho conforme o caso), contrato, repartição visível e tratamento tributário (IVA/DIAN quando exploração a terceiros) |

**Contextos de tela** (dashboards): `PLAT` plataforma · `ADM` administradora L1 multi-conjunto · `CON` condomínio L2 · `GOV` consejo/governo · `RES` residente · `PC` profissional-classe-condomínio · `PR` profissional-classe-residente · `CNT` contador/revisor (sub-contexto de CON/ADM com leitura financeira). Profissional pode estar nas duas classes com identidade única, perfis separados e bloqueio de conflito de interesse; classe residente nunca é membership do condomínio.

---

## 2. Brainstorm de receita acessória e serviços

Escala: **Valor** (receita × recorrência × defesa contra churn) e **Esforço** e **Risco** (jurídico/operacional/reputacional) de 1–5. Preços são âncoras publicadas por fornecedores CO (anexo comercial), não média auditada. Vereditos: **AGORA** (Onda 1), **DEPOIS** (Onda 2/3), **PARCEIRO** (só via regulado/terceiro), **NÃO** (fora).

### 2.1 Tabela-mestra

| # | Receita / serviço | Modelo e âncora CO | Valor | Esforço | Risco | Veredito |
|---|---|---|---:|---:|---:|---|
| R1 | **Assembleia por evento** (ordinária/extraordinária, mista/virtual, com moderação opcional) | Por evento COP 850 mil–4,5 mi conforme tamanho (portea/Quorbit/votum); ou anual ilimitado por copropiedade; incluída no plano alto como retenção | 5 | 3 | 3 | **AGORA** — cunha comercial; vender o ano (convocação→ata→impugnação), não só o dia |
| R2 | **Cobrança persuasiva/prejurídica por êxito** | 10% da carteira gerida ou 15,5% do recuperado (SGB); sem recuperação, sem cobrança | 5 | 3 | 4 | **AGORA c/ parceiro ou operação própria assistida** — Ley 2300 + log de contato são o produto; nunca discagem abusiva |
| R3 | **Cobro jurídico** (processo executivo, art. 48) | Radicação + ~20% do recuperado (SGB); gastos ao devedor se regulamento permitir | 4 | 3 | 5 | **PARCEIRO** — advogado da copropiedade assina; plataforma entrega título executivo + dossiê + estado procesal |
| R4 | **Pagamentos** (PSE/Nequi/Daviplata/Bre-B/cartão) | Custo de pasarela + margem por transação ou incluído no plano; credencial por NIT da copropiedade | 4 | 3 | 3 | **AGORA** — sem criar intent e conciliar, não há dinheiro; margem fina, valor é retenção e dado |
| R5 | **Seguros** (póliza obrigatória art. 15 + complementares, RC, manejo) | Prêmio anual no orçamento; comissão de corretagem via corretor parceiro, declarada ao consejo e nunca retida da CxP do condomínio (D22; não quantificada nas fontes — negociar, não publicar) | 4 | 2 | 4 | **PARCEIRO** — corretor/seguradora regulados; plataforma = semáforo de vencimento, cotação comparável, sinistro registrado |
| R6 | **Marketplace profissional classe residente** (lar, cuidado, liberal pessoal) | **Sem comissão transacional** (D23, 2026-12-13); lead fee/assinatura fora do app; pagamento ao prestador por fora, com comprovante + confirmação (D20) | 4 | 4 | 3 | **DEPOIS** (Onda 2/3) — exige identidade, reputação e disputa sem custódia; sem massa de residentes é vitrine vazia |
| R7 | **Marketplace profissional classe condomínio** (jurídico, contábil, técnico, vigilância) | Sem comissão sobre CxP do condomínio e 0% sobre contrato recorrente (D22); comissão de insumo B2B só como fatura declarada plataforma→fornecedor (2–5% "a testar", declarada ao consejo); receita em verificação/assinatura do profissional ou lead qualificado | 3 | 2 | 2 | **AGORA/DEPOIS** — reusa licitação M43 (70%); comissão sobre gasto do condomínio gera conflito e desconfiança |
| R8 | **Exploração de zonas comuns** (salão, canchas, BBQ, coworking, parqueadero visitante) | Tarifa por uso à copropiedade + take declarado da plataforma; **IVA + fatura eletrônica** a terceiros | 4 | 3 | 3 | **DEPOIS** (logo após dinheiro+DIAN) — receita extra **não reduz a cuota direto**: 100% do líquido ao Fondo de inversión y mejoras (D24, 2026-12-13), separado do fundo legal de imprevistos; a cuota só baixa via presupuesto aprovado em assembleia (divisão da receita só com ata) — é esse o argumento de assembleia |
| R9 | **Publicidade indoor / ativações** (ascensor, lobby, feiras de serviços) | Aluguel de espaço / revenue share declarado; exemplo citado >COP 10 mi/ano em feiras (Envigado) | 2 | 2 | 3 | **DEPOIS c/ parceiro de mídia** — opt-in da assembleia, sem poluir comunicação oficial; freemium com ads só se Julio decidir |
| R10 | **Antenas/telecom em cobertura** | Renda anual à copropiedade (fonte cita >COP 60 mi/ano em Medellín); originação/negociação assistida | 3 | 2 | 3 | **PARCEIRO/DEPOIS** — contrato longo, aprovação de assembleia, impacto estrutural/SST; plataforma registra e alerta |
| R11 | **Energia solar / otimização** (zonas comuns) | Capex, quota extraordinária, crédito ou pago com economia (payback alegado 4–6 anos) | 3 | 4 | 4 | **PARCEIRO/DEPOIS** — integrador executa (RETIE, CREG 174/2021); plataforma origina com dados de consumo M50 |
| R12 | **Porteria remota / citofonia virtual** | Mensalidade por edifício contra custo do posto 24/7 (economia alegada ~50%) | 4 | 5 | 4 | **PARCEIRO** — central de operadores é operação 24/7, não SaaS; GestiaPH fornece M15/M65/M3 e integra |
| R13 | **Reservas pagas + paqueteria/lockers** | Tarifa de uso; locker como hardware+serviço de parceiro | 2 | 2 | 2 | **DEPOIS** — extensão natural de M7/M4 depois de cobro/depósito/no-show |
| R14 | **Diagnóstico / auditoria operacional e traspaso assistido** | Projeto: auditoria de administração anterior, inventário de entrega, migração Siigo/Helisa/Excel | 3 | 2 | 2 | **AGORA** — vende a troca de sistema e de administradora; onboarding pago reduz churn precoce |
| R15 | **Contabilidade/revisoría via rede de profissionais** | Honorário do contador/revisor; plataforma cobra verificação/fluxo, não o dictamen | 3 | 3 | 4 | **PARCEIRO/DEPOIS** — independência do revisor é inegociável; nunca vender "dictamen garantido" |
| R16 | **Capacitação de conselho/comitê + biblioteca jurídica PH** | Assinatura por copropiedade ou incluída no plano alto | 2 | 1 | 1 | **AGORA (barato)** — conteúdo + M69 intranet; reduz PQRS e conflito |
| R17 | **Compras coletivas de fornecedores** (aseo, vigilância, manutenção, insumos) | Negociação por volume multi-conjunto; rebate **declarado** ao conjunto ou à administradora | 3 | 3 | 4 | **DEPOIS c/ governança** — 3 cotações cegas primeiro; rebate oculto = fim da confiança |
| R18 | **Crédito para quota extraordinária / obras** (originação) | Originação para entidade financeira parceira; nunca balanço próprio | 3 | 3 | 5 | **PARCEIRO/DEPOIS** — regulado, análise de risco da copropiedade; só com carteira histórica confiável |
| R19 | **Arrendamento/venda/avalúos e Airbnb** | 8–12% do cânone; Airbnb 17–20% da receita | 3 | 5 | 4 | **NÃO no piloto** — vira imobiliária/operadora; vitrine de profissionais cobre a demanda |
| R20 | **Benchmark de dados anonimizados** (morosidade, custos por estrato/cidade) | Relatório B2B | 2 | 2 | 5 | **NÃO agora** — Ley 1581, reidentificação em conjunto pequeno, reputação; revisitar com base grande e consentimento |
| R21 | **IA/WhatsApp de atendimento** (saldo, regulamento, PQRS) | Add-on por unidade/conversa; incluído no plano alto | 3 | 3 | 3 | **DEPOIS de M74** — sem canal oficial e identidade de agente, é mock (M42 hoje) |

### 2.2 Leitura do FDE (campo)

- **Quem paga muda por receita.** Assembleia e exploração: a copropiedade (assembleia aprova). Cobrança por êxito: sai do recuperado — alinhamento perfeito com a dor nº 1 (morosidade), mas exige contrato claro sobre quem é o cliente (copropiedade × administradora) e teto de honorários ao devedor conforme regulamento. Marketplace residente: o residente. Profissional condomínio: o profissional (verificação), nunca % escondido do gasto do conjunto.
- **Sazonalidade manda no caixa.** Ordinárias concentram jan–mar; assembleia por evento sem plano anual vira receita de trimestre. Desenho: evento avulso para entrar, plano anual (assembleias + rendição + semáforo legal) para ficar.
- **Attach sem núcleo é armadilha.** Vender seguro/marketplace antes de cartera e assembleia operáveis repete o erro atual (casca forte, núcleo oco) e queima o conselho que valida politicamente a compra.
- **Preço por unidade comprime; preço por resultado defende.** Recuperado, evento realizado, quota de zona comum arrecadada: o cliente entende. Subir SaaS de COP 1.500 para 2.000/unidade é briga; 15% do recuperado de uma carteira parada é alívio.

### 2.3 Guardrails de receita (inegociáveis)

1. Nenhuma receita sobre dinheiro da copropiedade sem aprovação registrada (assembleia/conselho conforme norma e regulamento) e repartição visível em rendição.
2. Cobrança sempre dentro da Ley 2300/2023 (horário, frequência, canal, log) mesmo onde o alcance para expensas é debatido — aplicar preventivamente.
3. Exploração a terceiros gera IVA e fatura eletrônica DIAN; quota de administração **não** gera IVA nem fatura (expensa, não venda).
4. Seguro, jurídico, revisoría, crédito: parceiro regulado contrata/assina; GestiaPH não promete resultado judicial, cobertura nem dictamen.
5. Dados de residente nunca são o produto (R20 fora); marketplace classe residente sem membership do condomínio e sem acesso a carteira/estado de conta.

---

## 3. Blueprint por área — como os 88 serviços passam a ser cobertos

Notação: **módulos** existentes (completude da auditoria) → **épico** deste blueprint (§5) → **onda** em que vira completo. Serviços físicos fecham como completo-orquestrado.

### 3.1 Núcleo fiduciário — cartera, orçamento, tesouraria, rendição, paz y salvo (B, parte de A)

O coração que falta. Hoje: M8 18% domínio, M9 40% sem criar intent, M35 22% motor+501, M45 18% domínio, M32 15% fixture, `presupuesto` = 0 arquivos. Alvo: **um ciclo mensal fechável** — orçamento aprovado → liquidação por coeficiente → recaudo → conciliação → tesouraria/CxP → rendição → estado de conta/paz y salvo — sem Excel.

- **Orçamento anual como objeto** (novo, dentro de M8/M45): rubros por conta PUC, aprovado em assembleia (vínculo com ata M10), versões (inicial/reforma), execução vs. aprovado em tempo real, alerta de desvio por rubro, quota ordinária/extraordinária derivada. Sem orçamento-objeto, "execução" e "rendição" são texto.
- **Liquidação por coeficiente** (M8): coeficiente oficial versionado (escritura/regulamento), arredondamento determinístico com resíduo auditado, pronto pago/desconto e juros de mora até teto legal configuráveis, quota extraordinária com finalidade e prazo, fundo de imprevistos ≥1% (art. 35) como conta segregada com regra de suspensão aos 50% do orçamento ordinário.
- **Cartera por idades** (M8+M58 pós-piloto): aging persistido (corrente, 1–30, 31–60, 61–90, +90), alocação de pagamento (juros→capital mais antigo, regra configurável e registrada), acordos de pagamento com parcelas e quebra automática, estado de conta legível para residente e certificado de dívida com mérito executivo (art. 48) para jurídico.
- **Recaudo e pagamentos** (M9+M55): criar intent por API (hoje ausente), PSE/Nequi/Daviplata/Bre-B/cartão via pasarela, credencial/merchant **por NIT da copropiedade** (dinheiro nunca na conta da plataforma/administradora), webhook idempotente, settlement e taxa visíveis, pagamento parcial, comprovante ao residente via M74.
- **Conciliação** (M35): importação de extrato (arquivo do banco no piloto; open banking depois), matching automático por referência/valor/unidade, fila de exceções com dono, fechamento de mês com trava (período fechado não edita, estorna).
- **Tesouraria** (M45+M43+M36): contas bancárias da copropiedade, caixa menor com teto e suporte, CxP de fornecedores (portal M43 → causação → aprovação do conselho M36 → pagamento com dupla autorização), fundo de imprevistos segregado, fluxo de caixa projetado (recaudo esperado × compromissos).
- **Rendição de contas** (M32): mensal ao conselho e anual à assembleia geradas dos dados (não upload de PDF solto): orçamento vs. executado, carteira e recuperação, contratos vigentes, vencimentos legais, atas e aprovações; publicação ao residente com recibo (M6/M74) e trilha M34.
- **Paz y salvo e estado de conta** (M8): emissão por rota com validade, código de verificação, histórico para venda/arrendamento; paz y salvo só com saldo zero ou acordo vigente marcado como tal — nunca "limpo" com acordo quebrado.

### 3.2 Contabilidade NIIF/PUC, DIAN e fecho (B)

Hoje: M13 25% domínio, M47 5%, M48 5%, INT-DIAN stub manual, PT não assinado. Concorrente já vende "PUC automático". Desenho em duas vias que coexistem:

- **Via interna (M13):** PUC PH parametrizado (Grupo 2 NIIF / Grupo 3 NIF conforme a copropiedade), journal com partida dobrada gerada dos eventos (liquidação, recaudo, CxP, folha externa importada), período mensal com fecho e trava, livros e estados financeiros, tela do contador (CNT) multi-conjunto.
- **Via externa (M47):** export/sync Siigo/Helisa com amostra oficial do contador do piloto — **antes** de prometer livro interno completo, porque o contador real do conjunto já vive lá. Importação `.xlsx` real (hoje só CSV reprova no primeiro piloto).
- **DIAN:** PH não contribuinte no objeto (art. 33), mas **agente de retenção** e obrigada a **informação exógena**; retenções na fonte/ICA calculadas na CxP; **fatura eletrônica só da exploração de zonas comuns** e serviços gravados (com IVA), via PT assinado — decisão pendente do Julio; quota nunca fatura. OCR de faturas de fornecedor (M48) só depois de provedor escolhido e amostra real.
- **Regra de ouro:** contabilidade não é digitação paralela. Se o lançamento não nasce do evento operacional (M8/M9/M43), o desenho falhou.

### 3.3 Assembleia operável (A) — produto e cunha

Hoje: M10 15% domínio, M46 15% shell, M65 LiveKit 60% sem assembleia, M36 sem criar aprovação. Alvo: ordinária/extraordinária/2ª convocação de ponta a ponta, presencial/mista/virtual.

- **Antes:** convocação com pauta e documentos (orçamento, estados, rendição) com recibo por canal (M74), registro de poderes digitais com limite por apoderado conforme regulamento, verificação de paz y salvo/voz e voto conforme norma, lista de coeficientes congelada (snapshot auditado).
- **Durante:** check-in presencial + entrada virtual (LiveKit M65), quórum por coeficiente ao vivo, maiorias simples/qualificadas por tipo de decisão, voto único por unidade (presencial, virtual ou poder — um só, com trilha), votação secreta quando aplicável sem perder auditoria de quórum, gravação e chat moderado.
- **Depois:** ata gerada da sessão (decisões, votações, quórum), assinatura (administrador/presidente/secretário; firma eletrônica M36), publicação ao residente, livro de atas com valor probatório (hash-chain M34), janela de impugnação registrada, tarefas derivadas (orçamento aprovado vira objeto §3.1; contratos autorizados viram CxP).
- **Comercial:** modo evento avulso para conjunto que não é cliente SaaS (cadastro mínimo, importação de coeficientes Excel, cobrança por evento R1) sem contaminar o tenant completo.

### 3.4 Jurídico, convivência e compliance (C, parte de F)

Hoje a área mais vazia: M22 0%, M25 0%, M54 15% regra pura, cobro jurídico/tutela/impugnação = 0 ocorrências.

- **Cobrança persuasiva/prejurídica (M54):** régua por idade de mora, plantillas aprovadas, janela Ley 2300 imposta pelo sistema, log de cada contato (canal, hora, resultado), acordo de pagamento no mesmo fluxo, escalação para jurídico com dossiê. WhatsApp oficial com opt-in (M74) é pré-requisito, não enfeite.
- **Cobro jurídico (M22):** certificado de dívida (título executivo), dossiê para advogado parceiro (PC), estado procesal (radicação, mandamiento, embargo, acordo, pagamento), honorários e gastos por caso, recuperação alimentando cartera. Plataforma não advoga.
- **Gestão jurídica geral (M22):** conceitos, petições, tutelas, representação ante autoridades, prazos com alerta M44/M74, biblioteca de minutas; centro jurídico completo é P2 (papel abogado), dossiê e prazos são P1.
- **Convivência (M25):** manual/regulamento versionado e publicado, devido processo (queixa→descargos→comitê de convivencia→sanção/multa conforme regulamento→recurso), mediação registrada, sanção só com processo — multa lançada direto na cartera sem devido processo é proibida pelo desenho.
- **Contratos e licitações (M16+M43+M36+M32):** processo formal sobre o portal que já existe: pliegos, 3 cotações comparáveis (cegas até abertura), adjudicação com ata, garantias/interventoria, alertas de vencimento ligados a M44/M74, tetos de contratação do administrador/consejo por valor.
- **Dados e compliance (M34+M2):** Ley 1581 operável (registro de bases, direitos do titular, retenção executada, política versionada), habeas data com radicado e prazo, SARLAFT só triagem/registro no piloto (pleno fora, §7), audit log como evidência central.

### 3.5 Seguros, patrimônio e preventivo certificado (C/D)

Hoje: M26 0%, M23 0%, M11 45%, M44 40% calendário genérico.

- **Seguros (M26):** póliza obrigatória incêndio/terremoto (art. 15) e complementares (RC, água, manejo, equipamentos) como objeto: seguradora/corretor parceiro, cobertura, valor segurado vs. avalúo, vigência, prêmio no orçamento/CxP, sinistro (aviso, documentos, estado, indenização → tesouraria), semáforo 60/30/15 e cotação comparável na renovação (R5).
- **Patrimônio (M23):** inventário de bens comuns (ativo, localização, estado, foto, valor, responsável), baixa com aprovação, entrega no traspaso e na administração provisória, vínculo com manutenção e com valor segurado.
- **Preventivo certificado (M11+M44):** plano por sistema com norma e periodicidade — ascensor (mensal + certificação anual), bombas/hidroneumático, planta/subestação RETIE, tanques (semestral), gás (5 anos), extintores, fachadas/cubiertas, piscina Ley 1209 (parâmetros e salvavidas), fumigação — cada um com certificado anexado, fornecedor verificado (SST/pólizas), alerta 60/30/15 e bloqueio de "cumprido" sem evidência. Corretivo (OT) com foto, SLA e fechamento em campo.

### 3.6 SG-SST — módulo novo M76 (C/G)

Hoje: sem dono, lacuna reconhecida RF-150/#422. Obrigação da copropiedade empregadora/contratante (Decreto 1072/2015, Res. 0312/2019 por tamanho/risco). Mínimo viável, sem virar consultoria SST:

- Matriz de perigos e riscos por posto/área, plano anual de trabalho, responsáveis (vigia SST/comitê conforme tamanho), capacitações com registro, exames médicos ocupacionais (ingresso/periódico/retiro — só estado e vencimento, **não** diagnóstico), EPP/dotação com entrega assinada, investigação de incidentes/acidentes, indicadores mínimos.
- **Verificação de contratistas:** seguridade social (PILA do contratista), pólizas e SST vigentes como condição para OT/contrato (liga M43/M11) — trabalho em altura e elétrico sem verificação não se autoriza.
- Semáforo legal junto com póliza/ascensor/contratos no ADM/CON; especialista SST parceiro (PC) para o conteúdo técnico.

### 3.7 Censos, vida do conjunto e operação de residentes (D/E/F)

Hoje: M18 0%, M56 5%, M3 20% só lista, M4 15% só lista, M5 45% sem SLA, M6 35% sem entrega.

- **Censos (M18):** ocupação por unidade, mascotas (foto, vacina, regras — regular, não proibir trânsito, Ley 1801 art. 117), veículos, bicicletas/depósitos/llaves/medidores com dono no catálogo, trabalhadores por unidade (M72: cadastro, pase, vigência), censo de apoio em emergência (mobilidade) com acesso restrito e finalidade declarada.
- **Trasteos e obras locativas (M18+M11):** autorização, depósito, reserva de ascensor, horário, contratistas verificados, vistoria de zonas comuns antes/depois.
- **Parqueadero (M56):** inventário (privado/comum/visitante), atribuição/sorteo registrado, tarifa de visitante com caixa e fatura quando exploração, acesso ligado a portería (placa/QR).
- **Portería e paqueteria (M3+M4):** visita/domiciliario/proveedor com autorização do residente, QR, check-in/out, minuta digital com assinatura de turno e valor probatório, encomenda com foto/aviso/entrega com código ou assinatura; meta de campo <60s substituindo papel. Rondas com checkpoint e pânico (M21) e emergências (plano, brigada, simulacro) fecham E na Onda 2.
- **PQRS e comunicação (M5+M6+M74):** radicado, solicitante, SLA visível, resposta e export para autoridade; comunicado oficial com recibo por canal; SAC multinivel da administradora (M33) com canais reais.
- **Resíduos/reciclagem, aseo, jardinería, piscina:** orquestração (escala, assistência, evidência, certificado) — execução física fora (§7), suporte digital completo na Onda 2/3.

### 3.8 Traspaso, revisor fiscal, representação e alcaldía (A/B/C)

Hoje: M31 8% spec, revisor é só role, certificado de alcaldía sem fluxo.

- **Traspaso entre administradoras (M31):** checklist inventariado com prazos — documentos e livros, saldos e cartera por unidade, contratos e pólizas vigentes, credenciais (banco, pasarela, DIAN, portais) transferidas sem compartilhar senha em chat, inventário patrimonial (M23), chaves/acessos, ata de entrega assinada; residente e consejo não perdem acesso porque a gestão trocou (desacoplar residente do vínculo de gestão — P0 de dashboards).
- **Revisor fiscal (função em M2/M32/M13):** eleito pela assembleia (obrigatório comercial/misto; residencial se assembleia decidir), acesso de leitura financeira real, plano de auditoria, achados e dictamen assinado publicado, independência registrada; auditoria administrativa/forense como projeto parceiro (R14).
- **Representação e alcaldía (M2+M16+M44):** certificado de existência/representação, inscrição de atos, reforma de regulamento elevada a escritura, administração provisória/1ª assembleia pós-construtora com recebimento técnico de zonas comuns (inventário + garantias do construtor).

### 3.9 Pessoal sem folha (G)

Hoje: M52 30% (tenant real nasce vazio, sem CRUD cargos/equipes), M39 12% fora da main (#514 slot 0106), ciclo de vida inexistente, folha externa por ADR-007.

- **Dentro:** cargos/equipes/oncall com CRUD e provisionamento em tenant real (#686), marcação/turnos/horas extras e recargos como **novedades**, staff sem email com PIN e revogação imediata, credenciais de vigilância (licença SuperVigilancia da empresa, credencial e curso do guarda), seleção/capacitação/dotação/exames como registro (liga M76), vacaciones/licencias/incapacidades como novidade.
- **Fora:** liquidação de folha, IBC/PILA, nómina electrónica — export de novedades para o sistema externo do contador/administradora, com conferência de retorno. Não prometer folha no piloto.

### 3.10 Comercial e receita acessória (H)

Exploração de zonas comuns (M49–M51) só depois de dinheiro+DIAN; marketplace nas duas classes (§2 R6/R7) sobre M27/M43; administradoras licenciadas (M28) como canal B2B depois de ADM L1 provado; publicidade (M20/M29) e energia/telecom (M50) via parceiro; diagnóstico/plano de melhoria (M14/M75) com números reais de M8 — dashboard sem dinheiro é shell. Imobiliário e Airbnb fora (§7).

### 3.11 Matriz 88 → épico → onda (resumo executável)

| Cat. | Serviços | Épico(s) | Completo em |
|---|---|---|---|
| A (10) | Representação, assembleia ord./extra, conselho, livros, alcaldía, regulamento, provisória, rendição, traspaso | E04 assembleia, E05 rendição, E13 traspaso/revisor/alcaldía | 4 na O1 · 8 na O2 · 10 na O3 |
| B (16) | Orçamento, liquidação, recaudo, pagamentos, fundo, cartera, cobrança, acordos, cobro jurídico, paz y salvo, tesouraria, contabilidade, estados, DIAN, revisoría, auditoria | E01–E03 dinheiro, E07 contábil/DIAN, E08 jurídico, E13 revisor | 7 na O1 · 14 na O2 · 16 na O3 |
| C (10) | Jurídico, contratação, licitações, contratos, seguros ×2, SG-SST, SST contratistas, dados, SARLAFT | E08–E11, E06 audit/dados | 1 na O1 · 8 na O2 · 9 na O3 |
| D (18) | Preventivo, corretivo, ascensor, bombas/planta, tanques/gás/extintores, fachadas, piscina, aseo, jardinería, fumigação, resíduos, correspondência, parqueadero, mascotas, bicicletas/depósitos, obras, trasteos, patrimônio | E10 preventivo/patrimônio, E12 censos, E15 operação campo | 2 na O1 · 12 na O2 · 16 na O3 |
| E (10) | Vigilância, conserjería, portería virtual, rondas, visitantes, citofonía, CCTV, acesso IoT, minuta, emergências | E15 portería, E16 segurança/emergência | 2 na O1 · 7 na O2 · 9 na O3 |
| F (10) | Directorio, PQRS, comunicados, reservas, aluguel salão, eventos, convivência, biblioteca, SAC, IA/WhatsApp | E06 M74, E09 convivência, E15/E17 residentes | 3 na O1 · 8 na O2 · 10 na O3 |
| G (6) | Equipo, assistência/turnos, folha, ciclo de vida, proveedores, trabalhadores/unidade | E14 pessoal sem folha, M43 | 1 na O1 · 4 na O2 · 5 na O3 |
| H (8) | Exploração zonas, marketplace vecinal, administradoras B2B, imobiliário, Airbnb, reformas unidade, energia/telecom, diagnóstico | E17 receita acessória | 1 na O1 · 3 na O2 · 6 na O3 |

---

## 4. Specs resumidas P0/P1

Formato por épico: **Escopo · Dados (RLS regra C) · Telas por contexto · Contratos · Seed · Testes · Aceite**. Contrato = Zod em `packages/contracts` + rota `/v1/...` + evento M73; nome final segue convenção do repo na spec detalhada. Toda escrita financeira/direito gera `audit_log` (E06) e notificação quando há residente afetado (M74).

### P0 — sem isto não vende como administradora completa

#### E01 · Orçamento, liquidação por coeficiente e cartera (M8+M45) — Onda 1
- **Escopo:** orçamento anual versionado e aprovado em assembleia; rubros PUC; quota ordinária/extraordinária; fundo de imprevistos ≥1% segregado; liquidação mensal por coeficiente; aging, juros até teto legal, pronto pago configuráveis.
- **Dados:** `budget`, `budget_line`, `coefficient_snapshot`, `charge` (quota/juros/multa com origem), `unit_ledger_entry` (append-only), `imprevistos_fund`; tudo `coproperty_id` + RLS regra C; dinheiro em centavos.
- **Telas:** ADM carteira multi-conjunto e aging por conjunto · CON orçamento vs. executado, liquidar mês · GOV aprovar orçamento/desvios · RES estado de conta · CNT rubros/PUC.
- **Contratos:** `POST /v1/budgets`, `POST /v1/budgets/:id/approve` (exige ata E04), `POST /v1/billing-runs` (idempotente por período), `GET /v1/units/:id/statement`; eventos `budget.approved`, `charge.issued`.
- **Seed:** 2 conjuntos (VIS 200 un. morosidade alta; estrato alto 80 un.), coeficientes somando 100%, 6 meses de liquidação e mora realista.
- **Testes:** soma de coeficientes, arredondamento/resíduo, re-liquidação idempotente, cross-tenant (cartera de A invisível em B), fundo 1%/suspensão 50%.
- **Aceite:** liquidar o mês de um conjunto real e bater o total com o Excel atual centavo a centavo, explicando cada diferença.

#### E02 · Recaudo, pagamentos, conciliação e tesouraria (M9+M35+M45+M55) — Onda 1
- **Escopo:** criar intent de pagamento; PSE/Nequi/Daviplata/Bre-B/cartão; merchant por NIT; webhook idempotente; conciliação por extrato importado; contas, caixa menor, CxP com dupla autorização; fechamento de mês com trava.
- **Dados:** `payment_intent`, `payment`, `bank_account`, `bank_statement_line`, `reconciliation_match`, `payable`, `petty_cash_entry`, `month_close`.
- **Telas:** ADM recaudo do dia e exceções multi-conjunto · CON conciliação, CxP, fluxo de caixa · GOV aprovar pagamento acima do teto (M36) · RES pagar e comprovante · PC estado do seu pagamento.
- **Contratos:** `POST /v1/payment-intents`, webhook pasarela assinado, `POST /v1/bank-statements/import`, `POST /v1/month-close`; eventos `payment.settled`, `month.closed`.
- **Seed:** extrato bancário sintético com matches, parciais, duplicado e não identificado; CxP de vigilância/aseo/ascensor.
- **Testes:** webhook repetido não duplica, pagamento parcial aloca certo (E01), mês fechado rejeita edição, credencial de um NIT não cobra outro tenant.
- **Aceite:** mês fechado de conjunto real conciliado sem planilha paralela; diferença não identificada com dono e prazo, não escondida.

#### E03 · Cobrança persuasiva, acordos e paz y salvo (M54+M8) — Onda 1
- **Escopo:** régua de cobrança por aging, plantillas, janela Ley 2300 imposta, log de contato, acordo de pagamento com quebra, paz y salvo/estado de conta com verificação, certificado de dívida p/ jurídico.
- **Dados:** `collection_case`, `collection_contact_log`, `payment_agreement`, `agreement_installment`, `peace_certificate` (hash/verificação).
- **Telas:** ADM fila de cobrança multi-conjunto e recuperado por êxito (R2) · CON casos e acordos · GOV carteira e recuperação (sem expor dado pessoal além do necessário) · RES acordo e paz y salvo · PC advogado recebe dossiê (E08).
- **Contratos:** `POST /v1/collection-cases/:id/contacts` (rejeita fora da janela), `POST /v1/payment-agreements`, `POST /v1/units/:id/peace-certificate`; evento `agreement.broken`.
- **Seed:** casos em cada faixa de aging, acordo vigente e quebrado, contato fora de janela bloqueado.
- **Testes:** janela Ley 2300 (horário/frequência/canal), paz y salvo negado com saldo/acordo quebrado, quebra de acordo reativa juros conforme config.
- **Aceite:** campanha de cobrança real com log completo e zero contato fora da janela; recuperado medido contra linha de base.

#### E04 · Assembleia operável (M10+M46+M36+M65) — Onda 1
- **Escopo:** convocação com pauta/documentos e recibo, poderes digitais com limite, snapshot de coeficientes, quórum ao vivo, voto único por unidade, maiorias por decisão, ata assinada e publicada, livro de atas, impugnação, modo evento avulso (R1).
- **Dados:** `assembly`, `assembly_agenda_item`, `assembly_attendance`, `proxy_power`, `ballot`, `vote`, `assembly_minutes` (hash-chain).
- **Telas:** ADM calendário de assembleias multi-conjunto · CON convocar/conduzir · GOV pauta e ata · RES convocação, poder, votar, ata · PLAT evento avulso/faturamento do evento.
- **Contratos:** `POST /v1/assemblies`, `POST /v1/assemblies/:id/proxies`, `POST /v1/assemblies/:id/votes` (um por unidade/decisão), `POST /v1/assemblies/:id/minutes/sign`; eventos `assembly.quorum_reached`, `assembly.closed`.
- **Seed:** ordinária com orçamento (E01), poder, voto secreto e qualificado, 2ª convocação.
- **Testes:** quórum por coeficiente (não por cabeça), poder acima do limite rejeitado, voto duplicado presencial+virtual impossível, ata imutável após assinatura.
- **Aceite:** assembleia ordinária real (ou réplica com coeficientes reais) com quórum, votação e ata publicada sem ata paralela em Word.

#### E05 · Rendição de contas e aprovações do conselho (M32+M36) — Onda 1
- **Escopo:** criar aprovação (hoje ausente, #536), votação do conselho, rendição mensal/anual gerada dos dados, publicação com recibo, semáforo de obrigações (M44) ligado a alertas.
- **Dados:** `approval` (existente, + criação), `accountability_report` (snapshot + fontes), `obligation` (existente, + CRUD/alertas).
- **Telas:** ADM rendições pendentes multi-conjunto · CON gerar rendição · GOV aprovar/rejeitar gasto e rendição · RES rendição legível e documentos vigentes.
- **Contratos:** `POST /v1/approvals`, `POST /v1/accountability-reports/generate`; evento `report.published`.
- **Seed:** rendição de mês fechado (E02) com desvio de rubro explicado.
- **Testes:** rendição só de período fechado, número da rendição = número da cartera/tesouraria, aprovação acima do teto exige conselho.
- **Aceite:** conselho aprova a rendição do mês dentro da plataforma e o residente a lê sem pedir PDF à administradora.

#### E06 · Fundação: notificações M74 + audit log M34 (dependência de todos) — Onda 1, começa antes
- **Escopo:** WhatsApp oficial com opt-in e plantillas, push/PWA, email transacional, preferências e recibo por canal; `audit_log` persistido com hash-chain e leitura por papel; direitos do titular Ley 1581 mínimos.
- **Dados:** `notification`, `notification_delivery`, `channel_consent`, `audit_log` (append-only).
- **Telas:** ADM/CON fila e falhas de entrega · RES preferências/opt-in · GOV trilha de auditoria do conjunto · PLAT saúde de canais.
- **Contratos:** consumidor M73 → M74 com idempotência por evento; `GET /v1/audit-log` filtrado por papel.
- **Seed:** opt-in/opt-out, entrega falha e retry, trilha de liquidação→pagamento→rendição.
- **Testes:** sem opt-in não envia WhatsApp de cobrança, audit não edita/apaga, cross-tenant na trilha.
- **Aceite:** comunicado oficial e aviso de cobrança reais entregues com recibo; auditor reconstrói quem mudou um saldo sem acesso ao banco.

#### E15 · Portería e paqueteria de campo (M3+M4) — P0 de campo, paralelo
- **Escopo:** visita/domiciliario/proveedor com autorização e QR, check-in/out, minuta digital com assinatura de turno, encomenda com foto/aviso/entrega.
- **Dados:** `visit`, `visitor_pass`, `shift_log` (minuta), `parcel` (completar existente).
- **Telas:** CON/portería fluxo <60s (tablet/PWA) · RES autorizar visita e receber encomenda · ADM incidentes multi-conjunto.
- **Contratos:** `POST /v1/visits`, `POST /v1/visits/:id/check-in`, `POST /v1/parcels/:id/deliver`; eventos p/ M74.
- **Seed:** turno completo com visita, domiciliario, encomenda entregue e pendente.
- **Testes:** QR expirado/reusado rejeitado, minuta de turno assinada imutável, cross-tenant.
- **Aceite:** uma semana de portería real sem minuta de papel; tempo médio de registro medido.

### P1 — completa o pacote da administradora

#### E07 · Contabilidade NIIF/PUC, DIAN e sync do contador (M13+M47+M48) — Onda 2
- **Escopo:** PUC PH, journal gerado de eventos, período/fecho, estados financeiros, retenções/exógena, fatura eletrônica só de exploração (PT), export/import Siigo/Helisa `.xlsx`.
- **Dados:** `chart_account`, `journal_entry/line`, `accounting_period`, `tax_withholding`, `exogenous_report`, `electronic_invoice`.
- **Telas:** CNT multi-conjunto (journal, fecho, estados) · CON estados p/ conselho · ADM semáforo contábil/tributário · GOV estados aprovados.
- **Contratos:** `POST /v1/journal-entries` (manual só contador, com suporte), `POST /v1/accounting-periods/:id/close`, `POST /v1/erp-sync/export`; evento `period.closed`.
- **Seed:** mês completo E01+E02 virando journal e estados; retenção em CxP de vigilância.
- **Testes:** partida dobrada sempre fecha, período fechado trava, quota não gera fatura, exploração gera fatura+IVA.
- **Aceite:** contador do piloto fecha o mês e gera exógena/retenções sem redigitar; divergência com Siigo explicada linha a linha.
- **Bloqueio externo:** PT DIAN assinado e amostra oficial Siigo/Helisa — sem isso, fatura em produção não promete.

#### E08 · Cobro jurídico e gestão jurídica (M22) — Onda 2
- **Escopo:** dossiê e título executivo, caso jurídico com estado procesal e honorários, conceitos/petições/tutelas com prazos, biblioteca de minutas.
- **Dados:** `legal_case`, `legal_deadline`, `legal_document` (M16), `debt_certificate`.
- **Telas:** ADM casos multi-conjunto e recuperado · CON caso por unidade · GOV estado agregado · PC advogado atualiza estado procesal · RES acordo dentro do processo (via E03).
- **Contratos:** `POST /v1/legal-cases` (exige certificado E03), `PATCH /v1/legal-cases/:id/stage`; evento `legal_case.recovered` → cartera.
- **Seed:** caso em mandamiento, acordo judicial, caso recuperado.
- **Testes:** sem certificado não abre cobro jurídico, recuperação aloca na cartera, prazo vencendo alerta M74.
- **Aceite:** advogado parceiro conduz caso real só pela plataforma; honorário por êxito (R3) calculado e visível.

#### E09 · Convivência, manual versionado e sanções com devido processo (M25) — Onda 2
- **Escopo:** regulamento/manual versionado e publicado, queixa→descargos→comitê→sanção/recurso, mediação, multa só com processo concluído.
- **Dados:** `regulation_version`, `coexistence_case`, `sanction`.
- **Telas:** CON casos e comitê · GOV comitê de convivencia · RES manual vigente, descargos, recurso · ADM conflitos recorrentes multi-conjunto.
- **Contratos:** `POST /v1/coexistence-cases`, `POST /v1/coexistence-cases/:id/sanction` (exige devido processo); evento `sanction.applied` → charge E01.
- **Seed:** caso de ruído com mediação, sanção com recurso, manual v2 publicado.
- **Testes:** sanção sem descargos impossível, manual vigente único por data, multa entra na cartera com origem rastreável.
- **Aceite:** caso real resolvido com trilha completa; nenhuma multa manual fora do fluxo no conjunto piloto.

#### E10 · Seguros, patrimônio e preventivo certificado (M26+M23+M11/M44) — Onda 2
- **Escopo:** pólizas e sinistros, inventário de bens comuns, plano preventivo por sistema com certificado e semáforo 60/30/15, OT corretiva com foto/SLA.
- **Dados:** `insurance_policy`, `insurance_claim`, `common_asset`, `preventive_plan`, `compliance_certificate`.
- **Telas:** ADM semáforo legal multi-conjunto (póliza/ascensor/tanque/gás) · CON patrimônio e preventivos · GOV cobertura vs. avalúo · PC corretor/técnico anexa certificado · RES aviso de manutenção.
- **Contratos:** `POST /v1/insurance-policies`, `POST /v1/insurance-claims`, `POST /v1/preventive-plans/:id/complete` (exige certificado); evento `certificate.expiring`.
- **Seed:** póliza vencendo em 45 dias, ascensor certificado, sinistro de água, inventário com baixa aprovada.
- **Testes:** preventivo sem certificado não fecha, prêmio vira CxP/orçamento, valor segurado < avalúo alerta.
- **Aceite:** renovação de póliza real com cotação comparável registrada (R5) e nenhum vencimento legal descoberto por acaso.

#### E11 · SG-SST mínimo viável — M76 novo — Onda 2
- **Escopo:** matriz de perigos, plano anual, capacitações, exames (só estado/vencimento), EPP, incidentes, verificação SST/seguridade social de contratistas.
- **Dados:** `sst_risk_matrix`, `sst_plan_item`, `training_record`, `medical_exam_status`, `ppe_delivery`, `contractor_compliance`.
- **Telas:** ADM semáforo SST multi-conjunto · CON plano e vencimentos · PC especialista SST/contratista comprova · GOV indicadores mínimos.
- **Contratos:** `POST /v1/sst/plan-items`, `POST /v1/contractors/:id/compliance` (bloqueia OT/contrato se vencido).
- **Seed:** porteiro/todero com exame e EPP, contratista de fachada com PILA vencida bloqueado.
- **Testes:** diagnóstico médico nunca armazenado/exposto, OT de altura sem verificação rejeitada, cross-tenant.
- **Aceite:** auditoria SST de um conjunto empregador respondida com registros da plataforma, sem pasta paralela.

#### E12 · Censos, trasteos, obras e parqueadero (M18+M56+M72) — Onda 2
- **Escopo:** ocupação, mascotas, veículos, bicicletas/depósitos/llaves/medidores, trabalhadores por unidade, trasteos, obras locativas, parqueadero atribuído/sorteo/tarifado.
- **Dados:** `pet`, `vehicle`, `census_entry`, `unit_worker`, `move_request`, `renovation_request`, `parking_spot/assignment`.
- **Telas:** CON censos e autorizações · RES cadastrar mascota/veículo, pedir trasteo/obra · portería conferir pase/placa · ADM ocupação multi-conjunto.
- **Contratos:** `POST /v1/pets`, `POST /v1/move-requests`, `POST /v1/parking-assignments` (sorteo com seed auditada).
- **Seed:** censo completo de um conjunto, sorteio de parqueadero, trasteo com depósito.
- **Testes:** limite de mascotas é config (não proibição ilegal), sorteio reproduzível/auditável, pase de trabalhador vencido nega acesso.
- **Aceite:** censo anual real feito pelo residente no app, sem formulário de papel da administradora.

#### E13 · Traspaso, revisor fiscal, alcaldía e provisória (M31+M2/M32) — Onda 2
- **Escopo:** checklist de entrega inventariada (documentos, saldos, contratos, credenciais, patrimônio, chaves), ata de traspaso, função do revisor (plano, achados, dictamen), certificado de alcaldía, administração provisória e recebimento do construtor.
- **Dados:** `handover`, `handover_item`, `fiscal_reviewer_opinion`, `legal_certificate`.
- **Telas:** ADM entrada/saída de conjuntos · CON/GOV ata e dictamen publicados · CNT revisor leitura financeira · RES continuidade sem novo cadastro.
- **Contratos:** `POST /v1/handovers`, `POST /v1/handovers/:id/sign`, `POST /v1/reviewer-opinions`.
- **Seed:** traspaso completo com saldo de cartera batendo E01 e credencial transferida.
- **Testes:** traspaso não fecha com item crítico pendente sem ressalva assinada, residente mantém acesso pós-traspaso, revisor não edita lançamento.
- **Aceite:** troca real de administradora (ou simulada com dados reais) sem perda de memória nem senha compartilhada em chat.

#### E14 · Pessoal completo sem folha (M52+M39) — Onda 2
- **Escopo:** CRUD cargos/equipes/oncall, provisionamento tenant real, marcação/turnos/novedades, PIN sem email, credenciais de vigilância, ciclo de vida como registro, export p/ nómina externa.
- **Dados:** `staff_role/team` (completar M52), `shift`, `attendance_mark`, `payroll_novelty_export`, `guard_credential`.
- **Telas:** ADM pessoal multi-conjunto · CON escala e marcação · staff PIN · PC empresa de vigilância comprova licença/credenciais.
- **Contratos:** `POST /v1/staff-teams`, `POST /v1/attendance-marks`, `POST /v1/payroll-novelties/export`.
- **Seed:** equipe de portería/aseo com turnos, hora extra e novidade exportada.
- **Testes:** tenant novo nasce com catálogo (não vazio), PIN revogado perde acesso no ato, export bate com marcações.
- **Aceite:** mês de novidades exportado e aceito pelo contador/sistema externo sem redigitação.

### P2 — receita e diferenciação (spec curta)

#### E16 · Segurança e emergências (M21+M71+M12+M15) — Onda 2/3
Rondas com checkpoint, pânico, plano/brigada/simulacro, censo de apoio, clipes/LPR e comando IoT confirmado no edge. Aceite: simulacro real registrado e ronda auditável; hardware que o conjunto já tem integrado antes de vender hardware novo.

#### E17 · Receita acessória operável (M49–M51+M27/M28+M20/M29+M50) — Onda 3
Exploração de zonas comuns com IVA/DIAN (depende E07), marketplace classe residente (R6) e classe condomínio sobre M43 (R7), administradoras licenciadas B2B, publicidade indoor e energia/telecom via parceiro, diagnóstico com números de M8. Aceite por receita: aprovação registrada, repartição na rendição E05, zero take oculto.

---

## 5. Épicos, donos e dependências

Dono = time C que assina (carta do time); FDE valida campo em todos os P0/P1; Segurança revisa regra C/permissões; Banco de Dados dona fila de migrations (um turno por vez, slot confirmado no journal — nenhum épico fura a fila).

| Épico | Onda | Dono (C) | Apoio | Depende de | Destrava |
|---|---|---|---|---|---|
| E06 M74 + audit M34 | 1 (primeiro) | Integrações/API | Segurança, FDE | M73 eventos; helper RLS regra C; #634 na fila | E03, E04, E05, PQRS, portería |
| E01 Orçamento/cartera | 1 | Banco de Dados | FDE, System Designer | M1 coeficientes, M2 roles, E06 audit | E02, E03, E05, E07, E08 |
| E02 Recaudo/conciliação/tesouraria | 1 | Integrações/API | Banco de Dados, Segurança | E01 charges; pasarela + credencial por NIT; Bre-B decisão | E05, E07, R4 |
| E03 Cobrança/acordos/paz y salvo | 1 | FDE | Integrações/API (WhatsApp), Segurança | E01 aging, E06 canal+log | E08, R2 |
| E04 Assembleia | 1 | System Designer | FDE, Integrações/API (LiveKit M65) | M1 coeficientes, M36 assinatura, E06 recibo | E01 aprovação, E05, R1 |
| E05 Rendição/aprovações | 1 | System Designer | FDE | E01+E02 mês fechado, M36 criar aprovação | Confiança do conselho, E13 |
| E15 Portería/paqueteria | 1 paralelo | FDE | System Designer | M2 PIN/staff, E06 aviso | E12, E16, retenção diária |
| E07 Contábil/DIAN | 2 | Banco de Dados | Integrações/API, FDE (contador real) | E01/E02 eventos; PT DIAN; amostra Siigo/Helisa | E13 revisor, E17 exploração |
| E08 Cobro jurídico/jurídico | 2 | FDE | System Designer | E03 certificado/dossiê; advogado parceiro PC | R3 |
| E09 Convivência M25 | 2 | System Designer | FDE | M5 PQRS, E01 multa→charge, E06 | Sanção legítima |
| E10 Seguros/patrimônio/preventivo | 2 | System Designer | FDE, Integrações/API | M16 contratos, M44 obrigações, E06 alertas | R5, E13 inventário |
| E11 SG-SST M76 | 2 | FDE | Segurança, System Designer | M52 pessoal, M43 contratistas | E14, OT segura |
| E12 Censos/trasteos/parqueadero | 2 | FDE | System Designer | M1 unidades, E15 portería | E16 emergência |
| E13 Traspaso/revisor/alcaldía | 2 | System Designer | Segurança, Banco de Dados | E01 saldos, E07 leitura, E10 inventário, desacoplar residente da gestão | Troca de administradora sem trauma |
| E14 Pessoal sem folha | 2 | Banco de Dados | FDE | #514 M39 na fila, #686 provisionamento, E11 | Export nómina, vigilância verificada |
| E16 Segurança/emergências | 2/3 | Integrações/API | FDE, Segurança | E15, E12 censo, hardware existente | Porteria remota parceiro R12 |
| E17 Receita acessória | 3 | FDE | Integrações/API, System Designer | E02 pagamentos, E07 IVA/DIAN, massa de residentes | R6–R11 |

**Ordem dentro da Onda 1:** higiene sem migration (helper RLS, tela M17, criar aprovação M36, seed) → fila viva (#514 → #659 → #634 conforme decisão registrada) → E06 → E01 → E04 em paralelo (cunha comercial não espera cartera) → E02 → E03 → E05; E15 em paralelo com dono de campo. Assembleia vendável antes de cartera completa é intencional; rendição só promete depois de E01+E02 fecharem um mês.

**Riscos que mandam no desenho:** (1) dinheiro na conta errada — merchant por NIT e conciliação desde o dia 1; (2) cobrança abusiva — Ley 2300 imposta por código, não por treinamento; (3) assembleia impugnada — snapshot de coeficientes, voto único e ata hash são o produto; (4) contador que não adota — via Siigo/Helisa coexiste com livro interno; (5) take oculto — receita declarada ou não entra; (6) módulo novo com policy `TO public` — regra C é gate de merge.

## 6. Decisões só do Julio (com recomendação FDE C)

1. **Assembleia incluída ou por evento?** Recomendo híbrido: evento avulso para não-cliente, incluída no plano anual/alto, cobrada à parte no plano básico. Retenção sem renunciar à cunha.
2. **Cobrança por êxito: operação própria ou parceiro?** Recomendo começar assistida por parceiro jurídico/cobrança com a plataforma dona do log e da régua; internalizar só com volume e supervisão jurídica própria.
3. **PT DIAN e OCR:** assinar PT antes da Onda 2 (fatura de exploração) e escolher OCR só com amostra real de faturas do piloto.
4. **Bre-B no piloto:** sim, como meio de recaudo junto a PSE/Nequi — custo e hábito do residente mandam; confirmar pasarela que o suporte por NIT.
5. **Marketplace classe residente — decidido (D23, Julio 2026-12-13):** sem comissão transacional sobre serviço ao residente; monetização por lead fee/assinatura fora do app, pagamento por fora com comprovante + confirmação (D20) e disputa sem custódia. Classe condomínio sem comissão sobre CxP; comissão de insumo B2B só fatura declarada plataforma→fornecedor (D22).
6. **Serviços físicos e imobiliário:** manter orquestrar/parceiro e fora do piloto, respectivamente (§7). Reabrir só com operação e licença próprias conscientes.

## 7. Fora por decisão (não é lacuna, é fronteira)

| Fora | Por quê | O que fazemos no lugar |
|---|---|---|
| Folha/PILA/nómina electrónica (execução) | ADR-007; regulado e já resolvido pelo contador | Novedades, marcação e export conferido (E14) |
| Arrendamento/venda/avalúos, Airbnb (gestão) | Vira imobiliária/operadora; regulamento nem sempre permite | Vitrine de profissionais parceiros (R7/R19) |
| Vigilância/aseo/jardinería (execução física) | Licenças, folha e operação 24/7 mudam o negócio | Escala, credenciais, evidência e auditoria (E14/E15) |
| SARLAFT pleno | Peso regulatório desproporcional ao piloto | Triagem/registro e Ley 1581 operável (E06) |
| Reforma dentro da unidade (execução) | Obra é de empreiteira | Autorização, contratista verificado, vitrine (E12/R7) |
| Venda de dados/benchmark identificável | Ley 1581 e confiança | Nada; revisitar anonimizado com base grande (R20) |

## 8. Como saber que funcionou (métricas de campo)

- **Dinheiro:** % de conjuntos fechando o mês sem Excel; recaudo online/total; dias de conciliação; recuperado de cartera e custo por peso recuperado.
- **Assembleia:** eventos realizados, quórum médio, impugnações, tempo convocação→ata publicada, conversão evento→plano anual.
- **Confiança:** rendições publicadas no prazo, aprovações do conselho na plataforma, PQRS dentro do SLA, churn de administradora/conjunto.
- **Receita acessória:** attach por conjunto (assembleia, êxito, pagamentos, seguros, marketplace) com repartição visível; receita acessória / receita SaaS.
- **Cobertura:** barra §0 recalculada por onda com a mesma definição — completo só com aceite de campo assinado pelo C dono e validação FDE.

---

**Assinatura:** FDE C (líder da frente, com System Designer) — desenho pronto para a coordenação fatiar em specs/PRs por épico, respeitando fila de migrations e um dono por arquivo/PR.
