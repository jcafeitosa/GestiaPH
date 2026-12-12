# GestiaPH — Check-points QR/NFC: implantação, fluxo de campo, normas e valor comercial

**Frente 3/3 · Times FDE + Segurança · Assina: C (FDE) com revisão C (Segurança) · 2026-12-12**
Ordem do Julio (2026-12-12). Documento em pt-BR; termos do produto e da operação em es-CO.
Contexto interno: manutenção preventiva (quadro de 42 equipos/554 eventos-ano), serviços das
administradoras (rondas M21 35% só spec, minuta M3 sem valor probatório), paridade
(rondas QR/NFC = item 30 da matriz, épico B2.12 Onda 2 — esta frente antecipa o desenho de campo).

> **Tese FDE:** check-point não é "escanear QR". É a prova física de que um serviço contratado
> (vigilância, aseo, inspeção SG-SST, manutenção) aconteceu, no lugar e na hora, feita por uma
> pessoa com luva, sem dados e com pressa. Se o fluxo passar de 30s ou exigir email, a equipe
> volta ao caderno na primeira semana — e o dado morre. Todo o desenho abaixo protege esses 30s.

---

## 1. Implantação real — conjunto-tipo colombiano (2 torres)

### 1.1 Premissa do conjunto-tipo

2 torres × 12 pisos × 8 unidades = **192 unidades**, 2 sótanos de parqueadero, portería única,
zonas comunes completas (piscina, gimnasio, salón social, cancha, parque infantil, BBQ),
cuartos técnicos (bombas, planta eléctrica, subestación, RCI, tanque, basuras/shut).
É o perfil do quadro de manutenção já mapeado (42 equipos) — os pontos de check-point
**reaproveitam os ativos do M23/manutenção**, não criam um cadastro paralelo.

### 1.2 Quantos pontos: 46 físicos, 4 usos sobre o mesmo ponto

Regra de desenho: **um ponto físico, vários checklists** conforme quem passa (vigilante à noite,
aseo de manhã, brigada/SG-SST mensal, técnico no preventivo). Etiquetar por *uso* duplicaria
placas e custo; etiquetar por *lugar* é o que a equipe enxerga.

| Zona | Pontos | Exemplos | Quem usa |
|---|---:|---|---|
| Portería e ingreso | 3 | portería peatonal, vehicular, correspondencia/paquetería | Vigilância (relevo), admin |
| Perímetro exterior | 6 | esquinas, cerramiento, parqueadero visitantes, bicicletero | Ronda vigilância |
| Parqueaderos (2 sótanos) | 6 | 3 por nível: ingreso, fondo, cuarto útil/depósito | Ronda, aseo |
| Torres (×2) | 8 | lobby, piso 6 (escalera), piso 12/terraza, cuarto de máquinas ascensor | Ronda, aseo, manutenção |
| Zonas comunes | 10 | piscina, gimnasio, salón social, cancha, parque infantil, BBQ, baños, cowork, sauna/turco, zona mascotas | Aseo, vigilância, SG-SST |
| Cuartos técnicos | 8 | bombas, planta, subestación, RCI, tanque, basuras, shut por torre (2) | Manutenção, SG-SST, ronda |
| Seguridad/emergencia | 5 | extintores agrupados por zona, gabinetes RCI, botiquín, DEA se houver, punto de encuentro | Brigada, SG-SST |
| **Total** | **46** | dos quais **~18 são críticos de ronda** (perímetro, sótanos, torres, técnicos) | |

Escala para outros tamanhos (regra de bolso para cotação): `pontos ≈ 14 fixos + 4/torre +
3/sótano + 1 por zona común + 1 por cuarto técnico`. Conjunto pequeno (1 torre, sem piscina):
~22 pontos. Grande (4 torres, 3 sótanos): ~70. **Não etiquetar cada piso** — ronda por piso
inteiro não acontece na prática e gera dado falso; piso amostral (baixo/meio/topo) + lobby
prova a subida. Se o contrato exigir piso a piso, isso é decisão comercial do fornecedor,
não padrão do produto.

### 1.3 Material e custo (preços CO pesquisados, 2026-12-12)

Três camadas, combinadas por exposição — não uma tecnologia única:

| Camada | Onde | Preço pesquisado (COP) | Fonte |
|---|---|---|---|
| **QR em vinilo laminado mate** 7×7 cm | Interior protegido (lobbies, zonas comunes, técnicos) | ~$660/un em lote de 300 ($199.000); stickers 4×4 cm desde ~$89–299/un conforme lote | PixelArt Bogotá (tabela por medida/quantidade); Calcaprint ($45.000/pliego ≈500 un 4×4); Fábrica Núcleo (pack 100 = $29.900) |
| **Sticker NFC NTAG213** adesivo | Pontos de ronda noturna e de luva/mão molhada (atrás da placa QR ou ao lado) | **$1.500/un** | Demoss Prototipado (Popayán), loja CO |
| **Placa rígida** (acero inoxidable/aluminio anodizado, QR grabado láser) | Exterior, perímetro, sótanos, piscina — vandalismo, sol, água, químicos | $15.000–50.000/un no varejo (placas QR de acero inoxidable) | RescueMe CO ($15.000), InsigniaPet (desde $34.900), Falabella CO ($50.000) — **proxy de varejo**: são placas de mascota; placa industrial em lote deve sair abaixo disso, exige cotação |

Notas de campo sobre material:
- **Vinilo sem laminado morre na limpeza**: aseo passa trapo com hipoclorito; laminado mate
  (sem reflexo — QR lê melhor sob luz de sótano) é obrigatório, não opcional. Fornecedores
  citados anunciam vinilo resistente a água/sol e laminado contra roce — validar com amostra
  e teste de hipoclorito antes do lote.
- **NFC sobre metal não lê** sem tag anti-metal; em porta de acero, sticker vai na parede ao
  lado ou em placa plástica. Testar leitura com o celular real do posto, não com o do vendedor.
- **QR é fotocopiável** — limitação conhecida (frentes 1/2 tratam o anti-fraude digital).
  Mitigação de campo: ponto dentro de área de acesso restrito sempre que possível, sequência
  de ronda com tempos mínimos entre pontos distantes, foto aleatória exigida em % das passagens.
- QR impresso com **código curto legível** (ex.: `TORRE-A · PISO-6 · CP-014`) embaixo: se a
  etiqueta danificar, o trabalhador digita o código — o ponto nunca fica "inoperante".

**Custo de materiais do conjunto-tipo (46 pontos + 20% de reposição ≈ 55 etiquetas):**

| Item | Cálculo | COP |
|---|---|---:|
| QR vinilo laminado (lote mínimo) | lote 300 un 7×7 | ~199.000 (sobra vira estoque p/ outros conjuntos da administradora) |
| NFC nos 18 pontos de ronda | 18 × 1.500 | 27.000 |
| Placas rígidas exterior/piscina/sótano | 12 × 15.000–35.000 | 180.000–420.000 |
| Adesivo estrutural/tornillos, alcohol, trapos | kit | ~30.000 |
| **Total materiais** | | **≈ 440.000–680.000** |

Ou seja: **menos de COP 700 mil por conjunto** em materiais, uma única vez — contra um contrato
mensal de vigilância/aseo que se mede em milhões. O custo real da implantação é **tempo de
gente**, não etiqueta. Para a administradora multi-conjunto, o lote de vinilo e o estoque de
reposição são compartilhados: o custo marginal por conjunto novo cai para placas + NFC.

### 1.4 Tempo de etiquetagem e quem faz

Por ponto, com o cadastro já criado no sistema (ponto criado antes, etiqueta só vincula):
limpar superfície (30s) → fixar (30s) → escanear para vincular e testar leitura (60s) →
foto do ponto instalado (30s) → deslocamento ao próximo (60–120s). **≈4–6 min/ponto.**

46 pontos = **3–4,5 h de uma pessoa, ou uma manhã com dupla** (um fixa, outro valida no app).
Somar: levantamento prévio dos pontos com o administrador/supervisor (1 h, caminhando o
conjunto — é aqui que se descobre o cuarto que ninguém abre) e conferência final da ronda
completa cronometrada (30 min).

**Quem etiqueta — recomendação:** dupla **administrador (ou seu auxiliar/todero) + supervisor
do fornecedor** (vigilância/aseo), com o kit enviado pela GestiaPH/administradora.
- Só o fornecedor: ele escolhe os pontos que lhe convêm (risco de ponto "fácil" longe do
  problema real) e a copropiedad não fica dona do cadastro.
- Só o administrador: sem o supervisor, a ronda desenhada não bate com a operação real do turno.
- GestiaPH etiquetando em campo: não escala e vira serviço físico (decisão já registrada:
  orquestrar, não executar). Nos 3–5 pilotos, sim — FDE acompanha para aprender; depois, kit +
  guia fotográfico de 2 páginas + vídeo curto es-CO.

### 1.5 Reposição e vandalismo

- **Estoque no conjunto:** 20% de etiquetas de reposição guardadas na portería/administração,
  já cadastradas como "sin vincular". Troca = escanear a nova, vincular ao mesmo ponto, a
  antiga é invalidada (histórico do ponto não se perde).
- **Taxa esperada (premissa a validar no piloto):** interior ~5%/ano (limpeza, pintura),
  exterior/piscina 10–20%/ano (sol, vandalismo, obra). Placa rígida parafusada reduz o
  vandalismo oportunista; etiqueta arrancada vira **novedad automática** quando a ronda
  registra "punto no legible" — o sistema cobra a reposição, não depende de alguém lembrar.
- Pintura de zonas comunes é o maior destruidor silencioso: regra no guia — quem pinta,
  protege ou repõe; o ponto some do mapa = alerta no relatório mensal até voltar.

### 1.6 Treinamento da equipe

Formato que funciona com rotatividade alta de vigilância/aseo: **curto, no posto, repetível**.

| Público | Formato | Duração |
|---|---|---|
| Vigilantes (todos os turnos, incl. relevo noturno) | Prática no posto: fazer 1 ronda real acompanhada + registrar 1 novedad com foto | 45 min por turno |
| Aseo / piscina | Prática na zona: check de abertura/fechamento + ocorrência | 30 min |
| Supervisor fornecedor + administrador | Painel: exceções, glosa, relatório consejo, reposição de etiqueta | 1 h |
| Brigada / responsable SG-SST | Inspeções planeadas e cierre de hallazgos | 30 min |

Material: cartão plastificado no posto (1 página, pictogramas, es-CO) + vídeo de 3 min acessível
por QR no próprio cartão. **Treinamento não é evento único**: com rotatividade, o cartão + o
primeiro login guiado (tour de 4 telas) são o treinamento permanente; o supervisor valida a
primeira ronda de cada novato no painel. Munily, referência de paridade, anuncia onboarding
com capacitação de guardas em 3 dias — nosso alvo é menor porque o fluxo é mais estreito
(só check-point, não a portería inteira), mas a lição vale: **sem capacitação no posto, não há adoção**.

---

## 2. Fluxo do trabalhador em <30 segundos por ponto

### 2.1 Orçamento de segundos (ponto normal, sem ocorrência)

| Passo | Meta | Desenho que garante |
|---|---:|---|
| Abrir (app já logado no posto / PIN de 4 dígitos se trocou o turno) | 0–3s | Sessão do **posto**, não da pessoa; PIN staff sem email (já previsto no B1.8 portería) |
| Ler o ponto (NFC tap ou QR) | 2–5s | NFC = encostar, sem mirar câmera; QR = câmera já aberta na tela inicial, leitura automática |
| Checklist (3–5 itens máx., tudo "bien" por padrão) | 5–10s | Botões grandes sim/no; padrão pré-marcado "sin novedad", trabalhador só toca o que está mal |
| Confirmar | 2s | Um botão; feedback háptico/sonoro (sótano barulhento, tela no sol) |
| **Total** | **≈15–20s** | Margem até 30s para celular modesto |

Foto **só quando exigida** (ocorrência, ou amostragem aleatória configurada, ex. 1 em cada
10 passagens em pontos críticos): +10–15s, e a foto pode subir depois — o registro fecha
offline e a imagem sincroniza quando houver rede. Ocorrência completa (foto + categoria +
nota de voz de 10s em vez de digitar): alvo **<60s**, fora do orçamento dos 30s porque é exceção.

### 2.2 Restrições reais de campo

- **Celular modesto / sem dados:** offline-first de verdade — ronda inteira (pontos, checklists,
  fotos comprimidas) funciona sem rede e sincroniza no Wi-Fi da portería. Sótano e cuarto de
  bombas não têm sinal: se exigir rede, o dado nasce falso. Aparelho do **posto** (vigilância)
  é o padrão recomendado; BYOD só com compensação de dados acordada (ver §3.2 — ferramenta é
  do empregador). Android barato sem NFC é comum: **QR é o caminho universal, NFC é acelerador**
  onde o aparelho suporta — nunca requisito.
- **Staff sem email:** identidade por PIN + nome na lista do posto (criado pelo admin/supervisor);
  nada de cadastro com email/senha para vigilante/aseo. Troca de turno = troca de PIN, 5s.
- **Luvas / mãos molhadas (aseo, piscina):** NFC resolve a leitura; checklist com alvos de
  toque ≥48px, sem gestos finos, sem digitação obrigatória (nota por voz ou categorias).
  Na piscina, celular em capa impermeável do posto ou ponto lido na entrada da zona seca.
- **Turno noturno:** NFC evita mirar QR no escuro; UI escura (não cega o vigilante nem entrega
  a posição), lanterna do app só sob demanda, sem flash automático na foto. Ronda noturna é
  onde o dado vale mais (é a que ninguém vê) e onde a fraude é mais tentadora — sequência +
  tempos mínimos + foto amostral importam mais aqui que em qualquer outro turno.
- **Analfabetismo digital/parcial:** ícones + cor + texto curto es-CO; checklist com no máximo
  5 itens em linguagem do posto ("puerta cerrada", "sin fugas", "extintor en su sitio") —
  nunca jargão de SG-SST na tela do trabalhador.

### 2.3 O que quebra na primeira semana — e a mitigação

| Quebra | Sinal | Mitigação desenhada |
|---|---|---|
| Etiqueta não lê (reflexo, sujeira, NFC em metal) | "Punto no legible" repetido | Código curto digitável; reposição do estoque; revisar posição/material do ponto |
| Celular do posto descarregado/compartilhado com a portería | Rondas faltando num turno inteiro | Carregador fixo no posto + bateria como item do relevo de turno; registro tardio justificado (nunca edição silenciosa) |
| Equipe escaneia tudo de uma vez no fim do turno (foto do QR no celular) | Tempos impossíveis entre pontos | Tempo mínimo por trecho + foto amostral no local; painel mostra o padrão ao supervisor — conversa de gestão, não punição automática |
| Checklist vira "todo bien" automático | Zero ocorrências em 2 semanas | Checklist curto e rotativo (pergunta muda), foto amostral, supervisor confere 1 ponto/semana presencialmente |
| Aseo sem celular / sem dados | Pontos de aseo zerados | Aparelho do posto compartilhado por zona ou tablet na portería; offline; nunca exigir plano de dados pessoal |
| Supervisor do fornecedor boicota (dado expõe falha) | Adoção só num turno | Relatório vai também ao fornecedor (prova a favor dele — §4); cláusula no contrato antes de ligar |
| Administrador não olha o painel | Exceções acumulam, equipe percebe e abandona | Resumo diário de exceções por WhatsApp/email (M74) + relatório mensal ao consejo automático; sem leitura, não há sistema |
| Rotatividade: novato não sabe | Pontos pulados após troca de pessoal | Cartão no posto + tour no primeiro PIN + primeira ronda validada pelo supervisor |

Regra de ouro da implantação: **primeira semana em modo aprendizagem** — dado coletado, nenhuma
glosa/sanção baseada nele, reunião de 30 min no dia 7 para ajustar pontos/checklists. Glosa
com dado de semana 1 destrói a confiança e a adoção junto.

---

## 3. Normas e limites (fontes citadas; sem artigo inventado)

> Leitura FDE+Segurança para desenho de produto — **não substitui conceito jurídico**. Antes de
> regra dura (retenção, cláusula de glosa), validar texto oficial e, no piloto, o contrato real.

### 3.1 Ley 1581 de 2012 — o dado do trabalhador

O registro de check-point é **dado pessoal** (quem, onde, quando — e localização é dado pessoal
para fins da Ley 1581). Consequências de desenho:

- **Finalidade declarada e específica** (princípio de finalidade, art. 4º, lit. b — tratamento
  com finalidade legítima informada ao titular; Corte Constitucional C-748/2011 exige propósito
  específico e explícito, uso diverso só com autorização expressa). Finalidade do produto, em
  uma frase para a política: *"verificar la prestación del servicio contratado (rondas, aseo,
  inspecciones) y la seguridad de las zonas comunes"* — **não** "monitorear al trabajador".
  Usar o dado para outra coisa (ex.: ranking de produtividade, desconto salarial automático)
  rompe a finalidade declarada.
- **Autorização prévia e informada** do trabalhador, colhida pelo empregador dele (empresa de
  vigilância/aseo ou a própria copropiedad se é pessoal direto), com aviso claro: o que se
  registra, quem vê, por quanto tempo, como exercer direitos (conocer/actualizar/rectificar/
  suprimir). Silêncio não é autorização.
- **Sem biometria no check-point.** Huella/rostro são dados sensíveis (art. 5º) com proteção
  reforçada e alternativa não biométrica esperada; PIN + ponto físico prova o serviço sem
  entrar nesse regime. (Facial de residente tipo MAIA é outro módulo, outro consentimento.)
- **Localização pontual, nunca rastreamento contínuo.** O desenho registra a passagem pelo
  ponto fixo — não GPS contínuo do celular. É a diferença entre *marcar* e *rastrear*, e é o
  que passa no teste de necessidade/proporcionalidade (ver §3.2). Se um dia houver GPS, só no
  instante do registro e só dentro do turno.
- **Papéis:** a copropiedad/empresa contratante é *responsable del tratamiento*; a GestiaPH é
  *encargada* (trata por conta dela) — contrato de encargo, acesso mínimo, registro de bases
  (RNBD/SIC) a cargo do responsable. Acesso ao dado individual: administrador e supervisor do
  fornecedor; consejo vê **agregado** (cumprimento %), não a trilha nominal de cada vigilante.
- **Retenção (proposta de produto, configurável):** registros de ronda/aseo **12 meses** online
  (cobre glosa, renovação anual e reclamação de seguro do período), depois anonimização/
  agregação; ocorrências com foto ligadas a incidente: até o fechamento do caso + prazo do
  contrato. Retenção infinita "porque pode servir" viola finalidade/minimização. Legal hold
  quando houver disputa — suspensão da purga, registrada.
- **Foto de ocorrência:** orientar a fotografar o *fato* (fuga, puerta abierta), não pessoas;
  se aparecer residente/visitante, o dado entra na mesma política (acesso restrito, mesma retenção).

### 3.2 Direito trabalhista CO — controle de ronda ≠ vigilância desproporcional

- O empregador pode dirigir e controlar o trabalho (subordinação, CST art. 23), mas sem afetar
  honra/dignidade/direitos mínimos (arts. 57/59), e medidas de controle cabem no Reglamento
  Interno de Trabajo (art. 108) — ou seja: **o controle deve estar escrito e ser conhecido
  antes**, não ser surpresa. Fontes de análise laboral CO convergem: geolocalização/controle
  é lícito com finalidade legítima, informação prévia e proporcionalidade; rastreamento 24/7
  ou fora do turno viola intimidade.
- **Jornada:** máxima legal hoje em 42 h/semana (redução gradual já concluída segundo as fontes
  consultadas); vigilância trabalha em turnos longos com horas extras/recargos — o registro de
  ronda **não pode** virar instrumento para estender jornada sem pagamento, nem para cobrar
  disponibilidade fora do turno. Ley 2191 de 2022 (desconexión laboral) reforça: nada de
  notificações/cobrança ao trabalhador fora da jornada pelo app.
- **Ferramenta é do empregador** (CST art. 57, fornecer instrumentos): exigir celular e dados
  pessoais do vigilante/aseadora sem compensação é passivo trabalhista e mata a adoção.
  Aparelho do posto resolve os dois problemas.
- **Disciplina:** dado de check-point é indício, não sentença. Sanção exige devido processo
  interno (descargos); glosa ao fornecedor exige contraditório (ele pode justificar: emergência
  atendida, ponto danificado). O produto deve ter fluxo de **justificativa** de exceção antes
  de qualquer consequência — desenho, não só cláusula.
- **Quem é o empregador importa:** se vigilância/aseo são terceirizados, a copropiedad não
  disciplina o vigilante — cobra o **serviço da empresa** (glosa/renovação). O painel do
  administrador mostra cumprimento do contrato; a gestão da pessoa é do fornecedor. Misturar
  os dois papéis cria risco de vínculo/ingerência e é o erro clássico de conjunto.

### 3.3 Vigilância privada — SuperVigilancia e minuta digital

- O setor é regulado pelo **Decreto-ley 356 de 1994** (Estatuto de Vigilancia y Seguridad
  Privada), sob inspeção da Superintendencia de Vigilancia y Seguridad Privada; o vigilante
  opera com credencial vigente e consignas do posto. A GestiaPH **não presta vigilância** —
  registra o serviço de quem é licenciado (mesma fronteira que concorrentes declaram).
- **Minuta/libro de novedades:** elemento mínimo do posto no protocolo residencial da
  SuperVigilancia; registra relevo (entrega/recebimento com ≥15 min de antecedência e recorrido
  conjunto), ingressos, novidades, objetos achados, visitas de supervisor/autoridade, sem
  borrones nem tachaduras. A ronda com check-point **alimenta** a minuta (rondas realizadas e
  estado de pontos críticos são exatamente o que se anota num turno sem incidentes), não a
  substitui por decreto nosso.
- **Minuta digital:** fontes do setor afirmam que o formato digital é admitido se garantir
  inalterabilidade, identificação inequívoca de quem registra e conservação íntegra — requisitos
  que nosso desenho atende (PIN por pessoa, registro append-only com hash-chain já previsto na
  plataforma, retenção definida). **Ressalva:** não localizamos a resolução específica no texto
  oficial nesta frente; antes de vender "minuta digital válida ante SuperVigilancia", confirmar
  a norma vigente. Transição segura no piloto: **papel e digital em paralelo por 30 dias**,
  com a empresa de vigilância aceitando por escrito o formato digital como registro do serviço.
- Credencial/curso do guarda e licença da empresa continuam sem módulo (lacuna já mapeada nos
  serviços das administradoras) — check-point não resolve isso; no máximo alerta vencimento
  se o cadastro existir (M52/M39).

### 3.4 SG-SST — inspeções e brigada

- Copropiedad com trabalhadores diretos é **empregadora**; com tudo terceirizado, é
  **contratante** que verifica e coordena — em ambos os casos o SG-SST aplica: Decreto 1072
  de 2015 (capítulo SG-SST, art. 2.2.4.6.1 em diante) + padrões mínimos da Resolución 0312
  de 2019, proporcionais a nº de trabalhadores e classe de risco.
- O que o check-point prova dentro do SG-SST: **inspecciones planeadas** de segurança locativa
  (extintores, gabinetes, rotas, sinalização) com registro e **cierre de hallazgos** — o
  check-list no ponto gera o achado, o achado vira tarefa com dono e prazo, a revisita ao
  ponto fecha. Brigada de emergência e plano de emergências (simulacro ao menos anual,
  art. 2.2.4.6.25) ganham evidência de presença nos pontos (punto de encuentro, botiquín, DEA).
- Limite honesto: check-point é **evidência de execução**, não o SG-SST. Matriz de perigos,
  COPASST (mensal — o quadro de manutenção já flagrou conjunto fazendo cuatrimestral),
  exámenes médicos e responsável com licença continuam sendo sistema de gestão, não etiqueta.

### 3.5 Seguros

- A copropiedad deve manter póliza de zonas comuns (Ley 675, art. 15 — já citado no relatório
  de manutenção) e o administrador responde pela conservação/segurança (art. 50). Registro de
  rondas/inspeções com evidência é o que sustenta uma reclamação (roubo, dano, incêndio) e a
  defesa da copropiedad/administradora: prova de diligência. Sem registro, a discussão vira
  palavra contra palavra — e a seguradora sabe disso.
- Não prometer desconto de prêmio: nenhuma fonte consultada sustenta desconto automático por
  check-point. O argumento comercial correto é **reclamabilidade e defesa**, não preço da póliza.
- Certificação vencida (ascensor, RCI) pode comprometer cobertura — integração já desenhada na
  manutenção; o check-point de inspeção não substitui certificação de organismo acreditado.

---

## 4. Valor comercial

### 4.1 Prova de serviço: glosa e renovação

Vigilância e aseo são, tipicamente, as duas maiores linhas do orçamento de um conjunto — e as
menos prováveis: paga-se o mês inteiro por um serviço cuja execução ninguém viu. O check-point
muda a conversa de "acho que não fizeram a ronda" para um número contratável:

- **Cláusula modelo (para o contrato, não para o app):** cumprimento de rondas/inspeções ≥ X%
  dos pontos programados, medido pelo sistema, com janela de justificativa de 48 h por exceção;
  abaixo disso, glosa proporcional ou plano de melhoria com prazo; reincidência = causal de
  não renovação. Sem cláusula prévia, dado vira briga; com cláusula, vira gestão.
- **Pacote de evidência mensal** (exportável, íntegro): % cumprimento por turno/zona, exceções
  justificadas vs. não justificadas, ocorrências com foto e tempo de resposta, pontos
  danificados e reposição. É o anexo da fatura do fornecedor — ele mesmo passa a querer o
  registro, porque prova o serviço quando o consejo questiona.
- **Renovação:** histórico de 12 meses transforma a renovação em decisão com dado (tendência,
  não o último incidente) e a licitação de troca em comparação justa entre fornecedores.

### 4.2 Relatório para o consejo (1 página, mensal, automático)

Cinco perguntas, sem trilha nominal de trabalhador: 1) rondas cumpridas % (meta vs. real);
2) ocorrências do mês e tempo de fechamento; 3) inspeções SG-SST/extintores em dia?;
4) pontos danificados aguardando reposição; 5) glosa aplicada/justificada no mês.
É o mesmo padrão do relatório de cumprimento da manutenção — consejo não quer painel, quer
uma página que responda "o que pagamos foi feito?".

### 4.3 Diferencial vs. concorrentes

- **Munily é a referência de paridade** (único do grupo A com rondas QR/NFC + novidades com
  foto/localização; vende para empresas de vigilância: bitácora digital, entrega de posto,
  métricas por cliente, "evidencia, no palabra"). Igualar isso é o mínimo (matriz item 30,
  B2.12). Preço não publicado (cotação pós-demo) — nossa âncora de preço público segue sendo
  vantagem se a mantivermos.
- **Onde a GestiaPH ganha:** o mesmo ponto serve vigilância + aseo + SG-SST + manutenção
  preventiva (Munily é centrado em vigilância/portería); o dado cai no **contrato e na glosa**
  (M24), no orçamento e no relatório do consejo, não num painel isolado; administradora
  multi-conjunto vê exceções de todos os conjuntos numa fila (L1) e compara fornecedores
  entre conjuntos; offline + PIN sem email + QR universal (sem exigir NFC/biometria).
- **Onde não prometer:** não somos empresa de vigilância, não fazemos ronda, não substituímos
  credencial/minuta oficial sem a validação do §3.3. Vender além disso cria o risco jurídico
  que a carta do time manda sinalizar, não executar.

### 4.4 Objeções prováveis — e respostas

| Quem | Objeção | Resposta (produto + comercial) |
|---|---|---|
| Fornecedor vigilância | "Isso é para me glosar / vigiar meu pessoal" | É prova a favor: sem registro, qualquer incidente vira culpa dele. Cláusula com justificativa e semana de aprendizagem; ele vê o mesmo painel, em tempo real, antes do cliente |
| Fornecedor vigilância | "Meu pessoal não tem celular/dados" | Aparelho do posto + offline; custo de etiqueta < COP 700 mil/conjunto, uma vez — detalhado no §1.3 |
| Fornecedor aseo | "Aseo não é ronda, é limpeza" | Check de abertura/fechamento de zona (5 itens) prova o serviço e protege a equipe de reclamação injusta de residente |
| Equipe (vigilante/aseo) | "É vigilância sobre mim / vão me demitir pelo app" | Finalidade escrita e limitada (§3.1), sem GPS contínuo, sem biometria, fora do turno não registra; exceção tem justificativa antes de consequência |
| Equipe | "Mais trabalho, mesmo salário" | <30s/ponto substituindo o caderno/planilla que já preenchem; se demorar mais que o papel, o desenho falhou — medir no piloto |
| Administrador | "Não tenho tempo de olhar painel" | Exceção, não painel: resumo diário só do que falhou + relatório mensal automático ao consejo |
| Consejo | "Residente vai ver etiqueta feia na parede" | Placa discreta 7×7 cm em ponto de serviço (não em hall social nobre); custo único < 1% de um mês de vigilância — apresentar com o número do §1.3 |
| Consejo/admin | "E se falsificarem o QR?" | Sequência+tempos+foto amostral+PIN; fraude perfeita não existe, mas o custo de fraudar supera o de fazer a ronda — que é o ponto |

### 4.5 Critérios de aceite do piloto (3–5 conjuntos, 30 dias)

1. ≥90% dos pontos programados registrados na semana 4 (semana 1 é aprendizagem).
2. Tempo mediano por ponto ≤30s; ocorrência ≤60s (medido no app, não declarado).
3. ≥80% das exceções com justificativa em 48 h; zero glosa baseada em dado sem contraditório.
4. Reposição de etiqueta danificada ≤7 dias; taxa de dano medida vs. premissa do §1.5.
5. Administrador abre o resumo diário ≥5 dias/semana; consejo recebe a página mensal e a entende
   sem explicação (teste com 1 consejo real).
6. Zero registro fora de turno e zero GPS contínuo — auditável no dado.

Se 1–2 falharem, o problema é desenho de campo (ponto/checklist/aparelho), não a equipe —
ajustar antes de escalar. Se 5 falhar, o problema é comercial: sem leitor, não há sistema.

---

## Fontes

**Internas:** `gestiaph-time-papeis.md` (carta), `gestiaph-manutencao-preventiva-relatorio.md`,
`gestiaph-administradoras-servicos-relatorio.md`, `gestiaph-paridade-concorrentes-relatorio.md`
+ `../paridade/matriz-paridade.md` (item 30) e `concorrentes-grupo-a.md` (Munily).

**Preços CO (consultados 2026-12-12):** Demoss Prototipado — sticker NFC NTAG213 $1.500
(demosspro.com); PixelArt Bogotá — vinilo por medida/quantidade, 7×7 cm ×300 = $199.000
(pixelart-impresion.com/stickers-calcomanias-adhesivos); Calcaprint — pliego ≈500 un 4×4 cm
$45.000 (calcaprint.com); Fábrica Núcleo — pack 100 stickers 5×5 cm $29.900
(comunicaciongraficanucleo.com/stickers); RescueMe CO — placa QR acero inoxidable $15.000
(rescueme.com.co); InsigniaPet — placa láser acero 304 desde $34.900 (insigniapet.com);
Falabella CO — placa QR acero inoxidable $50.000 (falabella.com.co).

**Normas e análise:** Ley 1581 de 2012 (finalidade art. 4º lit. b; dados sensíveis art. 5º) —
conceito SIC 15-105561 e guias laborais CO (allabogados.com, buk.co — biometria no trabalho);
geolocalização laboral e proporcionalidade, CST arts. 23/57/59/108, jornada 42 h, Ley 2191
de 2022 (kinmu.app, cucutime.com, lenoxhr.com — análise, não texto oficial); Decreto-ley 356
de 1994 e minuta/protocolo residencial SuperVigilancia, relevo ≥15 min (proware.com.co,
tavelik.com — fontes do setor; confirmar norma de minuta digital no texto oficial);
SG-SST Decreto 1072 de 2015 / Resolución 0312 de 2019 em PH (moraich.com, asambleas.click,
aptologia.com). Ley 675 arts. 15/50 conforme relatório interno de manutenção.

**Concorrente:** Munily — rondas QR/NFC, bitácora digital, onboarding de guardas
(munily.com/seguridad, munily.com/preguntas, blog.munily.com); comparativo portea vs Munily
(portea.com.co/blog/portea-vs-munily — fonte concorrente, dados de Munily do site dele).

**Ressalvas:** preços são de varejo/lote pequeno consultados na data — cotar placa industrial
em lote antes de fechar kit; norma de minuta digital e retenção exigem validação jurídica;
taxas de dano/vandalismo e tempos são premissas de campo a medir no piloto (§4.5).
