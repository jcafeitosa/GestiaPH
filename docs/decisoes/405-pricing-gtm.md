# Decisão #405 — Pricing: hipótese do GTM não fecha

Issue: [#405 Pricing: hipótese do GTM não fecha](https://github.com/jcafeitosa/GestiaPH/issues/405).
Este documento só prepara a decisão do dono; não fixa preço nem tratamento de IVA.

## 1. Pergunta de decisão

O dono mantém a hipótese de preço do GTM (COP 3.500/unidade com mínimo ~30, ou ARPA fixo por copropiedad), adota a proposta interna `P = 250.000 + 1.600 × unidades`, ou escolhe outra âncora — e como o preço de vitrine é exibido com/sem IVA?

> **Status (item 83, 2026-12-14):** respondido pelo dono — DECIDIDO-DONO (ver §6). A pergunta de IVA (vitrine com/sem IVA; tratamento do SaaS/ReteIVA) não foi respondida: **pendente**, sem resposta inventada.

## 2. Contexto e evidência

- A issue #405 resume o achado CFO: COP 3.500/un. dá 16% de margem com 30 unidades; ARPA fixo negativo com 400 unidades; proposta `P = 250.000 + 1.600 × un.` «aprovada como hipótese»; exibir sempre com IVA; nada publicado (corpo da issue #405).
- A tabela de unit economics da revisão CFO (suposições marcadas [S], «a validar com medição», preços sem IVA) estima custo total de COP 88,1 mil/mês para 30 unidades, COP 133,7 mil para 120 e COP 253,2 mil para 400, com preço mínimo para 70% de margem de ~294 mil, ~444 mil e ~844 mil respectivamente — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:52-59](../archive/2026-12/revisao/2026-12-10-cfo.md).
- A conclusão CFO é direta: «A hipótese do GTM não fecha: COP 3.500/un. dá 16% de margem com 30 unidades; ARPA fixo de COP 180 mil dá margem negativa com 400 unidades. O "mínimo ~30 unidades" não cobre o custo» — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:64](../archive/2026-12/revisao/2026-12-10-cfo.md). O custo é dominado por fixos por tenant (compute, WhatsApp, suporte) — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:63](../archive/2026-12/revisao/2026-12-10-cfo.md).
- A proposta interna (não publicável sem o CEO) é: `P = 250.000 + 1.600 × unidades` por copropiedad; tiers Esencial 3.500 / Plus 4.500 / Pro 5.500; mínimo faturável COP 250 mil; desconto de administradora até 15% só sobre a parte por unidade, com piso de margem de 65%; add-ons metrificados — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:67](../archive/2026-12/revisao/2026-12-10-cfo.md).
- O GTM arquivado publica a hipótese antiga nos dois formatos: híbrido COP 3.500–5.500/unidade/mês com mínimo ~30 unidades e ARPA COP 180.000–450.000/copropiedad/mês — [docs/archive/2026-12/programa/gtm-es-co.md:100-101](../archive/2026-12/programa/gtm-es-co.md), repetida em [docs/archive/2026-12/programa/gtm-es-co.md:200-201](../archive/2026-12/programa/gtm-es-co.md). O próprio GTM manda publicar a calculadora antes de campanha paga — [docs/archive/2026-12/programa/gtm-es-co.md:204](../archive/2026-12/programa/gtm-es-co.md).
- A decisão registrada do CEO (2026-12-10, revogável) aprovou a proposta **como hipótese de trabalho**, com «preço ao consumidor sempre exibido com IVA incluído; nada publicado» — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:83](../archive/2026-12/revisao/2026-12-10-cfo.md). Continua pendente a pergunta fina: vitrine com IVA para conjunto único e sem IVA para administradora, e o tratamento de IVA do SaaS — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:69](../archive/2026-12/revisao/2026-12-10-cfo.md).
- A âncora pública de mercado citada no blueprint é ~COP 1.000–1.600/unidade/mês, e «software de gestão sozinho comprime margem» — a receita estaria no attach — [docs/desenhos/2026-12/blueprint/01-visao-papeis-modulos.md:39-40](../desenhos/2026-12/blueprint/01-visao-papeis-modulos.md).
- Pré-condição de medição: «Metering inexistente (`saas_plan`, `saas_subscription`, contadores de uso). Sem isso nenhum add-on é cobrável» (CFO-P1-12) — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:41](../archive/2026-12/revisao/2026-12-10-cfo.md).
- Dados faltantes: custo real por tenant medido (hoje suposições [S]) — fornece CFO/CTO via metering de M60; tratamento de IVA/ReteIVA do SaaS — fornece contador ([PENDENTE-ASESOR] em [docs/archive/2026-12/revisao/2026-12-10-cfo.md:69](../archive/2026-12/revisao/2026-12-10-cfo.md)); preço público de concorrente reverificado — fornece CMO ([docs/product/competencia-precios-publicos.md:11](../product/competencia-precios-publicos.md) manda reverificar antes de pitch).

Partes afetadas: conjunto único (paga por unidade), administradora (paga por portfólio, contesta fatura), residente (nunca vê paywall de feature core, desenho do blueprint), GestiaPH/CFO (margem e metering), CMO (vitrine pública).

## 3. Opções

### A. Manter a hipótese do GTM (3.500/un., mínimo ~30; ARPA fixo 180–450 mil)

- Prós: simples de comunicar; valor por unidade próximo ao que o mercado CO publica por conjunto pequeno.
- Contras: pelos números do CFO, margem de 16% em conjunto de 30 unidades e margem negativa no ARPA fixo com 400 unidades ([docs/archive/2026-12/revisao/2026-12-10-cfo.md:64](../archive/2026-12/revisao/2026-12-10-cfo.md)); o mínimo de ~30 unidades não cobre o custo fixo.
- Custo: prejuízo operacional por tenant pequeno/grande até o attach existir; custo do attach ainda não medido — **dado faltante**, fornece CFO.

### B. Proposta CFO como preço de vitrine (`P = 250.000 + 1.600 × un.`, mínimo 250 mil, piso de margem 65%)

- Prós: cobre o custo fixo por tenant em qualquer tamanho (a base de 250 mil paga compute/WhatsApp/suporte antes da parte variável); desconto de administradora limitado protege a margem; add-ons metrificados viram receita sem reprecificar o core.
- Contras: ticket de entrada maior que a âncora de mercado 1.000–1.600/un. em conjuntos pequenos; exige metering de M60 antes de cobrar add-on ([docs/archive/2026-12/revisao/2026-12-10-cfo.md:41](../archive/2026-12/revisao/2026-12-10-cfo.md)); calculadora pública precisa ser construída (GTM:204).
- Custo: desenvolvimento do metering/calculadora — **dado faltante**, fornece CTO (estimativa) e o dono aprova o orçamento.

### C. Âncora de mercado plana (~1.000–1.600/un.) com receita no attach

- Prós: entra competitivo frente a concorrentes CO publicados; o attach (assembleia, pagamentos, marketplace) carrega a margem, como desenha o blueprint.
- Contras: sem attach vivo, o core opera no limite ([docs/desenhos/2026-12/blueprint/03-servicos-dinheiro-legal.md:17](../desenhos/2026-12/blueprint/03-servicos-dinheiro-legal.md)); attach também depende de metering e de gates (G-PAY, G-FISC) ainda abertos.
- Custo: subsidiar o core até o attach vender; custo por tenant continua **dado faltante** (CFO/CTO).

Sobre o IVA (vale para qualquer opção): exibir sempre com IVA incluído ao consumidor já está decidido como guardrail ([docs/archive/2026-12/revisao/2026-12-10-cfo.md:83](../archive/2026-12/revisao/2026-12-10-cfo.md)); falta o dono confirmar se a administradora vê preço sem IVA e qual o tratamento do SaaS — **dado faltante** do contador.

## 4. Recomendação

**Recomendação:** aceita pelo dono como **DECIDIDO-DONO (§6)** — opção **B** como preço de vitrine (`P = 250.000 + 1.600 × unidades`). Razão: B é a única das três que fecha a conta nos três tamanhos medidos pelo CFO hoje ([docs/archive/2026-12/revisao/2026-12-10-cfo.md:54-64](../archive/2026-12/revisao/2026-12-10-cfo.md)), enquanto A perde dinheiro nas pontas e C depende de attach ainda não vendável. Publicar o preço ainda exige (i) confirmação do dono dos números da fórmula e (ii) a regra de exibição com IVA com parecer do contador — §6.

## 5. O que muda no sistema conforme a resposta

- Se B: M60 (billing SaaS) ganha planos, contadores de uso e piso de margem antes de qualquer add-on pago ([docs/archive/2026-12/revisao/2026-12-10-cfo.md:41](../archive/2026-12/revisao/2026-12-10-cfo.md)); a calculadora pública entra antes de campanha (GTM:204); o GTM arquivado é substituído pela tabela vigente.
- Se A ou C: a revisão trimestral e o alerta de tenant com margem abaixo do piso continuam necessários; C ainda exige o metering para cobrar o attach.
- Em qualquer resposta: nada é publicado sem a confirmação do dono e o tratamento de IVA do contador ([docs/archive/2026-12/revisao/2026-12-10-cfo.md:69](../archive/2026-12/revisao/2026-12-10-cfo.md)); a issue #405 fecha com «decisão do CEO registrada».

## 6. Resposta do dono

**DECIDIDO-DONO (2026-12-14):** preço de vitrine = proposta `P = 250.000 + 1.600 × unidades` por copropiedad (mínimo faturável COP 250 mil, piso de margem 65%, desconto de administradora até 15% sobre a parte por unidade com piso de 65% — opção B). Registrado como decisão do dono; **não é publicação**: nada vai à vitrine sem confirmação do dono dos números da fórmula e sem parecer do contador sobre IVA.

**Alerta do CFO mantido ao lado da decisão** (dado que o dono teve na mesa ao escolher): COP 3.500/un. dá 16% de margem com 30 unidades; ARPA fixo de COP 180 mil dá margem negativa com 400 unidades; o "mínimo ~30 unidades" não cobre o custo fixo ([docs/archive/2026-12/revisao/2026-12-10-cfo.md:64](../archive/2026-12/revisao/2026-12-10-cfo.md); síntese em §2). O preço de vitrine segue a proposta B com este dado na mesa.

**IVA: pendente.** A pergunta de exibição com/sem IVA (vitrine do conjunto único vs administradora; tratamento de IVA/ReteIVA do SaaS) não foi respondida pelo dono e permanece em aberto — não há decisão sobre IVA e não se inventa resposta ([docs/archive/2026-12/revisao/2026-12-10-cfo.md:69](../archive/2026-12/revisao/2026-12-10-cfo.md)).
