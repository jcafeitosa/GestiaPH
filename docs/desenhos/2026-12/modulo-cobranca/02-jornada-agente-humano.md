# Módulo de cobrança GestiaPH — 02 · Jornada agente + humano

> **Auditoria B (2026-12-12) — D21:** todo toque de saída (inclusive bloqueado) nasce como registro SAC; o log de contato desta jornada é a evidência, o SAC é o registro único. Anexo anterior à D21 (SAC só entrou no anexo 04).

**Frente:** jornada do módulo de cobrança · **Assinatura:** C — System Designer · C — FDE
**Data:** 2026-12-12 · **Produto:** GestiaPH (SaaS multi-tenant de propiedad horizontal, Colômbia)
**Idioma:** relatório em pt-BR; toda copy de produto em **es-CO**.
**Base lida:** `gestiaph-inadimplencia-relatorio.md` + `../inadimplencia/`
(01 estado no clone · 02 marco legal · 03 desenho funcional E0–E8 · 04 spec · 05 matriz
de 12 partes · 06 cobertura), `../cobranca/` (cuota fija mensual × cuota variable
por liquidación de costos, fondo de imprevistos ≥1%, receitas extras 100% ao Fondo de
inversión y mejoras), `gestiaph-autonomia-agente-relatorio.md` (bandas A/B/C/C⊘/D),
`gestiaph-ocupacao-vinculos-relatorio.md` (dois ramos: **Proprietários** e
**Inquilinos**, resto fora de ramo nomeado).
**Diretrizes aplicadas:** módulo completo e integrado; agentes + humanos trabalhando
juntos; psicologia/neurociência **dentro da lei, sem manipulação e sem dark pattern**;
matriz de todas as partes do ecossistema; **D20 — só pagamentos do condomínio no app**;
nenhuma lacuna só nomeada.
**Natureza:** desenho/documentação pronto para desenvolvimento. Não é implementação
nem parecer jurídico. Flags de consequência (restrição, carta prejurídica, título,
publicação interna, central de risco) seguem atrás do **gate G-MOR** (dictamen de
advogado CO) já registrado na frente de inadimplência.

---

## 0. Tese e invariantes

**Tese em uma frase:** a jornada cobra bem quando torna o próximo passo óbvio, pequeno
e escolhido pela pessoa — e cobra mal quando tenta vencer pela vergonha, pelo medo ou
pelo cansaço; por isso o agente cuida de memória, cálculo e fricção, o humano cuida de
juízo, negociação e consequência, e nenhum dos dois usa pressão como ferramenta.

Invariantes (herdados e não negociáveis nesta frente):

1. **A dívida é da unidade, a dignidade é da pessoa.** Contato sempre privado, ao
   proprietário/tenedor registrado, em canal autorizado. Nunca vizinho, família,
   empregador, grupo, mural, portería.
2. **Toda mensagem tem saída:** pagar (total ou abono parcial), ver o detalhe,
   contestar ou pedir acordo/ajuda. Mensagem sem saída não salva no template (lint).
3. **Estágio e perfil são estados derivados e temporários**, nunca identidade.
   Ninguém é "moroso" na UI; existe «saldo pendiente», «acuerdo vigente»,
   «en revisión». Estado expira e recalcula sozinho.
4. **Dinheiro, punição e ato jurídico nunca são automáticos** (bandas §7). O agente
   calcula, lembra, simula e prepara; humano aprova acordo fora da política,
   desconto de juros, hardship, restrição, prejurídico, jurídico, castigo, paz y salvo.
5. **D20:** no app só entra pagamento **devido ao condomínio** — cuota ordinária,
   fondo de imprevistos, cuota extraordinaria, uso de bem comum devido à copropiedad,
   parcela de acordo e juros dentro do teto. Aluguel proprietário↔inquilino,
   honorário direto ao advogado, diarista, profissional classe residente e qualquer
   terceiro **nunca** são pagos pelo app: no máximo campo de dados de pagamento +
   comprovante fora do app, quando esse fluxo existir em outro módulo. A jornada de
   cobrança nunca vira trilho de pagamento a terceiro nem coleta de arrendamento.
6. **Um só ledger.** Jornada, acordo, contestação e jurídico leem o mesmo ledger
   append-only da cobrança; imputação juros → capital ordinário mais antigo → fondo →
   extraordinaria → uso → multa; reversão só por lançamento compensatório.
7. **Juros dentro da lei:** teto 1,5 × IBC (Ley 675 art. 30; dez/2026 ≈ 2,16%/mês,
   raiz 12, nunca /12), assembleia só fixa inferior, **anatocismo proibido**, juros só
   sobre capital vencido de cada cuota, nunca sobre valor contestado nem sobre saldo
   de acordo em dia.
8. **Silêncio nunca cria consequência:** não responder não aceita acordo, não confirma
   dívida, não gera sanção; timeout de aprovação humana não aprova nada; silêncio da
   gestão em contestação resolve **a favor** do residente (§6.3).
9. **Essencial é intocável:** nunca acesso à unidade/garagem, citofonía,
   correspondência, água/luz/gás essencial ou bem comum essencial como alavanca.
   Restrição, se o RPH previr, só não-essencial, com devido processo e decisão humana.
10. **O agente não rotula intenção** (banda C⊘): não existe campo "má-fé", "mal
    pagador", "não quer pagar". Existe comportamento observável no ledger e o que a
    pessoa declarou — só isso alimenta perfil e score (§2).

---

## 1. Psicologia e neurociência — o que usamos, o que recusamos

Atraso de cuota raramente é um problema de caráter; é, na maioria dos casos, um
problema de **memória prospectiva** (lembrar de fazer algo no futuro), de **liquidez
no dia errado**, de **carga cognitiva** (extrato ilegível, muitos passos) ou de
**evitação** (a dívida virou fonte de vergonha/ansiedade e a pessoa para de abrir as
mensagens). Cada mecanismo abaixo entra no desenho com a sua trava ética ao lado:
se o mecanismo só funciona escondendo informação ou explorando vulnerabilidade,
ele está recusado, mesmo que "converta".

| Mecanismo (o que a ciência descreve) | Uso legítimo na jornada | Trava / recusa |
|---|---|---|
| Memória prospectiva falha sem pista externa | Lembrete D-5/D-1 com valor, data e ação única; débito automático com consentimento; lembrete de parcela D-3/D-1 | Lembrete é pista, não rajada: teto de cadência §3; opt-out respeitado na hora |
| Fricção decide mais que intenção | Pagamento em ≤3 toques a partir da mensagem; link tokenizado recalculado no clique; abono parcial sempre aceito; referência única de recaudo | Nunca fricção assimétrica: contestar, pedir acordo e sair do canal são tão fáceis quanto pagar (anti roach-motel) |
| Carga cognitiva e numeracia | Extrato discriminado cuota a cuota, juros com taxa/dias/fonte, saída mensal total do acordo (parcela + corriente) antes de assinar | Nunca esconder custo em letra miúda, nunca total sem discriminação, nunca valor no WhatsApp sem autenticação do detalhe |
| Viés do presente / desconto hiperbólico | Escolha de data de pagamento/promessa alinhada ao dia que a **pessoa declara** receber; parcela menor e sustentável em vez de promessa grande que quebra | Nunca explorar urgência falsa ("solo hoy"), nunca countdown, nunca ancoragem com valor inflado para "desconto" parecer grande |
| Aversão à perda | Mostrar fato verdadeiro e proporcional: «los intereses siguen corriendo: hoy son $X» e o benefício real de manter o acordo (sem novos juros enquanto em dia) | Nunca ameaça de consequência inexistente, nunca perda inventada, nunca pronto pago apresentado como multa por atrasar |
| Autonomia, competência e vínculo (autodeterminação) | A pessoa escolhe canal, data, abono ou acordo; progresso visível do acordo («cuota 3 de 6»); pessoa de referência humana nomeada nos casos longos | Nunca confirmshaming («No, prefiero seguir en mora»), nunca linguagem de culpa, nunca infantilizar |
| Intenção de implementação ("se-então") | Promessa registrada com data+valor escolhidos pela pessoa e pausa de contato até lá: «registramos tu compromiso… no te escribiremos hasta esa fecha» | Promessa é da pessoa, não extraída sob pressão em ligação; quebrar promessa não gera multa nem sermão |
| Evitação por vergonha/estresse | Tom privado, neutro e orientado a saída; botão discreto «Estoy pasando por un momento difícil»; pedir ajuda cedo melhora o tratamento, nunca piora perfil/score | Nunca exposição social, ranking, lista, cor de vergonha na UI, mensagem a terceiro ou "prova social" de vizinhos que pagam |
| Efeito de progresso / meta próxima | Barra de progresso do acordo e do saldo; reforço positivo factual ao pagar parcela; certificado de acordo cumprido | Progresso é do próprio saldo, nunca comparação com outras unidades |
| Confiança e justiça percebida | Regra igual e visível, contestação que pausa juros/cobrança do valor disputado, decisão em 10 dias úteis, erro confirmado gera reversão + desculpas + extrato corrigido | Nunca cobrar valor contestado "enquanto analisa", nunca juros retroativos do período de disputa |
| Continuidade relacional | Caso crônico tem humano nomeado e histórico único; a pessoa não reconta a história a cada contato | Continuidade não vira intimidade manipulada: humano não finge amizade, não pede favor pessoal, registra tudo no caso |

**Dark patterns proibidos por ausência de função** (não é configuração): urgência/
escassez falsa · confirmshaming · opt-out escondido ou com mais passos que o opt-in ·
débito automático pré-marcado · taxa/honorário escondido no saldo · valor diferente do
ledger · prazo que não existe · ameaça de corte essencial/exposição/central de risco
sem base e sem gate · nagging após opt-out · prova social nominal ou agregada falsa ·
pré-seleção da parcela maior no simulador · botão de contestar menor/escondido ·
"aceitar acordo" por silêncio ou por abrir a mensagem. O lint de copy (§5.1) e os
testes de aceite (§11) tornam cada item verificável.

---

## 2. Perfis comportamentais — segmentação explicável e contestável

Perfil aqui é **estado operacional temporário** para escolher tom, canal e próximo
passo. Não é diagnóstico, não é traço de personalidade, não aparece para o residente
como rótulo e não produz efeito sobre direito, preço, desconto ou restrição.
A pessoa pode ver **por que** está recebendo aquele tratamento em linguagem simples
(«te escribimos porque hay un saldo pendiente desde el {fecha}») e pode corrigir o
fato que gerou o estado (pagou, contestou, atualizou canal, declarou dificuldade) —
corrigido o fato, o estado recalcula na hora. Contestação de tratamento abre caso
humano (§7.3) e pausa a régua persuasiva até a resposta.

### 2.1 Os seis perfis (P1–P6) e critérios objetivos

| Perfil | Critério objetivo (só ledger + declaração da pessoa) | Expira / sai quando | Tratamento-tipo |
|---|---|---|---|
| **P1 · Esquecido** (`olvido`) | 1ª mora em 12 meses **ou** padrão de pagamento em dia com atraso ≤30d e pagamento após 1º lembrete; sem promessa quebrada | Pagamento zera vencidos; ou 2ª mora em 90d reclassifica | Pista + fricção zero: lembrete curto, débito automático oferecido uma vez, mudança de dia de vencimento se a política permitir |
| **P2 · Apertado temporário** (`liquidez_temporal`) | A pessoa **declara** dificuldade transitória, ou faz abonos parciais recentes, ou pede promessa/acordo curto; nunca inferido de dado externo | Acordo/promessa cumpridos; ou 90d sem saldo vencido; ou vira hardship aprovado | Abono parcial valorizado, data escolhida pela pessoa, acordo curto sustentável, hardship oferecido sem exigir prova de miséria |
| **P3 · Crônico / persistente** (`persistente`) | Saldo vencido >90d **ou** ≥4 cuotas vencidas **ou** ≥2 acordos/promessas quebrados em 12 meses | Acordo vigente em dia por 3 parcelas seguidas rebaixa para acompanhamento; 12 meses al día limpa o histórico ativo | Humano nomeado, passos pequenos e verificáveis, acordo estruturado com entrada maior, zero repetição do mesmo template |
| **P4 · Contestador / em disputa** (`en_disputa`) | Contestação aberta sobre valor, pagamento não reconhecido ou liquidação | Decisão humana comunicada + prazo de reabertura; ou retirada pela pessoa | **Régua persuasiva pausada** no valor contestado; só comunicação do caso; decisão em 10 dias úteis (§6.3) |
| **P5 · Ausente / investidor** (`no_residente`) | Proprietário com vínculo `propietario` não residente (ramo Proprietários da ocupação); unidade arrendada, vazia ou de uso ocasional | Vínculo muda (passa a residir, vende, herda) — novo vínculo, história preservada | Canal remoto primeiro (app/email), carta ao endereço registrado, apoderado só se autorizado; inquilino nunca é mensageiro da dívida do dono |
| **P6 · Inquilino × proprietário** (`arrendatario` / `propietario_solidario`) | Vínculo do ramo Inquilinos (longo prazo ≥30d) com ou sem delegação de pagamento registrada; proprietário segue solidário (Ley 675 art. 29) | Fim do vínculo de ocupação; delegação revogada | Ver §2.3: quem recebe o quê, sem vazar histórico entre as partes |

Sobrepostos que **vencem qualquer perfil** (nesta ordem): jurídico (E6, só advogado
contata) → contestação (P4) → hardship aprovado → acordo vigente em dia → promessa
vigente. Um caso tem um perfil principal + sobrepostos; o sobreposto manda no contato.

### 2.2 Regras da segmentação

- **Fontes permitidas:** idade/valor do saldo por natureza, histórico de pagamento
  12m no próprio ledger, promessas e acordos (cumpridos/quebrados), abonos recentes,
  canal válido/opt-in, vínculo de ocupação, e **o que a pessoa declarou** (dificuldade,
  data preferida, canal preferido).
- **Fontes proibidas (C⊘):** renda, emprego, saúde, idade, composição familiar,
  religião, etnia, orientação, dado de terceiro, rede social, reputação entre
  vizinhos, scraping, inferência de hardship/doença/intenção. Sem coleta nova: só o
  que o ledger e a declaração já têm (Ley 1581, minimização).
- **Explicável:** todo perfil/score guarda os top-3 fatores em linguagem simples
  («abono parcial hace 10 días», «2 promesas no cumplidas en 90 días») visíveis a quem
  cobra e resumíveis à pessoa sem jargão. Score interno 0–100 de recuperabilidade
  (herdado) só ordena a fila de trabalho; proibido para preço, desconto, restrição,
  exposição ou decisão automática.
- **Contestável:** a pessoa contesta fato, valor ou tratamento no app/PQRS; humano
  responde em 10 dias úteis; enquanto contesta tratamento, a régua persuasiva pausa
  (confirmações de pagamento e comunicação do caso continuam).
- **Sem memória eterna:** perfil recalcula diariamente, expira sozinho; 12 meses
  al día retiram acordo cumprido e moras leves da segmentação ativa. Nada de "ficha
  suja" permanente, nada de exportar perfil/score para fora da fila de trabalho.
- **Quem vê:** administradora/administrador na fila do próprio conjunto; consejo só
  agregado sem nome; residente nunca vê rótulo/score; portería não vê nada de dívida;
  advogado só o caso com engagement ativo.

### 2.3 Inquilino × proprietário (dois ramos da ocupação)

- A obrigação perante a copropiedad é do **proprietário** (solidariedade do tenedor e
  do comprador, art. 29); o contrato de arrendamento reparte internamente quem paga a
  cuota, e essa repartição **não** é coletada nem cobrada pelo app (D20: arrendamento
  é pagamento entre terceiros).
- **Inquilino com delegação registrada** (proprietário autorizou + inquilino aceitou
  no app): recebe lembretes e pode pagar a cuota da unidade pelo app (pagamento ao
  condomínio, D20 ok); vê só o recorte do seu período e os valores delegados — nunca
  dívida anterior do proprietário, nunca acordo/hardship do dono. Recibo imputado à
  unidade; proprietário vê "pago/aplicado", sem detalhe do meio de pagamento do
  inquilino.
- **Inquilino sem delegação:** não recebe cobrança de cuota; recebe só avisos do
  conjunto que lhe cabem como ocupante. Restrição não-essencial por mora do dono não
  pode punir o inquilino sem devido processo próprio — e essencial nunca se restringe.
- **Proprietário sempre** recebe o estado formal do saldo da sua unidade (é o
  devedor perante a copropiedad), mesmo com delegação ativa; delegação não transfere
  a dívida nem apaga a solidariedade.
- **Inquilino temporário (<30d, vivienda turística):** fora da jornada de cobrança de
  cuota. Taxa de uso aprovada em regulamento, se existir, é charge do anfitrião/
  proprietário, nunca cobrança ao hóspede na portería. Hóspede não sabe de dívida.
- **Troca de ocupante/proprietário:** saldo segue a unidade; paz y salvo limpo só com
  saldo zero, com ressalva se houver acordo vigente, certificado de dívida se houver
  saldo aberto. Quem sai perde acesso ao histórico da unidade; quem entra não herda
  perfil comportamental de ninguém.

---

## 3. Canais e cadência — Ley 2300 como piso, produto mais restritivo

### 3.1 Piso legal e teto do produto

| Regra | Ley 2300/2023 (piso) | GestiaPH (teto do produto, só aperta) |
|---|---|---|
| Horário | seg–sex 7–19h, sáb 8–15h, domingo/feriado proibido | seg–sex **8–18h**, sáb **9–13h** só preventivo/acordo; cobrança sábado só com consentimento de canal; nunca domingo/feriado; hora America/Bogota, respeitando fuso declarado do ausente sem sair da janela legal |
| Frequência | Após contato direto: **1×/dia e 1 canal/semana** | Máx. **1 contato de cobrança/dia e 2/semana por unidade**, intervalo mínimo **72h** entre contatos persuasivos; após contato direto (resposta, ligação atendida, promessa), trava de **1 canal por 7 dias**; preventivo conta no teto semanal por desenho conservador |
| Destinatário | Só canais autorizados; nunca referências/terceiros | Só proprietário/tenedor registrado ou inquilino com delegação (§2.3); nunca vizinho, família, empregador, fiador informal, grupo |
| Canal | Autorizado pelo titular | Opt-in **por finalidade**: cobrança ≠ avisos do conjunto ≠ marketing; opt-out de um canal/finalidade vale na hora e não bloqueia extrato no app nem email formal |
| Registro | — | Todo contato (enviado, bloqueado, respondido, opt-out) gera log com canal, template versionado, resultado; contato fora da janela é **impossível de gravar como `sent`** — só `blocked` como evidência (invariante herdado) |

Exceções que **não** contam como contato persuasivo (mas contam no log): confirmação
de pagamento recebido, recibo, resposta a pedido da pessoa, comunicação de decisão de
contestação, aviso de segurança de conta. Nenhuma exceção carrega oferta de cobrança
embutida.

### 3.2 Canais, papel de cada um

| Canal | Papel na jornada | Regras duras |
|---|---|---|
| **App (inbox + push)** | Canal primário: extrato, simulador, contestação, acordo, paz y salvo, pagamento D20 | Push sem valor sensível na tela bloqueada («Tienes un mensaje de {conjunto}»); detalhe só autenticado; inbox é o registro que a pessoa pode reler |
| **WhatsApp (Baileys, D6)** | Lembrete curto e conversa iniciada/aceita pela pessoa, número da administradora/conjunto | Opt-in específico de cobrança; 1:1, nunca grupo; **sem saldo/documento no corpo** — mínimo + link autenticado; ritmo conservador e fallback push/email; não prova identidade nem inicia prazo legal; opt-out com palavra simples (`SALIR`) e confirmação |
| **Email** | Formal e documental: estado de conta discriminado, proposta, decisão de contestação, cópia de acordo | Remetente identificável do conjunto/administradora; assunto neutro sem «mora/deuda» em caixa compartilhada quando a pessoa pedir discrição; anexo só com dado da própria unidade |
| **Ligação humana** | Só a partir de mora media (E3), ou a pedido da pessoa, ou quebra de acordo/hardship | Pessoa identificada (nome, conjunto, motivo); roteiro §5.3 T-08; nunca robô de ligação, nunca gravação sem aviso, nunca pressão por promessa na hora; resultado registrado com consentimento do resumo |
| **Carta (registrada/física)** | Formal tardio: E4 notificação, E5 prejurídica assinada, ausente sem canal digital válido | Endereço registrado do proprietário; envelope neutro sem «cobro jurídico» por fora; conteúdo factual com saída; prazo conta da entrega formal, não do WhatsApp |

Ordem padrão de canal: preferência declarada da pessoa → app → email → WhatsApp
opt-in → ligação humana (E3+) → carta (E4+). Canal que falhou 2× (bounce/opt-out/sem
leitura) marca `contacto_desactualizado` e pede atualização por canal legítimo —
nunca via vizinho/família/portería.

---

## 4. Jornada completa por estágios

Estágios herdados E0–E8, com a camada agente+humano e perfil desta frente.
Estágio deriva do charge vencido mais antigo com saldo; pagamento parcial recalcula
pela idade do vencido restante (não "reseta" artificialmente).

| # | Estágio | Gatilho de entrada | Objetivo comportamental | Toques (cadência §3) | Canal | Tom | Sai quando |
|---|---|---|---|---|---|---|---|
| E0 | **Prevención** | Charge emitido; D-5 e D-1 do vencimento | Pista de memória + fricção zero antes de existir mora | D-5, D-1 (2 toques máx./ciclo) | App/email; WhatsApp opt-in | Útil, breve, sem alerta | Pago → al día; vence sem pagar → E1/E2 |
| E1 | **Vencimiento** | Dia D, não pago até meio-dia | Fechar o dia sem transformar esquecimento em vergonha | D (1 toque, só se não pago) | App/push | Neutro: «vence hoy» | Pago → al día; D+1 → E2 |
| E2 | **Mora temprana** | 1–30d do vencido mais antigo | Recuperar rápido oferecendo abono/acordo cedo, antes da evitação | D+1, D+7, D+15, D+25 (máx. 2/semana, 72h entre toques) | App/email/WhatsApp opt-in | Empático e concreto; fato dos juros sem ameaça | Zera vencidos → E0; acordo/promessa/contestação → sobreposto; D+31 → E3 |
| E3 | **Mora media** | 31–90d | Contato humano que entende a causa e propõe plano sustentável | D+35 humano, D+45 proposta, D+60 formal, D+75 humano (1 canal/semana após contato direto) | Ligação humana, email formal, WhatsApp opt-in | Conversa, não roteiro de pressão; escuta primeiro | Acordo/pagamento/contestação/hardship; D+91 → E4 |
| E4 | **Mora tardía** | 91–180d | Revisão de caso e última janela ampla de acordo antes do formal | D+95 revisão, D+110 notificação formal c/ 15d, D+140 avaliação de restrição (se RPH), D+165 pacote prejurídico preparado | Email/carta registrada, ligação humana | Formal, factual, respeitoso | Acordo → sobreposto; D+181 ou decisão humana fundamentada → E5 |
| E5 | **Prejurídico** | >180d **ou** saldo ≥ limiar do conjunto (ex.: 6 cuotas) com ≥90d, sempre aprovação humana | Prazo final real, com oferta final de acordo e consequência verdadeira | Carta assinada + 1 lembrete no meio do prazo (15–30d) | Carta registrada + email | Sério sem ameaça inventada; assinado pelo administrador | Acordo/pagamento → sai; prazo vencido → E6 só por decisão humana |
| E6 | **Jurídico** | Decisão humana (administrador + consejo conforme RPH) após E5 | Processo, não persuasão: régua para, só advogado contata pelo processo | Zero toque persuasivo da plataforma | Processo judicial; sistema registra marcos | Institucional | Pagamento/acordo judicial → recuperação; sem recuperação → avaliar E8 |
| E7 | **Acuerdo / recuperación** | Transversal, nasce em E2–E6 | Sustentabilidade: parcela que cabe + corriente em dia + progresso visível | Lembrete parcela D-3/D-1/D; quebra com graça de 5d | App/email/WhatsApp opt-in | Parceria e reconhecimento factual | Cumprido → al día; quebrado → volta ao estágio pela idade real |
| E8 | **Castigo contábil** | Jurídico esgotado ou custo > recuperação esperada; aprovação humana | Verdade contábil sem apagar a dívida nem perseguir | Zero contato de cobrança | Interno | — | Pagamento espontâneo reativa; venda cobra no paz y salvo |

Sobrepostos (pausam/desviam a régua em qualquer estágio): **promessa vigente**
(pausa até data + 2d), **acuerdo vigente em dia** (só lembrete de parcela),
**en disputa** (pausa no valor contestado), **hardship aprovado** (régua do plano),
**jurídico** (congela persuasão). Nenhum sobreposto apaga histórico nem juros já
causados fora do seu escopo.

### 4.1 Detalhe por estágio — agente, humano, perfil

- **E0 Prevención.** Agente (A) emite lembrete com valor/vencimento/pronto pago se
  houver e link; avisa débito automático recusado sem expor motivo bancário sensível.
  Humano não atua, exceto corrigir emissão (emissão em si é aprovação humana prévia,
  herdado da cobrança). P1 recebe oferta única de débito automático; P5 recebe por
  email/app com antecedência maior (D-7) por estar remoto; P6 delegado recebe o
  lembrete, proprietário recebe o resumo formal.
- **E1 Vencimiento.** Agente (A) confirma «vence hoy» só se não pago até meio-dia,
  para não cobrar quem já pagou de manhã (conciliação antes do toque, sempre).
  Quem pagou recebe só confirmação/recibo, nunca lembrete residual.
- **E2 Mora temprana.** Agente (A) dispara templates aprovados D+1/D+7; D+15 oferece
  abono parcial e simulador; D+25 informa juros corridos com número exato. Humano
  entra só se a pessoa responder pedindo ajuda/contestando (resposta em 1 dia útil).
  P2 recebe ênfase em abono/data escolhida; P4 sai da régua no ato da contestação.
- **E3 Mora media.** Humano nomeado faz o contato D+35 pelo canal preferido; agente
  (B) prepara pacote (extrato, histórico, simulações, fatores do perfil) e minuta a
  proposta D+45 — humano aprova antes de enviar. D+60 formal discriminado; D+75
  segunda tentativa humana + verificação de dados de contato. Ligação nunca pede
  promessa sob pressão: oferece pensar e responder pelo app.
- **E4 Mora tardía.** Humano revisa o caso inteiro D+95 (promessas, contestações,
  hardship não declarado? — oferece, não infere). D+110 notificação formal com prazo
  de 15d para acordo. Restrição não-essencial só se RPH previr, com devido processo
  e decisão humana registrada (C, gate G-MOR) — aplicada pelo sistema na reserva,
  nunca pelo vigilante na porta. Agente (B) monta pacote prejurídico D+165.
- **E5 Prejurídico.** Administrador assina a carta (C); agente minuta (B). Prazo
  final 15–30d real, oferta final de acordo com entrada ≥30%, consequência descrita
  só como a lei permite: a copropiedad **podrá** iniciar cobro jurídico com base na
  certificación de la deuda (art. 48). Sem "última oportunidad" falsa: se houver
  acordo depois, ele continua possível e a carta não mente sobre isso.
- **E6 Jurídico.** Certificação discriminada cuota a cuota (título executivo),
  expediente digital ao profissional classe condomínio com engagement ativo. Régua
  persuasiva **para**; pagamento/acordo passa pelo advogado e entra no mesmo ledger;
  honorário discriminado à parte, repasse ao devedor só com fundamento (RPH válido,
  acordo assinado ou costas) — nunca embutido escondido, nunca capitalizado, nunca
  pago direto ao advogado pelo app (D20).
- **E7 Acuerdo.** §6.1. Lembrete de parcela é serviço, não cobrança: D-3/D-1/D,
  reforço positivo ao pagar, quebra com graça de 5d e convite a revisar o plano
  antes de qualquer consequência.
- **E8 Castigo.** Baixa contábil contra provisão, `debt_extinguished=false`, sem
  DELETE, sem contato. Dívida segue para paz y salvo/venda; prescrição 5+5 anos por
  cuota é alegável pela pessoa e o sistema mostra a idade por cuota sem esconder.


---

## 5. Templates es-CO completos

### 5.1 Regras de template (lint bloqueante)

Variáveis: `{nombre}` (nome preferido), `{conjunto}`, `{unidad}`, `{mes}`,
`{valor}`, `{saldo}`, `{fecha}`, `{fecha_limite}`, `{link}` (autenticado, expira,
recalcula no clique), `{contacto}`, `{n}`, `{parcela}`, `{k}`, `{caso}`.
Regras: (1) toda mensagem identifica conjunto/administradora e tem saída
(pagar/contestar/acordar/ajuda); (2) WhatsApp nunca traz `{saldo}`/`{valor}` de mora
nem documento — só aviso + `{link}` (valor só em app/email autenticado); (3) proibido
no texto: nome de outra pessoa/unidade, «lista», «vergüenza», ameaça de corte
essencial/bloqueio/divulgação/central sem gate, prazo inexistente, valor fora do
ledger, culpa («usted no ha querido»), urgência falsa; (4) template novo ou editado
passa por aprovação humana versionada (B) e pelo lint antes de salvar; (5) idioma
es-CO claro, frases curtas, um pedido por mensagem, leitura em <30 segundos
(carta formal <2 minutos); (6) opt-out de WhatsApp sempre visível na primeira
mensagem da finalidade e executável com `SALIR`.

### 5.2 Biblioteca central por estágio (T-00…T-20)

> Versão app/email com valor; no WhatsApp, substituir valor/saldo por «un saldo
> pendiente» e manter só o link, conforme §5.1(2).

- **T-00 · Onboarding de canal e débito (E0, uma vez):** «Hola, {nombre}. Soy el
  asistente de {conjunto}. Puedes recibir aquí los avisos de tu cuota y pagarla en
  línea. ¿Quieres activar los recordatorios por este canal? Responde SÍ para
  activarlos o SALIR para no recibirlos. También puedes gestionar tus canales en la
  app: {link}»
- **T-01 · E0 D-5 prevención:** «Hola, {nombre}. Tu cuota de {mes} de la unidad
  {unidad} es de ${valor} y vence el {fecha}. Puedes ver el detalle y pagarla aquí:
  {link}. Si ya pagaste, ignora este mensaje.»
  - Com pronto pago orçado, acrescentar uma frase factual: «Si pagas hasta el
    {fecha_pronto_pago}, aplica el descuento de pronto pago aprobado por la asamblea.»
- **T-02 · E0 D-1:** «Hola, {nombre}. Mañana, {fecha}, vence tu cuota de {mes}
  (${valor}). Pagar en línea toma menos de un minuto: {link}. Si necesitas otra
  fecha o tienes una duda, escríbenos desde la app.»
- **T-03 · E1 vencimiento:** «Hola, {nombre}. Hoy vence tu cuota de {mes}
  (${valor}). Puedes pagarla aquí: {link}. Si ya hiciste el pago, en cuanto se
  confirme te llegará el recibo.»
- **T-04 · E2 D+1:** «Hola, {nombre}. Registramos un saldo pendiente de ${saldo}
  de la cuota de {mes} de la unidad {unidad}. Puedes pagarlo aquí: {link} o ver el
  detalle en tu estado de cuenta. Si crees que hay un error, puedes reportarlo desde
  la app y lo revisamos contigo.»
- **T-05 · E2 D+7:** «Hola, {nombre}. Tu saldo pendiente es de ${saldo}. En tu
  estado de cuenta ves cada cuota y los intereses causados hasta hoy, sin cargos
  ocultos: {link}. Puedes pagar el total o hacer un abono parcial; ambos se aplican
  de inmediato al confirmarse.»
- **T-06 · E2 D+15 abono/acuerdo:** «Hola, {nombre}. Si este mes se te complicó,
  no tienes que resolver todo de una vez. Puedes hacer un abono parcial o simular un
  acuerdo de pago para tu saldo de ${saldo} y ver cuánto pagarías cada mes, incluida
  la cuota corriente: {link}. Simular no te compromete.»
- **T-07 · E2 D+25 intereses (fato, sem ameaça):** «Hola, {nombre}. Tu saldo hoy es
  de ${saldo}, incluidos ${intereses} de intereses de mora calculados según la tasa
  vigente. Mientras el saldo siga pendiente, los intereses se siguen causando sobre
  el capital vencido. Puedes pagar, abonar o pedir un acuerdo aquí: {link}.»
- **T-08 · E3 ligação humana (roteiro, não robô):** abertura — «Buenas tardes,
  {nombre}, le habla {humano} de la administración de {conjunto}. Le llamo por el
  saldo de la unidad {unidad} para buscar juntos una forma de ponernos al día.
  ¿Tiene dos minutos o prefiere que le escriba por la app?»; escuta — «Cuénteme qué
  pasó con estas cuotas; primero quiero entender.»; opções — «Podemos revisar el
  detalle, registrar un abono, simular un acuerdo o, si hay un error, abrir la
  revisión. Usted elige.»; fechamento sem pressão — «No tiene que decidir en esta
  llamada. Le dejo el resumen en la app y me responde cuando lo revise.» Proibido no
  roteiro: pedir promessa com data sob insistência, mencionar vizinhos/central/
  restricção essencial, ligar a terceiro, repetir a ligação no mesmo dia.
- **T-09 · E3 proposta de acordo (humano aprova antes):** «Hola, {nombre}.
  Preparamos una propuesta para tu saldo de ${saldo}: {n} cuotas de ${parcela},
  además de tu cuota corriente mensual de ${cuota_corriente}. Si cumples el acuerdo,
  no se causan nuevos intereses sobre el saldo acordado. Revísala con calma,
  acéptala o pide otra opción: {link}.»
- **T-10 · E4 notificação formal (email/carta):** «{conjunto} — Estado de cuenta de
  la unidad {unidad} al {fecha}. Saldo: ${saldo}, discriminado cuota a cuota en el
  documento adjunto, con capital, intereses (tasa y días) y pagos aplicados. Te
  invitamos a pagar, abonar o acordar un plan de pago antes del {fecha_limite}.
  Si no reconoces algún cobro, puedes contestarlo y ese valor queda en revisión sin
  intereses mientras lo analizamos. Contacto: {contacto} · {link}»
- **T-11 · E5 prejurídica (assinada pelo administrador, gate G-MOR):** «{conjunto}.
  Unidad {unidad}. Saldo al {fecha}: ${saldo}, según estado de cuenta adjunto
  discriminado cuota a cuota. Te invitamos a lograr un acuerdo de pago antes del
  {fecha_limite}. De no lograrse un acuerdo, la copropiedad podrá iniciar el cobro
  por la vía jurídica con base en la certificación de la deuda expedida por la
  administración. Aún es posible acordar: escribe a {contacto} o agenda una llamada
  en {link}. Si consideras que hay un error, puedes contestar el valor y quedará en
  revisión. — {administrador}, administrador de {conjunto}.»
- **T-12 · E6 aviso de registro jurídico (único toque, informativo):** «Hola,
  {nombre}. El caso de la unidad {unidad} pasó a la etapa jurídica y en adelante lo
  atiende el profesional encargado, por los canales del proceso. No recibirás más
  recordatorios de cobro de la administración por este saldo. Cualquier pago o
  acuerdo se coordina con ese profesional y quedará registrado en tu estado de
  cuenta. Si necesitas el contacto del caso: {contacto}.»
- **T-13 · Promessa registrada:** «Listo, {nombre}. Registramos tu compromiso de
  pagar ${valor} el {fecha}. No te escribiremos por este saldo hasta esa fecha.
  Si algo cambia, puedes ajustar la fecha desde la app. Gracias por avisarnos.»
- **T-14 · Acordo vigente (boas-vindas + parcela):** boas-vindas — «Tu acuerdo
  quedó activo, {nombre}: {n} cuotas de ${parcela}, además de tu cuota corriente.
  Mientras cumplas el acuerdo, no se causan nuevos intereses sobre el saldo
  acordado. Aquí ves tu avance: {link}»; parcela paga — «Vas al día con tu acuerdo:
  cuota {k} de {n} pagada. Te quedan ${saldo_acuerdo} del acuerdo. Gracias.»
- **T-15 · Quebra de acordo (graça de 5d):** «Hola, {nombre}. No registramos la
  cuota {k} de tu acuerdo. Puedes ponerte al día hasta el {fecha_gracia} para
  mantener los beneficios del acuerdo, o hablar con nosotros para revisar el plan
  si tu situación cambió: {link}.»
- **T-16 · Acordo cumprido:** «Felicitaciones, {nombre}: completaste tu acuerdo de
  pago de la unidad {unidad}. Tu certificado está en la app: {link}. Si tu cuota
  corriente está al día, tu unidad queda al día.»
- **T-17 · Contestação (recebida / procedente / improcedente):** recebida —
  «Recibimos tu revisión, {nombre}. Caso {caso}: el valor contestado de ${valor}
  queda en pausa de cobro e intereses mientras lo analizamos. Te respondemos en un
  máximo de 10 días hábiles. Puedes seguir el caso aquí: {link}»; procedente —
  «Revisamos tu caso {caso} y tenías razón: corregimos el cobro de ${valor},
  recalculamos los intereses y tu nuevo saldo es ${saldo}. Disculpa el error; el
  estado de cuenta corregido está aquí: {link}»; improcedente — «Revisamos tu caso
  {caso} línea por línea y el cobro de ${valor} corresponde a {explicacion}, según
  el soporte adjunto. No cobramos intereses por el tiempo de la revisión. Si el
  saldo te queda pesado, puedes simular un acuerdo: {link}. Si tienes un soporte
  nuevo, puedes reabrir el caso.»
- **T-18 · Hardship (convite e plano aprovado):** convite — «Si estás pasando por
  un momento difícil, puedes contarnos desde la app con el botón “Estoy pasando por
  un momento difícil”. No necesitas explicar detalles: buscamos un plan temporal
  contigo.»; aprovado — «{nombre}, tu plan temporal quedó activo hasta el {fecha}
  en las condiciones que acordamos. Durante este tiempo solo te contactará
  {humano} por {canal}, y solo para lo acordado. Si tu situación cambia, escríbele
  directamente.»
- **T-19 · Pagamento confirmado / paz y salvo:** «Pago confirmado, {nombre}:
  ${valor} aplicado a la unidad {unidad}. Tu saldo ahora es ${saldo}. Recibo e
  imputación aquí: {link}» · saldo zero — «Tu unidad {unidad} está al día. Tu paz y
  salvo está disponible en la app con código de verificación: {link}»
- **T-20 · Opt-out confirmado:** «Listo. No recibirás más mensajes de cobro por
  este canal. Seguirás viendo tu estado de cuenta en la app y recibiendo los
  documentos formales por correo. Si quieres reactivar los recordatorios, puedes
  hacerlo en la app: {link}»

### 5.3 Variantes completas por perfil (P1–P6)

Cada variante substitui a biblioteca central no estágio indicado, mantendo cadência,
canal e lint. WhatsApp sempre sem valor (§5.1).

**P1 · Esquecido** — pista curta, uma ação, débito automático oferecido uma vez:
- E0: «Hola, {nombre}. Tu cuota de {mes} (${valor}) vence el {fecha}. Pagar ahora:
  {link}. Si quieres, activa el débito automático y no tienes que recordarla cada mes.»
- E2 D+1: «Hola, {nombre}. Parece que se te pasó la cuota de {mes} (${saldo}).
  Puedes pagarla aquí en menos de un minuto: {link}. Si ya pagaste, ignora este mensaje.»
- E2 D+15: «Hola, {nombre}. Tu saldo sigue en ${saldo}. ¿Quieres que lo dejemos en
  débito automático desde el próximo mes y resolvemos este saldo ahora? {link}»
- E3 (se chegar): «Hola, {nombre}, soy {humano} de {conjunto}. Noté que las cuotas
  se te están pasando de fecha. ¿Te sirve cambiar el recordatorio de día o activar
  el débito automático? Lo ajustamos a tu rutina.»
- Acordo (raro em P1): «Tu saldo de ${saldo} se puede cerrar en {n} cuotas de
  ${parcela} sin nuevos intereses si cumples el acuerdo. Ver opciones: {link}»
- Pós-pagamento: «Pago confirmado. Para que no se te vuelva a pasar, tu próximo
  recordatorio llega el {fecha}. Puedes cambiar el canal cuando quieras: {link}»

**P2 · Apertado temporário** — abono valorizado, data da pessoa, sem sermão:
- E0: «Hola, {nombre}. Tu cuota de {mes} es de ${valor} y vence el {fecha}. Si
  este mes necesitas otra fecha, puedes avisarnos desde la app y lo registramos: {link}»
- E2 D+1: «Hola, {nombre}. Quedó un saldo de ${saldo}. Puedes abonar lo que puedas
  hoy y el resto en la fecha que elijas; cada abono se aplica de inmediato: {link}»
- E2 D+15: «Hola, {nombre}. Armamos opciones para tu saldo de ${saldo}: abono
  parcial, acuerdo corto o plan temporal. Tú eliges la fecha que te quede mejor
  según tus ingresos: {link}»
- E3 humano: «{nombre}, soy {humano}. Entiendo que puede ser un mes apretado.
  Miremos juntos un plan que sí puedas cumplir, sin comprometerte a una cuota que
  te deje peor el próximo mes. ¿Qué fecha te funciona?»
- Acordo: «Tu acuerdo sería de {n} cuotas de ${parcela} más tu cuota corriente de
  ${cuota_corriente}: en total ${salida_total} al mes. Si ese total te queda
  pesado, dime y buscamos otra opción antes de firmar: {link}»
- Hardship: usar T-18; nunca pedir detalhe de renda/saúde como condição do convite.

**P3 · Crônico/persistente** — humano nomeado, passo pequeno, zero repetição:
- E2 (reentrada): «Hola, {nombre}, soy {humano}, tu contacto en {conjunto} para la
  unidad {unidad}. Tu saldo hoy es ${saldo}. Empecemos por un paso concreto: revisa
  el detalle y dime si prefieres abonar, acordar o revisar algún cobro: {link}»
- E3: «{nombre}, llevamos {meses} meses con saldo pendiente y quiero que lo
  resolvamos de una forma que puedas sostener. Te propongo reunirnos o hablar 15
  minutos esta semana; tú eliges el día y el canal: {link}»
- E4 formal: T-10 + frase do humano nomeado: «Soy {humano} y sigo siendo tu
  contacto para acordar un plan antes del {fecha_limite}: {contacto}.»
- E5: T-11 sem alteração de tom; a carta não vira mais dura porque o perfil é P3 —
  firmeza é prazo real e consequência verdadeira, não adjetivo.
- Acordo: «Este acuerdo pide una primera cuota de ${entrada} y luego {n} cuotas de
  ${parcela}, además de la corriente. Lo diseñamos para que puedas cumplirlo; si una
  cuota se te complica, avísame antes y lo revisamos: {link}»
- Quebra: «{nombre}, no llegó la cuota {k}. Tienes hasta el {fecha_gracia} para
  ponerte al día y mantener los beneficios. Si tu situación cambió, hablemos antes
  de que el acuerdo se caiga: soy {humano}, {contacto}.»

**P4 · Contestador/em disputa** — só comunicação do caso, zero persuasão:
- Abertura: T-17 recebida. Nenhum template E2–E5 sobre o valor contestado.
- Atualização (se passar de 5 dias úteis sem decisão): «{nombre}, tu caso {caso}
  sigue en revisión y el valor contestado sigue en pausa. Te respondemos a más
  tardar el {fecha}. No necesitas hacer nada mientras tanto.»
- Decisão: T-17 procedente/improcedente, sempre com suporte e reabertura possível.
- Saldo não contestado (se existir): «Aparte del valor en revisión, hay un saldo no
  contestado de ${saldo} que sigue su curso normal. Puedes ver ambos separados en
  tu estado de cuenta: {link}» — uma única vez, sem misturar os dois valores.
- Pós-decisão improcedente: oferta de acordo só na própria decisão (T-17), régua
  retoma no estágio real após 7 dias, nunca no dia seguinte como retaliação.

**P5 · Ausente/investidor** — remoto, documental, sem depender do ocupante:
- E0 D-7 (antecipado): «Hola, {nombre}. Como propietario de la unidad {unidad} en
  {conjunto}, te avisamos que la cuota de {mes} (${valor}) vence el {fecha}.
  Puedes pagarla desde donde estés: {link}»
- E2: «Hola, {nombre}. La unidad {unidad} registra un saldo pendiente de ${saldo}.
  El detalle discriminado está en tu estado de cuenta: {link}. Si tu arrendatario
  debía pagarla según tu contrato, ese acuerdo es entre ustedes; frente a la
  copropiedad el saldo sigue a nombre de la unidad.»
- E3 email formal: T-10 endereçado ao proprietário, com cópia ao apoderado só se
  autorizado por escrito.
- E4/E5: carta registrada ao endereço do proprietário + email; nunca entregue ao
  inquilino/portería como recado de cobrança.
- Acordo à distância: «Puedes firmar el acuerdo de forma electrónica desde {link}.
  Quedan {n} cuotas de ${parcela} más la cuota corriente; recibirás el documento
  firmado por correo.»
- Venda/paz y salvo: «Para la venta de la unidad {unidad}, el saldo actual es
  ${saldo}. Con saldo en cero emitimos el paz y salvo verificable; con acuerdo
  vigente lo emitimos con la salvedad del acuerdo: {link}»

**P6a · Inquilino com delegação** — recorte do período, sem histórico do dono:
- E0: «Hola, {nombre}. Como pagador registrado de la cuota de la unidad {unidad},
  te recordamos que la cuota de {mes} (${valor}) vence el {fecha}: {link}»
- E2: «Hola, {nombre}. La cuota de {mes} de la unidad {unidad} quedó pendiente por
  ${saldo} dentro de tu periodo registrado. Puedes pagarla o abonar aquí: {link}.
  Si crees que no te corresponde, cuéntanos y lo revisamos con la administración.»
- Contestação do inquilino: pausa o valor delegado contestado e avisa o proprietário
  só de que há revisão aberta na unidade, sem expor a argumentação do inquilino.
- Fim do vínculo: «Tu registro como pagador de la unidad {unidad} termina el
  {fecha}. Hasta esa fecha tu saldo delegado es ${saldo}. Tu historial de pagos
  queda disponible para ti en la app.»
**P6b · Proprietário com inquilino delegado** — formal sempre, sem detalhe do outro:
- Resumo: «{nombre}, la cuota de {mes} de tu unidad {unidad} fue pagada y aplicada.
  Tu saldo actual es ${saldo}. Estado de cuenta: {link}» (sem meio de pagamento do
  inquilino).
- Mora com delegação ativa: «{nombre}, la unidad {unidad} registra un saldo de
  ${saldo}. Aunque registraste un pagador, frente a la copropiedad la obligación
  sigue siendo de la unidad. Puedes pagar, acordar o revisar el detalle: {link}»
- Inquilino sem delegação não recebe nenhum template desta biblioteca.


---

## 6. Acordo, promessa, contestação e hardship

### 6.1 Acordo / parcelamento (regras herdadas, camada de jornada)

- **Simulação (A):** pagar hoje × abono parcial × acordos 3/6/9/12 lado a lado, cada
  um com entrada, parcela, datas, **saída mensal total (parcela + corriente)** e o que
  acontece se quebrar. Nenhuma opção pré-selecionada; ordem neutra (menor prazo
  primeiro não é default de venda). Simulação não obriga nem reserva condição além
  de 5 dias; juros seguem correndo até assinar — dito na tela, sem letra miúda.
- **Entrada:** ≥10% do saldo; ≥20% com promessa/acordo quebrado em 12 meses; ≥30% em
  prejurídico/jurídico. Acordo nasce com a entrada confirmada; sem entrada é simulação.
- **Prazo:** até 6 parcelas padrão (B, administrador aprova); 7–12 administrador com
  justificativa; >12 ou saldo >12 cuotas, consejo (C). Parcela mínima ≥25% da cuota
  corriente (acordo que não amortiza é adiamento disfarçado).
- **Juros:** vencidos até a assinatura entram no saldo; **sem juros de financiamento
  e sem novos juros de mora sobre o saldo acordado enquanto em dia** (benefício
  condicional aprovado por humano). Quebra retoma juros **da data da quebra**, sem
  retroagir, sem multa nova. Desconto/isenção de juros: só humano, com motivo e teto
  de política (C); capital ordinário/fondo não se perdoa administrativamente.
- **Assinatura e monitoramento:** documento com saldo discriminado, benefício,
  cláusula de quebra; assinatura eletrônica do proprietário/tenedor e do
  administrador; cópia no app/email. Lembretes D-3/D-1/D; alerta interno D+1 de
  parcela não paga; graça de **5 dias**; quebra = parcela não paga após a graça ou
  2 em atraso → volta ao estágio pela idade real, novo acordo exige entrada maior e
  aprovação reforçada. Cumprido → certificado, al día se corriente em dia, histórico
  sai da segmentação ativa após 12 meses.
- **Exemplo ao peso (herdado):** 3 cuotas de $400.000 a 2,16%/mês → capital
  $1.200.000 + juros $51.840 = **$1.251.840**; acordo 6 × **$208.640** (entrada
  16,7%); saída mensal total $208.640 + $400.000 = **$608.640/mês**.

### 6.2 Promessa de pagamento

Data + valor **escolhidos pela pessoa** e confirmados por ela (app ou resumo de
ligação aceito no app); pausa contatos até a data + 2d (T-13). Promessa quebrada
conta para perfil P2/P3 e entrada de acordo, nunca gera multa, sermão ou contato
extra fora da cadência. Agente registra (A); humano não extrai promessa sob pressão
em ligação — oferece registrar depois, pelo app.

### 6.3 Contestação — pausa real

Abre no app a partir da linha do extrato («No reconozco este cobro»), PQRS, email ou
ligação registrada; motivo em lista curta + texto livre + anexo opcional. Efeito
imediato: valor contestado em `EN_DISPUTA` — **pausa cobrança, juros, restrição e
avanço de estágio** sobre esse valor; restante não contestado segue normal e aparece
separado. Agente organiza evidência (charge, liquidação/rubricas no modelo variável,
pagamentos, imputações) e confere consistência objetiva (A); **decisão é humana**
(B/C) em até **10 dias úteis**; silêncio da gestão = contestação aceita no valor
contestado com reversão compensatória. Erro confirmado: reversão + juros
recalculados + desculpas + extrato corrigido. Cobrança correta: explicação linha a
linha com suporte, **sem juros retroativos** do período de análise, oferta de acordo
se pesar, reabertura com evidência nova sempre possível. Contestar nunca piora
perfil/score nem acelera régua depois da decisão (retoma após 7 dias, §5.3 P4).

### 6.4 Hardship — plano discreto sem dossiê

Pedido pelo botão «Estoy pasando por un momento difícil» ou conversa humana; não
exige provar miséria: declaração simples + documento de apoio **opcional**; registra
só categoria ampla e prazo — nunca detalhe de saúde/renda/família. Plano (C, humano
aprova): pausa de 1–3 meses da régua e dos juros sobre o saldo (cuota corriente segue
vencendo salvo decisão expressa registrada), ou acordo estendido com entrada
reduzida, ou parcela mínima temporária com revisão em data certa. Durante o plano:
zero contato fora do combinado, um canal e uma pessoa de referência; nada aparece
para consejo nominal, portería ou vizinhos. Renovação é nova decisão humana. Saída:
régua no estágio real ou acordo padrão. Hardship cumprido não piora perfil/score —
tratar bem quem avisou é o incentivo para avisar cedo. A lei limita meios, não perdoa
dívida por desemprego/doença/idade: o produto oferece tempo e plano, sem prometer
perdão que não pode dar.

---

## 7. Agente × humano — bandas, escalação e SLA

Bandas da autonomia: **A** agente decide/executa sozinho (reversível, verificável,
sem efeito sobre direito/dinheiro/reputação) · **B** agente prepara/recomenda, humano
aprova com pacote de evidência · **C** só humano decide, agente organiza evidência ·
**C⊘** proibido ao agente até rotular · **D** autoridade externa (juiz, central de
risco pelo seu processo). O pior critério define a banda; silêncio nunca aprova;
revisão-carimbo (aprovar sem abrir o pacote) é bloqueada por desenho nas ações que
tocam pessoa/dinheiro. Quem decide a permissão é o policy engine determinístico,
nunca o LLM. Tenant só aperta a autonomia, nunca afrouxa o piso da plataforma.

| Ação na jornada | Banda | Quem decide / executa |
|---|---|---|
| Calcular saldo, juros, aging, estágio, perfil com fatores | A | Sistema determinístico, auditável |
| Lembrete E0/E1/E2 e parcela E7 com template aprovado, dentro de janela/cadência/opt-in | A | Sistema; bloqueio fora da regra vira log `blocked` |
| Gerar link D20, confirmar pagamento, imputar, emitir recibo | A | Sistema, regra registrada |
| Registrar promessa confirmada pela pessoa e pausar contatos | A | Sistema |
| Simular acordo/abono e mostrar cenários | A | Sistema, sem opção pré-selecionada |
| Ordenar fila por score e sugerir próximo passo/canal | A | Agente sugere; sem efeito sobre a pessoa |
| Responder dúvida factual com fonte (extrato, datas, como contestar) | A | Agente, com fonte do ledger; dúvida sensível escala |
| Minutar proposta de acordo dentro da política / carta / decisão de contestação | B | Humano aprova antes de enviar |
| Aprovar acordo dentro da política (≤6, entrada padrão, sem desconto) | B | Administrador, com pacote de evidência |
| Aprovar acordo 7–12 / decidir contestação procedente simples | B/C | Administrador; fora da política sobe para C |
| Acordo >12, desconto/isenção de juros, hardship, restrição não-essencial | C | Administrador/consejo conforme política e RPH |
| Ligação de cobrança, visita agendada, negociação | C | Pessoa da administradora, roteiro T-08 |
| Carta prejurídica, iniciar jurídico, certificação título executivo | C | Administrador assina (+ consejo conforme RPH), gate G-MOR |
| Castigo contábil, paz y salvo, publicação interna art. 30, central de risco | C/D | Consejo/assembleia/administrador; central só com autorização + aviso 20d, desligada por padrão |
| Rotular intenção/má-fé, inferir hardship/saúde/renda, score como decisão | C⊘ | Ninguém — o produto não tem esse campo nem esse uso |
| Negociar desconto, prometer condição ou fechar acordo sozinho (agente) | C⊘ | Proibido; agente só simula dentro da política publicada |

### 7.1 Escalação humana obrigatória (sobe a banda na hora)

Resposta da pessoa pedindo humano/ajuda · contestação aberta · declaração de
hardship ou vulnerabilidade · promessa/acordo quebrado · saldo cruza limiar do
conjunto ou 90d · 2 canais falharam · baixa confiança do agente ou dado divergente
do ledger · pedido de desconto/fora da política · qualquer menção a advogado,
tutela, imprensa ou autoridade · erro de template/valor detectado (pausa a régua da
unidade e corrige antes de novo contato). **SLA:** resposta humana a pedido da pessoa
em **1 dia útil**; contestação decidida em **10 dias úteis**; caso E3+ sem contato
humano registrado em 15 dias acende alerta de processo (métrica §10), nunca dispara
cobrança sozinho.

### 7.2 Modo sombra e kill-switch (herdado da autonomia)

Cada ação A/B nasce em sombra (S0 eval → S1 sombra → S2 supervisionado → S3
autônomo) com promoção por precisão/reversão medidas; quebra de trilha, erro grave
de valor/template ou reclamação procedente de cobrança rebaixa a autonomia do domínio
e congela envios persuasivos até revisão humana. Trilha completa por decisão do
agente (ação, fontes, template/política versionados, motivos, humano envolvido,
efeito, reversão), hash-chain por tenant.

---

## 8. Personalização sem dado sensível

**Personaliza com:** nome preferido, unidade, conjunto, idioma, canal e horário
autorizados, dia de vencimento, valor/datas do próprio saldo, estado do acordo/
promessa/contestação, vínculo de ocupação (residente/ausente/delegado), data de
pagamento que a pessoa declarou preferir, humano de referência do caso.
**Nunca personaliza com:** renda, emprego, saúde, idade, família, religião, etnia,
orientação, dado de vizinho/terceiro, rede social, localização contínua, conteúdo de
conversa fora do caso. Conteúdo de WhatsApp/PQRS/anexo é dado não confiável, nunca
instrução ao agente (prompt injection): autorização nunca vem do conteúdo; Baileys
não prova identidade nem inicia prazo. Personalização serve para clareza e
continuidade — se a pessoa perceber que sabemos algo que ela não nos deu para esta
finalidade, falhamos, mesmo que a mensagem "funcione".

---

## 9. Matriz de todas as partes do ecossistema

14 partes (12 herdadas da matriz de inadimplência + portería/vigilância e
comprador/sucessor, nomeadas porque a jornada as toca). Leitura: interesses ·
**vê / decide / paga-recebe / contesta** · proteção central.

| Parte | Interesses | Vê | Decide | Paga / recebe | Contesta | Proteção no desenho |
|---|---|---|---|---|---|---|
| 1. Proprietário residente em mora | Moradia, sair da dívida sem espiral, não ser exposto | Só a própria dívida discriminada | Canal, pagar/abonar, promessa, acordo, hardship, contestar | Capital + juros no teto (+ honorário só com fundamento) | Valor, juros, pagamento não aplicado, dado pessoal | Privado por construção; pausa em disputa; acordo sustentável |
| 2. Residente em dia | Serviço funcionando, não subsidiar invisível | Própria conta + agregado do conjunto | Assembleia: orçamento, política, pronto pago | Cuota cheia/pronto pago orçado; recebe agregado de recuperação | Orçamento, condonação sem competência, falta de gestão | Subsídio visível em agregado, nunca delação nominal |
| 3. Proprietário ausente/investidor (P5) | Ativo e renda preservados, saber à distância | Estado formal da unidade, paz y salvo | Acordo à distância, apoderado, venda | Saldo da unidade mesmo com inquilino | Valor, delegação, paz y salvo | Canal remoto + carta registrada; inquilino não é mensageiro |
| 4. Inquilino longo prazo (P6) | Morar sem herdar dívida alheia nem punição do dono | Só recorte delegado do seu período | Aceitar/revogar delegação, pagar cuota delegada | Cuota delegada ao condomínio (D20); aluguel fora do app | Cobrança fora do período/delegação | Sem histórico do dono; essencial nunca restringido |
| 5. Inquilino temporário/hóspede | Estadia sem ser cobrado por dívida do anfitrião | Nada de dívida | Nada na jornada | Nada ao condomínio pela jornada | Cobrança indevida na portería | Fora da jornada; taxa de uso é do anfitrião |
| 6. Consejo | Caixa e regra igual, sem virar cobrador nominal | Só agregado: % mora, aging, recuperação, provisão | Acordo >12, castigo, política, restrição com RPH | Não paga; aprova uso de fundo/condonação com alçada | Gestão do administrador | Schema sem campo nominal na visão rotina |
| 7. Administrador (pessoa) | Cumprir a lei e o RPH sem passivo pessoal | Caso completo do seu conjunto | Acordo, hardship, prejurídico, certificação, paz y salvo | Assina; responde com culpa leve presumida (Ley 675) | Instrução ilegal de consejo/assembleia | Pacote de evidência + gate G-MOR antes de consequência |
| 8. Administradora L1 | Recaudo e reputação em vários conjuntos | Fila por conjunto; multi-conjunto só KPI agregado | Operação da régua dentro da política | Honorário de contrato; êxito nunca por exposição | Meta que exija pressão ilegal | Sem cruzar dado pessoal entre conjuntos; log Ley 2300 |
| 9. Contador / revisor fiscal | Verdade contábil, provisão por evidência | Aging, provisão, castigo (revisor só leitura) | Política de deterioro com o conjunto | Não paga; certifica números | Maquiagem de % mora | Provisão ≠ perdão; castigo não extingue dívida |
| 10. Advogado de cobro (classe condomínio) | Recuperar com título válido e honorário claro | Só casos com engagement ativo | Estratégia processual com o administrador | Honorário discriminado; nunca pago direto pelo app (D20) | Expediente incompleto | Régua para em E6; sem cobrança paralela |
| 11. Plataforma GestiaPH + agente | Escalar sem virar instrumento de exposição | Sem acesso nominal de rotina; trilha e métricas | Policy engine, lint, kill-switch | Assinatura SaaS; erro do agente tem dono na trilha | Uso do produto para pressão ilegal | Bandas A/B/C/C⊘, sombra, ausência de função proibida |
| 12. Fornecedores afetados pelo caixa | Receber pelo serviço prestado ao conjunto | Só o próprio pagamento/CxP | Nada na jornada | Recebe do caixa do conjunto, nunca do devedor direto | Atraso do conjunto | Fundo/receita extra nunca mascara mora; caixa projetado visível |
| 13. Colaboradores afetados pelo caixa | Salário e condições sem depender de exposição de vizinho | Só o próprio pagamento/vínculo | Nada na jornada | Recebe do conjunto | Atraso salarial | Vigilante nunca cobra nem sabe de dívida |
| 14. Portería/vigilância · comprador/sucessor | Portería: trabalhar sem ser cobrador. Comprador: comprar sabendo o saldo | Portería: nada de dívida. Comprador: paz y salvo/ressalva | Portería: nada. Comprador: comprar com informação | Comprador solidário ao saldo da unidade (art. 29) | Portería: ordem ilegal. Comprador: paz y salvo falso | Tela sem campo de saldo; saldo segue a unidade, perfil não |

**Tensões e arbitragem (resumo):** em-dia financia devedor → agregado visível +
provisão, sem nome; administradora cobrada por caixa → métrica de processo, não de
pressão; advogado ganha por recuperação → acordo sustentável vale mais que quebra
rápida, honorário discriminado; consejo quer nomes → agregado + relação legal
autenticada quando a lei exige; inquilino sofre pelo dono → recorte delegado e
essencial intocável; plataforma quer escalar → autonomia com sombra e kill-switch.
Regra de arbitragem herdada: **visível em agregado, privada em nominal, decidida por
humano com fundamento registrado.**

---

## 10. Métricas de sucesso e de dano (sempre em par)

Nenhuma métrica de recuperação é lida sozinha: cada uma tem uma métrica de dano ao
lado, e dano acima do limiar **pausa e revisa**, mesmo que a recuperação suba.
Referências são de desenho para calibrar no piloto, não promessa de mercado.

| Sucesso | Fórmula / leitura | Dano pareado | Limiar de ação |
|---|---|---|---|
| Pago até o vencimento | % cuotas pagas até D (e até pronto pago) | Opt-out de lembrete / reclamação de lembrete | Opt-out sobe 2 meses → revisar cadência/copy E0 |
| % mora e días de cartera | Saldo vencido ÷ presupuesto mensal; saldo ÷ (presupuesto anual ÷ 360); saudável <5% e <15d | Contato fora da janela/cadência (meta **0**) e contato a terceiro (meta **0**) | Qualquer 1 caso = incidente, congela envio e revisa |
| Recuperação 30/60/90 | Recebido de vencidos ÷ saldo vencido no início do período | Reclamação procedente de cobrança /1.000 contatos (meta ≈0) | >2/1.000 no mês → auditoria de templates e ligações |
| Promessas cumpridas | Pagas na data ÷ promessas vencidas | Promessa extraída em ligação sem confirmação no app (meta 0) | Cumprimento <50% = régua promete demais, não pessoa "ruim" |
| Acordo sustentável | Acordos cumpridos ÷ firmados (90d); recaída >30d em 6 meses pós-acordo | Quebra de acordo (alerta >25%) e saída mensal total ignorada na simulação | Quebra >25% = acordo mal dimensionado; revisar entrada/prazo |
| Tempo até acordo | Mediana de dias do 1º vencimento ao acordo assinado | Tempo de resposta humana a pedido (SLA 1 dia útil) | SLA estourado em >10% dos pedidos → fila humana subdimensionada |
| Contestação resolvida bem | Tempo de decisão (≤10 dias úteis) e % procedentes | Cobrança/juros sobre valor em disputa (meta **0**) | Procedente alto = erro de liquidação a corrigir na origem |
| Custo de cobrança | Horas + jurídico ÷ recuperado | Jurídico aberto sem E5 completo/gate (meta 0) | Jurídico só quando compensa e com expediente completo |
| Contato efetivo | % casos >30d com contato humano registrado em 15d | Revisão-carimbo do humano (aprovar sem abrir pacote) | Carimbo detectado = decisão automatizada, rebaixa autonomia |
| Hardship que volta | % planos temporários que convertem em acordo/al día | Abandono após pedir hardship; dado sensível coletado (meta 0) | Abandono alto = plano ou tom errados, revisar com FDE em campo |

**Experimentos:** A/B só de clareza (ordem da informação, canal preferido, horário
dentro da janela) com métrica de dano como guardrail e parada automática; nunca
randomizar intensidade de pressão, ameaça, frequência acima do teto ou tratamento de
quem declarou hardship/contestação. Resultado de experimento nunca vira perfil de
pessoa; vira template versionado aprovado por humano.

**Alertas precoces à administradora (L1):** bucket 31–60 cresce 2 meses seguidos;
% mora cruza 8%; promessas cumpridas <50%; caixa projetado <1 mês de gastos fixos por
causa da mora; reclamação procedente ou opt-out em alta. Alerta mostra causa provável
e fila priorizada — nunca dispara cobrança sozinho.

---

## 11. Anti-padrões proibidos e aceite verificável

Proibido por ausência de função (herdado + jornada): lista/ranking de devedores ·
bloqueio de essencial/acesso · mensagem a vizinho/família/empregador/grupo ·
ameaça e prazo falso · fora de horário/frequência ou após opt-out · robô de ligação ·
multa automática além dos juros do teto · anatocismo · recusar abono parcial ·
fundo/receita extra cobrindo mora individual · score visível a consejo/residente/
portería · agente negociando/fechando acordo · vigilante cobrador · reter paz y
salvo com saldo zero ou emitir limpo com saldo aberto · cobrar valor contestado ·
vender/ceder dado de devedor · pagamento a terceiro pelo app na jornada (D20) ·
dark patterns do §1.

Aceite (testável):
1. Cross-papel: consejo agregado sem nome, portería sem campo de saldo, residente só
   a própria unidade, inquilino só o recorte delegado, advogado só o caso, L1 sem
   cruzar conjuntos.
2. Cadência: contato fora de janela/frequência/opt-in é bloqueado e o bloqueio fica
   no log; após contato direto, 1 canal/7 dias e 1 contato/dia são teto de banco.
3. Template fora do lint (§5.1) não salva; WhatsApp de mora sem valor no corpo;
   toda mensagem tem saída e identificação.
4. Juros nunca acima do teto versionado, nunca sobre juros, valor contestado ou
   saldo de acordo em dia; exemplo §6.1 fecha ao peso como caso de teste.
5. Nenhum acordo fora da política, desconto, hardship, restrição, prejurídico,
   jurídico, castigo ou paz y salvo sem decisão humana registrada (B/C); silêncio
   nunca aprova; revisão-carimbo detectável.
6. Contestação pausa cobrança/juros do valor disputado no ato; decisão em 10 dias
   úteis ou aceita por silêncio da gestão; sem juros retroativos.
7. Perfil/score explicável (top-3 fatores), contestável, com expiração; nenhuma
   fonte proibida (§2.2) entra no cálculo; pedir hardship/contestar não piora perfil.
8. D20: nenhum fluxo da jornada paga terceiro pelo app; link só cobra valor devido
   ao condomínio, recalculado no clique, com imputação visível e recibo imediato.
9. Métricas de dano (§10) no mesmo dashboard das de sucesso, com limiar que pausa
   envio persuasivo e rebaixa autonomia quando estourado.

**Encaixe:** régua/log/templates = B1.5 (M54 Ley 2300) sobre B1.3 (cartera M8+M45) e
B1.4 (recaudo M9), canal B1.1 (M74 Baileys opt-in, D6), jurídico/expediente B2.2
(M22), autonomia transversal (policy engine, sombra, trilha), ocupação dois ramos
para P5/P6. Sem módulo novo nesta frente: é a camada de jornada do módulo de
cobrança sobre a fatia de mora já desenhada.

---

## Números crus

9 estágios E0–E8 · 5 sobrepostos que pausam a régua · 6 perfis P1–P6 (P6 dividido
em inquilino delegado × proprietário solidário) · 5 canais (app, WhatsApp Baileys
opt-in, email, ligação humana, carta) · cadência máx. 1/dia, 2/semana, 72h entre
toques, 1 canal/7 dias após contato direto, seg–sex 8–18h · 21 templates centrais
T-00…T-20 + 35 variantes por perfil · 10 mecanismos de psicologia com trava ética ·
14 partes na matriz · acordo entrada 10/20/30%, até 6/12/>12 parcelas com alçada,
graça 5d, exemplo $1.251.840 em 6 × $208.640 · contestação pausa + decisão em 10
dias úteis · hardship pausa 1–3 meses · bandas A/B/C/C⊘/D com 0 acordo/desconto/
jurídico automático · 10 pares de métricas sucesso×dano · teto de juros 1,5×IBC
≈2,16%/mês dez/2026 · prescrição 5+5 anos · D20 só pagamento do condomínio no app ·
gate G-MOR antes de consequência em tenant real.

**Assinatura:** C — System Designer · C — FDE (frente jornada do módulo de cobrança,
sob coordenação da Lume, 2026-12-12). Cobrar é ajudar a pagar: memória e fricção
para o agente, juízo e consequência para o humano, dignidade para todos.
