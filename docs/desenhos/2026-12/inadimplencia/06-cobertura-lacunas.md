# GestiaPH — Inadimplência: auditoria de cobertura de lacunas (anexo 06)

**Frente:** Design Patterns + Arquiteto (auditoria de cobertura) — **C assina**
**Data:** 2026-12-12 · **Coordenação:** Lume
**Diretriz (Julio, 2026-12-12 14:29 -05):** tudo que não for coberto deve ser
adicionado passando por todas as etapas, do brainstorm à documentação pronta
para desenvolvimento. Nenhuma lacuna fica só nomeada: cada uma entra no
desenho/spec/backlog com dono e aceite, ou é recusada com motivo registrado.
**Base auditada:** `gestiaph-inadimplencia-relatorio.md`, anexos 01 (estado no
clone), 02 (marco legal), 03 (jornada), 04 (spec executável), 05 (matriz de
partes) e a seção Inadimplência de `../blueprint/06-backlog-ondas.md`.

> **Veredito:** a frente está bem desenhada no núcleo (ledger, teto de juros,
> régua Ley 2300, acordo, contestação, anti-exposição) e **incompleta nas
> bordas onde a vida real entra**: migração da cartera histórica, eventos de
> vida/transferência, dinheiro excepcional (reverso, não identificado,
> terceiro pagador, espécie), prevenção completa (pronto pago, débito
> automático), privacidade operacional (retenção, auditoria nominal,
> exportação), gate G-MOR como processo (não só flag), calibração no piloto e
> dependências sem contrato de aceite (M74, cobrança, B0.5, M34/M36, B2.1).
> Nada disso exige módulo novo nem redesenho: fecha com **8 sub-épicos novos
> E-MOR-9..16** + extensões nomeadas aos E-MOR-1..8, detalhados na §3.

## 0. Método e regra de contagem

- **Unidade de contagem:** lacuna distinta deduplicada entre os 6 documentos.
  Cluster homogêneo com o mesmo destino conta 1 (ex.: as 16 travas do anexo
  02 §11 = 1 linha; os 14 anti-padrões do anexo 03 §7 = 1 linha recusada; os
  10 pontos [VALIDAR] do anexo 02 §12 = 3 linhas, porque têm donos/aceites
  diferentes: dictamen, checklist RPH por tenant, revalidação).
- **Classificação:** **(a)** já coberta com dono + aceite na spec/backlog
  (cito onde); **(b)** só nomeada — entra agora com dono C, épico, aceite
  verificável, dependência e onda; **(c)** recusada/fora com motivo.
- **Brainstorm (§2):** cada ideia — incluindo as sugeridas na ordem de
  auditoria — é avaliada (a)/(b)/(c). Ideia que já estava extraída na §1 é
  referenciada e **não** conta duas vezes no total distinto.
- Dono é sempre um **time C** da carta do time; "depende de X" nunca é dono.
  Dependência sem contrato de aceite vira ela mesma uma lacuna (b).

**Números crus:** ver §4 (contados das tabelas, não estimados).

---

## 1. Lacunas extraídas dos 6 documentos — tabela completa

| ID | Lacuna (fonte) | Destino | Dono C / épico / onda | Aceite verificável — ou onde já está coberta / motivo da recusa |
|---|---|---|---|---|
| L-01 | Sem cargo `billing_charges`: não há dívida/aging/estado de cuenta (01 §6.1) | **(a)** | Banco de dados C · cobrança F2 + E-MOR-2 · Onda 1 | Spec de cobrança (charge) + 04 §4.1 aging/estágio derivado; aceite 04 §9.2 extrato fecha ao peso |
| L-02 | Sem ledger: webhook Wompi não baixa cargo; intent sem `unit_id`/`charge_id` e sem criador (01 §6.2, §3.2) | **(a)** | Integrações C · B1.4 + E-MOR-3 · Onda 1 | 04 §3.2 delta `payment_intents`/`payment_allocation`, T-IMPUT-01..03 (idempotência) |
| L-03 | Sem entidade de acordo (só enum `acuerdo`) (01 §6.3) | **(a)** | Arquiteto C · E-MOR-4 · Onda 1 | 04 tabelas 10–12, trigger de aprovação humana §3.3.3, T-ACORDO-01..05 |
| L-04 | Sem transição a jurídico, título executivo nem regra de honorários (01 §6.4) | **(a)** | FDE C · E-MOR-6/7 · Onda 2 | 04 tabelas 19–23, três bolsos, T-PRESC-03; gate G-MOR antes de ativar |
| L-05 | Sem aviso: dunning planeja, nada envia (01 §6.5) | **(a)** | Integrações C · E-MOR-1/3 · Onda 1 | 04 §4.2 régua + trigger Ley 2300 §3.3.2, T-LEY2300-01..08 (canal M74 é L-57) |
| L-06 | Sem leitura: estado de cuenta, aging L1, KPI, evidência, score (01 §6.6) | **(a)** | Design Patterns C · E-MOR-2/8 · Onda 1 | 04 §5.3/5.4 rotas/telas, métricas 03 §5, score §4.5, T-SCORE-01/02 |
| L-07 | Regra parametrizada inexistente: taxa/janela/honorário como comentário provisório (01 §6.7) | **(a)** | Banco de dados + Segurança C · E-MOR-1 · Onda 1 | 04 tabelas 1–5 versionadas com fonte; sem IBC do mês não causa juros (T-JUROS-03) |
| L-08 | Sem seed demo de cartera (01 §6.8) | **(a)** | System Designer C · E-MOR-8 · Onda 1 | 04 §6 seed CO_E 12 unidades E0–E8 + acordo/contestação/hardship, idempotente |
| L-09 | Specs defasadas (M8/M9/M13/M35/M54 declaram menos que o código; índice lista M8 `spec-only`) (01 §5) | **(a)** | Arquiteto C · cada fatia E-MOR · Onda 1–2 | 04 §9.6: specs M8/M22/M54/M58 atualizadas no mesmo PR de cada fatia (M58 absorvida) |
| L-10 | Duplicidade de janela de contato: `contact-window` M54 × M44 via `jurisdiction_rule` (01 §3.4) | **(a)** | Design Patterns C · E-MOR-3 · Onda 1 | 04 §4: uma só implementação parametrizada por política/jurisdição |
| L-11 | Faixas de aging CEO D-2 (1–30/31–60/61–90/+90) revogáveis × 7 buckets do desenho (01 §3.1) | **(a)** | Design Patterns C · E-MOR-2 · Onda 1 | 04 §4.1 buckets `corriente·1–30·31–60·61–90·91–180·181–360·>360` por natureza |
| L-12 | `lateInterest` bps/365 provisório, sem teto, lei não lida (01 §3.1) | **(a)** | Banco de dados C · E-MOR-1/2 · Onda 1 | 04 §0.1/§2 I-MOR-1/2: raiz 12, pro-rata /30, trigger de teto, T-JUROS-01..06 |
| L-13 | `planDunning` por degraus injetados, sem consumidor (01 §3.1) | **(a)** | Integrações C · E-MOR-3 · Onda 1 | 04 §4.2 cadência E0–E5 sobre política versionada + avaliador na entrega |
| L-14 | 16 travas de implementação do marco legal (02 §11) | **(a)** | Segurança C · E-MOR-1..7 · Onda 1–2 | 04 §2 I-MOR-1..10 + §3.3 invariantes de banco + 39 testes nomeados |
| L-15 | Jornada E0–E8 e sobrepostos acordo/disputa/hardship (03 §1) | **(a)** | System Designer C · E-MOR-2/4 · Onda 1 | 04 §0.2 estágio derivado + `collection_case.overlay`, T-LEY2300-06 pausas |
| L-16 | Copy es-CO e lint anti-ameaça/exposição/prazo falso (03 §1) | **(a)** | FDE C · E-MOR-1 · Onda 1 | 04 tabela 5 + I-MOR-10; template fora do lint não salva (aceite 03 §9) |
| L-17 | Segmentação operacional que expira, invisível ao residente (03 §2.2) | **(a)** | Design Patterns C · E-MOR-2 · Onda 1 | 04 §4.1 derivados diários; calibração dos limiares é L-59 |
| L-18 | Regras de acordo: entrada 10/20/30%, prazo/alçada, quebra sem retroagir, graça 5d (03 §3) | **(a)** | Arquiteto C · E-MOR-4 · Onda 1 | 04 §4.3 + T-ACORDO-02/03/05; alçada de desconto é L-59 |
| L-19 | Contestação com pausa, decisão 10 dias úteis, silêncio aceita (03 §4.1) | **(a)** | Arquiteto C · E-MOR-4 · Onda 1 | 04 tabela 13 + T-DISPUTA-01..03 (lote sistêmico é L-74) |
| L-20 | Hardship discreto, categoria ampla, plano banda C (03 §4.2) | **(a)** | FDE C · E-MOR-4 · Onda 1 | 04 tabela 14; encaminhamento/documento sensível é L-76 |
| L-21 | 14 métricas de carteira sem humilhação + 4 alertas precoces (03 §5) | **(a)** | Design Patterns C · E-MOR-2 · Onda 1 | 04 §5.4 dashboard consejo/L1; metas "calibrar no piloto" é L-59 |
| L-22 | Mora sobre cuota fija × variable; fundos nunca cobrem mora individual (03 §6.1/6.2) | **(a)** | Arquiteto C · E-MOR-2 sobre cobrança · Onda 1 | 03 §6.1 base = capital liquidado vencido; anti-padrão 8; contrato com cobrança é L-85 |
| L-23 | Paz y salvo limpo/com ressalva/de dívida (03 §6.7) | **(a)** | Banco de dados C · E-MOR-5 · Onda 1→2 | 04 tabela 16 CHECKs + T-PAZ-01..03 (validade/revogação é N-16) |
| L-24 | Portería sem dado de dívida — rota não existe (03 §6.8) | **(a)** | Segurança C · E-MOR-8 · Onda 1 | 04 §5.1/5.3/5.4: 0 rotas, 0 telas; T-EXPOS-03 |
| L-25 | Invariantes duras no banco (teto, janela, aprovação, anti-lista, castigo≠perdão) (04 §3.3) | **(a)** | Banco de dados C · E-MOR-1..5 · Onda 1 | 04 §3.3.1–7 + schema lint T-EXPOS-01 |
| L-26 | Permissões das 12 partes + portería (05 matriz; 04 §5.1) | **(a)** | System Designer C · E-MOR-8 · Onda 1 | 04 §5.1–5.4 (32 contratos, 40 rotas, 18 telas); deltas não traduzidos são L-87 |
| L-27 | Prescrição 5+5 anos com semáforo por cuota (02 §6.4) | **(a)** | FDE C · E-MOR-6 · Onda 2 | 04 tabela 20 + T-PRESC-01..03 (validação de evento é L-73) |
| L-28 | Provisão/deterioro e castigo ≠ condonação ≠ cessão (02 §7) | **(a)** | Banco de dados C · E-MOR-5 · Onda 1→2 | 04 tabelas 17–18, I-MOR-7, T-PAZ-03 (calibração é L-59/L-90) |
| L-29 | Centrais de risco desligadas, checklist Ley 1266 no trigger (02 §10) | **(a)** | Segurança C · E-MOR-7 · Onda 2 | 04 tabelas 25–26 + trigger (consentimento, aviso 20d, ≤18 meses); operação é L-75 |
| L-30 | Publicação interna art. 30 desligada; convocatória/ata autenticadas (02 §3.3) | **(a)** | Segurança C · E-MOR-1/5 · Onda 1 | 04 §0.5/§3.3.4 consulta gated + audit (workflow de aviso/retificação é L-65) |
| L-31 | Voto do moroso permitido por padrão, sinal privado à mesa (02 §5.3) | **(a)** | FDE C · E-MOR-5 + M10 · Onda 1 | 04 I-MOR-6 + T-EXPOS-06 (quórum/proxy/ata é L-68) |
| L-32 | Riscos R1–R7 com tratamento (04 §10) | **(a)** | Arquiteto C · E-MOR-1..8 · Onda 1–2 | 04 §10 tabela de tratamento; monitoramento residual é L-59/L-66 |
| L-33 | 6 reconciliações entre anexos (régua×lei, taxa, fórmula, imputação, publicação, score) (04 §0.1) | **(a)** | Arquiteto C · spec 04 · — | Decisões registradas em 04 §0.1; imputação segue [VALIDAR] no gate (L-58) |
| L-34 | 9 tensões estruturais com regra de arbitragem (05 §14) | **(a)** | System Designer C · E-MOR-8 · Onda 1 | Regras 05 §14.1–14.9 traduzidas em 04 §5; incentivo contratual é L-86 |
| L-35 | Lista pública / ranking / "muro da vergonha" de devedores (02 §3.3; 03 anti-padrão 1) | **(c)** | — | Recusada: proibida por desenho; schema lint reprova tabela/rota (04 §3.3.4). Publicação interna gated é outra coisa (L-30/L-65) |
| L-36 | Marketplace de venda/cessão de cartera PH e factoring de cuotas futuras na v1 (02 §7.3) | **(c)** | — | Recusada na v1: título art. 48 pode não sobreviver ao cessionário, preço/desconto de ativo comum e dados Ley 1581 sem base fechada. Só registro de cessão externa aprovada (L-90) |
| L-37 | Módulo novo de inadimplência / BPO de cartera para terceiros agora (relatório §2) | **(c)** | — | Recusada agora: duplicaria ledger/aging/imputação. Gatilho de reavaliação quantificado em N-32 |
| L-38 | WhatsApp oficial (relatório §6, decisão D6) | **(c)** | — | Recusada por decisão D6 do Julio: Baileys com opt-in, sem valor, fallback; risco de ban assumido e operado em L-66 |
| L-39 | Score como módulo, preço, restrição, exposição ou decisão automática (03 §2.3) | **(c)** | — | Recusada: M58 absorvido como função explicável só para ordenar fila (04 §4.5, T-SCORE-02) |
| L-40 | Restrição de essencial (acesso, garagem privada, citofonía, correspondência, água/luz/gás, voto) (02 §5.2) | **(c)** | — | Recusada: enum de restrição sem valor essencial (04 tabela 15); integração de acesso nunca recebe flag de mora |
| L-41 | Multa automática por atraso além dos juros, anatocismo, taxa acima do teto (03 anti-padrão 6) | **(c)** | — | Recusada: trigger de teto + anti-anatocismo (04 §3.3.1, T-JUROS-04) |
| L-42 | 14 anti-padrões (terceiro/grupo, ameaça, rajada, recusar abono, fundo cobrindo mora, agente negociando, vigilante cobrador, reter paz limpo, cobrar contestado, vender dado…) (03 §7) | **(c)** | — | Recusados como ausência de função, não configuração; cada um tem trava/teste citado em 03 §7 + 04 §3.3/§7 |
| L-43 | Inadimplência B2B da plataforma (M60 fatura às administradoras) dentro desta frente (01 §3.9) | **(c)** | — | Fora de escopo: é dunning SaaS L0, outra frente; não conta como cobertura de mora de residente |
| L-44 | Condonação/castigo/restrição/jurídico automáticos por idade ou score (03 §7 bandas) | **(c)** | — | Recusada: banda C, humano com fundamento; silêncio nunca aprova (04 I-MOR-4) |
| L-45 | Vender "conformidade Ley 2300/675" antes do gate G-MOR (04 §8.3) | **(c)** | — | Recusada comercialmente até dictamen registrado por tenant (processo em L-58) |
| L-46 | Pronto pago invertido (recargo disfarçado) e receita extra/fundo tapando mora individual (02 §1.3; 03 §6.2) | **(c)** | — | Recusada: desconto só de assembleia orçado (L-60); fundo/receita extra nunca compensam unidade |
| L-47 | Credencial Wompi global de ambiente (não por copropiedad), settlement e comprobante ao residente só em spec (01 §3.2) | **(b)** | Integrações C · E-MOR-3 ext. sobre B1.4 · Onda 1 | Aceite: credencial/token por copropiedad com rotação auditada; intent pago gera comprobante privado (valor, imputação linha a linha) e settlement conciliável por tenant; teste cross-tenant de credencial. Depende: B1.4 |
| L-48 | Tool OpenBot `gestiaph_portfolio_summary` responde `not_implemented` (01 §3.1) | **(b)** | Integrações C · E-MOR-2 ext. · Onda 1 | Aceite: tool devolve só agregado do tenant do contexto (% mora, aging, recuperação) com mesma permissão da fila; nominal via agente = 403 auditado; teste cross-role. Depende: E-MOR-2 |
| L-49 | Month-close 501, tela ConsejoFinanzas exibindo indisponível, journal M13/DIAN sem tabela (01 §3.7) | **(b)** | Banco de dados C · E-MOR-5 ext. sobre B2.1/M35 · Onda 2 | Aceite: fechamento consome snapshot de provisão/castigo/recuperação e bloqueia com motivo nomeado (nunca 501 genérico); journal de juros/honorário/recuperação fecha com ledger ao peso. Depende: B2.1 |
| L-50 | Papel `abogado` inexistente em `roles.ts`; `tesorero_consejo`/`cartera_apoyo` sem fluxo; "papel novo só se B0.5 criar" (01 §3.3/3.8; 04 §5.1) | **(b)** | Segurança C · E-MOR-16 (contrato B0.5) · Onda 1 | Aceite: matriz papel×rota da inadimplência fechada contra papéis reais + engagements (advogado/contador/fornecedor) antes de E-MOR-7; sem papel/engagement = 403, nunca acesso por nome de cargo. Depende: B0.5 |
| L-51 | Bre-B (M55) só proposta; spec só Wompi/PSE/Nequi (01 §3.9) | **(b)** | Integrações C · E-MOR-3 ext. · Onda 2 | Aceite: canal Bre-B entra atrás da mesma abstração de intent/allocation idempotente (finalidade, referência única, reverso); nenhum caminho de baixa próprio. Depende: M55/B1.4; não bloqueia corte vendável |
| L-52 | Multa de convivência (M25) virando cargo: origem, devido processo e `interest_bearing` sem contrato (01 §3.8; 04 §1) | **(b)** | Arquiteto C · E-MOR-16 ext. sobre B2.3 · Onda 2 | Aceite: multa só vira charge com decisão de devido processo referenciada; sem RPH expresso não causa juros 1,5×IBC (T-JUROS-06) e não entra em título como expensa sem fundamento. Depende: M25 |
| L-53 | Mudanzas (M18) e paz y salvo de entrega só no papel/fixture PQRS (01 §3.8) | **(b)** | FDE C · E-MOR-5 ext. · Onda 1→2 | Aceite: fluxo de mudança/entrega consulta paz y salvo vigente (limpo/ressalva/dívida) e registra quem recebeu; saldo aberto não bloqueia mudança, só consta. Depende: M18 |
| L-54 | KPI de mora em M14/M75: analytics sem métrica nem evento de cartera (01 §3.9) | **(b)** | Design Patterns C · E-MOR-2 ext. · Onda 1 | Aceite: eventos de cartera (charge vencido, allocation, acordo, quebra, castigo) projetam as 14 métricas sem nominal no analytics; reconciliação projeção×ledger em teste. Depende: M75 |
| L-55 | M53 anti-fraude só vocabulário (`billing.charge_waived`) sem evento (01 §3.9) | **(b)** | Segurança C · E-MOR-13 ext. · Onda 1 | Aceite: condonação/desconto de juros/castigo emitem evento auditável consumível pelo anti-fraude (ator, alçada, fundamento); nenhum waiver sem evento. Depende: M53 |
| L-56 | `jurisdiction_rule` genérica vazia × novas tabelas de jurisdição (taxa/feriado) — duplicação futura (01 §3.7; 04 §3.1) | **(b)** | Banco de dados C · E-MOR-1 ext. · Onda 1 | Aceite: decisão registrada de fonte única por tipo de regra (taxa/feriado nas tabelas novas; `jurisdiction_rule` não ganha regra de mora) + lint que reprova regra de mora fora da fonte. Depende: B0.3 |
| L-57 | M74 sem spec/código de envio; push sem chamador; announcement sem canal — dependência do gargalo sem contrato (01 §3.6; 04 §1) | **(b)** | Integrações C · E-MOR-15 (contrato B1.1) · Onda 1 | Aceite: contrato M54→M74 (decisão antes do canal, recibo, bounce/opt-out/ban, idempotência, reavaliação na entrega) + modo degradado in-app/email quando M74 atrasar, sem contato fora da janela. Depende: B1.1 |
| L-58 | Gate G-MOR: 10 pontos [VALIDAR] (02 §12) sem dono de contratação, artefato, prazo nem registro — só flag `gate_mor_ref` (04 §8.3) | **(b)** | Segurança C (+ FDE) · E-MOR-14 · Onda 0→1 | Aceite: registro de dictamen por tenant/consequência (advogado CO, escopo dos 10 pontos, data, documento com hash, vigência) que destrava flag a flag; sem registro a consequência é impossível de ativar (teste). Depende: contratação externa |
| L-59 | "Calibrar": metas de métricas, % de provisão, limiares E5/alerta, alçada de desconto, pesos do score, pré-requisito de 6 meses do M58 ignorado ao absorver (03 §5/6.6; 04 §4.4/4.5; 01 §3.5) | **(b)** | Design Patterns C (+ contador) · E-MOR-14 · Onda 1 (piloto) | Aceite: plano de calibração do piloto com dono, janela, dados e critério de ajuste versionado na política; score roda em sombra até validar contra recuperação real (sem ordenar fila de verdade antes); provisão aprovada pelo contador do tenant. Depende: piloto L-84 |
| L-60 | Pronto pago: regra de assembleia versionada, orçamento que financia, janela e elegibilidade — só citado (02 §1.3; 04 seed/acordo) | **(b)** | Arquiteto C · E-MOR-12 · Onda 1 | Aceite: política de pronto pago versionada (%, janela, natureza, exige al día?), conta mostra cheia/desconto/limite, perder janela não vira multa nem juros antes do vencimento; desconto total do mês reconcilia com orçamento. Depende: cobrança |
| L-61 | Débito automático: mandato, pré-aviso, retry, falha do banco/provedor gerando juros (02 §1.4) — ausente da spec 04 | **(b)** | Integrações C · E-MOR-12 · Onda 1 | Aceite: opt-in separado revogável, token do provedor (sem PAN/CVV), pré-aviso T-3, 1 retry, pausa no app; falha do provedor não causa juros sem aviso e nova chance; nunca debita acordo+corriente duplicado sem discriminar. Depende: B1.4 |
| L-62 | Onboarding de titular/comuneros/arrendatário/canal autorizado e solidariedade proindiviso sem modelo de parte/título (02 §1.1) | **(b)** | Arquiteto C · E-MOR-10 · Onda 1 | Aceite: vínculo parte×unidade com título (proprietário, co-proprietário solidário, arrendatário pagador, garante) governa quem é cobrado, quem recebe aviso operacional e quem pode acordar/contestar; sem título não há cobrança formal. Depende: M1 |
| L-63 | Ley 1581 operacional: prazos consulta 10d/reclamo 15d, política, contrato de transmissão, incidente SIC, retenção (02 §3.2) | **(b)** | Segurança C · E-MOR-13 · Onda 1 | Aceite: fluxo de direitos do titular com SLA e trilha, papéis responsável/encargado por contrato, playbook de incidente e tabela de retenção por tipo de dado (detalhe N-11). Depende: gate L-58 |
| L-64 | Exportação nominal "com finalidade e marca d'água" sem tabela/rota/teste (04 §3.3.4) | **(b)** | Segurança C · E-MOR-13 · Onda 1 | Aceite: exportação exige finalidade, alçada e expiração; arquivo marcado, download auditado, default agregado; teste de exportação sem finalidade = 403. Depende: M34 |
| L-65 | Publicação interna: aviso prévio, janela de retificação, todos os morosos, dado mínimo, retirar ao pagar/acordar (02 §3.3) | **(b)** | Segurança C · E-MOR-5 ext. · Onda 1→2 | Aceite: ativação só com decisão de assembleia/RPH + gate + aviso prévio com retificação; consulta mostra dado mínimo de todos em mora e some ao pagar/acordar vigente; nunca exportável por padrão. Depende: L-58 |
| L-66 | Baileys operacional: ban, ritmo, número da administradora, fallback sem rajada, transparência D6 (02 §3.4; 05 N8) | **(b)** | Integrações C · E-MOR-15 · Onda 1 | Aceite: detecção de ban/bounce pausa o canal e cai para in-app/email respeitando 1/dia e 1 canal/semana; fila com ritmo conservador por número; contrato/cliente vê que não é WhatsApp oficial. Depende: M74 |
| L-67 | Restrição não-essencial: devido processo (requerimento, defesa, órgão, prazo) só como colunas (02 §5.1; 04 tabela 15) | **(b)** | FDE C · E-MOR-5 ext. · Onda 1→2 | Aceite: workflow completo propor→notificar→defesa→decidir→aplicar na reserva→levantar ao pagar/acordar, com fundamento RPH; arrendatário atingido tem defesa própria (05 §14.6). Depende: M7, L-58 |
| L-68 | Assembleia: quórum com moroso, proxy, fundamento em ata, impugnação art. 49 (02 §5.3; 05 §3) | **(b)** | FDE C · E-MOR-5 ext. sobre M10 · Onda 1 | Aceite: mesa vê sinal privado, aplica regra validada do tenant e ata registra fundamento e coeficientes; assistência/deliberação nunca bloqueadas. Depende: M10, L-58 |
| L-69 | Terceiro de cobrança/advogado externo: ledger único entre atores e cláusulas Ley 2300/1581 no contrato (02 §3.1/6.1) | **(b)** | Segurança C · E-MOR-6/7 ext. · Onda 2 | Aceite: contato de terceiro só grava no mesmo log (ator identificado) e conta nos tetos; contrato-modelo proíbe terceiro/referência/ameaça e honorário direto sem base. Depende: L-58 |
| L-70 | Medidas cautelares: embargo/secuestro, inembargáveis, patrimônio de família, caução, remate — só `legal_milestone` genérico (02 §6.2) | **(b)** | FDE C · E-MOR-7 ext. · Onda 2 | Aceite: marcos tipados com valor/limite e alerta de bem inembargável; sistema nunca promete prazo judicial nem ameaça remate em prazo falso (lint). Depende: L-58 |
| L-71 | Insolvência/reorganização: "flag pausa cobrança" sem tabela, overlay nem prova (02 §6.2; 04 §4.4) | **(b)** | FDE C · E-MOR-10 ext. · Onda 2 | Aceite: registro com evidência e revisão jurídica pausa régua/jurídico e sai da fila persuasiva; retomada só com decisão humana fundamentada. Depende: L-58 |
| L-72 | Honorários: IVA/impostos, radicação, agencias en derecho × % contratado, teto cuota litis (02 §6.3) | **(b)** | FDE C (+ contador) · E-MOR-6 ext. · Onda 2 | Aceite: três bolsos discriminam imposto/custo judicial e fundamento do repasse; valor judicial ≠ % contratado na tela e no título. Depende: B2.1, L-58 |
| L-73 | Prescrição: validar cada ato interruptivo (requerimento, acordo, demanda) com prova — quem valida e como (02 §6.4; 04 tabela 20) | **(b)** | Segurança C · E-MOR-6 ext. · Onda 2 | Aceite: evento só reinicia contagem após validação humana com evidência tipada; WhatsApp sozinho nunca valida; fila âmbar gera decisão antes dos 5 anos. Depende: L-58 |
| L-74 | Contestação: SLA de primeira resposta, correção em lote de erro sistêmico, reabertura (02 §9.2; 04 §4.3) | **(b)** | Arquiteto C · E-MOR-4 ext. · Onda 1 | Aceite: primeira resposta em 5 dias úteis, decisão em 10; erro sistêmico recalcula todos os afetados (não só quem reclamou) com comunicação privada e extrato corrigido. Depende: cobrança |
| L-75 | Centrais de risco operação: convênio com operador, atualização mensal, reclamo, permanência máx. 4 anos, remoção/correção, parâmetro SMLMV (02 §10) | **(b)** | Segurança C · E-MOR-7 ext. · Onda 2 | Aceite: checklist completo antes de ligar (convênio vigente, template de aviso, SMLMV versionado); pagamento/contestação gera atualização/remoção no prazo; ameaça sem reporte real é bloqueada pelo lint. Depende: L-58 |
| L-76 | Hardship: encaminhamento (conciliação/insolvência/assistência social), documento sensível e quem acessa (02 §8.2) | **(b)** | FDE C · E-MOR-4 ext. · Onda 1 | Aceite: menu de encaminhamento sem coletar dado de saúde; documento opcional com acesso restrito e retenção curta; consejo/portería nunca veem motivo. Depende: L-63 |
| L-77 | Recorrente leve: mudar dia de vencimento; contato desatualizado: atualizar dados sem vizinho/família/portería (03 §2.2) | **(b)** | FDE C · E-MOR-12 · Onda 1→2 | Aceite: troca de dia de vencimento por política (sem gerar mora artificial no mês da troca) e fluxo de atualização de canal por canais legítimos com prova. Depende: cobrança |
| L-78 | Rotas incompletas: transições sem rota (criar/propor acordo pela administradora, levantar restrição, revogar hardship, reabrir disputa, aprovar política/template, capturar autorização em papel, aprovar prejurídico/jurídico/castigo/condonação/cessão, consentimento/reporte a central, verificar paz por QR, ack de alerta) (04 §5.3) | **(b)** | Arquiteto C · E-MOR-16 · Onda 1–2 | Aceite: matriz ação×rota×papel fechada para toda transição das tabelas 3–26; nenhuma transição só via SQL/seed; OpenAPI no mesmo PR. Depende: E-MOR-1..7 |
| L-79 | Testes faltantes nos 39: trigger de central, publicação interna, provisão/castigo, honorário repassável, exportação/audit, pronto pago, débito automático (04 §7) | **(b)** | Design Patterns C · E-MOR-16 · Onda 1–2 | Aceite: testes nomeados T-COB-* da §3 verdes por fatia; nenhuma flag de consequência liga sem teste do seu trigger. Depende: E-MOR-1..7 |
| L-80 | Seed CO_E não prova: acordo quebrado, promessa, restrição, publicação, central, prescrição >10a, recuperação pós-castigo, contestação procedente, transferência, comercial/garagem (04 §6) | **(b)** | System Designer C · E-MOR-16 ext. · Onda 1–2 | Aceite: seed ganha casos representativos (sem inflar: 1 por comportamento) e roda 2× idempotente; demo prova cross-tenant/cross-role dos casos novos. Depende: E-MOR-9..15 |
| L-81 | Assinatura eletrônica (provedor, validade, evidência), PDF de acordo/paz/título, armazenamento/hash, carta registrada com prova (03 §3.3/6.5; 04 §4.4) | **(b)** | Integrações C · E-MOR-15 · Onda 1 | Aceite: documento gerado com hash e trilha quem gerou/assinou/entregou; assinatura em papel digitalizada como alternativa; carta formal com prova de envio/recebimento arquivada. Depende: provedor, L-58 |
| L-82 | Publicação mensal de IBC/feriados: quem busca na SFC, conferência dupla, correção retroativa (04 tabelas 1–2) | **(b)** | Segurança C · E-MOR-15 · Onda 1 | Aceite: processo mensal com fonte/resolução, dupla conferência e alerta antes do mês virar sem taxa; taxa corrigida recalcula accruals afetados em lote (N-24). Depende: — |
| L-83 | Governança de template: variáveis, aprovação, rollback, revisão es-CO nativa, falso positivo do lint (04 tabela 5) | **(b)** | FDE C · E-MOR-1 ext. · Onda 1 | Aceite: template só ativa aprovado e versionado; variável fora da allowlist não salva; rollback não reenvia contato; copy revisada em es-CO. Depende: — |
| L-84 | Aceite de campo sem piloto nomeado: administradora real, consentimento de dados reais, estimativa ~23 sem sem buffer, backlog B1.5/B2.2 com dono único FDE, corte vendável sem paz × "E-MOR-5 antes do piloto sério" (04 §8/9; backlog) | **(b)** | FDE C · E-MOR-14/16 · Onda 1 | Aceite: piloto com conjunto, período, critérios 04 §9 e responsável nomeados; paz y salvo mínimo entra no corte do piloto; estimativa re-baselineada com os sub-épicos da §3 e donos C por épico no backlog. Depende: cliente piloto |
| L-85 | Dependências sem contrato de aceite: cobrança F1–F3, B0.5/B0.6, M36 aprovações, M34 audit, B2.1 journal, B1.1/B1.3/B1.4 (04 §1/8.1) | **(b)** | Arquiteto C · E-MOR-15/16 · Onda 0–1 | Aceite: para cada dependência, entrega mínima + teste de contrato + comportamento degradado registrado; E-MOR não promete data sobre dependência sem aceite. Depende: frentes donas |
| L-86 | Incentivo contratual: administradora medida por processo, advogado por acordo cumprido — sem modelo de contrato/métrica (05 §14.2/14.3) | **(b)** | FDE C · E-MOR-14 ext. · Onda 1–2 | Aceite: modelo de meta/honorário que não premia exposição nem só abrir jurídico; meta que exige violar janela/canal é registrada como inválida. Depende: L-58 |
| L-87 | Deltas da matriz não traduzidos na spec: P2 acesso nominal excepcional, P4 revogação de engagement/exportação, P7 amostragem do contador, P8 impedimento de aprovador, P9 suporte com grant temporário, N2 aviso ao proprietário ausente, N4 alerta agregado em-dia/consejo, N7 reprogramação fornecedor/colaborador (05 §15) | **(b)** | System Designer C · E-MOR-13/16 · Onda 1 | Aceite: cada delta vira rota/teste nomeado (grant com finalidade+expiração+audit; impedido não aprova; alerta sem nominal; aviso ao dono antes de envelhecer). Depende: M34 |
| L-88 | Memória de cálculo exportável de juros e estado de cuenta em PDF discriminado (02 §2.3; 03 §6.5) | **(b)** | Banco de dados C · E-MOR-2 ext. · Onda 1 | Aceite: extrato exportável quota a quota (capital, vencimento, dias, IBC/teto/taxa aplicada, allocations) fecha com ledger e com título executivo. Depende: L-81 |
| L-89 | Acordo em conciliação com mérito ejecutivo próprio e segundo acordo após quebra com alçada superior (02 §4.2) | **(b)** | FDE C · E-MOR-4 ext. · Onda 2 | Aceite: opção de formalizar em conciliação registrada no acordo (sem obrigar); segundo acordo exige entrada maior + aprovação reforçada já na política. Depende: L-58 |
| L-90 | Castigo: limiar de alçada assembleia×consejo, fatores qualitativos de provisão, checklist de cessão externa e notificação ao devedor (02 §7) | **(b)** | Banco de dados C (+ contador) · E-MOR-5 ext. · Onda 2 | Aceite: política de provisão com fatores (acordo cumprido, embargo, insolvência, prescrição) e alçadas por valor; cessão só com acta, checklist jurídico, notificação e base de dados. Depende: L-58 |


---

## 2. Brainstorm de cobertura — o que nenhum anexo nomeou (e o que a ordem mandou avaliar)

Cada ideia entra com dono + aceite ou é recusada com motivo. "Já extraída"
referencia a §1 e não conta duas vezes no total distinto.

| ID | Ideia avaliada | Destino | Dono C / épico / onda | Aceite verificável — ou motivo |
|---|---|---|---|---|
| N-01 | Migração de cartera histórica no onboarding (saldo inicial por unidade/cuota, juros históricos, acordos vigentes, processos em curso, prescrição correndo) | **(b)** | Banco de dados C · E-MOR-9 · Onda 1 | Importação com staging, reconciliação ao peso contra estado de cuenta anterior, origem marcada `migrated` (nunca como charge novo), juros históricos não recalculados retroativamente sem fundamento; divergência bloqueia ativação da régua da unidade. Depende: cobrança F2 |
| N-02 | Devedor falecido / sucessão / herdeiros | **(b)** | FDE C · E-MOR-10 · Onda 1→2 | Registro de falecimento com evidência pausa régua persuasiva e exposição, cobrança segue contra a unidade/sucessão pelo canal formal do representante; herdeiro sem título não recebe cobrança formal nem vira "referência". Depende: L-62, L-58 |
| N-03 | Unidade em venda, remate judicial ou transferência com saldo | **(b)** | Arquiteto C · E-MOR-10 · Onda 1 | Transferência registra solidariedade do novo proprietário (art. 29), paz y salvo do momento e destino do saldo/acordo; sistema nunca "limpa" a unidade nem apaga histórico do vendedor. Remate entra como marco jurídico (L-70) |
| N-04 | Acordo/pagamento por terceiro pagador (familiar, empresa, fiador) | **(b)** | Arquiteto C · E-MOR-11 · Onda 1 | Terceiro pode pagar/abonar com recibo próprio sem ver saldo total nem virar devedor; acordo assinado por terceiro só com título/poder registrado; contato de cobrança nunca vai ao terceiro sem título |
| N-05 | Erro de imputação e reverso (pagamento aplicado à unidade/cargo errado, chargeback/estorno do provedor) | **(b)** | Banco de dados C · E-MOR-11 · Onda 1 | Reverso só por lançamento compensatório com motivo+ator+alçada (domínio `planReversal` já existe órfão); juros/estágio/acordo recalculam sem punir quem pagou; estorno do provedor reabre saldo com aviso privado antes de qualquer régua |
| N-06 | Pagamento parcial sem identificação (consignação sem referência, valor que não casa) | **(b)** | Integrações C · E-MOR-11 · Onda 1 | Fila de não identificados (suspense) com aging próprio, busca assistida e imputação humana auditada; dinheiro em suspense nunca vira receita nem cobre mora de outra unidade; prazo de resolução com alerta ao contador |
| N-07 | Moeda e redondeo (centavos × pesos inteiros, resíduo de parcela/juros, proprietário no exterior) | **(b)** | Banco de dados C · E-MOR-11 · Onda 1 | Regra única: ledger em centavos, cobrança em pesos inteiros com piso documentado, resíduo de arredondamento vai à última parcela e fecha ao peso; dívida é sempre em COP (pagamento do exterior entra convertido pelo provedor, sem saldo em moeda estrangeira) |
| N-08 | Feriados e fuso além do básico (feriado decretado/municipal, devedor em outro fuso, relógio do servidor) | **(b)** | Segurança C · E-MOR-1/15 ext. · Onda 1 | Janela sempre America/Bogota do conjunto (T-LEY2300-01 já cobre servidor UTC); calendário de feriados versionado com fonte e atualização anual; feriado novo não invalida contato passado nem libera contato futuro. Já extraída em parte: L-07/L-82 |
| N-09 | Acessibilidade e idioma da cobrança (deficiência visual/cognitiva, linguagem simples, idoso, analfabetismo digital) | **(b)** | System Designer C · E-MOR-16 ext. · Onda 1 | Telas de conta/acordo/contestação acessíveis (contraste, leitor de tela, alvo de toque), copy es-CO em linguagem simples com valores por extenso no documento formal, canal humano assistido sem expor dívida a acompanhante sem autorização |
| N-10 | Auditoria de quem viu dado nominal (leitura, não só exportação) | **(b)** | Segurança C · E-MOR-13 · Onda 1 | Toda leitura nominal fora do fluxo normal grava quem/quando/unidade/finalidade; relatório de acessos por unidade disponível ao titular e ao revisor; acesso anômalo alerta. Já extraída em parte: L-64/L-87 |
| N-11 | Retenção/exclusão de dados Ley 1581 (cartera prescrita/castigada não vira dossiê eterno; direito de supressão × ledger) | **(b)** | Segurança C · E-MOR-13 · Onda 1 | Tabela de retenção por tipo: ledger financeiro retido pelo prazo contábil/legal, contato/log com prazo próprio, documento de hardship curto, score expira; supressão apaga o suprimível e registra o que a lei obriga guardar, sem apagar dívida viva. Já extraída: L-63 |
| N-12 | Continuidade se a administradora troca (handover de cartera, acordos, processos, canais autorizados, número Baileys) | **(b)** | FDE C · E-MOR-15 · Onda 1 | Pacote de transição exportável e auditado (saldos, acordos, log, expedientes, autorizações) com aceite da entrante; autorizações de canal e opt-out sobrevivem à troca; acesso da sainte revoga na data, sem apagar trilha |
| N-13 | Conjunto misto/comercial (local comercial, oficina, unidade de pessoa jurídica, horário de contato de empresa) | **(b)** | Arquiteto C · E-MOR-10 ext. · Onda 1→2 | Tipo de unidade e de titular (pessoa natural/jurídica) governa representante, canal e documento; régua e tetos iguais (Ley 2300 não afrouxa para empresa sem validação do gate) |
| N-14 | Garagens/depósitos como unidades devedoras (coeficiente próprio, restrição de acesso × bem essencial) | **(b)** | Arquiteto C · E-MOR-10 ext. · Onda 1 | Garagem/depósito com coeficiente é unidade cobrável com extrato próprio; acesso à garagem privada continua essencial e nunca se bloqueia por mora (L-40); depósito não essencial só restringe com devido processo |
| N-15 | Cuota extraordinária inadimplida × ordinária (projeto, parcelamento da extraordinária, impugnação, fundo) | **(b)** | Banco de dados C · E-MOR-2 ext. · Onda 1 | Natureza discriminada em aging/título/acordo; extraordinária parcelada pela assembleia gera charges com vencimento próprio; impugnação do projeto pausa só a natureza contestada. Já extraída em parte: L-22 |
| N-16 | Comprador/notário verificando paz y salvo; credor hipotecário pedindo saldo | **(b)** | Segurança C · E-MOR-5/10 ext. · Onda 1 | QR verifica autenticidade e vigência sem expor saldo a terceiro; certidão completa só ao proprietário ou a quem ele autorizar/notário no ato; credor hipotecário sem autorização não acessa nominal. Validade/revogação do certificado definidas |
| N-17 | Comuneros proindiviso e fiador/garante formal como co-devedores | **(b)** | Arquiteto C · E-MOR-10 · Onda 1 | Solidariedade registrada por título; contato a co-devedor conta nos mesmos tetos por unidade; pagamento de um imputa para todos com recibo. Já extraída: L-62 |
| N-18 | Menor de idade, pessoa com curador/apoio, idoso ou deficiência em andar alto (elevador essencial) | **(b)** | FDE C · E-MOR-10/13 ext. · Onda 1→2 | Contato só ao representante registrado; essencialidade avaliada no caso concreto antes de qualquer restrição (gate); hardship sem coletar diagnóstico |
| N-19 | Proprietário pessoa jurídica em liquidação/falência | **(b)** | FDE C · E-MOR-10 ext. · Onda 2 | Mesmo trilho de insolvência L-71 com representante liquidante como canal formal; régua persuasiva pausa |
| N-20 | Pagamento em espécie/cheque/consignação em papel, recibo manual, segregação de caixa | **(b)** | Banco de dados C · E-MOR-11 · Onda 1 | Registro manual com dupla conferência acima de limiar, recibo numerado e imputação visível ao residente; quem recebe espécie não aprova o próprio reverso |
| N-21 | Saldo a favor, pagamento a maior, compensação e devolução | **(b)** | Banco de dados C · E-MOR-11 · Onda 1 | Excedente vira crédito da unidade (cobrança §7.4) com opção de compensar cuota futura ou devolver com alçada; crédito nunca compensa dívida de outra unidade do mesmo dono sem autorização registrada |
| N-22 | Fraude: cobrança falsa/phishing, link adulterado, conta destino trocada, funcionário desviando recaudo | **(b)** | Segurança C · E-MOR-13/15 ext. · Onda 1 | Link tokenizado com expiração e detalhe só autenticado; conta destino só muda com dupla aprovação e aviso aos residentes por canal formal; conciliação diária alerta desvio (M35) |
| N-23 | Assembleia impugna cuota/orçamento; RPH muda taxa/restrição — retroatividade | **(b)** | Arquiteto C · E-MOR-14 ext. · Onda 1→2 | Regra nova vale prospectivamente por vigência versionada; charge sob impugnação pausa na natureza afetada; recálculo retroativo só por decisão/erro com lote auditado (L-74) |
| N-24 | Taxa SFC corrigida ou feriado retroativo após accrual/contato | **(b)** | Banco de dados C · E-MOR-15 ext. · Onda 1 | Correção gera recálculo em lote com diferença a favor do devedor automática e comunicação privada; contato feito sob calendário vigente à época não vira violação retroativa. Já extraída: L-82 |
| N-25 | Fusão/divisão de unidades, coeficiente alterado, cadastro duplicado de unidade/pessoa | **(b)** | Arquiteto C · E-MOR-10 ext. · Onda 2 | Operação manual humana com mapa saldo antes/depois ao peso; nunca fusão automática de dívida; duplicidade de pessoa não funde autorizações de canal sem prova |
| N-26 | Downtime/job falho/duplicidade de contato, relógio e concorrência (dois pagamentos, acordo + pagamento simultâneos) | **(b)** | Integrações C · E-MOR-15 · Onda 1 | Jobs idempotentes com outbox e trava por unidade; contato duplicado conta uma vez e o segundo é `blocked`; allocation concorrente serializa por charge; falha de job alerta antes de virar contato fora de janela |
| N-27 | Saída da plataforma / portabilidade do tenant (export completo de cartera e trilha) | **(b)** | Arquiteto C · E-MOR-15 · Onda 2 | Export completo estruturado (ledger, acordos, log, documentos, autorizações) com hash e prazo contratual; dado nominal não fica refém nem vaza para outro tenant |
| N-28 | Score: viés/drift/validação contra recuperação real | **(b)** | Design Patterns C · E-MOR-14 · Onda 1→2 | Sombra no piloto, auditoria de fatores por segmento, recalibração versionada; se não prevê melhor que idade do saldo, score sai da fila. Já extraída: L-59 |
| N-29 | Seguro/garantia de cartera, venda de dado/score externo, compra de dado de bureau para priorizar | **(c)** | — | Recusada: dado de terceiro e score externo violam minimização e o desenho do M58 absorvido; seguro de cartera é produto financeiro fora da v1 |
| N-30 | Visita domiciliar de cobrança e robô de ligação/voz IA | **(c)** | — | Recusada: reunião só agendada pelo residente, virtual ou em local neutro; ligação só humana a partir de E3 registrada no log |
| N-31 | Prescrição/castigo gerando condonação automática ao vencer o prazo | **(c)** | — | Recusada: prescrição e castigo não extinguem dívida; condonação só assembleia com acta (04 I-MOR-7) |
| N-32 | BPO de cobrança para terceiros como módulo/produto | **(c)** | — | Recusada agora (L-37); gatilho de reavaliação: demanda externa pagante recorrente + gate jurídico próprio + ledger separado provado — sem os três, segue fatia do M8 |
| N-33 | Cobrança em moeda estrangeira / conta no exterior da copropiedad | **(c)** | — | Recusada na v1: dívida e recaudo em COP via provedor local; proprietário no exterior paga pelo canal do provedor (N-07) |
| N-34 | Tradução completa da cobrança a inglês/outros idiomas na v1 | **(c)** | — | Recusada na v1: produto es-CO; acessibilidade e linguagem simples entram (N-09) e canal humano assiste estrangeiro. Gatilho: piloto com parcela relevante de proprietários não hispanofalantes |
| N-35 | App nativo dedicado de cobrança | **(c)** | — | Fora desta frente: decisão de plataforma (PWA/responsivo acessível cobre a jornada); não criar superfície nova só para mora |
| N-36 | Notificação formal eletrônica certificada (provedor) para prejurídico/central | **(b)** | Integrações C · E-MOR-15 ext. · Onda 2 | Opção de canal formal com prova de entrega/leitura arquivada, atrás do gate; Baileys nunca inicia prazo formal. Depende: L-58/L-81 |
| N-37 | Acordo de reorganização/insolvência do devedor como sobreposto próprio | **(b)** | FDE C · E-MOR-10 ext. · Onda 2 | Já extraída: L-71 (mesmo trilho, PF e PJ N-19) |
| N-38 | Ordem de pagamento a fornecedores/colaboradores quando o caixa não alcança (quem recebe primeiro) | **(b)** | FDE C · E-MOR-14 ext. · Onda 1→2 | Critério registrado e visível em agregado (essencial/segurança, salário, depois o resto), reprogramação avisada cedo sem culpar devedor (05 §14.4, delta N7 em L-87) |


---

## 3. Itens novos detalhados — 8 sub-épicos E-MOR-9..16 (prontos para desenvolvimento)

Regras que valem para todos: sem módulo novo; RLS regra C `TO gestiaph_app` +
FORCE; dinheiro `bigint` centavos; nenhuma tabela/rota de lista pública;
consequência real só com gate G-MOR por tenant; migration na fila viva, sem
slot prometido, seed e testes da fatia no mesmo PR. Estimativa bruta dos 8
sub-épicos: **~16,5 sem-equipe**, líquido estimado **+12 sem** sobre os ~23
dos E-MOR-1..8 após sobreposição (rotas/testes/seed de E-MOR-16 reusam
E-MOR-8; privacidade reusa M34). Subconjunto mínimo antes do piloto sério:
**+4 sem** (E-MOR-9 básico, E-MOR-11, E-MOR-13 mínimo, paz y salvo de
E-MOR-5 no corte — L-84).

### E-MOR-9 · Onboarding e migração de cartera histórica — Banco de dados C · Onda 1 · ~3 sem
Fecha: N-01 (e prepara N-03/N-25). Depende: cobrança F2 (charge/allocation).
- **Escopo:** importação por staging (`collection_import_batch/line` ou
  equivalente na cobrança) de saldo por unidade discriminado por
  cuota/natureza/vencimento, juros históricos declarados, acordos vigentes,
  processos e prescrição em curso; origem `migrated` em cada charge;
  reconciliação total importado × estado de cuenta anterior × balanço do
  contador, com divergência bloqueando a régua da unidade até decisão humana.
- **Não faz:** recalcular juros históricos retroativamente, inventar
  vencimento, importar lista nominal sem título de parte (L-62).
- **Aceite:** T-COB-IMP-01 importação fecha ao peso e roda 2× sem duplicar;
  T-COB-IMP-02 unidade divergente não recebe contato de cobrança;
  T-COB-IMP-03 acordo migrado vigente pausa régua e mantém parcelas;
  T-COB-IMP-04 prescrição migrada entra no semáforo pela data original.

### E-MOR-10 · Partes, títulos e eventos de vida/transferência — Arquiteto C · Onda 1→2 · ~2,5 sem
Fecha: L-62, L-71, N-02, N-03, N-13, N-14, N-17, N-18, N-19, N-25, N-37.
Depende: M1 (unidades/pessoas), gate L-58 para efeitos jurídicos.
- **Escopo:** vínculo parte×unidade com título e vigência (proprietário,
  co-proprietário solidário, arrendatário pagador, garante, representante,
  liquidante, herdeiro/sucessão); tipo de unidade (residencial, comercial,
  garagem, depósito) e de titular (natural/jurídica); eventos de vida
  (falecimento, transferência/venda, insolvência, fusão/divisão manual) como
  sobrepostos com evidência e decisão humana.
- **Aceite:** T-COB-PARTE-01 sem título não há cobrança formal nem reporte;
  T-COB-PARTE-02 transferência preserva saldo/acordo/histórico e registra
  solidariedade; T-COB-PARTE-03 falecimento/insolvência pausa régua
  persuasiva; T-COB-PARTE-04 garagem devedora tem extrato próprio e acesso
  nunca bloqueado.

### E-MOR-11 · Dinheiro excepcional — Banco de dados C · Onda 1 · ~2 sem
Fecha: N-04, N-05, N-06, N-07, N-20, N-21. Depende: B1.4, M35 conciliação.
- **Escopo:** reverso por lançamento compensatório com alçada; fila de
  pagamentos não identificados (suspense) com imputação humana auditada;
  terceiro pagador com recibo sem exposição de saldo; espécie/cheque com
  dupla conferência; crédito/saldo a favor com compensação ou devolução;
  regra única de redondeo COP.
- **Aceite:** T-COB-DIN-01 reverso recalcula juros/estágio sem punir quem
  pagou; T-COB-DIN-02 suspense nunca vira receita nem cobre outra unidade;
  T-COB-DIN-03 terceiro paga sem ver saldo total; T-COB-DIN-04 parcelas e
  juros fecham ao peso com resíduo na última parcela.

### E-MOR-12 · Prevenção completa — Arquiteto + Integrações C · Onda 1 · ~2 sem
Fecha: L-60, L-61, L-77. Depende: cobrança, B1.4.
- **Escopo:** pronto pago como política de assembleia versionada e orçada;
  débito automático com mandato revogável, pré-aviso, retry e proteção
  contra falha do provedor; troca de dia de vencimento por política;
  atualização legítima de canal de contato.
- **Aceite:** T-COB-PREV-01 perder pronto pago não gera multa nem juros
  pré-vencimento; T-COB-PREV-02 falha do provedor não causa juros sem aviso;
  T-COB-PREV-03 troca de vencimento não cria mora artificial;
  T-COB-PREV-04 desconto de pronto pago reconcilia com orçamento.

### E-MOR-13 · Privacidade, retenção, auditoria nominal e exportação — Segurança C · Onda 1 · ~2 sem
Fecha: L-55, L-63, L-64, L-87 (parte), N-10, N-11, N-22. Depende: M34, gate.
- **Escopo:** direitos do titular Ley 1581 com SLA; tabela de retenção e
  supressão do suprimível; grant de acesso nominal excepcional com
  finalidade/expiração; auditoria de leitura nominal e relatório ao titular;
  exportação marcada e auditada; impedimento de aprovador; suporte da
  plataforma só com grant temporário; evento anti-fraude de waiver.
- **Aceite:** T-COB-PRIV-01 leitura nominal sem finalidade = 403 e com
  finalidade grava audit e expira; T-COB-PRIV-02 exportação sem alçada é
  negada e a permitida sai marcada; T-COB-PRIV-03 supressão não apaga
  ledger vivo nem dívida; T-COB-PRIV-04 impedido/criador não aprova.

### E-MOR-14 · Gate G-MOR operacional e calibração do piloto — Segurança + Design Patterns C · Onda 0→1 · ~1,5 sem (+ externo)
Fecha: L-58, L-59, L-84 (parte), L-86, N-23, N-28, N-38. Depende: advogado
CO, contador CO, cliente piloto.
- **Escopo:** registro de dictamen por tenant/consequência cobrindo os 10
  pontos do anexo 02 §12 (+ extras [VALIDAR] de pronto pago, débito
  automático, publicação, cautelares, DIAN, normas locais de hardship);
  checklist RPH por tenant; revalidação quando lei/fonte mudar; plano de
  calibração (métricas, provisão, limiares, alçadas, score em sombra);
  modelo de meta/honorário por processo e acordo cumprido; critério de
  ordem de pagamento a fornecedor/colaborador.
- **Aceite:** T-COB-GATE-01 flag de consequência não liga sem dictamen
  vigente do escopo; T-COB-GATE-02 score em sombra não ordena fila real;
  T-COB-GATE-03 calibração versionada na política com dono e data de revisão.

### E-MOR-15 · Continuidade e operação — Integrações + FDE C · Onda 1→2 · ~2 sem
Fecha: L-57, L-66, L-81, L-82, L-85, N-12, N-24, N-26, N-27, N-36.
Depende: B1.1 M74, provedores de assinatura/carta.
- **Escopo:** contrato M54→M74 com modo degradado; operação Baileys
  (ban/ritmo/fallback); documentos/assinatura/carta formal com prova;
  publicação mensal IBC/feriados com dupla conferência e correção em lote;
  handover de administradora e export de saída do tenant; jobs idempotentes
  com outbox e alerta operacional.
- **Aceite:** T-COB-OPS-01 ban/falha de canal não gera rajada nem contato
  fora de janela; T-COB-OPS-02 troca de administradora preserva
  autorizações/opt-out e revoga acesso da sainte; T-COB-OPS-03 mês sem IBC
  alerta antes de virar e não causa juros; T-COB-OPS-04 job repetido não
  duplica contato nem allocation.

### E-MOR-16 · Completude de rotas, testes, seed e papéis — Arquiteto + System Designer C · Onda 1–2 · ~1,5 sem
Fecha: L-50, L-52, L-78, L-79, L-80, L-87 (parte), N-09. Depende: B0.5,
E-MOR-1..7.
- **Escopo:** matriz ação×rota×papel para toda transição; testes T-COB-* e
  os faltantes dos 39; seed representativo dos comportamentos novos;
  acessibilidade/linguagem simples das telas do residente; contrato de
  multa M25 virando charge.
- **Aceite:** nenhuma transição só via SQL; OpenAPI por fatia; seed roda 2×;
  telas de conta/acordo/contestação passam checagem de acessibilidade.

### Extensões nomeadas aos E-MOR-1..8 (sem épico novo)
- **E-MOR-1:** L-56 fonte única de regra, L-83 governança de template, N-08 feriados.
- **E-MOR-2:** L-48 OpenBot agregado, L-54 projeção M14/M75, L-88 memória de cálculo, N-15 extraordinária.
- **E-MOR-3:** L-47 credencial Wompi por tenant/comprobante, L-51 Bre-B (Onda 2).
- **E-MOR-4:** L-74 lote sistêmico/SLA, L-76 encaminhamento hardship, L-89 conciliação/segundo acordo.
- **E-MOR-5:** L-49 fechamento/journal (com B2.1), L-53 mudanzas, L-65 publicação interna, L-67 devido processo, L-68 assembleia, L-90 alçadas/provisão/cessão, N-16 verificação de paz.
- **E-MOR-6:** L-69 terceiro de cobrança, L-72 honorários/impostos, L-73 validação de prescrição.
- **E-MOR-7:** L-70 cautelares/remate, L-75 operação de centrais.
- **E-MOR-8:** deltas de tela/notificação da matriz (L-87) e aceite de campo do piloto (L-84).

---

## 4. Números crus

<!-- NUMEROS -->
- Lacunas extraídas dos 6 documentos (§1): **90** linhas (L-01..L-90).
- Ideias novas avaliadas no brainstorm (§2): **38** (N-01..N-38), das quais
  8 já estavam extraídas na §1 (referenciadas, sem dupla contagem) e
  **30 são lacunas distintas novas**.
- **Total de lacunas distintas auditadas: 120.**
- Já cobertas com dono + aceite **(a)**: **34** (todas na §1).
- Fechadas agora com dono + aceite **(b)**: **67** distintas
  (44 na §1 + 31 no brainstorm − 8 já extraídas).
- Recusadas/fora com motivo **(c)**: **19** (12 na §1 + 7 no brainstorm).
- Conferência: 34 + 67 + 19 = **120** lacunas distintas; nenhuma só nomeada.
- Sub-épicos novos: **8** (E-MOR-9..16, ~16,5 sem brutas, ~+12 líquidas;
  subconjunto pré-piloto +4 sem). Módulo novo: **0**.

## 5. Delta pronto para o backlog (colar em `06-backlog-ondas.md`, seção Inadimplência)

```markdown
Auditoria de cobertura (anexo 06, 2026-12-12): 120 lacunas distintas —
núcleo coberto pelos E-MOR-1..8; bordas fechadas por 8 sub-épicos novos
E-MOR-9 onboarding/migração histórica (Banco de dados C, Onda 1),
E-MOR-10 partes/títulos/eventos de vida (Arquiteto C, Onda 1→2),
E-MOR-11 dinheiro excepcional (Banco de dados C, Onda 1),
E-MOR-12 prevenção pronto pago/débito automático (Arquiteto+Integrações C,
Onda 1), E-MOR-13 privacidade/retenção/auditoria nominal (Segurança C,
Onda 1), E-MOR-14 gate G-MOR operacional + calibração do piloto
(Segurança+Design Patterns C, Onda 0→1), E-MOR-15 continuidade/operação
(Integrações+FDE C, Onda 1→2), E-MOR-16 rotas/testes/seed/papéis
(Arquiteto+System Designer C, Onda 1–2); ~+12 sem líquidas sobre os ~23,
subconjunto pré-piloto +4 sem (migração básica, dinheiro excepcional,
privacidade mínima, paz y salvo no corte). Recusados com motivo: lista
pública, marketplace de cessão/factoring v1, módulo novo/BPO agora,
WhatsApp oficial (D6), score como decisão/preço, restrição de essencial,
condonação/castigo automático, moeda estrangeira, tradução completa v1.
Spec em gestiaph-inadimplencia/06-cobertura-lacunas.md.
```

---

**Assinatura: C — Design Patterns + Arquiteto (auditoria de cobertura da
frente de inadimplência, sob coordenação da Lume), 2026-12-12.**
*Nenhuma lacuna só nomeada: ou já tinha dono e aceite, ou ganhou agora, ou
foi recusada com motivo registrado.*
