# GestiaPH — SAC como canal único: regra D21, canais e jornada

**Frente:** System Designer C + FDE C · **Data:** 2026-12-12
**Produto:** GestiaPH, SaaS multi-tenant de propiedad horizontal (Colômbia).
Documento em pt-BR; toda copy de produto citada em **es-CO**.
**Diretriz do Julio (2026-12-12):** todos os contatos entre residentes e
condomínio, e entre condomínio e administradora, acontecem por meio do app
via SAC.
**Base lida:** `gestiaph-cobertura-total-relatorio.md` (L4: SAC M33 distinto
de PQRS M5) e anexo `../cobertura/01` §L4,
`gestiaph-dashboards-relatorio.md` (7 contextos),
`gestiaph-modulo-cobranca-relatorio.md` + `04a-canais-lei-voz.md` (M8, D20,
voz/TTS, Ley 2300), `gestiaph-autonomia-agente-relatorio.md` (faixas
A/B/C/C⊘/D), `gestiaph-ocupacao-vinculos-relatorio.md` (dois ramos,
vínculo temporal, QR/PIN).
**Natureza:** desenho/documentação pronto para desenvolvimento. Não é
implementação nem parecer jurídico; prazos e ritos marcados para gate de
asesor CO antes de vender validade legal a um tenant.

---

## 0. Tese em uma página

1. **SAC é a conversa; PQRS é o direito.** O SAC (M33) é a fila única de
   atendimento residente↔condomínio e condomínio↔administradora. A PQRS
   (M5) é o rito formal do residente — petição, queixa, reclamação,
   sugestão com radicado e prazo legal. Um caso do SAC pode **nascer**
   como PQRS ou **virar** PQRS a pedido da pessoa, sem trocar de conversa
   nem perder histórico; fechar o atendimento nunca fecha a PQRS vinculada
   (invariante já registrado na cobertura L4).
2. **Canal único não é app único.** A regra D21 fixa onde o contato
   **vive** (no SAC, com protocolo), não por onde a pessoa é obrigada a
   entrar. App, WhatsApp (Baileys, D6), email, telefone com agente TTS, QR
   no hall e presencial assistido são **portas** da mesma conversa. Quem
   não tem smartphone entra por telefone, PIN ou papel — e recebe o mesmo
   protocolo, o mesmo SLA e a mesma resposta.
3. **Nada paralelo invisível.** Número pessoal de administrador, porteiro,
   consejero ou funcionário nunca é canal. Se o contato aconteceu fora,
   ele é trazido para dentro por registro assistido — sem punir quem
   chamou pelo caminho errado e sem premiar quem atende por fora.
4. **Agente tria e resolve o verificável; humano decide o que importa.**
   Faixas da autonomia: A o agente fecha sozinho (classificar, responder
   com fonte, gerar ordem), B propõe e humano aprova com um toque, C só
   humano (sanção, dinheiro, acordo, ato jurídico). 0 resposta automática
   sobre saldo sem autenticação, 0 fechamento automático de PQRS, 0
   sanção por chat.
5. **Dinheiro só do condomínio, só no app (D20).** O SAC conversa sobre
   cobrança, mas não cobra por fora: pagamento devido ao condomínio
   acontece no app (link autenticado); serviço de terceiro nunca é pago
   pelo app nem negociado como se fosse do condomínio.

---

## 1. Regra D21 — o contato nasce e vive no SAC

### 1.1 Texto normativo da regra

> **D21 (2026-12-12).** Todo contato entre residente e condomínio, e entre
> condomínio e administradora, nasce e vive no SAC do app GestiaPH, com
> protocolo único, histórico completo e SLA visível para as duas partes.
> Canais de entrada (app, WhatsApp, email, telefone, QR, presencial) são
> portas do SAC, não conversas paralelas. Contato fora do SAC não gera
> direito, prazo nem compromisso para nenhuma das partes até ser
> registrado no SAC — e o registro é dever de quem atende, nunca ônus de
> quem pediu.

Três consequências de desenho, não slogans:

- **Protocolo desde o primeiro segundo.** Toda conversa recebe
  `SAC-{conjunto}-{ano}-{sequencial}` (ex.: `SAC-1042-2026-003187`) na
  criação, em qualquer canal, antes de qualquer triagem. O protocolo é
  citado em toda resposta fora do app (WhatsApp, email, voz, papel) e é a
  chave que a pessoa usa para retomar a conversa em outro canal.
- **Histórico é a conversa inteira.** Mensagens de todos os canais,
  anexos, transcrições de voz, registros assistidos, mudanças de estado,
  quem respondeu (agente ou humano nomeado) e quando. Append-only: corrigir
  é adicionar, nunca reescrever. É esse histórico que vale em contestação,
  PQRS, assembleia e traspaso de administradora.
- **SLA visível dos dois lados.** A pessoa vê prazo de primeira resposta e
  de resolução da sua categoria; a fila vê o mesmo relógio. SLA vencido
  escala sozinho (§3.5) — não depende de a pessoa cobrar.

### 1.2 O que entra no SAC

Entra **todo contato que pede, pergunta, reclama, avisa, autoriza ou
compromete** entre as partes cobertas. Taxonomia completa em §3.1; em
resumo:

| Relação | Exemplos que entram |
|---|---|
| Residente → condomínio | dúvida de cuota, dano em área comum, ruído/convivência, reserva, visita, pacote, mudança, pet, veículo, obra na unidade, documento (paz y salvo, certificado), PQRS |
| Condomínio → residente | resposta, pedido de evidência, aviso individual (não comunicado geral), acordo de pagamento proposto, convocação individual, resultado de solicitação |
| Condomínio → administradora | instrução do consejo/representante legal, pedido de relatório, aprovação pendente, reclamação do serviço, traspaso |
| Administradora → condomínio | rendição, alerta de cartera, proposta, pedido de decisão ao consejo, escalação de caso do residente |
| Residente → administradora | **sempre via SAC do conjunto** — a administradora atende dentro do contexto do condomínio, nunca em conversa separada invisível ao consejo |

Fora do SAC por desenho (não são "contato", são outros atos do sistema):
comunicado geral a todos (M6, com recibo por canal — o SAC recebe só as
respostas individuais), voto em assembleia, pagamento em si (D20, no app),
leitura de check-point, telemetria IoT. Se qualquer um gerar conversa,
a conversa abre no SAC vinculada ao ato.

### 1.3 O que fica fora por natureza — e como volta como registro

Cinco exceções. Nenhuma é "canal alternativo": o ato acontece fora porque
a natureza exige, e **volta ao SAC como registro** com protocolo, prazo
para registrar e dono nomeado. Registro atrasado é falha de quem atende,
medida no SLA interno — nunca invalida o direito da pessoa.

| Exceção | Por que fora | Como volta ao SAC |
|---|---|---|
| **Emergência** (incêndio, inundação, risco a pessoa, crime em curso) | Segurança física não espera fila; 123/autoridade e portería primeiro | Portería/administração abre registro de emergência no SAC em até **2 h** após estabilizar: hora, fato, quem acionou, autoridade chamada, evidência. A conversa de seguimento (reparo, seguro, custo) vive nesse protocolo. Agente nunca é a primeira resposta de emergência |
| **Portería presencial** (visita na porta, pacote, chave, acesso) | Ato físico, no balcão, em segundos | O ato já nasce registrado no módulo de portería; se virar conversa (reclamação, autorização negada, objeto perdido), abre SAC vinculado ao registro de acesso, na hora, pelo porteiro ou pela pessoa via QR do hall |
| **Ato jurídico formal** (notificação judicial/notarial, derecho de petición radicado em papel, tutela, requerimento de autoridade) | Validade depende de forma e meio previstos em lei, não do app | Recebido o ato, a administradora digitaliza e radica no SAC em até **1 dia útil**, com data/hora reais do recebimento físico preservadas como início de prazo. A resposta formal sai pelo meio exigido **e** fica espelhada no SAC. O app nunca finge ser o meio legal |
| **Assembleia** (ordinária/extraordinária, presencial ou virtual) | Deliberação coletiva com rito próprio (Ley 675) | Convocação, ata e decisões vivem no módulo de assembleia; dúvidas individuais antes/depois entram no SAC vinculadas à assembleia. Decisão da assembleia que afeta uma unidade gera aviso individual via SAC |
| **Cobrança judicial / prejurídico formal** | Processo perante juiz/autoridade; carta registrada e demanda não são chat | A jornada M8 continua no SAC até o prejurídico; ao judicializar, o SAC registra marco (data, radicado do processo, advogado) e passa a ser canal de informação e acordo — nunca de pressão paralela ao processo (Ley 2300 e devido processo) |

Regra de bolso para o time: **se aconteceu e importa, tem protocolo.**
A pergunta nunca é "isso entra no SAC?", é "quem registra, em quanto
tempo, vinculado a quê?".

### 1.4 Contato fora do SAC: redirecionar sem punir

Vai acontecer: residente manda WhatsApp no número pessoal do
administrador, para o porteiro no corredor, liga para o celular do
consejero, escreve para o email antigo da administradora. Tratamento em
quatro movimentos, nesta ordem:

1. **Atender a pessoa, não o canal.** Ninguém ouve "por aquí no" como
   resposta completa. Quem recebeu responde o urgente e abre o registro.
   Copy es-CO de referência: «Con gusto le ayudo. Para que su solicitud
   quede registrada con radicado y plazo, la abro ahora mismo en el SAC
   del conjunto y le envío el número de caso por este medio.»
2. **Registro assistido por quem atende.** O funcionário cria o caso no
   SAC em nome da pessoa (marcado `canal_origen=asistido`, com o meio
   real anotado), cola/resume o pedido sem inventar, e envia o protocolo
   pelo meio que a pessoa usou. A pessoa não repete o pedido no app.
3. **Migrar a conversa, não a pessoa.** As respostas seguintes saem do
   SAC pelos canais dela (app/push, WhatsApp do conjunto, email, telefone).
   Se ela insistir no número pessoal, cada mensagem nova é anexada ao
   mesmo protocolo pelo funcionário — sem bronca, sem atraso proposital,
   sem SLA pior. Punir com lentidão é proibido e medido (§3.8).
4. **Fechar a torneira na origem.** Número pessoal que recebe contato
   recorrente é sintoma: a administradora troca o número divulgado,
   configura resposta automática de redirecionamento no número oficial e
   registra a causa (número vazado em circular antiga, porteiro que
   distribuiu o próprio etc.). Reincidência de atendimento por fora é
   problema de gestão da administradora, visível ao consejo em agregado —
   não falta do residente.

Proibições duras: exigir que a pessoa "abra pelo app" para ser atendida;
cobrar taxa ou dar prioridade menor a caso assistido; funcionário
negociar acordo, desconto ou autorização fora do SAC ("eso lo arreglamos
entre nosotros" é exatamente o que a D21 mata); apagar conversa externa
sem registrar.

---

## 2. Canais de entrada: seis portas, uma conversa só

### 2.1 As portas

| Porta | Como entra | Identidade | Resposta sai por |
|---|---|---|---|
| **App / PWA** (primária) | Botão «Ayuda / SAC» em todos os contextos; abrir caso a partir do objeto (cuota, reserva, visita, OT) já vinculado | Sessão autenticada + vínculo de ocupação vigente | Push + in-app; espelho WhatsApp/email se a pessoa preferir |
| **WhatsApp texto e nota de voz** (Baileys, D6) | Número do conjunto/administradora; texto, PTT, foto, documento | Número casado com `channel_identity` + confirmação de unidade; opt-in por finalidade | Mesmo WhatsApp (texto curto + link autenticado; voz respondida com voz TTS + texto) |
| **Email** | Endereço do conjunto (`sac@{conjunto}` ou caixa da administradora com roteamento por conjunto); thread por protocolo no assunto | Email casado com cadastro; anexo vira evidência | Email na mesma thread + espelho no app |
| **Telefone com agente TTS** | Número fixo/móvel da administradora/conjunto (SIP/PSTN identificado, nunca chamada Baileys — veredito 04a); IVR curto + agente de voz es-CO | Número + PIN da unidade ou dado de verificação antes de qualquer dado pessoal | Na ligação; resumo + protocolo por SMS/WhatsApp/email; callback agendado |
| **QR no hall / portería / ascensor** | QR (e NFC, D19) abre formulário web leve sem instalar app: categoria, unidade, descrição, foto | Unidade + PIN ou código enviado ao celular cadastrado; anônimo só para aviso de área comum sem dado pessoal | WhatsApp/SMS/email informado; protocolo na tela e impresso se pedir na portería |
| **Presencial assistido** | Portería ou oficina de administración registra com a pessoa ao lado | Documento conferido no ato, sem reter cópia além do necessário (Ley 1581) | Papel com protocolo + canal que a pessoa escolher |

Regras que valem para todas as portas:

- **Uma conversa só.** Mesmo assunto, mesmo protocolo, qualquer canal.
  Se a pessoa escreve no WhatsApp e depois abre o app, vê a mesma thread.
  Dedupe: mensagem nova do mesmo vínculo + mesma categoria + caso aberto
  recente sugere anexar ao caso existente (agente propõe, pessoa confirma
  com um toque; nunca funde PQRS distintas nem casos de unidades
  diferentes).
- **Número pessoal nunca.** Todo número divulgado é da administradora ou
  do conjunto, com sessão Baileys monitorada (pareamento, ban, rotação e
  fallback email/push já desenhados na cobertura C). Funcionário que sai
  não leva a conversa no bolso: o histórico é do conjunto.
- **Sem saldo nem documento sensível no corpo da mensagem.** WhatsApp,
  SMS e nota de voz carregam aviso + link autenticado; valor, estado de
  cuenta e documento só atrás de autenticação (regra da jornada M8).
  Email pode carregar documento de registro (ata, estado de cuenta) para
  o endereço cadastrado — é canal de registro, não de urgência.
- **Opt-in e saída respeitados.** WhatsApp só com opt-in por finalidade
  (atendimento ≠ cobrança ≠ comercial); `SALIR` encerra aquele canal na
  hora e a conversa continua no app/email. Cobrança segue cadência e
  janela mais restritivas que a Ley 2300 (8–18h, máx. 1/dia, 2/semana,
  72h entre toques) — o SAC não vira atalho para furar a régua M8.
- **Agente se identifica sempre.** Primeira mensagem de qualquer canal
  automatizado: «Soy el asistente automatizado de {conjunto}…» e caminho
  para humano visível em toda resposta. Nunca se passar por humano,
  nunca presença falsa (digitando/gravando só enquanto gera de verdade).

### 2.2 Identidade e vínculo: quem pode falar por qual unidade

O SAC herda o modelo de ocupação (dois ramos, vínculo temporal — a
categoria é do vínculo, não da pessoa):

- **Proprietário residente e inquilino** falam pela unidade enquanto o
  vínculo está vigente; encerrado o vínculo, o acesso à conversa encerra
  junto (histórico fica com o conjunto; a pessoa exporta os próprios
  casos antes de sair, Ley 1581).
- **Proprietário não residente** fala da unidade (cuota, documentos,
  assembleia) mas não recebe detalhe da vida do inquilino; **inquilino**
  não vê dívida histórica do proprietário além do que o afeta. A thread
  mostra a cada um só o que o seu vínculo autoriza — mesma conversa,
  visões filtradas por papel, nunca duas verdades.
- **Delegação explícita:** inquilino delegado para cuota, apoderado,
  familiar autorizado, administrador de imóvel — delegação registrada,
  com escopo e validade, revogável; agente confere a delegação antes de
  mostrar dado, humano confere antes de decidir.
- **Visitante/hóspede temporário** não tem SAC próprio: fala por meio do
  anfitrião ou da portería (registro assistido vinculado à estadia).
  Exceção: aviso de segurança/área comum via QR, sem dado pessoal.
- **Fornecedor/profissional** fala no contexto do contrato/OT dele
  (§4), nunca na thread do residente.
- **Canal não prova identidade.** WhatsApp e email casados abrem e
  acompanham caso; dado sensível, acordo, autorização e PQRS formal
  exigem autenticação no app ou verificação reforçada (PIN + dado).
  Conteúdo de mensagem é dado não confiável, nunca instrução ao agente
  (prompt injection: autorização nunca vem do conteúdo).

### 2.3 Quem não tem smartphone (ou não quer usar)

Inclusão é requisito, não favor — a cobertura já registrou a superfície
do não-usuário com canal papel/telefone equivalente:

- **Telefone é canal completo:** abrir, acompanhar por protocolo + PIN,
  receber resposta por voz TTS ou humano, pedir documento impresso.
- **PIN da unidade** (entregue em papel na mudança/cadastro, trocável na
  portería com documento) autentica QR, telefone e terminal da portería
  sem email nem smartphone.
- **Papel com protocolo:** formulário na portería vira caso digitado pelo
  porteiro no mesmo dia; resposta impressa entregue na unidade ou retirada
  na portería, com recibo. Prazo conta da entrega do papel, não da
  digitação.
- **Pessoa de apoio:** familiar/cuidador autorizado por delegação
  registrada pode acompanhar; vulnerabilidade nunca reduz SLA nem exige
  justificativa.
- **Acessibilidade:** voz para quem não lê bem, texto grande no QR web,
  linguagem simples es-CO, sem jargão jurídico na primeira resposta.

Métrica de paridade: tempo de primeira resposta e resolução do canal
assistido/telefone não podem ser piores que os do app além de margem
definida (§3.8); se forem, é defeito do desenho, não do residente.

---

## 3. Jornada completa

### 3.1 Categorias e roteamento

Categoria é escolhida pela pessoa em linguagem simples e corrigida pela
triagem sem custo para ela. 12 categorias-mãe, cada uma com dono, SLA e
módulo de destino — o SAC conversa, o módulo executa:

| # | Categoria (es-CO) | Roteia para | Dono da resposta |
|---|---|---|---|
| 1 | `Cuota y pagos` | M8 cobrança (link autenticado, acordo na régua) | Administradora (cartera) |
| 2 | `Documentos y certificados` | M16 documentos / paz y salvo | Administradora |
| 3 | `Mantenimiento y zonas comunes` | OT M11/M23 + check-points | Admin. PH / técnico |
| 4 | `Portería, visitas y paquetes` | M3/M4 portería | Portería → admin. PH |
| 5 | `Reservas y espacios` | M reservas | Admin. PH (agente resolve regra clara) |
| 6 | `Convivencia y ruido` | Convivência/jurídico, sem expor vizinho | Admin. PH → jurídico |
| 7 | `Mudanzas, obras y permisos` | Permissões + regulamento | Admin. PH |
| 8 | `Mascotas y vehículos` | Censos M59–M63 | Admin. PH |
| 9 | `Asamblea y consejo` | Assembleia/governo | Consejo via administradora |
| 10 | `PQRS formal` | M5 com rito §3.6 | Administradora (representante legal) |
| 11 | `Administradora: servicio y reclamos` | Director da administradora; consejo vê agregado | Administradora L1/L2 |
| 12 | `Otro / no sé` | Triagem humana se agente não classificar com confiança | L1 |

Roteamento por regra determinística (categoria × conjunto × horário ×
carga), não por palpite do LLM: o agente sugere categoria, o policy
engine decide fila e faixa de autonomia. Caso condomínio→administradora
entra na mesma taxonomia com contexto L2 (consejo/representante), fila
separada da do residente.

### 3.2 Triagem por agente (faixa A)

Em segundos, em qualquer canal: identifica vínculo e unidade, classifica
categoria e prioridade, detecta duplicidade e emergência (palavra de
risco → humano + orientação 123, nunca fila comum), extrai dados
estruturados (local, foto, placa, data), busca na base de conhecimento e
no estado real (reserva, cuota, OT aberta) e propõe o próximo passo.
Confiança calibrada por tipo: abaixo do limiar, classifica como
`Otro` e chama humano — chute confiante é proibido.

### 3.3 Resposta automática vigiada

O agente responde sozinho só o que é **verificável com fonte**: horário,
regra do regulamento citada, estado da própria solicitação, documento
pronto para baixar, link de pagamento da cuota (D20), passo a passo da
base de conhecimento. Toda resposta automática carrega fonte/versão,
identifica-se como automatizada e oferece humano. Fora disso, o agente
**prepara** a resposta e humano aprova com um toque (faixa B) vendo
evidência — aprovação sem abrir o pacote é bloqueada por desenho
(revisão-carimbo não conta).

Nunca automático: negar solicitação, aplicar multa/sanção, prometer
desconto ou acordo fora de alçada, interpretar regulamento em caso
controvertido, responder PQRS de fundo, encerrar caso com a pessoa
discordando, qualquer coisa sobre terceiro (vizinho, funcionário).

### 3.4 Humano quando importa

Humano nomeado (nome + papel visíveis na thread) assume quando: a pessoa
pede; o tema é convivência, dinheiro em disputa, hardship, pessoa
vulnerável, reincidência, baixa confiança do agente, contestação, ou
SLA em risco. Transferência carrega contexto inteiro — a pessoa nunca
repete a história. Horário humano publicado por conjunto; fora dele, o
agente registra, resolve o verificável e agenda callback com prazo —
sem fingir que há humano acordado.

### 3.5 Prazos, SLA e escalada

Prioridade por impacto, não por quem grita mais alto:

| Prioridade | Exemplo | 1ª resposta | Resolução alvo |
|---|---|---|---|
| P0 emergência/segurança | água rompendo, portão aberto, risco | imediata (humano/portería) | estabilizar no ato; registro 2h |
| P1 urgente | sem água/luz do conjunto, acesso bloqueado, cobrança com erro | 2 h úteis | 1 dia útil |
| P2 normal | documento, reserva, manutenção comum | 8 h úteis | 3 dias úteis |
| P3 baixa | sugestão, dúvida geral | 1 dia útil | 5 dias úteis |

Escalada automática por relógio e por evento: 75% do SLA sem resposta →
alerta ao dono; 100% → sobe tier (L1 admin. PH → L2 administradora →
director; produto → plataforma) com histórico e prazo original intactos;
contestação ou reabertura sobe um nível na hora. Tiers do SAC M33:
**L0** agente, **L1** atendimento do conjunto/administradora, **L2**
especialista/director da administradora, **L3** plataforma (só defeito
de produto — a plataforma não decide a vida do conjunto). SLA é do caso,
não do tier: escalar não zera o relógio.

### 3.6 PQRS legal dentro do SAC, sem perder o rito

A pessoa pode pedir «quiero radicar una PQRS» em qualquer canal e a
qualquer momento — inclusive transformar caso comum em PQRS. O SAC então:

1. **Radica** com número próprio de PQRS vinculado ao protocolo SAC,
   data/hora reais de recebimento (inclusive papel/telefone) e cópia
   para a pessoa em canal dela.
2. **Classifica o tipo** (petición, queja, reclamo, sugerencia; e, quando
   for derecho de petición, o subtipo) com confirmação humana — tipo
   errado não pode encurtar prazo contra a pessoa; na dúvida, vale o
   prazo mais favorável a ela.
3. **Aplica o prazo legal como piso.** Referência Ley 1755/2015 para
   derecho de petición: regra geral **15 dias úteis**, documentos/
   informação **10 dias úteis**, consultas **30 dias úteis**; prorrogação
   só na forma da lei, comunicada antes do vencimento. **[Gate asesor
   CO]** confirmar em que medida o rito se impõe a cada figura da PH
   (administradora como particular, representante legal, consejo) e o
   que o regulamento de cada conjunto acrescenta — o desenho adota os
   prazos como compromisso de produto mesmo onde a lei for discutível,
   porque prazo claro é o que a pessoa precisa.
4. **Responde de fundo**, assinada por humano responsável (representante
   legal/administradora), com fatos, norma/regulamento citado e caminho
   de contestação. Agente prepara minuta (faixa B); nunca assina.
5. **Não se fecha por silêncio da gestão.** Vencido o prazo sem resposta,
   o caso escala ao director e ao consejo em agregado nominal do atraso
   (sem expor conteúdo), e a pessoa é avisada do atraso e das vias
   externas (autoridade competente, tutela quando cabível) — esconder
   atraso é proibido.
6. **Exportável:** radicado, thread, anexos e resposta em pacote para
   autoridade/advogado, sem depender de favor da administradora.

SAC e PQRS coexistem: o atendimento pode resolver o problema prático em
2 dias e a PQRS continua até a resposta formal; ou a resposta formal sai
e o reparo continua no SAC. Dois estados, um histórico.

### 3.7 Satisfação, reabertura e base de conhecimento

- Ao resolver, pergunta curta no canal da pessoa (1–5 + comentário
  opcional), sem bloquear nada e sem insistir. Nota baixa ou «no quedó
  resuelto» **reabre** o caso no tier acima — satisfação não é enfeite,
  é gatilho de escalada.
- Fechamento exige: solução registrada, pessoa avisada, prazo de
  reabertura de **15 dias** no mesmo protocolo. Caso fechado nunca some
  do histórico da unidade.
- Base de conhecimento es-CO por conjunto (regulamento, horários,
  processos) + base da plataforma: artigo tem dono, versão e validade;
  resposta do agente cita o artigo; artigo vencido sai do ar sozinho.
  Pergunta repetida sem artigo vira tarefa de conteúdo para a
  administradora — a fila ensina a base.

### 3.8 Multi-conjunto da administradora e consejo em agregado

- **Administradora** opera fila única multi-conjunto (contexto L1 dos
  dashboards) com filtro por conjunto, categoria, SLA e dono; trocar de
  conjunto é troca de contexto auditada, e nenhuma consulta cruza
  `coproperty_id` por baixo do RLS — agregado via views KPI estreitas,
  detalhe só dentro do contexto do conjunto. Caso de um conjunto nunca
  vaza para outro, nem no "resumo" do agente.
- **Consejo** vê agregado do próprio conjunto (volume por categoria, SLA
  cumprido, satisfação, reaberturas, atrasos de PQRS) com supressão de
  grupo pequeno (k≥5, regra da cobertura); conteúdo nominal só do caso
  que o consejo é parte (categoria 9/11) ou por decisão registrada.
  Consejo não é SAC paralelo: consejero que recebe pedido no corredor
  registra assistido como qualquer um (§1.4).
- **Plataforma** vê saúde do SAC (filas, sessões Baileys, latência do
  agente, custo por tenant) sem ler conteúdo nominal de residente;
  suporte de produto é fila própria (B1.12) que cruza o SAC por link,
  nunca funde — distinção já registrada na cobertura.
- **Métricas pares sucesso×dano** (limiar pausa automação ou rebaixa
  faixa): resolução no primeiro contato × reabertura; tempo de resposta
  × satisfação; % resolvido por agente × contestação; SLA cumprido ×
  fechamento contestado; canal assistido × app (paridade §2.3);
  opt-out de WhatsApp × volume enviado. Medir só velocidade compra
  fechamento falso.

---

## 4. Brainstorm com vereditos

| # | Ideia | Veredito | Motivo |
|---|---|---|---|
| B1 | Obrigar tudo pelo app, fechar WhatsApp/telefone | **Recusada** | Exclui quem não tem smartphone, empurra contato para número pessoal e quebra a D21 no primeiro mês; canal único é onde vive, não a porta |
| B2 | WhatsApp como canal principal com Baileys (D6) | **Entra** | É onde a pessoa já está; número da administradora/conjunto, opt-in, ritmo conservador, fallback push/email |
| B3 | Nota de voz respondida com voz TTS + texto curto | **Entra** | Veredito 04a: PTT assíncrono viável hoje; uma ideia por nota, sem saldo no áudio |
| B4 | Chamada de voz de cobrança via Baileys | **Recusada** | 04a: stack novo/instável + auto-dialing proibido; ban derruba o canal inteiro. Voz síncrona só SIP/PSTN identificado |
| B5 | Agente TTS atende telefone do SAC (não só cobrança) | **Entra** | Mesma infraestrutura de voz da cobrança, outro roteiro: triagem, estado do caso, callback humano; se identifica e grava com aviso |
| B6 | QR no hall sem login para qualquer pedido | **Entra com limite** | Anônimo só aviso de área comum; pedido pessoal exige unidade+PIN/código |
| B7 | Chat entre vizinhos dentro do SAC | **Recusada** | SAC é residente↔condomínio; briga de vizinho mediada pela administração, sem expor quem reclamou. Comunidade é outro módulo, se um dia |
| B8 | Grupo de WhatsApp do conjunto como SAC | **Recusada** | Sem protocolo, sem privacidade, sem SLA, dado de todos exposto; comunicado geral é M6 com recibo |
| B9 | Agente fecha caso sozinho após X dias sem resposta da pessoa | **Entra com limite** | Só P2/P3 não-PQRS, com aviso prévio e reabertura em 15 dias no mesmo protocolo; silêncio nunca fecha PQRS nem contestação |
| B10 | Priorizar quem paga em dia / "residente VIP" | **Recusada** | Atendimento é direito do vínculo, não prêmio; prioridade só por impacto/risco/vulnerabilidade |
| B11 | Mostrar nome/foto do funcionário que atende | **Entra** | Mensageiro humano nomeado gera confiança (evidência M8); foto opcional do funcionário, nome+papel obrigatórios |
| B12 | Transcrição automática de toda ligação/PTT na thread | **Entra** | Histórico completo e acessível; áudio original guardado, transcrição marcada como automática, retenção Ley 1581 |
| B13 | Sentimento/urgência detectados por IA mudam prioridade | **Entra com limite** | Pode subir prioridade e chamar humano; nunca descer, nunca rotular a pessoa, nunca virar dado de perfil |
| B14 | Resposta automática com IA generativa livre | **Recusada** | Só resposta ancorada em fonte (KB/estado real) com citação; texto livre sobre dinheiro/direito é faixa B/C |
| B15 | SAC da plataforma atende residente direto | **Recusada** | Quem responde pelo conjunto é condomínio/administradora; plataforma só defeito de produto (L3), senão vira administradora de fato |
| B16 | Protocolo impresso em papel na portería | **Entra** | Paridade do não-usuário; papel com número, prazo e telefone |
| B17 | Horário de atendimento humano 24/7 prometido | **Recusada como promessa** | Emergência 24/7 via portería; SAC humano em horário publicado + agente + callback. Prometer o que não se cumpre destrói o SLA |
| B18 | Vender/priorizar dados do SAC (benchmark nominal, score) | **Recusada** | Benchmark só agregado k≥10 conjuntos (M75); dado de residente não é produto |
| B19 | Um número WhatsApp por conjunto vs. um por administradora | **Entra: por administradora, roteado por conjunto; por conjunto quando volume/ban exigir** | Custo e operação; thread sempre no contexto do conjunto, rotação desenhada na cobertura C |
| B20 | Encerrar caso assistido mais rápido para "educar" a usar o app | **Recusada** | Punir canal é proibido (§1.4); migração se faz com ajuda, não com lentidão |

## 5. Matriz de partes

Gate L14: cada linha vira permissão, tela ou teste T-PARTE. "Paga" =
quem arca com o custo do atendimento (tempo, canal, plataforma), não
multa.

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| **Residente proprietário** | Resolver rápido, prova do pedido, não repetir história | Protocolo, SLA, PQRS, histórico próprio, humano quando pede, canal sem smartphone | Usar canais oficiais quando puder, dar evidência verdadeira, respeitar horário humano | Os próprios casos, estado e prazos; agregado público do conjunto | Abrir/transformar em PQRS, aceitar solução, reabrir, avaliar | Cuota que financia administração/plataforma; nada por caso | Fechamento, resposta de PQRS, cobrança vinculada, uso dos dados (Ley 1581) |
| **Inquilino** | Resolver sem depender do proprietário, privacidade frente a ele | SAC pleno pelo vínculo vigente, nas categorias da vida na unidade | Respeitar regulamento, delegação quando falar de cuota | Casos próprios; cuota só se delegado/afetado | Abrir casos da unidade, PQRS do que o afeta | O que o contrato/regulamento lhe atribua; nada por caso | Fechamento, exposição indevida ao proprietário, negação de acesso |
| **Proprietário não residente** | Cuidar do ativo e da cuota à distância | SAC da unidade, documentos, assembleia, rendição | Manter dados e delegações atualizados, responder pelo inquilino quando a lei/regulamento mandar | Casos patrimoniais/financeiros da unidade; não a vida do inquilino | Delegar, autorizar obra, votar | Cuota e fundos (solidariedade conforme lei/regulamento) | Cobrança, documento negado, decisão de assembleia pelas vias próprias |
| **Condomínio** (copropiedad/representante legal) | Ordem, prova, custo controlado, cumprir lei e regulamento | Exigir registro de tudo, SLA da administradora, histórico no traspaso | Responder PQRS de fundo, manter canais oficiais, não atender por fora | Todos os casos do conjunto (por papel), agregados e atrasos | Prioridades locais, regulamento interno do SAC, assinar respostas formais | Contrato da administradora e plataforma via orçamento | Serviço da administradora (categoria 11), defeito de produto à plataforma |
| **Administradora** | Operar muitos conjuntos sem caos, provar serviço, reter cliente | Fila multi-conjunto, contexto auditado, SLA realista contratado | Atender no SLA, registrar assistido, nunca número pessoal, escalar sem zerar relógio | Casos dos conjuntos sob gestão, só dentro do contexto de cada um | Roteamento interno, quem responde, minuta de PQRS (assina humano responsável) | Equipe SAC, número/sessão Baileys e risco D6, telefonia | Caso mal classificado, SLA impossível (ao consejo, com dado), defeito de produto |
| **Consejo** | Fiscalizar sem virar balcão | Agregado k≥5, atrasos de PQRS, categoria 9/11 nominal | Não atender por fora, registrar assistido, guardar sigilo do nominal que vir | Agregado do conjunto; nominal só quando é parte | Instruir administradora, pedir relatório, escalar ao representante legal | Nada direto (tempo voluntário reconhecido) | Serviço da administradora em nome do conjunto, omissão de resposta |
| **Portería** | Resolver o físico sem virar SAC inteiro, segurança | Registrar e derivar, não decidir mérito; proteção contra abuso | Registro de emergência/acesso, assistido na hora, nunca número pessoal nem promessa | Fila de portería e casos que registrou, mínimo necessário | Acesso físico conforme regra; derivar tudo o resto | Nada (é posto do condomínio/contratista) | Ordem fora de função, exposição de dado, agressão registrada no caso |
| **Fornecedor / profissional** | Receber instrução clara, provar entrega, cobrar do condomínio | Canal no contexto do contrato/OT, histórico do que entregou | Responder no prazo do contrato, evidência de execução | Só os próprios contratos/OTs e casos vinculados | Aceitar/recusar OT, propor solução técnica | Custos próprios; recebe via CxP do condomínio, nunca pelo SAC | Glosa, avaliação, negação de acesso — no contexto dele, não na thread do residente |
| **Plataforma (GestiaPH)** | SAC que vende e retém, sem virar administradora | Saúde agregada, defeito de produto L3, cobrar assinatura | Uptime, trilha íntegra, agente vigiado, nunca ler nominal sem support session auditada | Métricas de operação sem conteúdo nominal | Faixas de autonomia (piso), limites do agente, kill-switch | Infra, modelos/TTS conforme plano, suporte de produto | Uso abusivo do canal, pedido de impersonation (recusa) |
| **Visitante / hóspede** | Entrar, ser anunciado, segurança | Aviso de área comum via QR, registro assistido via anfitrião/portería | Identificar-se na portería, respeitar regulamento | Só o próprio registro de acesso/estadia | Nada no SAC (fala pelo anfitrião) | Nada | Negação de acesso via anfitrião/portería, dado retido além do prazo |

## 6. Invariantes e aceite verificável

1. Todo caso, de qualquer porta, tem protocolo antes da triagem e SLA
   visível para pessoa e fila. **Teste:** abrir pelos 6 canais gera 6
   protocolos com relógio correndo.
2. Uma conversa só: mensagem em canal novo do mesmo assunto anexa ao
   mesmo protocolo. **Teste:** WhatsApp → app → email, thread única.
3. Fechar atendimento nunca fecha PQRS vinculada; silêncio da gestão
   nunca fecha nada contra a pessoa. **Teste:** PQRS vencida escala e
   avisa, não some.
4. 0 saldo/documento sensível em WhatsApp/SMS/PTT; 0 pagamento a terceiro
   no app (D20); 0 sanção, negação ou acordo fora de alçada por agente.
5. Número pessoal nunca é canal oficial; caso assistido tem o mesmo SLA
   do caso do app. **Teste de paridade** por canal (§2.3/§3.8).
6. Consejo só agregado k≥5; administradora nunca cruza conjunto por
   baixo do RLS; plataforma sem conteúdo nominal fora de support session.
7. Agente identificado, resposta com fonte, humano a um toque; conteúdo
   de mensagem nunca autoriza ação (prompt injection).
8. Histórico append-only sobrevive a traspaso de administradora e a
   troca de número Baileys; exportação da pessoa e da PQRS sem favor.

**Gates antes de vender/ativar:** asesor CO (rito PQRS/derecho de
petición na PH, Ley 1581 gravação/transcrição, Ley 2300×Baileys no
atendimento), contrato administradora×condomínio com SLA e número
oficial, calibração do agente em modo sombra por domínio (autonomia
S0→S3) antes de resposta automática com efeito.

## 7. Números crus

```text
Regra                 D21 · 2 relações cobertas (residente↔condomínio,
                      condomínio↔administradora) · residente→administradora
                      sempre dentro do contexto do conjunto
Portas de entrada     6 (app/PWA · WhatsApp texto/PTT Baileys · email ·
                      telefone TTS SIP · QR/NFC hall · presencial assistido)
                      + papel/PIN para não-usuário
Exceções fora do SAC  5 (emergência · portería presencial · ato jurídico
                      formal · assembleia · cobrança judicial), todas com
                      retorno como registro e prazo (2h · na hora · 1 dia
                      útil · vinculado · marco no processo)
Categorias            12-mãe com dono e módulo de destino
Tiers                 L0 agente · L1 conjunto/administradora · L2 especialista/
                      director · L3 plataforma (só produto)
Prioridades/SLA       P0 imediato · P1 2h/1d · P2 8h/3d · P3 1d/5d (úteis);
                      escalada 75%/100% sem zerar relógio
PQRS (Ley 1755 ref.)  15d úteis geral · 10d documentos · 30d consultas
                      (piso de produto; gate asesor CO)
Reabertura            15 dias no mesmo protocolo · nota baixa reabre e sobe tier
Brainstorm            20 ideias · 8 entram · 4 entram com limite · 8 recusadas
Matriz de partes      10 partes × interesses/direitos/deveres/vê/decide/paga/contesta
Proibições duras      0 número pessoal oficial · 0 saldo em WhatsApp/SMS/PTT ·
                      0 pagamento a terceiro no app (D20) · 0 sanção/negação/
                      PQRS de fundo automática · 0 punição por canal
Base                  M33 SAC ≠ M5 PQRS (cobertura L4, ~4 sem-equipe Onda 2
                      só o tier/escalação; D21 amplia para canal único —
                      reestimar no enquadramento, sem slot de migration
                      prometido)
```

— **System Designer C + FDE C**, 2026-12-12. Desenho/documentação pronto
para desenvolvimento; nenhum outro arquivo editado nesta frente.

---

## Adendo (Julio, 2026-12-12 15:20 -05) — saída e transcrição

- **Todo contato iniciado pelo condomínio para os residentes gera registro no SAC, sem exceção** — aviso, cobrança, comunicado e contato do agente de voz inclusive. Nenhum contato de saída existe fora do SAC: o registro nasce antes ou junto do envio, com protocolo, autor (humano ou agente), canal e conteúdo. Comunicado em massa: um registro-mãe e entrega por unidade. Detalhe normativo no anexo 02 §1.10.
- **Transcrição de todos os diálogos:** toda conversa de voz (nota de voz, chamada, agente TTS, atendimento humano) entra transcrita no registro, com áudio original vinculado, identificação de quem falou, aviso e consentimento, retenção e busca. Texto já nasce transcrito por natureza. Detalhe no anexo 02 §2.8.
