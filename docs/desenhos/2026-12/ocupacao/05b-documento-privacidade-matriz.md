# GestiaPH — Cadastro de inquilinos temporários · 05b Documento de identificação, privacidade e matriz de partes

**Ordem do Julio (2026-12-12 14:47 -05):** proprietários devem cadastrar
**todos** os inquilinos temporários anexando dados e documento de
identificação, período e demais informações importantes — simples, porém
completo. **Frente:** Security C + FDE C, sob a Lume. **Base:**
[relatório-mestre](README.md) ·
[04 · Fluxo Airbnb](04-fluxo-airbnb-checkin-checkout.md) ·
[04b · Exceções, privacidade e matriz](04b-excecoes-privacidade-matriz.md)
(14 campos mínimos, documento mascarado, 12 proibições PR-01..PR-12,
15 exceções E01–E15). Este anexo **reconcilia** a diretriz nova com o 04b,
não o duplica: onde o 04b já decidiu (finalidades, retenção-base, direitos,
matriz do fluxo), aqui só entra o delta do **anexo do documento**.
Produto em **es-CO**, documento em pt-BR. **0 sanções automáticas**:
agente sinaliza, humano decide. É desenho pronto para codar, não
implementação nem assessoria jurídica; o que depende de confirmação legal
está no gate do §7 com recomendação aplicada e ponto de variação nomeado.

## 0. Reconciliação com o 04b — o que muda e o que não muda

A diretriz de 14:47 torna o anexo do documento **obrigatório no cadastro
completo de cada inquilino temporário adulto**. Isso colide com uma única
proibição anterior, a PR-02 ("fotografar documento/selfie por padrão").
A reconciliação é explícita, não silenciosa:

| Peça do 04b | Estado após a diretriz |
|---|---|
| PR-01 · Reter documento físico na portería | **Intacta e reforçada.** Anexo digital controlado ≠ retenção física. Ninguém entrega cédula/passaporte na portería, nem como garantia, nem "só até o check-out". A portería confere visualmente e devolve na hora (§2.5). |
| PR-02 · Foto de documento/selfie por padrão | **Reformulada (PR-02'):** foto/arquivo do documento de adulto é permitida **só** pelo canal de cadastro (§2.1), com consentimento registrado (§5), cofre cifrado (§3), mascaramento por papel (§3.3), retenção curta da imagem (§4) e acesso auditado. Continua proibido: selfie, foto tirada pela portería no celular pessoal, foto enviada por WhatsApp/email como via oficial, foto de documento de menor por padrão (§6). |
| PR-03..PR-12 (facial, scraping, lista pública, score, marketing, rastreio, segredo em claro, sanção automática, dado desproporcional, entrega ampla a autoridade) | **Intactas.** O anexo não abre exceção para nenhuma delas; em especial, a foto do documento **não** alimenta reconhecimento facial (PR-03) nem score (PR-06). |
| 14 campos mínimos (§2.2 do 04b) | **Estendidos, não substituídos:** +4 campos do anexo (§1.2) = 18 campos de cadastro. Campo fora da lista continua proibido (PR-11). |
| Menor só como contagem + responsável | **Intacto** (§6). "Todos os inquilinos temporários" = todos os adultos nomeados; menor não vira titular de anexo por padrão. |
| Documento mascarado, portería vê últimos 3 dígitos | **Intacto e estendido à imagem:** portería nunca vê a foto anexada (§3.3). |
| E01/E11 (não cadastrado, estrangeiro sem documento local) | **Intactos como exceção humana:** cadastro sem anexo existe como estado provisório fundamentado (§1.3), nunca como caminho normal nem como negação automática. |

**Regra de leitura:** se este anexo e o 04b divergirem sobre o documento,
vale este anexo; sobre todo o resto, vale o 04b.

## 1. Cadastro completo: simples, porém completo

### 1.1 O que "completo" significa (e o que não significa)

Cadastro completo de uma estadia = para **cada adulto** que vai pernoitar:
dados mínimos + anexo do documento + período + aceite das regras +
consentimento registrado. Não significa dossiê: nenhum campo além dos 18
do §1.2, nenhuma selfie, nenhum dado sensível (§5.4).

- **Quem cadastra:** o proprietário anfitrião, o inquilino sublocador
  autorizado ou o gestor sob mandato (04b §3, linhas 2–4). A obrigação de
  cadastrar é de quem opera a estadia; o hóspede não cria conta (0 contas,
  0 telas — 04b invariante mantido).
- **Como o documento chega sem virar foto solta no WhatsApp:** o anfitrião
  cria a estadia e o sistema gera um **link seguro de uso único por
  hóspede adulto** (token com expiração, sem conta, sem senha) para o
  próprio titular enviar foto/arquivo e confirmar os dados e o
  consentimento. Via alternativa: o anfitrião anexa em nome do hóspede
  declarando que tem autorização dele — nesse caso o consentimento fica
  `declarado_por_anfitrion` e é **ratificado pelo titular** no check-in
  ou pelo link, antes de qualquer uso além da conferência de entrada
  (§5.1). Foto recebida por canal externo (WhatsApp pessoal do
  proprietário) não é via oficial: a tela orienta a reenviar pelo link e
  a apagar a cópia externa; o sistema não importa anexo de conversa.
- **Período:** check-in/check-out previstos (data e hora, America/Bogota)
  já são o campo 4 do 04b; extensão e saída antecipada seguem E05/E06.
  Estadia ≥30 dias não é temporária: sinaliza conversão (E05-5), o anexo
  não muda a natureza do vínculo.
- **Validação posterior, não aprovação prévia** (decisão recomendada no
  04b §5.1): cadastro completo emite credencial; administrador valida por
  amostragem, divergência ou reincidência. Anexo ilegível ou divergente
  gera pedido de correção ao anfitrião/hóspede, não bloqueio automático
  de quem já está autorizado.

### 1.2 Os 18 campos (14 do 04b + 4 do anexo)

Campos 1–14: os do 04b §2.2, sem alteração. Novos:

| # | Campo | Obrigatório? | Finalidade | Quem vê |
|---|---|---|---|---|
| 15 | Anexo do documento (imagem/arquivo no cofre, §3) | Sim, por adulto (exceção §1.3) | Conferência de identidade do cadastro; evidência em caso fundamentado | Cofre: administrador com finalidade + auditoria; anfitrião vê só estado/miniatura mascarada da sua estadia (§3.3) |
| 16 | Estado de verificação do anexo (`pendiente`, `legible`, `ilegible`, `divergente`, `excepcion_humana`) + quem/quando | Sim, gerado | Saber se o cadastro está completo sem abrir a imagem | Anfitrião, administrador; portería vê só `completo/provisional` |
| 17 | Consentimento/autorização (versão do texto, hora, canal, quem coletou) | Sim | Prova Ley 1581 (§5) | Administrador, o titular; anfitrião vê estado |
| 18 | Data de vencimento do documento (só tipos que vencem: passaporte, PPT, cédula de extranjería) | Se constar no documento | Avisar documento vencido; SIRE/TRA do prestador | Administrador, prestador; portería não |

Fora da lista continua fora: data de nascimento completa (só se deriva
`mayor_de_edad: sí/no` para separar adulto de menor), sexo/gênero, grupo
sanguíneo/RH, estatura, lugar de nascimento/expedição, assinatura, foto do
rosto recortada, filiação. Esses dados **aparecem na imagem** de vários
documentos — por isso a imagem vive no cofre com retenção curta e acesso
auditado, e o OCR só extrai a lista branca do §2.3. Coletar a imagem não
autoriza minerar a imagem.

### 1.3 Exceção fundamentada: cadastro provisório sem anexo

Obrigatório não é sinônimo de automático. Sem anexo, a estadia nasce
`provisional` com motivo registrado, prazo de regularização configurável
(padrão: até o check-out ou 24h, o que vier antes) e dono (anfitrião).
Casos legítimos: E01 (chegou sem cadastro), E11 (sem documento consigo),
documento perdido/roubado com declaração, falha técnica de upload,
emergência E14 (cadastro depois, vida primeiro). Efeitos do estado
provisório: credencial pode emitir por decisão do anfitrião/administrador
registrada; o padrão repetido do mesmo anfitrião vira `occupancy_flag` de
processo (como E01-4) — esclarecimento primeiro, sanção só humana com
devido processo. **Nunca:** negar entrada de hóspede já autorizado só
porque o upload falhou, reter documento físico "enquanto regulariza",
cobrar taxa pelo provisório sem base no RPH.

## 2. O documento: tipos, formato, OCR e conferência

### 2.1 Foto/arquivo aceito

- Formatos: JPG/PNG/HEIC (convertido no servidor) ou PDF de 1 página;
  tamanho máximo configurável (padrão 10 MB); frente do documento, e verso
  só quando o número/validade estiver no verso (ex.: PPT, cédula de
  extranjería) — a tela pede o verso só nesses tipos, não por padrão.
- Captura assistida na tela do link/anfitrião: moldura, detecção de
  borrão/brilho/corte **no dispositivo**, antes do upload; imagem ilegível
  é recusada na captura com orientação es-CO ("La foto está borrosa.
  Acérquese, evite el brillo y vuelva a intentarlo."), não depois de
  guardada.
- Upload direto para o cofre (§3): sem passar por email, sem cópia na
  galeria do anfitrião como via oficial, EXIF/metadados removidos na
  ingestão, varredura antimalware, hash de integridade registrado.
- Screenshot da cédula digital no celular: aceito como anexo apenas como
  evidência declarada (é imagem reproduzível, não prova forte); o nível de
  evidência fica registrado (`nivel_evidencia: anexo_imagen |
  anexo_mrz_valido | declarado_sin_anexo | presencial_verificado`) e a
  conferência presencial (§2.5) continua valendo. O desenho não pede
  senha nem acesso ao app Cédula Digital Colombia do titular.

### 2.2 Tipos aceitos (CO e estrangeiro) e validação de formato

Validação de formato ≠ autenticidade. O sistema confere **forma**
(estrutura, dígitos verificadores quando o padrão os define, coerência
OCR×digitado); **não** declara documento autêntico, não consulta base da
Registraduría/Migración sem convênio formal (gate G-05b-3) e não emite
"selo de identidade verificada". Documento com formato inválido gera
pedido de correção/revisão humana, não acusação de falsidade.

| # | Tipo (`doc_type`) | Quem | Formato validado no desenho | Fonte oficial |
|---|---|---|---|---|
| 1 | Cédula de ciudadanía (amarela com hologramas; policarbonato; digital) | Colombiano ≥18 anos — documento de identificação nos atos civis | Numérico, 5–10 dígitos após remover pontos/espaços (NUIP de 10 dígitos nas gerações recentes; números antigos mais curtos não são recusados); sem dígito verificador público — não inventar um | Registraduría: cédula é o documento dos maiores de 18; amarela e digital têm igual validade [F1][F2] |
| 2 | Cédula de extranjería | Estrangeiro residente regularizado | Alfanumérico permissivo (6–12 caracteres), normalizado sem espaços; vencimento capturado (campo 18) | Migración Colombia emite a cédula de extranjería como documento de identificação do estrangeiro regularizado [F6] |
| 3 | Passaporte estrangeiro | Estrangeiro visitante | MRZ ICAO 9303 quando legível: dígitos verificadores da zona de leitura mecânica conferidos; número alfanumérico 5–15; país emissor só no campo segregado do prestador (SIRE) | SIRE pede número de passaporte ou cédula de extranjería do estrangeiro reportado [F5] |
| 4 | Passaporte colombiano | Colombiano (apoio; dentro do país, a cédula é o documento civil) | Idem MRZ; aceito como anexo sem exigir também a cédula | Cancillería: passaporte é documento de viagem que identifica colombianos no exterior [F3][F4] |
| 5 | PPT — Permiso por Protección Temporal (ETPV) | Venezuelano regularizado | Alfanumérico permissivo; vencimento capturado; **não** tratar como cédula nem exigir documento venezuelano adicional | Migración Colombia: PPT é documento de identificação expedido no marco do ETPV (Decreto 216/2021) [F6] |
| 6 | Outro documento migratório CO (salvoconducto, PEP Tutor, constância migratória vigente) | Estrangeiro em regularização | Alfanumérico permissivo + vencimento; revisão humana do administrador na primeira vez | Migración Colombia lista ETPV/RUMV/PPT e PEP Tutor entre os mecanismos de regularização [F6] |
| 7 | Documento de identidade do país de origem | Estrangeiro sem passaporte consigo (E11) | Permissivo (4–20 alfanumérico); país emissor segregado do prestador | E11 do 04b: documento local não é requisito de entrada |
| 8 | Tarjeta de identidad | Menor colombiano 7–17 anos — **só conferência visual por padrão, sem anexo** (§6) | Se excepcionalmente anexada com autorização do representante: numérico 10 dígitos (NUIP) | Registraduría: tarjeta de identidad dos 7 aos 17 anos, renovação aos 14 [F7] |
| 9 | Registro civil de nacimiento | Menor <7 anos — **só conferência visual, nunca anexo padrão** (§6) | Sem validação de formato; não se digita NUIP de criança no cadastro | Registraduría: registro civil individualiza com nome e NUIP; é o documento antes dos 7 anos [F7] |

**Não são documento primário** (aceitos só como apoio declarado, nunca
como único anexo de adulto sem exceção humana): *contraseña*/comprovante
de documento em trâmite — a própria Registraduría diz que não constitui
documento de identificação [F2] —, carteira de motorista, carteira
profissional, cartão de plano de saúde, crachá de empresa. A tela explica
em es-CO e pede o documento primário; se a pessoa só tem o apoio, cai no
provisório do §1.3 com decisão humana, não em recusa automática.

### 2.3 OCR para preencher — com confirmação humana

- **Lista branca de extração:** nome, tipo de documento, número,
  vencimento (tipos que vencem) e, só para o campo segregado do
  prestador, país emissor. Todo o resto que o OCR enxergar (nascimento,
  sexo, RH, estatura, filiação, assinatura) é **descartado na ingestão**,
  não gravado "porque veio".
- **Código de barras da cédula amarela não é decodificado:** ele contém
  informação biográfica **e biométrica** (impressão digital) [F1];
  decodificar seria coletar biometria sem finalidade (PR-03, dado sensível
  Ley 1581 art. 5). OCR lê só o texto impresso da frente.
- **Confirmação humana obrigatória:** OCR propõe, pessoa dispõe. A tela
  mostra lado a lado imagem (mascarada fora da zona do campo) e valores
  propostos, com campos de baixa confiança destacados; quem cadastra
  confirma ou corrige cada campo antes de salvar. Valor confirmado guarda
  `origen: ocr_confirmado | digitado | corregido_tras_ocr` — divergência
  OCR×confirmado é métrica de qualidade, não infração do hóspede.
- **Erro de OCR esperado e tratado:** confusão 0/O, 1/I, acentos e ordem
  de sobrenomes são o caso normal, não exceção. Regras: número com
  formato inválido após OCR pede redigitação assistida; nome divergente
  do nome da reserva gera aviso ("El nombre del documento no coincide con
  el de la reserva. Verifique antes de guardar.") e segue com decisão de
  quem cadastra; nenhum erro de OCR bloqueia check-in de autorizado nem
  gera flag contra o hóspede — flag, se houver, é de processo do
  anfitrião por divergência repetida e não corrigida.
- **Onde o OCR roda:** preferencialmente no dispositivo ou em serviço sob
  contrato de encarregado com proibição de treinar modelo com a imagem,
  retenção zero do fornecedor e região de processamento declarada (gate
  G-05b-6). Texto bruto do OCR (`ocr_raw`) é transitório: expurgo em até
  7 dias (§4); o que fica é o campo confirmado.

### 2.4 Nível de evidência honesto

Cada cadastro carrega como a identidade foi sustentada — sem inflar:
`anexo_mrz_valido` (passaporte com MRZ conferida) > `anexo_imagen`
(foto legível conferida por humano) > `presencial_verificado` (portería
viu o documento físico, sem anexo) > `declarado_sin_anexo` (provisório
§1.3). O nível aparece para administrador/anfitrião, nunca como selo
público, nunca como score da pessoa (PR-06): ele descreve o **registro**,
não o hóspede.

### 2.5 Conferência na portería sem reter documento

Na chegada, a portería faz o que já fazia no 04b, agora com cadastro
completo atrás: pede o documento físico, compara **visualmente** nome e
últimos 3 dígitos com a tela (que não mostra a foto anexada), devolve o
documento na mão do titular e registra `checkin` com credencial QR/PIN.
Divergência (nome grafia, documento trocado, acompanhante não listado)
segue E01/E03: registra, confirma com anfitrião, humano decide — a
portería não fotografa o documento no celular, não retém, não cobra, não
expõe. Copy fixa na tela da portería, es-CO: *"Verifique el documento y
devuélvalo de inmediato. No retenga documentos ni tome fotos con su
celular."*

## 3. Armazenamento cifrado, acesso e mascaramento

### 3.1 Cofre de documentos (separado da base operacional)

- Anexo vive em armazenamento de objetos **separado** das tabelas de
  estadia, referenciado por ID opaco; a base operacional guarda só
  metadados (tipo, estado, hash, nível de evidência, datas de expurgo).
  URL do objeto nunca é pública nem adivinhável; leitura só via serviço
  que confere permissão + finalidade e emite URL assinada de vida curta
  (minutos) ou streaming auditado.
- **Em repouso:** cifra por objeto com chave de dados própria (envelope
  encryption, AES-256-GCM ou equivalente), chave-mestra em KMS/HSM fora da
  base, rotação de chave-mestra programada e re-cifra preguiçosa dos
  objetos; chave por tenant (copropiedad) para que expurgo/encerramento de
  um tenant destrua suas chaves sem tocar os outros (crypto-shredding como
  reforço do expurgo, §4).
- **Em trânsito:** TLS 1.2+ em todo o caminho (link do hóspede, app do
  anfitrião, serviço de leitura); upload com token de uso único escopado
  àquela estadia/hóspede, sem credencial reutilizável no link.
- **Integridade e trilha:** hash SHA-256 na ingestão; toda leitura,
  download, expurgo e tentativa negada gera `document_access_event`
  append-only (quem, papel, finalidade declarada, quando, resultado) —
  quem viu o documento é dado auditável por 12 meses (§4), como já previa
  o 04b §2.3 para logs.
- **Backup:** anexo entra no ciclo de backup cifrado contratado (padrão
  35 dias, 04b §2.3); expurgo reaplicado após restauração antes de voltar
  a operar; chave de tenant destruída torna backup residual ilegível.
- **Cache offline da portería não contém anexo** (PR-09, EXC-T22): só
  nome, unidade, vigência, últimos 3 dígitos e estado
  completo/provisional.

### 3.2 Quem pode abrir a imagem (finalidade declarada, não curiosidade)

Abrir a imagem exige papel + finalidade escolhida de lista fechada
(`verificar_legibilidad`, `resolver_divergencia`, `caso_dano_convivencia`,
`derecho_titular`, `orden_autoridad`, `soporte_auditado`) e fica no log.
Administrador abre para verificar divergência/caso; anfitrião/gestor vê
miniatura mascarada (§3.3) da própria estadia para corrigir cadastro, e a
imagem plena só se ele mesmo a enviou e dentro da janela de correção
(padrão: até o check-in) — depois disso, nem quem enviou navega no anexo
como álbum. Plataforma GestiaPH só via support session auditada com
escopo (EXC-T27). Download em massa/exportação de anexos não existe como
função; entrega a autoridade é pontual e registrada (PR-12).

### 3.3 Mascaramento por papel e matriz campo × parte

Número do documento: portería e limpeza nunca veem além dos últimos 3
dígitos (limpeza nem isso); anfitrião vê mascarado (`••••••123`) após a
confirmação; número completo só administrador/prestador com finalidade
(TRA/SIRE, caso, direito do titular), sempre auditado. Imagem: derivada
mascarada para anfitrião/gestor (número parcialmente coberto, zonas de
RH/assinatura cobertas quando detectáveis); imagem plena só cofre §3.2.

| Campo | Hóspede (titular) | Proprietário/ anfitrião | Gestor/ sublocador | Portería | Administrador | Administradora | Consejo | Vizinhos | Limpeza | Plataforma |
|---|---|---|---|---|---|---|---|---|---|---|
| Nome do adulto | próprio | sua estadia | mandato | sim | sim | conjunto vinculado | só em caso N2 | não | não | agregado |
| Tipo de documento | próprio | sua estadia | mandato | tipo | sim | vinculado | não | não | não | agregado |
| Número completo | próprio (§5.3) | mascarado | mascarado | últimos 3 | com finalidade + log | com finalidade + log | não | não | não | não |
| Foto/arquivo anexo | próprio (§5.3) | miniatura mascarada | miniatura mascarada | **nunca** | cofre + log | cofre + log | não | não | não | support auditado |
| OCR bruto / confiança | não | estado legível/ilegível | estado | não | sim | vinculado | não | não | não | métrica agregada |
| Vencimento do documento | próprio | alerta vencido | alerta | não | sim | vinculado | não | não | não | agregado |
| País emissor / nacionalidade | próprio | não (só prestador) | só se prestador | não | campo segregado | segregado | não | não | não | não |
| Período + unidade | próprio | sua estadia | mandato | janela do turno | sim | vinculado | agregado | não | janela serviço | agregado |
| Contato (opt-in) | próprio | se hóspede autorizou | idem | não | sim | vinculado | não | não | não | M74 |
| Consentimento (prova) | próprio | estado | estado | não | sim | vinculado | não | não | não | agregado |
| Menores (contagem) | responsável | contagem | contagem | contagem | contagem + responsável | contagem | agregado | não | não | agregado |
| Eventos de acesso | próprios | sua estadia | mandato | turno | sim | vinculado | agregado | não | não | agregado |

Leitura da tabela é permissão, não sugestão de tela: onde diz "não", a
API/RLS devolve zero linhas/campo ausente (como o campo segregado do
prestador no 04b §4.1), e há teste por linha (§8).

## 4. Retenção e expurgo Ley 1581 (prazos por categoria)

Padrões configuráveis por copropiedad dentro de piso/teto do gate
jurídico; guardar mais exige finalidade nova registrada. Expurgo é job
auditado com relatório, como no 04b §2.3 — aqui, as categorias do anexo
e o ajuste das que ele toca:

| Categoria | Retenção padrão | Destino ao fim |
|---|---|---|
| **Imagem original do documento (cofre)** | **Check-out + 90 dias** (janela de divergência/caso curto); antes, se o titular suprimir e não houver caso/obrigação | Expurgo do objeto + destruição da chave de dados; fica metadado de expurgo (hash, regra, data), sem imagem |
| Miniatura/derivada mascarada | Junto com a original | Expurgo junto; nunca sobrevive à original |
| OCR bruto (`ocr_raw`) | Até 7 dias da confirmação | Expurgo; ficam campos confirmados |
| Número completo do documento | Anonimizar 12 meses após check-out (04b §2.3), antes se finalidade acabar sem caso | Máscara irreversível; últimos 3 somem junto |
| Nome + vínculo da estadia | Vida do vínculo + arquivo conforme gate; anonimização programada | Agregado sem pessoa |
| Prova de consentimento | Vida do tratamento + 12 meses após o último expurgo do titular naquela estadia | Expurgo; fica contagem agregada de consentimentos por versão |
| Log de acesso ao documento | 12 meses | Agregado; hash-chain preserva integridade sem dado pessoal |
| Estado TRA/SIRE declarado pelo prestador | Prazo da norma do registro, parâmetro do prestador no gate | Responsável é o prestador; a copropiedad não guarda base TRA/SIRE alheia |
| Evidência de caso (dano/convivência) que cite o documento | Até encerrar o caso + prazo de contestação do gate | Expurgo da evidência; fica decisão e valor |
| Cache offline portería | Janela da credencial (ex. 72h) + sincronização | Apagamento automático; sem anexo, sem número completo |
| Backups | Ciclo contratado (ex. 35 dias) | Expurgo no ciclo seguinte; restauração reaplica expurgos |

**Legal hold** idêntico ao 04b: suspende o expurgo **daquele** registro,
com motivo, dono e revisão; hold genérico proibido. Se o gate concluir
que TRA/SIRE exige guardar identificação por prazo maior, quem guarda é o
**prestador** no seu registro (RNT/TRA/SIRE são dever dele — 04b §2.1);
a imagem no cofre da copropiedad não vira arquivo migratório de longo
prazo por inércia. TRA registra hóspede principal e acompanhantes com
identificação, nome, procedência/residência, motivo de viagem e
check-in/out, e é prova do contrato de hospedaje [F8] — motivo de viagem
e procedência são campos **do prestador para a TRA**, não da copropiedad
(§5.4).

## 5. Consentimento, direitos do titular e o que nunca pedir

### 5.1 Quem coleta e como fica provado

Responsável/encarregado por finalidade: tabela do 04b §2.1, sem mudança
(copropiedad decide acesso/segurança; prestador decide TRA/SIRE; GestiaPH
é encarregada). Coleta, em ordem de preferência: (1) **titular pelo link
seguro** — ele envia o documento, confirma os dados do OCR e aceita o
texto; (2) **anfitrião em nome do titular** com declaração de autorização
e ratificação posterior do titular (link ou check-in presencial
registrado); sem ratificação até o check-out, o anexo é expurgado no
prazo curto de 30 dias pós-check-out em vez dos 90, e o padrão repetido
do anfitrião vira flag de processo. Consentimento de acompanhante adulto é
**dele**, não do hóspede principal: cada adulto recebe seu link/aceite;
ninguém consente pelo outro adulto. Prova guardada: versão do texto,
hora (America/Bogota), canal, IP/dispositivo quando houver, quem coletou,
escopo aceito (finalidades separadas: acesso/portería, TRA/SIRE do
prestador, notificações opt-in — aceite de um não arrasta os outros).

### 5.2 Texto de autorização es-CO (produto)

> **Autorización de tratamiento de datos personales — Registro de huésped**
>
> [Nombre de la copropiedad] y [nombre del anfitrión/prestador], como
> responsables del tratamiento, le piden autorización previa, expresa e
> informada (Ley 1581 de 2012) para tratar los datos de este registro:
> su nombre, tipo y número de documento de identidad, la imagen de su
> documento, las fechas de su estadía y, solo si usted lo autoriza
> aparte, su teléfono o correo para notificaciones.
>
> **Para qué:** (1) registrar su ingreso y salida y verificar su identidad
> en portería; (2) que el prestador de alojamiento cumpla sus deberes de
> registro turístico y migratorio (RNT, TRA y, si usted es extranjero,
> SIRE); (3) atender emergencias y reclamos relacionados con la estadía.
> Sus datos no se usarán para publicidad ni se entregarán a vecinos u
> otros huéspedes.
>
> **Quién los ve:** portería ve su nombre, la unidad, las fechas y solo
> los últimos 3 dígitos de su documento; nunca la foto de su documento.
> La imagen se guarda cifrada y solo la abre la administración cuando
> debe verificar el registro o atender un caso, dejando constancia de
> cada acceso.
>
> **Por cuánto tiempo:** la imagen de su documento se elimina a más
> tardar 90 días después de su salida, salvo que exista un caso o una
> orden de autoridad que exija conservarla. El número de su documento se
> anonimiza a más tardar 12 meses después de su salida.
>
> **Sus derechos:** conocer, actualizar, rectificar y suprimir sus datos,
> pedir prueba de esta autorización y reclamar ante la Superintendencia
> de Industria y Comercio. Para ejercerlos escriba a [correo del
> responsable] o acérquese a la administración. No necesita crear una
> cuenta.
>
> ☐ Autorizo el tratamiento descrito para el registro de mi estadía.
> ☐ (Opcional) Autorizo que me envíen por [WhatsApp/correo] la
> confirmación de ingreso y salida y las reglas de la casa.
>
> *Nadie debe retener su documento físico en portería. Si se lo piden,
> repórtelo a la administración.*

### 5.3 Direitos do titular (acesso, correção, supressão) e contestação

Ley 1581: conhecer, atualizar, retificar, suprimir, pedir prova da
autorização, ser informado do uso e reclamar perante a SIC [F9][F10].
Operação desenhada:

- **Canal sem conta:** link do titular (mesmo token, reemitido pelo
  anfitrião/administrador) ou pedido ao administrador/anfitrião com
  verificação proporcional — não se exige criar conta nem entregar
  **mais** documento para pedir supressão do documento (04b §2.5).
- **Acesso:** titular vê seus dados, estado do anexo, quem abriu a imagem
  (log §3.1) e pode baixar cópia do próprio anexo enquanto ele existir.
- **Correção:** nome/número divergente corrige-se com novo anexo ou
  conferência presencial; correção não apaga o evento anterior
  (append-only), marca o campo como retificado com motivo — TRA/SIRE já
  reportados são corrigidos pelo prestador no canal dele.
- **Supressão/revogação:** revogar notificação vale de imediato;
  suprimir imagem/número antes do prazo procede quando a finalidade
  acabou e não há caso, obrigação legal de registro vigente nem ordem de
  autoridade — negativa exige fundamento legal registrado e resposta ao
  titular, nunca silêncio. Supressão não apaga decisão de caso nem
  agregado anonimizado.
- **Prazos Ley 1581:** consulta atendida em até 10 dias hábeis (+5 se
  houver motivo informado) [F10]; reclamo em até 15 dias hábeis (+8 com
  motivo), parametrizados com alerta de vencimento ao administrador e
  confirmação final no gate. Vencimento sem resposta escala para
  administradora/consejo como falha de processo — não vira sanção ao
  titular nem ao anfitrião por algoritmo.
- **Contestação do cadastro:** hóspede contesta dado excessivo, divergência
  imputada, bloqueio por anexo e uso além da finalidade (N1 administrador,
  N2 consejo quando couber, SIC fora do sistema); anfitrião contesta flag
  de processo; portería contesta instrução contrária à credencial pelo
  supervisor. Toda contestação tem dono, prazo e desfecho registrado.

### 5.4 O que nunca pedir (com motivo)

| # | Nunca pedir | Motivo legal/produto |
|---|---|---|
| 1 | Selfie, foto do rosto separada, vídeo de "prova de vida" | Biometria é dado sensível (Ley 1581 art. 5) e PR-03; identidade se confere com documento + presença |
| 2 | Impressão digital / decodificar código de barras da cédula | Contém biometria [F1]; sem finalidade, sem coleta |
| 3 | Grupo sanguíneo/RH, estatura, sexo/gênero como campo | Aparecem na imagem, mas não servem a acesso/TRA; campo novo exige finalidade (PR-11) |
| 4 | Data/lugar de nascimento, filiação, estado civil | Desproporcional para estadia curta; filiação de menor é especialmente protegida (§6) |
| 5 | Renda, emprego, extrato, cartão de crédito como "garantia" no cadastro | Crédito/garantia é do canal/anfitrião fora da copropiedad; portería/cadastro não são cobrança |
| 6 | Motivo da viagem, cidade de procedência/residência **para a copropiedad** | São campos da TRA do prestador [F8]; copropiedad não coleta o que é do prestador |
| 7 | Religião, política, orientação sexual, saúde, origem étnica | Dado sensível, tratamento proibido salvo exceções legais (Ley 1581 arts. 5–6) [F10] |
| 8 | Antecedentes penais/judiciais, "verificação de segurança" do hóspede | Sem base legal para a copropiedad; score de pessoa é PR-06 |
| 9 | Senha de Airbnb/Booking, acesso a email/redes do hóspede ou do anfitrião | PR-04; integração só por API/iCal autorizados |
| 10 | Documento físico retido, chave do carro ou bagagem como garantia | PR-01; garantia não se faz com bem/documento na portería |
| 11 | Cédula colombiana de quem é estrangeiro; passaporte de quem tem PPT válido | E11: exigir documento que a pessoa não tem/precisa é barreira discriminatória |
| 12 | Foto de documento de menor por padrão; registro civil anexado | §6: menor é contagem + responsável; dado de menor tem proteção especial [F11] |
| 13 | Assinatura biométrica/grafológica do aceite das regras | Aceite é registro versão+hora (campo 9 do 04b); assinatura não adiciona prova proporcional |
| 14 | Localização em tempo real, acesso a contatos/fotos do celular do hóspede | PR-08; link de cadastro pede só o documento e os campos da lista |

## 6. Menores: documento, responsável e limites

Regra herdada e mantida: **menor entra como contagem sob adulto
responsável nomeado, sem anexo de documento por padrão** (04b campos 7,
E03). A diretriz "todos os inquilinos temporários" não muda isso: quem se
cadastra com documento é cada adulto; o menor é registrado na estadia do
responsável. Fundamento: dado de criança/adolescente tem proteção
especial e tratamento proibido salvo natureza pública ou interesse
superior com autorização do representante legal, ouvido o menor conforme
maturidade (Ley 1581 art. 7) [F11] — anexar registro civil/tarjeta de
toda criança hóspede seria coleta massiva sem finalidade proporcional.

- **O que se registra:** contagem de menores, faixa etária ampla opcional
  (`0–6`, `7–13`, `14–17` — só para capacidade/emergência, sem data de
  nascimento), adulto responsável da estadia e relação declarada em texto
  livre curto ("madre", "padre", "tío autorizado") sem provar parentesco
  por documento. Nome do menor: opcional pelo responsável, nunca exigido.
- **Documento do menor:** conferência **visual** só quando houver dúvida
  fundamentada (ex.: menor desacompanhado, divergência de contagem) —
  tarjeta de identidad (7–17) [F7], registro civil (<7) [F7], passaporte
  ou PPT do menor estrangeiro/venezuelano [F6]. Não se fotografa, não se
  digita NUIP/número, não se retém. Se o responsável **oferecer** anexo
  para resolver divergência, ele entra no cofre com autorização expressa
  do representante, retenção curta (check-out + 30 dias) e acesso só do
  administrador — exceção registrada, não fluxo.
- **Menor desacompanhado:** não faz check-in sozinho (E03-4); exige
  autorização de pai/mãe/tutor e decisão do administrador; indício de
  risco/exploração aciona protocolo humano de proteção e autoridade
  competente (ICBF/polícia; linhas oficiais conforme gate), sem score de
  suspeita e sem acusar o adulto presente sem evidência. Prestadores de
  turismo têm deveres de prevenção da exploração sexual de menores
  (Ley 679/2001, Ley 1336/2009, código de conduta) [F12] — o sistema apoia
  com registro do fato e canal de reporte, não com vigilância de famílias.
- **Limites duros:** sem foto/selfie de menor, sem biometria, sem nome em
  lista visível a vizinho/portería além da contagem, sem dado de saúde/
  escola, sem contato direto de notificação ao menor. Ao completar 18
  durante vínculo longo, vira adulto cadastrável na renovação — sem
  migrar dado de menor para o cadastro de adulto.
- **Direitos:** representante exerce acesso/correção/supressão do dado do
  menor pelos canais do §5.3; supressão do nome opcional é imediata.

## 7. Matriz de todas as partes do cadastro (16)

Refina a matriz de 12 partes do 04b §3 para o **cadastro com documento**:
separam-se proprietário × prestador (quem deve RNT/TRA/SIRE), entra o
menor/responsável como linha de direitos, o subencarregado de OCR/nuvem e
o canal de reserva como fronteira nomeada. Cada linha vira permissão
(`P-*`, reusando os do 04b; novos `DOC-P*`), tela e teste (`DOC-T*`, §8).
Linha sem destino é lacuna — aqui não há nenhuma.

| # | Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta | Destino |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Hóspede adulto** (titular) | Entrar sem burocracia, privacidade, saber quem vê seu documento | Acesso na janela, direitos Ley 1581, não ter documento retido, não pagar dívida alheia | Dados verdadeiros, respeitar RPH/capacidade, sair ou estender (E05/E13) | Seus dados, anexo, log de acesso, regras | Consentir/revogar opt-in, pedir correção/supressão | Estadia ao anfitrião/canal; dano próprio com processo | Dado excessivo, bloqueio por anexo, divergência imputada | DOC-P01 · link sem conta · DOC-T01/T20/T21 |
| 2 | **Acompanhante adulto** | Não ser cadastrado "por outro" sem saber | Consentimento próprio, mesmos direitos do titular | Idem hóspede | Seus dados | Seu consentimento | Conforme acordo com quem reservou | Cadastro sem seu aceite | DOC-P01 · link próprio · DOC-T02 |
| 3 | **Menor + adulto responsável** | Segurança sem exposição da criança | Proteção especial do dado, contagem sem anexo padrão | Responsável nomeado presente/autorização | Contagem e registro do menor | Responsável autoriza exceção de anexo | Nada (responsável responde) | Dado do menor além do mínimo | DOC-P02 · sem tela do menor · DOC-T24/T25 |
| 4 | **Proprietário** (anfitrião direto ou que autoriza) | Rentabilizar com controle, saber quem ocupa | Autorizar operação, contestar taxa/flag | Cadastrar todos os adultos com anexo, cuota solidária, responder pelo hóspede | Estadias da sua unidade, miniatura mascarada | Quem opera, exceções da sua estadia | Cuota, taxa aprovada, reparo após processo | Flag de provisório, taxa, mora | P-01/P-02 + DOC-P03 · T-RES-02 · DOC-T03/T15 |
| 5 | **Prestador de hospedaje** (quem oferece/cobra; pode ser proprietário, gestor ou sublocador) | Cumprir RNT/TRA/SIRE sem retrabalho | Usar dado do cadastro para TRA/SIRE na finalidade declarada | RNT vigente, TRA por hóspede, SIRE de estrangeiro, código de conduta de menores | Campo segregado TRA/SIRE das suas estadias | Reporte TRA/SIRE, correção no canal dele | Parafiscal/tributos dele, não transferíveis ao usuário | Divergência TRA×cadastro | DOC-P04 · T-RES-02 (aba prestador) · DOC-T16/T17 |
| 6 | **Gestor/operador** | Operar N unidades com processo único | Agir no mandato | Cadastro prévio completo, responsável 24h, não exceder mandato | Unidades sob mandato, miniatura mascarada | Confirmações E01–E07 das suas unidades | O que o contrato disser | Flag/caso que o impute | P-17 + DOC-P03 · T-CON-02 escopo · DOC-T04 |
| 7 | **Inquilino sublocador autorizado** | Renda sem perder a moradia | Hospedar com autorização expressa + RPH | Não subarrendar sem autorização, cadastrar com anexo, responder pelo hóspede | Suas estadias; não a cartera do dono | Suas reservas autorizadas | O assumido de expensas/taxa/dano | Retirada de autorização sem processo | P-03 + DOC-P03 · T-RES-02 · DOC-T05 |
| 8 | **Portería/vigilância** (+ empresa de vigilância como encarregada) | Decidir em segundos, turno seguro | Ver o mínimo, escalar dúvida | Conferir e devolver documento, não fotografar/reter/cobrar | Nome, unidade, vigência, últimos 3, completo/provisional | Entrada pela credencial; socorro E14 | Nada | Instrução contrária à credencial | P-12 · T-POR-02 · DOC-T10/T11 |
| 9 | **Administrador** (`admin_ph`) | Fila clara, evidência para decidir | Abrir cofre com finalidade, decidir N1 | Sigilo, prazos Ley 1581, expurgo, legal hold, segregação | Vínculos, cofre com log, casos | Divergência, exceção, entrega a autoridade | Nada da unidade | Decisão do consejo pelo canal interno | P-10 + DOC-P05 · T-CON-02 · DOC-T12/T22 |
| 10 | **Administradora** (multi-conjunto) | Escala sem misturar tenants | Operar conjuntos vinculados | Isolamento, chave por tenant, traspaso sem derrubar cadastro | Só conjuntos com link | Operação delegada | Nada da unidade | Via contrato | P-11 · T-ADM-01..03 · DOC-T13 |
| 11 | **Consejo** | Regra igual, convivência | Política via assembleia, N2 | Não expor nomes/documentos, devido processo | Agregados, casos; documento nunca | Política/teto/taxa, N2 | Nada | Como proprietário nas suas unidades | P-09 · T-GOB-01..03 · DOC-T14 |
| 12 | **Residentes vizinhos** | Sossego sem vigilância mútua | PQRS com fato, política vigente | Relatar fato, não assediar hóspede | Política e agregados | Via assembleia | Cuota da sua unidade | Omissão da administração | P-13 · T-RES-04 · DOC-T14 |
| 13 | **Limpeza** | Janela clara, não encontrar hóspede dentro | Registro de estado da unidade | Sigilo, reportar dano/pertence | Unidade, janela, mascota sim/não | Confirmar pronta/dano (fato) | Nada | Imputação sem evidência | P-18 · T-OPE-01 · DOC-T14 |
| 14 | **Plataforma GestiaPH** | Produto vendável, dado íntegro | SaaS, support auditado, agregado anonimizado | Cofre/cifra/RLS regra C, expurgo, 0 sanção automática | Metadado/agregado; tenant só support com escopo | Produto/parâmetros, nunca caso concreto | Infra do SaaS | Via contrato | P-14 + DOC-P06 · T-PLA-01..03 · DOC-T26/T27 |
| 15 | **Subencarregado OCR/nuvem** | Processar sem reter | Só o contratado | Retenção zero, não treinar com imagem, região declarada, apagar `ocr_raw` | Imagem transitória do job | Nada | Nada (recebe pelo serviço) | Via contrato | DOC-P07 · sem tela · DOC-T28 |
| 16 | **Autoridade** (SIC, Migración, MinCIT/RNT, polícia, ICBF, juiz) | Norma cumprida, proteção de menor | Requerer pelo canal legal | Devido processo, pedido proporcional | Só o requerido, com registro | Fora do sistema | Nada | — (pedido desproporcional escala antes: PR-12) | P-16 · T-CON-04 · DOC-T29 |
| — | *Canal de reserva (Airbnb/Booking) — fronteira, não parte* | Vender a reserva | — | — | Nada da portería/cofre | Nada perante o RPH | — | — | Sem permissão; importação iCal/API cai nas mesmas regras · DOC-T30 |

## 8. Spec mínima derivada e testes

**Entidades (delta sobre 04b §4.1; RLS regra C `TO gestiaph_app`):**
`guest_identity_document` (bond_id, doc_type, número cifrado em coluna +
últimos 3, vencimento, `object_ref` opaco do cofre, hash, estado,
nível de evidência, `purge_after`, legal hold), `consent_record`
(titular, versão, escopos, canal, coletor, ratificação),
`document_access_event` (append-only), `stay_guest` estendida
(`registration_status: completo|provisional`, motivo/prazo do provisório,
`mayor_de_edad`). Invariantes de banco: anexo de menor exige
`representante_autorizacion_id`; `object_ref` nunca exposto em API de
portería/vizinho/limpeza (campo ausente, não nulo mascarado); expurgo sem
relatório não commita; credencial não emite com cadastro `provisional`
vencido sem decisão humana registrada.

**Testes DOC-T01..T32** (somam-se a EXC-T/OCU-T, não os substituem):
cadastro completo emite credencial (T01); acompanhante sem aceite próprio
não completa (T02); anfitrião só vê miniatura mascarada da sua unidade
(T03); gestor fora do mandato recebe zero linhas (T04); sublocador sem
autorização não cadastra (T05); OCR propõe e humano confirma, divergência
fica registrada (T06); OCR não grava RH/nascimento/sexo nem decodifica
código de barras (T07); MRZ de passaporte com dígito inválido pede
correção sem acusar falsidade (T08); CC antiga curta aceita, formato
inválido vira revisão humana (T09); portería confere últimos 3 e nunca
recebe `object_ref` (T10); cache offline sem anexo/número completo (T11);
administrador abre cofre só com finalidade e log (T12); cross-tenant de
anexo negado (T13); consejo/vizinho/limpeza sem documento (T14);
provisório com motivo/prazo emite por decisão humana e reincidência vira
flag sem multa (T15); campo segregado TRA/SIRE só do prestador (T16);
motivo de viagem ausente da base da copropiedad (T17); imagem expurga em
check-out+90 e chave destruída (T18); legal hold suspende só aquele
registro (T19); titular acessa/baixa o próprio anexo e vê log (T20);
supressão antes do prazo com finalidade encerrada expurga e responde no
prazo Ley 1581 (T21); negativa de supressão exige fundamento registrado
(T22); consentimento por escopos separados, opt-in revogável sem cair o
registro (T23); menor sem anexo por padrão, contagem + responsável (T24);
menor desacompanhado escala sem check-in nem score (T25); support session
sem escopo não lê cofre (T26); URL assinada expira e não é reutilizável
(T27); subencarregado OCR com retenção zero e `ocr_raw` expurgado ≤7 dias
(T28); entrega a autoridade pontual e registrada (T29); reserva importada
sem identidade cai em provisório, sem scraping (T30); EXIF removido e
antimalware na ingestão (T31); restauração de backup reaplica expurgos
(T32).

## 9. Gate jurídico CO (antes de ativar)

Perguntas para advogado colombiano, com recomendação já aplicada e o que
muda se a resposta for outra. Nenhuma trava o desenho; todas travam
**prometer conformidade** ao cliente.

| # | Pergunta | Recomendação aplicada | Se for outra, muda |
|---|---|---|---|
| G-05b-1 | RPH/assembleia pode exigir anexo de documento de todo hóspede adulto como condição de registro, e com que maioria/fonte? | Exigir cadastro completo com provisório fundamentado; fonte no `legal_basis_ref` | Condição vira parâmetro da política com força jurídica registrada (como E10) |
| G-05b-2 | Base Ley 1581 suficiente: autorização do titular basta, ou há dever legal de registro que dispense consentimento para parte dos campos? | Autorização por escopos + obrigação do prestador para TRA/SIRE | Escopos e texto do §5.2 ajustados; coleta mínima não muda |
| G-05b-3 | Existe via lícita de validar autenticidade (convênio Registraduría/Migración) para prestador/copropiedad? | Só formato + conferência humana; nenhum selo de autenticidade | Nível de evidência ganha degrau `validado_en_fuente` com contrato |
| G-05b-4 | Retenções do §4 (imagem 90d, número 12m, consentimento, log) vs. prazos TRA/SIRE/arquivo e prescrição de reclamações | Imagem curta na copropiedad; prazo longo, se houver, no prestador | Pisos/tetos parametrizados por categoria |
| G-05b-5 | Responsável × encarregado quando proprietário, gestor, administradora, vigilância e GestiaPH tocam o mesmo anexo; registro de bases (RNBD) de quem? | Tabela 04b §2.1 como minuta; cofre com log por finalidade | Contratos e avisos nomeiam papéis; desenho de acesso não muda |
| G-05b-6 | OCR/nuvem fora da Colômbia: transferência internacional de dado pessoal e requisitos SIC | Preferir dispositivo/região declarada, retenção zero, não treinar | Fornecedor/região travados por configuração |
| G-05b-7 | Menor: autorização exigida para hospedaje com responsável não genitor e canal oficial de reporte de risco (ICBF/polícia/MinCIT) | Contagem + responsável; desacompanhado escala; sem anexo padrão | Fluxo ganha formulário/destinatário oficiais nomeados |
| G-05b-8 | Código de conduta Ley 1336/Res. 3840: quem assina quando a vivienda turística é unidade em PH — prestador, copropiedad ou ambos? | Dever do prestador; sistema apoia registro/reporte | Onboarding do anfitrião ganha aceite/treinamento rastreável |
| G-05b-9 | Documento vencido (passaporte/PPT/CE) pode sustentar cadastro/check-in? E screenshot de cédula digital como anexo? | Aceitar com alerta e nível de evidência honesto; humano decide | Regra de vencimento vira validação parametrizada |
| G-05b-10 | Prazos exatos Ley 1581 (consulta/reclamo) e canal SIC; supressão vs. obrigação TRA/SIRE já reportada | 10+5 e 15+8 dias hábeis parametrizados (§5.3) | Prazos viram piso legal com alerta |
| G-05b-11 | Foto do documento contendo RH/sexo/assinatura: guardar imagem plena é proporcional, ou exige redação prévia obrigatória? | Cofre + retenção curta + derivada mascarada; OCR lista branca | Redação automática vira etapa de ingestão e original nem é guardado |
| G-05b-12 | Incidente de segurança no cofre: deveres e prazos de notificação à SIC e aos titulares | Log + plano de incidente do encarregado; notificação pelo responsável | Runbook com prazos/destinatários oficiais parametrizados |

## Fontes oficiais CO citadas

- [F1] Registraduría Nacional — Cédula de ciudadanía (amarela com
  hologramas, policarbonato/digital, código de barras com informação
  biográfica e biométrica): https://www.registraduria.gov.co/Cedula-de-ciudadania.html
- [F2] Registraduría Nacional — Glosario de identificación (cédula dos
  maiores de 18; *contraseña* não é documento de identificação):
  https://www.registraduria.gov.co/-Glosario-de-identificacion-.html
- [F3] Cancillería — Pasaportes (perguntas frequentes):
  https://www.cancilleria.gov.co/help/faq/passports
- [F4] Cancillería — Decreto 1514/2012 (passaporte é documento de viagem
  que identifica colombianos no exterior; zona de leitura mecânica):
  https://www.cancilleria.gov.co/normograma/compilacion/docs/decreto_1514_2012.htm
- [F5] Migración Colombia — Registro SIRE (obrigação de quem aloja/
  hospeda estrangeiros; pede passaporte ou cédula de extranjería):
  https://www.migracioncolombia.gov.co/tramites-y-servicios/aplicativos/registro-sire
- [F6] Migración Colombia — Permiso por Protección Temporal, PPT
  (documento de identificação no ETPV, Decreto 216/2021):
  https://www.migracioncolombia.gov.co/tramites-y-servicios/tramites-de-regularizacion/ppt
- [F7] Registraduría Nacional — Portafolio de servicios (registro civil
  com NUIP; tarjeta de identidad aos 7, renovação 14–17):
  https://www.registraduria.gov.co/IMG/pdf/portafolio_de_servicio_01.pdf
- [F8] MinCIT — Tarjeta de Registro de Alojamiento, TRA (prestador
  registra hóspede principal e acompanhantes; prova do contrato de
  hospedaje, Ley 2068/2020 art. 22):
  https://www.mincit.gov.co/getattachment/servicio-ciudadano/miercoles-de-capacitacion/consulte-memorias/2023/marzo/15-03-2023-implementacion-tarjeta-de-registro-de-a/tarjeta-de-registro-de-alojamiento-150323.pdf.aspx
- [F9] SIC — Proteção especial de dados de crianças e adolescentes
  (Ley 1581 art. 7): https://www.sic.gov.co/content/%C2%BFlos-datos-personales-de-los-ni%C3%B1os-ni%C3%B1as-y-adolescentes-tienen-alguna-protecci%C3%B3n-especial
- [F10] SUIN-Juriscol — Ley 1581 de 2012 (dados sensíveis arts. 5–6,
  direitos, consulta e reclamo): https://www.suin-juriscol.gov.co/viewDocument.asp?ruta=Leyes/1684507%20
- [F11] SIC — idem [F9] (interesse superior, autorização do representante
  legal, menor ouvido conforme maturidade).
- [F12] ICBF — Violencia sexual / marco normativo (Ley 679/2001, Ley
  1336/2009 contra exploração sexual de menores em turismo):
  https://www.icbf.gov.co/programas-y-estrategias/proteccion/violencia-sexual

## Números crus

18 campos de cadastro (14 do 04b + 4 do anexo) · 9 tipos de documento
aceitos (7 primários de adulto, tarjeta de identidad e registro civil só
conferência visual por padrão) + 5 apoios não primários · 4 níveis de
evidência · OCR com lista branca de 5 campos e 3 proibições de extração
(biometria, código de barras, dado sensível da imagem) · matriz campo ×
parte: 12 campos × 10 papéis · retenção em 11 categorias (imagem
check-out+90d, OCR bruto ≤7d, número anonimizado ≤12m, log 12m, backup
35d) · 14 itens "nunca pedir" · matriz de **16 partes** (+1 fronteira
nomeada), cada linha com permissão/tela/teste · 3 entidades novas + 1
estendida · **32 testes DOC-T** somados a EXC-T/OCU-T · 12 proibições do
04b reconciliadas (1 reformulada com controles, 11 intactas) · gate
jurídico com 12 perguntas · 12 fontes oficiais CO citadas · 0 documento
físico retido, 0 selfie, 0 facial, 0 contas para hóspede, 0 sanções
automáticas.
