# 04 · Agentes de voz e conversa no módulo de cobrança

Diretriz do Julio (2026-12-12 15:15 -05): o módulo de cobrança deve
usar agentes com modelos TTS, conversar de verdade com os devedores
quando disponível via canais como WhatsApp, ou por texto pelo mesmo
canal e por email. Desenho/documentação pronto para desenvolvimento,
não implementação.

Subanexos: `04a-canais-lei-voz.md` (Security C + Integrations/API C),
`04b-agente-modelos-tts.md` (System Designer C + FDE C),
`04c-spec-delta-voz.md` (Architect C + Database C + Design Patterns C).

## Veredito em uma página

Conversa real, sim — em três modalidades, nesta ordem:

1. **Nota de voz assíncrona no WhatsApp (Baileys)** — o canal de voz
   principal. O Baileys envia nota de voz (OGG/Opus, `ptt: true`),
   recebe a resposta em áudio do devedor (STT) e texto nos dois
   sentidos, com presença honesta. Turnos assíncronos: sem pressão ao
   vivo, transcrição completa para auditoria, custo por turno baixo.
2. **Texto no WhatsApp e email conversacional com thread** — mesmo
   agente, mesma memória do caso; o devedor escolhe canal e
   modalidade, a preferência fica registrada e o fallback é
   automático quando um canal falha.
3. **Chamada de voz síncrona só por trilho telefônico SIP/PSTN
   identificado** (DID da administradora, caller ID real), a partir
   da mora média, com aviso de gravação, verificação de identidade
   antes de qualquer saldo e transferência para humano. **Chamada
   VoIP pelo Baileys está proibida para devedor real**: o pacote
   `baileys-voip` (release 7.2.0, dez/2026) existe, mas é imaturo,
   os termos do WhatsApp proíbem auto-dialing/automação e um ban
   derrubaria o número da administradora inteiro, mensagens junto.
   Só spike com número descartável. A WhatsApp Business Calling API
   oficial existe na Colômbia, mas conflita com a decisão D6
   (Baileys) e com a identidade multi-tenant — fase futura
   condicionada a decisão nova do Julio.

O agente **se identifica como agente automatizado** na primeira
mensagem e sempre que perguntado; nunca se passa por humano, nunca
ameaça, nunca expõe, nunca pergunta o motivo do descumprimento
(Ley 2300, art. 7 — o que corrige o template T-08 da jornada 02).
Sem saldo no corpo da mensagem de WhatsApp, texto ou voz; saldo só
no app/link autenticado (D20: só pagamento do condomínio no app).

## Canais, disponibilidade e preferência

- Opt-in separado por canal **e modalidade** (texto WhatsApp, nota
  de voz WhatsApp, chamada telefônica, email), registrável e
  revogável por palavra-chave ou no app; sem opt-in de voz, o
  agente conversa por texto.
- Disponibilidade por estágio E0–E8 mantendo a cadência da jornada
  02, mais restritiva que a Ley 2300: 8–18h, máx. 1 contato/dia e
  2/semana, 72h entre toques, nunca domingo/feriado. A trava é de
  banco/fila, não de convenção: fora da janela, não envia.
- Fallback desenhado: ban ou falha do Baileys 2× → email/app;
  caixa postal → nenhum recado com dívida; terceiro atende →
  encerra sem revelar; número errado → suprime e registra.
- Todo contato iniciado pelo condomínio gera registro no SAC, sem
  exceção — inclusive cada turno do agente de voz (integração com
  a frente SAC; o turno é a evidência, o SAC é o registro).

## O agente conversacional

STT + LLM + TTS em es-CO, com liberdade vigiada: roteiros por
estágio E0–E8 e perfil, policy engine determinístico decidindo o
que o agente pode fechar (reversível verificável), propor ou nunca
fazer; negociação só dentro de alçada pré-aprovada, compromisso e
acordo registrados com confirmação escrita, contestação pausa
cobrança e juros, hardship sai da régua para humano, escalada para
humano sempre com o contexto completo da conversa. Lint
anti-ameaça em tempo real sobre cada turno gerado (corpus es-CO
≥200 frases), kill switch por tenant e global, supervisão com
amostragem e métricas de sucesso **e** de dano com limiar que pausa
envio ou rebaixa autonomia. Memória do caso isolada por vínculo:
inquilino delegado e proprietário solidário têm conversas separadas
e um não fica sabendo da dívida do outro por voz.

## Modelos e custo

Stack recomendada com abstração de provedor (trocar sem reescrever
o módulo): **TTS Azure Neural es-CO** (`es-CO-SalomeNeural` /
`es-CO-GonzaloNeural`, US$ 15–16/1M caracteres — clareza acima de
emoção em cobrança), **STT self-hosted faster-whisper
large-v3-turbo** (a voz do devedor é o dado mais sensível do fluxo
e não sai da plataforma; piloto sem GPU usa STT de nuvem atrás da
mesma interface), Kokoro open-source como fallback de
privacidade/custo. Clonagem de voz de pessoa real: recusada.
Custo TTS+STT por conversa completa de ~2 min falados: **≈ US$
0,03–0,05** no stack recomendado (≈ US$ 0,10–0,19 no premium);
telefonia SIP verificada a COP 28–50/min. TTS/STT não é o custo do
módulo — supervisão humana e recuperação é que mandam; tetos de
custo por conversa e por conjunto/dia com corte gracioso para
texto/humano.

## Lei e ética

Ley 2300 aplicada integralmente (canais autorizados, horários,
1 contato direto/dia + 1 canal/semana após contato, terceiros
proibidos, proibido perguntar o motivo), Ley 1581 (autorização
prévia, expressa, informada e registrável; sem voiceprint),
gravação só com aviso + consentimento + alternativa sem gravação
ou com humano, retenção proposta de áudio por 24 meses a validar
no gate. Robocall, discagem em massa e voice broadcast: proibidos
no desenho. Experimento A/B ético por copropiedad, só apresentação
varia, parada por dano.

## Spec delta e números crus

Delta sobre a spec do M8: **17 tabelas novas + 6 estendidas** RLS
regra C `TO gestiaph_app`, 28 contratos, 36 rotas, telas de
supervisão (portería e profissional-residente 0 rotas/0 telas,
conselho só agregado, plataforma sem conteúdo nominal), 16
invariantes novas (V1–V16: sem consentimento sem voz, fora da
janela não envia, saldo 0 no WhatsApp por CHECK), seed es-CO com
conversa simulada completa, 36 testes nomeados. Épicos E-VOZ:
**~20 sem-equipe**, corte vendável ~9 (texto supervisionado) e
~12 acumuladas com voz, sobre o M8 vendável + M74 prontos. Módulo
acumulado: 68 tabelas novas + 11 estendidas, 94 contratos, 116
rotas. Gate jurídico G-VOZ com 12 perguntas antes de ativar voz
real por tenant; flags de voz/email nascem desligadas.
