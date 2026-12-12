# GestiaPH — Funcionários e diaristas dos residentes · 02 Cadastro pelo residente + controle na portería

**Diretriz do Julio (2026-12-12):** módulo de controle de funcionários e
diaristas **dos residentes** (empregada doméstica, niñera, cuidador,
motorista, jardineiro, diarista de limpeza, profissional recorrente da
unidade), integrado à ocupação e à portería.
**Frente B — System Designer C + FDE C**, sob a Lume (centro).
**Base (não duplicada):** cadastro em camadas do inquilino temporário
[05a](../ocupacao/05a-formulario-regras.md) (essencial <2 min,
gate, link de autopreenchimento) ·
[05b](../ocupacao/05b-documento-privacidade-matriz.md) (documento
anexado em cofre cifrado, OCR lista branca, mascaramento, retenção Ley
1581) · [05c](../ocupacao/05c-simplicidade-spec-delta.md) (níveis
de completude, reuso sem duplicar dado sensível, offline) ·
[04a](../ocupacao/04a-fluxo-ponta-a-ponta.md) (QR/PIN offline,
M74/Baileys com opt-in — decisão D6) ·
[04d](../ocupacao/04d-controle-chaves.md) (custódia de chaves,
PIN rotativo, devolução) · check-points (QR padrão, NFC vale, leitura
**só pelo app da plataforma**).
**Idioma:** documento em pt-BR; **produto em es-CO** — rótulos, ajudas,
erros e templates abaixo já estão em espanhol colombiano.
**Natureza:** desenho/documentação pronto para desenvolvimento, não
implementação nem assessoria jurídica. **0 sanções automáticas**: o
sistema registra, sinaliza e prepara; humano decide.

---

## 0. Tese em uma página

1. **Quem cadastra é o residente empregador; quem consente é o
   trabalhador; quem decide a entrada é a regra, não o porteiro.** O
   vínculo é `trabajador_unidad` (fora de ramo F2 da ocupação): pessoa
   nomeada, unidade nomeada, função, dias e horários. Sem vínculo ativo,
   não há credencial; sem credencial, a portería não improvisa (§5, X-01).
2. **O condomínio vê o necessário para identificar e autorizar — e nada
   da vida laboral.** Salário, contrato, avaliações, faltas, pontuação e
   motivo de demissão são do residente (e das frentes laborais do módulo,
   quando existirem): **não são campos deste cadastro**, não aparecem na
   portería, não viram score compartilhado nem lista de bloqueio entre
   unidades ou conjuntos.
3. **Simples porém completo = camadas com gate visível** (padrão 05a/05c):
   essencial em <2 min emite a credencial; completa é opcional sem
   fricção e nunca trava quem já pode entrar. Opcional vazio não é
   incompleto; condicional declarado ("sí trae vehículo") exige o detalhe
   (placa).
4. **Trabalhador sem smartphone, sem email e sem conta entra igual.**
   PIN pessoal memorizável, QR impresso em cartão ou tag NFC emitida —
   validação offline no app da portería. Conta de produto é do residente;
   o trabalhador tem link de finalidade única para completar os próprios
   dados e contestar registro (§1.5, §3.7).
5. **Frequência é fato de portería, não folha de pagamento.** Entrada e
   saída registradas geram relatório simples para o residente conferir
   (dias, horas de presença) e para o trabalhador contestar se estiver
   errado. O sistema não calcula salário, hora extra nem desconto, e diz
   isso na tela (§3.4).
6. **Suspender é imediato e sair é sempre permitido.** O residente pausa
   ou encerra o acesso na hora (PIN/QR/NFC revogados, chave em checklist
   de devolução); quem está dentro nunca fica trancado — a saída se
   registra sempre, mesmo com vínculo suspenso (§3.6).

---

## 1. Cadastro pelo residente em camadas

### 1.1 Arquitetura das camadas

| Camada | Nome no produto (es-CO) | Para quê | Orçamento |
|---|---|---|---|
| **0 · Contexto herdado** | — (cabeçalho) | Unidade do residente (pré-selecionada se única), quem cadastra e em que qualidade (propietario/arrendatario ocupante), política de acesso da copropiedad em 1 linha | 0 campos · 0–1 toque |
| **1 · Essencial** | `¿Quién viene a trabajar a tu unidad?` | Identificar a pessoa (nome + documento com foto/OCR), função, dias e horários, vigência | **<2 min** · 9 campos (§1.3) |
| **2 · Completa** | `Detalles (opcional)` | Contato, emergência, veículo, chave/PIN, agência, zonas, acompanhante, observações — acordeões que só abrem quando aplicáveis | +15–30 s por condicional · 12 campos (§1.4) |
| **3 · Revisão e gate** | `Revisión` | Checklist de completude, prévia fiel do que a portería verá, declaração do residente, emissão da credencial | 1 tela · 2 toques |

Regras de UX herdadas do 05a/05c, sem reabrir: uma tela por camada com
salvamento automático (`borrador`); `Guardar y completar después` sempre
visível; nenhum campo sem dizer por quê (a coluna "Por quê" vira microcopy
es-CO); erro inline específico e recuperável; procedência por campo
(`declarado_residente` · `declarado_trabajador` via link ·
`presencial_porteria`); alvos ≥44 px, chips e steppers em vez de teclado
onde der; colar texto aceito (o residente copia de conversa/agência).

Níveis de completude (régua do gate, padrão 05c):

| Nível | O que tem | O que pode |
|---|---|---|
| `borrador` | Qualquer subconjunto | Salvar, retomar, enviar link ao trabalhador |
| `esencial_completa` | 9 campos essenciais + consentimento registrado ou declarado com ratificação pendente (§1.5) | **Emitir QR/PIN/tag**, aparecer na portería nos dias/horários |
| `provisional` | Essencial sem foto legível ou sem ratificação, com motivo, prazo e dono (§5, X-02) | Entrar com conferência visual reforçada na primeira entrada; credencial emite por decisão registrada do residente |
| `completa` | Essencial + condicionais declarados resolvidos | Tudo; relatório e avisos completos |

**Regra-mãe:** sem `esencial_completa` (ou `provisional` fundamentado),
não nasce QR, PIN nem chave. A única entrada sem gate é emergência de
vida (socorro entra, cadastro depois) e o registro presencial assistido
(X-01), que completa o cadastro antes da chave — muda o lugar do gate,
não o pula.

### 1.2 Fluxo passo a passo

Entrada: `Mi unidad → Personas que trabajan en mi unidad → Agregar
persona`. Quem cadastra: ocupante responsável da unidade (proprietário
residente, inquilino longo prazo, familiar/comodatario responsável) —
limites proprietário × inquilino em X-05. Agência não cadastra sozinha
(X-06); portería só registro assistido (X-01).

| Passo | Tela es-CO | O que acontece | Toques/campos |
|---|---|---|---|
| 0 | (cabeçalho) | Unidade pré-selecionada; *"Portería verá solo nombre, documento parcial, función, días y horarios"* | 0–1 |
| 1 | `¿Quién viene…?` | Nome; foto do documento (captura assistida, OCR propõe tipo/número, residente confirma); função em chips | 2 campos + 1 foto + 1 chip |
| 2 | (mesma tela) | Dias (chips `L M X J V S D` + `Por llamado`), horário de entrada/saída (steppers, tolerância padrão da política), desde quando (hoje) | 3–5 toques |
| 3 | `Detalles (opcional)` | Acordeões fechados; toggles veículo/agência/acompanhante abrem só o detalhe | 0 no caminho mínimo |
| 4 | `Revisión` | Checklist ✓/falta nomeada (*"Falta la foto del documento"*), prévia da tela da portería, declaração: *"Confirmo que esta persona trabaja para mi unidad en los días y horarios indicados y que le informé este registro"* | 2 toques |
| 5 | `Acceso listo` | Credencial emitida: PIN para entregar pessoalmente, QR para imprimir/mostrar, ou tag para retirar na portería; botão `Enviar enlace para que complete sus datos` | 1 toque |

Orçamento medido como no 05c (telemetria de sessão sem dado pessoal, meta
p95): essencial manual **60–100 s**; com link do trabalhador, residente
gasta **~45 s** (nome + dias/horários + compartilhar link) e o trabalhador
completa documento/foto no aparelho dele ou na portería assistida.

### 1.3 Camada essencial — 9 campos

Legenda: `O` obrigatório · `C` condicional · `Op` opcional. **Vê:**
`RES` residente empregador · `TRA` o próprio trabalhador · `AGE` agência
(só o vínculo dela) · `POR` portería (leitura mínima) · `ADM`
administrador · `CON` consejo (só agregado) · `VEC` vizinhos (nada).

| # | Campo (es-CO) | Obrig. | Por quê | Validação | Preenche | Vê |
|---|---|---|---|---|---|---|
| E-01 | `Unidad` | O | Amarra vínculo, credencial e chave à unidade certa | Só unidades onde quem cadastra é ocupante responsável vigente; pré-selecionada se única | Sistema (confirma) | RES·TRA·AGE·POR·ADM |
| E-02 | `Nombre completo` | O | Identificação na portería; quem a credencial nomeia | 2–80 caracteres; alerta (não bloqueio) se 1 palavra; OCR propõe, humano confirma | RES ou TRA (link) | RES·TRA·AGE·POR·ADM |
| E-03 | `Tipo de documento` (chips: `Cédula de ciudadanía · Cédula de extranjería · Pasaporte · PPT · Otro`) | O | Conferência proporcional; estrangeiro não precisa de cédula local | Catálogo fechado do 05b §2.2 (7 tipos primários de adulto) | OCR propõe, RES/TRA confirma | RES·TRA·POR (só tipo)·ADM |
| E-04 | `Número de documento` | O | Distinguir homônimo; casar a mesma pessoa em várias unidades sem expor (§1.6) | Formato flexível por tipo (05b); sem checksum inventado; duplicado ativo na mesma unidade = erro nomeado | OCR propõe, RES/TRA confirma | Cofre; RES mascarado; **POR últimos 3 dígitos**; ADM com finalidade + log |
| E-05 | `Foto del documento` (anexo no cofre) | O (exceção X-02) | Evidência do cadastro completo; OCR preenche E-02..E-04 sem digitar | Captura assistida com detecção de borrão/brilho no aparelho; JPG/PNG/HEIC/PDF 1 pág.; EXIF removido; OCR lista branca (nome, tipo, número, vencimento) — resto descartado, código de barras da cédula **nunca** decodificado (biometria, 05b) | TRA (link) preferencial; RES com declaração + ratificação | Cofre: ADM com finalidade + log; RES miniatura mascarada; **POR nunca vê a foto** |
| E-06 | `Función` (chips: `Empleada doméstica · Niñera · Cuidador/a · Conductor · Jardinero · Cocinero/a · Aseo por días · Profesor/a particular · Paseador de mascotas · Otro`) | O | Portería sabe a que vem; relatório e zonas derivam da função; rótulo genérico protege a intimidade da unidade (cuidador não expõe diagnóstico de quem é cuidado) | Catálogo fechado + `Otro` com texto curto ≤40; função não é cargo laboral nem gera direitos/deveres no sistema | RES | RES·TRA·AGE·POR·ADM |
| E-07 | `Días de ingreso` (chips semanais ou `Por llamado`) | O | É a autorização recorrente: fora do dia, é exceção com decisão do residente (§3.5), não critério do porteiro | ≥1 dia ou `por_llamado` (cada vinda é autorizada avulsa); feriado segue o dia da semana salvo ajuste avulso | RES | RES·TRA·AGE·POR·ADM |
| E-08 | `Horario habitual` (entrada–saída + tolerância) | O | Janela da credencial e do aviso de chegada; tolerância padrão da política (ex.: 60 min antes/depois), ajustável pelo residente | Saída > entrada; janela dentro do horário de portería da copropiedad ou exceção registrada; fuso `America/Bogota` | RES | RES·TRA·AGE·POR·ADM |
| E-09 | `Desde cuándo` (+ `Hasta cuándo` opcional) | O (início) · Op (fim) | Vigência do vínculo: credencial nasce e morre com ela; fim conhecido (contrato por temporada, cobertura de férias) expira sozinho | Início ≥ hoje − tolerância de cadastro retroativo curto; fim > início; sem fim = até pausar/encerrar | RES | RES·TRA·AGE·POR (vigência)·ADM |

### 1.4 Camada completa — 12 campos, sem fricção

| # | Campo (es-CO) | Obrig. | Por quê | Validação | Preenche | Vê |
|---|---|---|---|---|---|---|
| C-01 | `Teléfono del trabajador` + `Autoriza avisos por WhatsApp/correo` (opt-in separado) + canal preferido | Op (C para aviso direto) | Avisar mudança de horário/credencial sem depender do residente; ter o número ≠ poder escrever (M74/Baileys D6) | E.164, +57 pré-preenchido; opt-in por finalidade, revogável respondendo `SALIR` | TRA (link) preferencial | M74·RES·ADM; nunca diretório, nunca POR como contato pessoal |
| C-02 | `Correo del trabajador` | Op | Alternativa de aviso/link sem WhatsApp | Sintaxe; mesmo opt-in de C-01 | TRA/RES | Idem C-01 |
| C-03 | `Contacto de emergencia` (nome + telefone + relação) | Op | Acidente na unidade/portería: quem avisar quando o trabalhador não pode responder | Telefone E.164; relação texto curto | TRA (link) | ADM·POR **só na emergência** (acesso registrado); RES vê que existe |
| C-04 | `¿Trae vehículo?` → `Placa` + `Tipo` (`Carro · Moto · Bicicleta · Otro`) | C (declarou veículo) | Parqueadero é serviço condicionado; placa é o mínimo para a vaga | Placa CO ou livre normalizada; sem placa, veículo não entra — a pessoa entra a pé | RES/TRA | POR·ADM·RES |
| C-05 | `Modo de acceso` (`PIN personal` padrão · `QR en tarjeta` · `Tag NFC` · `Sin credencial: portería anuncia`) + `¿Tiene llave de la unidad?` | O com padrão (1 toque para trocar) | Trabalhador sem smartphone precisa de PIN; quem só entra com residente presente não precisa de credencial própria; chave física é custódia 04d, não informalidade | PIN gerado pelo sistema (nunca dígitos do documento/data), guardado só hash; chave declarada vira item de inventário ligado ao vínculo | RES decide, TRA recebe | RES·TRA·POR (modo, nunca o PIN)·ADM |
| C-06 | `¿Viene por agencia o empresa?` → nome + contato da agência | C (declarou agência) | Substituição e responsabilidade têm dono (X-06); residente sabe a quem cobrar a troca | Nome ≤80; contato válido; NIT/documento da empresa fora deste cadastro (é cadastro de fornecedor, se houver) | RES/AGE confirma | RES·AGE·ADM (POR vê só "por agencia" se política pedir) |
| C-07 | `¿Puede ingresar si no estás en casa?` | O com padrão `Sí, en su horario` | É a decisão que a portería executa quando o residente não atende: sem isso, cada chegada vira telefonema | `Sí` exige credencial própria (C-05 ≠ anunciar); `No` = portería anuncia e aguarda autorização avulsa | RES | RES·POR·ADM |
| C-08 | `Zonas comunes permitidas` (padrão: ninguna; chips parqueadero/zonas conforme política) | Op | Credencial carrega escopo; trabalhador não ganha zona comum por omissão nem perde a que o residente autorizou | Só zonas que a política da copropiedad permite delegar a trabalhador de unidade | RES | RES·TRA·POR·ADM |
| C-09 | `¿Lo acompaña alguien habitualmente?` → nome + documento do acompanhante | C (declarou acompanhante) | Acompanhante recorrente (ajudante, filho adulto que ajuda) é pessoa nomeada, não "mais um" invisível; acompanhante avulso é autorização §3.5 | Acompanhante adulto com E-02..E-04 próprios e consentimento dele; menor acompanhante segue X-03, sem documento | RES + acompanhante (link) | RES·POR (nome/últimos 3)·ADM |
| C-10 | `Apoyo para su llegada` (chips funcionais + detalhe curto) | Op, voluntário | Portería prepara a chegada (mobilidade, leitura assistida do PIN); nunca negar acesso por isso | Categorias funcionais, **sem diagnóstico**; dado sensível, retenção curta (§1.5) | TRA (link) | POR (só o apoio operacional)·RES·ADM |
| C-11 | `Notas para portería` (≤280 caracteres) | Op | "Entra por la puerta de servicio", "trae herramientas": operação do turno | Aviso inline: *"No incluyas salario, salud ni documentos"* | RES | POR·ADM·RES |
| C-12 | `Notas privadas` (≤500 caracteres) | Op | Memória do residente (combinados da casa) sem expor à portería | Mesmo aviso de C-11; nota privada não é avaliação laboral estruturada nem alimenta score | RES | **Só RES** (ADM só em caso com finalidade) |

**Fora do formulário, deliberadamente** (fronteira de negócio +
minimização): salário/valor da diária, forma de pagamento, contrato,
afiliação a saúde/pensão/ARL, avaliações, faltas e pontuação, antecedentes,
estado civil, endereço de residência do trabalhador, selfie/biometria.
Esses dados, quando a plataforma os tratar, vivem nas frentes laborais do
módulo com consentimento e visibilidade próprios — **nunca** neste
cadastro de acesso, e a portería não os vê em nenhuma hipótese. Campo novo
só entra por esta tabela (finalidade, validação, quem vê, retenção).

### 1.5 Consentimento do trabalhador e privacidade (Ley 1581)

Responsáveis por finalidade (minuta para o gate jurídico, padrão 05b):
o **residente empregador** decide a relação laboral e o cadastro da sua
unidade; a **copropiedad** decide acesso/segurança da portería; a
**agência**, quando houver, é responsável pelos dados que ela coleta do
seu pessoal; a **GestiaPH** é encarregada (cofre, RLS regra C, expurgo).
Coleta, em ordem de preferência:

1. **Trabalhador pelo link seguro** (sem conta, token de uso limitado,
   expira em 7 dias ou na primeira entrada + 2h): ele envia a foto do
   documento, confirma os dados do OCR, aceita o aviso e escolhe opt-ins.
2. **Residente em nome do trabalhador**, declarando que tem autorização
   dele: consentimento fica `declarado_por_residente` e é **ratificado**
   pelo trabalhador no link ou na primeira entrada presencial registrada.
   Sem ratificação em 30 dias, o anexo cai para retenção curta e o padrão
   repetido do residente vira sinal de processo (esclarecimento primeiro,
   nunca multa automática).
3. **Registro presencial assistido** na portería (X-01): coleta mínima com
   o trabalhador presente e confirmação do residente no ato.

Consentimento por **escopos separados** — aceite de um não arrasta os
outros: (a) registro de acesso na portería (nome, documento, função,
dias/horários, entradas/saídas); (b) avisos por WhatsApp/correo (opt-in
M74); (c) reuso da identidade para outra unidade do mesmo conjunto
(§1.6); (d) foto do documento no cofre. Recusa da foto não vira negação
automática de entrada: cai no `provisional` com conferência visual e
decisão humana registrada (X-02/X-07) — a relação laboral é do residente,
mas a plataforma não transforma recusa de dado em sanção.

Texto de autorização es-CO (produto, versão registrada):

> **Autorización de tratamiento de datos — Registro de ingreso**
>
> [Nombre de la copropiedad] y el residente de la unidad que lo registró
> le piden autorización previa, expresa e informada (Ley 1581 de 2012)
> para tratar: su nombre, tipo y número de documento, la imagen de su
> documento, su función, los días y horarios de ingreso y el registro de
> sus entradas y salidas.
>
> **Para qué:** verificar su identidad en portería, autorizar su ingreso
> a la unidad indicada, avisar al residente de su llegada y atender
> emergencias. No se registrarán su salario ni su contrato, y sus datos
> no se entregarán a vecinos ni a otros residentes.
>
> **Quién los ve:** portería ve su nombre, la unidad, su función, su
> horario y solo los últimos 3 dígitos de su documento; nunca la foto de
> su documento. La imagen se guarda cifrada y solo la abre la
> administración para verificar el registro o atender un caso, dejando
> constancia de cada acceso.
>
> **Sus derechos:** conocer, actualizar, rectificar y suprimir sus datos,
> pedir prueba de esta autorización, consultar su registro de entradas y
> reclamar ante la Superintendencia de Industria y Comercio. Para
> ejercerlos acérquese a la administración o use el enlace que le
> compartieron. No necesita crear una cuenta.
>
> ☐ Autorizo el tratamiento descrito para mi registro de ingreso.
> ☐ (Opcional) Autorizo avisos por WhatsApp/correo sobre mi acceso.
>
> *Nadie debe retener su documento físico en portería. Si se lo piden,
> repórtelo a la administración.*

**Mascaramento e retenção** (padrões configuráveis dentro do gate
jurídico; expurgo é job auditado com relatório):

| Categoria | Quem vê | Retenção padrão |
|---|---|---|
| Foto do documento (cofre) | ADM com finalidade + log; RES miniatura mascarada; POR nunca | Vínculo ativo + **90 dias** após encerrar; revisão anual enquanto ativo |
| Número completo | Cofre; RES mascarado; POR últimos 3 | Anonimizar **12 meses** após encerrar |
| Entradas/saídas (frequência) | RES da unidade; TRA os próprios; ADM em caso; POR turno atual | Vínculo + **12 meses**, depois agregado sem pessoa |
| Contato/emergência/placa/notas | Conforme §1.3/§1.4 | Encerrar + **30 dias** |
| Apoio à chegada (C-10) | POR operacional, RES, ADM | Encerrar + 30 dias; suprimível a pedido imediato |
| PIN/QR/tag | Hash; ninguém vê o PIN | Revogado na pausa/encerramento; hash expurga com o vínculo |
| Prova de consentimento | ADM, TRA | Vida do tratamento + 12 meses |
| Log de acesso ao cofre | ADM, TRA (os acessos ao documento dele) | 12 meses |
| Cache offline da portería | App do turno | Janela de 72h; sem foto, sem número completo |

Legal hold suspende o expurgo **daquele** registro, com motivo, dono e
revisão. Direitos do titular (acesso, correção, supressão, prova) pelo
link ou pela administração, sem conta e sem exigir mais documento para
apagar documento; prazos Ley 1581 parametrizados com alerta (consulta
10+5, reclamo 15+8 dias hábeis, padrão 05b).

### 1.6 Mesma pessoa em várias unidades, sem vazar entre residentes

Diarista que atende 3 unidades do conjunto é **uma identidade, três
vínculos** — e nenhum residente descobre os outros:

- A identidade reutilizável vive uma vez no cofre como referência cifrada
  com índice cego `HMAC(tenant + tipo + número)` (padrão 05c §3.2). Cada
  vínculo `trabajador_unidad` aponta para a referência; nenhum vínculo
  guarda documento completo em claro.
- **Reuso só com consentimento do trabalhador** (escopo (c) do §1.5) e só
  dentro do mesmo conjunto. Ao cadastrar, o residente **não busca** por
  nome/documento em base alheia: digita/fotografa como sempre; se o índice
  cego casar com identidade existente com consentimento de reuso, o
  sistema pré-preenche mascarado (*"Ya existe un registro con este
  documento. Confirma los últimos 3 dígitos"*) sem dizer de qual unidade,
  função ou horário. Sem consentimento de reuso, cadastra-se do zero e as
  referências não se ligam visivelmente.
- **Entre conjuntos (tenants) não há reuso nem busca**: outro conjunto,
  outro cadastro, outro consentimento. Cross-tenant é zero linhas (RLS
  regra C).
- **Portería vê o vínculo da vez, não o mapa de empregos.** Na entrada, a
  tela mostra a unidade de destino daquele ingresso (o trabalhador declara
  ou a credencial sugere os vínculos de hoje, e ele escolhe); a lista de
  "todas as unidades onde trabalha" não é tela da portería nem do
  administrador em rotina — só em caso fundamentado, com log.
- Horários conflitantes entre vínculos (mesma pessoa, duas unidades, mesmo
  horário) geram aviso **ao trabalhador** pelo link e a cada residente só
  sobre o próprio vínculo ("revisa el horario acordado"), sem revelar a
  outra unidade. Quem resolve é o trabalhador com cada residente.
- Encerrar um vínculo não toca os outros; revogar o consentimento de
  reuso bloqueia reusos futuros na hora e não apaga vínculos ativos.

### 1.7 Link para o próprio trabalhador completar os dados

Mesmo desenho do link do hóspede (05c §3.3), adaptado: página pública de
finalidade única, **0 contas**, token aleatório guardado só como hash,
escopo = 1 vínculo, uso limitado (completar + 3 reaberturas para corrigir),
revogável/reemissível pelo residente (reemitir mata o anterior), URL sem
dado pessoal, `noindex`, resposta genérica para token inválido com
rate-limit. O link mostra unidade (sem endereço interno além do
necessário), função, dias/horários cadastrados e pede o que falta **dele**:
foto do documento, confirmação do OCR, contato/opt-in, emergência, apoio
à chegada. Não mostra salário, notas do residente, outros vínculos nem
outras unidades. Entrega pelo canal do residente (share sheet) é o padrão;
envio pela plataforma via Baileys só com opt-in do trabalhador para essa
finalidade. Idioma es-CO com seletor `Español · English · Português`.
Funciona em navegador modesto e conexão ruim; quem não tem smartphone
completa presencialmente na portería assistida ou simplesmente não usa o
link — o cadastro essencial do residente já basta para entrar.

---

## 2. Quem vê o quê e estados do vínculo

### 2.1 Matriz campo × parte (leitura é permissão, não sugestão de tela)

Onde diz "não", a API/RLS devolve campo ausente — não nulo mascarado.

| Campo/grupo | Trabalhador | Residente empregador | Agência | Portería | Administrador | Consejo | Vizinhos |
|---|---|---|---|---|---|---|---|
| Nome, função, dias/horários, unidade | próprio | sua unidade | vínculo dela | sim | sim | agregado | não |
| Tipo de documento | próprio | sim | não | tipo | sim | não | não |
| Número completo | próprio | mascarado | não | últimos 3 | com finalidade + log | não | não |
| Foto do documento | próprio | miniatura mascarada | não | **nunca** | cofre + log | não | não |
| Telefone/correo/opt-in | próprio | se autorizado | contato dela | não | sim | não | não |
| Emergência | próprio | existe (sim/não) | não | só na emergência | sim | não | não |
| Placa do veículo | próprio | sim | não | sim | sim | não | não |
| Modo de acesso / tem chave | próprio | sim | não | sim (sem PIN) | sim | não | não |
| Entradas/saídas e frequência | próprios | sua unidade | só presença do dia, se contrato disser | turno atual | em caso/relatório | agregado | não |
| Notas para portería | vê | sim | não | sim | sim | não | não |
| Notas privadas | não | **só ele** | não | não | só em caso | não | não |
| Salário/contrato/avaliação | — | fora deste cadastro | fora | **não existe aqui** | não | não | não |
| Outros vínculos da pessoa | próprios | **não** | não | vínculo da vez | só em caso + log | não | não |

### 2.2 Estados do vínculo

`borrador` → `pendiente_datos` → `activo` ⇄ `pausado` → `terminado`
(+ `provisional` como marca de completude sobre `activo`, §1.1).
Pausar e terminar são ações do residente com efeito imediato (§3.6);
vencimento da vigência (E-09) termina sozinho com aviso prévio ao
residente (renovar é 1 toque, com reconfirmação de dias/horários).
Nenhum estado é apagado: história é append-only, correção é retificação
auditada com valor anterior mascarado preservado no evento.

---

## 3. Controle na portería: entrada, saída e frequência

### 3.1 Credencial: QR/PIN/tag, offline, sem email, sem smartphone

| Aspecto | `PIN personal` (padrão) | `QR en tarjeta` | `Tag NFC` |
|---|---|---|---|
| Para quem | Quem não tem smartphone ou prefere memorizar | Quem prefere cartão impresso (residente imprime ou portería entrega) | Uso frequente, mãos ocupadas (luvas, compras, criança no colo) |
| Conteúdo | 6 dígitos gerados pelo sistema, nunca documento/data/unidade; só hash guardado | Payload mínimo assinado: id da credencial, unidade, janela. **Sem nome nem documento no QR** | Id opaco da tag; leitura só pelo app da plataforma |
| Validação | App da portería, offline com lista de hashes da janela (72h); rate-limit e bloqueio temporário por tentativas erradas | Assinatura verificável offline (chave pública em cache) | App da portería, offline idem PIN |
| Entrega | Residente entrega pessoalmente; plataforma nunca envia PIN por WhatsApp/email | Residente ou portería, com registro de entrega | Portería entrega com registro; devolução no encerramento |
| Revogação | Pausa/encerramento do residente: imediata online; offline na próxima sincronização — risco declarado, mitigado por cache curto e aviso à portería em urgência (§3.6) | Idem | Idem + tag bloqueada não reativa para outra pessoa sem reemissão registrada |

Credencial é **da pessoa no vínculo**: diarista de 3 unidades tem uma
credencial por vínculo ou uma só que resolve o vínculo do dia (§1.6) —
nunca PIN compartilhado entre trabalhadores da mesma unidade, nunca o PIN
do residente emprestado. PIN esquecido: residente reemite no app ou
portería aciona o residente para autorizar a entrada do dia e registrar a
reemissão (X-08). PIN compartilhado detectado (uso em dois lugares/horários
impossíveis) vira aviso ao residente, não acusação ao trabalhador.

### 3.2 Entrada (quem confirma o quê)

1. Trabalhador se apresenta e usa PIN/QR/tag — ou diz o nome e a unidade
   se o modo for "portería anuncia" (C-05). App valida offline e mostra
   ao porteiro: nome, unidade, função, *"autorizado hoy hasta las
   {hora}"*, últimos 3 dígitos, placa se houver veículo, notas de
   portería. Nada além disso.
2. Porteiro confere identidade de forma proporcional (olhar o documento
   físico só em divergência ou primeira entrada `provisional`; **nunca
   reter, nunca fotografar** — copy fixa na tela: *"Verifique y devuelva
   el documento de inmediato. No retenga documentos ni tome fotos con su
   celular"*).
3. Dentro do dia/horário (com tolerância): porteiro confirma `ingreso`
   em 1 toque. Esse toque é o fato probatório, dispara o aviso ao
   residente (§3.3) e abre a presença do dia.
4. Fora do dia/horário ou sem cadastro: §3.5 / X-01 — registra a chegada,
   aciona o residente, trabalhador aguarda em área segura e digna (não na
   rua, não exposto). Portería não nega por conta própria quem o residente
   autorizou, nem autoriza quem o residente não autorizou.

### 3.3 Saída e aviso ao residente

Saída registra-se igual (PIN/QR/tag ou confirmação do porteiro na
passagem), fechando a presença. **Sair nunca é bloqueado**: vínculo
pausado, horário estourado, chave pendente ou ocorrência aberta não
impedem registrar a saída de quem está dentro.

Avisos ao residente (app sempre; WhatsApp Baileys e email conforme opt-in
dele por finalidade, M74/D6 — número da administradora, ritmo
conservador, fallback app/email, `SALIR` revoga): ingresso, saída,
chegada fora do horário pedindo decisão, ausência esperada (opcional),
chave não devolvida, ocorrência. Residente escolhe o nível: cada evento,
só exceções, ou resumo do dia — padrão recomendado: **só exceções +
resumo**, para o aviso não virar ruído que ele silencia. Templates em §4.
Trabalhador só recebe aviso direto com opt-in dele (C-01); sem opt-in,
tudo vai pelo residente.

### 3.4 Frequência e horas para o residente conferir (sem virar folha)

- Relatório simples por semana/mês, na tela do vínculo: dias com
  presença, hora de entrada e saída registradas, total de **horas de
  presença na copropiedad** por dia e no período, dias esperados sem
  registro e registros fora do horário — marcados em linguagem neutra
  (*"sin registro de salida"*, *"ingreso fuera del horario habitual"*),
  nunca como falta, atraso punível ou desconto.
- Exportação PDF/CSV só do residente, só da sua unidade, com a nota fixa
  es-CO: *"Este reporte muestra entradas y salidas registradas en
  portería. No es una liquidación de nómina ni prueba por sí solo las
  horas trabajadas dentro de la unidad."*
- O trabalhador vê e baixa o **próprio** registro pelo link ou pela
  administração (§1.5) — frequência que só um lado vê vira instrumento de
  pressão; aqui os dois lados veem o mesmo fato.
- Esquecimento de registrar saída não inventa hora: o dia fecha como
  `sin_salida_registrada`, residente/trabalhador podem declarar a hora
  aproximada como retificação marcada `declarada`, distinta do fato de
  portería. O sistema não completa lacuna com o horário habitual.
- Ausência em dia esperado: só gera aviso se o residente ativar
  (*"Avísame si no llega"* com hora limite); ausência não gera falta,
  desconto nem aviso à agência por padrão.

### 3.5 Dia extra, acompanhante, substituto e chegada fora do horário

| Situação | Como se autoriza | Efeito |
|---|---|---|
| **Dia extra / horário estendido** | Residente pré-autoriza no app (data + janela, 1 toque a partir do vínculo) ou aprova na hora pelo aviso com ação (§4, N-FUN-03) | Autorização avulsa com validade única; não altera dias/horários habituais salvo o residente tocar `Actualizar horario habitual` |
| **Acompanhante avulso** (ajudante de um dia) | Residente nomeia (nome + documento) antes ou aprova na chegada; acompanhante entra vinculado ao trabalhador/responsável nomeado | Credencial efêmera do dia ou entrada anunciada; sem chave própria; menor acompanhante segue X-03 |
| **Substituto** (trabalhador falta, vem outro) | Residente cadastra o substituto como vínculo próprio (essencial <2 min, pode ser `por_llamado`) ou agência propõe e residente aprova (X-06) | **Nunca** o substituto usa PIN/QR/chave do titular; credencial é da pessoa |
| **Chegada fora do horário/dia não autorizado** | Tela da portería em âmbar: *"Fuera del horario autorizado. Contactando al residente…"*; residente decide: `Autorizar hoy` · `Autorizar y actualizar horario` · `No autorizar hoy` | Sem resposta no prazo da política: não entra na unidade, aguarda em área segura ou retorna, com registro neutro do fato; residente inalcançável recorrente vira sinal de processo, não punição ao trabalhador (X-09) |
| **Chegada muito cedo** (antes da tolerância) | Idem fora de horário; residente pode definir espera em zona comum se a política permitir | Credencial não vale antes da janela por insistência na portería |

Toda autorização avulsa grava quem autorizou, quando, para quem e até
quando — autorização verbal ao porteiro sem registro não existe; se o
residente autorizar por citofonía/telefone, o porteiro registra
`autorizacion_telefonica` com hora e o residente confirma depois no app.

### 3.6 Suspensão e encerramento na hora; chave e PIN

- **`Pausar acceso`** (férias, viagem, pausa combinada): credencial
  revoga na hora, dias/horários ficam guardados, retomar é 1 toque com
  reconfirmação. **`Terminar vínculo`**: revoga credencial, encerra
  vigência, abre checklist de devolução e dispara expurgos programados
  (§1.5). Motivo é categoria fechada opcional (`fin_de_contrato ·
  cambio_de_horario · pausa · otro`) — sem texto obrigatório que vire
  exposição do trabalhador, e **motivo nunca aparece para portería,
  agência ou outro residente**.
- Urgência com portería offline: além da revogação no sistema, o app
  mostra o telefone da portería e o texto para ligar; a revogação vale na
  sincronização e o uso offline pós-revogação vira ocorrência para humano
  — risco declarado, nunca promessa de revogação instantânea offline.
- **Chave física** segue o 04d: item de inventário ligado ao vínculo,
  entrega/devolução como evento com quem/quando. No encerramento:
  `Llave devuelta` (portería ou residente confirma) fecha; `Llave no
  devuelta` abre pendência com lembretes ao residente (N-FUN-07) e a
  decisão de trocar a fechadura é do residente, com custo conforme a
  relação dele com o trabalhador/agência — a plataforma não cobra, não
  desconta e não retém documento/bagagem de ninguém. PIN/QR/tag morrem no
  ato mesmo com chave física pendente: quem ficou com a chave não volta a
  passar pela portería com credencial viva.
- Trabalhador dentro da unidade no momento da pausa/encerramento: saída
  registra-se normalmente (§3.3); portería não o aborda como invasor por
  decisão que ele pode nem conhecer — o aviso a ele é do residente (ou
  template N-FUN-10 se houver opt-in).

### 3.7 Ocorrência e contestação (portería não sanciona)

- **Ocorrência** é fato registrado com tipo fechado (`llegada_fuera_de_horario`,
  `sin_registro_de_salida`, `llave_no_devuelta`, `dano_zona_comun`,
  `ruido`, `objeto_olvidado`, `trato_inadecuado`, `otro`), evidência
  proporcional, quem registrou e desfecho humano. Ocorrência de
  convivencia segue o processo existente (M25) com defesa; ocorrência
  interna da unidade é do residente.
- **Trabalhador contesta registro errado** (hora trocada, entrada que não
  foi ele, saída não registrada): pelo link, na administração ou pedindo
  à portería que abra o pedido em nome dele (papel numerado transcrito se
  não houver sistema). Dono: administrador (N1) com o residente ouvido;
  correção é retificação append-only — o fato original não se apaga,
  marca-se o corrigido e os dois lados veem o desfecho (N-FUN-08).
- **Residente contesta ocorrência** que o impute (dano, ruído, chave):
  N1 administrador, N2 consejo/comité quando couber; enquanto contestada,
  nenhuma cobrança nem bloqueio de acesso do trabalhador nasce dela.
- **Portería registra e escala; não sanciona, não cobra, não retém
  documento, não expõe.** Instrução contrária à credencial/regra o
  porteiro contesta pelo supervisor — o desenho tira o julgamento do
  turno para proteger trabalhador e porteiro.
- Sem score de pessoa, sem lista de bloqueio compartilhada entre unidades
  ou conjuntos, sem histórico visível a futuro residente empregador:
  ocorrência encerrada não persegue o trabalhador para o próximo vínculo.

---

## 4. Templates de notificação (11, es-CO; transporte M74/Baileys opt-in)

Regras herdadas do 04a §6: opt-in por parte e finalidade, número da
administradora, fallback app/email, sem pedir senha/documento/pagamento
por mensagem, nenhum template carrega documento completo nem PIN.
Operacional envia no fato a quem deu opt-in; cobrança não usa estes
templates (Ley 2300). Variáveis entre `{{ }}`.

**N-FUN-01 · Ingreso registrado (residente)**
> {{copropiedad}}: {{nombre}} ({{funcion}}) ingresó a tu unidad {{unidad}} hoy a las {{hora}}. Salida habitual: {{hora_salida}}. Ver registro: {{enlace}}

**N-FUN-02 · Salida registrada (residente)**
> {{copropiedad}}: {{nombre}} salió de tu unidad {{unidad}} hoy a las {{hora}}. Presencia registrada hoy: {{horas}}. Este reporte es de portería, no una liquidación de nómina. Ver detalle: {{enlace}}

**N-FUN-03 · Llegada fuera de horario / día no autorizado — pede decisão (residente)**
> {{copropiedad}}: {{nombre}} llegó hoy a las {{hora}}, fuera del horario autorizado para tu unidad {{unidad}} ({{dias_horario}}). Está esperando en portería. Autorizar hoy: {{enlace_autorizar}} · No autorizar: {{enlace_negar}}. Si no respondes en {{plazo}} minutos, no ingresará a la unidad y quedará registrado el hecho, sin sanción automática.

**N-FUN-04 · No llegó (residente, só se ativou o aviso)**
> {{copropiedad}}: {{nombre}} aún no registra ingreso a tu unidad {{unidad}} (esperado hoy desde las {{hora}}). Si acordaron otro horario, actualízalo aquí: {{enlace}}. Este aviso es solo para ti; no se envió a la agencia ni genera falta automática.

**N-FUN-05 · Autorização avulsa registrada (residente + portería no app)**
> {{copropiedad}}: quedó autorizada la entrada de {{nombre}} a tu unidad {{unidad}} el {{fecha}} de {{hora_inicio}} a {{hora_fin}} ({{tipo: dia_extra/acompanante/sustituto}}). La credencial vale solo en esa ventana. Cancelar: {{enlace}}

**N-FUN-06 · Acesso pausado/encerrado (residente, confirmação)**
> {{copropiedad}}: el acceso de {{nombre}} a tu unidad {{unidad}} quedó {{pausado/terminado}} desde las {{hora}}. Su PIN/QR ya no vale en portería. {{llave_pendiente_o_ninguna}} Reactivar o ver historial: {{enlace}}

**N-FUN-07 · Chave não devolvida (residente)**
> {{copropiedad}}: sigue pendiente la devolución de la llave de tu unidad {{unidad}} registrada a nombre de {{nombre}}. La credencial de portería ya está revocada. Cuando la recibas, márcala aquí: {{enlace}}. Si decides cambiar la cerradura, regístralo para cerrar la pendencia. Ningún cobro es automático.

**N-FUN-08 · Ocorrência / contestação (parte afetada)**
> {{copropiedad}}: se registró una novedad relacionada con la unidad {{unidad}} el {{fecha_hora}}: {{tipo_novedad}}. Puedes verla, responder o contestarla aquí: {{enlace}}. La administración hará seguimiento con debido proceso; ninguna sanción ni cobro es automático.

**N-FUN-09 · Link para completar dados (trabalhador, só com opt-in dele; senão o residente compartilha)**
> Hola {{nombre}}: el residente de la unidad {{unidad}} en {{copropiedad}} te registró para ingresar como {{funcion}} ({{dias_horario}}). Completa o corrige tus datos aquí: {{enlace}}. Vence el {{fecha}}. No necesitas crear cuenta ni entregar tu documento físico en portería.

**N-FUN-10 · Mudança de horário/acesso (trabalhador, só com opt-in)**
> Hola {{nombre}}: tu horario autorizado de ingreso a la unidad {{unidad}} en {{copropiedad}} cambió a {{dias_horario}} desde el {{fecha}}. {{credencial_nueva_o_misma}} Si no estás de acuerdo o el dato es incorrecto, repórtalo aquí: {{enlace}}.

**N-FUN-11 · Substituição por agência (residente aprova)**
> {{copropiedad}}: {{agencia}} propone que {{nombre_sustituto}} reemplace a {{nombre_titular}} en tu unidad {{unidad}} el {{fecha}} ({{horario}}). El sustituto tendrá credencial propia; nunca usará la del titular. Aprobar: {{enlace_aprobar}} · Rechazar: {{enlace_rechazar}}

---

## 5. Exceções com dono humano (14)

Exceção é registro com tipo, **dono nomeado** (pessoa, não "a
administração" genérica), prazo e desfecho. Portería executa e registra;
quem decide exceção nunca é o porteiro sozinho nem o software.

| # | Exceção | Regra desenhada | Dono humano |
|---|---|---|---|
| X-01 | **Trabalhador sem cadastro chega à portería** | Registro presencial assistido: portería coleta o mínimo (nome, documento visual, função, unidade), sistema aciona o residente (prazo padrão 15 min); residente confirma e completa essencial ⇒ credencial emite na hora. Sem confirmação: aguarda em área segura, sem entrar na unidade e sem chave. Reincidência do mesmo residente vira sinal de processo (esclarecimento primeiro) | Residente confirma; administrador decide se ninguém confirma |
| X-02 | **Documento vencido, ilegível ou ausente** | Vencido (PPT/passaporte/CE) aceita com alerta e nível de evidência honesto; ilegível pede nova foto com orientação, sem acusar falsidade; sem documento consigo, residente confirma identidade e assume `identidad_declarada`. Vínculo nasce `provisional` com prazo de regularização (padrão 7 dias) e conferência visual reforçada na primeira entrada | Residente assume; administrador é avisado e decide o caso sem confirmação |
| X-03 | **Menor acompanhando** (filho do trabalhador, criança sob cuidado) | Menor entra como contagem sob adulto responsável nomeado, sem documento próprio nem foto (padrão 05b §6); nome opcional pelo responsável. Menor desacompanhado não entra para a unidade sem autorização do residente e decisão do administrador; indício de risco aciona protocolo de proteção/autoridade. Se quem vem trabalhar parece menor de idade, não se cadastra como adulto: escala ao administrador e ao gate jurídico/laboral antes de qualquer credencial | Residente autoriza a presença; administrador decide desacompanhado/risco |
| X-04 | **Troca de residente da unidade** (venda, fim de arrendamento, mudança) | **Vínculo não herda**: credenciais de trabalhadores do ocupante anterior pausam no handover da unidade e só reativam se o novo ocupante cadastrar/confirmar cada pessoa como vínculo dele, com consentimento do trabalhador para o novo registro. Chaves em custódia seguem o handover 04d; frequência passada não é visível ao novo ocupante | Administrador executa o handover; novo residente decide quem cadastra |
| X-05 | **Proprietário × inquilino cadastrando** | Quem cadastra é o **ocupante responsável** da unidade (proprietário residente ou inquilino longo prazo): trabalhador de quem mora. Proprietário não residente não cadastra nem vê frequência de trabalhador do inquilino; se o proprietário contrata diarista para unidade arrendada (ex.: limpeza entre contratos), cadastra como vínculo dele com ciência do ocupante e janela combinada — sem acesso silencioso à moradia alheia. Divergência é caso humano, sem bloquear trabalhador já autorizado sem decisão registrada | Ocupante cadastra; administrador arbitra divergência |
| X-06 | **Agência troca a pessoa enviada** | Agência propõe substituto identificado (nome + documento); residente aprova (N-FUN-11) antes da entrada; substituto ganha credencial própria e o titular mantém a dele. Troca permanente = vínculo novo + encerramento do anterior pelo residente. Agência nunca cadastra, aprova a própria troca nem vê frequência além do combinado | Residente aprova; agência responde pela pessoa enviada |
| X-07 | **Trabalhador recusa foto/consentimento** | Sem foto: `provisional` com conferência visual (X-02). Sem consentimento de registro de acesso: não há credencial recorrente — entrada só anunciada avulsa com autorização do residente a cada vez, registrada. Recusa de opt-in de avisos/reuso não afeta o acesso. Nenhuma recusa gera score, bloqueio em outra unidade ou aviso a outro residente | Residente decide a relação; administrador registra o caminho alternativo |
| X-08 | **Sem smartphone, PIN esquecido ou compartilhado** | PIN é o caminho padrão sem aparelho (§3.1). Esquecido: residente reemite ou autoriza a entrada do dia e registra reemissão; portería nunca "lembra" PIN a ninguém (só hash existe). Compartilhado detectado: aviso ao residente e reemissão; quem usou PIN alheio é fato a esclarecer, não sanção automática | Residente reemite; administrador esclarece uso indevido |
| X-09 | **Residente inalcançável fora do horário** | §3.5: aguarda em área segura até o prazo da política; sem autorização, não entra na unidade, registro neutro, aviso posterior ao residente. Emergência dentro da unidade (criança, idoso, vazamento) segue protocolo de emergência/chave lacrada 04d, não autorização de trabalho | Administrador/supervisor de turno decide emergência; residente responde pelo padrão |
| X-10 | **Sistema offline / QR danificado / tag perdida** | PIN e QR validam offline; tag perdida bloqueia e reemite. Sem sistema: minuta em papel numerada transcrita depois (`origen=papel_transcrito`), trabalhador autorizado não é barrado porque a GestiaPH caiu | Portería opera o fallback; administrador é dono da fila de conflitos |
| X-11 | **Emergência médica / trabalhador dentro e acesso suspenso** | Vida primeiro: socorro entra sem cadastro, registro mínimo depois, sem diagnóstico. Suspensão com pessoa dentro: saída sempre registrada e permitida (§3.6); ninguém é retirado pela portería por decisão de app | Portería/socorro no ato; administrador no pós-evento |
| X-12 | **Chave não devolvida / PIN vazado** | §3.6: credencial morre na hora, pendência de chave com lembretes, troca de fechadura é decisão e custo do residente (repetição contra trabalhador/agência é relação dele, com processo). PIN vazado: reemissão imediata e revisão de usos no período | Residente decide troca; administrador acompanha a pendência |
| X-13 | **Identidade duplicada, homônimo ou conflito de horário entre unidades** | Índice cego casa duplicidade sem expor (§1.6); fusão de referências só com decisão registrada e consentimento do trabalhador. Conflito de horário avisa trabalhador e cada residente só do próprio vínculo | Administrador funde/esclarece; trabalhador resolve horários |
| X-14 | **Ordem de autoridade / medida de proteção** | Cumpre-se e registra-se: quem ordenou, referência, acessos revogados/entregues, notificação ao residente salvo proibição da ordem. Endereço/horário novo de pessoa protegida não vaza para a parte afastada; entrega de dados é pontual e registrada, nunca base ampla | Administrador cumpre; autoridade decide fora do sistema |

---

## 6. Matriz de todas as partes (9) — cada linha vira permissão, tela ou teste

Princípio do Julio: nenhuma parte é externa ao desenho. Destino =
permissão (`PF-*`), tela (`TF-*`, §7) ou teste (`FUN-T*`, §7).

| # | Parte | Interesses | Direitos | Deveres | Vê · Decide · Paga · Contesta | Destino |
|---|---|---|---|---|---|---|
| 1 | **Residente empregador** (proprietário ou inquilino ocupante) | Quem trabalha na sua casa entra sem burocracia e só quando autorizado; saber que chegou/saiu | Cadastrar/pausar/encerrar na hora, autorizar dia extra, ver frequência da sua unidade, contestar ocorrência | Cadastrar quem vem, manter dias/horários verdadeiros, informar o trabalhador do registro, responder pelo seu trabalhador perante a copropiedad | Vê sua unidade (documento mascarado) · Decide vínculo, horário, chave, suspensão · Paga o trabalhador/agência fora da plataforma e a troca de fechadura que decidir · Contesta ocorrência, gate e registro | PF-01 · TF-RES-01..04 · FUN-T01/T13 |
| 2 | **Trabalhador / diarista** | Entrar com dignidade, sem smartphone nem documento retido; registro de horas que também o protege | Consentir por escopos, ver/corrigir o próprio registro e frequência, não ter salário/contrato expostos, sair sempre, direitos Ley 1581 | Identificar-se, usar só a própria credencial, respeitar horário/zonas, devolver chave/tag | Vê os próprios dados e registros · Decide consentimento/opt-in/reuso · Paga nada à copropiedad (perda de chave só com processo, via residente) · Contesta registro errado, dado excessivo, bloqueio | PF-02 · link sem conta TF-TRA-01 · FUN-T02/T14 |
| 3 | **Agência / empresa** | Enviar pessoal com processo único, substituir sem atrito | Propor substituto identificado, saber presença do dia se o contrato disser | Identificar quem envia, não trocar pessoa sem aprovação, responder pelo enviado | Vê só vínculos dela · Decide quem propõe · Paga/recebe fora da plataforma · Contesta imputação sem evidência | PF-03 · TF-AGE-01 · FUN-T03 |
| 4 | **Portería / vigilância** (+ empresa como encarregada) | Turno seguro, decisão em segundos, não ser juíza nem cobradora | Ver o mínimo para decidir, escalar dúvida, socorrer sem cadastro | Conferir e devolver documento, registrar entrada/saída e chave, não fotografar/reter/cobrar/sancionar | Vê nome/unidade/função/horário/últimos 3 · Decide entrada pela credencial/regra · Paga nada · Contesta instrução contrária à regra | PF-04 · TF-POR-01..02 · FUN-T04 |
| 5 | **Administrador** (+ administradora multi-conjunto no seu escopo) | Fila clara de exceções, evidência para decidir, conjunto seguro | Abrir cofre com finalidade, decidir N1, executar handover sem herdar vínculo | Sigilo, prazos Ley 1581, expurgo, segregação (não aprovar o próprio ato), isolamento entre tenants | Vê vínculos/exceções/casos do conjunto · Decide exceção e contestação N1 · Paga nada da unidade · Contesta via consejo | PF-05 · TF-CON-01..02 · FUN-T05 |
| 6 | **Consejo** (em agregado) | Convivência e segurança sem virar portería | Propor política de acesso, decidir N2, ver agregados (vínculos ativos, exceções, ocorrências por tipo) | Devido processo, não expor nomes nem frequência de unidade | Vê agregado; nome só em caso N2 · Decide política/tolerâncias via assembleia · Paga nada · Contesta como residente na sua unidade | PF-06 · TF-GOB-01 · FUN-T06 |
| 7 | **Vizinhos** | Sossego e regra igual, sem vigilância mútua | PQRS com fato, saber a política vigente | Relatar fato, não assediar trabalhador nem vizinho | Vê política/agregado, nunca quem trabalha para quem · Decide via assembleia · Paga sua cuota · Contesta omissão | PF-07 · TF-RES-05 · FUN-T07 |
| 8 | **Plataforma GestiaPH** | Produto íntegro, não virar parte da relação laboral | Operar SaaS, suporte auditado, agregado anonimizado | Cofre/cifra/RLS regra C, Ley 1581 como encarregada, 0 sanção automática, expurgo | Vê metadado/agregado; tenant só em support session · Decide produto, nunca caso · Paga infra · Contesta via contrato | PF-08 · TF-PLA-01 · FUN-T08 |
| 9 | **Autoridade** (policía, juiz, SIC, inspeção laboral) | Norma cumprida, proteção de pessoas | Requerer pelo canal legal, ordenar medida | Devido processo, pedido proporcional | Vê só o requerido, com entrega registrada · Decide fora do sistema · Paga nada · — | PF-09 · TF-CON-03 · FUN-T09 |

Fronteiras nomeadas: **agência não é empregadora perante a portería**
(quem autoriza a entrada é o residente); **frequência não é folha**
(§3.4); **trabalhador não é residente** (sem voto, sem cuota, sem zona
comum por omissão — e sem deveres de residente).

---

## 7. Spec mínima derivada, telas e testes

**Entidades (delta sobre ocupação M79/04d; RLS regra C `TO gestiaph_app`,
`coproperty_id` obrigatório, FK composta):** reusa `occupancy_bond`
(`trabajador_unidad`), cofre de documento e `guest_identity_ref` do 05c
generalizada para identidade reutilizável com consentimento,
`access_credential` (PIN hash/QR/tag), `key_item`/`key_loan` do 04d,
M74 notificações, M34 audit. Novas/estendidas: `unit_worker_schedule`
(dias, janela, tolerância, vigência), `unit_worker_authorization`
(avulsa: dia extra/acompanante/substituto, quem autorizou, validade),
`unit_worker_access_event` (append-only: ingreso/salida, origem
online/offline/papel, retificação ligada), `unit_worker_occurrence`
(tipo, evidência, contestação N1/N2), `worker_completion_link` (token
hash, escopo, expiração), `worker_consent_record` (escopos, versão,
ratificação). Invariantes: credencial só nasce de vínculo
`esencial_completa`/`provisional` fundamentado; PIN nunca em claro nem
igual a dígitos do documento; saída nunca bloqueada por estado do vínculo;
frequência de uma unidade invisível a outro residente (policy por escopo
de unidade, não só tenant); documento completo ausente de API de
portería/vizinho/agência; expurgo sem relatório não commita.

**Telas (14 superfícies):** residente app+web — TF-RES-01 pessoas da minha unidade
(lista, estado, pausar/encerrar) · TF-RES-02 cadastro em camadas +
prévia da portería · TF-RES-03 frequência e relatório · TF-RES-04
autorizações avulsas e ocorrências · TF-RES-05 política de acesso
(leitura); trabalhador — TF-TRA-01 link de dados/registro próprio (0
contas); agência — TF-AGE-01 vínculos e proposta de substituto;
portería — TF-POR-01 entrada/saída de hoje (busca, PIN/QR/tag, fora de
horário) · TF-POR-02 registro assistido e chave; administrador —
TF-CON-01 fila de exceções/contestações · TF-CON-02 handover de unidade
e cofre com finalidade · TF-CON-03 entregas a autoridade; consejo —
TF-GOB-01 agregado e política; plataforma — TF-PLA-01 adoção agregada/
support. (TF-RES-05 e TF-GOB-01 podem ser abas de telas existentes;
contagem de superfícies novas: 12.)

**Testes FUN-T01..T24:** residente cadastra só na unidade onde é ocupante
(T01); trabalhador pelo link só toca o próprio vínculo e vê a própria
frequência (T02); agência propõe substituto mas não aprova nem cadastra
(T03); portería vê últimos 3 dígitos e nunca foto/número completo, online
e offline (T04); administrador abre cofre só com finalidade + log e
executa handover sem herdar vínculo (T05); consejo só agregado (T06);
vizinho sem nome/frequência alheia (T07); support sem escopo não lê cofre
(T08); entrega a autoridade pontual e registrada (T09); essencial <2 min
emite PIN/QR e `borrador` não emite credencial nem chave (T10); OCR
propõe e humano confirma, sem gravar RH/nascimento nem decodificar código
de barras (T11); mesma pessoa em 2 unidades: nenhum residente descobre o
outro, reuso só com consentimento, cross-tenant zero linhas (T12);
pausar/encerrar revoga PIN/QR/tag na hora e chave vira checklist (T13);
trabalhador contesta registro e correção é retificação append-only
visível aos dois lados (T14); fora de horário pede decisão ao residente e
sem resposta não entra nem sanciona (T15); dia extra/acompanhante/
substituto com credencial própria e validade única (T16); saída registra
mesmo com vínculo pausado/encerrado (T17); frequência exportada só pelo
residente da unidade, com nota de não-folha, e sem saída não inventa hora
(T18); sem cadastro na portería: assistido com confirmação, sem
confirmação não entra (T19); documento vencido/ilegível vira `provisional`
com prazo, sem negação automática (T20); menor acompanhante é contagem +
responsável, sem documento (T21); proprietário não residente não vê
trabalhador do inquilino (T22); notificação WhatsApp só com opt-in
(Baileys), sem opt-in cai para app/email e fica registrada (T23); expurgo
de foto/contato/frequência nos prazos, com legal hold só daquele registro
(T24).

**Gate jurídico CO (antes de ativar, com recomendação aplicada):**
base Ley 1581 do registro de acesso quando o trabalhador recusa
consentimento (recomendação: caminho anunciado avulso, X-07); retenções
do §1.5 vs. prescrição de reclamações laborais (frequência guardada pelo
residente empregador, não pela copropiedad, se o prazo longo for exigido);
idade mínima e condições de trabalho doméstico de menor (X-03 escala,
nunca cadastra como adulto); responsabilidade da copropiedad/agência
quando a agência é a empregadora formal; validade da minuta digital de
portería como registro. Nenhuma pergunta trava o desenho; todas travam
prometer conformidade.

---

## Números crus

```
Campos essenciais            9  (E-01..E-09, <2 min, emite credencial)
Campos completos            12  (C-01..C-12, opcionais/condicionais)
Campos totais               21  · fora do formulário: salário, contrato,
                               avaliação, antecedentes, selfie/biometria
Níveis de completude         4  (borrador · esencial_completa ·
                               provisional · completa)
Templates es-CO             11  (N-FUN-01..11, M74/Baileys opt-in)
Exceções com dono humano    14  (X-01..X-14)
Partes na matriz             9  (cada linha → permissão/tela/teste)
Matriz campo × parte        13 linhas × 7 papéis
Retenção                     8 categorias (foto vínculo+90d, número
                               anonimizado 12m, frequência vínculo+12m)
Telas                       14 superfícies (12 novas; trabalhador 0 contas)
Testes                      24  (FUN-T01..T24)
Sanções automáticas          0  · documento físico retido 0 · score de
                               pessoa 0 · lista de bloqueio 0
```

**Assinatura:** System Designer C + FDE C — frente B (cadastro pelo
residente + controle na portería), sob coordenação da Lume.
