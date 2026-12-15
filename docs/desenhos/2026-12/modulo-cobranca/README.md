# Módulo de cobrança completo — GestiaPH

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/modulo-cobranca/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D20/D21:** cobrança é do condomínio (pagamento no app permitido, D20); contato persuasivo/voz gera registro no SAC, transcrição com áudio vinculado e não consome cadência além da Ley 2300 (D21).


Diretriz do Julio (2026-12-12 15:08 -05): módulo de cobrança completo e
integrado, com agentes e humanos, pesquisando neurociência, psicologia
e outras áreas para o sucesso da cobrança dentro da lei. Desenho/
documentação pronto para desenvolvimento, não implementação.

Anexos: `01-pesquisa-comportamental.md`
(Security/FDE C), `02-jornada-agente-humano.md` (System Designer/FDE C),
`03-enquadramento-integracao-spec.md` (Architect/Database/Design
Patterns C), `04-agentes-voz-conversa.md` + subanexos 04a/04b/04c
(agentes TTS, diretriz do Julio 2026-12-12 15:15 -05). Backlog
atualizado em `../blueprint/06-backlog-ondas.md`.

## Enquadramento

Módulo sim, ID novo não: **promover o M8 a módulo nomeado "M8 ·
Cobranza integral (cartera, recaudo y mora)"**, absorvendo M54 (régua
Ley 2300) e M58 (score explicável) como subdomínios com IDs aposentados,
ledger único. Reconcilia o pedido com as análises anteriores (fatia M8):
o que muda é catálogo, dono C único do ciclo emissão→jurídico→paz y
salvo, backlog guarda-chuva, fronteira de código, superfície nos 7
contextos, experimentação própria e integração explícita — modelo de
dados, invariantes e gates inalterados. Próximo ID livre: M80 (M79
proposto ocupação). Fallback: ID novo só renumerando M8→M80 (+1–2 sem
docs, zero schema); dois módulos de dinheiro vivos é recusado.

## O que a ciência sustenta — e o que não

17 técnicas avaliadas com fontes e efeito medido. Entram: saliência
(+3,1 p.p., n=48.445), norma social verdadeira (+5 p.p. HMRC, n>200 mil),
fricção zero (pagar em 1 toque, link autenticado), defaults (d≈0,62),
prazo concreto e intenção de implementação, compromisso voluntário,
mensageiro humano nomeado, legitimidade (mostrar para onde vai a cuota),
comunicação não violenta e progresso visível do acordo.

Recusado com evidência: **vergonha** (6 estudos, N=9.110 — gera evitação
e piora o pagamento), framing de perda como ameaça (sem efeito em RCT de
cobrança), dark patterns, urgência falsa, ranking de devedores,
gamificação competitiva (g=0,25 só em aprendizagem). **Neurociência:
0 feature aprovada** — inferência reversa e "botão de compra" são mito
de neuromarketing; o que vale é psicologia comportamental medida.
Nudge no geral: d=0,43 bruto, 0,08–0,31 corrigido — efeito real e
modesto, sem promessa milagrosa.

## Jornada agente + humano

E0–E8: prevenção D-5/D-1 → vencimento → mora temprana/media/tardía →
prejurídico → jurídico, acordo transversal, castigo contábil; 5 estados
pausam a régua (promessa, acordo em dia, disputa, hardship, jurídico).
Cadência mais restritiva que a Ley 2300 (8–18h, máx. 1/dia e 2/semana,
72h entre toques); app primário, WhatsApp Baileys opt-in sem saldo no
corpo, ligação só humana a partir da mora média, carta registrada no
prejurídico. 21 templates es-CO + 35 variantes por 6 perfis
(esquecido, apertado, crônico, contestador, ausente/investidor,
inquilino delegado × proprietário solidário), com lint que bloqueia
ameaça, culpa e urgência falsa. Agente fecha o reversível verificável,
propõe o resto, humano decide acordo fora de alçada, jurídico e
qualquer consequência; contestação pausa cobrança e juros, decisão em
10 dias úteis, silêncio da gestão aceita. D20: só pagamento devido ao
condomínio no app.

## Integração, métricas e experimentação

20 linhas de integração (cartera, pagamentos, ocupação dois ramos, PQRS,
assembleia, contabilidade/DIAN, jurídico, M74, dashboards, agente,
fundos; anti-integrações portería e marketplace D20). Matriz de 12–14
partes. 10 pares de métricas sucesso×dano com limiar que pausa envio ou
rebaixa autonomia. A/B ético: randomização por copropiedad, controle é
o piso legal (nunca sem aviso), só apresentação varia — nunca preço,
juros ou consequência —, exclusão de hardship/disputa/acordo/jurídico,
parada por dano (+2 p.p. reclamação/opt-out).

## Spec e números crus

51 tabelas novas + 5 estendidas RLS regra C `TO gestiaph_app`, 66
contratos, 80 rotas, telas nos 7 contextos (portería e
profissional-residente 0), seed es-CO, 10 invariantes duras, testes por
parte. Épicos ~58 sem-equipe, corte vendável ~23, migration em 7 fatias
na fila viva sem slot prometido. Gate jurídico CO com 13 perguntas antes
de consequência real. 0 técnica de vergonha/ameaça/exposição, 0 sanção
automática, 0 pagamento a terceiro no app.

## Agentes de voz e conversa (2026-12-12 15:15 -05)

Diretriz do Julio: agentes com TTS conversando de verdade com os
devedores via WhatsApp, texto pelo mesmo canal e email. Anexo
`04-agentes-voz-conversa.md` (+04a canais/lei, 04b agente/modelos,
04c spec delta). Veredito: nota de voz assíncrona no WhatsApp via
Baileys é o canal de voz principal (envia/recebe PTT, STT na
resposta); texto WhatsApp e email conversacional com o mesmo
agente e memória do caso; chamada síncrona só por SIP/PSTN
identificado da administradora — VoIP pelo Baileys proibido para
devedor real (pacote imaturo, auto-dialing proibido, ban derruba o
número inteiro). Agente identificado como automatizado, opt-in por
canal e modalidade, cadência Ley 2300+ com trava de banco/fila,
sem saldo no WhatsApp, lint anti-ameaça em tempo real, kill switch,
todo turno registrado no SAC. Stack: TTS Azure Neural es-CO
(US$ 15–16/1M caracteres) + STT faster-whisper self-hosted, ≈ US$
0,03–0,05 de TTS+STT por conversa; clonagem de voz recusada. Delta:
17 tabelas novas + 6 estendidas RLS regra C, 28 contratos, 36 rotas,
36 testes, ~20 sem-equipe, corte vendável ~9 (texto) / ~12 (com
voz), gate G-VOZ 12 perguntas, flags nascem desligadas.


## Anexos publicados

- [01-pesquisa-comportamental.md](01-pesquisa-comportamental.md)
- [02-jornada-agente-humano.md](02-jornada-agente-humano.md)
- [03-enquadramento-integracao-spec.md](03-enquadramento-integracao-spec.md)
- [04-agentes-voz-conversa.md](04-agentes-voz-conversa.md)
- [04a-canais-lei-voz.md](04a-canais-lei-voz.md)
- [04b-agente-modelos-tts.md](04b-agente-modelos-tts.md)
- [04c-spec-delta-voz.md](04c-spec-delta-voz.md)
