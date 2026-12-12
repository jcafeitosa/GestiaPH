# GestiaPH — Fluxo Airbnb autorizado · 04b Exceções, privacidade e matriz de partes

> **Auditoria B (2026-12-12):** PR-02 abaixo foi reformulada como PR-02' pelo anexo 05b (documento de adulto só pelo cofre do cadastro; selfie/foto pela portería seguem proibidos). Ler PR-02 sempre com o 05b.

**Ordem do Julio (2026-12-12 14:40 -05):** o condomínio autoriza Airbnb,
proprietários cadastram inquilinos temporários e o sistema notifica
check-in/check-out. Esta é a **parte 2/3**: exceções completas com fluxo e
dono, privacidade do hóspede e matriz de todas as partes do ecossistema.
**Base:** [relatório de ocupação e vínculos](README.md)
e anexos [02 · Catálogo e legal CO](02-catalogo-situacoes-legal-co.md) ·
[03 · Desenho, matriz e spec](03-desenho-matriz-spec.md) — dois ramos
(Proprietários × Inquilinos), <30 dias = vivienda turística, regulamento
(RPH) como fonte da autorização, RNT/TRA/SIRE do prestador, Ley 1581/2012
(dados) e Ley 2300/2023 (cobrança), **agente sinaliza, humano decide,
0 sanções automáticas**. Princípios permanentes: matriz de todas as partes;
nenhuma lacuna só nomeada — cada exceção abaixo tem gatilho, regra, fluxo,
dono, notificação, dinheiro, dado, contestação e teste. É
desenho/documentação pronto para codar, não implementação nem assessoria
jurídica; o que depende de confirmação legal está no gate do §6 com
recomendação e ponto de variação nomeado.

## 0. Pressupostos e invariantes (valem para todas as exceções)

**Pressuposto de entrada:** este documento trata só do fluxo **autorizado** —
`occupancy_policy.short_stay_mode ∈ {permitida_con_autorizacion,
permitida_con_registro}` com `legal_basis_ref` (cláusula do RPH registrado),
anfitrião com faculdade (proprietário, ou inquilino/gestor com autorização
expressa) e RNT vigente do prestador (anexo 02 §6, anexo 03 §2.7). Estadia
<30 dias é vivienda turística (Ley 2068/2020); ≥30 dias destinados a moradia
é Ley 820 — a extensão que cruza a linha muda de natureza (E05/E13), o canal
(Airbnb, Booking, direta) não muda nada. Locação **não** autorizada não é
exceção deste fluxo: é sinalização `occupancy_flag` do anexo 03 §2.8, sem
credencial de hóspede e sem vigilância abusiva.

**Invariantes — nenhuma exceção pode violá-los:**

1. **0 sanção automática.** Multa, bloqueio de anfitrião, cobrança de dano ou
   taxa e suspensão de vínculo são faixa C de autonomia (anexo 03 §2.10):
   humano com papel decide e assina, com devido processo (Ley 675 arts.
   59–62) e contestação N1/N2. O agente prepara dossiê e minuta; nunca fecha.
2. **Portería não é juíza.** Decide entrada pela credencial e pelo registro;
   não julga contrato, mora, RNT nem parentesco. Dúvida escala para
   anfitrião/administrador — nunca vira retenção de documento, revista,
   cobrança em dinheiro ou exposição pública do hóspede.
3. **Ninguém é despejado pelo software.** Credencial expirada ≠ expulsão:
   não se troca fechadura com pertences dentro, não se corta serviço
   essencial, não se barra morador/hóspede já autorizado por mora de
   terceiro. Saída forçada só por ordem de autoridade competente.
4. **Hóspede de boa-fé não paga a conta alheia.** Cuota, mora e multa são da
   unidade/proprietário/anfitrião conforme responsabilidade; o hóspede
   responde pelo dano que ele mesmo causar, com processo — nunca por débito
   automático nem por retenção de bem/documento.
5. **Dado mínimo por finalidade** (§2): o que a portería precisa para abrir a
   porta é menos do que o prestador precisa para TRA/SIRE, que é menos do
   que um caso de dano precisa. Finalidades não se misturam.
6. **Tudo vira evento append-only** (`bond_event`/`access_event`/
   `stay_exception_event`, anexo 03 §4.3): ator, hora local
   (America/Bogota), motivo e evidência. Exceção resolvida "no verbal" sem
   registro é defeito de desenho, não atalho.
7. **Notificação respeita opt-in e canal** (M74): hóspede sem conta recebe
   pelo canal do anfitrião; cobrança ao devedor respeita Ley 2300 (canal e
   horário); emergência de vida ignora opt-in (E14).

**Modelo mínimo da exceção** (detalhe no §4): toda exceção abre um registro
`stay_exception` ligado à estadia/vínculo `huesped_temporal` (I7), com tipo
E01–E15, estado (`abierta → esperando_anfitrion → resuelta_porteria |
escalada_admin → caso_m25 | cerrada | en_contestacion`), dono atual,
prazo de resposta configurável por copropiedad e desfecho registrado.
Fechar exceção é ato humano ou vencimento reversível verificável (no-show,
expiração de credencial); nunca "resolvida" por silêncio do sistema.

## 1. Exceções completas (15), com fluxo e dono

Leitura de cada item: **Gatilho** · **Regra** · **Fluxo** (passos numerados)
· **Dono** (quem responde pelo desfecho; quem decide quando há conflito) ·
**Dinheiro** · **Contesta** · **Teste** (`EXC-T*`, §4.4). Tempos citados são
padrões configuráveis por copropiedad, não promessa legal.

### E01 · Hóspede não cadastrado chega à portería

- **Gatilho:** pessoa se apresenta dizendo ter reserva numa unidade; não há
  vínculo `huesped_temporal`, credencial nem nome na lista do dia
  (T-POR-02).
- **Regra:** ausência de cadastro é falha de processo do anfitrião, não
  infração do hóspede. Entrada sem nenhum registro, também não: portería
  sem minuta é o problema que o M79 existe para fechar. O caminho é
  **registro presencial assistido**, não barrar-e-mandar-embora nem
  deixar-pasar.
- **Fluxo:** (1) Portería pede nome + unidade + nome do anfitrião e confere
  documento **visual** (sem reter, sem fotografar — PR-01/PR-02), anotando
  só últimos 3 dígitos. (2) Sistema busca reserva/vínculo por unidade e
  dispara confirmação ao anfitrião/gestor (M74 opt-in; sem opt-in, citofonía
  M15/telefone cadastrado do responsável 24h) com prazo padrão de 15 min.
  (3a) Anfitrião confirma → cria vínculo I7 presencial (`origin=porteria`),
  valida capacidade/teto da política vigente e emite credencial da janela;
  check-in registrado como `checkin_presencial_sin_registro_previo`, que
  conta para o padrão de qualidade do anfitrião (sinal, não multa).
  (3b) Anfitrião nega ou não responde no prazo → hóspede aguarda em área
  comum segura (não na rua, não dentro da unidade), portería oferece
  contato direto com o anfitrião/canal de reserva e registra a espera;
  segunda tentativa de contato + aviso ao administrador de turno.
  (3c) Ninguém confirma e não há evidência de reserva → não entra na
  unidade; desfecho registrado com motivo legível para o hóspede
  ("sin autorización registrada de la unidad"), sem acusação de fraude.
  (4) Reincidência do mesmo anfitrião (padrão configurável, ex.: 3 em 30
  dias) gera `occupancy_flag` de processo para o administrador pedir
  esclarecimento — primeiro passo é sempre esclarecimento (anexo 03 §2.8).
- **Dono:** portería executa 1–3; **anfitrião/gestor é dono da confirmação**;
  administrador decide o caso 3c contestado e a reincidência.
- **Dinheiro:** nenhum na portería. Taxa de uso, se a política aprovada a
  prevê, nasce no lançamento da unidade como nas estadias normais.
- **Contesta:** hóspede via anfitrião/administrador (bloqueio indevido);
  anfitrião contesta o flag de reincidência em N1.
- **Teste:** EXC-T01 (confirma e entra com registro), EXC-T02 (sem
  confirmação não entra, sem retenção de documento e com espera registrada).

### E02 · Chegada fora de hora / madrugada

- **Gatilho:** check-in fora do horário de check-in da política
  (`occupancy_policy`), voo atrasado, chegada 02:00 com credencial válida
  ou a emitir.
- **Regra:** horário de check-in regula **operação** (ruído, uso de
  elevador de carga, recepção assistida), não pode virar barreira
  desproporcional a uma estadia já autorizada — hóspede autorizado não
  dorme na rua porque o avião atrasou. A janela da credencial já nasce com
  tolerância configurável (anexo 03 §2.6: ex. −2h/+4h); madrugada dentro da
  tolerância é fluxo normal silencioso, não exceção disciplinar.
- **Fluxo:** (1) Credencial válida → entrada registrada, notificação ao
  anfitrião em modo silencioso (sem acordar vizinho nem exigir presença do
  anfitrião), regras de silêncio exibidas na validação. (2) Fora da
  tolerância mas com reserva confirmada para aquela noite → portería
  confirma com anfitrião/responsável 24h (E01 passo 2) e estende a janela
  como evento; recusa só com motivo registrado do anfitrião, nunca da
  portería por conta própria. (3) Sem reserva para a noite (chegou um dia
  antes) → é pedido de extensão antecipada (E05 ao contrário): anfitrião
  decide; sem aceite, vale E01-3c com espera segura. (4) Ruído na chegada
  segue E08, não transforma horário em infração autônoma sem base no RPH.
- **Dono:** portería executa; anfitrião decide fora-da-tolerância;
  administrador é dono da política de horário (propor ao consejo).
- **Dinheiro:** taxa de check-in tardio só se previamente informada ao
  hóspede e com base na oferta/RPH; nunca cobrada em espécie na portería.
- **Contesta:** hóspede/anfitrião contra recusa sem motivo (N1).
- **Teste:** EXC-T03 (madrugada com credencial válida entra sem aprovação
  extra; fora da tolerância exige anfitrião, não porteiro).

### E03 · Acompanhantes não listados e menores

- **Gatilho:** reserva para 2, chegam 4; acompanhante adulto não nomeado;
  criança/adolescente não declarado; menor desacompanhado.
- **Regra:** capacidade tem duas camadas distintas — **teto de segurança/
  política** (`max_guests_per_night`, RPH) é limite duro de credencial;
  **lista de nomes** é registro, corrigível na hora. Menor não é
  acompanhante "extra" a punir: conta para capacidade e censo de
  emergência, sob um adulto responsável nomeado, sem documento próprio por
  padrão (anexo 03 §2.9). Menor desacompanhado em hospedaje exige
  autorização de pai/mãe/tutor (anexo 02 §6.3.4; Ley 679/2001 e Ley
  1336/2009 — prevenção de exploração sexual em turismo).
- **Fluxo:** (1) Portería conta pessoas e confere capacidade restante da
  estadia. (2) Dentro da capacidade → cadastro rápido dos adultos
  (nome + últimos dígitos), menor registrado como contagem + responsável;
  anfitrião notificado da divergência reserva×chegada. (3) Acima da
  capacidade → credencial excedente não emite; anfitrião escolhe: reduzir
  grupo, pedir exceção humana registrada ao administrador (só se o teto for
  de política, nunca se for de segurança/norma), ou realocar — portería não
  expulsa quem já está dentro, registra e escala (anexo 03 §2.7.3).
  (4) Menor sem adulto responsável identificado → não faz check-in sozinho;
  anfitrião e administrador acionados de imediato; havendo indício de
  risco/exploração, protocolo humano de proteção e autoridade competente
  (ICBF/polícia) — sistema registra fato e horário, **não** pontua suspeita
  nem acusa o adulto presente sem evidência. (5) Divergência repetida do
  mesmo anfitrião (anuncia 6, cadastra 2) vira flag de processo, como E01-4.
- **Dono:** portería conta e registra; **anfitrião é dono da lista e da
  capacidade ofertada**; administrador decide exceção de teto de política e
  o caso do menor desacompanhado.
- **Dinheiro:** hóspede extra só é cobrado pelo anfitrião conforme oferta
  previamente informada; a copropiedad não cobra por cabeça sem base no
  RPH/módulo válido.
- **Contesta:** anfitrião contesta contagem/teto (N1); responsável contesta
  dado do menor e pede supressão do que exceder o mínimo (§2.4).
- **Teste:** EXC-T04 (dentro da capacidade cadastra e entra), EXC-T05 (acima
  da capacidade não emite credencial excedente nem expulsa presente),
  EXC-T06 (menor desacompanhado escala sem check-in e sem score de suspeita).

### E04 · Veículo e mascota não declarados (ou declarados e sem vaga/regra)

- **Gatilho:** hóspede chega de carro sem placa cadastrada, pede vaga de
  visitante por várias noites, traz mascota não declarada, ou a unidade
  anunciou parqueadero/mascota que o RPH não permite naquela forma.
- **Regra:** veículo e mascota são **serviços condicionados**, não parte do
  direito de entrar na unidade: negar vaga não é negar a estadia. Placa é
  dado pessoal mínimo para a vaga; mascota segue RPH (áreas, guia,
  dejetos, ruído) sem discriminação por raça/tamanho além do que norma/RPH
  válido disser. **Animal de assistência não é mascota** e não entra na
  regra de mascota nem em taxa de mascota.
- **Fluxo:** (1) Veículo: portería registra placa + unidade + janela,
  aloca vaga de visitante se houver e se a política permite pernoite;
  sem vaga, orienta parqueadero externo e registra a orientação — nunca
  vende vaga nem guarda chave/documento do veículo. (2) Veículo que fica
  além do check-out ou bloqueia circulação: aviso ao anfitrião, depois
  administrador; remoção só por autoridade/rito do RPH, nunca por conta da
  portería. (3) Mascota declarada e permitida: registro simples (espécie/
  porte declarado), regras entregues; mascota não declarada: anfitrião
  confirma e assume, ou a mascota não pernoita — decisão do anfitrião com
  o hóspede, registrada; portería não apreende animal. (4) Dano/sujeira/
  ruído de mascota segue E08, com anfitrião respondendo perante a
  copropiedad e regresso ao hóspede.
- **Dono:** portería aloca/registra; anfitrião é dono do que anunciou;
  administrador decide conflito de vaga e regra de mascota.
- **Dinheiro:** vaga/mascota só cobradas se oferta ou RPH válido prevê e foi
  informado antes; limpeza extra por dano comprovado segue E08.
- **Contesta:** hóspede/anfitrião contra negativa de vaga/mascota com base
  em regra inexistente (a tela mostra a fonte da regra — `legal_basis_ref`).
- **Teste:** EXC-T07 (sem vaga entra a pé e a estadia não cai; animal de
  assistência não é tratado como mascota nem taxado).

### E05 · Extensão da estadia

- **Gatilho:** hóspede quer ficar mais noites; anfitrião aceita por canal
  externo e ninguém atualiza o sistema; extensão colide com próxima
  reserva ou com o teto de noites da unidade.
- **Regra:** extensão é **nova vigência da mesma estadia**, não favor da
  portería: revalida capacidade, teto de noites/mês-ano da política, RNT
  vigente e a linha dos 30 dias. Extensão que leva a estadia a ≥30 dias
  destinados a moradia muda a natureza (Ley 820): o sistema sinaliza e
  exige conversão assistida para vínculo de inquilino de longo prazo ou
  encerramento — nunca ensina fatiar 29+29 (S37 do anexo 02).
- **Fluxo:** (1) Anfitrião/gestor registra extensão antes do check-out
  original (app ou confirmação à portería, que lança `origin=porteria` com
  confirmação). (2) Sistema revalida tetos e conflito com próxima estadia
  da unidade: conflito não se resolve expulsando ninguém — anfitrião
  escolhe qual reserva honra e realoca a outra pelo canal. (3) Credencial
  é **reemitida/estendida como evento** (QR antigo pode ser rotacionado,
  E12), limpeza reagendada, notificações de novo check-out a portería/
  limpeza/anfitrião. (4) Extensão descoberta só no overstay segue E13 até
  ser regularizada aqui. (5) Cruzou 30 dias: flag de natureza para
  administrador + orientação neutra es-CO ("Esta estadía supera 30 días.
  Revise si corresponde a arrendamiento de vivienda o a vivienda
  turística."); credencial de hóspede não se renova indefinidamente como
  "turista eterno".
- **Dono:** anfitrião decide e registra; administrador decide exceção de
  teto e a conversão de natureza; portería só executa a credencial vigente.
- **Dinheiro:** noites extras são do contrato de hospedaje (canal/anfitrião);
  taxa de uso da copropiedad, se houver, recalcula pelas noites reais.
- **Contesta:** anfitrião contesta teto/contagem de noites (N1, efeito
  suspensivo sobre a taxa, anexo 03 §2.10).
- **Teste:** EXC-T08 (extensão revalida teto e reemite credencial), EXC-T09
  (extensão ≥30 dias sinaliza conversão, sem instrução de evasão).

### E06 · Saída antecipada

- **Gatilho:** hóspede sai antes do check-out contratado; deixa a unidade
  sem avisar; pede reembolso na portería.
- **Regra:** saída antecipada encerra **presença**, não decide reembolso —
  reembolso é do contrato de hospedaje/canal, fora da copropiedad. O que o
  sistema deve: fechar a estadia com hora real, revogar credencial,
  liberar limpeza e não contar noite não pernoitada para o teto.
- **Fluxo:** (1) Check-out registrado (hóspede, anfitrião ou portería ao
  confirmar saída com bagagem/entrega de chave). (2) Credencial revogada
  na hora (online) e limpeza notificada da antecipação. (3) Unidade pode
  receber nova estadia a partir do encerramento — sem sobreposição de
  vínculos I7 ativos. (4) Pertence esquecido: registro mínimo + aviso ao
  anfitrião; portería não abre a unidade para "conferir" sem anfitrião/
  administrador. (5) Dano percebido na limpeza segue E08, com foto do dano
  (não da vida do hóspede) e prazo para o hóspede se manifestar.
- **Dono:** anfitrião/gestor fecha a estadia; limpeza confirma estado da
  unidade; administrador só entra se houver dano/contestação.
- **Dinheiro:** noites não usadas não geram taxa de uso; reembolso e multa
  de cancelamento são do canal/anfitrião — portería nunca devolve nem cobra.
- **Contesta:** hóspede contesta dano imputado e contagem de noites.
- **Teste:** EXC-T10 (check-out antecipado revoga credencial, libera
  limpeza e não consome noite futura do teto).

### E07 · No-show (hóspede não aparece)

- **Gatilho:** janela de check-in passa, nenhum `access_event` de entrada,
  anfitrião não sabe se vem.
- **Regra:** no-show não é estadia: não consome noite do teto (anexo 03
  §2.6), não gera check-in fictício para TRA e não vira "hóspede" para
  efeito de ocupação. Também não se cancela por silêncio antes da janela
  combinada — voo atrasado é E02, não no-show.
- **Fluxo:** (1) Fim da janela + tolerância configurável → sistema pergunta
  ao anfitrião (vem ainda / cancela / reagenda). (2) Anfitrião cancela ou
  não responde no prazo da política → estadia `no_show`, credencial
  expirada/revogada, limpeza desmarcada ou convertida em revisão da
  unidade, portería sai do estado de espera. (3) Hóspede aparece depois do
  no-show: é E01/E02 com confirmação nova do anfitrião, não "reativação"
  silenciosa da credencial velha. (4) TRA/SIRE: prestador registra conforme
  a norma do registro de alojamento — o sistema marca `no_show` e **não**
  fabrica pernoite; o que o TRA exige nesse caso entra no gate (§6, Q3 do
  anexo 03).
- **Dono:** anfitrião decide o destino da reserva; sistema só expira
  credencial por prazo (faixa A, reversível e auditado).
- **Dinheiro:** cobrança de no-show é do canal/anfitrião; taxa de uso da
  copropiedad não nasce sem pernoite.
- **Contesta:** hóspede contesta no-show declarado com chegada comprovada
  (minuta da portería é evidência).
- **Teste:** EXC-T11 (no-show expira credencial, não consome teto nem gera
  pernoite; chegada tardia exige confirmação nova).

### E08 · Dano, ocorrência e ruído durante a estadia

- **Gatilho:** PQRS de vizinho por ruído/festa, dano em área comum ou na
  unidade, sujeira em corredor/elevador, uso indevido de zona comum,
  briga, suspeita de ilícito.
- **Regra:** fato primeiro, sanção depois — e sanção só com devido processo
  (Ley 675 arts. 59–62, tetos de multa do anexo 02 §3.1). Quem causa
  responde; anfitrião responde perante a copropiedad pela conduta do seu
  hóspede, com regresso contra ele (S16 do anexo 02). Portería não entra na
  unidade sem autorização do ocupante/anfitrião, salvo emergência (E14);
  vizinho relata fato, não recebe identidade do hóspede em troca.
- **Fluxo:** (1) Registro do fato com hora, lugar e fonte (portería, PQRS
  identificado, limpeza) — boato anônimo não vira caso. (2) Ruído em curso:
  portería/administrador contata anfitrião/responsável 24h e, se a política
  prevê, a unidade pelo citofono; pedido de cessação registrado, sem
  ameaça de corte de serviço nem de expulsão imediata. (3) Dano: evidência
  proporcional (foto do dano/área, orçamento), anfitrião e hóspede
  notificados com prazo de manifestação; limpeza/administrador estima
  reparo. (4) Administrador abre caso M25/M22 quando couber; decisão
  humana fundamentada; multa/reparo só após defesa e dentro dos tetos.
  (5) Ilícito ou risco a pessoas: autoridade (E14), preservação de
  evidência e sigilo — o caso interno não substitui a autoridade nem a
  expõe. (6) Reincidência da unidade/anfitrião alimenta flag de padrão
  para o consejo avaliar política (horário, capacidade), não ranking
  público de unidades.
- **Dono:** administrador é dono do caso; consejo decide N2/sanção quando o
  RPH assim manda; anfitrião é dono da resposta pelo hóspede; portería só
  registra e contata.
- **Dinheiro:** reparo cobrado de quem causou/anfitrião após processo, como
  lançamento identificado — nunca débito automático no cartão do hóspede
  pela GestiaPH, nunca retenção de pertence como garantia.
- **Contesta:** hóspede, anfitrião e proprietário contestam fato, valor e
  sanção (N1/N2); vizinho contesta omissão da administração, sem acesso ao
  dado do hóspede.
- **Teste:** EXC-T12 (ruído gera contato e registro, 0 multa automática),
  EXC-T13 (dano exige evidência + manifestação antes de qualquer cobrança).

### E09 · Proprietário inadimplente com estadia ativa (ou futuras)

- **Gatilho:** unidade com mora de expensas tem hóspede dentro ou reservas
  futuras; administrador/consejo quer "usar" o Airbnb como pressão de
  cobrança.
- **Regra:** mora é da unidade/proprietário (solidariedade do anexo 02
  §3.1) e se cobra do devedor pelos canais da Ley 2300 — **não** do hóspede,
  não na portería, não barrando entrada de quem já foi autorizado, não
  expondo a mora a vizinho/hóspede. Restrição de zona comum não essencial
  como sanção exige previsão no RPH e devido processo, e o desenho não a
  aplica retroativamente ao hóspede já autorizado: ele comprou uma estadia,
  não herdou a dívida. Condicionar **novos** registros de hóspede a paz y
  salvo só com base expressa e válida no RPH — sem base, o sistema registra
  e cobra em paralelo; inventar o bloqueio é o atalho proibido (gate §6).
- **Fluxo:** (1) Estadia ativa segue até o check-out; credencial não cai
  por mora. (2) Cobrança corre no M54 contra proprietário (e tenedor
  solidário quando houver), respeitando canal/horário da Ley 2300 e sem
  mencionar o hóspede. (3) Reservas futuras: sistema avisa o proprietário/
  anfitrião da situação da unidade pelo canal dele; se o RPH válido prevê
  condição, ela aparece **antes** da emissão da credencial, com fonte e
  contestação — nunca como surpresa na portería. (4) Hóspede que pergunta
  por que uma zona está restrita recebe resposta neutra de regra da casa,
  sem dado de mora. (5) Pagamento/acordo regulariza e qualquer condição
  cai como evento, sem apagar o histórico de cobrança.
- **Dono:** administrador (cobrança) e consejo (política/sanção); portería
  não sabe nem precisa saber da mora (P-12: zero financeiro).
- **Dinheiro:** cuota/juros do proprietário conforme Ley 675 arts. 29–30;
  hóspede paga zero à copropiedad por essa via.
- **Contesta:** proprietário contesta mora/condição (N1/N2); hóspede
  contesta restrição que o atinja sem aviso prévio.
- **Teste:** EXC-T14 (mora não revoga credencial ativa, não aparece para
  portería/hóspede e cobrança respeita Ley 2300).

### E10 · Conjunto revoga a autorização de Airbnb com estadias futuras

- **Gatilho:** assembleia reforma o RPH para proibir/limitar vivienda
  turística (70% dos coeficientes, escritura e registro — Ley 675 art. 46),
  POT muda, ou autoridade ordena cessar; há reservas confirmadas e
  credenciais futuras emitidas.
- **Regra:** revogação válida vale **para frente, com transição** — não
  reescreve o passado nem cancela por software a estadia de quem já está
  dentro ou já reservou de boa-fé. Circular/ata de 51% não cria proibição
  de destinação (anexo 02 §6.2): o sistema guarda a **fonte e a força
  jurídica** da regra e regra fraca gera alerta ao consejo, não bloqueio.
  A versão da política gravada em cada vínculo é a que rege aquela estadia
  (anexo 03 §2.7.4).
- **Fluxo:** (1) Administrador registra nova versão de `occupancy_policy`
  com `legal_basis_ref`, data de vigência e **data de corte** para novas
  reservas (transição configurável decidida na assembleia/ata, ex.: honrar
  reservas confirmadas até X dias). (2) Sistema classifica estadias:
  ativa (segue até check-out), futura confirmada antes do corte (honrada
  ou realocada por acordo anfitrião×hóspede pelo canal), futura após o
  corte (credencial não emite; anfitrião notificado com antecedência para
  cancelar/realocar pelo canal). (3) Anfitriões afetados recebem aviso
  fundamentado com a fonte da regra e o caminho de contestação/impugnação
  de ata (CGP art. 382) — o sistema não declara a reforma válida ou
  inválida, registra a fonte. (4) RNT do prestador: declaração de
  autorização do RPH deixa de ser verdadeira para novas operações; sistema
  sinaliza ao anfitrião que ele deve atualizar/baixar o registro conforme a
  norma — GestiaPH não baixa RNT por ele nem mantém selo de legalidade.
  (5) Exceção humana registrada (ex.: estadia longa já paga, caso de saúde)
  é decisão do consejo/administrador dentro da transição, nunca do agente.
- **Dono:** assembleia/consejo decidem a regra; administrador registra
  versão, corte e avisos; anfitrião é dono das suas reservas futuras.
- **Dinheiro:** cancelamento/reembolso de reserva futura é anfitrião×canal;
  copropiedad não cobra "multa de transição" sem base no RPH reformado.
- **Contesta:** proprietário/anfitrião contesta aplicação da nova regra à
  sua reserva (N1/N2) e impugna ata pela via legal; hóspede, pelo canal.
- **Teste:** EXC-T15 (estadia ativa e confirmada pré-corte honradas; nova
  pós-corte sem credencial; regra sem fonte forte não bloqueia).

### E11 · Estrangeiro sem documento local

- **Gatilho:** hóspede estrangeiro só tem passaporte/documento do país de
  origem; ou não tem documento consigo; portería pede "cédula colombiana".
- **Regra:** documento local **não** é requisito de entrada: passaporte ou
  documento de origem identificam; exigir cédula de quem não a tem é
  barreira discriminatória e dado desproporcional. SIRE (Migración
  Colombia) é dever do **prestador** de hospedaje, não da portería nem do
  vizinho (anexo 02 §3.4/§6.3); nacionalidade não vira score, fila
  separada nem campo visível para vizinhos.
- **Fluxo:** (1) Conferência visual do passaporte/documento de origem;
  registro mínimo (nome, tipo de documento, últimos dígitos, país emissor
  só se o prestador precisar para SIRE — campo segregado do prestador,
  §2.2). (2) Sem nenhum documento: anfitrião confirma identidade pela
  reserva/canal e assume o registro como `identidad_declarada` (nível de
  evidência honesto); administrador é avisado; entrada não depende de
  "regularizar migração" na portería. (3) Prestador faz SIRE/TRA pelo seu
  canal; sistema registra apenas que o dever é dele e o estado declarado
  (feito/pendente), sem copiar a base migratória para dentro da copropiedad.
  (4) Pessoa em situação de vulnerabilidade (sem documento, sem anfitrião
  localizável, menor): E03-4/E14 conforme o caso — proteção, não expulsão
  para a rua.
- **Dono:** prestador/anfitrião (SIRE/TRA e identidade da reserva);
  portería confere e registra o mínimo; administrador decide o caso sem
  documento e sem confirmação.
- **Dinheiro:** nenhum; taxa por "hóspede estrangeiro" é proibida no desenho.
- **Contesta:** hóspede contesta exigência de documento local/dado excessivo
  (§2.4) e pede retificação de nome/documento.
- **Teste:** EXC-T16 (passaporte entra sem cédula; sem documento entra por
  confirmação do anfitrião com nível de evidência declarado; nacionalidade
  invisível para vizinho/portería além do mínimo).

### E12 · QR compartilhado, vazado ou usado por outra pessoa

- **Gatilho:** QR da estadia circula em grupo de mensagens, é fotografado,
  usado por pessoa não listada, ou o hóspede legítimo perde o celular.
- **Regra:** QR é **credencial ao portador com janela e usos limitados**
  (anexo 03 §2.6): payload sem dado pessoal, assinatura verificável offline,
  revogável e rotacionável. Vazamento se resolve trocando a credencial —
  não punindo o hóspede legítimo nem vigiando o celular dele. Uso por
  terceiro não listado é E03 (acompanhante) ou E01 (não cadastrado),
  conforme o caso; fraude reiterada é caso humano, não bloqueio automático
  do anfitrião.
- **Fluxo:** (1) Anfitrião/hóspede/administrador revoga o QR e emite outro
  (ou PIN) em um toque; revogação online vale de imediato, offline na
  próxima sincronização — risco declarado, mitigado por janela curta
  (E15). (2) Tentativas com QR revogado/expirado geram registro e aviso ao
  anfitrião, sem expor à portería "suspeito": a tela diz só
  válido/inválido e o caminho (confirmar com anfitrião). (3) Usos acima do
  configurado ou entradas simultâneas incompatíveis geram flag explicável
  para o administrador — sinal proporcional, revisão humana (anexo 03
  §2.8). (4) Perda de celular: PIN de fallback emitido pelo anfitrião,
  sem exigir email/conta do hóspede.
- **Dono:** anfitrião/gestor rotaciona; administrador decide padrão
  fraudulento; portería executa válido/inválido.
- **Dinheiro:** nenhum; reemissão de credencial não é item cobrável do
  hóspede pela copropiedad.
- **Contesta:** hóspede contesta bloqueio por uso indevido de terceiro;
  anfitrião contesta flag de padrão.
- **Teste:** EXC-T17 (revogar+reemitir invalida o QR vazado online e na
  sincronização offline; payload do QR não contém nome/documento).

### E13 · Hóspede que não sai (overstay)

- **Gatilho:** check-out vence, hóspede permanece, não responde, ou se recusa
  a sair; próxima reserva a caminho; estadia se aproxima de 30 dias.
- **Regra:** overstay é descumprimento do contrato de hospedaje, resolvido
  por anfitrião/canal e, se necessário, autoridade — **nunca** por troca de
  fechadura com pertences dentro, corte de água/luz, retirada de bens ou
  força da portería (invariante 3). Credencial expira no prazo (não se
  renova sozinha), mas expirar credencial não é despejo: a pessoa continua
  tendo saída livre e acesso aos pertences pelo rito combinado.
- **Fluxo:** (1) Tolerância configurável + lembretes ao hóspede (canal do
  anfitrião) e ao anfitrião antes e depois do check-out. (2) Anfitrião
  escolhe: extensão formal (E05), acordo de saída com hora marcada, ou
  escalada. (3) Sem acordo: administrador registra o fato, anfitrião aciona
  canal de reserva e, persistindo, a via legal competente (restituição/
  querella conforme o título real — CGP arts. 384–385, Ley 1801 arts.
  77–80, com o prazo de caducidade policial de 4 meses sinalizado ao
  humano, anexo 02 §3.4). (4) Próxima reserva é problema do anfitrião
  (realocar pelo canal); sistema não sobrepõe dois I7 ativos na unidade
  para "forçar" a saída. (5) Cruzando 30 dias, aplica E05-5: a natureza
  pode ter virado moradia com proteções da Ley 820 — o sistema sinaliza e
  **para** de tratar como simples overstay turístico até decisão humana/
  jurídica. (6) Saída eventual: check-out real registrado, pertences
  entregues com minuta, dano segue E08.
- **Dono:** anfitrião/gestor é dono da relação com o hóspede; administrador
  registra e apoia; autoridade decide saída forçada. Portería não executa
  remoção.
- **Dinheiro:** noites de overstay são do contrato/canal (tarifa previamente
  informada); taxa de uso da copropiedad conta noites reais pernoitadas,
  cobrada da unidade/anfitrião, nunca retendo pertence do hóspede.
- **Contesta:** hóspede contesta contagem de noites/cobrança; anfitrião
  contesta omissão de apoio registrada.
- **Teste:** EXC-T18 (credencial expira sem corte de serviço nem troca de
  fechadura; overstay ≥30 dias muda o fluxo para conversão/proteção).

### E14 · Emergência médica ou policial

- **Gatilho:** hóspede/acompanhante passa mal, acidente em área comum,
  incêndio, violência, polícia/ambulância na portería, morte na unidade.
- **Regra:** **vida primeiro, cadastro depois.** Emergência ignora janela de
  credencial, horário de check-in, opt-in de notificação e lista de
  acompanhantes. Dado de saúde é sensível (Ley 1581): registra-se o fato
  operacional ("ambulancia ingresó 21:40, unidad 502"), não diagnóstico.
  Polícia/autoridade entra por ordem/urgência conforme a lei; o sistema
  registra a entrada e quem a autorizou, sem virar banco de investigação.
- **Fluxo:** (1) Portería aciona 123/serviço de emergência e libera acesso
  imediato de socorro; acompanhante não listado que socorre entra como
  `ingreso_emergencia`, sem E01/E03. (2) Anfitrião e administrador avisados
  em paralelo (não como pré-condição); família/contato de emergência só se
  o hóspede o forneceu ou a autoridade o exigir. (3) Unidade só é aberta
  pela copropiedad em risco iminente ou ordem de autoridade, com duas
  testemunhas/registro quando possível; fora disso, quem abre é
  anfitrião/hóspede/autoridade. (4) Pós-evento: minuta mínima, preservação
  de evidência (câmera/minuta) sob legal hold (§2.3), caso administrativo
  só sobre fato de convivência/segurança — não sobre a saúde da pessoa.
  (5) Morte do ocupante: autoridade e anfitrião/proprietário conduzem;
  pertences e animais seguem S36 do anexo 02 (inventário, entrega a quem de
  direito), estadia encerrada sem cobrança de "noites" posteriores ao fato.
- **Dono:** portería/socorro no ato; administrador é dono do pós-evento e do
  legal hold; autoridade decide o que é dela. Anfitrião apoia, não autoriza
  socorro.
- **Dinheiro:** custo de socorro/reparo urgente para evitar dano maior é
  registrado e imputado depois, com processo (E08); ninguém paga na
  portería para a ambulância entrar.
- **Contesta:** titular/família contesta dado sensível registrado além do
  mínimo e pede supressão (§2.4); legal hold fundamentado suspende expurgo.
- **Teste:** EXC-T19 (socorro entra sem credencial/cadastro e o registro
  posterior não contém diagnóstico nem dado sensível desnecessário).

### E15 · Falha de sistema / operação offline

- **Gatilho:** sem internet na portería, app fora do ar, celular do hóspede
  sem bateria, queda de energia, relógio do dispositivo errado,
  sincronização que volta com eventos duplicados/conflitantes.
- **Regra:** offline é **modo desenhado**, não improviso (anexo 03 §2.6):
  QR assinado valida com chave pública em cache; credenciais da janela
  (ex.: 72h) e revogações conhecidas vivem no app da portería; evento
  offline é append-only com idempotência e sincroniza depois. O que não se
  promete: revogação instantânea com portería offline — risco declarado e
  mitigado por janela curta, nunca escondido do cliente.
- **Fluxo:** (1) Validação offline responde válido/inválido + janela, sem
  dado pessoal além do mínimo em cache (nome, unidade, vigência, últimos
  dígitos). (2) PIN offline só com verificador com hash + rate-limit local
  e bloqueio por tentativas no dispositivo; sem isso, PIN vira confirmação
  com anfitrião (E01) — PIN em claro em cache é proibido (PR-09).
  (3) Sem app/energia: minuta em papel numerada (hora, unidade, nome,
  credencial apresentada) transcrita na volta, marcada
  `origen=papel_transcrito` com o transcritor identificado — papel não é
  segunda minuta paralela permanente. (4) Sincronização: idempotency key
  descarta duplicado; conflito check-in×no-show ou revogação×entrada
  offline vai para fila do administrador com os dois eventos preservados —
  sistema não apaga evento para "limpar" a história. (5) Relógio divergente
  além da tolerância: evento guarda hora do dispositivo + hora de
  sincronização e marca incerteza; decisão de entrada usa a janela da
  credencial, não o relógio adulterável sozinho. (6) Falha longa (> janela
  de cache): administrador publica lista mínima do dia por canal interno
  seguro e a portería opera por E01 assistido; hóspede autorizado não é
  barrado porque a GestiaPH caiu.
- **Dono:** portería opera o fallback; administrador é dono da fila de
  conflitos; plataforma GestiaPH é dona de cache, assinatura e sincronização
  (SLA é contrato, não promessa deste desenho).
- **Dinheiro:** nenhum; falha de sistema não gera taxa nem multa para
  hóspede/anfitrião.
- **Contesta:** qualquer parte contesta evento offline transcrito/duplicado
  com a minuta como evidência.
- **Teste:** EXC-T20 (QR válido offline entra e sincroniza uma vez só),
  EXC-T21 (conflito offline preserva eventos e escala, sem delete),
  EXC-T22 (cache offline não contém documento completo, cartera nem flag).

## 2. Privacidade do hóspede (Ley 1581/2012)

### 2.1 Papéis e base legal por finalidade

Não existe uma "base legal" única para a estadia; existe uma por
**finalidade**, e misturar finalidades é o erro que este desenho proíbe
(invariante 5). A Ley 1581 exige autorização prévia, expressa e informada do
titular, com exceções legais (art. 10: informação pública, urgência médica/
sanitária, ordem de autoridade, fins históricos/estatísticos/científicos,
registro civil). O desenho **não** importa "interesse legítimo" do GDPR
como base genérica colombiana: onde não há obrigação legal, há autorização
registrada ou o dado não se coleta.

| Finalidade | Responsável (quem decide) | Encarregado | Base no desenho |
|---|---|---|---|
| Acesso e segurança na portería (quem entra, quando, para qual unidade) | Copropiedad (administrador/consejo) | GestiaPH (plataforma) e empresa de vigilância, cada um no seu contrato | Autorização informada no registro da estadia + dever de segurança da copropiedad conforme RPH; mínimo do §2.2 |
| Hospedaje turístico: TRA por hóspede e SIRE de estrangeiro | **Prestador/anfitrião** (quem oferece e cobra — anexo 02 §6.4) | GestiaPH só se o módulo TRA/SIRE for contratado; senão, fora da plataforma | Obrigação legal do prestador (Ley 2068, Migración Colombia); a copropiedad não vira dona dessa base |
| Notificação de check-in/out e regras da casa | Anfitrião (relação com o hóspede) e copropiedad (regras) | GestiaPH/M74 | Autorização/opt-in por canal; sem opt-in, canal do anfitrião ou aviso na portería |
| Cobrança da unidade (taxa de uso, dano, mora) | Copropiedad contra proprietário/anfitrião | GestiaPH/M54 | Relação de copropiedad (Ley 675) + devido processo; Ley 2300 rege canal/horário do contato de cobrança |
| Emergência e ordem de autoridade | Autoridade competente; copropiedad no socorro imediato | GestiaPH (registro mínimo) | Exceção legal (urgência/ordem), com registro proporcional (E14) |
| Estatística do conjunto/plataforma | Copropiedad / GestiaPH | GestiaPH | Só agregado e anonimizado (M75); dado identificável de um tenant nunca alimenta outro |

Contrato GestiaPH×copropiedad e GestiaPH×administradora deve nomear
responsável/encarregado por finalidade e o registro de bases de dados
quando exigido — gate jurídico Q8 do anexo 03, com recomendação acima e
ponto de variação: se o jurídico concluir que a copropiedad também é
responsável pelo TRA, o campo segregado do prestador (§2.2) ganha uma
segunda finalidade declarada, sem mudar a coleta mínima da portería.

**Aviso de privacidade do hóspede** (entregue pelo anfitrião antes do
check-in e afixado/QR informativo na portería, es-CO): quem coleta, para
quê, o que é obrigatório e o que é opcional, quem vê (§2.4), por quanto
tempo (§2.3), direitos e canal de exercício (§2.5), e a frase que evita o
abuso clássico: *"No retenga documentos de identidad en portería.
Registre solo los datos necesarios para el acceso."* (anexo 02 §7.5).

### 2.2 Dados mínimos do hóspede (14 campos; o resto é proibição)

| # | Campo | Obrigatório? | Finalidade | Quem vê (detalhe §2.4) |
|---|---|---|---|---|
| 1 | Nome completo do hóspede principal | Sim | Identificação na portería, TRA do prestador | Portería, anfitrião, administrador |
| 2 | Tipo de documento (cédula, passaporte, documento de origem) | Sim | Conferência presencial proporcional | Portería (tipo), administrador |
| 3 | Número do documento | Sim, **mascarado** (últimos 3 dígitos na portería; completo só cofre/administrador quando a finalidade exigir) | Distinguir homônimo, TRA/SIRE do prestador | Administrador/prestador; portería só últimos 3 |
| 4 | Unidade + datas/horas de check-in/out previstas e reais | Sim | Credencial, minuta, censo de emergência | Portería, anfitrião, administrador, limpeza (só datas) |
| 5 | Anfitrião/responsável 24h (nome + contato) | Sim | Exceções E01–E15 | Portería, administrador |
| 6 | Acompanhantes adultos: nome (+ últimos dígitos) | Sim, se houver | Capacidade, emergência | Portería, anfitrião, administrador |
| 7 | Menores: **contagem + adulto responsável** (nome opcional pelo responsável) | Contagem sim; nome não | Capacidade, emergência, proteção | Portería (contagem), administrador |
| 8 | Telefone/email do hóspede | Não — só com opt-in | Notificação direta | M74 (quem notifica), nunca diretório |
| 9 | Aceite das regras da casa/RPH (versão + hora) | Sim (registro, não assinatura biométrica) | Convivência E08 | Administrador, anfitrião |
| 10 | Veículo: placa + janela | Só se usar vaga | Parqueadero visitante | Portería, administrador |
| 11 | Mascota: presença + espécie/porte declarado | Só se trouxer | Regra de mascota E04 | Portería, administrador, limpeza |
| 12 | País emissor do documento / nacionalidade | Só no campo segregado do prestador, se SIRE/TRA exigir | SIRE/TRA | Prestador; **não** portería/vizinho |
| 13 | Contato de emergência | Não, opcional do hóspede | E14 | Administrador/portería só na emergência |
| 14 | Eventos de acesso (entrada/saída, credencial, porteiro) | Sim, gerado pelo sistema | Minuta/segurança | Portería do turno, administrador, o próprio hóspede |

Fora da lista = não coleta: foto de documento, selfie, biometria,
renda/emprego, estado civil, motivo da viagem, religião, orientação,
histórico de outras estadias/plataformas, localização dentro da unidade.
Se um campo novo for proposto, ele entra por esta tabela (finalidade, base,
quem vê, retenção) ou não entra — campo "porque o formulário do concorrente
pede" é recusado por desenho.

### 2.3 Retenção e expurgo (10 categorias)

Padrões configuráveis por copropiedad com **piso/teto do gate jurídico**;
configurar para guardar mais exige finalidade nova registrada. Expurgo é
job auditado com relatório (quantos registros, categoria, regra aplicada),
não delete manual silencioso; anonimização mantém agregados (noites, taxa)
sem pessoa (anexo 03 §4.3 invariante 11).

| Categoria | Retenção padrão | Destino ao fim |
|---|---|---|
| Credencial (hash de QR/PIN, janela, usos) | Expiração + 30 dias | Expurgo do hash; fica o evento de emissão/revogação sem segredo |
| Documento do hóspede (número completo) | Anonimizar 12 meses após check-out (anexo 03 §2.9), antes se a finalidade acabar e não houver caso | Máscara irreversível; últimos dígitos somem junto |
| Nome + vínculo da estadia | Vida do vínculo + arquivo da copropiedad conforme gate | Anonimização programada (`archivado_anonimizado`) |
| Eventos de acesso/minuta | 24 meses | Agregado por unidade/mês, sem pessoa |
| Contato opt-in (telefone/email) | Até revogar ou check-out + 30 dias, o que vier primeiro, salvo relação continuada com o anfitrião fora da plataforma | Expurgo do canal; opt-out vale de imediato para novos envios |
| TRA/SIRE (campo do prestador) | Prazo da norma do registro — parâmetro do prestador confirmado no gate, não número inventado aqui | Expurgo/anonimização pelo responsável (prestador) com relatório |
| Evidência de dano/caso (foto, orçamento, PQRS) | Até o caso encerrar + prazo de contestação/reclamação do gate | Expurgo da evidência; fica a decisão e o valor, sem foto da vida privada |
| Logs de segurança/auditoria (quem viu documento, support session) | 12 meses | Agregado; hash-chain de `bond_event`/`access_event` preserva integridade sem dado pessoal |
| Cache offline da portería | Janela da credencial (ex.: 72h) + sincronização | Apagamento automático no dispositivo; cache vencido não valida |
| Backups | Ciclo de backup contratado (ex.: 35 dias) | Expurgo entra no ciclo seguinte; restauração reaplica expurgos pendentes antes de voltar a operar |

**Legal hold:** caso, processo ou ordem de autoridade suspende o expurgo
**daquele** registro, com motivo, dono e data de revisão — hold genérico
"guardar tudo por segurança" é proibido. Titular pode pedir supressão
antes do prazo quando a finalidade acabou (§2.5); negativa exige fundamento
legal registrado, não preferência operacional.

### 2.4 Quem vê o quê (leitura por parte, testável)

| Parte | Vê | Não vê |
|---|---|---|
| Hóspede | Suas datas, regras, credencial, seus eventos e dados (§2.5) | Outros hóspedes, cartera, mora, flags, dados de vizinhos |
| Proprietário/anfitrião | Estadias e hóspedes da **sua** unidade, divergências, casos que o imputam | Vida/rotina do hóspede além da estadia, outras unidades, documento completo sem finalidade |
| Gestor/operador | Unidades sob seu mandato de operação, no alcance do contrato | Unidades fora do mandato, cartera do proprietário além do combinado |
| Inquilino sublocador | Suas estadias autorizadas e o que responde por elas | Cartera completa do proprietário, outras unidades |
| Portería/vigilância | Nome, unidade, vigência, últimos 3 dígitos, contagem de acompanhantes, placa/mascota da janela, válido/inválido | Documento completo, nacionalidade, cartera/mora, contrato, flag, histórico de outras unidades/estadias |
| Administrador | Vínculos, evidência necessária, casos, exceções — com acesso a documento auditado | Navegação livre por documento sem finalidade; dado de outro tenant |
| Administradora | Conjuntos com link ativo, operação delegada, agregados comparáveis | Conjunto sem link, mistura de dados entre tenants |
| Consejo | Política, agregados, casos e N2; nome só onde o papel exige (presidente/tesorero/revisor) | Lista de hóspedes, documento, rotina de unidade |
| Residentes vizinhos | Política vigente e agregados do conjunto | Quem é hóspede de quem, datas, nacionalidade, placa, mora identificável além do que lei/RPH permitem com processo |
| Limpeza | Unidade, janela de saída/entrada, mascota sim/não, instrução de serviço | Nome/documento do hóspede, preço da estadia, motivo da viagem |
| Plataforma GestiaPH | Metadado e agregado anonimizado; dado de tenant só em support session auditada e com escopo | Leitura casual de tenant, impersonation de residente/hóspede, benchmark identificável |
| Autoridade | Só o requerido pelo canal legal, com registro da entrega | Acesso permanente, base inteira "por precaução" |

### 2.5 Direitos do titular e proibições (12)

**Direitos (Ley 1581):** conhecer, atualizar, retificar e suprimir dados,
revogar autorização onde a lei permite e reclamar perante a SIC.
Hóspede com conta exerce em T-RES-05/`GET /mis-datos`; **hóspede sem conta**
exerce via administrador/anfitrião com verificação proporcional (não se
exige criar conta nem entregar mais documento para pedir supressão do
documento). Prazos de resposta seguem a Ley 1581 (consulta e reclamo com
prazos legais em dias hábeis, confirmados no gate e parametrizados, com
alerta de vencimento ao administrador). Revogar notificação não apaga
obrigação legal de registro (TRA/SIRE/minuta dentro da retenção); suprimir
não apaga decisão de caso nem agregado anonimizado. Toda resposta —
inclusive negativa fundamentada — fica registrada.

**Proibições duras** (cada uma vira controle técnico + teste; violar é
defeito, não "configuração do cliente"):

| # | Proibição | Controle no desenho |
|---|---|---|
| PR-01 | Reter documento (cédula/passaporte) na portería como garantia/condição | Fluxo só confere visualmente; tela da portería não tem campo "documento retido"; copy es-CO do aviso |
| PR-02 | Fotografar documento/selfie do hóspede por padrão | Sem upload de documento do hóspede no fluxo padrão; exceção só evidência de caso com finalidade e acesso auditado |
| PR-03 | Reconhecimento facial/biometria como via de acesso do hóspede | Recusado no brainstorm (anexo 03 §1); credencial é QR/PIN/documento manual |
| PR-04 | Scraping de Airbnb/plataformas ou compra de dados de hóspede | Recusado; reserva entra por cadastro do anfitrião ou integração autorizada (iCal/API com consentimento) |
| PR-05 | Lista pública/interna de "unidades Airbnb", hóspedes ou morosos como pressão | Vizinho/portería sem essa leitura (P-12/P-13); relatório é agregado |
| PR-06 | Score de risco por nacionalidade, origem, família ou deficiência | Flag só por fato operacional explicável (anexo 03 §2.8); campo nacionalidade segregado do prestador |
| PR-07 | Usar dado da estadia para marketing, venda ou benchmark identificável | Finalidade travada por tabela §2.1; analytics só agregado anonimizado |
| PR-08 | Rastrear hóspede dentro da unidade/conjunto (localização, câmera por pessoa) | Sem coleta; câmera existente é do sistema de segurança da copropiedad, fora do M79 e sem análise por pessoa |
| PR-09 | Segredo em claro: PIN/QR com dado pessoal, PIN em cache offline, documento completo em cache | Hash + payload mínimo + cache mínimo (E12/E15) |
| PR-10 | Cobrar, multar ou bloquear por algoritmo (incl. "taxa de exceção" automática) | Faixa C: humano decide; sistema não emite cobrança de exceção sozinho |
| PR-11 | Condicionar entrada a dado desproporcional (renda, estado civil, motivo da viagem) | Formulário fechado nos 14 campos do §2.2; campo novo exige linha na tabela |
| PR-12 | Entregar base a autoridade/terceiro além do requerido, ou acesso permanente | Entrega pontual registrada (P-16); pedido desproporcional escala ao administrador/jurídico antes de entregar |

## 3. Matriz de todas as partes do ecossistema (12)

Escopo desta matriz: o fluxo Airbnb **autorizado** e suas exceções. Ela
refina, sem contradizer, a matriz de 16 partes do anexo 03 §3: proprietário
residente/não residente viram uma linha com os dois papéis nomeados;
arrendatario vira "inquilino sublocador" quando ele é o anfitrião; entram
**gestor/operador** e **limpeza**, que no fluxo de curta temporada decidem e
arriscam de verdade; contador/revisor e profissional classe C/R seguem na
matriz do anexo 03 (não são parte da estadia). Leitura obrigatória: cada
linha vira **permissão (`P-*`)**, **tela (`T-*`)** e **teste (`EXC-T*`/
`OCU-T*`)** na coluna Destino — linha sem destino é lacuna, e aqui não há
nenhuma. Onde matriz e tela divergirem, a matriz manda e a tela está errada.

| # | Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta | Destino |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Hóspede** (inquilino temporário, <30d) | Entrar sem burocracia, dormir em paz, privacidade, saber regras e saída | Acesso na janela autorizada, regras/emergência claras, direitos Ley 1581, não ser cobrado pela dívida alheia | Respeitar RPH, capacidade, silêncio, horários; sair no check-out ou estender formalmente (E05/E13) | Regras, sua credencial/datas, seus dados/eventos | Aceitar regras; pedir extensão/saída antecipada | Estadia ao anfitrião/canal; dano que causar, com processo | Dado excessivo, bloqueio indevido, dano/noite imputados | P-04 · sem tela (QR/PIN + aviso) · EXC-T01/T16/T19, OCU-T04 |
| 2 | **Proprietário** (residente ou não; anfitrião direto ou que autoriza) | Rentabilizar sem perder controle, não virar devedor surpresa, proteger a unidade | Autorizar/recusar operação na sua unidade, saber quem ocupa, paz y salvo, contestar taxa/flag/mora | Cuota solidária, RPH, RNT se for o prestador, responder perante a copropiedad pelo hóspede, responsável 24h ou gestor nomeado | Ocupação/cartera da sua unidade, exceções e casos que o imputam | Quem opera a unidade, exceções E01/E03/E05 da sua estadia | Cuota, taxa de uso se aprovada, reparo/sanção após processo (regresso ao hóspede) | Taxa, flag, mora, aplicação de revogação E10 à sua reserva | P-01/P-02 · T-RES-01..05 · EXC-T14/T15, OCU-T01/T02 |
| 3 | **Gestor / operador** (empresa ou pessoa que opera estadias por mandato) | Operar muitas unidades com processo único, não responder pelo que não controla | Agir no alcance do mandato/contrato de operação, receber exceções das suas unidades em tempo útil | RNT/TRA/SIRE quando for o prestador, cadastro prévio de hóspedes, responsável 24h, não exceder o mandato | Unidades sob mandato: estadias, exceções, limpeza | Confirmações E01–E07/E12/E13 das suas unidades | O que o contrato de operação disser; perante a copropiedad responde pela operação | Flag/caso que o impute, recusa de mandato válido | **P-17 (novo)** · T-RES-02/T-CON-02 (escopo mandato) · EXC-T23 |
| 4 | **Inquilino sublocador** (arrendatario autorizado a hospedar por dias) | Complementar renda sem perder a moradia nem descumprir o arrendamento | Hospedar só com autorização expressa (Ley 820 art. 17) e RPH que permita; privacidade da sua moradia | Não subarrendar sem autorização, RNT se for prestador, responder pelo hóspede, cuidar da unidade | Suas estadias, regras, o que responde; não a cartera completa do dono | Suas reservas dentro da autorização | Arriendo (fora do sistema), o que assumiu de expensas/taxa, dano do seu hóspede | Retirada de autorização sem processo, taxa/flag | P-03 (+I8) · T-RES-01..05 · EXC-T24, OCU-T03 |
| 5 | **Portería / vigilância** | Turno seguro, decisão em segundos, não ser juíza nem cobradora | Ver o mínimo para decidir, escalar dúvida, registrar minuta, socorrer sem pedir cadastro | Não reter documento, não cobrar, não expor dado, seguir credencial e fallback offline | Nome/unidade/vigência/últimos dígitos, chegadas do dia, válido/inválido | Entrada pela credencial/registro; socorro imediato E14 | Nada | Instrução contrária à credencial, pelo supervisor | P-12 · T-POR-01..03 · EXC-T02/T20/T22, OCU-T12 |
| 6 | **Administrador** (`admin_ph`) | Operar sem conflito, fila clara de exceções, evidência para decidir | Validar evidência, decidir exceção/caso N1, registrar política versionada | Segregação (não aprovar o próprio), prazos, sigilo, devido processo, legal hold e expurgo | Vínculos/evidência necessária/casos, acesso a documento auditado | Exceção de teto, caso M25, entrega a autoridade, conflito offline | Nada da unidade | Decisão do consejo pelo canal interno | P-10 · T-CON-01..05 · EXC-T12/T21, OCU-T10 |
| 7 | **Administradora** (empresa multi-conjunto) | Escala com o mesmo processo em N conjuntos, sem misturar dados | Operar conjuntos com link ativo, agregados comparáveis | Isolamento entre tenants, traspaso sem derrubar residente/hóspede | Só conjuntos vinculados; exceção agregada por conjunto | Operação delegada dentro do contrato | Nada da unidade | Via contrato com a copropiedad | P-11 · T-ADM-01..03 · EXC-T25, OCU-T11 |
| 8 | **Consejo** (presidente, consejeros, tesorero, secretario) | Convivência e patrimônio sem virar portería; regra igual para todos | Propor política à assembleia, decidir N2/exceção de transição, ver agregados e casos | Devido processo, não expor nomes, decidir com ata e fonte da regra | Agregados, casos, política e lacunas do RPH | Política/teto/taxa (via assembleia quando exige), N2, transição E10 | Nada | Como proprietário também, nas suas unidades | P-09 · T-GOB-01..03 · EXC-T15, OCU-T09 |
| 9 | **Residentes vizinhos** | Sossego, áreas comuns utilizáveis, regra cumprida sem vigilância mútua | PQRS com fato, saber a política vigente, não ser vigiado nem exposto | Relatar fato (não boato), não harassar hóspede/vizinho, cumprir o mesmo RPH | Política e agregados; nunca hóspede/datas/placa de outra unidade | Via assembleia (voto do proprietário) | Cuota da sua unidade | Omissão da administração, sem receber dado do hóspede | P-13 · T-RES-04 · EXC-T12, OCU-T13 |
| 10 | **Limpeza** (equipe/empresa de aseo da unidade e áreas) | Saber quando entrar, não encontrar hóspede dentro, não responder por dano alheio | Janela de serviço clara, registro de estado da unidade, segurança no trabalho | Sigilo do que vê na unidade, reportar dano/pertence esquecido, não fotografar vida privada | Unidade, janela saída/entrada, mascota sim/não, instrução | Confirmar unidade pronta/dano percebido (fato, não culpa) | Nada; recebe pelo serviço (fora do M79) | Imputação de dano sem evidência, janela impossível | **P-18 (novo)** · **T-OPE-01 (nova)** · EXC-T26 |
| 11 | **Plataforma GestiaPH** | Produto vendável, dado íntegro, não virar parte do conflito nem do hospedaje | Operar SaaS, suporte com sessão auditada, agregado anonimizado | RLS regra C, Ley 1581 como encarregada, 0 sanção automática, offline honesto | Metadado/agregado; tenant só via support session com escopo | Produto e parâmetros; nunca caso concreto de estadia | Infraestrutura/operação do SaaS | Via contrato | P-14 · T-PLA-01..03 · EXC-T22/T27, OCU-T14 |
| 12 | **Autoridade** (polícia, alcaldía, MinCIT/RNT, Migración, DIAN, juez, SIC) | Norma turística/migratória/fiscal e ordem pública cumpridas | Requerer informação pelo canal legal, ordenar medida, entrar em emergência/ordem | Devido processo, pedido proporcional | Só o requerido, com registro da entrega | Fora do sistema (sanção turística, restituição, proteção de menor) | Nada | — (sistema cumpre, registra e, se desproporcional, escala antes de entregar: PR-12) | P-16 · T-CON-04 · EXC-T19/T28, OCU-T16 |

**Fronteiras nomeadas para não reabrir depois:**

- **Anfitrião não é 13ª parte:** é papel momentâneo do proprietário (linha
  2), do inquilino sublocador (linha 4) ou do gestor (linha 3) — subdivisão
  `anfitrion_operador_corta` (I8) do anexo 03. Quem cobra e oferece é o
  prestador para RNT/TRA/SIRE/tributos (anexo 02 §6.4); o sistema registra
  os três papéis separados (proprietário × operador × prestador) porque
  eles podem ser três pessoas diferentes.
- **Canal de reserva (Airbnb/Booking) não é parte do ecossistema da
  copropiedad:** não autoriza nada perante o RPH, não recebe dado da
  portería e não decide exceção. Integração futura (iCal/API) importa
  reserva com consentimento do anfitrião e cai nas mesmas regras E01–E15.
- **Menor de idade não é linha própria:** não decide nem paga; aparece como
  contagem sob adulto responsável (E03), com direitos de dado protegidos
  pela linha do hóspede/responsável + PR-06/PR-11.
- **Empresa de vigilância e empresa de limpeza** herdam a linha dos seus
  operadores (5 e 10) com contrato de encarregado Ley 1581; trocar a
  empresa não apaga minuta, exceção nem retenção — o dado é da copropiedad.

## 4. Spec mínima derivada (o que codar a partir daqui)

### 4.1 Entidades e estados novos/estendidos

Sobre as 10 tabelas do anexo 03 §4.3 (todas com `coproperty_id`, RLS
`TO gestiaph_app`, regra C), este documento adiciona **1 tabela** e
estende 2 — sem tabela nova para cada exceção:

| Peça | Conteúdo essencial |
|---|---|
| `stay_exception` (nova) | `bond_id` (vínculo I7) ou `unit_id` quando ainda não há vínculo (E01-3c), `kind` E01–E15, `status` (`abierta/esperando_anfitrion/resuelta_porteria/escalada_admin/caso_m25/cerrada/en_contestacion`), `owner_role` + `owner_person_id`, `opened_by`, `due_at`, `resolution` + `resolution_reason`, `policy_version_id`, timestamps; evento de cada transição em `bond_event` (append-only) |
| `access_credential` (estendida) | `rotated_from_id` (E12), `uses_max/uses_count`, `offline_cache_until` (E15) |
| `occupancy_policy` (estendida) | `checkin_window`, `late_checkin_rule`, `transition_cutoff_at` + `honor_confirmed_until` (E10), prazos de exceção por tipo — tudo versionado com `legal_basis_ref` |

Invariantes novos (banco, não só código): exceção E08/E13 nunca gera
lançamento financeiro sem `case_id` de caso humano decidido; credencial
revogada não volta a validar (rotação cria outra); `stay_exception` de
menor (E03) não guarda documento do menor; campo segregado do prestador
(nacionalidade/SIRE) tem policy de leitura só do prestador/administrador —
portería e vizinho recebem 0 linhas dele, não só tela escondida.

### 4.2 Permissões e telas (delta sobre o anexo 03)

- **P-17 Gestor/operador:** lê/escreve estadias e exceções só das unidades
  sob mandato vigente; mandato expirado/revogado corta leitura futura e
  preserva o histórico do que ele operou para a copropiedad.
- **P-18 Limpeza:** lê janela/unidade/mascota/instrução e escreve
  confirmação de serviço e fato de dano/pertence; zero nome/documento/
  preço de hóspede.
- **T-OPE-01 Limpeza do dia** (nova, contexto condomínio/operação): saídas,
  entradas, antecipações (E06), no-show que vira revisão (E07), foto só de
  dano com finalidade E08.
- **T-POR-02** ganha fila de exceções da portería (E01/E02/E03/E15) com
  dono e prazo visíveis; **T-CON-02** ganha fila de exceções escaladas
  (E03/E08/E10/E13) com dossiê de um clique; **T-RES-02** ganha confirmação
  de exceção pelo anfitrião (confirmar/estender/rotacionar QR) sem expor
  dado de vizinho. Hóspede continua com **zero telas** — credencial, aviso
  de privacidade e regras bastam.

### 4.3 Notificações de exceção (M74, opt-in)

| Evento | Quem recebe | Canal/regra |
|---|---|---|
| Hóspede não cadastrado aguardando (E01) | Anfitrião/gestor, depois administrador | Opt-in M74 ou citofonía/telefone do responsável 24h; prazo e segunda tentativa registrados |
| Check-in/out realizado (incl. madrugada E02) | Anfitrião/gestor; limpeza no check-out | Silencioso fora de hora; sem acordar vizinho |
| Acompanhante/menor divergente (E03) | Anfitrião; administrador se menor desacompanhado/capacidade | Imediato no caso de menor |
| Extensão/saída antecipada/no-show (E05–E07) | Portería, limpeza, anfitrião | Novo check-out sempre explícito, nunca inferido |
| Ruído/dano (E08) | Anfitrião/responsável 24h; hóspede pelo anfitrião; vizinho recebe só "caso registrado" | Sem identidade do hóspede para o vizinho |
| Mora com estadia ativa (E09) | Só proprietário/devedor | Ley 2300: canal e horário; hóspede/portería não recebem |
| Revogação da autorização (E10) | Anfitriões afetados, consejo, administrador | Com fonte da regra, corte e contestação; antecedência configurável |
| QR revogado/uso inválido (E12) | Anfitrião/gestor | Sem expor "suspeito" à portería |
| Overstay (E13) | Hóspede via anfitrião, anfitrião, administrador | Lembretes antes/depois; sem ameaça de corte/despejo pelo sistema |
| Emergência (E14) | Socorro/123, administrador, anfitrião | Ignora opt-in; mínimo necessário |
| Falha offline/sincronização (E15) | Administrador (conflitos), portería (estado) | Fila de conflitos com os dois eventos preservados |

### 4.4 Testes de exceção e privacidade (28)

EXC-T01..T22 estão citados em cada exceção (§1). Completam a suíte:

- **EXC-T23** Gestor só opera unidade sob mandato; mandato revogado corta
  leitura futura e preserva histórico.
- **EXC-T24** Inquilino sem autorização expressa não emite credencial de
  hóspede; com autorização, opera sem ver cartera do proprietário.
- **EXC-T25** Administradora sem link ativo não lê exceção de outro
  conjunto (RLS cross-tenant).
- **EXC-T26** Limpeza vê janela/mascota e não vê nome, documento nem preço;
  foto de dano exige caso E08 aberto.
- **EXC-T27** Support session da plataforma sem escopo de ocupação não lê
  `stay_exception` nem documento; com escopo, acesso auditado e expirável.
- **EXC-T28** Entrega a autoridade registra pedido, escopo e itens
  entregues; pedido genérico escala sem entregar a base.

E os testes de proibição, um por PR onde há comportamento de sistema:
PR-01/PR-02 (portería sem campo de retenção/foto de documento), PR-03/PR-04
(sem biometria/scraping no fluxo), PR-05/PR-06 (vizinho/portería sem lista
nem score), PR-09 (payload QR e cache sem dado pessoal/documento), PR-10
(nenhuma exceção emite cobrança/multa sem caso humano), PR-12 (EXC-T28).
Somam-se aos 46 testes OCU-T do anexo 03; não os substituem.

## 5. Decisões do Julio (nenhuma trava o corte vendável)

1. **Registro com validação posterior** (recomendado, anexo 03) vale também
   para E01 presencial: anfitrião confirma e entra, administrador valida
   depois por amostragem/reincidência — vs. aprovação prévia por estadia,
   que transforma portería em gargalo de hotel e piora E01/E02.
2. **Transição padrão da revogação E10:** honrar reservas confirmadas até
   30 dias após o registro da reforma (recomendado como padrão de produto,
   assembleia pode fixar outro prazo na ata) vs. corte imediato, que gera
   cancelamento em massa e litígio com hóspede de boa-fé.
3. **Módulo TRA/SIRE dentro da GestiaPH** (prestador registra pela
   plataforma, campo segregado) vs. só registrar estado declarado e o
   prestador faz fora — recomendação: estado declarado no piloto, módulo
   como expansão, porque o dever é do prestador e a base migratória não
   deve morar na copropiedad sem necessidade.
4. **Limpeza como parte com tela própria (T-OPE-01/P-18)** já no corte
   vendável (recomendado: é quem sente E06/E07/E08 primeiro) vs. operar por
   notificação ao anfitrião no piloto.

## 6. Gate jurídico CO (antes de prometer ao cliente)

Reusa o gate de 10 perguntas do anexo 03 §4.11 e adiciona o que esta parte
2/3 tornou concreto. Cada pergunta tem recomendação de desenho já aplicada
acima e o ponto que muda se a resposta for outra — nenhuma fica só nomeada.

| # | Pergunta | Recomendação aplicada | Se a resposta for outra, muda |
|---|---|---|---|
| G1 | RPH pode condicionar novo registro de hóspede a paz y salvo da unidade? | Não bloquear sem base expressa válida; cobrar em paralelo (E09) | Condição entra em `occupancy_policy` com fonte, aviso prévio e contestação |
| G2 | Transição mínima obrigatória ao revogar autorização com reservas futuras? | Honrar confirmadas na transição da ata (E10, decisão 2 do §5) | `honor_confirmed_until` vira piso legal parametrizado |
| G3 | TRA em no-show e em saída antecipada: registra o quê? | Marcar `no_show`/check-out real, sem pernoite fictícia (E06/E07) | Campo do prestador ganha regra de registro conforme a norma |
| G4 | Prazos exatos Ley 1581 para consulta/reclamo e retenção de minuta/documento de hóspede | Parâmetros com alerta; padrões do §2.3 | Padrões viram piso/teto legais na configuração |
| G5 | Menor desacompanhado: autorização exigida e a quem reportar indício de risco? | Não faz check-in sozinho; administrador + autoridade competente (E03-4) | Fluxo ganha destinatário/formulário oficiais nomeados |
| G6 | Overstay que cruza 30 dias: quando nasce proteção de moradia e qual via de restituição? | Sinalizar, parar de tratar como turístico, humano/jurídico decide (E13-5) | Estados e prazos do fluxo de restituição parametrizados |
| G7 | Responsável × encarregado Ley 1581 por finalidade, incl. vigilância e limpeza terceirizadas | Tabela do §2.1 como minuta de contrato | Contratos e registro de bases ajustados; coleta mínima não muda |
| G8 | Taxa de check-in tardio/mascota/vaga cobrada pela copropiedad: natureza e base? | Só com oferta/RPH válido e aviso prévio; nunca na portería (E02/E04) | Natureza/IVA do lançamento conforme o desenho de cobrança |

## 7. Números crus

15 exceções completas (E01–E15), cada uma com fluxo, dono, dinheiro,
contestação e teste · 7 invariantes · matriz de **12 partes**, cada linha
com permissão/tela/teste (2 permissões novas P-17/P-18, 1 tela nova
T-OPE-01, hóspede com 0 telas) · privacidade: 14 campos mínimos, 10
categorias de retenção/expurgo, 12 proibições com controle (PR-01..PR-12),
6 finalidades com base legal própria · spec derivada: 1 tabela nova
(`stay_exception`) + 2 estendidas, 11 eventos de notificação de exceção,
**28 testes EXC-T** somados aos 46 OCU-T do anexo 03 · 0 sanções
automáticas, 0 documento retido, 0 facial, 0 scraping · 4 decisões do
Julio (nenhuma trava o corte vendável) · gate jurídico com 8 perguntas
novas (G1–G8) sobre as 10 do anexo 03.
