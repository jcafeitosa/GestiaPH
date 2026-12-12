# Autonomia do agente — o que ele revisa e decide sozinho e o que só um humano faz

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/autonomia/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D20/D21:** agente nunca paga terceiro, nunca contata fora do SAC e toda saída gera registro com autor/canal/conteúdo (D20/D21); só fecha o reversível verificável.


Ordem do Julio (2026-12-12): analisar o que o agente pode revisar e decidir por ele mesmo e o que só um humano pode fazer — a partir de pontuação/faltas/contestação, cobrindo a plataforma inteira.

Anexos: `01-principio-legal-disciplinar.md` (Security + FDE C), `02-matriz-dominios.md` (System Designer + Architect C), `03-salvaguardas-spec.md` (Architect + Database + Design Patterns C). Backlog atualizado em `../blueprint/06-backlog-ondas.md`.

## Resposta em uma frase

O agente fecha sozinho só o que é **reversível, verificável por evidência objetiva e sem efeito sobre direito, dinheiro, corpo ou reputação de pessoa**; todo o resto ele revisa, prepara e recomenda — e punição, dinheiro e ato jurídico nunca são automáticos.

## As faixas (reconciliação do centro)

As três frentes chegaram a escalas compatíveis; a canônica é:

- **A — agente decide e executa sozinho**, dentro de limites de valor/risco e com trilha completa. Ex.: registrar leitura de check-point, classificar PQRS, debitar ponto leve/médio por evidência objetiva (pendente de contestação), responder dúvida com fonte, gerar ordem de manutenção preventiva vencida.
- **B — agente revisa, recomenda e prepara; humano aprova com um toque**, vendo o pacote de evidência. Ex.: advertência proposta, pagamento preparado, comunicado a residentes, compra recorrente dentro do teto, resposta a PQRS sensível.
- **C — só humano decide; agente nem propõe a decisão, só organiza a evidência.** Ex.: sanção disciplinar, terminación, glosa, voto em assembleia, débito bancário, acordo jurídico.
- **C⊘ — proibido ao agente até rotular**: justa causa, fuero, diagnóstico, credibilidade de testemunha, intenção.
- **D — autoridade externa**: fuero (autoridade/juiz), credencial de vigilância, crime — nem o humano da plataforma decide.

O pior critério define a faixa, sem média: uma ação reversível mas que toca direito de pessoa não é A. Silêncio ou timeout nunca cria punição, pagamento ou aprovação. Revisão-carimbo (humano que aprova sem abrir) conta como decisão automatizada e é bloqueada por desenho nas ações que tocam pessoa/dinheiro.

## Critérios de fronteira (8, cada um com teste)

Reversibilidade · efeito sobre direito de pessoa · dinheiro · segurança física · responsabilidade legal · julgamento de credibilidade/intenção · dado sensível · irreversibilidade. Teste de classificação em 5 perguntas na matriz: direito → dinheiro → segurança física → responsabilidade → reversibilidade. Gatilhos de escalada automática sobem a faixa (valor, reincidência, contestação, baixa confiança, pessoa vulnerável).

## Base legal CO — o que é lei e o que é desenho

- **Lei**: devido processo disciplinar Ley 2466/2025 (CST art. 115: 11 princípios, 7 passos, defesa ≥5 dias), RIT, justas causas art. 62, fuero, Ley 1010 (acoso); Ley 1581 de dados; responsabilidade do empregador e solidariedade/coadministração; administrador de PH responde com culpa leve presumida (Ley 675); DIAN/fiscal; SG-SST; vigilância privada.
- **Desenho, dito explicitamente**: a Colômbia **não tem** direito expresso contra decisão automatizada nem lei geral de IA vigente — a proibição de punição/dinheiro automáticos é desenho de produto e de justiça da GestiaPH, não imposição legal. Isso é vantagem competitiva e proteção de passivo, e deve ser vendido como tal, sem fingir obrigação legal.
- 21 fontes citadas no anexo 01; quadro norma × desenho com 10 linhas.

## Matriz da plataforma inteira

139 ações concretas classificadas em 11 domínios (pontuação/faltas/contestação, portería/acesso, PQRS, financeiro/cartera/pagamentos, assembleia/votação, contratos/marketplace/compras, manutenção + check-points, notificações Baileys, IoT/câmeras, suporte, administração do SaaS):

- A: 49 ações (35%) · B: 46 (33%) · C: 44 (32%).
- Regra dura: **0 sanção, 0 voto, 0 débito bancário e 0 terminación automáticos**; impersonation proibida, break-glass auditado; disciplinar nunca por Baileys.

## Caso disciplinar em detalhe

- **Agente revisa sozinho (14 itens)**: consistência da evidência, prazos, reincidência formal, classificação sugerida nos 4 níveis, minuta de documento, detecção de erro objetivo (ex.: QR falhou, ponto devolvido sem humano), completude do dossiê.
- **Agente propõe, humano aprova (10 itens)**: abertura de processo, plano de melhoria, medida de segurança, pedido de substituição à empresa.
- **Nunca decide (14 itens)**: credibilidade de testemunha, intenção, fato controvertido, sanção, advertência formal, suspensão/multa, terminación con justa causa, baixo rendimento como causa, glosa, substituição, exposição pública — mais fuero e credencial/crime, que são de autoridade externa.
- 3 casos trabalhados e 8 invariantes testáveis no anexo 01.

## Salvaguardas

- **Trilha**: 1 registro por decisão do agente (identidade, ação, fontes, modelo/prompt/política versionados, confiança, motivos, humano envolvido, efeito, reversão), hash-chain por tenant com âncora diária assinada; quebra de cadeia congela a autonomia.
- **Confiança calibrada**, não autoavaliação: limiares por tipo de ação, 10 gatilhos de escalação obrigatória.
- **Amostragem posterior** estratificada com revisor ≠ aprovador ≠ aplicador; contestado/revertido revisado 100%.
- **Reversão** append-only compensatória, afetado sempre avisado.
- **Viés**: zero atributo sensível coletado ou inferido; monitoramento por coortes operacionais com supressão de grupo pequeno; alerta investiga, nunca ajusta por grupo.
- **Prompt injection**: conteúdo de PQRS/WhatsApp/anexo é dado não confiável, nunca instrução; autorização nunca vem do conteúdo; Baileys não prova identidade nem inicia prazo.
- **Responsabilidade pelo erro**: matriz plataforma × cliente em 7 cenários provada pela trilha, anexo contratual de autonomia, seguro dimensionado ao teto financeiro do policy engine.
- **Modo sombra por domínio**: S0 eval → S1 sombra → S2 supervisionado → S3 autônomo; promoção exige ≥60 dias, ≥300 aprovações, precisão ≥97% (≥99% tocando pessoa), reversão ≤1%, zero erro grave; 8 gatilhos de rebaixamento automático e 3 kill-switches.

## Spec executável

Sem módulo novo: camada transversal sobre audit (M34) + aprovações (M36) + M74 + catálogo de agentes. **O LLM nunca decide a própria permissão** — quem decide é um policy engine determinístico (ação × faixa × contexto × limites), em 9 passos ordenados. Máquina de aprovação com 11 estados, fila humana nos 7 contextos, 12 métricas de qualidade, 14 tabelas novas RLS regra C + 5 estendidas, 18 contratos, ~28 rotas, seed com catálogo de 24 ações. Tenant só aperta a autonomia, nunca afrouxa o piso da plataforma.

6 épicos (E-AUT-1..6), ~14 sem-equipe, corte vendável de 8 sem. Gates G-AUT-1 (jurídico/contrato/seguro) e G-AUT-2 (Ley 1581) antes de vender autonomia com efeito; G-FAL segue valendo para o disciplinar.

## Números crus

8 critérios · faixas A/B/C/C⊘/D · 139 ações (49 A · 46 B · 44 C) em 11 domínios · disciplinar 14 sozinho / 10 propõe / 14 nunca · 21 fontes legais · 10 invariantes · 0 punição/dinheiro/ato jurídico automático · policy engine determinístico · 14 tabelas/18 contratos/~28 rotas · 6 épicos ~14 sem-equipe.


## Anexos publicados

- [01-principio-legal-disciplinar.md](01-principio-legal-disciplinar.md)
- [02-matriz-dominios.md](02-matriz-dominios.md)
- [03-salvaguardas-spec.md](03-salvaguardas-spec.md)
