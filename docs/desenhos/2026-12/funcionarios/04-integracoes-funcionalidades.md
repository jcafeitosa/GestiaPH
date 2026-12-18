# 04 · Integrações e funcionalidades — funcionários e diaristas (M72)

Diretriz do Julio (2026-12-12 14:56 -05): o módulo deve ter integração
com outros módulos; identificar quais e todas as funcionalidades e
recursos que podemos criar. Desenho/documentação pronto para
desenvolvimento, não implementação. Consolidador dos anexos 04a–04c.

## Anexos

- [04a · Mapa de integração módulo a módulo](04a-mapa-integracao-modulos.md)
  — Integrations/API C + Architect C
- [04b · Brainstorm de funcionalidades](04b-brainstorm-funcionalidades.md)
  — System Designer C + FDE C
- [04c · Spec delta das integrações](04c-spec-delta-integracoes.md)
  — Database C + Design Patterns C + Security C

## Mapa de integração (04a)

Catálogo inteiro mapeado: **78/78** (77 módulos M1–M78 sem M41, lacuna
permanente, + M79 ocupação proposto). **16 integram forte (21%)** —
M1, M2, M3, M16, M18, M21, M24, M25, M27, M34, M52 (anti-integração
testável), M72, M73, M74, M77, M79. **37 integram fraco (47%)** e
**25 não integram por desenho (32%)**, cada um justificado — o grupo
dinheiro/fiscal/cobrança é recusa desenhada, não lacuna: dinheiro do
trabalhador nunca transita pelo condomínio nem pela plataforma como
custódia. Cada linha declara direção do dado, evento disparador,
ganho por parte (residente/trabalhador/portería/administração) e
contrato/evento. **10 eventos centrais** do M72 com payload mínimo e
consumidores (de `worker.engagement_created` a
`worker.contestation_opened`; `worker.payment_recorded` é classe B com
zero consumidor PH/L0/analytics) + 7 secundários + 12 testes INT-FUN.
Nenhuma integração move dado classe B (vida laboral) para fora do par
empregador↔trabalhador.

## Brainstorm (04b)

**62 ideias = 36 entra · 18 expansão · 8 recusado**, em 10 clusters
(marketplace, Airbnb, acesso/chaves, dinheiro/compras,
formalização/PILA/seguro, agenda/tarefas, cuidado/emergência,
operação PH, documentos/reputação, IoT/citofonía/IA). Das 36 que
entram, 17 já estavam nos anexos 02/03 e 19 são delta novo. Destaques:
limpeza entre estadias acionada pelo check-out, chave/PIN temporário
por turno, diária com comprovante e confirmação do trabalhador,
lembretes PILA/prima/afiliação, substituição quando falta, avaliação
privada do residente, registro/acionamento de acidente e seguro,
compras e reembolsos da unidade com teto, agenda da casa e checklist
do dia, autorização para receber encomendas, zonas comuns acompanhando
criança/idoso, emergência, carta de recomendação exportável pelo
trabalhador. Contratar diarista pelo marketplace já com acesso pronto
é expansão com gate SPE (serviço público de emprego) — fora do corte.
**8 recusadas com motivo:** escrow de salário, crédito da plataforma
ao trabalhador, folha/PILA própria, score/lista negra, screening de
antecedentes vendido, vigilância contínua (GPS/câmera/escuta), IA que
seleciona/classifica candidatas, pool de diaristas empregadas pelo
condomínio — coemprego, intermediação ou privacidade. Reabrir exige
decisão do Julio + gate jurídico.

## Spec delta (04c)

14 funcionalidades F1–F14, cada uma com dono C, tabelas, contratos,
rotas, telas por contexto, eventos, testes, aceite verificável,
épico e estimativa: **13 tabelas novas + 8 superfícies estendidas,
38 contratos, 51 rotas, 11 telas novas, 36 eventos, 64 testes**;
5 épicos E-FUN-06..10 = **16,5 sem-equipe**; corte vendável do delta
**4,5** (PIN por turno + lembretes + agenda/tarefas + encomendas +
emergência), **9,5 combinado** com o corte da base. M72 somado
base+delta: 23 tabelas novas + 13 estendidas, 58 contratos, 79 rotas,
25 telas, 112 testes, 10 épicos, **27,5 sem-equipe**; migration em
fatias na fila viva sem slot prometido, RLS regra C desde a primeira
linha. 12 invariantes D-INV testáveis.

## Fronteiras (valem em toda integração)

Condomínio nunca empregador/coempregador; sem score/lista negra
(regime D, 0 dos 24 tipos pontuam); privacidade do trabalhador —
portería vê nome/função/horário/unidade/últimos 3 dígitos, nunca a
foto nem a vida laboral; acesso nunca condicionado a PILA nem à mora
do residente; plataforma nunca custodia dinheiro; avaliação privada
não alimenta marketplace, substituição, agregado nem carta; exportação
do histórico é da trabalhadora. Matriz de 9 partes no 04b
(vê/decide/paga/contesta), cada linha virando permissão, tela ou teste.

## Decisões do Julio (nenhuma trava o corte vendável)

Antecipar limpeza entre estadias se o piloto tiver muita estadia curta;
trilho de pagamento da diária (Bre-B/Wompi sem custódia vs. só
registro com comprovante) como pergunta explícita no gate; reputação
portável só no marketplace classe residente com consentimento do
trabalhador; foto de turnover no piloto; peso da assinatura da carta
de recomendação (gate jurídico).
