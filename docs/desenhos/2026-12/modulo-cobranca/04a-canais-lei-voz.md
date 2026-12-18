# Módulo de cobrança GestiaPH — 04a · Canais, viabilidade técnica e lei (voz)

**Frente:** canais / viabilidade técnica / lei aplicável a cobrança por voz automatizada
**Assinatura:** Security C + Integrations/API C
**Data:** 2026-12-12 · **Produto:** GestiaPH (SaaS multi-tenant de propiedad horizontal, Colômbia)
**Idioma:** relatório em pt-BR; copy de produto em **es-CO**.
**Base lida:** `gestiaph-modulo-cobranca-relatorio.md` e
`02-jornada-agente-humano.md` (estágios E0–E8, cadência
mais restritiva que a Ley 2300, bandas A/B/C/C⊘/D, D20).
**Diretrizes aplicadas:** agentes com TTS conversando de verdade com devedores
(nota de voz e texto no WhatsApp, chamada de voz quando viável, email
conversacional); WhatsApp via Baileys não oficial (D6, risco de ban assumido,
número da administradora, opt-in); D20 — só pagamentos do condomínio no app;
cobrança dentro da lei (Ley 2300, Ley 1581, Ley 675); nunca ameaçar, expor ou
se passar por humano.
**Natureza:** desenho/documentação pronto para desenvolvimento. Não é
implementação nem parecer jurídico. Itens marcados **[não verificado]** não
foram confirmados em fonte primária nesta rodada e não devem virar orçamento
nem decisão sem conferência. Preços são os publicados nas fontes citadas na
data da consulta; reconferir antes de contratar.

---

## 0. Veredito em uma página

1. **Nota de voz (PTT) e texto no WhatsApp via Baileys: viável hoje, é o canal
   de voz assíncrona recomendado.** O Baileys envia áudio como nota de voz
   (`ptt: true`, OGG/Opus), recebe notas de voz do devedor (download da mídia),
   envia/recebe texto e emite presença (`composing`/`recording`/`paused`,
   expira em ~10 s). Isso sustenta conversa real assíncrona agente↔devedor com
   TTS→PTT e STT da resposta, dentro do opt-in e da cadência E0–E8.
2. **Chamada de voz síncrona via Baileys: tecnicamente passou a existir em
   dezembro/2026, mas NÃO é recomendada para cobrança em produção.** Até a
   linha 7.1 o Baileys só expunha o evento `call` (oferta) e `rejectCall` —
   sem mídia bidirecional. A release **7.2.0 (dez/2026)** adicionou o pacote
   separado **`baileys-voip`**: chamadas 1:1 de voz/vídeo nos dois sentidos,
   stack Rust/WASM, exigindo Node ≥20, `node-datachannel` e FFmpeg, com o
   aviso explícito dos mantenedores de que é novo e tem arestas ("expect rough
   edges"). Somado a isso, os termos do WhatsApp proíbem expressamente
   **auto-dialing** e automação em conta comum/business app: discar em massa
   pelo número da administradora é o padrão de uso com maior risco de ban de
   todos os canais avaliados, e o ban derruba junto o canal de mensagens que
   a operação inteira usa. **Veredito: spike de laboratório com número
   descartável, se quiserem; zero chamada de cobrança a devedor real por
   Baileys.**
3. **Trilho recomendado para voz síncrona: telefonia SIP/PSTN identificada**
   (número da administradora, caller ID real), com agente TTS que se
   identifica como assistente automatizado, aviso de gravação, verificação de
   identidade antes de qualquer saldo, transferência para humano e callback
   agendado. Custo de conectividade verificado na Colômbia: **COP 28–50/min**
   em provedores SIP locais; **US$ 0,0337/min** para móvel via Twilio SIP
   Trunking. TTS/STT/LLM são custo à parte **[não verificado nesta frente]**.
4. **WhatsApp Business Calling API oficial existe e funciona na Colômbia**
   (desde jul/2025; outbound permitido de número +57; inbound grátis na perna
   da Meta; outbound ≈ **US$ 0,0111/min** em pulsos de 6 s, rate card
   vigente 2026-10-01 segundo fontes secundárias). Mas exige número na Cloud
   API (não no app), limite de mensagens ≥2.000 destinatários/dia e método
   de pagamento — e **conflita com a decisão D6** (não usar WhatsApp
   oficial) e com o desenho multi-tenant (número por administradora × limite
   de 2.000/dia por portfólio). Fica como opção futura condicionada a o Julio
   revisitar a D6 para voz, não como trilho atual.
5. **Lei:** a Ley 2300/2023 fixa canais autorizados, horário (seg–sex
   7–19h, sáb 8–15h, nunca domingo/feriado), frequência após contato direto
   (1×/dia, um só canal/semana), proibição de contatar referências/terceiros,
   proibição de visita domiciliar/trabalho e — ponto que muda o roteiro —
   **proibição de perguntar o motivo do descumprimento** (art. 7). A jornada
   02 já é mais restritiva (8–18h, 1/dia, 2/semana, 72h entre toques) e este
   documento mantém esse teto também para voz. Gravação: a Colômbia não tem
   uma regra única simples de "one-party consent" para este caso; o desenho
   seguro é **aviso prévio + consentimento registrável + alternativa sem
   gravação/humano**, tratando áudio e transcrição como dado pessoal sob a
   Ley 1581.

---

## 1. Baileys — o que suporta de fato

### 1.1 Texto, nota de voz (PTT), áudio, presença

| Capacidade | Suporte | Como / observação |
|---|---|---|
| Enviar texto | Sim | `sock.sendMessage(jid, { text })` |
| Receber texto | Sim | evento `messages.upsert` |
| Enviar nota de voz (PTT) | Sim | `sendMessage(jid, { audio, mimetype: 'audio/ogg; codecs=opus', ptt: true })`; waveform/duração dependem de metadados do áudio — gerar OGG/Opus a partir do TTS e preencher `seconds`/waveform quando a versão exigir |
| Enviar áudio comum (não-PTT) | Sim | mesmo payload com `ptt: false` — para cobrança, preferir PTT (é o formato que a pessoa usa para conversar) |
| Receber nota de voz | Sim | mensagem com `audioMessage` (`ptt: true`); baixar com `downloadMediaMessage` e transcrever (STT) |
| Presença / digitando / gravando | Sim | `sendPresenceUpdate('composing' \| 'recording' \| 'paused' \| 'available' \| 'unavailable', jid)`; expira em ~10 s, renovar enquanto gera a resposta |
| Presença do outro lado | Sim | `presence.update` após `presenceSubscribe(jid)` — usar só para ritmo de conversa, nunca para vigiar online do devedor (minimização, Ley 1581) |
| Recibos lido/ouvido | Sim | `messages.update` / `message-receipt.update` (inclui receipt de áudio reproduzido nas versões recentes) — "ouvido" é sinal de contato, não de aceite de nada |
| Rejeitar chamada recebida | Sim (histórico) | evento `call` com `status: 'offer'` + `sock.rejectCall(callId, callFrom)` |
| Link de chamada | Sim | `createCallLink` existe na superfície da biblioteca **[detalhe de versão não verificado]** |

Fontes: README do WhiskeySockets/Baileys (reject call, presença, tipos
`WAPresence`) — https://github.com/whiskeysockets/baileys/blob/HEAD/README.md ;
exemplos de PTT em forks/documentação do ecossistema —
https://github.com/novaxmd/novaxmd-baileys/blob/HEAD/README.md e
https://baileys-ex.hexdocs.pm/media.html (port Elixir, mesmo payload
`audio + ptt + mimetype`).

**Desenho de uso (conversa assíncrona de verdade):**

- Agente responde no mesmo canal em que a pessoa falou: se mandou nota de
  voz, responde nota de voz (TTS es-CO, 20–45 s, uma ideia por nota) +
  texto curto com o link autenticado e as saídas (pagar/abonar/contestar/
  acordo/humano). Nota de voz **nunca** carrega saldo/documento — mesma regra
  do texto WhatsApp na jornada 02 §5.1: aviso + link autenticado; valor só
  atrás de autenticação no app/email.
- Presença honesta: `recording` só enquanto o TTS está sendo gerado/enviado,
  `composing` só enquanto compõe texto. Presença falsa para simular humano é
  proibida (diretriz: nunca se passar por humano) — e a primeira mensagem da
  conversa identifica o agente: «Soy el asistente automatizado de
  {conjunto}…».
- Toda nota enviada guarda: texto-fonte do TTS, template/versão, hash do
  áudio, timestamp, resultado. Toda nota recebida guarda áudio original +
  transcrição + confiança do STT; transcrição de baixa confiança ou pedido
  sensível (contestação, hardship, acordo fora de política) escala para
  humano (bandas da jornada 02 §7).
- Ritmo: fila por número da administradora com espaçamento e teto diário
  conservador **[limite seguro não publicado pela Meta — não verificado]**;
  opt-in específico de cobrança; `SALIR` encerra na hora; fallback push/email
  quando o número cair (ban/restrição) sem trocar de número para "fugir" do
  ban — rotação de números para contornar ban é evasão e fica proibida.

### 1.2 Chamada de voz VoIP via Baileys — estado real em 2026-12-12

Histórico: por anos o Baileys não teve chamada com mídia — só sinalização
(evento `call`, `rejectCall`, link de chamada). Pedidos de suporte a chamadas
foram fechados upstream como não planejados, e projetos que avaliaram o tema
rejeitaram construir a stack privada de VoIP do WhatsApp sobre o Baileys por
fragilidade e risco (ex.: plano público de 2026-08-31 —
https://github.com/patrikmojzis/panda-agent/blob/HEAD/docs/plans/2026-08-31-whatsapp-live-voice-calling.md).
Forks experimentais adicionaram VoIP via WASM/WebRTC (ex.: `@vanzxy/baileys`,
`rafael-bails` — https://socket.dev/npm/package/@vanzxy/baileys/overview/1.7.0).

Mudança recente e verificada na documentação do projeto: a **release 7.2.0
(dezembro/2026, série "Baileys Advent")** lançou o pacote **`baileys-voip`**,
publicado separadamente, que pluga no socket existente: sinalização, máquina
de estados, SRTP/RTP/RTCP, STUN e codecs MLow/Opus em Rust compilado para
WebAssembly; API TypeScript no estilo `@discordjs/voice`
(`calls.place(jid)`, `offer.accept()`, players/resources, receiver PCM
16 kHz mono). Suporta 1:1 voz/vídeo nos dois sentidos, grupo e call links.
Requisitos: Node ≥20, `baileys` ≥7.2.0, `node-datachannel` para o relay de
mídia e FFmpeg para tocar algo além de PCM cru. Os próprios mantenedores
avisam: pacote novo, testado contra iPhone/Mac/Android/Web, "expect rough
edges".
Fontes: https://baileys.wiki/release-notes/v7-2-0 e
https://baileys.wiki/calls/overview (atualizado 2026-12-08).

**Veredito claro:** chamada de voz via Baileys **deixou de ser impossível e
passou a ser experimental**. Para cobrança em produção continua **não
recomendada**, por quatro razões cumulativas:

1. **Termos/ban:** os termos do WhatsApp proíbem "bulk messaging,
   auto-messaging, **auto-dialing**" e o uso de aplicações que interajam com
   o serviço sem consentimento escrito; o Help Center lista mensagens em
   massa/automatizadas, app não oficial e denúncias repetidas como causas de
   ban/restrição, sem publicar limiar. Discagem automatizada de cobrança é
   exatamente o padrão nomeado. Fontes (leituras dos termos com citações):
   https://inboxapp.com/blog/whatsapp-ban ,
   https://www.assistro.co/blogs/whatsapp-automation-ban-risk/ ,
   https://mesej.io/guides/unofficial-whatsapp-api-risk/ .
2. **Blast radius:** o número é o da administradora (D6) e é o mesmo canal
   das mensagens. Um ban por discagem derruba lembrete, conversa e
   atendimento de todos os conjuntos daquela administradora — e a revisão do
   ban pode ser final (sem botão de revisão = ban definitivo, segundo o Help
   Center citado acima).
3. **Maturidade:** stack de mídia com dias/semanas de vida, sem SLA, sujeita
   a quebrar a cada mudança de protocolo do WhatsApp; cobrança precisa de
   gravação íntegra, caller ID confiável e trilha auditável — nada disso é
   garantido num cliente não oficial.
4. **Lei/identidade:** chamada de cobrança exige identificação clara de quem
   liga, aviso de gravação e prova de consentimento/canal autorizado
   (Ley 2300/1581, §4). Num trilho não oficial, a evidência é mais fraca e o
   risco reputacional/jurídico é da administradora e da GestiaPH.

Permitido: **spike técnico** com número descartável e consentimento dos
participantes, para acompanhar maturidade. Proibido no desenho: discar para
devedor real, atender cobrança inbound por Baileys como canal oficial
publicado, e qualquer discagem em massa/preditiva em qualquer trilho.

### 1.3 Risco de ban por automação de voz em massa (síntese)

- A Meta não publica limiar numérico de denúncias/volume que dispara ban
  **[não verificado nenhum número]**; qualquer "limite seguro" de mercado é
  folclore.
- Sinais de risco nomeados nas fontes: mensagens não esperadas, denúncias/
  bloqueios repetidos, automação/auto-dialing, app não oficial, listas de
  contatos sem consentimento.
- Mitigações que o desenho já tem (D6 + jornada 02) e que valem para
  nota de voz/texto: número da administradora, opt-in por finalidade, 1:1,
  nunca grupo, ritmo conservador, sem saldo no corpo, opt-out imediato,
  fallback push/email. Elas reduzem denúncia (a pessoa espera a mensagem),
  mas **não transformam uso não oficial em uso autorizado** — o risco
  residual é o assumido na D6 e deve ficar registrado para a administradora
  em contrato/termo de ativação do canal.

---

## 2. Alternativas para chamada de voz real

### 2.1 WhatsApp Business Calling API oficial (Meta Cloud API)

Estado verificado (fontes secundárias que citam a documentação da Meta;
documentação primária da Meta não foi aberta nesta rodada **[reconfirmar na
fonte antes de decidir]**):

- Lançada em **julho/2025** (endpoints 2025-07-01; anúncio 2025-07-15):
  chamadas de voz VoIP dentro da conversa, no mesmo número de mensagens da
  Cloud API. Vídeo/screen sharing ainda em desenvolvimento.
- **User-initiated** (cliente toca para ligar): disponível onde a Cloud API
  está disponível; **grátis** na perna da Meta.
- **Business-initiated** (empresa liga): exige permissão do usuário
  (temporária 7 dias ou permanente revogável; pedidos de permissão máx.
  1/24h e 2/7 dias por par empresa–usuário; máx. 100 chamadas conectadas/
  24h por par) — **exceto** o modelo *quality-based* em disponibilidade
  limitada para números **+57 (Colômbia) e +52 (México)** desde nov/2026:
  números elegíveis são auto-inscritos e podem ligar sem permissão prévia
  salvo recusa/revogação, com tetos de tentativas por tier
  (1.000 → 15.000 → ilimitado por 24h móveis). **Esse modelo não dispensa a
  Ley 2300** (§4): para cobrança, o GestiaPH deve operar em modo
  *permission-only* (`ALLOW_APPROVED_PERMISSION_ONLY`) mesmo na Colômbia.
- Não disponível para números de empresa dos EUA, Canadá, Egito, Vietnã e
  Nigéria — **Colômbia (+57) não está excluída**.
- Elegibilidade: número na **Cloud API** (não no WhatsApp Business app),
  calling habilitado no número, **limite de mensagens ≥2.000 destinatários
  únicos/dia**, método de pagamento, webhooks de `calls` assinados.
  Verificação de negócio não é exigida só para calling, segundo as fontes.
- Preço outbound: por minuto, pulsos de 6 s (fração arredonda para cima),
  por país do número chamado e faixa de volume mensal. Para **+57**:
  **US$ 0,0111/min** na primeira faixa (0–50.000 min/mês), rate card vigente
  **2026-10-01** (duas fontes concordam; uma terceira cita US$ 0,0117 —
  divergência registrada, reconferir no rate card da Meta). Pedido de
  permissão é cobrado como mensagem. Faturamento em COP disponível desde
  2026-04-01 segundo uma fonte. Inbound: US$ 0 na perna da Meta. Gravação/
  transcrição via parceiros; custo do provedor/contact center e da stack de
  IA é à parte.
- Fontes: https://learn.rasayel.io/en/blog/whatsapp-voice-calls/ ,
  https://www.infobip.com/blog/whatsapp-business-calling-api-guide ,
  https://resources.synthesys.app/resources/articles/colombia-whatsapp-calling-api-vs-ai-phone-2026 ,
  https://www.unecast.com/whatsapp-calling-api-pricing ,
  https://bird.com/docs/guides/whatsapp/calling ,
  https://blog.getmanifest.ai/whatsapp-business-api-updates-2026/ .

**Encaixe no GestiaPH:** tecnicamente é o canal de voz WhatsApp "certo", mas
(1) contradiz a D6 como está escrita; (2) o limite de 2.000/dia é por
portfólio/número — administradora pequena não qualifica sozinha, e um número
único da plataforma para muitos conjuntos quebra identidade (quem liga é a
administradora/conjunto, não a GestiaPH) e mistura consentimentos entre
tenants; (3) número na Cloud API não é o número do app/Baileys da
administradora — seriam dois números WhatsApp por administradora. **Fica
como fase futura opcional**, condicionada a decisão do Julio revisitando a
D6 para voz e a desenho de identidade multi-tenant. Não bloqueia nada do
trilho recomendado.

### 2.2 Telefonia VoIP/SIP/PSTN (trilho recomendado)

Chamada telefônica comum, de/para número identificado da administradora,
com agente TTS/STT ou humano na ponta. Funciona para quem não tem WhatsApp,
não depende de opt-in de aplicativo (depende de canal autorizado Ley 2300),
tem caller ID real, gravação no provedor/PBX e trilha de CDR.

Preços verificados (conectividade apenas; TTS/STT/LLM e plataforma do agente
são à parte **[não verificado]**):

| Provedor / rota | Preço publicado | Fonte |
|---|---|---|
| Twilio Elastic SIP Trunking → Colômbia móvel | **US$ 0,0337/min** (fixo/major cities US$ 0,0660/min); página "current as of October 2026" | https://www.twilio.com/en-us/sip-trunking/pricing/co |
| Twilio Programmable Voice CO | número local **US$ 17,50/mês**, toll-free US$ 25,00/mês; minutos outbound não exibidos no trecho capturado **[não verificado]** | https://www.twilio.com/en-us/voice/pricing/co |
| VoipRed (SIP CO) | planos 2.000 min/COP 100.000 (**COP 50/min**), 5.000/COP 200.000 (**COP 40/min**), 10.000/COP 300.000 (**COP 30/min**), fixos e celulares nacionais | https://voipred.com/troncal-sip-y-minutos-voip-colombia/ |
| Fonoplus (SIP CO, pré-pago) | **COP 28/min** para móveis/fixos CO, faturamento por segundo, sem mensalidade; DID CO ativação+mensalidade COP 50.000/canal de entrada | https://www.fonoplus.com/Tienda/es/did-sip-trunks/49-minutos-voip-para-llamada-celular.html |
| Vonage Voice API | "a partir de US$ 0,01446/min" global (per-second billing); **tarifa específica Colômbia não verificada** — não usar como preço CO | https://staging-new-www.vonage.com/communications-apis/pricing/ |

Observações de desenho:

- Preferir provedor com **DID colombiano identificado** (fixo ou móvel
  empresarial 3XX) por administradora, CLI real (nunca número mascarado/
  rotativo — além de anti-spam das operadoras, cobrança com número oculto é
  incompatível com identificação e confiança), CDR exportável e gravação com
  retenção configurável. Condições comerciais, registro como provedor,
  tratamento de dados (encargado Ley 1581) e qualidade de rota são due
  diligence de contratação **[não verificado por provedor]**.
- Agente de voz síncrono: TTS es-CO + STT + diálogo com as mesmas bandas da
  jornada (fecha o reversível verificável — confirmar identidade, oferecer
  link, registrar promessa escolhida pela pessoa, agendar callback humano;
  propõe acordo dentro da política para aprovação humana; nunca desconto,
  hardship, jurídico ou consequência). Latência de turn-taking e barge-in são
  requisitos de aceite do spike **[não medido]**.
- Humano na mesma fila: transferência quente com contexto (resumo + estágio
  + fatores) e callback agendado; a pessoa nunca reconta a história.

### 2.3 Outros canais conversacionais

- **Email conversacional:** thread real (resposta cai no caso, agente
  responde com fonte do ledger, humano assume quando escala), remetente
  identificável do conjunto/administradora, SPF/DKIM/DMARC do domínio,
  assunto neutro sem «mora/deuda» quando a pessoa pedir discrição (jornada
  02). Email é o canal documental (estado de conta discriminado, decisão de
  contestação, cópia de acordo) e fallback universal. Custo marginal ~zero
  além da infraestrutura de envio **[preço de provedor não verificado]**.
- **App (inbox + push + voz dentro do app):** canal primário da jornada.
  Nota de voz dentro do app e, no futuro, chamada in-app (WebRTC) iniciada
  pela pessoa são possíveis sem telefonia nem WhatsApp — mas só alcançam quem
  usa o app; não substituem SIP para E3+. **[Desenho, sem fonte de custo.]**
- **SMS:** só como alerta mínimo com link, se autorizado; sem saldo; custo
  por segmento **[não verificado para CO]**. Não é canal de conversa.
- **Carta registrada:** formal tardio E4/E5, como já desenhado.

---

## 3. Tabela de canais × viabilidade × custo × risco

Custo = conectividade publicada; TTS/STT/LLM, plataforma do agente e mão de
obra humana ficam fora de todas as linhas **[não verificado nesta frente]**.

| Canal | Viabilidade hoje | Custo de conectividade (fonte §1–2) | Risco principal | Papel no desenho |
|---|---|---|---|---|
| WhatsApp Baileys — texto 1:1 opt-in | Alta (suportado) | ~0 marginal (número da administradora) | Ban/restrição por automação (D6 assumido); sem SLA | Lembrete curto + conversa, sem saldo no corpo |
| WhatsApp Baileys — nota de voz PTT (TTS) + STT da resposta | Alta (suportado) | ~0 marginal + TTS/STT à parte | Idem + denúncia se voz não esperada; mitigar com opt-in de voz | **Voz assíncrona principal** E0–E7 |
| WhatsApp Baileys — chamada VoIP (`baileys-voip` 7.2.0) | Experimental (dez/2026) | ~0 marginal | **Alto:** auto-dialing proibido, ban derruba o número inteiro, stack imatura | **Proibido para devedor real**; spike com número descartável |
| WhatsApp Calling API oficial (Cloud API) | Alta onde elegível; CO +57 permitida | Inbound US$ 0; outbound ≈US$ 0,0111/min (pulsos 6 s) + permissão como mensagem + provedor | Conflita D6; limite 2.000/dia; identidade multi-tenant; dois números | Fase futura opcional, decisão do Julio |
| Telefonia SIP/PSTN identificada (agente TTS ou humano) | Alta | COP 28–50/min (SIP CO) ou US$ 0,0337/min móvel (Twilio SIP); DID ~COP 50.000/mês ou US$ 17,50/mês | Spam-labeling se mal operado; custo por minuto; exige canal autorizado | **Voz síncrona recomendada** E3+, callback, inbound publicado |
| Email conversacional | Alta | ~0 marginal | Spam/phishing look-alike; mitigar domínio autenticado | Documental + conversa + fallback |
| App inbox/push (+ nota de voz in-app) | Alta (produto) | Infra própria | Alcance limitado a quem usa o app | Primário: extrato, acordo, contestação, pagamento D20 |
| SMS alerta | Alta | **[não verificado CO]** | Custo, smishing | Alerta mínimo opcional autorizado |
| Carta registrada | Alta | Correio **[não verificado]** | Lento | Formal E4/E5, ausente sem canal digital |

**Trilho recomendado (resumo):** app primário → WhatsApp Baileys texto+PTT
opt-in para conversa assíncrona → email documental/conversacional → **SIP
identificado para voz síncrona** (agendada ou a partir de E3, sempre com
humano alcançável) → carta formal. WhatsApp Calling oficial só se a D6 for
revisitada; Baileys VoIP nunca para cobrança real.

---

## 4. Lei colombiana aplicável — limites operacionais

> Leitura operacional para desenho de produto, não parecer jurídico. O gate
> jurídico CO (G-MOR) deve validar especialmente: aplicabilidade plena da
> Ley 2300 à cuota de propiedad horizontal, gravação/retenção e qualquer
> consequência. Onde a lei é ambígua, o desenho escolhe o lado restritivo.

### 4.1 Ley 2300 de 2023 ("Dejen de fregar") — texto e limites exatos

Fonte primária: http://www.secretariasenado.gov.co/senado/basedoc/ley_2300_2023.html
(Diario Oficial 52.452, 2023-07-10; vigente desde 2023-10-10). Também
https://normograma.mintic.gov.co/mintic/compilacion/docs/ley_2300_2023.htm .

- **Âmbito (art. 1):** protege a intimidade do consumidor fixando canais,
  horário e periodicidade de contato por entidades vigiadas pela
  Superintendencia Financiera **e todas as pessoas naturais e jurídicas que
  façam gestão de cobrança** direta, por terceiros ou por cessão. O parágrafo
  fala em "obligación financiera o crediticia" — há uma tensão textual sobre
  dívidas não financeiras/creditícias como a cuota PH. **Desenho: aplicar a
  Ley 2300 integralmente à cobrança de cuota** (é o piso que a jornada 02 já
  adota; se o gate jurídico concluir que não se aplica, o produto continua
  mais restritivo que a lei, nunca menos).
- **Canais autorizados (art. 2):** só contatar pelos canais que o consumidor
  autorize para esse fim; os canais devem ser informados/socializados
  previamente para a pessoa escolher. → Opt-in **por canal e por
  finalidade** (cobrança ≠ avisos do conjunto ≠ marketing), registrável e
  revogável; voz (PTT e chamada) é canal/modalidade própria dentro do
  WhatsApp/telefone — quem autorizou texto não autorizou automaticamente
  chamada.
- **Horário e periodicidade (art. 3):** após **contato direto**, não contatar
  por vários canais na mesma semana nem mais de uma vez no mesmo dia.
  Cobrança respeitosa, sem afetar intimidade pessoal/familiar, **seg–sex
  7:00–19:00, sáb 8:00–15:00, proibido domingo e feriado**. Horário distinto
  só se a pessoa manifestar expressamente em instrumento distinto do contrato
  e posterior a ele. → O produto mantém o teto mais restritivo da jornada 02
  (seg–sex 8–18h, sáb 9–13h só preventivo/acordo ou com consentimento de
  canal, nunca domingo/feriado, máx. 1/dia e 2/semana, 72h entre toques
  persuasivos, trava de 1 canal/7 dias após contato direto) e o aplica
  **também a nota de voz e chamada**: uma chamada atendida é contato direto;
  uma nota de voz respondida também. Tentativa não atendida conta no log e
  no teto do produto (conservador), ainda que a lei fale em contato direto.
- **Terceiros (art. 4):** proibido contatar referências pessoais ou de outra
  índole; avalista/codevedor/devedor solidário é contatado nas mesmas
  condições da lei. → Nunca vizinho, família, empregador, inquilino como
  mensageiro da dívida do proprietário, grupo de WhatsApp, portería.
  Proprietário é o devedor perante a copropiedad (Ley 675 art. 29,
  solidariedade); inquilino só com delegação registrada e só no recorte
  delegado (jornada 02 §2.3). Numa chamada, **antes de verificar identidade
  não se revela saldo nem sequer que é cobrança de cuota** a quem atendeu —
  quem atende pode ser terceiro.
- **Comercial/publicitário e RNE (art. 5):** as mesmas regras valem para
  mensagens/llamadas comerciais ou publicitárias (SMS, apps/web, email,
  telefone), com adaptação do **Registro de Números Excluidos (RNE)** da CRC
  — desde 2024-04-10 a pessoa pode excluir chamadas, mensagens por app/web,
  email e SMS comerciais/publicitários, e produtores/provedores devem
  consultar o RNE antes de contato comercial. O RNE **não** bloqueia
  comunicações do serviço nem as expressamente autorizadas, e a cobrança tem
  regras próprias na Ley 2300 (fontes:
  https://www.infobae.com/colombia/2026/09/20/ministerio-de-tecnologias-revela-como-los-colombianos-pueden-ponerle-freno-a-las-llamadas-de-bancos-y-operadores-celulares/ ,
  https://www.lafm.com.co/sociedad/como-dejar-recibir-llamadas-spam-operadores-mintic-explica-411468).
  → Desenho: consultar/respeitar RNE para qualquer comunicação que possa ser
  lida como comercial (oferta de acordo não é publicidade, mas o produto não
  discute: se o canal está excluído no RNE e não há autorização expressa de
  cobrança naquele canal, não usar). Mecanismo ágil de cancelamento sempre
  disponível (art. 5, parágrafo 2).
- **Visitas (art. 6):** proibida cobrança mediante visita ao domicílio ou
  local de trabalho (exceções estreitas: microcrédito/fomento com
  autorização expressa; ou impossibilidade comprovada de contato pelos
  canais, registrada). → Sem visita de cobrança; reunião só agendada e a
  pedido/aceite da pessoa, em local neutro/administração.
- **Motivo do descumprimento (art. 7):** **abster-se de consultar o motivo do
  descumprimento**; permitido consultar alternativas de pagamento acordes à
  situação financeira. → Isto corrige o roteiro de escuta da jornada 02
  (T-08: «Cuénteme qué pasó…»): o agente/humano **não pergunta por que não
  pagou**. Pode oferecer opções («¿Quiere que revisemos opciones de pago
  acordes a su situación?») e acolher o que a pessoa disser espontaneamente
  (hardship declarado), sem interrogatório. Lint de template/roteiro ganha
  esta regra.
- **Exceções (art. 8):** confirmação oportuna de operações monetárias,
  informação solicitada pela pessoa, alertas de fraude etc. → Confirmação de
  pagamento/recibo e resposta a pedido da pessoa não são toque persuasivo
  (mas vão ao log), como já desenhado.
- **Sanção (art. 9):** descumprimento sancionado pela Superintendencia
  Financiera e pela SIC conforme o marco da Ley 1266/2008. Valores de multa
  específicos para Ley 2300 **[não verificados]** — não prometer número.

### 4.2 Ley 1581 de 2012 (dados pessoais) + Ley 1266 de 2008 (habeas data financeiro)

- **Autorização (arts. 3, 9):** consentimento **prévio, expresso e
  informado**, obtido por meio que possa ser consultado depois; finalidade
  legítima informada ao titular (art. 4). Responsável deve solicitar e
  conservar cópia/prova da autorização (art. 17) e informar, ao pedi-la, o
  tratamento e os direitos (art. 12). Exceções do art. 10 são estreitas
  (ordem judicial, dado público, urgência médica, fins históricos/
  estatísticos/científicos autorizados, registro civil) — **nenhuma cobre
  "ligar/gravar para cobrar" sem autorização**; a relação de copropiedad
  sustenta tratar os dados necessários à administração/cobrança, mas canal,
  voz, gravação, transcrição e uso de IA são finalidades que o desenho
  cobre com autorização específica e registrável.
- **Direitos do titular (art. 8):** conhecer, atualizar, retificar; pedir
  prova da autorização; ser informado do uso; queixar-se à SIC; revogar e
  pedir supressão quando o tratamento não respeitar princípios/direitos;
  acesso gratuito. Prazos: consulta **10 dias úteis** (+5), reclamo **15 dias
  úteis** (+8) (arts. 14–15). → O caso de cobrança precisa responder
  consulta/reclamo sobre áudios e transcrições nesses prazos, com exportação
  do que existe sobre a pessoa.
- **Papéis:** copropiedad/administradora como responsável pelo tratamento da
  sua carteira; GestiaPH e provedores de telefonia/TTS/STT como encargados
  por contrato, com finalidade limitada, segurança e proibição de uso
  próprio/treino com áudios de devedores. Multi-tenant: áudio/transcrição de
  um conjunto nunca alimenta outro tenant nem modelo compartilhado.
- **Dados sensíveis e voz:** voz pode revelar dado sensível (saúde, etc.) e
  biometria vocal é dado sensível — **proibido** criar voiceprint/identificar
  por voz; transcrever só o necessário ao caso; hardship registra categoria
  ampla e prazo, nunca detalhe (jornada 02 §6.4).
- **Sanções SIC:** multas até **2.000 salários mínimos mensais** vigentes,
  suspensão de atividades do banco de dados e outras medidas (art. 23).
  Fontes: https://synthara.com.co/blog/habeas-data-chatbot-whatsapp-colombia ,
  https://rulex.org/blog/habeas-data-ley-1581-colombia-2026-guia-empresas ,
  https://datapacts.com/es/law/colombia/ .
- **Ley 1266:** se um dia houver reporte a central de risco, é outro regime
  (autorização, aviso prévio, permanência) atrás do gate G-MOR — nada neste
  desenho de canais autoriza reporte, e o agente nunca menciona central
  como pressão.

### 4.3 Gravação de chamadas/notas, consentimento, registro e retenção

- **Marco:** Constituição art. 15 (intimidade; comunicações privadas
  invioláveis, interceptação só com ordem judicial) e Código Penal art. 192
  (violação ilícita de comunicações **dirigida a outra pessoa**: 16–54 meses
  de prisão; 32–72 se revelar/usar o conteúdo) —
  https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/ley_0599_2000_pr007.htm .
  A jurisprudência penal aceita gravação feita por participante/vítima em
  certos contextos (ex.: CSJ AP1465-2018, citada em
  https://estudiopenal.com/es-delito-grabar-a-otra-persona-sin-consentimiento-en-colombia),
  mas outra leitura sustenta que, para empresas e fins de tratamento de
  dados, a Colômbia funciona de fato como consentimento de todas as partes
  (https://www.recordinglaw.com/es/world-laws/world-recording-laws/colombia-recording-laws/).
  **Não há, nas fontes consultadas, uma regra única e pacífica de "pode
  gravar cobrança sem avisar"** — e alegações de mercado sobre obrigação de
  gravar 100%/reter 3 anos para entidades vigiadas pela SFC
  (ex.: https://www.kleva.co/post/grabacion-llamadas-cobranza-requisitos-legales-latam/)
  **não foram verificadas em fonte primária e não se aplicam
  automaticamente a uma copropiedad** **[não verificado]**.
- **Desenho seguro (obrigatório no produto):**
  1. **Aviso + consentimento no início** de toda chamada gravada, em es-CO,
     antes de qualquer dado da dívida: identificação do conjunto/
     administradora, que é assistente automatizado (se for), finalidade,
     gravação e alternativa. Ex.: «Hola, le llamo de la administración de
     {conjunto}. Soy un asistente automatizado. Esta llamada puede grabarse
     para registrar lo que acordemos y cuidar la calidad del servicio. Si
     prefiere, puede atenderle una persona o seguimos por la app. ¿Está de
     acuerdo en continuar?» Sem aceite → não grava; oferece humano sem
     gravação quando viável, app/email, ou encerra sem consequência.
  2. **Nota de voz no WhatsApp** já nasce gravada pela natureza do canal; o
     opt-in de voz informa que notas são transcritas e guardadas no caso, e
     a pessoa pode pedir atendimento só por texto/humano.
  3. **Registro de cada contato** (enviado, bloqueado, atendido, não
     atendido, opt-out): canal, número/identidade, template/roteiro
     versionado, consentimentos vigentes, resultado, duração, hash do áudio,
     transcrição, quem/o que decidiu. Contato fora de janela/cadência é
     impossível de gravar como `sent` (invariante da jornada 02) — o policy
     engine determinístico decide, nunca o LLM.
  4. **Retenção (decisão de produto, validar no gate jurídico):** prova de
     autorização/opt-in enquanto durar a relação + prazo de prescrição
     aplicável ao caso; áudio bruto da chamada pelo menor prazo que sustente
     contestação do acordado (proposta: **24 meses** da chamada ou até o
     encerramento do caso/acordo + 12 meses, o que for maior), depois
     supressão do áudio mantendo metadados e resumo do acordado; transcrição
     segue o mesmo prazo do áudio; nota de voz do WhatsApp idem. Acesso por
     papel (administradora do próprio conjunto; consejo só agregado; portería
     nada; advogado só caso com engagement), criptografia em repouso,
     trilha de acesso, exportação ao titular nos prazos da Ley 1581.
     **[Prazos são proposta de desenho, não exigência legal verificada.]**
  5. **Robocall/discagem automática:** nenhuma norma consultada autoriza
     discagem preditiva/em massa para cobrança, e a Ley 2300 (canal
     autorizado, horário, frequência, terceiros) + termos do WhatsApp
     (auto-dialing) a inviabilizam no desenho. Chamada do agente é
     **1:1, agendada ou dentro da cadência, para número autorizado, com
     caller ID real** — nunca campanha, nunca número rotativo, nunca
     mensagem pré-gravada disparada a lista (voice broadcast fica proibido
     como toque de cobrança).

### 4.4 Ley 675 e fronteiras do canal

- A obrigação é da unidade/proprietário (art. 29 solidariedade; art. 30 juros
  com teto; art. 48 certificação da dívida como título) — o canal de voz não
  cria obrigação nova, não altera valor e não substitui notificação formal
  quando a lei/RPH exigir carta/certificação. WhatsApp/chamada **não iniciam
  prazo legal** nem provam identidade sozinhos (jornada 02).
- D20 na voz: o agente pode enviar link autenticado para pagar **ao
  condomínio** no app; nunca pede pagamento por fora, nunca coleta dado de
  cartão na chamada/nota, nunca direciona a terceiro (advogado, inquilino,
  proprietário) pelo app.

---

## 5. Disponibilidade, preferência e fallback por devedor

### 5.1 Modelo de preferência (por pessoa/unidade, não por campanha)

Campos mínimos, todos revogáveis e com prova (quem, quando, canal, texto
aceito):

- `canais_autorizados[]`: app, email, whatsapp_texto, whatsapp_voz (PTT),
  llamada_telefonica, sms_alerta, carta — autorização separada por canal e
  finalidade (cobrança), conforme Ley 2300 art. 2.
- `canal_preferido`, `horario_preferido` (dentro da janela do produto;
  horário fora da lei só pelo instrumento do art. 3 parágrafo, registrado à
  parte), `idioma`/acessibilidade (texto grande, só texto, só voz, Libras/
  intérprete via humano quando aplicável **[desenho]**).
- `voz`: aceita nota de voz? aceita chamada do agente? só humano? gravação
  aceita? callback agendado (data/hora escolhidos pela pessoa)?
- `discrecion`: assunto de email neutro, não deixar recado de voz com
  detalhe, não falar com terceiros — padrão é sempre discreto; a pessoa só
  pode apertar, nunca afrouxar o piso legal.
- Estados que pausam/desviam (jornada 02): promessa, acordo em dia, disputa,
  hardship, jurídico — valem para todos os canais, inclusive voz.

### 5.2 Disponibilidade e cadência por estágio (E0–E8)

Mantém-se a cadência da jornada 02 §3–4; voz entra assim:

| Estágio | Texto/PTT WhatsApp opt-in | Chamada síncrona (SIP) | Email/app | Carta |
|---|---|---|---|---|
| E0 Prevención | Lembrete D-5/D-1; PTT só se voz autorizada e preferida | Não | Primário | Não |
| E1 Vencimiento | 1 toque se não pago | Não | Primário | Não |
| E2 Mora temprana | Conversa assíncrona; agente responde PTT/texto | Só a pedido da pessoa (callback) | Formal/leve | Não |
| E3 Mora media | Continua se autorizado | **Sim**: humano nomeado ou agente com transferência, dentro da cadência; agendar quando possível | Proposta formal | Não |
| E4 Mora tardía | Só se autorizado e sem virar rajada | Humano; revisão de caso | Notificação formal | Registrada D+110 |
| E5 Prejurídico | 1 lembrete no prazo, se autorizado | Humano/administrador | Cópia formal | Assinada (gate G-MOR) |
| E6 Jurídico | Zero persuasivo | Só advogado pelo processo | Registro de marcos | Processo |
| E7 Acuerdo | Lembrete de parcela D-3/D-1/D | Só a pedido ou quebra com graça | Progresso/recibo | Não |
| E8 Castigo | Zero contato de cobrança | Zero | Interno | Não |

Regras duras de voz síncrona: máx. **1 tentativa de chamada/dia e 1 chamada
conectada/semana** por unidade dentro do teto geral (1 contato/dia,
2/semana, 72h entre persuasivos, trava 1 canal/7 dias após contato direto);
janela seg–sex 8–18h (sábado só callback pedido pela pessoa); duração-alvo
≤5 min de agente, humano sem pressa; sem promessa extraída sob pressão —
oferecer registrar depois no app; transferência para humano sempre
oferecida e alcançável no horário publicado.

### 5.3 Fallback (falha de canal nunca vira perseguição)

1. Preferência declarada → app → email → WhatsApp opt-in → chamada SIP (E3+/
   pedido) → carta (E4+), sempre dentro de janela/cadência/opt-in.
2. WhatsApp banido/restrito ou número inválido: pausa o canal, avisa a
   administradora, segue por app/email; **não** migra a conversa para outro
   número não autorizado nem para número pessoal de funcionário.
3. Chamada não atendida/caixa postal: **não deixar recado com dívida** (caixa
   postal pode ser ouvida por terceiro); no máximo, se a pessoa autorizou
   recado, identificação neutra + callback. Conta como tentativa no log/teto.
4. Quem atende não é o devedor: não revelar motivo/saldo; pedir para a pessoa
   autorizada entrar em contato pelos canais oficiais e encerrar. Nunca
   deixar recado de cobrança com terceiro (Ley 2300 art. 4).
5. Canal falhou 2× (bounce, opt-out, número errado): marca
   `contacto_desactualizado`, pede atualização por canal legítimo (app,
   carta ao endereço registrado) — nunca via vizinho/família/portería.
6. Pessoa pede humano / só texto / parar: efeito imediato, confirmação pelo
   canal que ela escolheu, sem perda de direitos nem piora de tratamento.

### 5.4 Identidade e segurança na conversa de voz

- Antes de saldo/acordo: verificação proporcional (ex.: confirmar dado que só
  o titular sabe + link/código no app/email registrado). Sem verificação, só
  informação geral e caminho para o app. Nunca pedir senha, código bancário
  ou dado de cartão.
- Agente se identifica como automatizado na abertura de chamada e na
  primeira nota da conversa; nome do agente é do serviço («asistente de
  {conjunto}»), nunca nome de pessoa real nem voz clonada de funcionário/
  administrador. Voz sintética genérica es-CO, sem imitar humano específico.
- Todo acordo/promessa fechado em voz gera resumo escrito imediato no
  app/email para a pessoa confirmar; silêncio não confirma nada (jornada 02).

---

## 6. Números crus (consolidado)

- Baileys PTT/texto/presença: suportado; presença expira ~10 s; custo de
  conectividade ~0 marginal; TTS/STT **[não verificado]**.
- Baileys VoIP: existe desde **7.2.0 (dez/2026)** via `baileys-voip`
  (Node ≥20, `node-datachannel`, FFmpeg, PCM 16 kHz); mantenedores: novo,
  "rough edges". Uso em cobrança real: **0** neste desenho.
- WhatsApp Calling oficial: inbound US$ 0 (perna Meta); outbound +57
  ≈**US$ 0,0111/min** (divergência US$ 0,0117 em uma fonte), pulsos de 6 s,
  faixa 0–50.000 min/mês, rate card 2026-10-01; elegibilidade inclui limite
  ≥**2.000** destinatários/dia; permissão temporária **7 dias**, pedidos
  **1/24h e 2/7 dias**, máx. **100** chamadas conectadas/24h por par;
  quality-based CO/MX com tiers **1.000/15.000/ilimitado** tentativas/24h.
- SIP CO: **COP 28/min** (Fonoplus pré-pago, por segundo), **COP 30/40/50
  por min** (VoipRed planos 10k/5k/2k min), DID CO ~**COP 50.000/mês** por
  canal de entrada (Fonoplus).
- Twilio SIP → CO móvel **US$ 0,0337/min**, fixo US$ 0,0660/min; número local
  CO **US$ 17,50/mês** (Programmable Voice). Vonage CO: **[não verificado]**
  (só "a partir de US$ 0,01446/min" global).
- Ley 2300: seg–sex **7–19h**, sáb **8–15h**, domingo/feriado **proibido**;
  após contato direto **1×/dia, 1 canal/semana**. Produto: **8–18h**, sáb
  9–13h restrito, **1/dia, 2/semana, 72h** entre persuasivos.
- Ley 1581: consulta **10 dias úteis** (+5), reclamo **15** (+8); multa SIC
  até **2.000 SMMLV**. Código Penal art. 192: **16–54 meses** (32–72 com
  revelação/uso) para interceptar comunicação dirigida a outra pessoa.
- Exemplo de custo de conectividade (só telefonia, sem TTS/STT/LLM/humano):
  1.000 chamadas conectadas de 3 min = 3.000 min → SIP CO ≈ **COP 84.000–
  150.000** (28–50/min); Twilio SIP móvel ≈ **US$ 101,10**; WhatsApp Calling
  oficial ≈ **US$ 33,30** + permissões/provedor. Aritmética sobre os preços
  citados; não é cotação.

## 7. Lacunas e próximos passos

1. Gate jurídico CO (G-MOR): aplicabilidade da Ley 2300 à cuota PH, gravação/
   retenção, RNE para cobrança, e roteiro sem pergunta de motivo (art. 7).
2. Spike SIP com DID identificado + agente TTS es-CO medindo latência,
   barge-in, transferência e qualidade de STT em nota de voz real
   consentida; spike Baileys VoIP só laboratório/número descartável.
3. Custos TTS/STT/LLM por minuto/nota **[não verificado]** e preço SMS/carta
   CO, para fechar custo total por conversa.
4. Decisão do Julio: manter D6 também para voz (recomendado agora) ou abrir
   exceção futura para WhatsApp Calling oficial com desenho multi-tenant.
5. Atualizar jornada 02: T-08 sem «qué pasó», lint com art. 7, opt-in de voz
   separado, e esta tabela de canais como referência de E0–E8.

## Fontes

- Baileys README (presença, rejectCall): https://github.com/whiskeysockets/baileys/blob/HEAD/README.md
- Baileys 7.2.0 / `baileys-voip`: https://baileys.wiki/release-notes/v7-2-0 · https://baileys.wiki/calls/overview
- PTT payload (ecossistema): https://github.com/novaxmd/novaxmd-baileys/blob/HEAD/README.md · https://baileys-ex.hexdocs.pm/media.html
- Avaliação prévia de chamadas no Baileys: https://github.com/patrikmojzis/panda-agent/blob/HEAD/docs/plans/2026-08-31-whatsapp-live-voice-calling.md
- Ban/automação WhatsApp: https://inboxapp.com/blog/whatsapp-ban · https://www.assistro.co/blogs/whatsapp-automation-ban-risk/ · https://mesej.io/guides/unofficial-whatsapp-api-risk/
- WhatsApp Calling API: https://learn.rasayel.io/en/blog/whatsapp-voice-calls/ · https://www.infobip.com/blog/whatsapp-business-calling-api-guide · https://resources.synthesys.app/resources/articles/colombia-whatsapp-calling-api-vs-ai-phone-2026 · https://www.unecast.com/whatsapp-calling-api-pricing · https://bird.com/docs/guides/whatsapp/calling · https://blog.getmanifest.ai/whatsapp-business-api-updates-2026/
- Telefonia: https://www.twilio.com/en-us/sip-trunking/pricing/co · https://www.twilio.com/en-us/voice/pricing/co · https://voipred.com/troncal-sip-y-minutos-voip-colombia/ · https://www.fonoplus.com/Tienda/es/did-sip-trunks/49-minutos-voip-para-llamada-celular.html · https://staging-new-www.vonage.com/communications-apis/pricing/
- Ley 2300/2023 (primária): http://www.secretariasenado.gov.co/senado/basedoc/ley_2300_2023.html · https://normograma.mintic.gov.co/mintic/compilacion/docs/ley_2300_2023.htm
- RNE/CRC: https://www.infobae.com/colombia/2026/09/20/ministerio-de-tecnologias-revela-como-los-colombianos-pueden-ponerle-freno-a-las-llamadas-de-bancos-y-operadores-celulares/ · https://www.lafm.com.co/sociedad/como-dejar-recibir-llamadas-spam-operadores-mintic-explica-411468
- Ley 1581: https://synthara.com.co/blog/habeas-data-chatbot-whatsapp-colombia · https://rulex.org/blog/habeas-data-ley-1581-colombia-2026-guia-empresas · https://datapacts.com/es/law/colombia/
- Gravação/interceptação: https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/ley_0599_2000_pr007.htm · https://estudiopenal.com/es-delito-grabar-a-otra-persona-sin-consentimiento-en-colombia · https://www.recordinglaw.com/es/world-laws/world-recording-laws/colombia-recording-laws/ · alegação não verificada citada: https://www.kleva.co/post/grabacion-llamadas-cobranza-requisitos-legales-latam/

— **Security C + Integrations/API C**
