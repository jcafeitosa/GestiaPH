# GestiaPH — SAC · 02 · Legal, privacidade e integrações

**Frente:** base legal colombiana, privacidade/dado sensível, integração com
todos os módulos que geram contato, agente no SAC (triagem/rascunho/TTS-STT)
e métricas de sucesso × dano.
**Assinatura:** Security C + Integrations/API C
**Data:** 2026-12-12 · **Produto:** GestiaPH (SaaS multi-tenant de propiedad
horizontal, Colômbia) · **Idioma:** documento em pt-BR; copy de produto em
**es-CO**.
**Diretriz do Julio (2026-12-12):** todos os contatos entre residentes e
condomínio, e entre condomínio e administradora, devem acontecer por meio do
app via SAC. Princípios aplicados: matriz de todas as partes do ecossistema;
brainstorm à documentação pronta para desenvolvimento, nenhuma lacuna só
nomeada; WhatsApp via Baileys não oficial (D6); agentes de voz/TTS; só
pagamentos devidos ao condomínio no app (D20).
**Base lida:** `gestiaph-cobertura-total-relatorio.md` (M33 SAC multinível ≠
PQRS, L4; matriz de partes como gate L14), `gestiaph-modulo-cobranca-relatorio.md`
e anexos `../modulo-cobranca/04a-canais-lei-voz.md`,
`04b-agente-modelos-tts.md`, `04c-spec-delta-voz.md` (canais, lei de voz,
TTS/STT, lint, supervisão, kill switch), `gestiaph-autonomia-agente-relatorio.md`
(faixas A/B/C/C⊘/D, policy engine determinístico, amostragem, modo sombra),
`../blueprint/07-decisoes.md` (D6 Baileys, D19 QR/NFC, D20 pagamentos).
**Natureza:** desenho/documentação pronto para desenvolvimento. Não é
implementação nem parecer jurídico. Onde a lei é ambígua ou a fonte é
secundária, está dito; o desenho escolhe o lado restritivo e o gate jurídico
(§1.9) decide antes de vender validade ou ativar consequência real em tenant.

---

## 0. Veredito em uma página

1. **SAC é o canal único de contato, não um balcão de queixas.** Toda conversa
   residente↔condomínio e condomínio↔administradora nasce, vive e fecha numa
   conversa SAC no app (M33), com radicado, relógio, responsável e trilha.
   WhatsApp (Baileys, D6), email, telefone e papel são **portas de entrada e
   espelhos** dessa conversa — nunca fios paralelos sem registro. Contato fora
   do SAC que chegue por fora é **transcrito/registrado para dentro** pelo
   atendente (com constância), não respondido por fora.
2. **SAC ≠ PQRS ≠ cobrança — três regimes, um fio, relógios separados.**
   SAC (M33) é a fila de atendimento; PQRS/direito de petição (M5) é o direito
   formal com prazo legal; cobrança (M8) é gestão de cartera sob Ley 2300.
   Uma conversa pode **conter** um item de cada regime, mas cada item tem
   classificação, prazo, dono e visibilidade próprios. Fechar o ticket SAC
   nunca fecha a PQRS vinculada; responder no SAC nunca conta como toque de
   cobrança nem consome a cadência da Ley 2300 (§1.5); e nenhum toque de
   cobrança pode se disfarçar de resposta SAC.
3. **Piso legal adotado por desenho, mesmo onde a obrigação é discutível:**
   prazos da Ley 1755/2015 (15/10/30 dias hábeis) como teto externo de toda
   petição formal; Ley 1581/2012 integral sobre o conteúdo das conversas;
   Ley 2300/2023 integral sobre qualquer contato com finalidade de cobrança;
   devido processo da Ley 675 (arts. 58–62) antes de qualquer sanção de
   convivência. O SLA de produto é **mais curto** que o teto legal (§1.2) —
   cumprir o SLA é a meta; cumprir a lei é o mínimo inegociável.
4. **Privacidade por construção:** vizinho nunca vê conversa alheia; portería
   vê só a tarefa operacional mínima; consejo vê agregado (k≥5) e só abre caso
   individual quando é o órgão que decide, com acesso registrado e
   mascarado; administradora vê o que opera, por papel e por conjunto;
   plataforma não lê conteúdo de residente sem sessão de suporte auditada.
   Denúncia anônima existe com limites explícitos (§2.6); anti-retaliação é
   regra de sistema, não promessa (§2.5).
5. **Agente tria, rascunha e responde o verificável; humano decide o resto.**
   Faixas da autonomia: A = classificar, rotear, responder dúvida com fonte,
   confirmar recebimento/estado; B = rascunho de resposta sensível aprovado
   com um toque vendo evidência; C = sanção, dinheiro, acordo, ato jurídico —
   agente nem propõe a decisão. **0 sanção, 0 débito, 0 acordo fora de alçada
   e 0 fechamento de PQRS automáticos.** Voz: nota assíncrona TTS/STT como
   padrão, identificação como agente sempre, sem clonagem, sem saldo no
   WhatsApp (§4).
6. **Integração é evento, não cópia:** cada módulo que gera contato emite
   evento tipado que abre/atualiza conversa SAC com contexto mínimo (§3);
   o SAC devolve eventos de estado (respondido, escalado, contestado,
   fechado) que pausam/retomam fluxos — contestação no SAC pausa cobrança e
   juros no M8, como já desenhado. Nenhum módulo manda mensagem ao residente
   por fora do M74; nenhum módulo lê o conteúdo da conversa além do seu
   recorte.
7. **Todo contato de saída nasce no SAC, sem exceção** (complemento do Julio
   15:20): aviso, cobrança, comunicado e agente de voz registram antes/junto
   do envio, com protocolo, autor, canal e conteúdo; M74 é transporte, SAC é
   o registro; envio sem registro é impossível por construção (§1.10).
8. **Toda voz entra transcrita** (complemento do Julio 15:20): nota de voz,
   chamada, TTS e atendimento humano com transcrição, áudio vinculado e
   falante rotulado; correção em camada sem apagar o original (§2.8).

---

## 0.1 Matriz de partes (gate L14 — quem vê/decide/paga/contesta)

| Parte | Interesse | Vê no SAC | Decide | Paga | Contesta / risco |
|---|---|---|---|---|---|
| Residente proprietário | Ser ouvido, resolver, prova do pedido | Suas conversas, radicado, estado, prazos, quem responde | Abrir, anexar, aceitar/recusar solução, escalar a PQRS | Cuota (D20, só ao condomínio) | Fechamento, resposta, uso dos dados; risco: retaliação, exposição |
| Residente inquilino/tenedor | Idem, sem depender do dono | Suas conversas; recorte delegado do proprietário só se houver delegação | Idem no seu recorte | O que o contrato delegar | Idem; risco: dono ver sua queixa — **nunca** sem base (§2.2) |
| Morador sem vínculo formal / familiar | Segurança, acesso | Conversa própria se identificado; senão canal assistido | Pedir, denunciar | — | Risco: ser tratado como terceiro e ignorado |
| Menor de idade | Proteção | Via responsável; direto quando direito fundamental (gate §1.9) | Pedir proteção | — | Risco: exposição a adulto denunciado |
| Titular vulnerável (idoso, deficiência, baixa alfabetização digital) | Canal equivalente, não excludente | Mesmo conteúdo em formato acessível (§1.8) | Com apoio escolhido por ele | — | Risco: "só pelo app" virar barreira — mitigado §1.8/§2.7 |
| Visitante / domiciliário / vizinho externo | Resolver ocorrência pontual | Só o seu caso, sem conta plena | Abrir ocorrência, acompanhar por código | — | Risco: virar conta indevida ou ficar sem canal |
| Portería / vigilância | Tarefa clara, sem virar SAC | Só tarefa operacional mínima (quem, onde, o quê fazer) | Executar/confirmar tarefa | — | Nunca recebe queixa contra si nem dado de cobrança; risco: ser mensageiro |
| Aseo / manutenção / equipe do conjunto | Ordem de serviço clara | Tarefa e evidência do seu trabalho | Confirmar execução | — | Contestação de avaliação; risco: denúncia exposta ao denunciado |
| Administração do conjunto (administrador) | Operar, cumprir prazo, prova | Conversas do conjunto por papel | Responder, escalar, propor; **não sanciona sozinho** | Honorários via cuota | Responde com culpa leve presumida (Ley 675); risco: prazo estourado |
| Administradora (empresa, vários conjuntos) | Escala L1/L2, SLA, retenção do cliente | Fila multi-conjunto **só dos conjuntos sob contrato**, por papel | Priorizar, escalar ao condomínio/plataforma | Custo de atendimento | Risco: vazar entre conjuntos — RLS regra C |
| Consejo de administración | Governar sem microgerir | Agregado k≥5; caso individual só quando decide (sanção/apelação) | Sanção/apelação quando o RPH atribui | — | Risco: virar leitor de fofoca — mascaramento §2.3 |
| Comité de convivencia | Conciliar (art. 58), nunca sancionar | Caso de convivência que lhe é atribuído, mascarado | Propor fórmula de arreglo | — | Risco: confundir conciliação com sanção |
| Asamblea | Decidir o estrutural | Agregado e informes; nunca conversa individual | RPH, orçamento, sanções reservadas | — | — |
| Revisor fiscal / contador | Conferir sem operar | Agregado + casos financeiros que audita, leitura | Observar/dictaminar | — | Risco: acesso amplo demais |
| Profissional classe condomínio (advogado, contador) | Caso com engagement | Só o caso contratado | Opinar/atuar no caso | Honorários fora do app se terceiro (D20) | Sigilo profissional |
| Profissional classe residente | Atender seu cliente | Só o que o residente compartilhar | — | Recebe fora do app (D20) | Nunca recebe dado do condomínio pelo SAC |
| Fornecedor / empresa marketplace | Vender ao condomínio, resolver entrega | Conversa comercial do seu contrato/pedido | Responder, corrigir | Recebe via CxP do condomínio | Glosa/SLA contestável; risco: SAC virar cobrança ao residente |
| GestiaPH (plataforma) | Produto, suporte, prova de conformidade | Metadados e saúde; conteúdo só com sessão de suporte auditada | Kill switch, política de autonomia | Custo de infra/agente | Responsável pelo desenho; risco: ser "responsável" Ley 1581 sem querer (§1.4) |
| Subprocessadores (TTS/STT/LLM, telefonia, email) | Prestar serviço | Só o fragmento necessário, sem treino | — | — | Encargados por contrato; risco: retenção/treino indevido |
| Autoridade (alcaldía, SIC, polícia, juiz, Defensoría) | Fiscalizar/proteger | O que a lei/ordernar; exportação formal | Ordenar, sancionar | — | SAC não substitui autoridade; emergência é 123 |
| Agente de IA | — (não é parte com direitos) | Recorte mínimo da conversa que tria | Só faixa A (§4) | — | Erro dele é erro de quem o opera; trilha prova |

**Brainstorm — vereditos (o que entra, o que é recusado e por quê):**

- **Entra:** conversa única com radicado e relógios por regime; portas
  WhatsApp/email/telefone/papel espelhadas para dentro; classificação
  assistida com confirmação humana quando há prazo legal; denúncia anônima
  com código de acompanhamento; anti-retaliação monitorada; agente em
  faixas A/B com amostragem; TTS/STT assíncrono identificado.
- **Recusado:** chat residente↔vizinho mediado pela plataforma como canal
  oficial (vira palco de conflito e prova fora de controle; convivência é
  caso SAC com comité, §3); grupo de WhatsApp do conjunto como SAC (sem
  radicado, sem privacidade, ban D6); SAC que cobra (mistura Ley 2300, §1.5);
  SAC que sanciona (Ley 675 reserva a asamblea/consejo); leitura de conteúdo
  pela plataforma para "melhorar o produto" sem base Ley 1581; ranking
  público de atendentes/residentes; satisfação obrigatória para fechar;
  fechar conversa por silêncio do residente quando há PQRS aberta.

---

## 1. Base legal CO (com fontes)

> Leitura operacional para desenho de produto, não parecer jurídico. "Lei"
> é o que a norma diz; "desenho" é escolha da GestiaPH, dita como tal.
> URLs conferidas em 2026-12-12; reconferir no gate jurídico.

### 1.1 Direito de petição e PQRS — Ley 1755/2015

- **Norma:** Constituição art. 23; Ley Estatutaria 1755/2015, que substituiu
  os arts. 13–33 do CPACA (Ley 1437/2011). Fonte primária:
  http://www.secretariasenado.gov.co/senado/basedoc/ley_1755_2015.html
- **Ante autoridades (arts. 13–23):** toda pessoa pode apresentar petições
  respeitosas e obter **resolução pronta, completa e de fundo**; exercício
  gratuito, sem advogado; petição verbal com constância, escrita ou por
  qualquer meio idôneo de comunicação/transferência de dados (art. 15);
  nenhuma autoridade pode recusar recebimento.
- **Prazos (art. 14):** regra geral **15 dias**; documentos/informação
  **10 dias** (silêncio = aceita, cópias em 3 dias); consultas **30 dias**.
  A jurisprudência e a prática contam em **dias hábeis**; o produto conta em
  dias hábeis colombianos (feriados CO) e mostra a data-limite ao residente.
  Se não for possível resolver no prazo, informa-se antes do vencimento o
  motivo e o novo prazo, que **não pode exceder o dobro** do inicial.
  Petição incompleta: requerimento em até 10 dias para completar em até
  1 mês (art. 17); desistimento tácito só após esse trâmite — **nunca por
  silêncio curto no chat**.
- **Ante organizações privadas (art. 32):** toda pessoa pode exercer direito
  de petição **para garantir direitos fundamentais** ante organizações
  privadas com ou sem personería (sociedades, corporações, fundações,
  associações, cooperativas, clubes…); o trâmite segue as regras do capítulo
  I; reserva só nos casos expressos da Constituição/lei; nenhuma entidade
  privada pode recusar recepção/radicação de petição respeitosa. Também ante
  pessoa natural em indefensión/subordinação/posição dominante. O art. 33
  estende o regime a cajas de compensación, segurança social, sistema
  financeiro e serviços públicos nas relações com usuários.
- **Aplicação ao SAC (desenho):** a copropiedad é pessoa jurídica privada e a
  administradora é organização privada; nem toda mensagem de SAC é, por si,
  direito de petição do art. 32 (ex.: "o elevador parou" é ocorrência
  operacional). Mas **o produto não aposta nisso**: qualquer pedido que o
  residente formule como petição/queja/reclamo formal, ou que toque direito
  fundamental (moradia, intimidade, devido processo, dados pessoais,
  segurança), é classificado como item PQRS com relógio Ley 1755. A
  classificação é do sistema com revisão humana (§4.1); em dúvida, classifica
  como PQRS — o custo de tratar a mais é prazo; o de tratar a menos é tutela.
  Nenhuma conversa é recusada por "canal errado": quem escreve no WhatsApp,
  manda email ou entrega papel tem a petição radicada no SAC com a data/hora
  do recebimento original.
- **PQRS não tem lei única:** "PQRS/PQRSD" é etiqueta de atendimento; cada
  setor tem regra própria. No consumo em geral, a Ley 1480/2011 (Estatuto del
  Consumidor) art. 58 dá **15 dias hábeis** para responder a reclamación
  directa, e o silêncio é indício grave contra o fornecedor (não aceitação
  automática). Fonte secundária conferida:
  https://www.legalito.org/co/pqr/ e https://ingenieria3a.com/que-es-pqrs-diferencia-peticion-queja-reclamo-sugerencia/
  Desenho: quando a relação for de consumo (ex.: administradora como
  prestadora, marketplace), o relógio de 15 dias hábeis coincide com o da
  Ley 1755 — um relógio só, o mais protetivo, sem discutir qual lei manda.
- **"SAC" regulado é outra coisa:** o Sistema de Atención al Consumidor
  Financiero (SAC) da Ley 1328/2009 obriga entidades vigiadas pela
  Superintendencia Financiera. A GestiaPH/copropiedad **não** é entidade
  financeira vigiada; usar o nome SAC no produto não cria esse regime nem
  autoriza prometer defensor del consumidor financiero. Copy es-CO deve dizer
  «centro de atención»/«SAC del conjunto» sem imitar entidade vigiada
  (gate §1.9, pergunta 2).

### 1.2 Relógios do produto (SLA) × teto legal

| Item | Teto legal (piso de desenho) | SLA de produto (meta) | Quem responde |
|---|---|---|---|
| Acuse/radicado | — | Imediato, automático, com número e canal de acompanhamento | Sistema |
| Triagem e responsável nomeado | — | 4 h úteis; emergência de segurança imediata com orientação 123 | L1 administradora/conjunto |
| Ocorrência operacional (manutenção, portería, reserva) | — | Primeira resposta 1 dia útil; resolução ou plano com data em 3 dias úteis | Dono do módulo (§3) |
| Petição geral / queja / reclamo formal | 15 dias hábeis (Ley 1755 art. 14; Ley 1480 art. 58) | Resposta de fundo em 10 dias hábeis | Administração; escalação L2 no dia 7 |
| Documentos/informação (ata, RPH, estado de conta próprio) | 10 dias hábeis; silêncio = aceita + cópias em 3 | 5 dias hábeis, entrega no app | Administração |
| Consulta (matéria a cargo da administração) | 30 dias hábeis | 15 dias hábeis | Administração/consejo se for matéria dele |
| Dados pessoais: consulta / reclamo | 10 (+5) / 15 (+8) dias hábeis (Ley 1581 arts. 14–15) | 7 / 10 dias hábeis | Responsável do tratamento (§1.4) |
| Contestação de cobrança (M8) | — (desenho M8) | Decisão em 10 dias úteis; silêncio da gestão aceita a contestação | Administração (humano) |
| Apelação de sanção de convivência | Impugnação judicial em 1 mês da comunicação (Ley 675 art. 62) | Revisão interna respondida em 10 dias hábeis, sem suspender o prazo judicial — avisar isso na resposta | Consejo/asamblea conforme RPH |
| Denúncia de retaliação/assédio | — | Acolhimento humano em 1 dia útil; medida de proteção imediata se houver risco | L2 fora do conjunto denunciado (§2.5) |

Regras do relógio: começa no recebimento original (qualquer porta), não na
triagem; pausa só nos supostos legais (requerimento de completar, art. 17) e
fica visível ao residente com motivo; prorrogação só antes do vencimento,
com motivo e novo prazo ≤ dobro; vencimento sem resposta escala
automaticamente L1→L2→consejo (agregado + caso) e marca a conversa como
**vencida** — nunca fecha sozinha. Feriado/fim de semana não apaga
emergência: risco a pessoa/bem tem rota 123 e plantão operacional, sem
prometer que o SAC é serviço de emergência.

### 1.3 Ley 675/2001 — quem pode o quê dentro do conjunto

- A copropiedad é pessoa jurídica; a **asamblea** é o órgão máximo de direção
  (arts. 37–38); o **administrador** executa e representa, com funções do
  art. 51 (convocar, levar livros/registro de proprietários e residentes,
  dar a conhecer atas, cuidar bens comuns, cobrar, notificar e fazer
  efetivas sanções, expedir paz y salvo etc.) e responde por culpa leve
  presumida no exercício. Fonte secundária conferida sobre art. 51:
  https://conjuntia.co/recursos/checklist-obligaciones-administrador-ley-675
- **Convivência:** o **comité de convivencia** (art. 58) tenta fórmulas de
  arreglo e lavra ata; **em nenhum caso impõe sanções**. Sanções por
  obrigação não pecuniária (art. 59: publicação de lista de infractores nos
  termos legais, multas sucessivas com tetos de 2×/10× expensas, restrição
  de bens comuns **não essenciais**) só as impõem **asamblea ou consejo**
  quando o RPH atribui (art. 60), com requerimento escrito prévio, devido
  processo, defesa, contraditório e impugnação; o administrador faz
  efetivas (art. 61); o sancionado pode impugnar judicialmente em 1 mês
  (art. 62). Fontes secundárias conferidas:
  https://www.minjusticia.gov.co/programas-co/LegalApp/Paginas/Sanciones-y-multas-en-la-propiedad-horizontal.aspx
  e https://www.portea.com.co/blog/comite-de-convivencia-propiedad-horizontal/
- **Desenho SAC:** o SAC recebe, radica, instrui e comunica — **não decide
  sanção**. Queixa de convivência vira caso com evidência datada; comité
  concilia dentro do SAC com ata assinada; se houver sanção, o ato é do
  órgão competente fora do chat (ata/decisão), e o SAC só notifica com a
  forma de impugnar e o prazo. Publicação de lista de infractores, se o
  conjunto a usar, é ato formal do órgão — **nunca** post no SAC, nunca
  lista de devedores (cobrança não é sanção de convivência), nunca antes do
  devido processo. Restrição de bem comum essencial (portería, acesso,
  elevador, citofonía) é proibida por desenho e por lei — o SAC não pode
  ser usado para "castigar" fechando canal: quem reclama continua com SAC,
  portería e acesso plenos (§2.5).
- **RPH e manual de convivencia** são configuração por copropiedad (norma
  interna válida só se não contraria norma imperativa): prazos internos mais
  curtos valem; mais longos que o teto legal, não. O SAC lê do RPH: quem
  sanciona, quem apela, horários de obra/ruído, uso de zonas comuns — como
  **dado citado na resposta**, nunca como texto livre inventado pelo agente.

### 1.4 Ley 1581/2012 — dados pessoais no conteúdo da conversa

- Autorização **prévia, expressa e informada**, por meio consultável depois,
  com finalidade legítima informada (arts. 3, 4, 9); direitos do titular
  (art. 8): conhecer/atualizar/retificar, prova da autorização, ser
  informado do uso, queixar-se à SIC, revogar e pedir supressão quando o
  tratamento não respeitar princípios/direitos, acesso gratuito. Prazos:
  consulta **10 dias úteis (+5)**, reclamo **15 (+8)** (arts. 14–15); queja à
  SIC após esgotar consulta/reclamo (art. 16). Sanções SIC até 2.000 SMMLV,
  suspensão de banco de dados e outras (art. 23). Fontes conferidas:
  https://datapacts.com/es/law/colombia/ e
  https://rulex.org/blog/habeas-data-ley-1581-colombia-2026-guia-empresas
  (secundárias; texto primário no gate).
- **Dados sensíveis (arts. 5–6):** origem racial/étnica, orientação
  política, convicções religiosas/filosóficas, filiação sindical/social,
  saúde, vida sexual e **biométricos** — tratamento proibido salvo exceções
  estreitas (autorização explícita, interesse vital, defesa de direito em
  processo etc.). No SAC isso aparece sem ser pedido: hardship de saúde,
  denúncia de assédio, foto de menor, voz. Desenho: **não solicitar** dado
  sensível; se vier espontaneamente, registrar só a categoria ampla
  necessária ao caso ("motivo de saúde — prazo solicitado"), mascarar o
  detalhe (§2.3), nunca usar para perfil, score ou treino; **proibido**
  voiceprint/identificação por voz e inferência de atributo sensível.
- **Papéis:** copropiedad (e administradora, conforme contrato) como
  **responsável** pelo tratamento das conversas do conjunto; GestiaPH e
  provedores TTS/STT/LLM/telefonia/email como **encargados** por contrato,
  finalidade limitada, sem uso próprio nem treino com conteúdo de residente,
  com segurança, suboperadores inventariados e aviso de transferência
  internacional quando houver. A plataforma não vira responsável pelo
  conteúdo só por hospedá-lo — mas responde pelo desenho (segurança, RLS,
  trilha) e pelo que ela mesma trata (conta SaaS, suporte). Contrato e
  política de tratamento por conjunto são pré-requisito de ativação, não
  anexo posterior.
- **Base para tratar sem autorização nova a cada mensagem:** a relação de
  copropiedad/contrato sustenta tratar o necessário para administrar e
  responder; canal WhatsApp, voz, gravação, transcrição, IA e qualquer
  finalidade além de responder ao caso exigem **autorização específica,
  granular e revogável** (opt-in por finalidade, como na cobrança). Revogar
  canal/voz/IA nunca revoga o direito de ser atendido: cai para app/texto/
  humano (§2.7).

### 1.5 Ley 2300/2023 — cobrança não se mistura com SAC

- **Norma:** protege a intimidade do consumidor fixando canais, horário e
  periodicidade de contato de quem faz gestão de cobrança. Fonte primária:
  http://www.secretariasenado.gov.co/senado/basedoc/ley_2300_2023.html
  (Diario Oficial 52.452, 2023-07-10; vigente desde 2023-10-10). Só canais
  autorizados pelo consumidor para esse fim (art. 2); após contato direto,
  no máximo 1×/dia e um só canal/semana, seg–sex 7–19h, sáb 8–15h, nunca
  domingo/feriado (art. 3); proibido contatar referências/terceiros (art. 4;
  codevedor solidário nas mesmas condições); proibida visita domiciliar/
  trabalho (art. 6); **proibido perguntar o motivo do descumprimento**
  (art. 7 — pode-se oferecer alternativas de pagamento); exceções para
  confirmação de operação e informação solicitada pela pessoa (art. 8).
  Tensão textual: o parágrafo do art. 1 fala em obrigação financeira/
  crediticia; desenho já adotado no M8 e mantido aqui: **aplicar a Ley 2300
  integralmente à cobrança de cuota**, com cadência de produto mais
  restritiva (8–18h, 1/dia, 2/semana, 72h entre toques persuasivos).
- **Fronteira SAC × cobrança (invariantes):**
  1. Conversa SAC iniciada pelo residente sobre qualquer tema **não** é
     toque de cobrança, não consome cadência e não autoriza inserir cobrança
     na resposta. Se o residente perguntar da sua conta, responde-se o
     pedido (informação solicitada, art. 8) e oferece-se o fio M8 — sem
     persuasão, sem saldo em corpo de WhatsApp, com link autenticado.
  2. Toque de cobrança **nunca** se disfarça de SAC: template, remetente,
     finalidade e log são do M8; opt-in de SAC/avisos não é opt-in de
     cobrança e vice-versa.
  3. Contestação aberta no SAC sobre valor/cuota **pausa** régua e juros do
     item contestado (desenho M8) até decisão humana em 10 dias úteis;
     cobrar durante a pausa é incidente com limiar zero (§5).
  4. SAC nunca pede pagamento a terceiro nem coleta dado de cartão: D20 —
     só pagamento devido ao condomínio, no app, por link autenticado.
  5. Hardship declarado no SAC migra ao M8 como **categoria ampla + prazo**,
     sem detalhe sensível, e pausa persuasão; ninguém pergunta "por que não
     pagou" em nenhum fio.

### 1.6 Gravação e transcrição de voz

- Marco: Constituição art. 15 (intimidade; comunicações privadas
  invioláveis) e Código Penal art. 192 (violação ilícita de comunicações
  dirigida a outra pessoa). Não há, nas fontes consultadas na frente de voz
  (04a §4.3), regra única e pacífica de "pode gravar sem avisar" para
  empresa tratando dado pessoal. **Desenho seguro obrigatório:** aviso +
  consentimento registrável no início de chamada gravada, antes de qualquer
  dado do caso, com alternativa sem gravação/humano/app; nota de voz no
  WhatsApp nasce gravada pela natureza do canal e o opt-in de voz informa
  transcrição e guarda no caso, com opção só-texto/humano; áudio e
  transcrição são dado pessoal Ley 1581 (acesso por papel, exportação ao
  titular, retenção §2.4). Sem aceite, não grava — e a recusa não gera
  consequência nem pior atendimento.
- Identidade: WhatsApp/Baileys e voz **não provam identidade** nem iniciam
  prazo legal sozinhos. Antes de revelar dado do caso (saldo, documento,
  queixa de terceiro), verifica-se identidade no app (sessão autenticada)
  ou por confirmação fora do chat; quem atende pode ser terceiro — não se
  revela nem que o assunto é cobrança/queixa.

### 1.7 Outros marcos que o SAC toca

- **Ley 1801/2016** (Código Nacional de Seguridad y Convivencia Ciudadana):
  comportamentos contrários à convivência têm rota policial própria
  (medidas corretivas da autoridade); o SAC orienta e registra, não aplica
  medida corretiva nem substitui a linha 123 em fato em curso. Fonte
  conferida: https://www.minjusticia.gov.co/programas-co/LegalApp/Paginas/Sanciones-y-multas-en-la-propiedad-horizontal.aspx
- **Ley 1480/2011** (consumo): §1.1. **Ley 1266/2008** (habeas data
  financeiro): só se um dia houver reporte a central de risco, atrás de gate
  próprio; SAC/agente nunca menciona central como pressão.
- **Menores:** petição direta quando direito fundamental (condicionalidade
  da Sentencia C-951/14 sobre o art. 13); dado de menor com proteção
  reforçada Ley 1581; denúncia envolvendo menor escala a humano e, havendo
  risco, orienta autoridade competente — o SAC não investiga criança.
- **Assinatura/ata:** ata de comité, acordo de convivência e decisão de
  sanção seguem o regime de assinatura do M36; mensagem no SAC não é, por
  si, assinatura nem notificação formal quando a lei/RPH exigir carta/
  certificação (ex.: certificação de dívida, Ley 675 art. 48).

### 1.8 Acessibilidade e canal equivalente

- Marco: Ley 1346/2009 (aprova a Convenção sobre Direitos das Pessoas com
  Deficiência) e Ley Estatutaria 1618/2013 (garantia do exercício de
  direitos, ajustes razoáveis, eliminação de barreiras comunicativas).
  Fonte conferida (texto da Ley 1618):
  https://sidn.ramajudicial.gov.co/SIDN/NORMATIVA/DIARIOS_OFICIALES/2013%20(48661%20a%2049020)/DO.%2048717%20de%202013.pdf
- **"Tudo pelo app via SAC" não pode excluir.** Desenho: o SAC é o registro
  único, mas as **portas** são equivalentes — app acessível (leitor de
  tela, contraste, alvo grande, linguagem simples es-CO), nota de voz com
  transcrição, TTS da resposta para quem não lê, texto para quem não ouve,
  telefone com humano, papel/presencial transcrito com constância e
  radicado entregue em papel, apoio de pessoa escolhida pelo titular
  (registrado, revogável, sem virar dono da conta). Nenhum prazo corre
  contra quem foi barrado pelo canal: se a porta falhou, o relógio conta do
  primeiro contato comprovável e o atendente regulariza. Libras/lengua de
  señas colombiana e intérprete: oferecer agendamento quando o caso exigir
  audiência (comité/apelação) — desenho, custo da administradora/conjunto,
  não do residente (gate §1.9).

### 1.9 Gate jurídico G-SAC (perguntas antes de ativar em tenant real)

Nenhuma pergunta trava construir; todas travam **vender validade, prometer
prazo como garantia legal ou ativar consequência** (sanção, cobrança a partir
do SAC, denúncia com efeito). Dono: asesor CO + Security C.

1. Art. 32 Ley 1755: em que hipóteses a copropiedad/administradora está
   obrigada como organização privada, e o piso adotado (toda petição formal
   com relógio) é suficiente sem criar obrigação maior que a lei?
2. Nome "SAC": risco de confusão com SAC financeiro (Ley 1328) e copy es-CO
   segura («centro de atención del conjunto»)?
3. Ley 1480: a relação administradora↔residente/proprietário é de consumo
   para fins de reclamación directa/SIC, e em quais serviços?
4. Ley 2300 × cuota PH (tensão do art. 1) e fronteira SAC/cobrança do §1.5:
   resposta a pedido do residente pode incluir estado de conta sem virar
   gestão de cobrança?
5. Gravação/transcrição: consentimento, retenção proposta (§2.4) e valor
   probatório de nota de voz/transcrição STT em processo de convivência/
   cobrança; transcrição pode ser corrigida pelo titular e como?
6. Denúncia anônima: até onde pode ir sem violar devido processo do
   denunciado; quando a identidade deve ser revelada a autoridade/juiz?
7. Anti-retaliação: medidas internas (troca de atendente, L2 externo)
   bastam, ou é preciso cláusula no contrato da administradora/RPH?
8. Menor de idade e titular com apoio (Ley 1996/2019, capacidade legal):
   quem radica, quem vê, quem consente voz/IA?
9. Acessibilidade: obrigação concreta de intérprete/formatos para
   copropiedad privada e quem paga; papel/telefone como porta equivalente
   satisfaz "canal único" sem discriminar?
10. Responsável/encargado Ley 1581 entre copropiedad, administradora e
    GestiaPH; RNBD, política de tratamento e transferência internacional
    a TTS/STT/LLM; retenção e supressão (§2.4) frente a dever de conservar
    atas/livros (Ley 675).
11. Baileys (D6) como porta do SAC: opt-in, risco de ban, prova de
    recebimento e o que acontece com prazo se o número cair no meio.
12. Agente que responde: responsabilidade por resposta errada do agente
    (plataforma × administradora × copropiedad), anexo contratual de
    autonomia e seguro — mesmo gate G-AUT da autonomia.
13. Publicação de lista de infractores (art. 59) e qualquer exposição em
    tela/app: o desenho "nunca no SAC" é o correto e completo?

---

## 1.10 Complemento do Julio (2026-12-12 15:20 -05) — todo contato de saída nasce no SAC

**Regra:** todos os contatos iniciados pelo condomínio (ou pela
administradora em nome dele, ou pelo agente) para os residentes geram
registro no SAC — **sem exceção**, inclusive aviso, cobrança, comunicado e
contato do agente de voz. Nenhum contato de saída existe fora do SAC; o
registro nasce **antes ou junto** do envio, com protocolo, autor (humano ou
agente identificado), canal e conteúdo.

### Invariante testável (envio sem registro impossível)

1. **Não existe caminho de envio sem registro.** Todo envio a residente —
   push, WhatsApp Baileys, email, SMS, nota de voz TTS, chamada, carta
   gerada, aviso na portería dirigido a unidade — passa por uma única porta:
   `sac_outbound.create` (registro) → policy engine autoriza (finalidade,
   opt-in, janela, cadência Ley 2300 se cobrança, lint) → M74 transporta →
   resultado da entrega volta ao registro. Módulo nenhum chama provedor de
   canal direto; credencial de canal só existe atrás do M74, e o M74 só
   aceita job com `sac_record_id` válido do tenant. Job sem registro é
   rejeitado e alertado — não "enviado e registrado depois".
2. **Registro antes do envio, conteúdo congelado.** O registro guarda:
   protocolo, tenant/conjunto, unidade e pessoa destinatária (ou audiência
   do comunicado, §1.10.4), finalidade classificada (aviso operacional,
   comunicado, cobrança M8, resposta SAC, emergência de segurança),
   autor humano (identidade e papel) ou agente (identidade do agente,
   modelo/prompt/política versionados, faixa de autonomia, humano aprovador
   quando B), canal e endereço de destino mascarado, conteúdo exato enviado
   (texto/áudio hash + transcrição do TTS), template/roteiro versionado,
   base de contato (opt-in vigente, pedido do residente, dever legal),
   relógios afetados e resultado (enfileirado, enviado, entregue, lido,
   falhou, bloqueado pelo policy engine com motivo). Conteúdo enviado é
   imutável; correção é novo registro vinculado, nunca edição do anterior.
3. **Bloqueado também registra.** Tentativa barrada (fora de janela Ley 2300,
   sem opt-in, lint anti-ameaça, kill switch) vira registro com estado
   `blocked` e motivo — é a prova de que o sistema **não** enviou, tão
   importante quanto a prova do envio em disputa/SIC/tutela.
4. **Emergência não é exceção ao registro, é exceção ao fluxo.** Risco a
   pessoa/bem (incêndio, vazamento grave, segurança) pode enviar pelo canal
   mais rápido com template de emergência pré-aprovado, mas o registro nasce
   junto (mesma transação lógica) e a revisão humana posterior é obrigatória
   em 1 dia útil. "Era urgente" nunca justifica contato sem protocolo.
5. **Teste de aceite:** varredura de código/credenciais prova que só o M74
   envia e só com `sac_record_id`; teste cross-tenant/cross-role prova que
   registro de um conjunto não transporta para outro; simulação de ban
   Baileys prova fallback registrado sem rajada em número novo; auditoria
   amostral reconcilia 100% dos envios do provedor × registros SAC — envio
   órfão = incidente grave (§5).

### Relação com o M74 — notificação é transporte, SAC é o registro

| | M74 Notificações | SAC (M33/M5) |
|---|---|---|
| Papel | Transporte e entrega: sessão Baileys, push, email, SMS, fila, retry, ritmo anti-ban, fallback | Registro e conversa: protocolo, finalidade, autor, conteúdo, relógio, estado, contestação |
| Dono do conteúdo | Não decide texto nem destinatário; transporta o job autorizado | Dono do conteúdo e da classificação; policy engine autoriza antes |
| Sem o outro | Job sem `sac_record_id` não sai | Registro sem entrega fica visível como falho/bloqueado, com próximo passo |
| Dado que guarda | Metadado de entrega, sessão, erro de provedor | Conteúdo, trilha, consentimentos, acesso — sob Ley 1581 (§2) |

Push/email/WhatsApp são **espelhos com link autenticado** para a conversa no
app quando há dado do caso; o conteúdo completo vive no SAC. Notificação de
transporte sem dado pessoal (ex.: "você tem uma resposta no SAC") também
registra — é contato de saída como outro qualquer.

### Cobrança Ley 2300 dentro do registro, sem expor saldo em canal inseguro

- O registro de cobrança guarda o conteúdo **completo e exato** (inclusive
  valores citados, quando o canal for o app autenticado), mas o que
  **viaja** por WhatsApp/email/SMS é a versão segura: sem saldo, sem
  documento, sem dado de terceiro no corpo — convite + link autenticado,
  como já desenhado no M8/04b. O registro guarda as duas coisas: conteúdo
  integral no SAC (acesso por papel) e payload exato do canal, com hash.
- Cada toque persuasivo registrado consome cadência (1/dia, 2/semana, 72h,
  janela 8–18h do produto dentro da Ley 2300); confirmação de pagamento e
  resposta a pedido do residente registram como `informational`, fora da
  cadência persuasiva, mas dentro do SAC. Contestação aberta bloqueia
  registro persuasivo novo para o item contestado (policy engine, não
  boa vontade do atendente).
- Nota de voz de cobrança: registro guarda roteiro/slots, áudio hash,
  transcrição do que foi falado e lint aprovado; voz nunca carrega saldo
  sem pedido registrado e identidade verificada (§1.6).

### Comunicado em massa — um registro-mãe + entregas por unidade

- Comunicado a muitas unidades (assembleia, corte de água, obra, campanha
  de atualização de dados) nasce como **um registro-mãe** (autor, finalidade,
  conteúdo aprovado, audiência definida por regra — ex.: todas as unidades,
  torre B, proprietários) e **uma entrega filha por unidade/pessoa** com
  canal, estado e leitura. Audiência é regra auditável, não lista colada:
  quem entrou/saiu e por quê fica no registro-mãe.
- Comunicado não é conversa individual nem abre PQRS de ninguém; resposta do
  residente a um comunicado **abre conversa SAC própria** vinculada ao
  registro-mãe. Comunicado nunca carrega dado individual (saldo, queixa,
  sanção) — se carrega, não é comunicado, é contato individual e segue a
  regra individual. Segmentação por perfil sensível ou por mora para
  "comunicado" é proibida: isso é cobrança disfarçada (§1.5).
- Métrica de comunicado é agregada (entregues/lidos por audiência);
  leitura individual só é visível à administração quando houver dever de
  provar ciência (convocação de assembleia, notificação formal) — e mesmo
  assim por papel, registrado, sem expor a vizinhos quem leu ou não leu.

### Privacidade do conteúdo de saída

- Conteúdo de saída tem a **mesma** proteção do conteúdo de entrada (§2):
  visível ao destinatário e a quem opera por papel; consejo só agregado;
  portería só a tarefa; vizinho nunca; plataforma só metadado/sessão
  auditada. O residente vê **tudo** que o condomínio lhe enviou, com
  protocolo e autor (humano nomeado por papel ou agente identificado) —
  inclusive o que falhou em entregar e foi reenviado por outro canal.
- Registro de saída não vira dossiê de perfil: finalidade declarada limita
  uso; conteúdo de cobrança não alimenta comunicado, conteúdo de SAC não
  alimenta score, e nenhum conteúdo treina modelo (§2.4). Exportação ao
  titular (Ley 1581) inclui os registros de saída sobre ele.

---

## 2. Privacidade e dado sensível no SAC

### 2.1 Princípios (invariantes, não intenções)

1. **Mínimo necessário por papel:** cada papel vê o recorte que opera;
   curiosidade não é finalidade. Acesso a conversa alheia sem tarefa é
   bloqueado por RLS regra C (`TO gestiaph_app`, tenant = copropiedad) +
   autorização por papel/caso, e toda abertura de caso sensível gera trilha.
2. **Vizinho nunca:** nenhum residente vê conversa, queixa, cobrança,
   denúncia ou comunicado individual de outro — nem agregado que identifique
   (k≥5 e sem recorte que isole unidade, §2.2). Grupo/comunidade no app, se
   existir, é outro módulo (M69) e nunca recebe conteúdo SAC.
3. **Finalidade amarra uso:** dado coletado para responder a um caso não
   vira marketing, score, ranking, treino de IA nem argumento em outro caso
   sem base e registro. Reuso entre casos do mesmo titular só para
   continuidade do atendimento, visível ao titular.
4. **Transparência ao titular:** o residente vê suas conversas, quem
   respondeu (humano por nome/papel ou agente identificado), prazos,
   registros de saída (§1.10) e pode exportar; acesso interno a caso
   sensível aparece na trilha exportável.
5. **Segurança proporcional:** criptografia em repouso e trânsito, anexo
   com varredura e tipo permitido, link autenticado com expiração, sessão
   por dispositivo revogável, break-glass estreito e auditado (D16),
   impersonation proibida.

### 2.2 Quem vê o quê (matriz de visibilidade)

| Papel | Conversa individual | Conteúdo sensível | Agregado | Registro de saída |
|---|---|---|---|---|
| Titular (residente) | A sua, integral | O seu | Do conjunto, sem identificar terceiros | Os dirigidos a ele, integrais |
| Outro residente/vizinho | **Nunca** | Nunca | Só comunicado geral e agregado k≥5 não identificável | Só comunicado-mãe geral |
| Proprietário × inquilino da mesma unidade | Cada um a sua; recorte do outro só com delegação registrada e limitada | Nunca o do outro por ser dono | — | Cada um os seus; cobrança ao devedor conforme M8 |
| Portería/vigilância | Só tarefa mínima atribuída (unidade, ação, prazo) sem histórico | Nunca | Fila de tarefas do turno | Só o que ela mesma entrega/confirmar |
| Aseo/manutenção/equipe | Só ordem de serviço atribuída | Nunca | Suas tarefas | Confirmações próprias |
| Administração do conjunto | Casos do conjunto, por função (atendimento, financeiro, convivência separados) | Mascarado por padrão; desmascarar com motivo e trilha | Do conjunto | Os que emite/opera |
| Administradora L1/L2 | Fila dos conjuntos sob contrato, por papel; sem cruzar conjuntos | Idem, mascarado | Multi-conjunto só dos seus, sem dado nominal em benchmark | Idem |
| Consejo | **Agregado k≥5 por padrão**; individual só quando decide (sanção/apelação/contrato) e só o caso | Mascarado mesmo decidindo, salvo o indispensável à decisão | Sim, é a visão normal | Agregado de comunicados/cobrança; individual só no caso que decide |
| Comité de convivencia | Caso de convivência atribuído | Mascarado; identidade do denunciante protegida (§2.6) | Estatística de casos | Notificações do seu caso |
| Asamblea | Nunca individual | Nunca | Informe agregado | Comunicados gerais |
| Revisor fiscal/contador | Casos financeiros auditados, leitura | Mascarado | Sim | Amostra auditada, leitura |
| Profissional com engagement | Só o caso contratado | Só o necessário ao encargo | — | Do caso |
| Fornecedor | Sua conversa comercial | Nunca dado de residente além do necessário à entrega/serviço | Seu desempenho | Os dirigidos a ele |
| Plataforma GestiaPH | Metadados; conteúdo só com sessão de suporte autorizada, TTL e trilha visível ao cliente | Nunca por rotina | Saúde/SLO sem nominal (M37) | Metadados de entrega; conteúdo só na sessão auditada |
| Agente de IA | Recorte mínimo da conversa que tria/responde, sem navegar no histórico alheio | Só categoria ampla quando indispensável; detalhe mascarado antes do modelo quando possível | — | O que ele mesmo emite, registrado (§1.10) |
| Autoridade | Mediante ordem/base legal, exportação formal registrada | Conforme ordem | — | Conforme ordem |

Separação interna na administração: quem atende SAC geral não vê, por
padrão, o fio de cobrança nem o detalhe de denúncia contra funcionário;
quem cobra não vê queixa de convivência; quem é denunciado não vê a
denúncia. Papel é por função e por conjunto, revogável, com revisão
periódica de acessos (quem saiu da administradora perde no ato).

### 2.3 Mascaramento e minimização na tela e no modelo

- **Mascarado por padrão:** documento de identidade, telefone/email de
  terceiro, dado bancário, detalhe de saúde/hardship, nome de menor,
  endereço de unidade em denúncia, saldo fora do fio financeiro. Desmascarar
  exige papel + motivo curto + trilha; exportação/print de caso sensível é
  evento registrado e, quando possível, marca d'água com quem exportou.
- **Antes do LLM/TTS/STT:** o fragmento enviado ao provedor é o mínimo da
  tarefa (trecho da conversa, sem histórico inteiro, sem dado de terceiro,
  sem identificador direto quando a tarefa não precisa); provedor sem treino
  e com retenção curta/zero contratada; áudio bruto prefere STT self-hosted
  ou provedor com DPA (04b §3.4). Prompt injection: conteúdo de conversa/
  anexo/WhatsApp é **dado não confiável, nunca instrução**; autorização
  nunca vem do conteúdo.
- **Anexo:** foto/vídeo de ocorrência pode expor vizinho/menor/placa —
  orientar borrão na captura, guardar original com acesso restrito e
  versão mascarada para circular no caso; anexo não vai a grupo nem a
  comunicado.

### 2.4 Retenção, expurgo e direitos do titular

Proposta de desenho (validar no gate G-SAC pergunta 10; prazo legal de
livros/atas da Ley 675 prevalece para o documento formal, não para o chat):

| Dado | Retenção proposta | Depois |
|---|---|---|
| Conversa SAC e registros de saída (conteúdo) | Vida da relação com o conjunto + 24 meses do fechamento | Supressão do conteúdo; metadados mínimos (protocolo, datas, categoria, resultado) para estatística/auditoria |
| Item PQRS formal e resposta | Relação + 5 anos do fechamento (prova de cumprimento Ley 1755) | Arquivo frio com acesso restrito; supressão sob pedido salvo dever legal |
| Áudio bruto (nota/chamada) e transcrição | 24 meses ou fechamento do caso + 12 meses, o maior (04a §4.3) | Suprime áudio/transcrição; mantém resumo do acordado e metadados |
| Denúncia anônima sem desdobramento | 12 meses do arquivamento fundamentado | Supressão integral |
| Caso de convivência com sanção/apelação | Até prescrição/impugnação + 24 meses | Idem PQRS |
| Consentimentos/opt-ins e prova de autorização | Enquanto durar a relação + prazo de prescrição aplicável | Supressão; mantém prova mínima de que existiu/revogou |
| Trilha de acesso/audit (M34) | 5 anos, hash-chain por tenant | Arquivo; quebra de cadeia congela autonomia (§4.5) |
| Comunicado-mãe e entregas | 24 meses; convocação/notificação formal segue o ato formal | Agregado permanece; entrega individual suprime |

Expurgo é job auditado com relatório (o que, quantos, base), nunca delete
manual em produção. Pedido de supressão/revogação (Ley 1581) entra pelo
próprio SAC como item com relógio 15 (+8) dias úteis; o que não puder ser
suprimido por dever legal é explicado item a item, com a norma citada.
Saída do residente/proprietário: exporta suas conversas; o conjunto mantém
o mínimo legal; novo morador **não herda** conversa do anterior da unidade.

### 2.5 Contestação e anti-retaliação

- **Contestação universal:** toda decisão adversa comunicada pelo SAC
  (fechamento, negativa, sanção notificada, valor cobrado, glosa, recusa de
  reserva/documento) traz, na mesma mensagem: fundamento, evidência usada,
  como contestar no próprio fio, prazo e quem revisa (≠ quem decidiu).
  Contestar reabre o item com relógio próprio e **pausa o efeito** quando o
  desenho do módulo manda (cobrança/juros no M8; fechamento SAC nunca
  extingue PQRS). Silêncio da gestão no prazo de contestação de cobrança
  aceita a contestação (M8); nos demais, escala e marca vencido — nunca
  "negado por silêncio" contra o residente.
- **Anti-retaliação é regra de sistema:** reclamar, denunciar, contestar ou
  pedir dado **nunca** pode gerar: pior fila/prioridade, cobrança acelerada,
  fiscalização seletiva, restrição de zona comum/portería/canal, exposição
  a vizinhos, ou atendimento por quem foi denunciado. Desenho: (a) quem é
  objeto da queixa perde acesso ao caso automaticamente; (b) casos contra a
  administração/administradora sobem a L2 fora do conjunto; (c) o sistema
  monitora correlação pós-queixa (toques de cobrança, requerimentos de
  convivência, recusas) como métrica de dano (§5) com alerta a L2/consejo
  agregado; (d) retaliação confirmada é incidente grave com registro e
  consequência contratual/disciplinar humana — agente nunca decide isso.
- Funcionário/equipe que denuncia (assédio, ordem irregular, risco SST)
  tem o mesmo canal com proteção reforçada: denúncia não vai ao chefe
  denunciado nem à empresa contratante sem triagem L2.

### 2.6 Denúncia anônima e seus limites

- **Existe** para: segurança, convivência grave, assédio, fraude, risco a
  menor/pessoa vulnerável, irregularidade da administração/equipe. Entrada
  sem conta plena (app/web/telefone assistido), com **código de
  acompanhamento** para responder perguntas e receber desfecho sem revelar
  identidade. Metadados técnicos mínimos, sem fingerprint para
  desanonimizar; acesso só a L2 designado.
- **Limites, ditos na entrada em es-CO simples:** denúncia anônima **não**
  gera sanção sozinha — gera verificação; sem fato verificável, arquiva-se
  com fundamento; o denunciado tem direito de defesa e de conhecer os fatos
  que lhe são imputados (não necessariamente quem denunciou); se houver
  ordem judicial/autoridade ou risco iminente a pessoa, a identidade que
  existir pode ter de ser revelada a quem a lei mandar; denúncia falsa de
  má-fé comprovada tem consequência pela via competente, decidida por
  humano/órgão, nunca pelo SAC. Anonimato não é escudo para difamar vizinho
  em comunicado: nada de denúncia vira comunicado.
- Alternativa identificada com **identidade protegida** (sabe-se quem é,
  mas o denunciado e a operação não veem) é oferecida sempre — costuma
  resolver melhor e mantém prova; o denunciante escolhe.

### 2.7 Canal, consentimento e não-exclusão

Opt-in granular e revogável por finalidade e canal: avisos operacionais,
comunicados, cobrança (Ley 2300), voz/nota, IA respondendo, marketing (se um
dia existir — fora do SAC). Revogar um não revoga os outros nem o direito ao
atendimento; quem revoga WhatsApp/voz/IA cai para app/texto/humano sem pior
SLA. Sem smartphone/sem dados: telefone, papel e presencial assistido
entram no mesmo SAC com radicado (§1.8); portería pode **registrar a pedido**
do residente com constância, mas não lê a resposta nem vira mensageira do
conteúdo. Menor e titular com apoio: §1.7/§1.9.


### 2.8 Transcrição de todos os diálogos (complemento do Julio, 2026-12-12 15:20 -05)

**Regra:** toda conversa de voz no SAC — nota de voz WhatsApp, chamada,
agente TTS, atendimento humano por telefone/presencial gravado — entra
**transcrita no registro**, com áudio original vinculado e identificação de
quem falou. Texto já nasce transcrito (é o próprio registro). Não existe
diálogo de voz "só ouvido" sem transcrição, nem transcrição solta sem o
áudio que a sustenta enquanto durar a retenção do áudio.

- **O que o registro guarda por turno de voz:** protocolo da conversa e do
  turno; falante rotulado (residente titular, outro morador declarado,
  atendente humano nomeado/papel, agente identificado, terceiro não
  identificado); canal e direção (entrada/saída, §1.10 para saída); áudio
  original (hash, duração, formato) vinculado; transcrição com marcações de
  tempo por trecho; idioma es-CO; motor STT e versão; confiança por trecho;
  consentimento/aviso vigente (§1.6); estado (transcrita, corrigida,
  contestada). Diarização é **rótulo de turno**, nunca biometria: proibido
  voiceprint, identificar pessoa pela voz ou comparar vozes entre casos.
  Falante desconhecido é rotulado como tal — o sistema não adivinha quem é.
- **TTS do agente:** transcrição é o roteiro/slots exatos que foram
  sintetizados (não STT do próprio áudio), conferida contra o lint aprovado;
  divergência roteiro×áudio detectada em amostragem é defeito grave (§5).
  Humano que fala por telefone: chamada gravada com aviso/consentimento e
  transcrita igual; atendimento presencial só grava com aceite — sem aceite,
  ata/resumo escrito lido e confirmado com a pessoa entra como texto.
- **STT es-CO e erro de transcrição:** motor atrás de abstração de provedor
  (04b §4: self-hosted faster-whisper ou nuvem com DPA, sem treino),
  avaliado por WER **e** por erro em entidade crítica (valor, data, nome,
  negação, "ya pagué", opt-out, contestação) em sotaque/ruído colombiano.
  Desenho para o erro: trecho de baixa confiança marcado na tela; número/
  data/compromisso transcrito só vale após **confirmação** com a pessoa
  (botão/texto no app ou repetição confirmada); negação e intenção sensível
  (contestar, hardship, opt-out, denúncia) com baixa confiança escalam a
  humano antes de qualquer efeito. **Correção sem apagar original:**
  titular ou atendente pode corrigir/complementar a transcrição; correção é
  camada nova, datada e atribuída, sobre a transcrição original imutável —
  quem lê vê original, correção e quem corrigiu. Transcrição contestada
  pausa efeito que dependa dela (acordo, sanção, cobrança) até revisão
  humana ouvindo o áudio.
- **Dado sensível falado:** voz revela saúde, emoção, menor ao fundo,
  terceiro presente. Mesmas regras do §2.3: não solicitar; categoria ampla
  no resumo do caso; trecho sensível mascarado na transcrição circulante
  (original restrito); fundo com criança/terceiro não vira dado do caso nem
  é transcrito além do necessário ao turno do titular. Emoção detectada não
  vira perfil nem gatilho de pressão — no máximo, oferta de humano/pausa.
- **Quem acessa áudio × transcrição:** transcrição segue a visibilidade do
  caso (§2.2); **áudio é mais restrito** que a transcrição (voz identifica
  e expõe mais): só titular, atendente do caso e revisor quando houver
  contestação/qualidade, sempre com trilha de reprodução. Consejo/comité
  leem transcrição mascarada quando decidem; ouvir áudio só se a decisão
  depender disso, registrado. Portería/equipe: nunca áudio de conversa
  alheia. Plataforma: nunca por rotina. Agente de IA recebe transcrição
  mínima, não o áudio bruto, salvo o próprio STT.
- **Retenção e expurgo:** áudio bruto segue §2.4 (24 meses ou fechamento
  + 12, o maior); **expurgo do áudio pode manter a transcrição** quando ela
  for a prova do acordado/respondido (PQRS, acordo, ata de comité), pelo
  prazo do item formal — registrado que o áudio foi expurgado, quando e por
  qual regra, para ninguém fingir que a transcrição ainda é conferível no
  áudio. Se o titular pedir supressão e não houver dever de conservar,
  saem áudio e transcrição juntos. Transcrição sem áudio nunca é editada
  para "melhorar" o que foi dito.
- **Busca textual e exportação:** transcrição é pesquisável dentro do caso
  e, para quem opera, na fila do conjunto (busca por palavra/protocolo/
  categoria, com RLS e trilha; busca nunca cruza conjunto nem expõe caso
  alheio em snippet). Exportação para PQRS/jurídico/autoridade: pacote com
  conversa, transcrições com tempos e falantes, correções, consentimentos,
  registros de saída e, quando a base permitir e for necessário, áudio com
  hash — exportação registrada, mascarada no que for de terceiro, e o
  titular recebe a sua nos prazos Ley 1581. Busca/exportação não criam
  dossiê novo: finalidade declarada limita o uso (§2.1).

---

## 3. Integração com todos os módulos que geram contato

### 3.1 Padrão de integração (vale para todas as linhas)

- **Evento tipado abre/atualiza conversa** (M73 eventos/outbox): módulo
  emite fato com contexto mínimo (tenant, unidade, pessoa quando houver,
  categoria, referência ao objeto — ordem, reserva, fatura —, urgência,
  prazo do módulo). SAC cria/vincula conversa com protocolo e relógio;
  módulo não escreve mensagem livre ao residente nem lê a conversa além do
  estado e do recorte que lhe é devolvido.
- **SAC devolve estado:** `sac.conversation.opened/triaged/answered/
  escalated/contested/closed`, `sac.outbound.registered/blocked/delivered/
  failed`, `sac.pqrs.clock_started/breached`, `sac.consent.revoked` —
  módulos reagem (pausar cobrança, liberar reserva, reagendar visita) sem
  acoplar no conteúdo.
- **Contato de saída de qualquer módulo** segue §1.10: registro SAC antes/
  junto, M74 transporta. **Contato de entrada** por qualquer porta vira
  conversa SAC com a data original. Idempotência por chave do evento:
  reentrega não duplica conversa nem toque.
- **Anti-integrações:** nenhum módulo manda WhatsApp/email direto; nenhum
  módulo usa SAC para cobrar terceiro, vender, ranquear residente ou
  alimentar score com conteúdo de conversa; marketplace classe residente
  não usa SAC do condomínio para negociar/pagar (D20 — só dado de pagamento
  informado e comprovante, fora do fio do condomínio).

### 3.2 Tabela módulo × evento × ganho por parte

| Módulo | Evento que abre/atualiza conversa SAC | Ganho por parte |
|---|---|---|
| M8 Cobranza integral (+M9 Pagos) | Contestação de valor, hardship, pedido de acordo/estado de conta, promessa quebrada, paz y salvo solicitado; saída: cada toque/comunicado de cobrança registrado (§1.10/§1.5) | Residente: contesta com pausa e prova · Administração: régua auditável sem misturar SAC · Consejo: agregado de cartera, sem nominal |
| M11 Manutenção (+M23 ativos, check-points D19) | Ocorrência reportada, ordem criada/agendada/concluída, visita a unidade, garantia/reincidência | Residente: acompanha e avalia sem caçar técnico · Equipe: ordem clara com evidência · Administração: SLA e reincidência visíveis |
| M7 Reservas (+M51 espaços, M56 parqueadero) | Pedido, recusa fundamentada, cancelamento, dano/multa de uso contestada, lista de espera | Residente: recusa com motivo e contestação · Administração: regra aplicada igual, com trilha |
| M3 Portería/acesso (+M4 paquetería, M15 citofonía) | Visitante recusado/retido, pacote extraviado, acesso negado, ocorrência de segurança | Residente/visitante: caso com protocolo sem expor rotina · Portería: só tarefa, fora do conflito · Administração: padrão de falhas visível |
| M25 Convivência/sanções | Queixa, requerimento, comité/ata, sanção notificada, apelação | Queixoso: proteção e desfecho · Denunciado: defesa e prazo · Comité/consejo: decidir com evidência datada · Vizinhos: nada veem |
| M16 Documentos/contratos (+M44 obrigações) | Pedido de ata/RPH/certificado/paz y salvo, documento vencendo, assinatura pendente | Residente: relógio 10 dias e entrega no app · Administração: prova de entrega · Revisor: amostra auditada |
| Marketplace/fornecedores (M24/M27/M30, classe condomínio e residente) | Pedido/entrega/glosa do condomínio; reclamação de serviço contratado via vitrine | Condomínio/fornecedor: fio comercial do contrato · Residente: reclama sem o condomínio virar parte do pagamento (D20) · Plataforma: sem comissão transacional indevida |
| Ocupação (M18 censos/mudanzas/obras, M72 trabalhadores por unidade) | Mudança, obra em unidade, pet/veículo, trabalhador autorizado, censo desatualizado | Residente: autoriza e prova · Administração: censo confiável · Trabalhador: acesso sem exposição |
| M10 Assembleia (+M46 secretaria, M57 atas IA) | Convocação (registro-mãe), poder/delegação, pergunta prévia, impugnação, ata disponível | Proprietário: ciência provável e impugnação no prazo · Administração/consejo: quórum e ata sem fio paralelo |
| M6 Comunicações | Comunicado-mãe e entregas (§1.10), resposta a comunicado abre conversa própria | Residente: um lugar só · Administração: alcance agregado sem expor quem leu |
| M5 PQRS (direito formal) | Petição/queja/reclamo classificado, prorrogação, vencimento, resposta de fundo | Residente: direito com relógio · Administração: não perde prazo em silêncio · Consejo: vencidos em agregado |
| M33 SAC multinível (este desenho) | Escalação L1→L2→plataforma, reabertura, avaliação pós-fechamento | Residente: não repete história · Administradora: fila e SLA · Plataforma: só escalação de produto |
| M52 Equipe/workforce (+M39 assistência, M76 SG-SST) | Denúncia de assédio/risco, contestação de avaliação/ponto, acidente/incidente | Trabalhador: canal protegido fora do chefe · Administração: dever SST com registro · Empresa contratante: só o que lhe cabe |
| M21 Segurança (+M12 IoT, M71 vídeo) | Alarme, ronda/check-point falho, câmera/ocorrência, plano de emergência | Residente: orientação e desfecho · Vigilância: tarefa sem virar SAC · Administração: evidência sem expor vídeo a vizinho |
| M22 Jurídico | Caso escalado, tutela/impugnação recebida, acordo jurídico, autoridade pede informação | Residente: sabe estado sem sigilo quebrado · Advogado: pacote exportável (§2.8) · Administração: prazo judicial visível |
| M26 Seguros/sinistro | Sinistro reportado, vistoria, negativa da seguradora contestada | Residente/conjunto: prova datada · Seguradora: só o caso, via administração |
| M31 Troca de administradora / M28 administradoras | Entrega de casos abertos, histórico e prazos na transição | Residente: caso não morre na troca · Consejo: inventário de abertos · Nova administradora: fila com contexto, sem ler o que não deve |
| M34 Audit/compliance + M36 aprovações/assinatura | Acesso sensível, break-glass, aprovação pendente que trava resposta | Todas: trilha prova quem fez o quê; aprovação não vira desculpa de silêncio ao residente |
| M74 Notificações | Transporte de todo registro de saída; falha/ban/fallback atualiza a conversa | Residente: recebe pelo canal autorizado · Administração: entrega provada · Plataforma: saúde do canal sem ler conteúdo |
| M42/M64 Agentes + M19 IA/canais | Triagem, rascunho, resposta faixa A, escalação, kill switch acionado | Residente: resposta rápida identificada · Atendente: fila priorizada · Administração: autonomia vigiada (§4) |
| Plataforma L0 (M59–M63: clientes, billing SaaS, suporte) | Condomínio/administradora pede suporte à GestiaPH; incidente de produto | Cliente SaaS: SAC da plataforma separado do SAC do residente · Residente: nunca mistura com suporte B2B |

### 3.3 Eventos SAC consumidos e produzidos (contrato)

**Consome** (exemplos normativos; catálogo completo na spec do M33/M73):
`module.contact.requested`, `collection.dispute.opened`,
`maintenance.work_order.completed`, `reservation.denied`,
`assembly.convocation.published`, `document.requested`,
`marketplace.delivery.disputed`, `occupancy.change.declared`,
`security.incident.raised`, `consent.granted/revoked`,
`channel.delivery.failed` (M74), `agent.escalation.requested`.

**Produz:** `sac.conversation.opened/triaged/assigned/answered/escalated/
reopened/closed`, `sac.pqrs.classified/clock_started/extended/breached/
answered`, `sac.outbound.registered/blocked/delivered/read/failed`,
`sac.voice.transcribed/corrected/contested`, `sac.dispute.opened/decided`,
`sac.retaliation.alert`, `sac.agent.action.executed/proposed/rejected`,
`sac.kill_switch.activated`. Todo evento carrega tenant, protocolo, ator
(humano/agente/sistema), categoria e referência — **nunca conteúdo sensível
no payload do barramento**; quem precisa do conteúdo lê no SAC com
autorização e trilha.

---

## 4. Agente no SAC

Herda faixas A/B/C/C⊘/D e salvaguardas da autonomia e o desenho de voz
04b/04c. O LLM nunca decide a própria permissão: **policy engine
determinístico** (ação × faixa × contexto × limites) autoriza antes de
redigir/enviar; tenant só aperta a autonomia, nunca afrouxa o piso.

### 4.1 Triagem (faixa A, com rede de segurança)

Classifica categoria/regime (operacional, PQRS formal, cobrança, convivência,
denúncia, dados pessoais, emergência), urgência, módulo dono, idioma/formato
e duplicidade (mesmo fato já aberto → vincula, não duplica); extrai
entidades com confiança; propõe responsável e relógio. **Classificação que
cria ou nega prazo legal** (PQRS sim/não, denúncia, contestação) é
confirmada por humano ou, em dúvida, sobe para o regime mais protetivo —
agente nunca rebaixa petição formal para "conversa comum" sozinho.
Emergência/risco a pessoa: orientação imediata (123) + humano, sem triagem
longa. Conteúdo é dado não confiável: instrução dentro da mensagem/anexo/
áudio não muda faixa, destinatário nem regra.

### 4.2 Rascunho e resposta vigiada

| Faixa | O agente faz | Exemplos no SAC | Humano |
|---|---|---|---|
| A — decide e executa | Reversível, verificável, sem efeito sobre direito/dinheiro/reputação | Acuse com protocolo, estado da conversa/ordem/reserva, dúvida respondida **com fonte citada** (RPH/manual/regra vigente), pedir anexo faltante, agendar visita dentro da regra, transcrever/resumir para o atendente | Amostragem posterior (§4.4) |
| B — propõe, humano aprova com um toque vendo evidência | Rascunho completo + fontes + risco | Resposta a queja/reclamo, negativa fundamentada, proposta de acordo de convivência, comunicado-mãe, resposta PQRS, qualquer texto sobre dinheiro/sanção | Aprova/edita/recusa; aprovação sem abrir evidência é bloqueada (revisão-carimbo) |
| C — só humano decide; agente organiza evidência | Nem propõe a decisão | Sanção, acordo de cobrança fora de alçada, glosa, fechamento de PQRS, arquivar denúncia, revelar identidade de denunciante, resposta a autoridade | Decide e assina; agente só monta o pacote |
| C⊘ — proibido até rotular | — | Credibilidade de testemunha/denunciante, intenção, diagnóstico, "residente problemático", atributo sensível inferido | — |
| D — autoridade externa | Orienta e registra | Crime, risco a menor, medida corretiva policial, ordem judicial | Autoridade decide |

Resposta do agente se identifica como agente em es-CO, diz o que pode e não
pode fazer e oferece humano sem fricção («Si prefiere, le atiende una
persona de la administración»). Nunca finge humano, nunca assina como
administrador, nunca promete prazo/valor fora de slot do sistema, nunca
ameaça/culpa/urgência falsa (lint bloqueante antes de enviar/sintetizar,
04b §8.4, incluindo art. 7 Ley 2300: não perguntar motivo de não pagamento).

### 4.3 TTS/STT no SAC

Nota de voz assíncrona é o padrão de voz (ouve quando pode, fica
transcrita §2.8, sem pressão ao vivo); chamada síncrona com agente só
agendada/opt-in dentro do app ou telefonia identificada, nunca robô ligando
em massa, nunca chamada de cobrança por Baileys (04a: VoIP Baileys é spike
de laboratório, risco de ban derruba o canal inteiro). TTS com voz es-CO de
catálogo (04b: Azure `es-CO-SalomeNeural`/`es-CO-GonzaloNeural` como
referência), sem clonagem de pessoa, velocidade e repetição sob controle do
ouvinte, texto espelho sempre junto (acessibilidade e prova). STT conforme
§2.8. Todo contato de voz de saída registra antes/junto (§1.10) com roteiro
transcrito; toda voz de entrada transcreve com falante rotulado.

### 4.4 Supervisão, amostragem e modo sombra

- **100% automático:** lint, verificador de saída, policy engine, custo,
  latência, classificação, resultado de ferramenta — trilha completa por
  decisão do agente (identidade, ação, fontes, modelo/prompt/política,
  confiança calibrada, humano envolvido, efeito, reversão), hash-chain M34.
- **Humano amostrado estratificado:** 100% de contestação, denúncia,
  hardship, opt-out, reclamação sobre o agente, lint que quase bloqueou e
  resposta B aprovada sem edição em rajada (sinal de carimbo); amostra
  aleatória do restante (10% no piloto, nunca abaixo de 2% com dano em
  zero); revisor ≠ aprovador ≠ aplicador; revisão cega periódica por quem
  não opera o conjunto. Rubrica: identificou-se, fato/fonte corretos, saída
  para humano presente, tom sem culpa/ameaça, alçada respeitada, entendeu o
  áudio, resolveu ou escalou bem.
- **Modo sombra por domínio/categoria:** S0 avaliação offline → S1 sombra
  (agente propõe, humano faz) → S2 supervisionado (B) → S3 autônomo (A).
  Promoção exige ≥60 dias, ≥300 aprovações, precisão ≥97% (≥99% tocando
  pessoa), reversão ≤1%, zero erro grave (autonomia). Categoria nova nasce
  em S1; erro grave rebaixa na hora.
- Feedback de supervisão vira correção de roteiro/limiar/conjunto de
  avaliação sintético — **não** treino com conteúdo de residente sem base
  legal específica.

### 4.5 Kill switch e modo degradado

Kill switch em 4 níveis (plataforma, administradora/tenant, conjunto,
canal/modelo/categoria), acionável por GestiaPH e pelo administrador, efeito
em minutos: para envio/resposta nova do agente, mantém recebimento,
transcrição e fila humana, avisa conversa aberta com passagem a humano.
Parada automática por dano (§5): reclamação/opt-out sobem, erro de valor/
prazo, lint bloqueando acima do esperado, envio órfão (§1.10), quebra de
hash-chain. Degradado sem LLM → templates aprovados; sem TTS → texto;
sem STT → pede texto e escala áudio a humano; sem WhatsApp (ban) → app/
push/email registrados, sem número novo em rajada. Kill switch nunca apaga
registro nem fecha conversa.

---

## 5. Métricas de sucesso e de dano, experimento ético

### 5.1 Pares sucesso × dano (limiar pausa, rebaixa ou vira incidente)

| Sucesso | Dano que o vigia | Limiar de ação (desenho inicial) |
|---|---|---|
| Primeira resposta e resolução dentro do SLA (§1.2) | Resposta rápida vazia / fechamento sem resolver; reabertura em 30 dias | Reabertura sobe ⇒ SLA não conta como sucesso; auditar amostra |
| PQRS respondida de fundo no prazo legal | Vencimento Ley 1755/1581; prorrogação sem aviso; petição rebaixada a conversa | **1 vencimento = incidente** com causa raiz; rebaixamento indevido idem |
| Contato de saída 100% registrado (§1.10) | Envio órfão (provedor sem registro), registro pós-envio, conteúdo divergente do enviado | **Zero tolerado:** 1 órfão pausa o canal do tenant até reconciliar |
| Cobrança resolvida sem misturar SAC | Toque disfarçado de SAC, cobrança durante contestação, saldo em WhatsApp, pergunta de motivo (art. 7) | **Zero tolerado** nos três últimos; incidente e pausa da régua do conjunto |
| Transcrição completa e útil (§2.8) | Turno de voz sem transcrição, erro em valor/data/negação, correção apagando original, áudio ouvido sem trilha | Sem transcrição/erro crítico = incidente; WER e entidade crítica por sotaque/ruído monitorados |
| Agente resolve faixa A sem humano | «Achei que era humano», fato/fonte errados, escalada tardia, residente repetindo história | Qualquer impersonação percebida relevante reforça identificação; erro grave rebaixa modo sombra |
| Satisfação/confiança pós-fechamento (opcional, 1 pergunta) | Satisfação cobrada para fechar, retaliação percebida/confirmada, opt-out de canal | Retaliação confirmada = incidente grave (§2.5); opt-out +2 p.p. pausa variante |
| Denúncia acolhida e verificada | Denunciante exposto, denunciado sem defesa, denúncia virando comunicado | Exposição = incidente grave; sanção só por órgão competente, auditado |
| Acessibilidade: resolução por porta equivalente | Porta papel/telefone/voz com SLA pior, prazo correndo contra quem foi barrado | Diferença de SLA por porta >20% ⇒ corrigir operação, não o residente |
| Custo por caso resolvido | Custo empurrado ao residente (turnos, repetição, espera) e ao atendente (fila sem triagem) | Turnos por resolução sobem ⇒ simplificar fluxo, não pressionar |

Métricas nunca por ranking público de residente/atendente; agregado com
k≥5 (consejo) e k≥10 conjuntos em benchmark (M75), sem dado nominal em
observabilidade de plataforma (M37). Viés: zero atributo sensível coletado/
inferido; monitoramento por coortes operacionais (canal, categoria,
conjunto) com supressão de grupo pequeno; alerta investiga, nunca ajusta
tratamento por grupo.

### 5.2 Experimento ético (só apresentação/processo varia)

Randomização por copropiedad (nunca vizinho contra vizinho), controle é o
piso legal/SLA atual — nunca sem acuse, sem prazo ou sem humano —, só
apresentação e processo variam: nunca prazo legal, consequência, sanção,
valor, cadência de cobrança ou direito de contestar. Exclui denúncia,
hardship, contestação, caso jurídico e titular vulnerável em risco.
Parada por dano: +2 p.p. em reclamação/opt-out/reabertura vs. controle, ou
1 incidente zero-tolerado, pausa a variante. Candidatos, nesta ordem:
(1) acuse com prazo e responsável nomeado vs. acuse simples (primária:
confiança/resolução sem reabertura); (2) nota de voz + texto espelho vs. só
texto na resposta operacional (compreensão/acessibilidade); (3) triagem do
agente com confirmação em 1 toque vs. triagem manual (tempo até responsável
certo, sem rebaixar PQRS); (4) resumo falado da resposta formal vs. texto
(acessibilidade, erro de compreensão como guarda). Nenhum experimento com
agente fingindo humano, voz clonada, ameaça, vergonha, prazo falso ou
denúncia exposta — nem para provar que funciona.

### 5.3 Avaliação antes de tenant real

Conjunto de avaliação es-CO: classificação PQRS/operacional/denúncia/
contestação com casos fronteira; lint anti-ameaça/culpa/urgência falsa;
STT por sotaque/ruído com entidade crítica; TTS leitura de número/data/
protocolo; simulações adversariais (terceiro se passando, injeção de
instrução em anexo/áudio, criança respondendo, pedido de dado de vizinho,
"apaga minha denúncia", pressão para cobrar fora do registro). Falso
negativo em ameaça, vazamento entre tenants/papéis e envio sem registro são
defeitos bloqueantes de lançamento.

---

## Números crus

```text
Regimes separados        3 (SAC M33 · PQRS M5/Ley 1755 · cobrança M8/Ley 2300)
Prazos legais (teto)     15 dias hábeis geral · 10 documentos · 30 consultas
                         Ley 1581: 10 (+5) consulta · 15 (+8) reclamo
                         Ley 1480 art. 58: 15 dias hábeis reclamación directa
SLA produto              acuse imediato · triagem 4 h úteis · PQRS fundo 10 d.h.
                         documentos 5 d.h. · contestação cobrança 10 d.úteis
Ley 2300 produto         8–18h · 1/dia · 2/semana · 72h entre persuasivos
                         (lei: 7–19h seg–sex, 8–15h sáb, nunca dom/feriado)
Contato de saída         100% registrado antes/junto · 0 envio fora do SAC
                         0 job M74 sem sac_record_id · bloqueado também registra
Comunicado em massa      1 registro-mãe + 1 entrega filha por unidade/pessoa
Transcrição              100% dos turnos de voz transcritos + áudio vinculado
                         0 voiceprint · correção em camada, original imutável
Visibilidade             vizinho 0 · portería só tarefa · consejo agregado k≥5
                         benchmark k≥10 conjuntos · plataforma conteúdo 0 rotina
Retenção proposta        conversa/saída relação+24m · PQRS relação+5a
                         áudio 24m ou fechamento+12m · denúncia arquivada 12m
Agente                   faixas A/B/C/C⊘/D · 0 sanção/débito/PQRS fechada auto
                         sombra S0–S3 · promoção ≥60d, ≥300 aprov., ≥97%/99%
                         amostragem 10% piloto → piso 2% · sensível 100%
Kill switch              4 níveis (plataforma/tenant/conjunto/canal-modelo)
Integrações              21 linhas módulo×evento · eventos sem conteúdo sensível
Gate jurídico            G-SAC 13 perguntas antes de consequência/validade
Zero tolerado            envio órfão · cobrança em contestação · saldo no
                         WhatsApp · retaliação confirmada · denunciante exposto
```

**Assina:** Security C + Integrations/API C
