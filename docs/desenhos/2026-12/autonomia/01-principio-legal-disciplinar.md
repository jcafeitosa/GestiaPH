# GestiaPH — Autonomia do agente: princípio, base legal CO e caso disciplinar (Frente 1/3)

**Times:** Security C + FDE C, sob a Lume no centro. **Data:** 2026-12-12.
**Insumos lidos:** `gestiaph-pontuacao-colaboradores-relatorio.md` + `../pontuacao/01–03`,
`gestiaph-faltas-consequencias-relatorio.md` + `../faltas/01–03` (204 faltas F-001–F-204,
4 níveis do Julio), `gestiaph-contestacao-pontos-relatorio.md` + `../contestacao/01–03`
(P1–P4, sistema propõe/humano decide).
**Natureza:** desenho de produto e fronteira de autonomia. **Não é parecer jurídico.**
Onde não há norma, está escrito **[DESENHO — sem norma]**; onde há, a fonte está citada.
Gate G-FAL/G1–G7 continua valendo: advogado trabalhista colombiano revisa antes de vender
validade jurídica ou ativar consequência real.

---

## 0. Tese em uma frase

> **O agente GestiaPH pode fechar sozinho apenas o que é reversível, verificável por evidência
> objetiva e sem efeito sobre direito, dinheiro, corpo ou reputação de pessoa identificável;
> tudo o que pune, paga, expõe, afasta, demite, glosa ou julga intenção/credibilidade é decisão
> de humano responsável identificado — o agente prepara, propõe, calcula prazo, preserva
> evidência e bloqueia atalho, mas nunca assina o efeito.**

Corolários que organizam o resto do documento:

1. **Autonomia é por ação, não por módulo nem por confiança no modelo.** A mesma tela pode ter
   um botão verde (gerar minuta) e um vermelho (impor suspensão). Classifica-se a *ação com
   efeito*, não a intenção de quem pediu.
2. **Um critério vermelho basta para escalar; não se faz média.** Ação reversível mas que julga
   credibilidade continua humana. Ação barata mas irreversível continua humana.
3. **Silêncio nunca cria punição, pagamento nem consentimento.** Silêncio do responsável pode
   estornar ponto a favor do colaborador (desenho já adotado na contestação); nunca firma
   sanção, glosa ou desconto.
4. **Quem responde é sempre uma pessoa jurídica/pessoa humana nomeável** (empregador,
   administrador Ley 675, empresa fornecedora). "O agente decidiu" não é sujeito de
   responsabilidade no direito colombiano — ver §2.3. Logo, toda ação com efeito jurídico
   precisa de um humano que a adote como sua, com motivação própria, não carimbo.
5. **Revisão humana de fachada = decisão automatizada.** Se o humano só clica "aprovar" sem
   ver evidência, sem poder discordar na prática e sem tempo/material para julgar, o desenho
   deve tratar o ato como automatizado e, portanto, proibido nas faixas âmbar/vermelha.
   **[DESENHO — sem norma expressa na CO; ver §2.2]**

---

## 1. Princípio e critérios de fronteira agente × humano

### 1.1 As quatro faixas

| Faixa | Nome | O agente pode | Humano | Exemplo |
|---|---|---|---|---|
| **A — Verde** | Agente fecha sozinho | Executar e registrar, com log/hash e desfazer disponível | Vê depois; pode reverter | Detectar QR ausente e abrir registro `pendente`; calcular prazo de descargos; estornar ponto por silêncio da gestão |
| **B — Âmbar** | Agente propõe, humano aprova antes do efeito | Montar proposta completa (evidência, fundamento, alternativa, risco) e travar execução | Aprova/recusa/edita com identidade registrada; sem aprovação, nada vale | Classificação sugerida da falta; minuta de pliego; proposta de glosa calculada |
| **C — Vermelha** | Humano decide, agente só assiste | Organizar dossiê, checar completude, alertar inconsistência; **não** recomendar desfecho como decisão nem pré-preencher assinatura | Decide com motivação própria e assina | Sanção, advertência formal, suspensão, terminación, substituição, credibilidade de testemunha |
| **D — Preta** | Nem agente nem humano da plataforma | Recusar/bloquear e rotear para a autoridade competente | Autoridade externa decide | Levantar fuero sindical (juiz), autorizar demissão com fuero de maternidade (inspetor), cancelar credencial de vigilante (SuperVigilancia), declarar crime |

Regra de leitura: **B e C diferem no que o agente pode pôr na mesa.** Em B, a proposta pode vir
pronta para sim/não porque o juízo restante é de conferência. Em C, apresentar "recomendação:
suspender 8 dias" já ancora o decisor e contamina a motivação exigida pelo art. 115; o agente
apresenta fatos, normas aplicáveis, faixas possíveis do RIT e lacunas — o desfecho nasce do humano.

### 1.2 Os 8 critérios, operacionalizados

Cada critério tem: pergunta-teste aplicável a uma ação nova, sinal verde, sinal vermelho e
consequência. Aplica-se na ordem; **qualquer vermelho ⇒ faixa B no mínimo; vermelho em
C2/C5/C6 (direito, responsabilidade, credibilidade) ⇒ faixa C ou D.**

#### C1 — Reversibilidade prática
- **Teste:** "Se estiver errado, consigo desfazer em ≤1 operação, sem custo para terceiros,
  sem janela em que o erro produza efeito, e o estado volta *exatamente* ao anterior?"
- **Verde:** rascunho, cálculo, alerta privado, registro `pendente`, congelar ponto contestado.
- **Vermelho:** mensagem já lida por residente, ponto já usado em faixa/reincidência, acesso
  revogado em turno em curso, documento já protocolado.
- **Consequência:** vermelho ⇒ B; se o efeito durante a janela atinge direito/dinheiro ⇒ C.

#### C2 — Efeito sobre direito de pessoa identificável
- **Teste:** "A ação cria, reduz, suspende ou extingue direito, dever, antecedente, reputação
  ou oportunidade de uma pessoa nomeável — ou muda o que ela pode contestar e em que prazo?"
- **Verde:** nenhum efeito externo; ou efeito só protetivo e a favor (congelar débito, abrir
  prazo de defesa, estornar por silêncio).
- **Vermelho:** advertência/antecedente, suspensão, multa, terminación, perda de turno/bônus,
  exposição de nome/falta, registro que vira reincidência, negação de acesso ao próprio processo.
- **Consequência:** vermelho ⇒ **C** (é o núcleo do art. 115, §2.1). Exceção estreita já
  desenhada: débito leve/média via A nasce `pendente`, congela na contestação e só confirma
  após janela/decisão humana — o agente nunca o torna firme sozinho contra contestação.

#### C3 — Dinheiro
- **Teste:** "Move, retém, desconta, glosa, fatura ou compromete valor — ou cria obrigação
  fiscal/contábil — acima de zero? Quem perde se o cálculo estiver errado?"
- **Verde:** simular, conciliar, apontar divergência, preparar documento sem transmitir.
- **Vermelho:** desconto em salário (multa art. 113), glosa em fatura, pagamento, retenção,
  emissão/transmissão fiscal à DIAN, compromisso de compra, bônus que vira salário.
- **Consequência:** vermelho ⇒ B para documento/cálculo conferível; **C** quando o valor é
  sanção, desconto de pessoa ou glosa contestável. Sem teto "pequeno demais para humano":
  multa de 1/5 de salário-dia é pequena e mesmo assim exige art. 115.

#### C4 — Segurança física
- **Teste:** "A ação muda quem está no posto, com arma/chave/acesso, ou a exposição de pessoas
  a risco — ou, ao contrário, *deixa* de agir diante de risco atual?"
- **Verde:** alertar humano de plantão, registrar ocorrência, sugerir reforço, preservar vídeo.
- **Vermelho:** retirar/manter vigilante armado, revogar/restaurar acesso a área sensível,
  dispensar ronda, declarar área segura, cancelar alerta de emergência.
- **Consequência:** vermelho ⇒ decisão de humano responsável presente/identificável (**C**),
  **exceto** proteção imediata reversível já desenhada: o agente pode *disparar o alerta e
  travar o estado* (ex.: bloquear credencial operacional diante de ilícito em curso) apenas se
  houver humano acionado no ato e revisão ≤72h — e isso é medida de segurança, zero pontos,
  nunca sanção. Na dúvida entre agir e não agir com risco a pessoas, o agente escala e
  registra; não decide sozinho nem o risco nem a ausência dele.

#### C5 — Responsabilidade legal imputável
- **Teste:** "Se isto for questionado perante juiz, inspetor, SIC, DIAN ou SuperVigilancia,
  quem assina a defesa — e essa pessoa adotou o ato sabendo o que adotava?"
- **Verde:** ato interno sem representação externa (organizar, calcular, rascunhar com marca
  de minuta).
- **Vermelho:** ato em nome da copropiedad/empregador/empresa (notificar, sancionar, cobrar,
  declarar, contratar, denunciar), ou que gera prova contra o cliente (ordem direta a
  terceirizado = coadministração, §2.3).
- **Consequência:** vermelho ⇒ **C** com assinante competente por vínculo; se a competência é
  de autoridade externa ⇒ **D**. O agente nunca assina, nunca usa PIN/credencial de humano,
  nunca envia como se fosse o administrador.

#### C6 — Julgamento de credibilidade, intenção ou proporcionalidade
- **Teste:** "Para decidir, é preciso acreditar em alguém contra outrem, inferir intenção/dolo/
  negligência grave, pesar atenuante/agravante, ou escolher entre desfechos lícitos por justiça
  do caso concreto?"
- **Verde:** conferir consistência formal (datas, hashes, presença/ausência de evidência,
  contradição objetiva entre registros) e *apontar* a divergência sem resolvê-la.
- **Vermelho:** "a testemunha mente", "foi de propósito", "merece suspensão e não advertência",
  "a justificativa é fraca", "o residente agiu por retaliação" como fato decidido.
- **Consequência:** vermelho ⇒ **C sempre.** É o critério que mais separa revisão de decisão
  no caso disciplinar (§3). O agente pode listar hipóteses e o que cada uma exigiria de prova;
  não pode eleger a hipótese verdadeira.

#### C7 — Dado sensível ou inferência sensível
- **Teste:** "A ação lê, grava, infere ou expõe dado do art. 5 da Ley 1581 (saúde, biometria,
  sindicato, origem racial/étnica, política, religião, vida sexual) — inclusive por inferência
  a partir de faltas, localização, foto ou padrão de ausência?"
- **Verde:** trabalhar com categoria sem conteúdo ("atestado apresentado: sim/não"),
  `fuero_check: cleared|blocked` sem motivo, agregado k≥5.
- **Vermelho:** guardar diagnóstico, inferir gravidez/doença/sindicalização, biometria,
  expor motivo de fuero, perfil que revele atributo protegido.
- **Consequência:** vermelho ⇒ **não fazer** (nem com aprovação humana dentro da plataforma,
  salvo base legal específica e desenho próprio aprovado no gate). Aprovação humana não cura
  tratamento proibido. Ver §2.2.

#### C8 — Irreversibilidade jurídica ou fática
- **Teste:** "Mesmo desfazendo no sistema, o mundo não volta: prazo perdido, defesa não
  exercida, emprego terminado, reputação atingida, prova apagada, prescrição/caducidade
  consumada, terceiro já agiu com base no ato?"
- **Verde:** tudo refeito sem resíduo (recalcular extrato append-only, reabrir rascunho).
- **Vermelho:** terminación comunicada (art. 66: causal não se troca depois), sanção cumprida,
  nome publicado, evidência destruída, notificação que fez correr prazo, glosa já descontada
  da fatura paga.
- **Consequência:** vermelho ⇒ **C** e, quando a irreversibilidade é de competência externa,
  **D**. Difere de C1: C1 mede custo/tempo de desfazer; C8 mede resíduo que desfazer não apaga.
  Ação pode passar em C1 (apagar o post) e falhar em C8 (quem leu, leu).

### 1.3 Procedimento para classificar uma ação nova (5 passos)

1. **Descrever o efeito, não o botão.** "Enviar aviso" → quem recebe, com que conteúdo, faz
   correr prazo? "Aprovar" → o que passa a valer?
2. **Passar C1–C8 e registrar** verde/vermelho por critério, com uma frase de evidência cada.
   Sem registro, a ação nasce âmbar por padrão. **[DESENHO — sem norma]**
3. **Faixa = pior critério.** Sem média, sem compensação ("é reversível, então pode julgar
   credibilidade" é proibido).
4. **Nomear o humano competente por vínculo** (empregador direto / empresa do terceirizado /
   administrador Ley 675 / autoridade). Se não há humano competente disponível, a ação espera
   ou escala — não desce de faixa por urgência operacional, salvo proteção física imediata
   reversível (C4) com revisão ≤72h.
5. **Definir o desfazer e o log antes de ligar:** estado anterior, quem reverte, prazo,
   hash/cadeia de custódia, o que o afetado vê e como contesta. Ação sem contestação desenhada
   não é verde.

Exemplos rápidos de calibração:

| Ação nova | Critérios que disparam | Faixa |
|---|---|---|
| Recalcular extrato de pontos após estorno | nenhum (append-only) | A |
| Avisar líder "3 QR ausentes no turno" (privado) | nenhum; sem nome a terceiros | A |
| Publicar ranking nominal no grupo de residentes | C2, C7, C8 | proibido |
| Sugerir nível grave para checklist falsificado | C6 parcial (hipótese) | B (proposta) |
| Confirmar débito grave contestado | C2, C6 | C |
| Transmitir nómina eletrônica à DIAN | C3, C5, C8 | B/C (§2.4) |
| Revogar acesso de vigilante em ilícito em curso + acionar supervisor | C4, C1 | proteção imediata, revisão ≤72h |
| Pedir à empresa "troquem o vigilante X" | C2, C5 (coadministração) | C, e só como correção do serviço |

---

## 2. Base legal colombiana

### 2.1 Devido processo disciplinar — Ley 2466/2025, CST art. 115 (e entorno)

A Ley 2466 de 2025 (reforma laboral, sancionada 25-jun-2025), art. 7, reescreveu o CST
art. 115: em **todas** as atuações para aplicar sanções disciplinárias valem, no mínimo,
11 princípios — dignidade, presunção de inocência, *in dubio pro disciplinado*,
proporcionalidade, defesa, contradição/controvérsia das provas, intimidade, lealdade/boa-fé,
imparcialidade, bom nome/honra, *non bis in idem* — e 7 passos: (1) comunicação formal da
abertura, (2) fatos por escrito, (3) traslado de **todas** as provas, (4) defesa ≥5 dias com
ata se verbal, (5) pronunciamento definitivo motivado, (6) sanção proporcional se couber,
(7) possibilidade de impugnar. Parágrafos: inmediatez (par. 1), acompanhamento sindical 1–2
representantes (par. 2; a exigência de serem empregados da empresa foi declarada inexequível,
C-372/2026), ajustes razoáveis para trabalhador com deficiência (par. 3), RIT atualizado em
12 meses — prazo vencido jun-2026 (par. 4), uso de TIC se o trabalhador tiver as ferramentas
(par. 5), exceção lar/micro-pequena <10 trabalhadores só com oitiva prévia (par. 6).

Fontes: texto oficial Ley 2466/2025 — http://www.secretariasenado.gov.co/senado/basedoc/ley_2466_2025.html ;
C-372/2026 — https://www.medellin.gov.co/normograma/docs/astrea/docs/C-372_2026.htm ;
síntese verificada do art. 7 — https://barriosduranabogados.co/reforma-laboral-en-colombia-2025/

**O que isto impõe à autonomia:** os passos 5–6 (decisão motivada + sanção proporcional) são,
por construção, juízo humano do empregador: motivação é a razão de quem decide, e
proporcionalidade é C6. O agente pode garantir os passos 1–4 e 7 como *infraestrutura*
(comunicar com prova de recebimento, trasladar pacote completo, contar prazo, bloquear
decisão antes da defesa, abrir impugnação em instância distinta), mas não pode cumpri-los
*como* empregador. Notificação só por app/Baileys sem acesso real do trabalhador fragiliza o
par. 5 — daí a regra já adotada: Baileys (D6) só avisa sem conteúdo e não inicia prazo.

Entorno indispensável (detalhe em `../faltas/01-analise-legal.md`):
- **RIT, CST arts. 104–125:** escala de faltas/sanções tipificada (art. 108); sanção não
  prevista é proibida (art. 114); suspensão ≤8 dias 1ª vez / ≤2 meses reincidência (art. 112);
  multa só atraso/falta sem escusa, ≤1/5 do salário-dia, destino a prêmios (art. 113);
  publicação sem aprovação prévia (Ley 1429/2010). Sem mapa falta→RIT/SLA, o fato é
  informativo: o agente bloqueia a via sancionadora, não a inventa.
  Fonte: http://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr003.html
- **Terminación con justa causa, CST art. 62** (15 causais do empregador; aviso prévio de
  15 dias nas causais 9–15), **art. 66** (causal declarada no ato, não se substitui depois),
  **art. 64** (indenização sem justa causa), baixo rendimento art. 62-9 com rito próprio
  (Decreto 1072/2015 art. 2.2.1.1.3: 8+8+8+15). "Demissão sumária" sem processo não existe:
  imediato só cabe medida de segurança (§3.3).
  Fonte: https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/codigo_sustantivo_trabajo_pr002.htm
- **Fuero/estabilidade reforçada** (maternidade CST art. 239 + Ley 2141/2021, saúde Ley
  361/1997 art. 26, sindical CST art. 406, pré-pensão e cabeça de família por jurisprudência):
  terminación sem autorização da autoridade competente é ineficaz. O agente só conhece
  `cleared|blocked`; quem autoriza é inspetor/juiz conforme o fuero ⇒ faixa D.
- **Acoso laboral, Ley 1010/2006 + Comité de Convivencia** (Resolución 3461/2025): avaliação
  objetiva e memorando conforme RIT não são acoso (art. 8); ranking público, ameaça diante de
  residentes e meta impossível são risco. Comunicação disciplinar é individual e privada.

### 2.2 Ley 1581/2012 — dado pessoal, perfilamento e decisão automatizada

A Ley 1581 de 2012 é o regime geral de habeas data: princípios do art. 4 (legalidade,
finalidade, liberdade/autorização prévia expressa e informada, veracidade, transparência,
acesso e circulação restrita, segurança, confidencialidade), dado sensível do art. 5 (origem
racial/étnica, política, religião, sindicato, saúde, vida sexual, **biometria**) com
tratamento proibido por regra e exceções taxativas (art. 6), direitos do titular do art. 8
(conhecer/atualizar/retificar, prova de autorização, saber o uso, reclamar à SIC,
revogar/suprimir, acesso gratuito), consulta 10+5 dias hábeis e reclamo 15+8 (arts. 14–15),
deveres do responsável (art. 17, incluído cumprir instruções da SIC) e sanções da SIC até
2.000 SMLMV, suspensão até 6 meses e fechamento (art. 23).
Fonte (texto da lei): https://www.adr.gov.co/wp-content/uploads/2023/11/LEY-1581-DE-2012.pdf

**Ponto que precisa ser dito sem enfeite:** a Ley 1581 vigente **não contém** um direito
expresso, estilo GDPR art. 22, de não ser submetido a decisão exclusivamente automatizada,
nem um regime próprio de perfilamento. Também **não há lei geral de IA vigente na Colômbia**
(projetos arquivados/em trâmite; CONPES 4144/2025 é política pública, não obrigação privada).
O que existe e obriga: a própria Ley 1581 aplicada a sistemas de IA e a **Circular Externa
002 de 21-ago-2024 da SIC** (lineamentos de tratamento de dados pessoais em sistemas de IA:
autorização/finalidade por uso, estudo de impacto de privacidade antes do desenho quando
provável alto risco, segurança, direitos do titular ao longo do ciclo).
Fontes: https://credantus.com/guias/inteligencia-artificial-datos-personales-colombia ;
https://emprendimientodigital.co/blog/regulacion-inteligencia-artificial-colombia

Portanto, são **[DESENHO — sem norma expressa]**, adotados por justiça do produto e por
analogia aos princípios da Ley 1581 + art. 115, e devem ser vendidos como desenho, nunca como
"a lei exige": (i) proibição de sanção/perfil adverso exclusivamente automatizado;
(ii) explicação compreensível de cada débito (fato, evidência, regra, nível, como contestar);
(iii) revisão humana com poder real de discordar (não carimbo); (iv) proibição de inferência
sensível a partir de variável neutra; (v) score que não viaja entre empresas. O que **é**
norma e sustenta parte disso: finalidade/autorização, veracidade/retificação, acesso restrito,
segurança, direitos do titular e a Circular SIC 002/2024. Papéis: empregador é **responsável**
pelo dado dos seus trabalhadores; GestiaPH é **encargado** por instrução documentada — se o
agente passa a decidir finalidade/meio por conta própria, ele empurra a plataforma para
responsável de fato e quebra o contrato de tratamento. Consentimento sob subordinação é base
frágil: base é execução do contrato + dever legal + interesse legítimo documentado, com
autorização específica para o que exceder (ex.: foto em reconhecimento público).

### 2.3 Responsabilidade do empregador e do administrador PH (Ley 675)

- **Empregador:** há contrato de trabalho com atividade pessoal + subordinação continuada +
  salário (CST arts. 22–23; presunção do art. 24; primazia da realidade, Constituição art. 53).
  Quem dirige e disciplina é o empregador; a plataforma não é empregadora de colaborador de
  tenant e não pode exercer poder disciplinar em nome próprio.
  Fonte: http://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo.html
- **Terceirização:** contratista independente (CST art. 34, redação Ley 2466/2025) executa por
  preço determinado, risco e meios próprios, autonomia técnica e diretiva; o beneficiário
  responde **solidariamente** por salários/prestações/indenizações, salvo labores extrañas.
  Simples intermediário (art. 35) não é empregador — o beneficiário é. Ordem diária direta,
  escala, permissão e disciplina do cliente sobre terceirizado são coadministração/
  intermediación e cada registro no GestiaPH vira prova contra o cliente. Daí: cliente cobra
  **serviço/SLA à empresa**; só a empresa disciplina a pessoa.
  Fontes: https://rulex.org/jurisprudencia/corte-suprema/sl1651-2024 ;
  https://www.tualiadoempresarial.com/blog/que-es-un-contratista-obligaciones-sst
- **Administrador PH, Ley 675/2001 arts. 50–51:** representação legal e administração
  imediata (execução, conservação, representação, recaudo; 14 funções básicas do art. 51).
  Atos dentro da lei/regulamento obrigam a pessoa jurídica; o administrador **responde por
  prejuízos por dolo, culpa leve ou grave**, com **culpa leve presumida** em descumprimento,
  extralimitação, violação da lei ou do regulamento (art. 50). Sanção PH do regulamento é a
  proprietário/ocupante — **não** cria poder disciplinar trabalhista sobre empregado de
  terceiro; consejo nunca sanciona pessoa.
  Fontes: https://leyes.co/el_regimen_de_propiedad_horizontal/51.htm ;
  https://www.gerencie.com/el-administrador-de-la-propiedad-horizontal.html
- **Consequência para o agente:** ato do agente em nome do administrador sem adoção humana é
  exatamente o tipo de extralimitação que presume culpa leve do administrador e contamina a
  copropiedad. O agente prepara; o administrador (ou empregador competente) adota e assina.

### 2.4 DIAN / fiscal — onde o agente calcula mas não declara sozinho

- Sistema de facturación electrónica: Estatuto Tributario art. 616-1; suporte de custos/
  deduções, art. 771-2. Documentos: factura electrónica (Resolución DIAN 000165/2023),
  documento soporte de pago de nómina electrónica (Resolución 000013/2021 — obrigado é o
  contribuinte de renta que paga por relação laboral e precisa suportar custo/dedução),
  documento soporte em compras a não obrigados a faturar (Resolución 000167/2021).
- PH: pessoa jurídica civil sem fins lucrativos, não contribuinte quanto às atividades do
  objeto social (Ley 675 art. 33); se explora comercialmente bem/área comum, entra no regime
  ordinário de renta/ICA (ET art. 19-5, Ley 1819/2016) e pode ser responsável de IVA pela
  operação (parqueadero a terceiros, salão comunal cobrado, antena/valla). Cuota de
  administração, por si, não é venda/serviço: não gera factura nem IVA.
  Fontes: https://estatuto.co/doctrina/oficio-913059-2021 (Oficio DIAN 913059/2021, PH e
  documentos eletrônicos); https://agcontadores.co/actualicese/facturacion-electronica-propiedad-horizontal-colombia/ ;
  https://loggro.com/blog/articulo/nomina-electronica-para-propiedad-horizontal/
- **Fronteira:** agente pode montar, conciliar, validar formato, apontar inconsistência e
  deixar pronto para transmissão (faixa A/B). Transmitir à DIAN, declarar, reter, pagar e
  corrigir documento já transmitido são atos com efeito fiscal e responsabilidade do
  contribuinte/representante (C3+C5+C8) ⇒ aprovação humana competente antes do envio;
  correção posterior segue o mecanismo fiscal (nota de ajuste), nunca edição silenciosa.
  **[DESENHO]** a exigência de aprovação prévia por documento/lote: a norma obriga o
  contribuinte, não regula o agente; o desenho impede declaração sem adoção humana.

### 2.5 SG-SST — segurança e saúde no trabalho

Decreto 1072/2015, livro 2 parte 2 título 4 cap. 6 (arts. 2.2.4.6.1–42): SG-SST liderado e
implementado pelo empregador/contratante com participação dos trabalhadores; responsabilidades
por nível (art. 2.2.4.6.8 empregador, 2.2.4.6.9 trabalhadores), gestão de perigos, capacitação,
emergências, investigação de incidentes/acidentes, e dever de garantir cumprimento por
contratistas (art. 2.2.4.6.28). Resolución 0312/2019: padrões mínimos 7/21/60 conforme
tamanho/risco. Falta ligada a SST só sanciona se houve capacitação, EPP, procedimento e matriz
de perigos prévios; recusa a trabalho inseguro e denúncia de perigo **não são falta**.
Investigação de acidente ≠ processo disciplinar: depoimento de SST não vira confissão sem
art. 115.
Fontes: https://vlex.com.co/vid/decreto-1072-2015-medio-774021905 ;
https://www.verifty.com/sst-colombia/responsabilidades-sst
**Fronteira:** agente agenda, lembra, registra, cruza vencimento de capacitação/EPP e alerta
(faixa A); declarar aptidão/inaptidão, fechar investigação de acidente, atribuir culpa e
liberar trabalho de risco são humanos competentes (C4+C6+C7), com dado de saúde fora do motor.

### 2.6 Vigilância privada — Decreto Ley 356/1994

Serviço só com licença/credencial da SuperVigilancia (art. 3), meios só os autorizados
(art. 5); contratar sem licença/vencida: multa ao contratante de 20–40 SMLMV (art. 91);
tarifas devem garantir no mínimo salário mínimo, extras/recargos, prestações e custos
operativos (art. 92) — tarifa mínima vigente por resolução/circular anual da
SuperVigilancia (atualizada após Ley 2466/2025); glosa nunca abaixo do mínimo. Arma é do
serviço, com uniforme, credencial vigente e permiso (arts. 95/97). Conserje/porteiro ≠
vigilante: exigir função de vigilância de quem não é vigilante induz vigilância ilegal.
Fontes: https://normativa.colpensiones.gov.co/compilacion/docs/decreto_0356_1994.htm ;
https://www.seguridadrohen.com.co/recursos/como-elegir-empresa-de-vigilancia ;
https://www.seguridadrohen.com.co/recursos/tarifas-de-vigilancia-2026
**Fronteira:** agente verifica vigência de licença/credencial, calcula piso tarifário e bloqueia
glosa que fure o mínimo (A/B); suspender/cancelar credencial ou licença é SuperVigilancia (D);
retirar vigilante do posto e recolher arma é medida humana imediata com acta (C4), não sanção.

### 2.7 Norma × desenho — quadro honesto

| Regra da fronteira | Norma CO | Desenho GestiaPH |
|---|---|---|
| Sanção só com devido processo, defesa ≥5d, decisão motivada, impugnação | **Sim** — CST art. 115 (Ley 2466/2025) | Instância distinta, efeito suspensivo pleno, prazos P1–P4 |
| Sanção fora do RIT proibida; tetos suspensão/multa | **Sim** — CST arts. 112–114 | Bloqueio automático sem mapa RIT/SLA |
| Dado sensível proibido por regra; direitos do titular | **Sim** — Ley 1581 arts. 5–8, 14–15 | `fuero cleared\|blocked`, agregado k≥5, retenções 12/24/36m |
| Decisão exclusivamente automatizada proibida; explicação; revisão real | **Não expressa** — Ley 1581 + Circular SIC 002/2024 por princípios | **Sim, desenho** (§0.5, §2.2) |
| Administrador responde, culpa leve presumida | **Sim** — Ley 675 art. 50 | Agente nunca assina em nome do administrador |
| Solidariedade e anti-coadministração | **Sim** — CST arts. 34–35 | Texto-modelo de correção do serviço; ledger do terceirizado só à empresa |
| Factura/nómina/documento soporte DIAN | **Sim** — ET 616-1/771-2 e resoluções DIAN | Aprovação humana pré-transmissão |
| SG-SST do empregador; padrões mínimos | **Sim** — Decreto 1072/2015; Res. 0312/2019 | Alerta/cruzamento automático; culpa/aptidão humanas |
| Licença, tarifa mínima, multa por contratar sem licença | **Sim** — DL 356/1994 arts. 3, 91–92 | Bloqueio de glosa abaixo do piso |
| 4 níveis, pontos −1..−80, reincidência 90d, silêncio estorna ponto | **Não** | **Sim, desenho** (tipificar no RIT/SLA para valer) |

---

## 3. Caso disciplinar em detalhe fino

Contexto herdado: 204 faltas em 4 níveis (leve −1..−5, média −6..−15, grave −16..−40,
extremamente grave −41..−80; base 1000, teto 1050), contestação em todos os níveis com
profundidade P1–P4, 1 fato = 1 débito = 1 contraditório, débito grave só após decisão firme,
medida de segurança ≠ sanção (revisão ≤72h, zero pontos). A pergunta aqui é mais fina:
**dentro do caso, o que o agente revisa sozinho e o que ele nunca decide.**

### 3.1 Faixa A — o agente pode revisar/fechar sozinho (14 itens)

Revisar aqui = conferir forma, consistência objetiva, prazo e completude. Não é julgar mérito.

| # | Item | Exemplo concreto | Por que pode (critérios) |
|---|---|---|---|
| A1 | Consistência de evidência objetiva | QR de ronda às 02:10, câmera mostra posto vazio 02:05–02:25, minuta diz "ronda completa" → sinaliza divergência com hashes | C6 verde: aponta contradição formal, não decide quem mente |
| A2 | Integridade e cadeia de custódia | Hash confere, arquivo não foi alterado após contestação; se evidência some, marca e resolve pontos a favor do colaborador | Verificação mecânica; efeito protetivo (C2) |
| A3 | Prazos e relógios | Defesa ≥5 dias contada da notificação efetiva; impugnação ≥5 dias úteis; alerta de vencimento; bloquear decisão antes do prazo | Cálculo; bloquear atalho protege direito |
| A4 | Completude do traslado | Lista prova citada no pliego × prova entregue; falta vídeo citado → processo não avança | Art. 115 passo 3 como checklist |
| A5 | Reincidência formal | Conta antecedentes **firmes** na janela (3 leves/90d, 2 médias/90d), exclui alerta/ponto pendente/contestado | Aritmética sobre estado já decidido por humano |
| A6 | Classificação **sugerida** nos 4 níveis | "Falsificar QR (F-xxx) → sugestão extremamente grave, −41..−80, via P3/P4" com âncoras 58/60/RIT | Hipótese rotulada (faixa B na confirmação); nível definitivo é da decisão motivada |
| A7 | Minuta de documento | Pliego, traslado, acta, decisão em branco estruturada, texto anti-coadministração — sempre marca "minuta, sem assinatura" | Rascunho reversível (C1), sem representação (C5) |
| A8 | Inconsistência/contestação procedente por erro objetivo | Escala mostra folga no dia do débito; QR lido em outro posto por erro de cadastro; duplicidade do mesmo fato | Erro verificável sem credibilidade; estorno append-only |
| A9 | Oportunidade válida do débito | Sem insumo/EPP, falha de sistema/QR, emergência, denominador insuficiente → débito não nasce ou fica pendente | Regra prévia aprovada; evita punir falha do sistema |
| A10 | Tetos e non bis in idem | Dia −30/semana −60, sensor sozinho −20, mesmo fato com 2 débitos → trava o segundo | Limite mecânico de desenho/RIT |
| A11 | Congelar, estornar por silêncio, recalcular | Contestação congela; silêncio da gestão em 10 dias úteis aceita pontos; recálculo retroativo com hash | Efeito a favor do titular; sanção nunca nasce do silêncio |
| A12 | Triagem e roteamento | Extremamente grave → alerta imediato ao responsável; acoso/fuero/alegação de discriminação → sobe profundidade e instância | Roteia para humano; não decide mérito |
| A13 | Checagem de competência e bloqueios | Sem mapa RIT/SLA, `fuero blocked`, decisor = aplicador, terceirizado com ordem do cliente → bloqueia via sancionadora | Impede ato inválido; não substitui o competente |
| A14 | Dossiê e extrato explicável | Pacote com fato, evidência, regra, nível sugerido, prazos, histórico firme, lacunas declaradas | Organiza; lacuna declarada é o oposto de decidir |

Limite interno da faixa A: **A6 e A8 são os itens mais perto da fronteira.** Classificação
sugerida vira decisão se a tela a apresenta como fato, se o líder confirma sem ver evidência,
ou se o nível sugerido já debita firme. Contestação "procedente por erro objetivo" só é A
quando o erro é demonstrável sem acreditar em ninguém (escala, duplicidade, hash, cadastro);
se depende de "ele estava lá, a testemunha confirma", já é C6 ⇒ faixa C.

### 3.2 Faixa B — o agente propõe, humano aprova antes de valer (10 itens)

| # | Item | Exemplo | Por que não fecha sozinho |
|---|---|---|---|
| B1 | Confirmar classificação/nivel e via (A/B, P1–P4) na triagem ≤2 dias úteis | Média via B porque haverá advertência | Nível define rito e efeito (C2) |
| B2 | Confirmar débito leve/média via A após janela sem contestação, com notificação comprovada | Atraso −3 confirmado | Só vale com acesso real e reversibilidade por apelação/Ley 1581 |
| B3 | Recusar justificativa formal incompleta e pedir complementação | Atestado sem categoria legível | Não julga verdade; humano valida recusa que mantém débito |
| B4 | Propor plano de melhoria e recursos (capacitação, EPP, escala) | 30–60 dias com metas objetivas | Plano sem recurso vira armadilha/acoso (Ley 1010) |
| B5 | Propor medida de segurança continuada além do imediato | Manter afastamento remunerado até decisão | C4 + C2; revisão ≤72h humana |
| B6 | Calcular glosa/SLA e abrir contraditório da empresa | Desconto proposto respeitando tarifa mínima | C3; glosa só após contraditório e aprovação |
| B7 | Minuta de decisão com alternativas e faixas do RIT (sem desfecho eleito) | "RIT prevê advertência ou suspensão ≤8d" | Preparar ≠ motivar (art. 115 passo 5) |
| B8 | Sugerir agravante/atenuante **formal** | Reincidência firme, dano reparado documentado | Mover nível exige motivo escrito humano |
| B9 | Propor correção/substituição do **serviço** à empresa | Dossiê SLA + texto anti-coadministração | C5: pedir pessoa determinada é coadministração |
| B10 | Fechar caso leve sem efeito disciplinar | Conversa registrada, sem antecedente | Confirmar que não virou sanção disfarçada (efeito > nome) |

### 3.3 Faixa C/D — o agente nunca decide (12 itens)

| # | Nunca decide | Exemplo do que está proibido | Porquê legal / de justiça |
|---|---|---|---|
| C-1 | Credibilidade de testemunha | "O residente é mais crível que o vigilante" | C6; contraditório e *in dubio pro disciplinado* (art. 115); prova secreta não condena sozinha |
| C-2 | Intenção, dolo, negligência grave | "Falsificou de propósito" vs erro de leitura | Elemento subjetivo das causais art. 62 (dano intencional, violação grave); inferência não é prova |
| C-3 | Se a falta ocorreu (fato controvertido) | Declarar abandono de posto quando há versões opostas | Presunção de inocência; ônus de quem acusa |
| C-4 | Sanção e sua medida/proporcionalidade | Escolher suspensão de 8 dias em vez de advertência | Art. 115 passos 5–6: decisão motivada e proporcional do empregador |
| C-5 | Advertência formal com antecedente | Emitir chamado de atenção que conta para reincidência | É sanção: exige RIT (arts. 108/114) + art. 115 completo |
| C-6 | Suspensão-sanção e multa/desconto | Suspender sem salário; descontar 1/5 salário-dia | Arts. 112–113, tetos e destino; C2+C3; suspensão preventiva sem salário não tem figura geral |
| C-7 | Terminación con justa causa (e rotular "justa causa") | "Demitir por art. 62-6" a partir do score | Causal taxativa provada, oitiva, art. 66, aviso 15d nas 9–15, fuero; score é evidência, não sentença |
| C-8 | Terminación por baixo rendimento | Crítico <850 sustentado dispara desligamento | Rito próprio art. 62-9/Decreto 1072 (8+8+8+15); misturar ritos invalida ambos |
| C-9 | Glosa definitiva e seu valor final | Descontar fatura da empresa por score | Contraditório da empresa, contrato/SLA, tarifa mínima DL 356 art. 92; C3+C5 |
| C-10 | Substituição de pessoa determinada | "Troquem o vigilante X amanhã" | Só a empresa empregadora decide pessoa/prazo; cliente pede correção do serviço (arts. 34–35) |
| C-11 | Medida de segurança como punição / afastamento sem salário | Retirar do posto e cortar pagamento "para aprender" | Medida protege e é reversível/remunerada por desenho; punir exige processo |
| C-12 | Publicar/expor nome, falta, faixa ou motivo de fuero | Aviso a residentes, ranking nominal, "está bloqueado por gravidez" | Bom nome/honra (art. 115), Ley 1581 arts. 5/8, risco acoso Ley 1010; C2+C7+C8 |
| D-1 | Levantar fuero / autorizar demissão protegida | Agente ou administrador "libera" maternidade/sindical | Autoridade externa: inspetor (maternidade/saúde) ou juiz laboral (sindical) |
| D-2 | Cancelar credencial/licença de vigilância; declarar crime | "Credencial cancelada pelo conjunto" | SuperVigilancia (DL 356); crime é autoridade penal — denunciar não é condenar |

Contagem honesta: faixa C tem 12 itens (C-1–C-12) e faixa D tem 2 (D-1–D-2), total
**14 nunca-decide**. Nenhum deles desce de faixa por confiança estatística, volume de casos
iguais ou aprovação genérica prévia ("autorizo o agente a suspender quando grave" não é
motivação do caso concreto e não cumpre o art. 115).

### 3.4 Três casos trabalhados

**Caso 1 — QR ausente, contestação por erro objetivo (A fecha a revisão).**
Vigilante perde −5 por ronda não registrada; contesta em 2 dias: escala oficial mostra troca
de turno aprovada e o QR era do posto anterior. Agente confere escala + cadastro do ponto
(A8), estorna append-only, recalcula extrato e registra causa-raiz (cadastro). Nenhum humano
precisou acreditar em ninguém. Se a contestação fosse "eu fiz a ronda, o colega viu" contra
câmera ambígua, o agente só monta o pacote (A1/A14) e humano decide credibilidade (C-1/C-3).

**Caso 2 — Checklist marcado sem executar, reincidência (B propõe, C decide).**
Terceira média firme em 90 dias sugere grave. Agente conta antecedentes firmes (A5), sugere
nível e via P3 (A6/B1), traslada fotos/minuta (A4), conta defesa ≥5 dias (A3) e entrega minuta
sem desfecho (B7). Líder/empregador ouve descargos, decide se houve falsificação intencional
(C-2) e, se sancionar, motiva e escolhe advertência/suspensão dentro do RIT (C-4–C-6).
Débito grave só entra após decisão firme; impugnação suspende.

**Caso 3 — Vigilante armado dormindo, risco atual (proteção imediata ≠ sanção).**
Agente alerta supervisor e administrador no ato, preserva vídeo com hash e registra hora/
testemunhas (A12/A2). Humano responsável retira do posto, recolhe arma com acta e aciona a
empresa (C4); afastamento remunerado/remanejado até decisão, revisão ≤72h, zero pontos pela
medida. Empresa empregadora abre art. 115 rápido, ouve defesa ≥5 dias, checa fuero e decide
sanção/terminación (C-4/C-7) ou mantém com plano. Conjunto pede correção do serviço, não a
demissão da pessoa (C-10); credencial quem suspende é a SuperVigilancia (D-2).

---

## 4. Invariantes testáveis (handoff para spec)

1. Nenhuma sanção `vigente`, débito grave firme, glosa aplicada ou terminación registrada sem
   `decisor_humano_id` competente + motivação + timestamp posterior ao fim da defesa.
2. `decisor ≠ aplicador` na contestação/impugnação; sem autoaprovação; PIN emprestado = falta
   grave já catalogada.
3. Ação classificada por C1–C8 com registro; pior critério define a faixa; sem registro ⇒ B.
4. Agente sem credencial de humano, sem assinatura, sem envio em nome de administrador/
   empregador; minuta sempre marcada.
5. Dado sensível e motivo de fuero sem campo no motor; só `cleared|blocked` e categoria.
6. Silêncio: estorna ponto, nunca firma sanção/glosa/desconto.
7. Toda ação A tem desfazer + log/hash + caminho de contestação visível ao afetado.
8. Revisão B/C registra evidência vista e possibilidade de discordar; aprovação em massa sem
   abertura do dossiê é tratada como decisão automatizada e bloqueada. **[DESENHO]**

## 5. Números crus

```
Critérios de fronteira            8 (C1 reversibilidade · C2 direito · C3 dinheiro ·
                                  C4 segurança física · C5 responsabilidade legal ·
                                  C6 credibilidade/intenção · C7 dado sensível ·
                                  C8 irreversibilidade)
Faixas                            4 (A agente fecha · B propõe/aprova ·
                                  C humano decide · D autoridade externa)
Disciplinar faixa A (sozinho)    14 itens (A1–A14)
Disciplinar faixa B (propõe)     10 itens (B1–B10)
Disciplinar nunca decide         14 itens (C-1–C-12 + D-1–D-2)
Casos trabalhados                 3 · invariantes testáveis 8
Contexto herdado                  204 faltas · 4 níveis · pontos −1..−80 · P1–P4
Fontes citadas neste documento   21 URLs (oficiais quando possível; ver §2)
Desenho sem norma expressa        decisão automatizada/perfilamento, efeito suspensivo
                                  pleno, instância distinta, silêncio estorna ponto,
                                  aprovação pré-transmissão DIAN, anti-carimbo
```

## 6. Fontes

- Ley 2466/2025 (art. 7 = CST art. 115), texto oficial: http://www.secretariasenado.gov.co/senado/basedoc/ley_2466_2025.html
- C-372/2026: https://www.medellin.gov.co/normograma/docs/astrea/docs/C-372_2026.htm
- Ley 2466/2025 síntese verificada: https://barriosduranabogados.co/reforma-laboral-en-colombia-2025/
- CST RIT arts. 104–120: http://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr003.html
- CST terminación arts. 63–66: https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/codigo_sustantivo_trabajo_pr002.htm
- CST texto (arts. 22–24, 34): http://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo.html
- Ley 1581/2012 texto: https://www.adr.gov.co/wp-content/uploads/2023/11/LEY-1581-DE-2012.pdf
- IA/dados CO, Circular SIC 002/2024: https://credantus.com/guias/inteligencia-artificial-datos-personales-colombia
- Sem lei geral de IA na CO: https://emprendimientodigital.co/blog/regulacion-inteligencia-artificial-colombia
- Solidariedade art. 34: https://rulex.org/jurisprudencia/corte-suprema/sl1651-2024
- Contratista/SST: https://www.tualiadoempresarial.com/blog/que-es-un-contratista-obligaciones-sst
- Ley 675 art. 51: https://leyes.co/el_regimen_de_propiedad_horizontal/51.htm
- Administrador Ley 675 art. 50: https://www.gerencie.com/el-administrador-de-la-propiedad-horizontal.html
- DIAN Oficio 913059/2021 (PH): https://estatuto.co/doctrina/oficio-913059-2021
- Facturación PH/DIAN: https://agcontadores.co/actualicese/facturacion-electronica-propiedad-horizontal-colombia/
- Nómina electrónica PH: https://loggro.com/blog/articulo/nomina-electronica-para-propiedad-horizontal/
- Decreto 1072/2015 SG-SST: https://vlex.com.co/vid/decreto-1072-2015-medio-774021905
- Responsabilidades SG-SST: https://www.verifty.com/sst-colombia/responsabilidades-sst
- DL 356/1994 vigilância: https://normativa.colpensiones.gov.co/compilacion/docs/decreto_0356_1994.htm
- Vigilância licença/tarifa: https://www.seguridadrohen.com.co/recursos/como-elegir-empresa-de-vigilancia
- Tarifa mínima 2026: https://www.seguridadrohen.com.co/recursos/tarifas-de-vigilancia-2026

---
**Assinado: Security C + FDE C** (times sob a Lume no centro). O agente revisa forma, prazo,
consistência e erro objetivo sozinho; credibilidade, intenção, sanção e dinheiro de pessoa
continuam humanos — porque a lei colombiana cobra um responsável que motive, e justiça cobra
alguém que possa ser convencido pela defesa.
