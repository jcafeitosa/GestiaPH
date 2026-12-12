# GestiaPH — Ocupação e vínculos · 05a Formulário em camadas e regras do cadastro de inquilinos temporários

**Ordem do Julio (2026-12-12 14:47 -05):** proprietários devem cadastrar
**todos** os inquilinos temporários, anexando dados e documento de
identificação, período da estadia e qualquer outra informação importante —
simples, porém completo.
**Times:** System Designer C + FDE C, sob a Lume (centro). Peça do anexo 05.
**Base (não duplicada):** [relatório-mestre](README.md)
(dois ramos Proprietários × Inquilinos; <30 dias = vivienda turística,
≥30 dias = Ley 820; silêncio do regulamento é estado próprio) ·
[04 · Fluxo Airbnb autorizado](04-fluxo-airbnb-checkin-checkout.md) e peças
[04a](04a-fluxo-ponta-a-ponta.md) (fluxo, validações V1–V11, 13 estados) ·
[04b](04b-excecoes-privacidade-matriz.md) (exceções E01–E15, 14 campos
mínimos, 12 proibições PR-01..PR-12, matriz de 12 partes) ·
[04c](04c-spec-delta.md) (spec delta, invariantes, `short_stay`/
`short_stay_guest`) · [04d](04d-controle-chaves.md) (custódia de chaves).
**Idioma:** documento em pt-BR; **produto em es-CO** — todo rótulo, ajuda,
erro e estado exibido abaixo já está em espanhol colombiano, pronto para o
catálogo de mensagens.
**Natureza:** desenho/documentação pronto para desenvolvimento, não
implementação nem assessoria jurídica. O que depende de confirmação legal
está nomeado como gate jurídico com recomendação aplicada e ponto de
variação — nenhuma lacuna fica só nomeada.

---

## 0. Decisões que reconciliam "todos + documento" com a base existente

A ordem do Julio é mais exigente que o mínimo do 04b ("acompanhante adulto:
nome + últimos dígitos"). Este desenho a cumpre **sem** quebrar as
invariantes já decididas (minimização Ley 1581, hóspede com 0 contas,
portería confirma o fato, 0 sanções automáticas):

1. **Todos os que pernoitam são cadastrados individualmente.** Adulto
   (principal e cada acompanhante) = nome completo + tipo e número de
   documento. Não existe "reserva para 4" sem os 4 nomes: a contagem
   sozinha não fecha o cadastro (§3, gate G-05/G-06). Quem ainda não sabe
   os nomes salva rascunho — mas rascunho não gera credencial nem chave.
2. **"Anexar o documento" = foto ou arquivo do documento de cada adulto,
   no cofre — nunca retenção física nem exibição ampla.** Reconciliação
   da Lume sobre a diretriz do Julio (detalhe canônico no 05b): o anexo
   é obrigatório no cadastro completo, enviado pelo link seguro do
   titular ou pelo anfitrião com ratificação, com OCR de lista branca e
   confirmação humana; imagem cifrada em cofre separado, mascaramento
   por papel (portería vê últimos 3 dígitos e **nunca a foto**), retenção
   curta e acesso auditado. Isso reformula só a PR-02 do 04b; PR-01
   (reter o documento físico) segue proibida e reforçada, e selfie/
   facial seguem fora. Cadastro sem anexo só como estado provisório
   fundamentado com prazo e dono (05b), sem negação automática.
3. **Menor é cadastrado como contagem + faixa etária + adulto
   responsável nomeado** (nome do menor opcional, por decisão do
   responsável; sem documento próprio por padrão — 04b §2.2 campo 7,
   E03). "Todos cadastrados" se cumpre pelo censo de emergência e pela
   capacidade; coletar documento de criança para abrir a portería é
   desproporcional e cria risco de proteção maior que o benefício. Menor
   desacompanhado nunca fecha cadastro sozinho (E03-4, §3.3).
4. **Contato essencial tem duas metades.** O **responsável 24h**
   (anfitrião/gestor) é obrigatório e vem pré-preenchido — é ele quem a
   portería aciona nas exceções E01–E15. O **contato do hóspede**
   (telefone/email) é pedido na camada essencial, mas só vira canal
   direto com opt-in dele (M74/Baileys D6); sem ele, credencial e regras
   chegam pelo anfitrião e o cadastro **não** fica incompleto por isso
   (04b campo 8). Obrigar telefone do hóspede como condição de entrada
   puniria quem reservou por canal que não o expõe, sem ganho de
   segurança: quem responde pela estadia é o anfitrião.
5. **Simples = camadas com gate visível, não formulário curto que esconde
   dado.** Camada essencial (<2 min) captura o que reserva a data e
   identifica o principal; camada completa coleta o resto sem fricção
   (acordeões condicionais, pré-preenchimento, link de autopreenchimento
   do hóspede). O que separa "salvo" de "pode entrar" é um **checklist de
   completude** (§3.1) mostrado ao anfitrião em linguagem simples:
   *"Faltan 2 datos para emitir la credencial"* — nunca um erro genérico
   na portería com o hóspede na frente.
6. **Opcional vazio não é incompleto.** Veículo, pet, acessibilidade,
   emergência e observações só entram no gate quando a declaração é
   "sim" (aí o detalhe vira condicional-obrigatório: declarou veículo,
   placa é obrigatória). Declaração negativa explícita ("sin vehículo",
   "sin mascota") é dado: é o que permite à portería distinguir "não
   declarou" de "declarou que não".
7. **RNT não se digita por estadia.** Ele é herdado da habilitação do
   anfitrião/autorização da unidade (04a §1.4, 04c tabela 1), exibido
   somente-leitura no formulário com vigência. Digitar RNT a cada reserva
   convida erro e fraude de digitação; o que a estadia precisa é
   **validar** que o RNT herdado cobre o período quando a política o
   exige (§3.1, G-09).

---

## 1. O formulário em camadas

### 1.1 Arquitetura das camadas

| Camada | Nome no produto (es-CO) | Para quê | Orçamento |
|---|---|---|---|
| **0 · Contexto herdado** (sem digitação) | — (cabeçalho da tela) | Unidade, anfitrião, autorizante, política vigente, RNT, capacidade, responsável 24h: tudo pré-preenchido do vínculo/autorização. O anfitrião confirma, não digita | 0 campos · 0–1 toque |
| **1 · Essencial** | `Datos de la estancia` | Reservar a data e identificar o hóspede principal: unidade, período com horas, principal + documento, contatos, quantas pessoas | <2 min · §1.4 |
| **2 · Completa** | `Huéspedes y detalles` | Todos os hóspedes, menores com responsável, veículo, pet, canal/código, acessibilidade, emergência, observações — acordeões que só abrem quando aplicáveis | +20–40 s por pessoa/condicional · §1.4 |
| **3 · Revisão e gate** | `Revisión` | Checklist de completude (§3.1), regras da copropiedad geradas da política, confirmação e emissão de QR/PIN | 1 tela · 1–2 toques |

Regras de UX que valem para as três camadas (FDE):

- **Uma tela por camada, salvamento automático** a cada campo válido
  (`borrador`); fechar o app não perde nada. Botão secundário sempre
  visível: `Guardar y completar después` — o rascunho volta com o
  checklist do que falta, e lembrete ao anfitrião na véspera do check-in
  se ainda estiver incompleto (template T-06 do 04a ganha a variante
  "faltan datos").
- **Nenhum campo aparece sem dizer por quê.** Ajuda curta sob o rótulo
  (coluna "Por quê" da tabela §1.3 vira microcopy es-CO). Campo que o
  anfitrião não entende é campo preenchido errado ou com dado inventado.
- **Erro é inline, específico e recuperável** — nunca "datos inválidos"
  no envio. Ex.: *"La salida debe ser después del ingreso"*, *"Esta
  unidad admite hasta 4 personas; llevas 5"*, *"Ya hay una estancia
  confirmada en estas fechas"* (com as datas do conflito, sem nome do
  outro hóspede).
- **Procedência por campo** (`declarado_anfitrion` · `declarado_huesped`
  via link · `importado_ical/api` · `presencial_porteria`), com quem e
  quando. É o que permite contestar dado errado sem reescrever história
  e distinguir erro de digitação de declaração falsa.
- **Acessibilidade do próprio formulário:** alvos ≥44 px, steppers para
  contagem (não teclado), calendário com noites calculadas ao vivo,
  máscara de telefone/placa, colar do canal de reserva aceito em todos
  os campos de texto (o anfitrião copia do Airbnb — o desenho assume
  isso em vez de fingir que ele digita).
- **Idioma do hóspede** é campo opcional da camada completa; instruções
  e regras saem nesse idioma quando houver tradução do template, sem
  prometer tradução que não existe.

### 1.2 Fluxo passo a passo (com toques)

Entrada: `Mi unidad → Estancias → Nueva estancia` (proprietário/
arrendatario anfitrião), `Estancias → Nueva` no escopo do mandato
(gestor), ou a partir de reserva importada `pendiente_datos` (iCal/API —
camada 1 vem pré-preenchida com datas/código, falta identidade).

| Passo | Tela es-CO | O que acontece | Toques/campos |
|---|---|---|---|
| 0 | (cabeçalho) | Sistema mostra unidade (se o anfitrião tem 1, pré-selecionada; se tem várias, seletor), política vigente em 1 linha (*"Estancias cortas permitidas con registro · hasta 4 huéspedes · RNT vigente hasta 31 mar 2027"*), responsável 24h pré-preenchido | 0–1 toque |
| 1 | `Datos de la estancia` | Calendário: toca ingresso, toca saída; horas pré-preenchidas da política (ex.: ingreso 15:00, salida 11:00), ajustáveis em steppers de 30 min; noites e janela da credencial calculadas ao vivo; stepper de adultos/menores | 2 toques de data + 0–4 de hora/contagem |
| 2 | (mesma tela) | Hóspede principal: nome, tipo de documento (chips: `Cédula de ciudadanía · Cédula de extranjería · Pasaporte · PPT/PEP · Otro`), número, telefone/email + opt-in | 3–4 campos digitados + 1–2 toques |
| 3 | `Huéspedes y detalles` | Cartão por acompanhante adulto (nome + documento; botão `Agregar huésped` repete); menores: quantidade + faixa etária + responsável (seletor entre os adultos já listados); toggles `¿Trae vehículo?` / `¿Trae mascota?` abrem só o detalhe necessário; canal (chips) + código se externo; acordeões opcionais fechados: acessibilidade, emergencia, notas | Ver §1.4 por cenário |
| 4 | `Revisión` | Resumo + checklist do gate (§3.1) com cada item ✓/falta; regras da copropiedad geradas da política; declaração do anfitrião (*"Confirmo que informé al huésped las reglas y que los datos son los de la reserva"*); botão `Confirmar estancia` ou, se falta dado, `Guardar borrador` com a falta nomeada | 1 toque de declaração + 1 de confirmar |
| 5 | `Estancia confirmada` | QR/PIN emitidos (janela futura), botão `Compartir credencial con tu huésped` (canal do anfitrião) ou envio direto se opt-in; chaves previstas listadas; o que a portería verá, em prévia fiel | 1 toque para compartilhar |

Atalhos sem fricção (todos auditados, nenhum pula o gate):

- **Link de autopreenchimento do hóspede** (`Completar datos`): o
  anfitrião compartilha um link tokenizado, sem conta, válido até o
  check-in; o hóspede principal preenche os dados dele e dos
  acompanhantes e dá o próprio opt-in/aviso de privacidade. O anfitrião
  **revisa e confirma** — dado do link entra como `declarado_huesped`
  pendente de confirmação, nunca confirma estadia sozinho. É a maior
  redução de fricção do desenho: quem tem os documentos na mão é o
  hóspede, não o anfitrião copiando de uma conversa.
- **Duplicar estadia anterior** da mesma unidade (mesmo hóspede que
  volta): pré-preenche pessoas/documentos mascarados e pede
  reconfirmação campo a campo sensível (documento não se reusa em
  silêncio — §6, B-07).
- **Importação** (API oficial/iCal/manual do 04a §2.5): cria
  `pendiente_datos` com datas/canal/código; o formulário abre direto no
  que falta. Importar nunca confirma (§3.4).

### 1.3 Tabela campo a campo

Legenda — **Obrigatoriedade:** `O` obrigatório · `C` condicional (obrigatório
quando a condição dispara) · `Op` opcional. **Quem vê** usa os códigos:
`ANF` anfitrião que cadastra · `PRO` proprietário autorizante não-anfitrião ·
`GES` gestor sob mandato · `POR` portería (leitura mínima) · `ADM`
administrador · `LIM` limpeza · `CON` consejo (só agregado) · `HUE` o
próprio hóspede. Documento completo: só cofre + `ADM` com finalidade
auditada + prestador para TRA/SIRE; `POR` vê últimos 3 dígitos; `PRO` não
vê documento de hóspede da operação do arrendatario/gestor (04c matriz
linha 2).

#### Camada 0/1 — Essencial

| # | Campo (es-CO) | Obrig. | Por quê | Validação | Preenche | Vê |
|---|---|---|---|---|---|---|
| F-01 | `Unidad` | O | Amarra estadia, capacidade, política e chaves à unidade certa | Só unidades onde quem cadastra tem vínculo/mandato vigente; pré-selecionada se única | Sistema (confirma) | ANF·PRO·GES·POR·ADM·LIM |
| F-02 | `Fecha y hora de ingreso` | O | Janela da credencial, teto de noites, chegadas do dia na portería | Data ≥ hoje − tolerância; hora dentro da janela da política ou exceção pedida (§3.3); fuso `America/Bogota` | ANF/GES ou importação | ANF·PRO·GES·POR·ADM·LIM |
| F-03 | `Fecha y hora de salida` (+ `Noches` calculado) | O | Idem + expiração de acessos e limpeza | Saída > ingresso; **<30 noites** (≥30 orienta vínculo Ley 820, 04a §0.1); ≤ teto de noites consecutivas da política | ANF/GES ou importação | Idem F-02 |
| F-04 | `Hora estimada de llegada` | Op | Portería prepara recepção; voo atrasado vira E02, não surpresa | Dentro do dia do ingresso; não move a janela da credencial | ANF/GES/HUE (link) | ANF·GES·POR·ADM |
| F-05 | `¿Cuántas personas se hospedan?` — `Adultos` / `Menores` (steppers) | O | É a declaração de "todos": define quantos cartões a camada completa exige e confere capacidade já na camada 1 | Adultos ≥1; adultos+menores ≤ capacidade (§3.5) ou exceção; menores >0 exige responsável na camada 2 | ANF/GES | ANF·PRO·GES·POR·ADM·LIM (só contagem) |
| F-06 | `Nombre completo del huésped principal` | O | Quem responde pela estadia e recebe a credencial; identificação na portería | 2–80 caracteres; alerta (não bloqueio) se 1 só palavra; normaliza espaços/maiúsculas sem alterar o declarado | ANF/GES/HUE | ANF·GES·POR·ADM (PRO só nome, sem documento) |
| F-07 | `Tipo de documento` (principal) | O | Conferência presencial proporcional; estrangeiro não precisa de cédula local (E11) | Catálogo fechado: cédula de ciudadanía, cédula de extranjería, pasaporte, PPT/PEP, documento de origen, otro | ANF/GES/HUE | ANF·GES·POR (só tipo)·ADM |
| F-08 | `Número de documento` (principal) | O | Distinguir homônimo, TRA do prestador, ordem do Julio ("anexar documento") | Formato flexível por tipo (alfanumérico 5–20, sem exigir padrão que exclua estrangeiro); sem checksum inventado; duplicado na mesma estadia = erro; mesmo documento com nome muito diferente em outra estadia = sinal ao ADM, não bloqueio | ANF/GES/HUE | Cofre; POR últimos 3; ADM auditado; prestador TRA/SIRE |
| F-09 | `País emisor del documento` | C (documento estrangeiro) | SIRE do prestador; nunca fila separada nem score (PR-06) | Catálogo de países; campo **segregado do prestador** | ANF/GES/HUE | Prestador·ADM; **nunca POR/vizinho** |
| F-10 | `Teléfono del huésped principal` + `Autoriza recibir avisos de su estancia` (opt-in) | Op (C para envio direto de credencial/regras) | Instruções de chegada e avisos sem depender do anfitrião | E.164; CO 10 dígitos com +57 pré-preenchido; opt-in separado do número (ter o número ≠ poder escrever) | HUE (link) ou ANF declarando autorização | M74 (quem notifica)·ANF·GES; nunca diretório |
| F-11 | `Correo del huésped principal` | Op | Alternativa de envio quando não há WhatsApp | Sintaxe de email; mesmo opt-in de F-10 | Idem F-10 | Idem F-10 |
| F-12 | `Responsable 24 horas` (nome + telefone) | O (pré-preenchido) | Quem a portería aciona em E01–E15; sem ele, exceção vira espera na rua | Herdado do anfitrião/gestor; editável só para pessoa do mandato; telefone válido e distinto de número pessoal de porteiro | Sistema (ANF confirma/troca dentro do mandato) | POR·ADM·ANF·GES |
| F-13 | `Canal de la reserva` (chips: `Directa · Airbnb · Booking · Otra plataforma · Gratuita/familiar`) | O | Natureza da operação (turística × gratuita), deduplicação, RNT aplicável | Catálogo fechado; lembra a última escolha do anfitrião, sem presumir | ANF/GES ou importação | ANF·GES·ADM (POR não vê canal/preço) |
| F-14 | `Código de la reserva` | C (canal externo) | Deduplicar reimportação e casar cancelamento do canal (§3.4) | 4–40 caracteres; guardado com hash para busca, exibido mascarado | ANF/GES ou importação | ANF·GES·ADM (mascarado) |
| F-15 | `RNT` (somente-leitura: número + vigência + estado) | C (política exige / operação turística) | Habilitação do prestador sem redigitar por estadia (§0.7) | Herdado da autorização da unidade; vigência deve cobrir toda a estadia quando exigido (G-09) | Sistema | ANF·GES·ADM (POR não vê) |

#### Camada 2 — Completa (sem fricção: só abre o que se aplica)

| # | Campo (es-CO) | Obrig. | Por quê | Validação | Preenche | Vê |
|---|---|---|---|---|---|---|
| F-16 | `Nombre completo` (cada acompanhante adulto, cartão repetível) | O por adulto declarado em F-05 | "Todos cadastrados": censo, capacidade, emergência, quem pode receber chave | Idem F-06; cartão vazio com adulto contado = gate aberto nomeado | ANF/GES/HUE | ANF·GES·POR·ADM |
| F-17 | `Tipo y número de documento` (cada acompanhante adulto) | O por adulto | Idem F-08, para todos — não só o principal | Idem F-07/F-08; documento repetido entre acompanhantes = erro | ANF/GES/HUE | Cofre; POR últimos 3; ADM auditado |
| F-18 | `¿Recibe credencial propia?` (por acompanhante adulto) | Op (padrão: não) | Acompanhante que entra sozinho precisa de QR/PIN próprio (04c §1.2) | Só adulto com F-16/F-17 completos; credencial morre com a estadia | ANF/GES | ANF·GES·POR·ADM |
| F-19 | `Menores`: quantidade + `Rango de edad` por menor (`0–2 · 3–11 · 12–17`) | C (menores >0) | Capacidade, censo, preparo (berço, segurança) sem coletar documento de criança | Faixas fechadas, sem data de nascimento; soma confere com F-05 | ANF/GES/HUE | ANF·GES·POR (contagem)·ADM |
| F-20 | `Adulto responsable del menor` (seletor entre adultos listados) | C (menores >0) | Menor nunca está "solto" no cadastro; responsável é quem a portería procura | Deve ser adulto da própria estadia; menor sem responsável = gate fechado (§3.3) | ANF/GES/HUE | ANF·GES·POR·ADM |
| F-21 | `Nombre del menor` | Op (decisão do responsável) | Chamar a criança pelo nome em emergência, se a família quiser | Só nome, sem documento; suprimível a pedido do responsável | HUE/ANF | ANF·GES·ADM (POR só se responsável autorizar exibir) |
| F-22 | `¿Trae vehículo?` → `Placa` + `Tipo` (`Carro · Moto · Otro`) + `¿Necesita parqueadero?` | C (declarou veículo) | Vaga de visitante/huésped é serviço condicionado (E04); placa é o mínimo para a vaga | Placa CO (`ABC123`/`ABC12D`) ou estrangeira livre normalizada; sem placa, veículo não entra — a estadia entra a pé | ANF/GES/HUE | POR·ADM·ANF·GES |
| F-23 | `¿Trae mascota?` → `Especie y tamaño` + declaração separada `Es animal de asistencia` | C (declarou pet) | Regra de mascota do RPH, limpeza, zonas comuns (E04) | Espécie/porte declarados, sem raça como filtro; **animal de assistência não é mascota** nem paga taxa de mascota | ANF/GES/HUE | POR·ADM·ANF·GES·LIM (sim/não) |
| F-24 | `Accesibilidad y llegada asistida` (chips: `Movilidad reducida · Llegada asistida · Coche de bebé · Otro apoyo`) + detalhe curto | Op, voluntário | Portería/anfitrião preparam a chegada; nunca negar estadia por isso | Categorias funcionais, **sem diagnóstico**; dado sensível: retenção curta (§4) | HUE (link) preferencial; ANF só se hóspede pediu | POR (só o apoio operacional)·ANF·GES·ADM |
| F-25 | `Contacto de emergencia` (nome + telefone + relação) | Op | E14: quem avisar quando o hóspede não pode responder | Telefone E.164; relação em texto curto | HUE (link) | ADM·POR **só na emergência** (acesso registrado) |
| F-26 | `Idioma preferido del huésped` (`Español · English · Português · Otro`) | Op | Regras/instruções compreensíveis são regra cumprida | Catálogo curto; sem promessa de tradução inexistente | ANF/GES/HUE | ANF·GES·POR (rótulo) |
| F-27 | `Notas para portería` (texto curto) | Op | "Llega en taxi", "trae equipaje grande": operação do turno | ≤280 caracteres; aviso inline: *"No incluyas datos de salud, documentos ni pagos"* | ANF/GES | POR·ADM·ANF·GES |
| F-28 | `Notas internas del anfitrión` | Op | Memória da operação (limpeza, pedido especial da unidade) | ≤500 caracteres; mesmo aviso de F-27 | ANF/GES | ANF·GES (ADM só em caso) |
| F-29 | `Reglas de la copropiedad` (resumo gerado da política) + declaração `Informé al huésped` | O (declaração do anfitrião) | Hóspede não descobre regra na portería; aceite versionado (04b campo 9) | Texto gerado da política vigente, não texto livre; versão + hora gravadas; aceite direto do hóspede pelo link substitui a declaração | ANF declara ou HUE aceita | ANF·GES·ADM·HUE |
| F-30 | `Aviso de privacidad` (quem coleta, para quê, direitos Ley 1581) + registro de ciência | O (registro) | Base legal por finalidade (04b §2.1); sem aviso, coleta não se sustenta | Versão do aviso gravada; pelo link, ciência é do próprio hóspede; pelo anfitrião, declaração de que entregou o aviso | ANF declara ou HUE registra | ADM·ANF·HUE |
| F-31 | `Llaves a entregar` (somente-leitura, derivada do inventário 04d) | — (sistema) | Anfitrião e portería veem o mesmo jogo previsto; gate de chave (§3.2) | Itens em custódia disponíveis; falta de jogo alerta antes da chegada, não na portería | Sistema | ANF·GES·POR·ADM |

**Fora do formulário, deliberadamente** (fronteira de negócio +
minimização, 04a §2.1 / PR-11): preço da diária, comissão do canal, forma
de pagamento hóspede↔anfitrião, renda/emprego, estado civil, motivo da
viagem, selfie, biometria (a foto/arquivo do documento entra pelo cofre do 05b, não como campo livre). Campo novo só entra por esta
tabela (finalidade, validação, quem vê, retenção) — "o concorrente pede"
não é finalidade.

### 1.4 Orçamento de tempo e toques por camada/cenário

Pressupostos FDE (declarados para serem medidos no piloto, não promessa):
anfitrião recorrente, unidade única pré-selecionada, dados do hóspede à
mão ou coláveis do canal, horas padrão da política aceitas. Toque =
tap/clique ou foco de campo; digitar nome/documento conta como 1 campo,
não por tecla.

| Cenário | Camada 1 | Camada 2 | Revisão | Total estimado |
|---|---|---|---|---|
| **Solo, direta** (1 adulto, sem veículo/pet) | 2 datas + nome + doc (tipo+número) + telefone = 5 campos, ~7 toques | Declarações negativas já vêm do stepper (1 adulto, 0 menores) + toggles veículo/pet em "não" (2 toques) + canal (1) | 2 toques | **~60–90 s** · 12 toques |
| **Casal, Airbnb** (2 adultos, código de reserva) | Idem solo | +1 cartão de acompanhante (nome+doc = 3 campos) + código (1 campo colado) | 2 toques | **~2–2,5 min** · 17 toques |
| **Família** (2 adultos + 2 menores + carro + pet) | Idem, stepper 2/2 | +1 acompanhante, menores (faixa+responsável = 3 toques), placa (1 campo), pet (2 toques) | 2 toques | **~3–3,5 min** · 24 toques |
| **Mesma família via link do hóspede** | Anfitrião: datas + nome/telefone do principal (ou só datas + compartilhar link) | Hóspede preenche a dele; anfitrião revisa cartões pré-preenchidos | 2 toques | **Anfitrião ~45–60 s** · hóspede ~2 min no aparelho dele |
| **Importada iCal** (datas/canal/código prontos) | Só identidade do principal (3 campos) | Conforme pessoas | 2 toques | **~1–2 min** conforme grupo |
| **Gestor, 10 unidades** (mesma estadia-tipo repetida) | Unidade vira seletor (+1 toque) | Idem por estadia; duplicar estrutura sem duplicar pessoas | 2 toques | Sem atalho que pule pessoa: **o custo é por hóspede, não por unidade** — e é assim de propósito (§0.1) |

Leitura do orçamento: a camada essencial cumpre <2 min em todos os
cenários; a completa custa **~20–40 s por adulto adicional** e ~15 s por
condicional (veículo/pet/menor). Quem estoura o orçamento não é o
formulário — é caçar documento de acompanhante em conversa de WhatsApp.
Por isso o link de autopreenchimento e o "guardar y completar después"
são parte do desenho, não enfeite: eles movem a espera para fora do
momento do cadastro sem mover o gate.

---

## 2. Matriz de todas as partes (16) — o formulário visto de cada lado

Princípio permanente do Julio: nenhuma parte é externa ao desenho. Cada
linha vira permissão, campo/visibilidade (§1.3) ou teste (§5). Refina a
matriz de 12 do 04b separando principal × acompanhante × menor e
proprietário-anfitrião × proprietário-autorizante, porque **no
formulário** eles veem e decidem coisas diferentes.

| # | Parte | Interesses | Direitos | Deveres | Vê · Decide · Paga · Contesta |
|---|---|---|---|---|---|
| 1 | **Hóspede principal** (inquilino temporário I7) | Entrar sem burocracia, privacidade, regras claras | Acesso na janela, aviso de privacidade, direitos Ley 1581, não pagar dívida alheia | Dados verdadeiros dos seus, respeitar RPH/capacidade, sair ou estender formalmente | Vê regras/credencial/dados dele · Decide opt-in e aceite · Paga estadia ao anfitrião (fora) · Contesta dado excessivo/bloqueio |
| 2 | **Acompanhante adulto** | Entrar com o grupo, não ser "extra" invisível nem vigiado | Ser cadastrado com o próprio documento, credencial própria se o anfitrião emitir, Ley 1581 | Identificar-se na portería, respeitar regras | Vê regras/credencial dele · Decide opt-in dele · Paga nada à PH · Contesta dado/bloqueio |
| 3 | **Menor + adulto responsável** | Segurança, estar com a família sem virar base de dados | Contagem+responsável bastam; nome só se a família quiser; proteção E03 | Responsável responde pelo menor na estadia | Responsável vê/decide pelo menor · Paga nada · Contesta dado do menor e pede supressão |
| 4 | **Proprietário anfitrião** (ramo Proprietários operando I8) | Rentabilizar sem perder controle, cadastro rápido | Cadastrar/editar/cancelar suas estadias, saber quem ocupa, contestar rejeição/taxa | Cadastrar **todos**, RNT/TRA/SIRE se prestador, responsável 24h, responder pelo hóspede perante a PH | Vê estadias/documentos mascarados da sua unidade · Decide quem hospeda · Paga cuota solidária + taxa se aprovada · Contesta gate/teto/taxa |
| 5 | **Proprietário autorizante não-anfitrião** (arrendatario/gestor opera) | Unidade segura sem operar o dia a dia | Autorizar/revogar operação, ser notificado de cada estadia, paz y salvo | Autorização expressa registrada, cuota solidária | Vê datas/pessoas/check-in-out, **não documento do hóspede** · Decide autorizar/revogar · Paga solidariamente · Contesta operação fora do autorizado |
| 6 | **Inquilino longo prazo sublocador** (ramo Inquilinos, autorizado) | Hospedar sem perder a moradia | Hospedar só com autorização do proprietário + política que permita; privacidade da moradia | Não sublocar sem autorização, RNT se prestador, cadastrar todos | Vê suas estadias · Decide reservas no autorizado · Paga o que assumiu · Contesta retirada de autorização/taxa |
| 7 | **Gestor / co-anfitrião delegado** | Operar muitas unidades com processo único | Agir no escopo do mandato, receber exceções a tempo | Não exceder mandato, cadastrar todos, responsável 24h quando delegado | Vê só unidades do mandato · Decide dentro do escopo · Paga o do contrato de operação · Contesta flag/caso que o impute |
| 8 | **Portería / vigilância** | Turno seguro, decisão em segundos, não ser juíza | Ver o mínimo para decidir, escalar dúvida, socorrer sem cadastro | Não reter/fotografar documento, não cobrar, confirmar check-in/out e chaves no app | Vê nome/unidade/janela/últimos 3 dígitos/contagem/placa/pet · Decide entrada pela credencial · Paga nada · Contesta instrução contrária à credencial |
| 9 | **Administrador** (`admin_ph`) | Fila clara de exceções, evidência para decidir | Validar, decidir exceção/caso N1, acesso a documento com finalidade | Segregação (não aprovar o próprio), sigilo, devido processo, expurgo | Vê vínculos/exceções/casos · Decide exceção de teto/capacidade política · Paga nada · Contesta via consejo |
| 10 | **Administradora** (multi-conjunto) | Mesmo processo em N conjuntos sem misturar dados | Operar conjuntos com link ativo | Isolamento entre tenants, traspaso sem derrubar estadia | Vê só conjuntos vinculados · Decide operação delegada · Paga nada da unidade · Contesta via contrato |
| 11 | **Consejo** | Convivência e patrimônio sem virar portería | Propor política, decidir N2/transição, ver agregados | Devido processo, não expor nomes | Vê agregados/casos, nome só onde o papel exige · Decide política/teto/taxa via assembleia · Paga nada · Contesta como proprietário |
| 12 | **Residentes vizinhos** | Sossego, regra cumprida sem vigilância mútua | PQRS com fato, saber a política vigente | Relatar fato, não assediar hóspede/vizinho | Vê política/agregados, nunca quem é hóspede de quem · Decide via assembleia · Paga sua cuota · Contesta omissão |
| 13 | **Limpeza** (entre estadias) | Saber quando entrar, não encontrar hóspede dentro | Janela clara, credencial própria, registrar estado da unidade | Sigilo, reportar dano/pertence, devolver chave | Vê unidade/janela/pet sim-não · Decide confirmar unidade pronta (fato) · Paga nada · Contesta imputação sem evidência |
| 14 | **Contador / revisor fiscal** | Taxa de uso e cobranças auditáveis | Ler lançamento e natureza | Sigilo, não alterar lançamento | Vê valores/noites sem documento de hóspede · Decide classificação · Paga nada · Contesta lançamento |
| 15 | **Plataforma GestiaPH** | Produto íntegro, não virar parte do hospedaje | Operar SaaS, suporte auditado, agregado anonimizado | RLS regra C, Ley 1581 como encarregada, 0 sanção automática | Vê metadado/agregado; tenant só em support session · Decide produto, nunca caso · Paga infra · Contesta via contrato |
| 16 | **Autoridade / prestador turístico** (MinCIT-RNT, Migración-SIRE, TRA, polícia, SIC) | Norma turística/migratória cumprida | Requerer pelo canal legal, ordenar medida | Devido processo, pedido proporcional | Vê só o requerido, com entrega registrada · Decide fora do sistema · Paga nada · — |

Fronteiras nomeadas: **canal de reserva não é parte** (não autoriza nada
perante o RPH, não recebe dado da portería); **anfitrião não é parte
nova** (é papel do proprietário, do inquilino sublocador ou do gestor —
quem cobra/oferece é o prestador para RNT/TRA/SIRE); **menor não decide
nem paga** (linha 3 existe para proteger o dado dele, não para lhe dar
formulário).

---

## 3. Regras do cadastro

### 3.1 O gate: o que é "cadastro completo" (sem ele, sem QR/PIN e sem chave)

**Regra-mãe (R-01):** estadia sem cadastro completo **não emite QR, não
emite PIN e não entrega chave** — nem "só desta vez", nem por pedido do
anfitrião no telefone da portería. O que ela pode ser é `borrador` ou
`pendiente_datos` com a falta nomeada e dono para completá-la. A única
entrada sem gate é **emergência de vida** (E14: socorro entra, cadastro
depois) e o **registro presencial assistido** (§3.3), que completa o
cadastro na portería antes da chave — não pula o gate, muda o lugar onde
ele é cumprido.

"Completo" é a conjunção dos 10 itens abaixo, avaliados pelo sistema a
cada salvamento e mostrados como checklist na revisão (camada 3). Cada
item que falta gera a frase es-CO exata que o anfitrião lê — a mesma
frase que a portería vê se o hóspede chegar antes:

| Gate | Condição | Se falta, o sistema diz (es-CO) |
|---|---|---|
| G-01 | Política da copropiedad permite registrar curta nesta unidade (`permitida_con_registro`/`permitida_con_autorizacion`; em `no_expresa_en_RPH` registra sem teto/taxa, 04a §1.3; em `prohibida` não há formulário — rejeita com a fonte) | *"Las estancias cortas no están permitidas en esta copropiedad según el reglamento registrado."* |
| G-02 | Cadeia de autorização íntegra: quem cadastra é proprietário, inquilino com autorização expressa, ou gestor com mandato vigente cobrindo unidade e datas (§3.6) | *"Falta la autorización vigente para registrar estancias en esta unidad."* |
| G-03 | Período válido: saída > ingresso, <30 noites, dentro da janela de horário ou exceção aprovada, teto de noites do mês/ano não estourado (quando há base registrada) | *"Revisa las fechas: {motivo}."* (motivo específico, com a conta de noites quando é teto) |
| G-04 | Sem sobreposição não resolvida com outra estadia confirmada/em curso da unidade e sem duplicidade aberta (§3.4) | *"Ya hay una estancia confirmada en estas fechas en la unidad."* |
| G-05 | Hóspede principal identificado: nome + tipo + número de documento (F-06..F-08) | *"Falta el documento del huésped principal."* |
| G-06 | **Todos** os adultos declarados identificados (F-16/F-17 para cada um) e contagem confere (F-05 = cartões + menores) | *"Faltan los datos de {n} huésped(es) adulto(s)."* |
| G-07 | Todo menor tem adulto responsável da própria estadia (F-19/F-20) | *"Cada menor necesita un adulto responsable registrado."* |
| G-08 | Capacidade respeitada: pessoas ≤ menor entre capacidade da unidade e teto da política (§3.5) | *"Esta unidad admite hasta {max} personas; llevas {n}."* |
| G-09 | RNT vigente cobrindo a estadia, **quando aplicável** (operação turística + política exige; estadia gratuita/familiar segue a política, sem o sistema declarar legalidade) | *"El RNT registrado vence el {fecha} y no cubre toda la estancia."* |
| G-10 | Condicionais declarados completos: canal externo ⇒ código (F-14); veículo ⇒ placa (F-22); pet ⇒ espécie/porte (F-23); responsável 24h presente (F-12); declarações de regras/privacidade registradas (F-29/F-30) | *"Falta {dato} para completar el registro."* |

Estados resultantes (reuso dos 13 do 04a, sem estado novo): gate aberto
por dado ⇒ `pendiente_datos`; gate aberto por regra/exceção/aprovação
humana ⇒ `pendiente_validacion`; gate fechado ⇒ `confirmada` (modo
registro) ou aguarda aprovação do administrador (modo
`permitida_con_autorizacion`, V10 do 04a). **Credencial nasce só de
`confirmada`**, com janela futura; chave só se entrega no check-in
confirmado pela portería (04d), nunca no cadastro.

O que o gate **não** exige, para não virar barreira desproporcional:
telefone/email do hóspede, nome/documento de menor,
pagamento de taxa como condição de entrada de quem já foi autorizado
(taxa contestada não bloqueia, 04a §3), paz y salvo da unidade sem base
expressa no regulamento (E09 — mora se cobra do proprietário em
paralelo, nunca do hóspede na portería).

### 3.2 Gate da chave (segundo cadeado, no check-in)

Cadastro completo libera QR/PIN; **chave** tem gate próprio no ato
(04d): check-in confirmado pela portería no app + pessoa que recebe é o
principal ou acompanhante adulto nomeado + itens do inventário em
custódia (F-31) + evento de entrega registrado. Cadastro completo com
jogo de chaves indisponível (não devolvido da estadia anterior) não
trava o check-in: entrega-se o jogo reserva/PIN novo e a pendência é do
anfitrião (04d §7), nunca do hóspede que chegou. Inversamente, chave na
mão sem cadastro completo não existe: lockbox/cofre de chave do
anfitrião fora do sistema é realidade que a política pode regular
(04d K14), mas a portería não entrega nem confirma check-in de quem não
passou pelo gate.

### 3.3 Exceções ao gate — sempre com dono humano nomeado

Exceção não é "pular o gate": é um registro `stay_exception` (04b §4.1)
com tipo, dono (`owner_person_id` — pessoa nomeada no sistema, não
"a administração" genérica), prazo e desfecho. Portería executa e
registra; **quem decide exceção nunca é o porteiro sozinho nem o
software**. 0 sanções automáticas em todas as linhas.

| Exceção | Regra | Dono humano nomeado | Efeito sobre QR/PIN/chave |
|---|---|---|---|
| Hóspede chega sem cadastro completo (E01) | Registro presencial assistido: portería coleta o mínimo, sistema pede confirmação ao anfitrião/gestor (prazo padrão 15 min); confirmou e completou ⇒ gate fecha na hora | Anfitrião/gestor confirma; administrador decide se ninguém confirma | Sem confirmação: espera em área comum segura, sem chave e sem entrar na unidade; com confirmação: credencial da janela emite normalmente |
| Documento estrangeiro / sem documento consigo (E11) | Passaporte/documento de origem basta; sem nenhum documento, anfitrião confirma identidade pela reserva e assume registro `identidad_declarada` | Anfitrião assume; administrador é avisado e decide o caso sem confirmação | Credencial emite com nível de evidência declarado; chave só com decisão do anfitrião/administrador registrada |
| Menor desacompanhado ou sem responsável identificável (E03-4) | Não faz check-in sozinho; indício de risco ⇒ protocolo de proteção/autoridade | Administrador (imediato) + autoridade competente quando couber | Sem credencial própria de menor em nenhuma hipótese |
| Capacidade acima do teto de **política** (não de segurança) | Exceção registrada só para aquela estadia, com fundamento | Administrador; consejo se a política reservar | Credencial excedente só emite após a decisão; acima do teto de segurança, não emite |
| Chegada fora da janela/madrugada (E02) | Dentro da tolerância é fluxo normal; fora, anfitrião autoriza e registra | Anfitrião; administrador é dono da política de horário | Credencial válida não é negada pela portería por horário |
| Sobreposição/duplicidade disputada (§3.4) | Anfitrião escolhe qual reserva vale; sistema não cancela canal externo | Anfitrião; administrador arbitra se houver terceiro afetado | Só a estadia escolhida confirma e emite |
| RNT vencido/vencendo (G-09) | Ninguém "dispensa" obrigação legal pela portería; regularizar ou não operar como turística | Anfitrião regulariza; administrador decide aplicação da política | Sem RNT exigido vigente, estadia nova não confirma; estadia em curso não é interrompida |
| Falha de sistema/offline (E15) | QR assinado valida offline; minuta em papel numerada transcrita depois, marcada `origen=papel_transcrito` | Portería opera o fallback; administrador é dono da fila de conflitos | Hóspede autorizado não é barrado porque a GestiaPH caiu; chave entregue offline vira evento idempotente |
| Emergência médica/policial (E14) | Vida primeiro: socorro entra sem cadastro, registro mínimo depois, sem diagnóstico | Portería/socorro no ato; administrador no pós-evento | Gate não se aplica ao socorro; estadia se regulariza depois |
| Proprietário inadimplente com estadia ativa/futura (E09) | Mora não revoga credencial ativa nem aparece para portería/hóspede; condição a novos registros só com base expressa no RPH | Administrador (cobrança, Ley 2300) + consejo (política) | Credencial de quem já foi autorizado segue válida |

Reincidência de exceção de processo pelo mesmo anfitrião (ex.: 3 chegadas
sem cadastro em 30 dias, padrão configurável) gera `occupancy_flag` para
esclarecimento — primeiro passo é sempre esclarecimento, nunca multa
automática (04b E01-4).

### 3.4 Duplicidade e sobreposição na mesma unidade

- **Chave de deduplicação:** unidade + canal + código da reserva (hash)
  quando houver; sem código, unidade + datas + documento do principal
  (hash). Reimportar/re-cadastrar a mesma reserva **atualiza** a estadia
  existente (datas mudadas geram evento e, se já houver credencial,
  reemissão com revogação da anterior) — nunca cria uma segunda estadia
  "gêmea" para a portería escolher na hora.
- **Duplicidade provável** (mesmo principal, mesmas datas, canais
  diferentes — Airbnb + direta): a segunda fica `pendiente_validacion`
  com o conflito explicado ao anfitrião, que escolhe qual vale (§3.3).
  O sistema não decide qual reserva externa é "a verdadeira".
- **Sobreposição:** no máximo 1 estadia `confirmada`/`en_curso` por
  unidade em janelas sobrepostas (constraint `EXCLUDE` do 04c
  invariante 7), contando **horas**, não só datas: saída 11:00 e
  ingresso 15:00 do mesmo dia convivem; ingresso 10:00 com saída
  anterior 11:00 é conflito, ainda que as datas "pareçam" sequenciais.
  Janela de limpeza entre estadias é aviso operacional (unidade ainda
  não pronta), não sobreposição — quem assume o risco de check-in sem
  limpeza concluída é o anfitrião, registrado (04a §9.2).
- **Rascunhos podem sobrepor** (anfitrião negociando duas reservas): o
  sistema avisa, mas só o gate (G-04) impede a segunda confirmação.
  Bloquear rascunho puniria o planejamento sem proteger ninguém.
- **Quarto em unidade ocupada** (anfitrião residente hospeda em um
  quarto): só se a política permitir o sub-tipo, com `room_ref` distinto
  e capacidade própria; sem isso, sobreposição com o ocupante principal
  é conflito como outro qualquer (04a §2.6).
- **Mesmo hóspede, estadias encadeadas** (sai e volta): estadias e
  credenciais distintas; histórico não vira score nem lista de bloqueio
  (04a §9.1).

### 3.5 Capacidade máxima

- **Fonte do teto:** menor entre (a) capacidade declarada/validada da
  unidade na autorização (`max_guests`, leitos/pessoas) e (b)
  `max_guests_per_night` da política da copropiedad — quando (b) tem
  base registrada. Em `no_expresa_en_RPH`, (b) não bloqueia nem taxa
  nasce, mas (a) continua valendo como limite físico/de segurança da
  unidade que o próprio anfitrião declarou.
- **Quem conta:** toda pessoa que pernoita, adulto ou menor (bebê conta
  para o censo; se a política quiser tratar berço fora da capacidade de
  leitos, isso é parâmetro explícito da política, não interpretação da
  portería). Visitante do hóspede que pernoita vira acompanhante:
  entra no cadastro, revalida capacidade e precisa de aprovação do
  anfitrião (04a §7.4).
- **Antes da chegada:** acima do teto, cadastro não confirma (G-08);
  exceção só humana e só sobre teto de política (§3.3).
- **Depois da chegada** (reserva para 2, chegam 4 — E03): dentro da
  capacidade, cadastra na hora e entra; acima, credencial excedente não
  emite, anfitrião escolhe reduzir o grupo/pedir exceção/realocar.
  Portería não expulsa quem já está dentro por regra de software:
  registra, notifica e escala.
- **Capacidade anunciada ≠ capacidade real** (anfitrião anuncia 6 numa
  unidade de 4): divergência repetida vira flag de processo para o
  administrador conferir a autorização da unidade — o formulário não
  aceita o anfitrião aumentar a própria capacidade no ato do cadastro.

### 3.6 Quem pode cadastrar além do proprietário — e limites da delegação

| Quem cadastra | Condição | Limites duros |
|---|---|---|
| **Proprietário** (residente ou não) | Vínculo de proprietário + habilitação de anfitrião (I8) quando opera curta | Só as suas unidades; capacidade/RNT/política não são editáveis por ele no formulário |
| **Coproprietário** | Idem, se o vínculo dele alcança a unidade | Idem; divergência entre coproprietários é caso humano, não trava estadia já confirmada sem decisão registrada |
| **Gestor / co-anfitrião delegado** (pessoa ou empresa operadora) | Mandato (`representation_mandate`) vigente: quem delega, unidades, escopo (cadastrar/editar/cancelar, receber notificações, entregar chaves, acionar limpeza) e prazo | Só unidades/prazo do mandato; **não subdelega** salvo autorização expressa do delegante; não altera RNT, capacidade, política nem aprova a própria exceção; toda ação registrada como dele, "en nombre de" o anfitrião; documento de hóspede mascarado salvo escopo TRA expresso |
| **Inquilino longo prazo autorizado** | Autorização expressa do proprietário registrada no vínculo **e** política permite; RNT é de quem opera | Só dentro do autorizado (datas/teto podem ser mais estreitos que a política); proprietário notificado de cada estadia, sem ver documento; revogação vale para estadias futuras |
| **Administradora / administrador** | Só **cadastro assistido**: lança a pedido do anfitrião com confirmação dele registrada (`origin=admin_asistido`) | Não inventa estadia, não aprova o que ele mesmo lançou (segregação), não cadastra para unidade sem anfitrião habilitado |
| **Portería** | Só registro presencial assistido E01, com confirmação do anfitrião/gestor no ato | Não cria estadia por conta própria, não decide exceção, não entrega chave sem gate fechado |
| **Hóspede principal** (link de autopreenchimento) | Token da estadia, sem conta, até o check-in | Preenche dados, **não confirma** estadia nem emite credencial; anfitrião revisa e confirma; link expira e pode ser revogado/rotacionado |
| **Importação** (API oficial/iCal/arquivo do anfitrião) | Consentimento do anfitrião por fonte, revogável | Cria `pendiente_datos`; importar não é autorizar; scraping recusado (PR-04) |
| Limpeza, vizinho, visitante, profissional sem mandato | — | **Não cadastram** estadia de ninguém; limpeza vê janela, vizinho relata fato |

Revogação de mandato/autorização: imediata para ações futuras, não apaga
estadias já cadastradas nem derruba credencial de estadia confirmada sem
decisão humana expressa e registrada (04a §2.4). Mandato vencido com
estadia futura cadastrada: a estadia segue, o gestor perde a leitura
futura e o anfitrião assume as notificações — o hóspede não paga a
briga de mandato.

### 3.7 Edição: até o check-in e depois dele

| Momento | O que pode mudar | Quem | Efeito |
|---|---|---|---|
| `borrador`/`pendiente_datos` | Tudo | Quem cadastra (§3.6) | Salvamento automático; gate reavaliado a cada campo |
| `confirmada`, antes do check-in | Datas/horas, pessoas, veículo/pet, canal/código, notas — com revalidação completa do gate | Anfitrião/gestor no escopo | Mudança de identidade do principal ou de datas ⇒ credencial **reemitida com revogação da anterior** e notificação a portería/anfitrião/proprietário; mudança menor (placa, telefone, nota) não reemite. Troca de principal é evento com motivo, não edição silenciosa |
| `en_curso` (após check-in) | Extensão de saída (E05: revalida teto, sobreposição com a próxima, linha dos 30 dias), adicionar acompanhante (revalida capacidade), remover acompanhante (revoga a credencial dele), corrigir placa/telefone/notas | Anfitrião/gestor; portería registra o fato presencial | Identidade de quem já entrou não se reescreve: correção de documento é retificação auditada (valor anterior mascarado preservado no evento). Extensão sem registro não estende credencial nem chave (04d §7) |
| `checkout_pendiente`/`checkout_con_excepcion` | Registrar saída real, devolução tardia de chave, ocorrência | Portería/anfitrião/administrador | Fechamento manual exige humano com motivo; nada se apaga |
| `finalizada`/`cancelada`/`no_show`/`rechazada` | Nada se edita | — | Só retificação de dado pessoal (Ley 1581) via administrador e contestação N1/N2; história é append-only |

Toda edição gera evento com ator, campo, antes/depois (documento sempre
mascarado no evento) e motivo quando a mudança é material (datas,
pessoas, principal). Edição que reabre o gate (ex.: adicionou adulto sem
documento) devolve a estadia a `pendiente_datos` e **suspende a emissão
de credencial nova** — mas não revoga, sozinha, o acesso de quem já está
hospedado: quem está dentro não fica trancado fora por edição do
anfitrião; o caso escala para humano.

### 3.8 Cancelamento e no-show

- **Cancelamento antes do check-in:** anfitrião/gestor no escopo (ou
  canal externo via importação/API, confirmado pelo anfitrião).
  Efeitos imediatos e automáticos (faixa A, reversíveis/auditados):
  credencial revogada, reserva de chaves liberada, noites não consomem
  teto, portería sai do estado de espera, notificações de cancelamento
  a quem tinha opt-in. Motivo é categoria fechada (`huesped_cancelo ·
  anfitrion_cancelo · canal_cancelo · fuerza_mayor · otro`) — sem texto
  livre obrigatório que vire exposição do hóspede.
- **Cancelamento de estadia confirmada por terceiro** (administrador/
  consejo por revogação de política, E10): só com transição e decisão
  humana fundamentada, honrando reservas confirmadas no corte da ata;
  nunca cancelamento em massa por software.
- **Dinheiro do cancelamento** (reembolso, multa de canal, taxa de uso
  da copropiedad): reembolso/multa são hóspede↔anfitrião/canal, fora da
  plataforma; taxa de uso não nasce sem pernoite. Portería nunca cobra
  nem devolve dinheiro.
- **No-show (E07):** janela de ingresso + tolerância passa sem check-in
  ⇒ sistema pergunta ao anfitrião (vem ainda / cancela / reagenda);
  sem resposta no prazo da política ou com cancelamento dele, estadia
  vira `no_show`, credencial expira, chaves não saem da custódia, noite
  **não** consome teto e nenhum pernoite fictício é gerado para TRA.
- **Chegada depois do no-show:** é registro novo com confirmação nova do
  anfitrião (E01/E02), nunca "reativação" silenciosa da credencial
  velha. O no-show original permanece na história.
- **Saída antecipada (E06):** check-out real encerra presença, revoga
  credencial, libera limpeza e devolve noites não pernoitadas ao teto;
  reembolso continua sendo do canal/anfitrião.

---

## 4. Privacidade e retenção aplicadas ao formulário (Ley 1581)

Reusa 04b §2 inteiro (finalidades, 14 campos mínimos ampliados aqui para
todos os adultos por ordem do Julio, 10 categorias de retenção, 12
proibições). O que este anexo fixa a mais:

- **Documento de acompanhante tem a mesma proteção do principal:**
  número completo só no cofre, portería últimos 3 dígitos, administrador
  com finalidade auditada, anonimização programada (padrão 12 meses após
  check-out, 04c invariante 24). Cadastrar todos não autoriza exibir
  todos para todos (§1.3, coluna "Vê").
- **Acessibilidade (F-24) e contato de emergência (F-25)** são os campos
  mais sensíveis do formulário: voluntários, finalidade única
  (preparar chegada / emergência), visibilidade mínima e **expurgo no
  check-out + 30 dias** salvo caso aberto. Nunca usados para negar
  estadia, precificar ou pontuar pessoa (PR-06).
- **Notas livres (F-27/F-28)** carregam aviso inline e são o lugar onde
  dado sensível vaza por descuido ("huésped con diabetes", "pagó en
  efectivo"): o desenho mitiga com aviso, limite de caracteres e
  visibilidade separada (portería × interna), e o treinamento FDE de
  implantação mostra o exemplo errado. Não há filtro automático de
  texto prometido — prometer moderação que não existe é pior que o
  aviso honesto.
- **Link de autopreenchimento** mostra ao hóspede só a estadia dele,
  expira no check-in (ou antes, se revogado), não lista outras estadias
  nem a unidade além do necessário para ele se reconhecer, e o aviso de
  privacidade (F-30) é apresentado **antes** do primeiro campo.
- **Direitos do titular sem conta:** conhecer/retificar/suprimir via
  administrador/anfitrião com verificação proporcional (04b §2.5);
  retificação de documento não exige criar conta nem entregar mais
  documento para pedir a supressão do documento.

## 5. Spec delta mínima e testes (o que codar a partir daqui)

Sem tabela nova de estadia: estende `short_stay`/`short_stay_guest` do
04c. RLS regra C `TO gestiaph_app` em tudo que nascer.

| Peça | Conteúdo |
|---|---|
| `short_stay` (estendida) | `eta_at`, `guest_language`, `channel`/`external_ref_hash` (dedupe §3.4), `responsible_24h_person_id`, `rules_version_id` + `rules_ack_kind` (`anfitrion_declara`/`huesped_acepta`) + hora, `privacy_notice_version`, `completeness` derivada (gate G-01..G-10 como função, não coluna editável) |
| `short_stay_guest` (estendida) | Documento de **todo** adulto (mascarado/hash + cofre), `age_band` de menor, `responsible_guest_id`, `provenance` por pessoa, `credential_id` quando F-18 |
| `short_stay_detail` (nova, 1) | Condicionais e sensíveis segregados: veículo/placa, pet/assistência, acessibilidade, contato de emergência, notas com visibilidade — policy de leitura própria (portería não lê emergência fora de E14; limpeza só pet sim/não) |
| `guest_self_fill_token` (nova, 1) | Token hash, estadia, expiração, revogação, estado (`emitido/abierto/enviado/expirado/revocado`); envio cai em `pendiente` de confirmação do anfitrião |
| Eventos | Edição material, troca de principal, exceção de gate e retificação como `short_stay_event` append-only (04c tabela 4), documento sempre mascarado no evento |

Contratos Zod novos/estendidos (6): `ShortStayCreate` (camadas 1+2),
`ShortStayGuestCreate` (adulto completo / menor contagem),
`StayCompleteness` (checklist G-01..G-10 com faltas tipadas),
`GuestSelfFillSubmit`, `ShortStayUpdate` (regras §3.7 por estado),
`StayExceptionOpen` (dono nomeado obrigatório). Erros tipados novos:
`stay_incomplete` (com a lista de faltas), `guest_document_missing`,
`minor_without_responsible`, `stay_duplicate_probable`.

**Testes de aceitação (20)** — somam-se aos AIR-T/EXC-T/LLA-T, não os
substituem:

1. Solo completo em camada 1+declarações emite QR/PIN; sem documento do
   principal, não emite e a falta é nomeada. 2. Reserva para 4 com 2
   cartões ⇒ `pendiente_datos`, sem credencial. 3. Menor sem responsável
   ⇒ gate fechado; com responsável, menor sem documento confirma.
4. Veículo declarado sem placa ⇒ gate aberto; sem veículo declarado,
   confirma e portería vê "sin vehículo". 5. Animal de assistência não
   entra como mascota nem gera taxa. 6. Sobreposição por horas
   (saída 11:00 × ingresso 10:00) bloqueia; 11:00 × 15:00 confirma.
7. Reimportação com mesmo código atualiza, não duplica. 8. Duplicidade
   Airbnb+direta fica pendente até o anfitrião escolher. 9. Capacidade:
   acima do teto não confirma; exceção de política só com decisão do
   administrador registrada. 10. Gestor fora do mandato (unidade/prazo)
   recebe 0 linhas; mandato revogado corta escrita futura e preserva
   estadia confirmada. 11. Inquilino sem autorização expressa do
   proprietário não confirma; com autorização, proprietário é
   notificado sem ver documento. 12. Link de autopreenchimento: hóspede
   preenche, estadia só confirma após revisão do anfitrião; token
   expirado/revogado não escreve. 13. Edição de datas/principal antes
   do check-in reemite credencial e revoga a anterior; edição de placa
   não reemite. 14. Adicionar adulto sem documento em estadia em curso
   não revoga acesso de quem já está dentro e escala. 15. Cancelamento
   revoga credencial e libera noites; no-show não consome teto nem gera
   pernoite. 16. Chegada sem cadastro: sem confirmação do anfitrião não
   há chave; com confirmação presencial, gate fecha e check-in registra
   `sin_registro_previo`. 17. Portería vê últimos 3 dígitos e nunca
   documento completo, canal, preço, nacionalidade ou emergência fora
   de E14. 18. RNT vencendo no meio da estadia bloqueia confirmação nova
   quando a política exige, sem interromper estadia em curso.
19. Estadia ≥30 noites orienta Ley 820 e não confirma como curta.
20. Cross-tenant: formulário, link e checklist de outro tenant são
   invisíveis (RLS regra C).

## 6. Brainstorm com veredito (14 = 7 entra · 3 expansão · 4 recusado)

| # | Ideia | Veredito | Motivo / encaixe |
|---|---|---|---|
| B-01 | Link de autopreenchimento do hóspede, sem conta, com revisão do anfitrião | **entra** | Maior redução de fricção sem baixar o gate (§1.2); quem tem os documentos é o hóspede |
| B-02 | Checklist de completude em linguagem simples ("faltan 2 datos") | **entra** | Transforma regra em estado visível; é o que torna "simples porém completo" operável |
| B-03 | Anexo de foto/arquivo do documento no cadastro | **entra** | Diretriz do Julio ("anexando… documento de identificação"); entra só pelo cofre cifrado do 05b — link do titular ou anfitrião com ratificação, mascaramento, retenção curta, portería nunca vê a foto; reformula só a PR-02 |
| B-04 | OCR do documento para pré-preencher | **entra** | Lista branca de 5 campos e confirmação humana obrigatória (05b); OCR nunca confirma sozinho nem decodifica código de barras biométrico |
| B-05 | Colar a mensagem/resumo da reserva e pré-preencher campos (parser local do texto que o anfitrião cola) | **expansão** | Útil, mas parser de texto livre erra nome/data; entra depois do piloto com revisão campo a campo obrigatória — nunca confirma sozinho |
| B-06 | iCal/API oficial pré-preenchendo datas/canal/código | **entra** | Já desenhado (04a §2.5); aqui só se fixa que importação cai em `pendiente_datos` |
| B-07 | Reusar hóspede de estadia anterior com 1 toque (documento incluído) | **expansão** | Conveniência real × retenção/consentimento: entra com documento mascarado, reconfirmação explícita e só dentro da retenção e do mesmo anfitrião/unidade |
| B-08 | Formulário por WhatsApp (Baileys) pedindo dados/documento ao hóspede | **recusado** | Canal não oficial (D6) não é lugar de documento de identidade; link tokenizado cumpre o mesmo papel com aviso de privacidade e expiração |
| B-09 | Declarações negativas explícitas (sin vehículo / sin mascota / sin menores) | **entra** | Distingue "não declarou" de "declarou que não" na portería (§0.6) por 2 toques |
| B-10 | Hora estimada de chegada + idioma do hóspede | **entra** | Custo zero de gate, ganho direto de portería e de regra compreendida (F-04/F-26) |
| B-11 | Credencial própria opcional por acompanhante adulto | **entra** | Sem isso, acompanhante depende do principal para entrar — e compartilha o QR dele (E12) |
| B-12 | Cadastro em lote por planilha para gestor com muitas unidades | **expansão** | Importação manual já existe (04a §2.5); lote com pessoas/documentos exige validação linha a linha e relatório de erro — depois do piloto, sem pular gate por linha |
| B-13 | QR na portería para o hóspede se autocadastrar na chegada como fluxo normal | **recusado** como fluxo normal | Normalizaria chegar sem cadastro e transferiria o trabalho do anfitrião para a fila da portería; o caminho desenhado é registro assistido E01 como exceção, com confirmação do anfitrião |
| B-14 | Lembrete automático ao anfitrião com a lista exata do que falta (véspera e manhã do check-in) | **entra** | Fecha o ciclo do "guardar y completar después"; transacional operacional com opt-in (M74), sem conteúdo de cobrança |

## 7. Números crus

Formulário: **4 camadas** (0 herdada · 1 essencial · 2 completa ·
3 revisão) · **31 campos** tabelados (F-01..F-31: 15 na essencial
incl. herdados/somente-leitura, 16 na completa) · essencial **<2 min**
(solo ~60–90 s, ~12 toques) · completa **+20–40 s por adulto**,
~15 s por condicional · família de 4 + carro + pet ~3–3,5 min, ~24
toques (anfitrião ~45–60 s via link do hóspede) · gate de completude
**10 itens** (G-01..G-10) + gate de chave no check-in · exceções ao
gate **10**, todas com dono humano nomeado · quem cadastra: **8 vias**
válidas (proprietário, coproprietário, gestor delegado, inquilino
autorizado, admin assistido, portería assistida, link do hóspede sem
confirmar, importação sem confirmar) e 4 proibidas · matriz **16
partes** · spec delta **2 tabelas novas + 2 estendidas**, 6 contratos,
20 testes de aceitação · brainstorm **14** (9 entra · 3 expansão ·
2 recusado) · **0** contas para hóspede · anexo de documento no cofre (05b) · **0** documento retido/selfie/facial ·
**0** sanções automáticas · **0** QR/PIN/chave sem cadastro completo
(exceto socorro E14) · desenho/documentação, não implementação.

*Fim da entrega 05a. Reconciliação da Lume: anexo do documento e OCR entram pelo 05b (ver §0.2).*
