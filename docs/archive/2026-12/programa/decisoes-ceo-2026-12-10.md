---
title: Decisões do CEO delegado — 562 decisões (2026-12-10)
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CEO (delegado)
---

# Decisões do CEO delegado — 2026-12-10

**Arquivo completo:** [decisoes-ceo-2026-12-10.tsv](decisoes-ceo-2026-12-10.tsv) — uma linha por decisão, com classe, texto, evidência e confiança.

**Natureza:** decisões tomadas por delegação do owner, com base em evidência do repositório e da spec. Cada linha foi revisada por um crítico (Opus, effort low). **Não são decisão jurídica nem fiscal**: o que depende de lei ou de contador está marcado como pendente.

## Resultado

| Classe | Quantidade | Quem fecha |
| --- | ---: | --- |
| `decidida` | 400 | — (revertível por PR) |
| `pendente-asesor` | 76 | asesor jurídico |
| `pendente-contador` | 26 | contador / CFO |
| `pendente-externo` | 19 | fornecedor, gate ou infra |
| `pendente-ceo-sem-evidencia` | 41 | CEO, com a evidência faltante indicada |
| **Total** | **562** | |

Das `decidida`, por confiança: alta 178, média 218, baixa 4.

## O que este registro não faz

- **Não altera specs nem gates.** As decisões ficam no TSV; aplicá-las nas specs é trabalho à parte, módulo por módulo.
- **Não substitui revisão humana.** Confiança baixa e as 41 pendências do CEO precisam de confirmação do dono.
- **Correções feitas pelo crítico entraram no texto.** Exemplos: unidade monetária passou a ser COP inteiro (não centavos); a M33 D-9 segue a RN-7 da spec; a M3 D-8 segue o runbook (SAC L2 após 30 min).

## Pendências do CEO (41)

| Módulo | D-id | Pendência |
| --- | --- | --- |
| M4 | D-10 | Sem evidência para escolher dono único; gate G-MOBILE-STORE segue abierto com dono CPO+CTO; contas de loja são |
| M13 | D-1 | Depende da D-J1 (abrir ADR-022 para multi-país), pendente do CEO. |
| M14 | D-11 | Sem medição nem staging para fixar p95 800 ms e 99,5 %; G-STAGING abierto. |
| M14 | D-7 | OpenTelemetry não está no stack-catalog nem há ADR; falta linha no catálogo, doc oficial latest e ADR (ver M37 |
| M15 | D-3 | Sem shortlist, custos nem avaliação de provedores no repo para escolher build ou partner. |
| M34 | D-8 | Limite 1 export/tenant/hora é proposta sem dado de uso nem fonte. |
| M37 | D-1 | Código usa console nativo; OpenTelemetry e pino não estão adotados no stack-catalog; falta ADR, linha no catál |
| M40 | D-1 | Stack catalogada como "Tauri o Electron" sem escolha; não há protótipo nem comparação no repo. G-DESKTOP-CLIEN |
| M40 | D-4 | Sem estimativa de custo de sync do fork nightly no repo; G-DESKTOP-NIGHTLY-SYNC abierto. |
| M51 | D-12 | Fontes conflitam: código usa amount_cop, Wompi amountInCents, specs amount_cents/amount_minor; padronizar exig |
| M25 | D-9 | Comunicado massivo sem dado pessoal exige validação do CEO e de proteção de dados. |
| M29 | D-12 | Depende do destino da comissão (M29 D-5). Faltaria modelo comercial aprovado e exigência documentada do DB-B. |
| M29 | D-5 | Faltaria modelo comercial aprovado e resposta do asesor (Q-7) sobre destino de receita sob Ley 675. |
| M45 | D-4 | Titular da conta do fundo: falta fonte sobre quem é titular da conta bancária do fundo; ADR-002 trata do contr |
| M19 | D-1 | Nenhum provedor LLM no stack-catalog; ADR-008 exige registro no catálogo com doc oficial e cláusula de não-tre |
| M48 | D-2 | Nenhum provedor OCR no stack-catalog nem ADR de escolha; G-IA abierto. Base legal do dado saindo do tenant vai |
| M52 | D-14 | Dono da ApprovalRequest e do kill switch: a spec não nomeia o papel; o CEO decide. |
| M5 | D-14 | Formato e prazo de exportação self-service sem fonte no repo; prazo de resposta a derechos do titular fica com |
| M22 | D-7 | Restrição do ZIP às entradas do expediente não está na spec; o CEO decide. |
| M53 | D-KB-4 | Escolha entre supressão de cauda e ruído diferencial sem análise técnica no repo; decisão do CTO. |
| M53 | D-KB-5 | Atraso de 90 dias é proposta sem fonte; falta evidência de risco de reidentificação. |
| M20 | D-1 | Dono de G-MEDIA tem três versões conflitantes; o CEO escolhe. |
| M27 | D-3 | Limite por categoria do listado básico Capa B sem fonte de mercado; produto só sugere 3 ativos como exemplo e  |
| M27 | D-4 | Fee mensal do destaque Capa C em COP não tem número com fonte no repo; GTM proíbe publicar sem CFO. |
| M28 | D-9 | Escopo de G-MARKETPLACE é do dono do gate; o CEO decide qual versão vale. |
| M30 | D-7 | Trocar o pré-requisito do gate cabe ao dono de G-MARKETPLACE. |
| M30 | D-8 | Autorizar o change order tem custo e é pergunta explícita ao CEO. |
| M30 | D-9 | O limite de 10 ofertas é só exemplo; o limiar de 60% não tem fonte. |
| M38 | D-5 | Compra do add-on pago e provisionamento T3 sem custo com fonte no repo; exige número do CFO. |
| M42 | D-7 | Limites por plano (parallel runs, tokens/dia) sem métrica de custo com fonte; regra fica: sem limite = NO-GO. |
| M49 | D-3 | Modelo econômico e percentual por categoria sem fonte para a Colômbia: a faixa 5–15% vem do pedido; precisa do |
| M52 | D-21 | (operações) Sem número em fonte para acionamento até painel e ack humano; o 3–5 s de M3 é evento→UI. |
| M52 | D-22 | (operações) M3 não define horário de posto; escolha entre posto 24/7 e plantão externo não tem fonte. |
| M52 | D-23 | (operações) Segundo nível sem humano 24/7 e seu custo não têm fonte nem orçamento no repo. |
| M53 | D-10 | (técnico) Nenhuma fonte verificada (RUES, DIAN) no repo para cadastro de fornecedor; exige pesquisa de API ofi |
| M53 | D-17 | (marketing) Conteúdo de marketing sobre fraude não tem fonte; claims passam por G-LEGAL-MKT. |
| M23 | D-3 | Baja só por admin_ph destoa da segregação de M24 D-8. Falta limiar de valor; o CEO decide. |
| M52 | D-17 | Escopo mínimo de papéis para o agente: accountant dá acesso financeiro amplo; o CEO define. |
| M21 | D-6 | Não validar metas agora. Falta evidência: medição de piloto com linha de base de incidentes e tempos de respos |
| M23 | D-10 | Parâmetros por copropiedad, sem valor padrão inventado. Falta evidência: histórico de OT por ativo e prazos de |
| M38 | D-10 | Iframe do Gmail: depende de verificar X-Frame-Options do Gmail; enquanto isso, integração só por API. |
