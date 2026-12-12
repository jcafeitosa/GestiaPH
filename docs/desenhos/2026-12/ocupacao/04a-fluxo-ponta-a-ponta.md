# GestiaPH — Ocupação e vínculos · 04a Fluxo ponta a ponta: Airbnb e locação curta autorizada

**Ordem do Julio (2026-12-12 14:40 -05):** quando o condomínio autoriza Airbnb e
outros canais de locação curta, os proprietários cadastram os inquilinos
temporários e o sistema notifica check-in e check-out. **Acrescentado às
14:42 -05:** entra no módulo o **controle de chaves** — entrega no check-in e
devolução no check-out registradas com quem/quando/qual vínculo, acesso de
limpeza/manutenção entre estadias e chave não devolvida como exceção do
check-out.
**Base:** `gestiaph-ocupacao-vinculos-relatorio.md` e
`03-desenho-matriz-spec.md` (§2.0–§2.10, matriz de 16 partes). Este anexo
detalha o fluxo operacional da estadia curta autorizada; não redefine a
taxonomia de dois ramos (Proprietários × Inquilinos), os 5 eixos, nem a spec
de dados — referencia-os. É desenho/documentação pronto para desenvolvimento,
não implementação.
**Idioma:** documento em pt-BR; **produto em es-CO** — toda string de tela,
estado exibido e template de notificação está em espanhol colombiano, pronta
para o catálogo de mensagens.

---

## 0. Princípios que governam o fluxo inteiro

1. **<30 dias = vivienda turística/hospedaje; ≥30 dias = Ley 820.** O canal
   (Airbnb, Booking, direta, gratuita) não muda a natureza; prazo e destinação
   mudam. Estadia cadastrada com 30+ noites sai deste fluxo e vira vínculo
   `arrendatario_vivienda` (I1), com aviso ao anfitrião — o sistema nunca
   ensina nem facilita o fracionamento em contratos de 29 dias para evadir.
2. **Autorização é dado versionado, não constante de código.** Se a locação
   curta é permitida, proibida ou não expressa no regulamento é política da
   copropiedad com fonte registrada (§1). O software não declara legalidade,
   não inventa teto nem taxa, não multa por reserva sem base no regulamento.
3. **Huésped não ganha conta, ganha credencial efêmera.** QR assinado e/ou PIN
   de 6 dígitos, sem email, sem senha, sem dashboard. Check-in/out é evento de
   portería (minuta digital), não cadastro de usuário.
4. **Todo inquilino temporário aponta para quem o autorizou**
   (`authorized_by_bond_id`): proprietário, inquilino longo prazo autorizado a
   sublocar, ou gestor/co-anfitrião delegado com mandato vigente. Estadia sem
   autorizante rastreável não ativa.
5. **Minimização Ley 1581:** coleta-se o mínimo para identificar na portería e
   cumprir obrigação legal confirmada; portería vê nome + unidade + vigência +
   últimos 3 dígitos do documento. Menor de idade é contagem + responsável,
   sem documento próprio salvo exigência legal confirmada no gate jurídico.
6. **Notificação só com opt-in (M74, decisão D6):** WhatsApp pela biblioteca
   não oficial Baileys, número da administradora, opt-in por parte e por
   finalidade, ritmo conservador, abstração de canal e fallback (app/email/
   canal oficial M6). Sem opt-in, não envia — nem PIN, nem lembrete.
7. **Sanção nunca automática.** Teto estourado depois da chegada, chave não
   devolvida, ruído, dano: o sistema registra, sinaliza e abre exceção/caso;
   humano com papel decide, com contestação em 2 níveis (N1 administrador,
   N2 consejo/comité). Agente só fecha o reversível verificável (expirar
   credencial por prazo, lembrete, liberar tarefa de limpeza).
8. **Chave física é ativo rastreado, não objeto informal.** Toda entrega e
   devolução é evento append-only com quem entregou, quem recebeu, quando,
   qual vínculo/estadia e estado da chave (§4.3, §5.4, §8.2). Nunca se
   registra foto dos dentes da chave nem código de corte — isso seria cópia
   da chave dentro do banco de dados.

---

## 1. Ativação da política pelo condomínio

### 1.1 Fonte do regulamento (o que precisa existir antes de ligar o fluxo)

A ativação é ato de governança da copropiedad, executado pelo administrador
com aprovação do consejo, e fica registrada como **versão de política**
(`occupancy_policy`, 03 §2.7). Campos obrigatórios da versão:

| Campo | Conteúdo | Regra |
|---|---|---|
| `short_stay_mode` | `permitida_con_registro` · `permitida_con_autorizacion` · `prohibida` · `no_expresa_en_RPH` | Um modo vigente por copropiedad; histórico de versões preservado |
| `legal_basis_ref` | Artigo do regulamento de copropiedad **registrado** e/ou ata de assembleia que sustenta o modo, tetos e taxa | Obrigatória para bloquear ou cobrar; sem ela, só registro e relatório |
| Documento-fonte | Arquivo do regulamento registrado / ata no cofre M16, com hash e data de registro | Circular ou ata de 51% **não** cria proibição nem autorização contrária ao regulamento |
| Quórum, quando aplicável | Reforma de destinação exige **70% dos coeficientes** (Ley 675 art. 46) | O sistema registra o quórum declarado e a ata; não valida juridicamente o quórum |
| Vigência da versão | `valid_from` / `valid_to`, quem aprovou (consejo), quem publicou (administrador) | Mudança não retroage sobre estadia já autorizada; a versão fica gravada na estadia |
| Unidades alcançadas | Todas, ou só unidades com destinação compatível (`unit_kind`: residencial, comercial, hotelera…) | Unidade comercial/hotelera segue a destinação dela, não a regra residencial genérica |

Fluxo de ativação em telas (es-CO): `Configuración → Ocupación → Estancias
cortas (Airbnb y otros)` → selecionar modo → anexar fonte → definir limites
(§1.2) → revisão do consejo → publicar versão → comunicação aos proprietários
pelo canal oficial (M6) e, a quem deu opt-in, por M74. Enquanto não houver
versão publicada, o padrão do tenant é `no_expresa_en_RPH` (§1.3) — nunca
"permitido" presumido.

### 1.2 Limites configuráveis (só valem com base registrada)

| Limite | Campo | Comportamento quando estoura |
|---|---|---|
| Hóspedes por noite | `max_guests_per_night` (global e/ou por tipo de unidade) | Antes da estadia: credencial excedente não emite, anfitrião vê o motivo. Depois da chegada: registra, sinaliza, exceção humana — ninguém é expulso pela portería por regra de software |
| Capacidade da unidade | `unit_capacity` (leitos/pessoas declarados e validados) | Estadia acima da capacidade não confirma; exceção só humana e registrada |
| Noites por mês / por ano | `max_nights_per_month`, `max_nights_per_year` por unidade | Conta noite **efetivamente pernoitada** (no-show não consome); reserva futura que estoura o teto fica `pendiente_validacion` com explicação |
| Noites consecutivas | `max_consecutive_nights` (< 30 sempre neste fluxo) | Acima disso, orienta vínculo I1 (Ley 820) |
| Horário de check-in/out | Janela permitida (ex.: ingreso 15:00–22:00) e tolerâncias | Chegada fora da janela exige autorização prévia do anfitrião + registro; portería não nega sozinha quem tem credencial válida |
| Zonas comuns | Quais áreas o huésped pode usar, com/sem reserva, com/sem acompanhante residente | Credencial carrega o escopo; M7 só aceita reserva de huésped se a política disser |
| Parqueadero | Vaga de visitante/huésped, placa obrigatória ou não | Sem placa cadastrada, veículo não entra — registro presencial possível |
| Animais, fumo, eventos | Permitido/proibido conforme regulamento | Vai para as regras entregues ao huésped (§7.1); descumprimento vira ocorrência, não multa automática |
| Taxa de uso | `guest_fee`: valor, natureza declarada, periodicidade (por noite/estadia), pagador | **Só se aprovada** com `legal_basis_ref`; natureza (uso de zonas comuns, cuota extraordinaria ou outra) conforme gate jurídico; lançamento na unidade, nunca disfarçada de multa nem de cuota ordinaria, nunca débito automático do huésped |

### 1.3 Silêncio do regulamento (`no_expresa_en_RPH`)

Silêncio não é autorização nem proibição — é estado próprio e honesto:

- O sistema **registra** estadias e huéspedes, emite credencial, notifica
  check-in/out e **reporta uso** ao consejo (agregado por unidade/mês).
- O sistema **não bloqueia por teto nem cobra taxa**: não há base para isso.
- A tela do consejo mostra a lacuna e o caminho (reforma do regulamento /
  assembleia com o quórum aplicável), sem o software decidir pela copropiedad.
- O anfitrião vê o aviso es-CO: *"El reglamento de la copropiedad no se
  pronuncia sobre estancias cortas. Tu estancia quedará registrada; la
  copropiedad puede regular esta actividad en el futuro."*

### 1.4 Habilitação do anfitrião (operador de curta, I8)

Antes da primeira estadia, quem opera a curta se habilita como
`anfitrion_operador_corta` (I8) vinculado à unidade:

1. **Quem pode ser anfitrião:** proprietário (residente ou não), inquilino
   longo prazo com autorização expressa (§2.3), empresa operadora delegada
   (§2.4) — sempre com autorizante rastreável.
2. **RNT (Registro Nacional de Turismo):** prévio e obrigatório para o
   anfitrião quando a atividade é vivienda turística; a plataforma registra
   número, vigência e comprovante no cofre M16, alerta a renovação anual
   (janela 1º de janeiro–31 de março) e marca a habilitação
   `activo_condicionado` quando o RNT está a vencer/vencido. Se a política da
   copropiedad exigir RNT vigente para confirmar estadia, estadia nova não
   confirma com RNT vencido — com explicação e caminho de regularização, sem
   declarar a atividade ilegal (quem declara é a autoridade).
3. **TRA / SIRE:** o registro de huéspedes (TRA) e o reporte de estrangeiro
   (SIRE) são obrigações do prestador turístico; a plataforma **entrega ao
   anfitrião os dados da estadia já coletados** para ele cumprir, e só
   automatiza o envio se o gate jurídico confirmar sujeito obrigado e canal
   (expansão B16 do 03). Sem confirmação, nenhum dado de huésped sai para
   terceiro por integração.
4. **Parafiscal Fontur** (2,5 por mil, não transferível ao usuário) é
   obrigação fiscal do anfitrião fora da plataforma; a tela de habilitação
   apenas o lembra, sem calcular nem cobrar.
5. **Opt-ins do anfitrião:** canais de notificação (app, WhatsApp Baileys,
   email) por finalidade — operacional da estadia é uma finalidade; cobrança
   é outra (Ley 2300, §6.4).

---

## 2. Cadastro da estadia

### 2.1 Dados mínimos (minimização Ley 1581)

| Dado | Obrigatório? | Para quê / quem vê |
|---|---|---|
| Unidade, anfitrião (I8), autorizante | Sim | Cadeia de autorização; portería vê unidade |
| Check-in / check-out (data + hora, `America/Bogota`) | Sim | Janela da credencial, teto de noites, notificações |
| Huésped principal: nome completo | Sim | Identificação na portería |
| Huésped principal: tipo e número de documento | Conforme política/obrigação legal | Conferência presencial; portería só últimos 3 dígitos; administrador vê mascarado, completo só com finalidade e acesso auditado |
| Acompanhantes: quantidade de adultos e de menores | Sim (contagem) | Capacidade e emergência; nome de adulto acompanhante só se ele receber credencial própria; menor só contagem + responsável |
| Canal de reserva | Sim | `airbnb` · `booking` · `directa` · `otra_plataforma` · `gratuita` (huésped de residente sem cobrança) |
| Código externo da reserva | Se houver | Deduplicação (§2.6); exibido mascarado, guardado com hash para busca |
| Telefone/email do huésped | **Não** — opcional, com opt-in dele | Só para instruções de chegada/notificações que ele autorizar; sem isso, tudo vai pelo anfitrião |
| Veículo (placa) | Se usar parqueadero | Portería |
| Necessidade de acessibilidade / chegada assistida | Opcional, voluntário | Portería e anfitrião preparam a chegada; nunca usado para negar estadia |
| Animais, pedidos especiais | Opcional | Regras da casa e portería |

Preço da diária, comissão da plataforma de reserva e forma de pagamento entre
huésped e anfitrião **não são campos do sistema** — fronteira de negócio e
minimização (03 §2.4). A única cobrança que nasce aqui é a taxa de uso da
copropiedad, quando aprovada (§1.2), lançada na unidade.

### 2.2 Variante principal: proprietário cadastra

Proprietário habilitado (I8) → `Mi unidad → Estancias → Nueva estancia` →
dados mínimos → validação (§3) → estadia `confirmada` (modo
`permitida_con_registro`) ou `pendiente_validacion` (modo
`permitida_con_autorizacion`, aprovação do administrador por estadia) →
credencial emitida (§4) → instruções ao huésped pelo canal do anfitrião ou,
com opt-in do huésped, pela plataforma (§6).

### 2.3 Variante: inquilino longo prazo sublocando / hospedando

- Exige **autorização expressa do proprietário** registrada no vínculo do
  arrendatario (cláusula/consentimento anexado) **e** política da copropiedad
  permitindo. Sem uma das duas, a estadia não confirma; o sistema mostra qual
  falta, sem julgar o contrato privado.
- O proprietário é **notificado** de cada estadia (opt-in dele) e vê datas,
  quantidade de huéspedes e check-in/out — não vê documento do huésped nem
  preço. Pode revogar a autorização para estadias futuras; estadia já
  confirmada não é cancelada pela revogação sem decisão humana registrada.
- RNT: quem opera é o inquilino-anfitrião; a habilitação I8 é dele, com o
  proprietário como autorizante. Responsabilidade perante a copropiedad
  continua solidária na cadeia unidade → proprietário (§8.4).

### 2.4 Variante: gestor / co-anfitrião delegado

- Delegação é **mandato** (`representation_mandate`, eixo 5): quem delega
  (proprietário ou inquilino-anfitrião), quem recebe (pessoa ou empresa
  operadora), escopo (cadastrar estadias, receber notificações, entregar
  chaves, acionar limpeza), unidades e prazo. Fora do escopo/prazo, o sistema
  nega — gestor de uma unidade não vê outra.
- Toda ação do gestor fica registrada como dele, "en nombre de" o anfitrião;
  notificação de check-in/out vai ao gestor e, se o anfitrião quiser, também
  a ele (configurável por finalidade, §6.2).
- Revogação do mandato é imediata para ações futuras e **não** apaga
  estadias já cadastradas; credenciais já emitidas seguem válidas até a
  janela delas, salvo revogação expressa (§4.2).
- Empresa operadora com várias unidades: um mandato por unidade/anfitrião;
  isolamento entre tenants e entre anfitriões é invariante (RLS regra C).

### 2.5 Importação de reservas (Airbnb / Booking / direta)

Três vias, nesta ordem de preferência — **scraping está recusado** (03 B22):
nunca pedir senha do Airbnb/Booking ao anfitrião, nunca raspar anúncio ou
caixa de mensagens.

| Via | Como funciona | O que traz | Limite honesto |
|---|---|---|---|
| **API oficial** (quando houver parceria/programa aprovado da plataforma) | OAuth do anfitrião, escopos mínimos, webhooks idempotentes | Reserva, datas, huésped principal, cancelamentos/alterações em tempo quase real | Depende de aprovação da plataforma; sem ela, esta via simplesmente não existe no produto |
| **iCal** (URL de calendário que o anfitrião cola) | Leitura periódica do calendário exportado pela plataforma | Datas ocupadas e, conforme a plataforma, código da reserva — **geralmente sem identidade do huésped** | Cria estadia `pendiente_datos`: anfitrião completa nome/documento antes da credencial; cancelamento detectado na próxima leitura, não instantâneo |
| **Manual / direta** | Cadastro §2.2 ou importação de arquivo do próprio anfitrião (CSV/planilha dele) | O que o anfitrião declarar | Validação §3 igual para todas as vias; origem fica registrada (`origin`) |

Regras comuns: consentimento do anfitrião por fonte, revogável (revogar para
a sincronização, não apaga história); sincronização com registro de última
leitura e erro visível ao anfitrião; reserva importada **nunca** confirma
sozinha se faltar dado obrigatório ou se a política exigir aprovação —
importar não é autorizar.

### 2.6 Duplicidade e sobreposição

- **Chave de deduplicação:** unidade + código externo (hash) quando houver;
  sem código, unidade + datas + nome normalizado do huésped principal.
  Reimportar a mesma reserva atualiza a estadia existente (datas alteradas
  geram evento e, se já houver credencial, reemissão com revogação da
  anterior), nunca cria uma segunda.
- **Sobreposição na mesma unidade:** duas estadias confirmadas se sobrepondo
  (ex.: Airbnb + direta nas mesmas noites) → a segunda fica
  `pendiente_validacion` com conflito explicado; humano (anfitrião, depois
  administrador) resolve qual vale. O sistema não cancela reserva de
  plataforma externa — só decide o que a copropiedad reconhece.
- **Mesmo huésped, estadias encadeadas** (sai e volta em dias): estadias
  distintas, credenciais distintas; o histórico não vira score público.
- **Quarto em unidade ocupada** (anfitrião residente hospeda em um quarto):
  só se a política permitir esse sub-tipo; capacidade e zonas comuns seguem a
  política, e o ocupante principal continua sendo o residente.

---

## 3. Validação da estadia

Validação automática (regras) primeiro, humana só onde há juízo:

| # | Checagem | Tipo | Resultado se falhar |
|---|---|---|---|
| V1 | Política vigente permite curta nesta unidade (`permitida_*`) | Automática | `prohibida` → não confirma, explica com a fonte; `no_expresa_en_RPH` → confirma como registro, sem teto/taxa (§1.3) |
| V2 | Anfitrião habilitado (I8) e cadeia de autorização íntegra (proprietário / consentimento / mandato vigente) | Automática | `pendiente_datos` com o elo que falta nomeado |
| V3 | RNT vigente, quando a política o exige | Automática | `pendiente_validacion`; anfitrião orientado a regularizar; sem declarar ilegalidade |
| V4 | Datas: check-out > check-in, <30 noites, dentro da janela de horário ou com exceção pedida | Automática | Correção pelo anfitrião; 30+ noites → orienta I1 |
| V5 | Capacidade e `max_guests_per_night` | Automática | Não confirma acima do teto; exceção só humana registrada |
| V6 | Teto de noites mês/ano/consecutivas (contando confirmadas + pernoitadas) | Automática | Fica pendente com a conta mostrada ("ya usaste 12 de 15 noches en diciembre") |
| V7 | Sobreposição com outra estadia/ocupante principal sem autorização | Automática | Conflito §2.6 |
| V8 | Dados mínimos completos (huésped principal, contagens) | Automática | `pendiente_datos` (típico do iCal) |
| V9 | Taxa de uso aplicável calculada e pagador definido | Automática | Sem `legal_basis_ref`, taxa não nasce (§1.2) |
| V10 | Aprovação por estadia, quando o modo é `permitida_con_autorizacion` | **Humana** (administrador) | Rejeição exige motivo; contestável N1/N2 |
| V11 | Exceções pedidas (capacidade, horário, teto) | **Humana** (administrador; consejo se a política reservar) | Decisão registrada com fundamento; vale só para aquela estadia |

Padrão recomendado (decisão do Julio registrada no relatório): **registro com
validação posterior** no modo `permitida_con_registro` — estadia válida pelas
regras confirma na hora e o administrador valida por amostragem/exceção;
aprovação prévia por estadia é configuração da copropiedad, não padrão,
porque portería não pode virar gargalo de hotel. Rejeição, condição e taxa
são contestáveis (§9.3); enquanto contestação N1/N2 estiver pendente, taxa
contestada não gera mora nem bloqueio de credencial de estadia já confirmada.

---

## 4. Credencial temporária e controle de chaves

### 4.1 QR temporário e PIN

| Aspecto | `qr_temporal` | `pin` |
|---|---|---|
| Para quem | Huésped principal (e acompanhante adulto nomeado, se o anfitrião emitir) com smartphone | Huésped sem smartphone/email, ou como alternativa ao QR |
| Conteúdo | Payload mínimo assinado: id da credencial, unidade, janela, escopo de áreas. **Sem nome nem documento no QR** | 6 dígitos gerados pelo sistema (nunca data de nascimento nem número da unidade); guardado só o hash |
| Janela | Do check-in − tolerância de chegada (padrão 2h) ao check-out + tolerância de saída (padrão 4h), configurável na política | Mesma janela; pode ser de uso único para a primeira entrada, virando registro presencial depois, conforme política |
| Usos | Entradas/saídas durante a estadia, com registro de cada leitura; limite de usos configurável só para visitante do huésped (§7.4) | Rate-limit e bloqueio temporário por tentativas erradas na portería; desbloqueio pelo anfitrião/administrador |
| Entrega | Link de uso único ao anfitrião para ele repassar pelo canal dele; direto ao huésped só com opt-in dele (§6) | Pelo anfitrião (mensagem dele, papel, verbal). A plataforma **nunca** envia PIN a quem não deu opt-in |
| Validação | Assinatura verificável **offline** no app da portería (chave pública em cache) — leitura só pelo app da plataforma, mesma regra dos check-points | Conferência no app da portería, offline com a lista de credenciais da janela (72h) |
| Revogação | Anfitrião/administrador, imediata online; offline vale na próxima sincronização — risco declarado, mitigado por janela curta. Não se promete revogação instantânea offline | Idem |

Credencial nasce da estadia confirmada (ou futura, válida só a partir do
check-in, no modo registro) e **morre com ela**: check-out registrado,
expiração da janela, cancelamento ou revogação — o que vier primeiro.
Estender a estadia reemite/estende a credencial com evento registrado; nunca
se "reaproveita" QR de estadia anterior.

### 4.2 Escopo de acesso

A credencial carrega o escopo que a política concede: portería principal,
torre/bloco e piso da unidade, zonas comuns permitidas (§1.2), parqueadero se
cadastrado. Fora do escopo, a leitura nega com motivo simples para a portería
("sin acceso a piscina según política") sem expor dado do huésped. Wi-Fi de
huésped (M70), quando existir, é credencial separada com a mesma expiração.

### 4.3 Controle de chaves (inventário e custódia)

Entra no módulo como parte do fluxo, não como planilha da portería:

**Inventário por unidade** (`key_asset`): cada item físico rastreado —
chave da porta principal, chave de serviço, fob/tag de acesso, controle de
garagem, chave do escaninho/caixa de correio, cartão de zonas comuns, código
de fechadura eletrônica (tratado como credencial, rotacionado a cada estadia
quando a fechadura permite). Cada item tem: unidade, tipo, número de cópia
(ex.: "copia 2"), estado (`en_porteria` · `con_anfitrion` · `entregada` ·
`en_limpieza_mantenimiento` · `perdida` · `fuera_de_servicio`), e vínculo/
estadia atual quando fora da custódia. **Proibido registrar** foto dos dentes,
código de corte ou qualquer dado que permita copiar a chave a partir do
sistema.

**Evento de custódia** (`key_handover_event`, append-only): item, quem
entregou, quem recebeu (pessoa + vínculo: huésped da estadia X, anfitrião,
gestor, limpeza, manutenção, portería em troca de turno), data/hora,
local (portería/unidade), estado declarado do item e confirmação de quem
recebe (assinatura na tela do app, PIN da estadia ou confirmação do porteiro
com testemunha do registro). Evento offline entra na fila de sincronização
com idempotência, como os demais eventos de portería.

**Custódia na portería:** chaves guardadas na portería ficam em custódia do
turno; troca de turno gera conferência do inventário em custódia (lista do
app, divergência vira ocorrência do turno, não acusação automática a pessoa).
Chave-mestra, se existir, é item próprio com custódia nominal e uso sempre
registrado com motivo (emergência, manutenção autorizada) — nunca empréstimo
informal.

**Quem pode receber chave:** huésped principal da estadia confirmada (ou
acompanhante adulto nomeado por ele/anfitrião), anfitrião/gestor com mandato,
limpeza/manutenção com tarefa vigente (§9.2). Visitante do huésped não recebe
chave. Entrega a pessoa diferente da cadastrada exige autorização do
anfitrião registrada no ato.

---

## 5. Chegada, portería e registro de check-in

### 5.1 Antes da chegada

- Portería vê na tela do turno: chegadas esperadas hoje (unidade, nome do
  huésped principal, janela, nº de pessoas, veículo, itens de chave a
  entregar), sem documento completo, sem preço, sem canal de reserva.
- Anfitrião/gestor recebe lembrete de chegada próxima (§6, T-06) e confirma
  que a unidade está pronta (limpeza concluída §9.2) ou sinaliza atraso —
  atraso de preparo não cancela a credencial do huésped.

### 5.2 No ato (quem confirma o quê)

1. Huésped apresenta QR ou PIN; app da portería valida (online ou offline,
   §4.1) e mostra: nome, unidade, "huésped autorizado hasta el {fecha}",
   pessoas esperadas, últimos 3 dígitos do documento para conferência
   presencial quando houver documento cadastrado.
2. Porteiro confere identidade de forma proporcional (documento físico
   apenas olhar, **nunca reter**), conta as pessoas que entram e registra
   divergências: pessoas a mais, documento divergente, chegada fora da
   janela. Divergência não vira negativa automática: registra, avisa o
   anfitrião (§6, T-15) e, se exceder capacidade/política de forma grave,
   escala ao administrador — quem decide exceção é humano, não o porteiro
   sozinho nem o software.
3. **Entrega de chaves/credenciais:** porteiro (ou anfitrião/gestor presente)
   entrega os itens do inventário previstos para a estadia e registra o
   evento de custódia (§4.3): quem entregou, quem recebeu, quando, vínculo/
   estadia, itens e estado. Se a chave está com o anfitrião (cofre de chave
   na porta, entrega pessoal), o registro é do anfitrião no app ou confirmação
   do huésped pelo link da credencial — o que importa é o evento existir com
   as duas pontas nomeadas.
4. Porteiro confirma o **check-in** no app: esse toque é o fato probatório
   que abre a estadia (`en_curso`), dispara as notificações (§6) e começa a
   contagem de noites pernoitadas. Anfitrião **não** faz check-in remoto no
   lugar da portería quando a política exige registro presencial; confirmação
   remota só vale como exceção registrada (ex.: chegada de madrugada sem
   portería presencial, com QR lido em leitor da entrada e revisão no turno
   seguinte).

### 5.3 Casos de borda da chegada

- **PIN sem email/sem smartphone:** huésped diz o PIN, porteiro digita no
  app; identidade conferida pelo nome + documento físico. Funciona offline.
- **Sem QR nem PIN** (perdeu o celular): porteiro busca pela unidade/nome,
  contata o anfitrião pelo canal registrado e só registra entrada com
  autorização dele no ato (app/WhatsApp opt-in/citofonía M15) — registrada
  como `documento_manual` com motivo.
- **Chegada antecipada / tardia:** dentro da tolerância, normal; fora dela,
  autorização do anfitrião + registro; taxa de early/late check-in é relação
  huésped↔anfitrião, fora da plataforma.
- **No-show:** janela de check-in passa sem chegada → lembrete ao anfitrião
  (T-11), estadia vira `no_show` ao fim do dia de chegada (ou no prazo da
  política), credencial expira, chaves não saem da custódia, noite não
  consome teto. Se o huésped aparecer depois, anfitrião reativa com nova
  janela — evento registrado, sem reescrever o no-show.
- **Pessoa diferente da cadastrada:** não entra como huésped da estadia sem
  o anfitrião atualizar o cadastro (troca de huésped principal é evento com
  motivo); portería registra a tentativa sem expor dados da estadia.

---

## 6. Notificações de check-in, check-out e da estadia

### 6.1 Canais e regras de envio (M74 / Baileys D6)

- **Canais:** app GestiaPH (push + caixa de entrada), WhatsApp via Baileys
  (número da administradora, decisão D6 — biblioteca não oficial, risco de
  ban assumido e mitigado), email. Portería recebe **só no app do turno**
  (nunca WhatsApp pessoal do porteiro).
- **Opt-in por parte e por finalidade** (operacional da estadia, cobrança,
  comunicados): registrado com data/canal, revogável a qualquer momento
  (responder `SALIR` no WhatsApp, toggle no app, link no email). Sem opt-in
  de WhatsApp, o canal cai para app/email; sem nenhum canal, o aviso fica na
  caixa do app e o anfitrião é o mensageiro do huésped.
- **Mitigações Baileys (D6):** número da administradora (nunca número pessoal
  de funcionário), ritmo conservador de envio, fila com espaçamento, nenhum
  disparo em massa de marketing por esse canal, abstração de canal no M74
  para trocar o transporte sem mudar templates nem regras, fallback
  automático app/email quando o WhatsApp falhar ou o número cair.
- **Templates são internos** (não são templates aprovados da Meta, porque o
  canal não é a API oficial): texto curto, identificado como da copropiedad/
  administradora, sem link encurtado suspeito, sem pedir senha, documento ou
  pagamento por mensagem. Cobrança nunca pede transferência por WhatsApp.
- **Confirmação de leitura:** no app, leitura registrada ao abrir; no
  WhatsApp, entregue/lido apenas se o transporte reportar (não garantido —
  nunca tratar "sem confirmação" como "não viu" para punir ninguém); no
  email, abertura não é prova. Quando a confirmação importa (exceção, chave
  não devolvida), o template pede **ação** — tocar no link, responder uma
  palavra-chave ou confirmar no app — e é a ação que fica registrada.
- **Fallback escalonado:** evento crítico sem confirmação de ação no prazo
  configurado (padrão 2h em horário operacional) → segundo canal do mesmo
  destinatário → contato humano do administrador. Nunca repetir o mesmo
  WhatsApp em rajada.

### 6.2 Quem recebe o quê

| Evento | Proprietário | Gestor/co-anfitrião | Huésped | Portería | Administrador | Consejo |
|---|---|---|---|---|---|---|
| Estadia cadastrada/confirmada | ✔ (se anfitrião ou autorizante) | ✔ | Instruções, se opt-in | Chegadas do dia (app) | Só exceção/pendência | — |
| Pendência/rejeição/exceção pedida | ✔ | ✔ | — (via anfitrião) | — | ✔ fila | Só se a política reservar |
| Lembrete pré-chegada (véspera) | ✔ | ✔ | ✔ se opt-in | ✔ app | — | — |
| **Check-in registrado** | ✔ | ✔ | Boas-vindas + regras, se opt-in | Registro no turno | — (só divergência) | — |
| Divergência na chegada (pessoas/documento/chave) | ✔ | ✔ | — | ✔ app | ✔ | — |
| Ocorrência durante a estadia (ruído, dano, PQRS) | ✔ | ✔ | Se for parte e tiver opt-in | ✔ se operacional | ✔ | Caso, se escalar |
| Emergência | ✔ | ✔ | Instrução imediata | ✔ app + rádio/turno | ✔ | Presidente, se grave |
| Lembrete de check-out (véspera/dia) | ✔ | ✔ | ✔ se opt-in | Saídas do dia (app) | — | — |
| **Check-out registrado** | ✔ | ✔ | Agradecimento, se opt-in | Registro no turno | — (só exceção) | — |
| Check-out pendente / chave não devolvida | ✔ | ✔ | ✔ se opt-in | ✔ app | ✔ exceção | — |
| Limpeza liberada / unidade pronta | ✔ (pronta) | ✔ | — | — | — | — |
| Resumo periódico de curtas | Só a própria unidade | Só unidades do mandato | — | — | ✔ | ✔ **agregado, sem nomes** |

Vizinhos **não** recebem notificação de estadia alheia — veem a política
vigente e agregados, nunca quem é huésped de quem (matriz 03, linha 13).
Consejo recebe agregado (estadias/noites por mês, exceções, taxa arrecadada),
nome só dentro de caso com papel que o exija.

### 6.3 Templates completos (es-CO)

Variáveis entre `{{ }}`. Cada template existe nos três canais com o mesmo
conteúdo; no app, vira título + corpo + botão de ação; no email, assunto =
primeira linha. Nenhum template carrega documento completo, preço da diária
nem PIN em texto para quem não deu opt-in (o PIN vai pelo anfitrião, §4.1).

**T-01 · Estadia confirmada (anfitrião/gestor/proprietário autorizante)**
> {{copropiedad}}: estancia confirmada en la unidad {{unidad}}.
> Huésped: {{huesped_principal}} · {{personas}} personas.
> Ingreso: {{fecha_checkin}} {{hora_checkin}} · Salida: {{fecha_checkout}} {{hora_checkout}}.
> La credencial temporal ya fue emitida. Compártela con tu huésped por tu canal habitual o, si autorizó recibir mensajes, se la enviaremos directamente.
> Ver estancia: {{enlace}}

**T-02 · Pendência ou rejeição (anfitrião/gestor)**
> {{copropiedad}}: la estancia de la unidad {{unidad}} ({{fecha_checkin}} a {{fecha_checkout}}) quedó {{estado}}.
> Motivo: {{motivo}}.
> Qué sigue: {{siguiente_paso}}. Si no estás de acuerdo, puedes contestar desde la app; mientras se resuelve, no se genera mora por la tarifa en discusión.
> Ver detalle: {{enlace}}

**T-03 · Instruções de chegada (huésped, só com opt-in dele)**
> Hola {{huesped_principal}}, te esperamos en {{copropiedad}}, unidad {{unidad}}.
> Ingreso: {{fecha_checkin}} desde las {{hora_checkin}} · Salida: {{fecha_checkout}} hasta las {{hora_checkout}}.
> Al llegar, preséntate en portería con tu documento y este código de acceso: {{enlace_credencial}} (válido solo para tu estancia; no lo compartas).
> Reglas de la copropiedad y zonas comunes: {{enlace_reglas}}
> Tu anfitrión: {{anfitrion}} · Portería: {{telefono_porteria}}.
> Recibes este mensaje porque autorizaste avisos de tu estancia. Responde SALIR para dejar de recibirlos.

**T-04 · Check-in registrado (proprietário/gestor)**
> {{copropiedad}}: check-in registrado en la unidad {{unidad}}.
> Huésped: {{huesped_principal}} · {{personas_ingresaron}} personas · {{fecha_hora}}.
> Llaves entregadas: {{llaves_entregadas}} (recibió: {{quien_recibio}}).
> Salida prevista: {{fecha_checkout}} {{hora_checkout}}.
> Ver estancia: {{enlace}}

**T-05 · Boas-vindas (huésped, só com opt-in)**
> Bienvenido a {{copropiedad}}, {{huesped_principal}}. Tu ingreso quedó registrado el {{fecha_hora}}.
> Recuerda: {{reglas_resumen}} (horarios de zonas comunes, ruido, parqueadero y basura están en {{enlace_reglas}}).
> Salida: {{fecha_checkout}} hasta las {{hora_checkout}}. Al salir, entrega las llaves en portería y pide el registro de tu check-out.
> Emergencias: 123 · Portería: {{telefono_porteria}} · Tu anfitrión: {{anfitrion}}.

**T-06 · Lembrete pré-chegada (anfitrião/gestor; portería vê no app)**
> {{copropiedad}}: mañana llega tu huésped a la unidad {{unidad}} ({{huesped_principal}}, {{personas}} personas, desde las {{hora_checkin}}).
> Confirma que la unidad está lista y que las llaves están en {{custodia_llaves}}.
> Confirmar unidad lista: {{enlace}}

**T-07 · Lembrete de check-out (huésped com opt-in; versão anfitrião troca o tratamento)**
> Hola {{huesped_principal}}: tu salida de {{copropiedad}} (unidad {{unidad}}) es {{fecha_checkout}} hasta las {{hora_checkout}}.
> Por favor entrega en portería: {{llaves_a_entregar}} y pide el registro de tu check-out. Si necesitas más tiempo, coordínalo con tu anfitrión antes de la hora de salida.
> Gracias por cuidar las zonas comunes.

**T-08 · Check-out registrado (proprietário/gestor)**
> {{copropiedad}}: check-out registrado en la unidad {{unidad}} el {{fecha_hora}}.
> Huésped: {{huesped_principal}} · Llaves devueltas: {{llaves_devueltas}} (recibió: {{quien_recibio}}).
> {{excepciones_o_ninguna}}
> La limpieza quedó programada. Ver estancia: {{enlace}}

**T-09 · Agradecimento e encerramento (huésped, só com opt-in)**
> Gracias por tu estadía en {{copropiedad}}, {{huesped_principal}}. Tu check-out quedó registrado el {{fecha_hora}} y tu credencial temporal ya expiró.
> Si olvidaste algo en la unidad, contacta a tu anfitrión: {{anfitrion}}.
> Sobre tus datos: puedes ejercer tus derechos de habeas data (Ley 1581) con la administración: {{contacto_datos}}.

**T-10 · Check-out pendente / chave não devolvida (anfitrião, gestor, administrador; huésped se opt-in)**
> {{copropiedad}}: la estancia de la unidad {{unidad}} venció el {{fecha_checkout}} {{hora_checkout}} y aún no tiene check-out registrado. {{detalle_excepcion}}
> Por favor confirma la salida y la devolución de: {{llaves_pendientes}}.
> Confirmar aquí: {{enlace}} · Portería: {{telefono_porteria}}.
> Este aviso es operativo; cualquier cobro o sanción requiere decisión de la administración con debido proceso, nunca es automático.

**T-11 · No-show / atraso (anfitrião/gestor)**
> {{copropiedad}}: tu huésped {{huesped_principal}} aún no registra ingreso a la unidad {{unidad}} (previsto {{fecha_checkin}} {{hora_checkin}}).
> Si llegará más tarde, actualiza la hora aquí: {{enlace}}. Si no llegará, marca no-show; la noche no consumirá tu cupo de noches.

**T-12 · Ocorrência durante a estadia (parte afetada + administrador)**
> {{copropiedad}}: se registró una novedad relacionada con la unidad {{unidad}} el {{fecha_hora}}: {{tipo_novedad}}.
> {{descripcion_breve}}
> La administración hará seguimiento por el canal oficial. Puedes responder o aportar información aquí: {{enlace}}.

**T-13 · Limpeza liberada / unidade pronta (limpeza, gestor, anfitrião)**
> {{copropiedad}}: unidad {{unidad}} liberada para limpieza (check-out {{fecha_hora}}).
> Acceso temporal de limpieza válido hasta {{hora_limite}}; llaves: {{llaves_limpieza}}.
> Al terminar, registra la unidad como lista y devuelve las llaves en portería: {{enlace}}.

**T-14 · Resumo agregado (consejo/administrador, periódico)**
> {{copropiedad}}: resumen de estancias cortas de {{periodo}}: {{estancias}} estancias · {{noches}} noches · {{unidades_activas}} unidades activas · {{excepciones}} excepciones · tarifa de uso recaudada: {{valor_tarifa}}.
> Detalle agregado (sin datos personales): {{enlace}}

**T-15 · Divergência/exceção operacional (administrador + anfitrião/gestor)**
> {{copropiedad}}: excepción en portería, unidad {{unidad}}, {{fecha_hora}}: {{tipo_excepcion}}.
> Detalle registrado: {{detalle}}.
> Se requiere tu decisión: {{enlace}}. El acceso de quien ya está hospedado no se bloquea mientras decides, salvo riesgo para las personas.

### 6.4 Horários, Ley 2300 e o que é transacional

- **Transacional operacional** (check-in/out registrado, instruções de
  chegada que o huésped autorizou, emergência, chave não devolvida): é
  aviso do serviço que a própria parte ativou; envia-se **no fato**, inclusive
  fora do horário comercial, apenas a quem deu opt-in para essa finalidade
  ou está de turno (portería, no app). Não carrega marketing, não carrega
  cobrança, não se repete em rajada.
- **Cobrança** (taxa de uso vencida, qualquer valor): **não** usa os
  templates acima nem o canal operacional; segue o desenho de cobrança com a
  **Ley 2300** — contato só nos dias/horários e canais permitidos, um canal
  por dia por devedor, sem contato em domingos/feriados, respeitando o canal
  escolhido pela parte. Se um aviso operacional precisasse mencionar valor
  vencido, ele é **adiado** para a janela da Ley 2300 ou sai sem o valor,
  com o valor tratado no fluxo de cobrança.
- **Não urgente** (resumo agregado T-14, lembrete de renovação de RNT,
  pesquisa de satisfação se um dia existir): só em horário operacional
  configurado (padrão 07:00–19:00, `America/Bogota`), nunca de madrugada.
- **Quiet hours do huésped:** lembretes (T-07) respeitam a janela 07:00–21:00
  salvo check-out na madrugada combinada; emergência ignora quiet hours.
- A fronteira exata transacional × cobrança e os horários aplicáveis entram
  no gate jurídico CO; o produto já nasce separando finalidade, canal e
  horário por tipo de mensagem para ajustar sem redesenho.

---

## 7. Durante a estadia

### 7.1 Regras entregues ao huésped

Na confirmação e na chegada, o huésped recebe (pelo anfitrião ou, com opt-in,
pela plataforma) o resumo es-CO das regras que a política/regulamento
impõem — gerado da política vigente, não texto livre de cada anfitrião:

> **Reglas de la copropiedad para tu estancia** — Ingreso y salida por
> portería con tu credencial temporal. Zonas comunes permitidas:
> {{zonas}} en los horarios {{horarios_zonas}}. Ruido: {{regla_ruido}}.
> Parqueadero: {{regla_parqueadero}}. Basura: {{regla_basura}}. Mascotas:
> {{regla_mascotas}}. Visitantes: regístralos en portería; no pueden
> pernoctar salvo autorización de tu anfitrión. Emergencias: 123 ·
> Portería: {{telefono_porteria}}.

Regra que não está na política/regulamento não é imposta pela plataforma ao
huésped; regra interna da unidade (ex.: não usar a cozinha) é relação com o
anfitrião, fora do sistema.

### 7.2 Zonas comuns

Uso conforme escopo da credencial (§4.2): área livre dentro do horário entra
com leitura de QR; área com reserva (M7) só reserva huésped se a política
permitir, no nome da estadia, sem deslocar residente de reserva já feita;
dano ou descumprimento em zona comum vira ocorrência (§9.1) vinculada à
estadia, com o anfitrião respondendo perante a copropiedad pelo processo de
convivencia — nunca débito automático ao huésped.

### 7.3 Emergências e PQRS

- **Emergência** (saúde, incêndio, segurança): huésped aciona 123 e a
  portería; portería registra o fato, avisa anfitrião/gestor e administrador
  (T-12/T-15 conforme gravidade) e pode usar chave-mestra com registro de
  motivo (§4.3). O censo de ocupação derivado dos vínculos ativos diz quem
  dorme na unidade naquela noite — é para isso que o registro existe.
- **PQRS do huésped:** formulário sem conta, acessado pelo link/QR da
  estadia (token da credencial), roteado ao anfitrião e, se for da
  copropiedad (portería, zonas comuns, ruído de vizinho), ao administrador
  pelo fluxo PQRS existente. Huésped não vira usuário do sistema por abrir
  PQRS; a resposta volta pelo canal que ele autorizou ou pelo anfitrião.
- **PQRS de vizinho sobre a estadia:** fato relatado (ruído, rotatividade)
  entra como ocorrência/caso; vizinho não recebe nome nem datas do huésped,
  só o andamento do caso dele.

### 7.4 Visitantes do huésped

Visitante do huésped é `visitante` (fora de ramo): registro na portería com
autorização do huésped principal (presencial, ou pré-autorização no link da
estadia), credencial efêmera de horas, sem chave, sem pernoite. Se o
visitante for pernoitar, precisa entrar na estadia como acompanhante
(capacidade e teto revalidados, anfitrião aprova) — o sistema sugere a
conversão quando detecta pernoite recorrente, nunca reclassifica sozinho.
Capacidade total (huéspedes + visitantes presentes) respeita a política;
excedente é exceção humana registrada, não negativa automática do porteiro.

---

## 8. Check-out, devolução de chaves e expiração de acessos

### 8.1 Registro do check-out (quem confirma)

1. Huésped se apresenta na portería (ou anfitrião/gestor registra a saída
   quando a política permitir saída sem portería, ex.: cofre de chave) e
   **devolve os itens de chave** recebidos.
2. Porteiro confere itens contra o inventário entregue (§4.3), registra a
   devolução item a item — quem devolveu, quem recebeu, quando, vínculo/
   estadia, estado — e confirma o **check-out** no app. Esse toque fecha a
   estadia, dispara T-08/T-09, libera a limpeza (T-13) e expira os acessos
   (§8.3).
3. Portería **não** inspeciona a unidade nem julga dano/limpeza: registra
   apenas fatos da portería (hora, pessoas, chaves, objeto esquecido
   entregue). Inspeção da unidade é do anfitrião/limpeza (§9).
4. **Saída antecipada:** check-out normal, noites não pernoitadas voltam ao
   teto; acerto financeiro é huésped↔anfitrião fora da plataforma (taxa de
   uso da copropiedad recalcula pelas noites efetivas, se a natureza dela
   for por noite).
5. **Late check-out / extensão:** extensão é alteração da estadia aprovada
   pelo anfitrião e revalidada (teto, sobreposição com a próxima estadia,
   limpeza). Sem extensão aprovada e sem saída, ao fim da tolerância a
   estadia vira `checkout_pendiente` e dispara T-10 — **sem** bloquear
   fisicamente quem está dentro, sem cortar serviço da unidade e sem multa
   automática; escalonamento é humano (anfitrião → administrador → caso).

### 8.2 Chave não devolvida: exceção do check-out

- Check-out com item faltante **não** fica travado para sempre nem finge que
  está completo: registra-se o check-out com **exceção**
  (`checkout_con_excepcion`), nomeando o item, quem deveria devolver e o
  prazo de graça configurado (padrão 24h) para devolução (portería,
  anfitrião, envio).
- Notificações: T-10 ao huésped (se opt-in), anfitrião/gestor e administrador;
  portería vê a pendência no app do turno. Confirmação de leitura aqui pede
  ação (§6.1) e escala por fallback se ninguém responder.
- **Acesso expira mesmo assim** (§8.3): chave física faltante não mantém QR/
  PIN vivo. Se a fechadura é eletrônica, o código rotaciona; se é mecânica,
  a decisão de trocar a fechadura é do anfitrião/proprietário (custo e
  urgência são dele), registrada no sistema — a plataforma não ordena troca
  nem cobra do huésped.
- Custo de cópia/fechadura, se cobrado de alguém, segue contrato/regulamento
  e decisão humana com contestação; **nunca** débito automático, nunca
  retenção de documento ou de bagagem do huésped pela portería.
- Devolução tardia registra o evento e fecha a exceção; item declarado
  perdido muda o inventário para `perdida` e a cópia de reposição entra como
  item novo — a história da cópia perdida não é apagada.
- Chave de limpeza/manutenção não devolvida segue a mesma exceção, com o
  responsável sendo a pessoa/empresa da tarefa (§9.2), e bloqueia a marcação
  "unidade pronta" até resolução ou decisão humana registrada.

### 8.3 Expiração automática de acessos

Ao check-out registrado **ou** ao fim da janela + tolerância, o que vier
primeiro, expiram juntos e de forma auditada: QR temporal, PIN, escopo de
zonas comuns, Wi-Fi de huésped (M70), link de PQRS da estadia e pré-
autorizações de visitante do huésped. Expiração por prazo é ação de agente
faixa A (reversível verificável): se o huésped ainda estiver dentro por
extensão aprovada depois, emite-se credencial nova — nunca se "ressuscita"
a expirada sem evento. Leitura de credencial expirada na portería mostra
"credencial vencida" sem dado pessoal, e o porteiro segue o procedimento de
pessoa sem credencial (§5.3).

### 8.4 Dinheiro da estadia (fronteira)

Cuota da unidade continua nascendo do coeficiente (fija/variable), sem
repartição por estadia; proprietário responde solidariamente perante a
copropiedad. Taxa de uso aprovada (§1.2) lança na unidade pelo pagador
definido na responsabilidade financeira do vínculo, com fatura conforme a
natureza; cobrança segue Ley 2300 (§6.4). Diária, depósito e dano à unidade
são relação huésped↔anfitrião/plataforma de reserva, fora do GestiaPH — o
sistema registra ocorrência e evidência quando a copropiedad é afetada, sem
custodiar depósito nem arbitrar reembolso.

---

## 9. Avaliação, ocorrências, limpeza e próxima estadia

### 9.1 Avaliação e ocorrências (sem score público de pessoa)

- **Ocorrência** (`stay_occurrence`): fato registrado com tipo (ruído, dano a
  zona comum, capacidade excedida, chave não devolvida, objeto esquecido,
  elogio), evidência, quem registrou e desfecho humano. Ocorrência de
  convivencia segue o processo M25 com defesa e contestação; ocorrência
  interna da unidade é do anfitrião.
- **Avaliação interna pós-estadia** (anfitrião avalia cumprimento de regras;
  huésped avalia, se quiser, a experiência com a copropiedad pelo link da
  estadia): uso interno e agregado para melhorar operação. **Não** vira
  score público de huésped/anfitrião nem lista de bloqueio compartilhada
  entre copropiedades — score de pessoa exige contestação madura e é
  expansão (03 B17), não este fluxo.
- Objeto esquecido: registro na portería com descrição genérica (sem abrir
  bagagem), aviso ao anfitrião/huésped (T-12), custódia com prazo da
  política e entrega registrada como evento de custódia.

### 9.2 Limpeza e manutenção entre estadias

1. Check-out (ou no-show/cancelamento com unidade a preparar) gera **tarefa
   de limpeza** vinculada à unidade e à próxima estadia, com janela
   (check-out → próximo check-in) e checklist da política/anfitrião.
2. **Acesso temporário próprio:** pessoa/empresa de limpeza ou manutenção
   recebe credencial efêmera e, se precisar, itens de chave por evento de
   custódia (§4.3) — nomeada, com tarefa, janela e devolução obrigatória.
   Acesso de limpeza **não** se sobrepõe à estadia do huésped, salvo
   autorização dele registrada ou emergência (§7.3).
3. Manutenção entre estadias segue o mesmo desenho com ordem de trabalho:
   quem entra, para quê, janela, chave entregue/devolvida, foto do reparo
   (do reparo, não da vida do huésped anterior).
4. Conclusão registra: checklist, estado da unidade, itens de chave
   devolvidos, pendências (dano encontrado vira ocorrência com foto da
   unidade vazia — nunca foto de pertences do huésped). Unidade só fica
   `lista` com chave devolvida ou exceção decidida por humano (§8.2).
5. **Próxima estadia** só confirma check-in com unidade `lista` ou com
   override humano registrado (anfitrião assume o risco); o lembrete T-06 e
   a tela de chegadas mostram o estado de preparo para ninguém descobrir na
   portería que a unidade não foi limpa.
6. Trabalhador de limpeza recorrente da unidade é `trabajador_unidad`
   (fora de ramo) com credencial própria por horário — não empréstimo da
   credencial do huésped nem da chave "que fica com a moça da limpeza" sem
   registro.

### 9.3 Contestação neste fluxo

Contestável: rejeição/condição da estadia, taxa de uso, contagem de noites,
exceção de chave, ocorrência, dado pessoal incorreto. N1 administrador, N2
consejo/comité, prazos da política de contestação existente. Efeito padrão:
taxa contestada não gera mora; acesso de quem já está hospedado não cai por
contestação; exceção de chave contestada pausa qualquer cobrança dela até
decisão. Direitos Ley 1581 do huésped (conhecer, retificar, suprimir quando
cabível) exercem-se via administrador com verificação proporcional, sem
conta; documento do huésped anonimiza por retenção programada (padrão 12
meses após check-out, 03 §2.9) mantendo agregados.

---

## 10. Estados da estadia e transições

Estado da **estadia** (distinto do estado do vínculo, 03 §2.3 — a estadia é
o episódio; o vínculo `huesped_temporal` I7 é a relação que ela cria):

```
borrador → pendiente_datos → pendiente_validacion → confirmada → en_curso
   │             │                    │                  │  (check-in)  │
   └→ cancelada  └→ cancelada         └→ rechazada       ├→ no_show     ├→ checkout_pendiente
                                                         └→ cancelada   │        │
                                                              en_curso ─┴→ finalizada
                                                              en_curso ───→ checkout_con_excepcion → finalizada
qualquer estado ─→ en_disputa (contestação) ─→ volta ao estado anterior ou finalizada
finalizada/cancelada/no_show/rechazada → archivada_anonimizada (retenção)
```

| Estado (código) | Exibição es-CO | Significado | Credencial | Chaves |
|---|---|---|---|---|
| `borrador` | Borrador | Sendo montada/importada | Não | Custódia atual |
| `pendiente_datos` | Pendiente de datos | Falta dado mínimo (típico iCal) | Não | Custódia atual |
| `pendiente_validacion` | Pendiente de validación | Regra/exceção/aprovação humana pendente | Não (ou futura, modo registro) | Custódia atual |
| `confirmada` | Confirmada | Validada, aguardando chegada | Emitida, janela futura | Reservadas p/ entrega |
| `en_curso` | En curso (check-in registrado) | Huésped dentro | Ativa | Entregues (evento §4.3) |
| `checkout_pendiente` | Salida pendiente | Janela venceu sem check-out | Expirada na tolerância | Pendentes |
| `checkout_con_excepcion` | Salida con excepción | Saiu, falta chave/item ou há ocorrência aberta | Expirada | Exceção §8.2 |
| `finalizada` | Finalizada | Check-out completo, limpeza liberada | Expirada | Devolvidas/conferidas |
| `no_show` | No se presentó | Não chegou na janela | Expirada | Não saíram da custódia |
| `cancelada` | Cancelada | Cancelada por anfitrião/plataforma antes do check-in | Revogada | Custódia atual |
| `rechazada` | Rechazada | Não aprovada, com motivo | Nunca emitida | — |
| `en_disputa` | En revisión | Contestação aberta sobre a estadia | Mantém a do estado anterior | Mantém registro |
| `archivada_anonimizada` | Archivada | Retenção cumprida, dado pessoal anonimizado | — | Histórico agregado |

Transições são eventos append-only com ator, motivo e evidência: quem
cadastrou, quem validou, quem fez check-in/out na portería, quem entregou/
recebeu cada chave, quem decidiu exceção. Transição automática permitida
(faixa A): expirar credencial, `confirmada → no_show` ao fim da janela,
`en_curso → checkout_pendiente` ao fim da tolerância, arquivar por retenção.
Nunca automática: rejeitar por juízo, cobrar, sancionar, bloquear anfitrião,
declarar chave perdida em definitivo sem prazo de graça e aviso.

---

## 11. Matriz resumida do fluxo (quem vê / decide / paga / contesta)

| Parte | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|
| Proprietário (anfitrião ou autorizante) | Estadias da unidade, check-in/out, chaves, taxa | Autorizar curta/subarrendo/gestor, exceções da unidade | Cuota (solidário), taxa se pagador definido | Rejeição, taxa, noites, ocorrência |
| Inquilino longo prazo anfitrião | Idem, nas estadias dele | Hospedar dentro da autorização | O que assumiu (taxa, se definido) | Idem |
| Gestor/co-anfitrião | Só unidades/escopo do mandato | Operar dentro do mandato | Nada da unidade | Dentro do mandato |
| Huésped temporário | Regras, própria credencial, próprios avisos | Nada na PH | Ao anfitrião, fora do sistema | Dado pessoal, bloqueio indevido, exceção de chave |
| Portería | Chegadas/saídas do turno, nome/unidade/vigência, chaves a entregar/receber | Entrada pela credencial; registra fato | Nada | Instrução contrária à credencial, via supervisor |
| Administrador | Estadias, evidências, exceções, filas | Validação, exceções, N1 | Nada | Decisão do consejo, canal interno |
| Consejo | Agregados e casos | Política (propor à assembleia), N2 | Nada | Como proprietário também |
| Limpeza/manutenção | Tarefa, janela, chave da tarefa | Concluir tarefa | Nada | Exceção de chave da tarefa |
| Vizinhos | Política e agregados | Via assembleia | Cuota | Omissão da administração (PQRS) |

---

## 12. Números crus

13 seções (0–12, com §6.3 de templates) · 4 modos de política
(`permitida_con_registro` · `permitida_con_autorizacion` · `prohibida` ·
`no_expresa_en_RPH`) · 9 limites configuráveis na ativação · 7 variantes de
cadastro/importação (proprietário · inquilino sublocando · gestor delegado ·
API oficial · iCal · manual/direta · quarto em unidade ocupada) · 11
checagens de validação (9 automáticas · 2 humanas) · 2 credenciais do
huésped (QR temporal · PIN 6 dígitos) + Wi-Fi M70 na mesma expiração · 7
tipos de item de chave rastreados · 15 templates es-CO (T-01–T-15) · 3
canais (app · WhatsApp Baileys opt-in · email) + portería só no app · 6
grupos de destinatários na matriz de notificação (proprietário · gestor ·
huésped · portería · administrador · consejo agregado) · 13 estados da
estadia · 4 transições automáticas faixa A · **0** sanções automáticas ·
**0** contas criadas para huésped · **0** scraping de plataforma · desenho/
documentação, não implementação.
