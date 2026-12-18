# GestiaPH — Ocupação e vínculos · 04d Controle de chaves (llaves)

**Ordem do Julio (2026-12-12 14:42 -05):** entra neste módulo o **controle de
chaves**, integrado à ocupação (dois ramos — Proprietários / Inquilinos) e ao
fluxo Airbnb autorizado com check-in/check-out e notificações.
**Base:** `gestiaph-ocupacao-vinculos-relatorio.md` e
`03-desenho-matriz-spec.md` (M79 Ocupación y vínculos, 5 eixos, QR/PIN offline
na portería, política versionada, matriz de partes, RLS regra C);
check-points QR/NFC com leitura **só pelo app da plataforma** (QR padrão, NFC
vale — decisão Julio); M74 notificações WhatsApp via **Baileys** com opt-in
(decisão D6, risco de ban assumido e mitigado) + push/email/canal oficial M6
como fallback. **Idioma:** documento em pt-BR; produto, telas, contratos e
templates em **es-CO**.
**Princípios permanentes:** matriz de todas as partes do ecossistema; nenhuma
lacuna só nomeada — tudo do brainstorm à spec pronta para desenvolvimento;
sanção/cobrança nunca automática (agente prepara, humano decide e assina);
minimização Ley 1581. É desenho/documentação, não implementação.

---

## 0. Tese em uma página

1. **Chave é custódia registrada, não objeto solto.** Toda chave/credencial
   física ou digital é um item de inventário (`key_item`) com classe, código
   opaco, unidade/zona, estado e custódio atual. Quem tem a chave, desde
   quando, por qual vínculo/estadia e com que evidência é uma pergunta que o
   sistema responde em segundos — ou a chave não deveria ter saído.
2. **A chave deriva do vínculo, nunca o contrário.** Entrega só existe ligada a
   um `occupancy_bond` ativo (ramo proprietário/inquilino/fora de ramo), a uma
   estadia (`huesped_temporal` I7 com check-in), a um engagement de
   limpeza/manutenção com janela, ou a um papel de staff (M52). Vínculo
   terminou/venceu/revogado → custódia vence junto e a devolução vira pendência
   visível, não memória do porteiro.
3. **Digital revoga na hora; física não revoga — troca-se a fechadura.**
   PIN/tag NFC/controle de garagem programável bloqueiam de imediato (online;
   offline na próxima sincronização, risco declarado como no 03 §2.6). Chave
   física perdida/não devolvida não tem "bloquear": a decisão é trocar o
   cilindro/fechadura conforme risco, com custo e responsável definidos por
   ramo (§6–§7), nunca por improviso na portería.
4. **Portería custodia, não decide.** O cofre/quadro de chaves da portería é um
   ponto de custódia com contagem por turno; quem pode retirar cada classe de
   chave é política do sistema (§3.3), não critério do porteiro. Porteiro sem
   chave autorizada não "dá um jeito": escala (§11).
5. **Chave de emergência é lacrada, numerada e de abertura a dois.** Se existe
   cópia de emergência da unidade na portería/administração, ela vive lacrada
   (`emergencia_sellada`), abre só com dois responsáveis, notifica o
   proprietário e exige reposição/re-lacre registrado (§5). Chave de emergência
   solta no quadro é proibida por desenho.
6. **Chave mestra de unidades privadas, por padrão, não existe.** Se a
   copropiedad a tiver (construtora, sistema de mestragem), ela é classe
   própria com limites duros: nunca na portería em uso rotineiro, nunca com um
   só custódio, perda = troca de todas as fechaduras alcançadas (§2.4).
7. **Airbnb autorizado fecha o ciclo na chave.** Check-in entrega (ou ativa
   PIN), check-out devolve (ou bloqueia digital e abre fluxo de não devolução),
   limpeza entra em janela própria com credencial própria, PIN roda a cada
   hóspede (§7–§9). Sem registro de chave, o check-out não fecha limpo — fica
   pendência nomeada do anfitrião, não do hóspede seguinte.
8. **Código opaco, nunca o número do apartamento.** Etiqueta/QR/NFC da chave
   carrega só um código interno sem significado externo. Chave perdida na rua
   não pode dizer onde abre (§2.2, §12).

## 1. Brainstorm com vereditos (18 = 11 entra · 4 expansão · 3 recusado)

| # | Ideia | Veredito | Motivo / encaixe |
|---|---|---|---|
| K1 | Inventário `key_item` por unidade/zona com código opaco QR/NFC no chaveiro | **entra** | Sem inventário não há custódia; QR/NFC lido só pelo app (regra check-points) |
| K2 | Entrega/devolução como evento append-only com quem/quando/vínculo/estadia + foto/assinatura/PIN | **entra** | É a prova; reusa minuta M3 e hash-chain M34 |
| K3 | Cofre/quadro da portería com slots codificados e contagem na troca de turno | **entra** | Custódia física precisa de ritual verificável, não de confiança |
| K4 | Chave de emergência lacrada numerada, abertura a dois, notificação ao proprietário | **entra** | Emergência real existe; lacre torna o uso visível e contestável |
| K5 | PIN único por estadia com rotação automática e janela check-in/out | **entra** | Reuso de PIN entre hóspedes é a falha clássica do Airbnb |
| K6 | Credencial separada e temporária para limpeza/manutenção entre estadias | **entra** | Limpeza com a chave do hóspede mistura custódias e apaga responsabilidade |
| K7 | Fluxo de não devolução no check-out com prazos, bloqueio digital imediato e cobrança com base | **entra** | Sem fluxo, custo cai no anfitrião/PH por omissão |
| K8 | Registro de cópia autorizada/proibida, incl. chave codificada/patenteada | **entra** | Cópia invisível anula todo o resto do controle |
| K9 | Incidente de perda/roubo com decisão de troca de fechadura por risco e custo por ramo | **entra** | Decisão cara e urgente; precisa de regra antes do fato |
| K10 | Inventário periódico (turno/mensal/trimestral/anual + troca de administradora) | **entra** | Divergência descoberta cedo é incidente menor; tarde é troca de fechaduras |
| K11 | Templates M74 por evento de chave com opt-in e fallback M6 | **entra** | Proprietário/anfitrião precisam saber na hora (lacre, perda, não devolução) |
| K12 | Fechadura inteligente com log de aberturas sincronizado ao `key_custody_event` | **expansão** | Depende de hardware por conjunto; encaixe: origem `cerradura_inteligente` já prevista |
| K13 | Cofre inteligente / armário de chaves com abertura por PIN do porteiro e log próprio | **expansão** | Hardware FDE por implantação; o desenho de custódia não depende dele |
| K14 | Caixa de chave externa (lockbox) do anfitrião registrada e georreferenciada internamente | **expansão** | Realidade Airbnb; registrar existência/local interno sem expor no mapa público. Política pode proibir |
| K15 | Integração com chaveiro conveniado (orden de copia/cambio com preço tabelado) | **expansão** | Marketplace de fornecedores já desenhado; encaixe via `lock_change_order` |
| K16 | Rastreio GPS/Bluetooth de chaveiro | **recusado** | Vigilância desproporcional sobre pessoa; custódia registrada resolve. Reabrir só com decisão Julio + base legal |
| K17 | Gravar número da unidade/endereço na chave ou no chaveiro "para facilitar" | **recusado** | Chave perdida vira mapa para o furto; código opaco resolve sem risco |
| K18 | Bloqueio de acesso do morador ou débito automático por chave não devolvida | **recusado** | Sanção/cobrança automática proibida; fluxo humano com contestação (§7, §13) |

## 2. Inventário por unidade e por zona

### 2.1 Classes de chave (`key_class`, 12)

Catálogo fechado (migration de catálogo, não texto livre), rótulos es-CO:

| # | `key_class` | O que é | Dono típico | Custódia típica |
|---|---|---|---|---|
| 1 | `unidad_principal` | Chave física da porta da unidade (numerada internamente) | Proprietário (unidade) | Ocupante; cópia de emergência lacrada se houver |
| 2 | `buzon` | Caixa de correio da unidade | Proprietário | Ocupante |
| 3 | `deposito_parqueadero` | Depósito, parqueadero privado, jaula, cuarto útil | Proprietário | Ocupante |
| 4 | `control_garaje` | Controle remoto de garagem/portão (código rolante quando houver) | Proprietário/PH conforme regulamento | Ocupante; programável/revogável |
| 5 | `tag_tarjeta_nfc` | Tag/chaveiro/cartão NFC de acesso (portaría, ascensor, zonas) | PH (emite) / unidade (usa) | Pessoa do vínculo |
| 6 | `pin_cerradura_inteligente` | PIN de fechadura inteligente da unidade (item lógico) | Proprietário/anfitrião | Quem o vínculo/estadia autorizar, por janela |
| 7 | `zona_comun` | Zonas comuns abertas/controladas (gimnasio, piscina, salón de juegos…) | PH | Portería/staff; reserva quando aplicável |
| 8 | `amenidad_reservable` | Amenidade com reserva (salón social, BBQ, cancha) | PH | Portería → residente da reserva → portería |
| 9 | `cuarto_tecnico` | Salas técnicas (bombas, eléctrico, ascensores, telecom, basuras, planta) | PH | Staff/manutenção autorizada, janela curta |
| 10 | `oficina_porteria` | Oficina de administração, portería, archivo, bodega PH | PH/administradora | Administrador/staff nomeado |
| 11 | `maestra` | Chave mestra (unidades e/ou zonas) — ver limites §2.4 | PH/proprietários conforme origem | Cofre, duplo controle; nunca rotina |
| 12 | `emergencia_sellada` | Cópia de emergência da unidade lacrada (§5) | Proprietário (autoriza depósito) | Portería/administração, lacrada |

Fora do inventário, deliberadamente: chave de veículo do residente (não é da
PH nem da unidade), senha de Wi-Fi (M70), credencial QR/PIN de portería do 03
(`access_credential` — acesso de pessoa, não custódia de chave; as duas se
referenciam, não se fundem).

### 2.2 Identificação do item

Cada `key_item` tem: `coproperty_id`, classe, **código opaco** único no tenant
(ex.: `LLV-8F3K2`, sem unidade/endereço embutidos), unidade **ou** zona
(exatamente um dos dois, constraint), descrição es-CO, tipo de fechadura
(`convencional` / `codificada_patentada` / `inteligente` / `electronica`),
número de cópias conhecidas, estado (§3.1), custódio atual derivado do último
evento, foto do item (opcional, sem fundo identificável), e etiqueta QR +
opcionalmente tag NFC no chaveiro com o mesmo código — leitura só pelo app
(check-points), payload sem dado pessoal nem unidade.

Regras duras:

1. **Nenhuma chave sai do inventário por ser "só uma cópia".** Cópia nova =
   item novo ligado à mesma fechadura (`lock_id` lógico da unidade/zona), com
   origem registrada (§5.2/§6 de cópias — §6.1 deste documento).
2. Chave sem dono identificado no levantamento inicial entra como
   `borrador_registro` e **não pode ser entregue** até ser atribuída a
   unidade/zona e classe por humano (implantação FDE, §14.6).
3. Item digital (`pin_cerradura_inteligente`, `tag_tarjeta_nfc`,
   `control_garaje` programável) guarda só referência/hash — nunca o PIN nem o
   código em claro (§12).

### 2.3 Quantas chaves por unidade (política, não constante)

`key_policy` versionada por copropiedad (mesmo padrão da `occupancy_policy` do
03, com `legal_basis_ref` quando houver cobrança): nº padrão de jogos por
unidade na entrega inicial, se aceita depósito de chave de emergência lacrada,
se permite lockbox externa (K14), tarifa de reposição por classe **se aprovada**
(regulamento/ata/contrato — sem base, cobra-se custo real documentado, §6.3),
prazo de devolução pós-check-out, periodicidade de inventário (§10). Sem
política publicada, o sistema registra e reporta, mas não cobra tarifa
inventada.

### 2.4 Chave mestra: se existir, e seus limites

1. **Padrão recomendado: não ter mestra de unidades privadas.** A spec
   representa a que existir; não a cria nem a recomenda.
2. Mestra só de zonas comuns/técnicas é aceitável com custódia em cofre,
   retirada nomeada com janela e devolução no mesmo turno.
3. Mestra que abre unidade privada: custódia fora da portería (cofre da
   administração), **duplo controle** (dois responsáveis para retirar),
   uso só em emergência documentada ou ordem de autoridade, notificação ao
   proprietário afetado, e registro em ata de consejo da sua existência
   (existência é fato de governança; onde fica, não é dado de tela ampla).
4. Perda/roubo de mestra = incidente crítico: troca de **todas** as fechaduras
   alcançadas por ela, custo da PH/administradora conforme quem custodiava
   (§6.3), comunicação ao consejo e aos proprietários afetados. Não há
   "esperar aparecer".
5. Construtora que entrega sistema mestado: o handover de entrega do conjunto
   registra o fato, o alcance e o plano de eliminação/re-mestragem decidido
   pelo consejo — o sistema sinaliza mestra ativa de unidade como risco
   permanente no relatório de governança até ser eliminada.

## 3. Estados, custódia na portería e quem pode retirar

### 3.1 Estados do item (10)

`borrador_registro` → `disponible_custodia` ⇄ `entregada` · `sellada`
(emergência) · `bloqueada` (digital revogada) · `extraviada` · `robada` ·
`danada` · `retirada_cambio_cerradura` · `destruida` (terminal, com evidência).

Transição é sempre evento append-only (`key_custody_event`, 12 tipos:
`entrega`, `devolucion`, `traspaso_turno`, `apertura_sello`, `resellado`,
`copia_autorizada`, `perdida_reportada`, `hallazgo`, `bloqueo_digital`,
`cambio_cerradura`, `destruccion`, `inventario_verificado`), com ator, hora
`America/Bogota`, vínculo/estadia/engagement quando houver, e hash-chain
ancorada em M34 `audit_log` (mesmo padrão de `bond_event`/`access_event`).

### 3.2 Cofre/quadro da portería

- **Slots codificados** pelo código opaco do item (nunca "apto 301" no quadro
  visível); mapa slot→unidade só no app, com leitura mínima da portería (§12).
- Chave de unidade **solta** no quadro só existe se for a de emergência — e
  então não é solta, é lacrada (§5). Chave rotineira de unidade na portería
  (ex.: para limpeza recorrente autorizada pelo ocupante) exige autorização
  registrada do ocupante com vigência e finalidade; sem isso, portería não
  aceita a custódia.
- **Troca de turno = contagem**: porteiro que sai e que entra confirmam no app
  os itens em custódia (leitura QR/NFC em lote ou conferência por slot);
  divergência abre incidente antes de fechar o turno, não "amanhã vemos".
  É check-point de custódia, reusando o ritual de rondas.
- Acesso ao cofre/quadro: só staff de turno identificado (PIN próprio M52/M3);
  abertura sem evento correspondente é divergência de inventário (§10).

### 3.3 Quem pode retirar o quê (matriz de retirada)

| Classe | Retira | Autoriza | Janela |
|---|---|---|---|
| `unidad_principal`/`buzon`/`deposito_parqueadero` | Ocupante do vínculo ativo; hóspede da estadia; limpeza/manutenção com engagement | Proprietário/anfitrião/ocupante responsável conforme ramo (§4.2) | Vigência do vínculo/estadia/janela |
| `control_garaje`/`tag_tarjeta_nfc` | Pessoa do vínculo | Administrador emite; ocupante responsável pede | Vigência do vínculo |
| `pin_cerradura_inteligente` | Não se "retira": ativa-se para a estadia/janela | Proprietário/anfitrião | Janela §9 |
| `zona_comun`/`amenidad_reservable` | Residente da reserva, staff | Reserva M7 / administrador | Horário da reserva/turno |
| `cuarto_tecnico` | Staff/manutenção nomeada | Administrador/supervisor | Janela da ordem de trabalho |
| `oficina_porteria` | Staff nomeado | Administrador | Turno |
| `maestra` | Dois responsáveis juntos | Consejo/administrador conforme §2.4 | Evento único |
| `emergencia_sellada` | Dois responsáveis (§5) | Emergência documentada | Evento único + re-lacre |

Visitante (fora de ramo F1) **nunca** retira chave de unidade; se precisa
entrar, é o ocupante que autoriza a entrada pela portería (03 §2.6) ou vira
outro vínculo. Apoderado (F3) só retira se o mandato disser expressamente.

### 3.4 Estados do empréstimo/custódia temporária (`key_loan`, 8)

`solicitado` → `aprobado` → `entregado` → `devuelto` | `devuelto_con_novedad`
(dano, cópia suspeita, lacre violado) | `vencido` (passou a janela) →
`no_devuelto` (fluxo §7) · `cancelado` antes da entrega. Empréstimo sem
`valid_to`/janela não existe: custódia aberta é só a do ocupante principal
pela vigência do vínculo, e mesmo essa vence com o vínculo.

## 4. Entrega e devolução registradas

### 4.1 O registro mínimo (sem ele, não houve entrega)

Todo `entrega`/`devolucion` grava: item (leitura QR/NFC do chaveiro pelo app,
ou código digitado como fallback auditado), **quem entrega e quem recebe**
(pessoa do vínculo/estadia/engagement, não texto livre), **quando** (hora do
app, com marca online/offline e sincronização posterior idempotente — padrão
E-SD-06), **qual vínculo/estadia/ordem** justifica, janela de devolução
esperada, e **evidência**: foto do item na mão/quadro (opcional por política,
obrigatória em novidade), assinatura na tela ou PIN de quem recebe + PIN do
porteiro/staff. Huésped sem conta assina/PIN presencial; ninguém cria conta
para receber chave (03 §0.4.3).

Offline: app da portería guarda itens em custódia e empréstimos vigentes da
janela (72h, como credenciais do 03); evento offline sincroniza depois sem
perda; entrega offline de item que o servidor já marcou extraviado gera
conflito visível para humano, nunca sobrescrita silenciosa.

### 4.2 Quem entrega para quem, por ramo

| Situação | Entrega | Recebe | Autorização registrada |
|---|---|---|---|
| Proprietário residente (P1) recebe jogos iniciais | Administradora/construtora no handover | Proprietário | Ata de entrega da unidade |
| Proprietário não residente (P2) → arrendatario longo (I1) | Proprietário ou administradora por mandato | Arrendatario | Contrato/autorização; nº de jogos no handover M79 |
| Arrendatario → familiar/comodatario (I6/I5) | Arrendatario | Familiar | Declaração do responsável; proprietário notificado se política exigir |
| Anfitrião (I8) → hóspede Airbnb (I7) | Portería (custódia) ou anfitrião presencial, ou PIN (§9) | Hóspede do check-in | Estadia autorizada + check-in registrado |
| Ocupante → limpieza/manutenção recorrente | Portería (se custódia autorizada §3.2) ou ocupante | Pessoa/empresa nomeada | Autorização com vigência/finalidade |
| PH → staff/prestador (zonas/técnicas) | Portería/administrador | Staff/engagement | Ordem de trabalho/reserva |
| Fim de vínculo/estadia | Quem tinha | Portería/anfitrião/proprietário | Devolução fecha handover/check-out (§7) |

Proprietário não residente **não** retira chave da unidade arrendada por ser
dono: acesso dele é credencial própria registrada e, havendo arrendatario,
depende do contrato/autorização — ser proprietário não implica entrar (03
§2.1, eixo 3). Exceção: emergência (§5) e ordem de autoridade (§11).

### 4.3 Devolução com novidade

Dano, chave diferente da entregue (código não confere), lacre violado ou
suspeita de cópia → `devuelto_con_novedad`, foto obrigatória, item vai para
`danada`/quarentena lógica (não volta a circular) e abre incidente (§6) com
notificação ao responsável pela unidade. Portería registra o fato; não acusa
nem cobra na hora.

## 5. Chave de emergência lacrada

1. **Depósito é voluntário e do proprietário** (ou do arrendatario com
   autorização do proprietário registrada): ninguém é obrigado a deixar cópia
   na portería, e a recusa não gera sanção nem perda de serviço. Sem depósito,
   emergência se resolve por chaveiro/bombeiros (§11) — o desenho não finge
   que a PH tem chave de todo mundo.
2. **Lacre numerado**: envelope/caixa lacrada com número de lacre único,
   código opaco externo (sem unidade visível), foto do lacre no depósito,
   registro `key_emergency_seal` (nº lacre, item, quem depositou, quando,
   onde custodia). Lacre rompido/substituído sem evento = incidente crítico.
3. **Abertura só a dois**: dois responsáveis identificados (ex.: porteiro de
   turno + administrador/supervisor, ou administrador + consejero) confirmam
   no app com PIN próprio, motivo de emergência tipificado (`incendio`,
   `inundacion`, `riesgo_persona`, `orden_autoridad`, `dano_inminente`),
   foto do lacre antes/depois. Um só responsável em risco iminente a pessoa:
   abre, registra assim que possível e o caso vai a revisão humana — vida
   primeiro, processo logo depois, nunca o inverso.
4. **Notificação imediata ao proprietário** (e ao ocupante, se outro) por M74
   com opt-in; sem opt-in, canal oficial M6/telefone registrado — emergência
   não espera opt-in de marketing, mas também não vira spam: é aviso
   transacional do evento, com conteúdo mínimo (§13 templates).
5. **Reposição/re-lacre**: após o uso, a chave volta a lacre novo numerado em
   até 24h (política configurável), com o proprietário podendo optar por
   trocar a fechadura e depositar cópia nova, ou retirar o depósito. Enquanto
   não re-lacrada, o item fica `entregada` a custódio nomeado — nunca "no
   quadro".
6. **Conferência do lacre** entra no inventário periódico (§10): número do
   lacre confere sem abrir. Divergência = incidente + notificação ao
   proprietário no mesmo dia.

## 6. Cópia, perda/roubo/extravio e troca de fechadura

### 6.1 Cópia autorizada e proibida

| Tipo de fechadura | Cópia | Quem autoriza | Registro |
|---|---|---|---|
| Convencional da unidade | Permitida | Proprietário; arrendatario só com autorização do proprietário | Item novo, origem `copia_autorizada`, quem pediu/autorizou |
| **Codificada/patenteada** (tarjeta de propiedad, llave de seguridad) | Só com tarjeta/código do titular, em chaveiro autorizado pela marca | Titular da tarjeta (proprietário) | Idem + referência da tarjeta (sem guardar código em claro) |
| Zonas comuns/técnicas/oficina | Restrita | Administrador (consejo para mestra) | Idem; cópia fora disso é falta grave do staff (processo M25/faltas, humano) |
| Mestra | Proibida fora de decisão de consejo registrada | Consejo | Ata + inventário |
| Emergência lacrada | Proibida copiar durante custódia | — | Cópia detectada = incidente crítico |
| Controle de garagem clonável | Clonagem proibida; emite-se controle novo programado | Administrador | Item novo; clonado detectado é bloqueado/desprogramado |

Cópia feita por fora e descoberta (chave a mais na devolução, chaveiro que
avisa, uso indevido): registra-se o fato, o item entra no inventário como
`borrador_registro` até decisão do proprietário/administrador (regularizar ou
destruir com evidência), e a decisão de trocar a fechadura é do proprietário
com custo conforme §6.3. O sistema não presume má-fé: família que copia chave
para filho é regularização; cópia de ex-inquilino é risco.

### 6.2 Perda, roubo, extravio: fluxo

1. **Reporte** por quem custodiava (app, portería ou administrador) →
   `perdida_reportada`, item `extraviada`/`robada`, hora e circunstâncias
   mínimas. Reportar rápido nunca é punido por desenho; esconder é que vira
   falta (processo humano).
2. **Bloqueio digital imediato**: tag NFC, PIN e controle programável
   bloqueiam/desprogramam na hora (online; offline na sincronização, com
   janela curta de risco declarada). Chave física não bloqueia — passo 3.
3. **Decisão de troca de fechadura por risco** (humano decide, agente
   recomenda com a matriz): chave identificável com a unidade (etiqueta,
   junto a documento/endereço, roubo dirigido) → trocar já; código opaco sem
   contexto e perda em local distante → proprietário pode optar por não
   trocar, registrando a decisão e assumindo o risco por escrito no sistema.
   Mestra/emergência lacrada perdida → trocar sempre (§2.4.4).
4. **Roubo**: orientação de denúncia à autoridade pelo afetado; sistema guarda
   referência da denúncia se a parte a fornecer, sem exigir documento para
   bloquear/trocar — segurança não espera papel.
5. **Troca executada** (`lock_change_order`): chaveiro (conveniado ou do
   proprietário), novo cilindro/fechadura, itens antigos
   `retirada_cambio_cerradura`/`destruida`, jogos novos inventariados,
   emergência re-lacrada se houver depósito, PINs/tags reemitidos. Fechadura
   de zona comum/técnica segue o mesmo fluxo com dono PH.
6. **Achado posterior** (`hallazgo`): chave achada nunca volta a circular sem
   decisão registrada; se a fechadura já trocou, destrói-se com evidência.

### 6.3 Quem paga: custo e responsável por ramo

Regra geral: **paga quem custodiava quando perdeu**, com solidariedade e tetos
conforme contrato/regulamento; tarifa só se pré-aprovada e publicada
(`key_policy.legal_basis_ref`), senão custo real documentado (fatura do
chaveiro/fechadura). Cobrança é lançamento humano aprovado com contestação
(§12) — nunca débito automático, nunca bloqueio de acesso de quem mora.

| Cenário | Paga primeiro | Responde em última instância | Observação |
|---|---|---|---|
| Proprietário residente perde a sua | Proprietário | Proprietário | PH não subsidia chave privada |
| Arrendatario longo prazo perde | Arrendatario | Proprietário perante a PH se houver dano a bem comum; entre eles, contrato Ley 820 | Troca de cilindro da unidade é decisão do proprietário, custo do arrendatario conforme contrato |
| Hóspede temporário perde/não devolve | Anfitrião (perante a PH) | Hóspede perante o anfitrião (plataforma de reserva/depósito fora do sistema) | §7; PH nunca cobra direto do hóspede sem base |
| Limpeza entre estadias perde | Empresa/pessoa de limpeza (engagement) | Anfitrião que a contratou, se ela não responder | Credencial própria (§8) é o que torna isso atribuível |
| Manutenção/prestador perde chave técnica/zona | Prestador/empresa | PH executa a troca e repete o custo | Ordem de trabalho prevê responsabilidade |
| Administradora/staff perde em custódia da portería | Administradora/PH conforme contrato de administração | PH perante o proprietário, com repetição | Chave sumiu do cofre = falha de custódia, não do residente |
| Mestra perdida | Quem custodiava (PH/administradora) | PH | Troca de todas as alcançadas (§2.4.4) |
| Desgaste/quebra sem culpa (chave velha, fechadura no fim da vida) | Dono da fechadura (unidade ou PH) | Idem | Não é "perda"; é manutenção |
| Roubo com violência ao custódio | Seguro/contrato; sem culpa presumida | Conforme apólice/contrato | Sistema não transforma vítima em devedor automático |

Contador/revisor vê lançamento e natureza (reposicão, troca, tarifa), sem
acesso a detalhe de custódia de pessoa (§12 matriz).

## 7. Chave não devolvida no check-out (Airbnb e temporário)

Linha do tempo padrão (prazos em `key_policy`, configuráveis por copropiedad):

| Momento | Ação do sistema | Humano |
|---|---|---|
| Check-out registrado sem devolução | Empréstimo `vencido`; **PIN/tag/controle bloqueiam de imediato**; template M74 ao anfitrião e, se houver opt-in/canal, ao hóspede | Portería registra fato, sem reter bagagem/documento |
| +2h | Lembrete ao anfitrião com opções: hóspede devolve na portería, envia por mensageiro, ou assume troca | Anfitrião decide contato com hóspede |
| +24h | `no_devuelto`; caso aberto para administrador; recomendação de troca por risco (§6.2.3) | Administrador/anfitrião decidem trocar ou aguardar com risco registrado |
| Devolução tardia | `devolucion` com novidade de prazo; se fechadura já trocou, item destruído com evidência | Custo já incorrido não se desfaz por devolução tardia |
| Cobrança | Lançamento preparado (tarifa publicada ou custo real) para aprovação humana | Humano aprova; contestação §12; hóspede contesta via anfitrião/plataforma |

Diferença essencial: **credencial digital morre no check-out mesmo com
devolução física pendente** — hóspede que levou a chave não volta a entrar com
PIN/tag. E o próximo hóspede nunca recebe o mesmo PIN nem espera a chave
anterior: jogo reserva do anfitrião ou PIN novo (§9) destrava a operação; a
pendência é financeira/de risco, não operacional.

Check-out antecipado, late check-out autorizado e extensão de estadia movem a
janela do empréstimo e do PIN juntos — extensão sem registro não estende
chave.

## 8. Limpeza e manutenção entre estadias

1. **Janela própria**: engagement com início/fim (ex.: check-out 11:00 →
   limpeza 11:30–14:00 → próximo check-in 15:00), pessoa/empresa nomeada,
   unidade e finalidade. Fora da janela, credencial não vale.
2. **Credencial própria**: PIN de limpeza distinto do PIN do hóspede e do
   anfitrião, ou chave física emprestada à pessoa nomeada com
   entrega/devolução na portería. Nunca a chave "do hóspede" passando de mão
   em mão sem registro.
3. **Devolução fecha a janela**: limpeza devolve chave (ou PIN expira) e
   confirma conclusão; manutenção devolve e reporta novidade. Janela vencida
   sem devolução escala ao anfitrião/administrador no mesmo dia (template
   M74), não na próxima estadia.
4. **Acesso a zonas**: limpeza/manutenção só entra nas zonas da ordem
   (ex.: cuarto de basuras sim, gimnasio não), com leitura QR/NFC do
   check-point da zona quando houver — custódia de chave + presença no ponto
   se corroboram sem vigilância de pessoa.
5. Trabalhador de unidade recorrente (F2) segue o mesmo desenho com vigência
   maior e autorização do ocupante; direitos laborais são M72, chave é aqui.

## 9. Rotação de PIN/código entre hóspedes

1. **PIN único por estadia**, gerado aleatório (nunca data, nº da unidade,
   sequência do anterior), válido de check-in − tolerância a check-out +
   tolerância curta, e **morto no check-out registrado** mesmo dentro da
   tolerância. Reuso entre hóspedes é proibido por constraint de histórico
   (hash comparado, PIN em claro nunca gravado).
2. PINs simultâneos separados por papel: anfitrião/proprietário (permanente,
   trocável por ele), limpeza (por janela ou recorrente com rotação
   periódica), manutenção (por ordem), hóspede (por estadia). Código
   "da administração" compartilhado em fechadura privada é proibido; emergência
   é lacre (§5) ou chaveiro.
3. Fechadura inteligente **offline** (sem Wi-Fi/Zigbee): PIN temporário pode
   ser derivado por algoritmo com janela (código que expira sozinho) quando o
   hardware suporta; quando não suporta, a troca é presencial pelo anfitrião/
   limpeza e o sistema registra quem trocou e quando — sem fingir revogação
   remota que o hardware não faz. Bateria fraca/fechadura sem resposta gera
   tarefa ao anfitrião antes do próximo check-in, não surpresa na porta.
4. Tentativas erradas: rate-limit/bloqueio temporário da fechadura quando o
   hardware suporta + alerta ao anfitrião; portería não "testa PIN" de
   hóspede por telefone.
5. Controle de garagem e tag NFC do hóspede (quando a política permite):
   programados por estadia e desprogramados no check-out, mesmo ritual do PIN.

### 9.1 Linha do tempo Airbnb autorizado (integração com o 03)

`reserva/autorização (I7+I8)` → credencial futura + PIN programado (não ativo)
→ **check-in** na portería (QR/PIN do 03) → entrega de chave/PIN ativo +
template ao anfitrião → estadia (limpeza só se contratada na janela) →
**check-out** → devolução ou fluxo §7 + bloqueio digital + rotação de PIN →
janela de limpeza (§8) → unidade pronta. Notificações M74 em cada marco com
opt-in do anfitrião; hóspede recebe só o que o anfitrião enviar pelo canal dele
ou template transacional se tiver dado opt-in à PH. Curta **não** autorizada
não ganha fluxo de chave: sem vínculo I7 autorizado, portería não entrega
chave nem ativa PIN — o fato vira sinalização do 03 §2.8, sem bloqueio
automático de pessoa presente nem sanção automática.

## 10. Auditoria e inventário periódico

| Ritual | Frequência padrão | Quem | O que confere |
|---|---|---|---|
| Contagem de turno | Toda troca de turno da portería | Porteiros que sai/entra | Itens em custódia no cofre/quadro × sistema |
| Conferência de lacres | Semanal | Supervisor/administrador | Nº de lacre de cada emergência sem abrir |
| Inventário de custódia PH | Mensal | Administrador | Zonas/técnicas/oficina/mestra: item, estado, custódio |
| Inventário completo | Trimestral (amostra) e anual (100%) | Administrador + consejero/revisor | Todos os itens, cópias conhecidas, empréstimos vencidos |
| Inventário extraordinário | Troca de administradora/administrador, incidente crítico, ordem de consejo | Quem sai + quem entra + consejo | Entrega formal assinada (§11.12) |

Divergência (item some, lacre não confere, empréstimo vencido sem caso) abre
`key_incident` com prazo de esclarecimento; divergência não resolvida escala
ao consejo e, sendo chave de unidade, ao proprietário no mesmo dia. Relatório
de auditoria mostra agregados ao consejo (itens por classe/estado, vencidos,
incidentes) e detalhe só a quem o papel exige — lista de "quem tem chave de
qual apartamento" não circula. Trilha completa em M34: quem viu, quem
entregou, quem aprovou cobrança/troca.

## 11. Exceções (12 cenários, nenhum resolvido por improviso)

| # | Cenário | Fluxo desenhado |
|---|---|---|
| 11.1 | **Chave quebrada na fechadura** | Portería registra, isola a porta sem forçar; chaveiro do dono da fechadura (unidade/PH); custo por desgaste × mau uso (§6.3); fragmento fotografado; item `danada`, jogo novo inventariado |
| 11.2 | **Hóspede trancado fora** (chave dentro, PIN falhou) | Identidade conferida contra a estadia; anfitrião autoriza abertura (M74/app) ou vem presencial; emergência lacrada só se houver depósito e motivo tipificado — "esqueci a chave" sozinho não rompe lacre sem autorização do proprietário/anfitrião; chaveiro é alternativa do hóspede/anfitrião |
| 11.3 | **Emergência com chave lacrada** (fogo, inundação, pessoa em risco) | §5: abertura a dois (um só se risco iminente), notificação imediata, re-lacre em 24h, revisão humana posterior |
| 11.4 | **Porteiro sem chave** (não está no cofre, custódio não devolveu) | Porteiro não promete abertura: escala ao administrador/anfitrião, registra divergência, incidente de custódia; entrada só por quem tem chave autorizada ou chaveiro autorizado pelo dono |
| 11.5 | **Troca de administradora** | §11.12 abaixo |
| 11.6 | **Fechadura inteligente sem bateria/resposta** | Chave física de reserva do anfitrião/proprietário (inventariada) ou chaveiro; tarefa de bateria antes do próximo check-in; PIN não "ressuscita" por telefone |
| 11.7 | **Menor/pessoa vulnerável trancada dentro** | Emergência: autoridade/bombeiros + lacre se houver; sistema registra e notifica responsável; nunca espera autorização comercial |
| 11.8 | **Ordem de autoridade** (judicial, policía, bomberos) | Cumpre-se e registra-se: quem ordenou, referência, itens usados/entregues, notificação ao proprietário salvo proibição da ordem; vínculo `depositario_judicial` quando aplicável (03) |
| 11.9 | **Morte do ocupante / unidade em sucessão** | Chaves em custódia congelam para entrega só a herdeiro/albacea/autoridade com evidência; lacre não abre por pedido de familiar sem título; caso jurídico M22 |
| 11.10 | **Medida de proteção / separação** | Acesso/chave de quem a ordem afastou é revogado/bloqueado (digital já; física = troca de fechadura com custo conforme ordem/contrato); endereço/chave nova não vaza para a parte afastada (§12) |
| 11.11 | **Chave achada / devolvida por terceiro** | Portería recebe sem prometer recompensa, registra `hallazgo`, item em quarentena; dono decide regularizar/destruir; quem achou não recebe dado da unidade |
| 11.12 | **Entrega de chaves na troca de administradora/administrador** | Inventário extraordinário (§10) com ata assinada por quem sai, quem entra e consejo: itens PH, lacres conferidos sem abrir, mestra (se houver) com duplo controle, empréstimos abertos nomeados, divergências viram incidente com responsável — residente não perde acesso nem paga pela transição; link da administradora antiga cai (03 P-11) e custódias dela vencem no ato |

## 12. Privacidade, contestação e autonomia

**Privacidade Ley 1581.** Custódia de chave é dado de segurança: quem tem
chave de onde e quando é informação sensível na prática, mesmo não sendo dado
sensível formal. Minimização: portería vê item, classe, unidade/zona do
empréstimo vigente e nome de quem retira — não vê histórico de outras
unidades, cartera, contrato nem motivo de incidente alheio. Vizinho não vê
nada de chave alheia. Foto de evidência é do item/lacre, não da pessoa, salvo
assinatura presencial já prevista. Histórico de custódia de pessoa: retenção
padrão 24 meses após devolução (alinhado a `access_event` do 03), depois
agregado; incidente com cobrança segue retenção financeira/legal. Exportação
de lista de chaves é ação auditada com papel e motivo; plataforma só via
support session (03 P-14).

**Contestável:** cobrança de reposição/troca, atribuição de perda, novidade na
devolução, abertura de lacre, cópia tida como proibida, prazo de não
devolução. Dois níveis como no 03 §2.10 (N1 administrador, N2 consejo);
cobrança contestada não gera mora nem bloqueio de acesso enquanto pendente.

| Ação | Faixa | Quem fecha |
|---|---|---|
| Vencer empréstimo/PIN por janela, lembrete de devolução, bloquear digital no check-out/vencimento, contagem de turno divergente → incidente | A (reversível verificável) | Agente, auditado |
| Preparar lançamento de reposição, dossiê de perda, recomendação de troca por risco, minuta ao anfitrião | B (aprovação humana) | Humano aprova, agente executa |
| Cobrar, trocar fechadura de unidade, abrir lacre fora de emergência, destruir chave de terceiro, sancionar staff/residente, decidir disputa de custódia | C (nunca autônoma) | Humano com papel decide e assina |

## 13. Matriz de todas as partes (19)

Leitura como no 03 §3: cada linha vira permissão (`PK-*`), tela (`TK-*`,
§14.4) ou teste (`LLA-T*`, §14.7). Ramo indicado: **P** proprietários,
**I** inquilinos, **F** fora de ramo, **G** governança/operação.

| # | Parte (ramo) | Interesses | Direitos | Deveres | Vê · Decide · Paga · Arrisca · Contesta | Destino |
|---|---|---|---|---|---|---|
| 1 | Proprietário residente (P) | Controlar quem entra na sua casa | Saber custódias da sua unidade, autorizar cópia/emergência, ser notificado de lacre/perda | Guardar jogos, reportar perda, pagar o que perder | Vê sua unidade · Decide cópia/depósito/troca · Paga suas perdas · Arrisca cópia invisível · Contesta cobrança/lacre | PK-01, TK-RES-01..02, LLA-T01 |
| 2 | Proprietário não residente (P) | Unidade segura sem morar nela | Idem + saber jogos com arrendatario/anfitrião | Autorizar por escrito, responder solidariamente onde couber | Vê custódia (não a vida do inquilino) · Decide cópia/troca · Paga se inquilino falha perante PH · Arrisca ex-inquilino com chave · Contesta | PK-02, TK-RES-01, LLA-T02 |
| 3 | Arrendatario longo prazo (I) | Morar sem dono entrando, jogos completos | Receber jogos no handover, privacidade, contestar custo | Devolver no fim, reportar perda, não copiar sem autorização | Vê seus jogos · Decide visitas (não cópia) · Paga perda própria · Arrisca custo de troca · Contesta | PK-03, TK-RES-01, LLA-T03 |
| 4 | Hóspede temporário (I) | Entrar/sair sem burocracia | Chave/PIN da estadia, dado mínimo, não ser retido na portería | Devolver no check-out, não copiar/compartilhar PIN | Vê só regras/credencial · Decide nada · Paga ao anfitrião (fora) · Arrisca custo via anfitrião · Contesta via anfitrião/admin | PK-04, TK-POR-02, LLA-T04 |
| 5 | Anfitrião/operador de curta (I8) | Girar estadias sem perder chave nem PIN | Fluxo de não devolução, PIN por estadia, janela de limpeza | Jogos reserva, rotação, responder perante a PH pelo hóspede | Vê suas unidades/estadias · Decide troca/cobrança ao hóspede · Paga primeiro · Arrisca perda/roubo · Contesta lançamento | PK-05, TK-RES-03..04, LLA-T05 |
| 6 | Familiar/comodatario (I) | Acesso como morador, não favor | Jogo próprio registrado, privacidade | Devolver ao fim do vínculo, não copiar | Vê seu jogo · Decide visitas no teto · Paga perda própria conforme acordo · Arrisca depender do responsável · Contesta dado/custo | PK-06, TK-RES-01, LLA-T06 |
| 7 | Visitante (F) | Entrar rápido | Não entregar documento por chave que não recebe | Identificar-se proporcionalmente | Vê nada · Decide nada · Paga nada · Arrisca espera · Contesta coleta excessiva | PK-07, TK-POR-01, LLA-T07 |
| 8 | Trabalhador de unidade (F) | Trabalhar com acesso digno e horário claro | Credencial própria, não ser acusado sem registro | Devolver/encerrar janela, não copiar | Vê sua credencial · Decide nada · Paga só perda atribuída com processo · Arrisca informalidade do empregador · Contesta | PK-08, TK-POR-03, LLA-T08 |
| 9 | Empresa/pessoa de limpeza entre estadias (F/G) | Entrar na janela, sair sem pendência | Janela e credencial próprias, pagamento fora do sistema | Devolver no fim da janela, reportar novidade | Vê janela/unidade da ordem · Decide nada na PH · Paga perda própria · Arrisca acusação sem registro (o registro protege) · Contesta | PK-09, TK-POR-03, LLA-T09 |
| 10 | Manutenção/prestador (G) | Acessar zona técnica e concluir ordem | Chave da zona na janela, check-point claro | Devolver no turno, não copiar, reportar dano | Vê ordem/zona · Decide técnica · Paga perda própria · Arrisca custo de troca técnica · Contesta | PK-10, TK-CON-03, LLA-T10 |
| 11 | Chaveiro/cerrajero (G) | Ordem clara, pagamento, não abrir sem autorização | Receber ordem com autorizante identificado | Só abrir/copiar com autorização/tarjeta, faturar custo real | Vê ordem/endereço da ordem · Decide técnica · Paga nada · Arrisca responsabilidade por abertura indevida · Contesta via contrato | PK-11, TK-CON-04, LLA-T11 |
| 12 | Portería/vigilância (G) | Turno seguro, decisão em segundos | Ver mínimo, escalar dúvida, não ser juiz | Custodiar, contar turno, registrar, não cobrar/reter documento | Vê custódia do turno · Decide entrega pela regra · Paga nada · Arrisca erro/agressão (desenho tira julgamento) · Contesta instrução contrária à regra | PK-12, TK-POR-01..04, LLA-T12 |
| 13 | Administrador (G) | Operar com evidência e fila clara | Validar, abrir incidente, aprovar lançamento com segregação | Sigilo, prazos, não aprovar o próprio ato | Vê inventário do tenant · Decide N1/troca PH · Paga nada · Arrisca erro auditado · Contesta ao consejo | PK-13, TK-CON-01..05, LLA-T13 |
| 14 | Administradora (G) | Escala multi-conjunto sem misturar custódias | Operar conjuntos com link ativo | Isolamento, entrega formal na saída (§11.12) | Vê só tenants vinculados · Decide operação delegada · Paga perda em sua custódia · Arrisca perder link · Contesta via contrato | PK-14, TK-ADM-01..02, LLA-T14 |
| 15 | Consejo (G) | Governar risco (mestra, lacres, incidentes) sem virar porteiro | Agregados, decidir N2 e existência de mestra | Devido processo, não expor lista de chaves | Vê agregados/casos · Decide política/mestra/N2 · Paga nada · Arrisca decisão sem processo · Contesta como proprietário | PK-15, TK-GOB-01..02, LLA-T15 |
| 16 | Vizinhos (G) | Segurança do conjunto, regra igual | Saber política, PQRS com fato | Não vigiar quem tem chave alheia | Vê política/agregado · Decide via assembleia · Paga cuota · Arrisca insegurança coletiva · Contesta omissão | PK-16, TK-RES-02, LLA-T16 |
| 17 | Plataforma GestiaPH (G) | Produto íntegro, não ser parte do conflito | Operar SaaS, agregado anonimizado | RLS regra C, Ley 1581, nunca sanção automática | Vê metadado · Decide produto · Paga infra · Arrisca vazamento de lista de chaves · Contesta via contrato | PK-17, TK-PLA-01..02, LLA-T17 |
| 18 | Contador/revisor fiscal (G) | Lançamento de reposição/troca auditável | Ler financeiro de chaves, trilha | Sigilo, não alterar lançamento | Vê valores/natureza · Decide classificação · Paga nada · Arrisca fecho errado · Contesta ao administrador | PK-18, TK-PRO-C-01, LLA-T18 |
| 19 | Autoridade/emergência (policía, bomberos, juez) (G) | Cumprir ordem, salvar vida/patrimônio | Requerer/abrir pelo canal legal | Devido processo, proporcionalidade | Vê só o requerido · Decide fora do sistema · Paga nada · Arrisca — · Contesta — (sistema cumpre e registra) | PK-19, TK-CON-05, LLA-T19 |

## 14. Spec delta (sobre o M79 do 03 — não é módulo novo)

Controle de chaves é **subdomínio do M79** (eixo 3, acesso físico), consumindo
M3 portería/minuta, M7 reservas, M8/M9 cobrança, M18 handover/inventário, M25
convivencia, M34 audit_log, M52 staff, M74 notificações e check-points
QR/NFC. Não cria papel novo para hóspede/limpeza: credencial e empréstimo
derivam de vínculo/engagement.

### 14.1 Tabelas: 10 novas, 4 estendidas, RLS regra C

Novas (todas com `coproperty_id`, `ENABLE + FORCE ROW LEVEL SECURITY`,
policies **`TO gestiaph_app`** sem exceção, grants mínimos, FK composta
`(id, coproperty_id)`):

| # | Tabela | Conteúdo essencial |
|---|---|---|
| 1 | `key_policy` | Versões da política §2.3 (jogos padrão, aceita lacre/lockbox, tarifas com `legal_basis_ref`, prazos, inventário) |
| 2 | `key_item` | Classe (12), código opaco único no tenant, `unit_id` XOR `zone_id`, `lock_ref`, tipo de fechadura, estado (10), origem/cópia de, foto ref |
| 3 | `key_loan` | Item, vínculo/estadia/engagement/reserva (exatamente uma justificativa), quem retira, janela, estado (8), evidência refs |
| 4 | `key_custody_event` | Append-only: tipo (12), ator, contraparte, hora, online/offline, idempotency key, foto/assinatura ref, hash-chain M34 |
| 5 | `key_emergency_seal` | Item, nº de lacre único, depositante, custódia, estado do lacre, aberturas/re-lacres refs |
| 6 | `key_copy_authorization` | Item/fechadura, autorizante, tipo de fechadura, tarjeta ref (sem código em claro), item resultante |
| 7 | `key_incident` | Tipo (perda/roubo/dano/divergência/lacre/cópia), item, custódio, risco, decisão, responsável pelo custo, estado, contestação ref |
| 8 | `lock_change_order` | Fechadura, motivo/incidente, chaveiro, custo documentado, itens retirados/novos, quem aprovou, lançamento M8 ref |
| 9 | `key_inventory_audit` | Tipo (turno/lacre/mensal/completo/extraordinário), responsáveis, período, resultado, ata ref |
| 10 | `key_inventory_line` | Item × conferido/divergente, lacre conferido, observação, incidente gerado |

Estendidas: `occupancy_handover` (+ jogos entregues/devolvidos por item,
pendência de chave); `access_credential` (+ `key_item_id` quando PIN/tag é o
item lógico); `unit` (+ `lock_kind` predominante e aceita depósito de
emergência, derivado da política); minuta/`visitor_log` (+ referência ao
evento de custódia da mesma passagem pela portería).

Invariantes de banco: código opaco único por tenant; item com unidade XOR
zona; empréstimo exige justificativa e janela; item `extraviada/robada/
destruida/retirada` não pode ser entregue; lacre aberto exige dois atores
distintos salvo flag de risco iminente com revisão pendente; PIN nunca em
claro (só hash, histórico de hashes por fechadura para proibir reuso);
`key_custody_event` sem `UPDATE`/`DELETE` para `gestiaph_app`; escopo de
unidade na policy do residente (03 §4.3.8); nenhuma tabela guarda código de
tarjeta patenteada, PIN em claro ou lista exportável sem auditoria.

### 14.2 Contratos Zod (16) — `packages/contracts/src/llaves.ts`

`KeyClass` (12) · `KeyItemStatus` (10) · `KeyLoanStatus` (8) ·
`CustodyEventType` (12) · `KeyPolicy` · `KeyItemCreate` · `KeyItemDetail` ·
`KeyLoanCreate` · `KeyCustodyHandover` (entrega/devolução com evidência) ·
`EmergencySealDeposit` · `EmergencySealOpen` (dois atores/motivo) ·
`CopyAuthorization` · `KeyIncidentReport` · `LockChangeOrder` ·
`InventoryAudit` · `KeyChargePrepare` (lançamento preparado, aprovação
humana). Erros tipados: `key_not_in_custody`, `key_item_blocked`,
`loan_window_expired`, `seal_two_person_required`, `copy_not_authorized`,
`pin_reuse_forbidden`, `inventory_divergence`. Campos es-CO na API do tenant.

### 14.3 Rotas (22)

Base `/v1/coproperties/:copropertyId/ocupacion/llaves` (confirmar prefixo real
na implementação, como no 03 §4.5). Contestação reusa a rota do 03.

| # | Rota | Quem |
|---|---|---|
| 1 | `POST /items` · 2 `GET /items?unitId&zoneId&class&status` · 3 `GET /items/:id` | Admin; leitura escopada PK-* |
| 4 | `POST /items/:id/copias` | Autorizante §6.1 |
| 5 | `POST /prestamos` · 6 `POST /prestamos/:id/entregar` · 7 `POST /prestamos/:id/devolver` | Portería/admin/anfitrião conforme §4.2 |
| 8 | `GET /porteria/custodia` · 9 `POST /porteria/traspaso-turno` | Portería de turno |
| 10 | `POST /emergencia/depositar` · 11 `POST /emergencia/:sealId/abrir` · 12 `POST /emergencia/:sealId/resellar` | Proprietário deposita; dois responsáveis abrem |
| 13 | `POST /incidentes` · 14 `POST /incidentes/:id/resolver` | Custódio reporta; humano resolve |
| 15 | `POST /cambios-cerradura` · 16 `POST /cambios-cerradura/:id/completar` | Admin/proprietário + chaveiro |
| 17 | `POST /items/:id/bloquear-digital` · 18 `POST /pin/rotar` | Admin/anfitrião; rotação também automática no check-out |
| 19 | `GET /politica` · 20 `POST /politica/versiones` | Leitura ampla; escrita consejo/admin |
| 21 | `POST /inventarios` · 22 `POST /inventarios/:id/cerrar` | Admin/consejo/revisor conforme tipo |

### 14.4 Telas por contexto (22; hóspede: 0 telas)

| Contexto | Telas |
|---|---|
| Plataforma (2) | TK-PLA-01 adoção/custódia agregada por tenant · TK-PLA-02 support session escopo llaves |
| Administradora (2) | TK-ADM-01 incidentes/empréstimos vencidos multi-conjunto · TK-ADM-02 entrega de chaves no traspaso (§11.12) |
| Condomínio/admin (5) | TK-CON-01 inventário por unidade/zona · TK-CON-02 custódia e empréstimos · TK-CON-03 zonas técnicas/ordens · TK-CON-04 incidentes, cópias e cambios de cerradura · TK-CON-05 lacres de emergência e entregas a autoridade |
| Portería (4) | TK-POR-01 entregar/devolver (QR/NFC/PIN) · TK-POR-02 check-in/out com chave · TK-POR-03 janela limpeza/manutenção · TK-POR-04 contagem de turno e divergências |
| Governo/consejo (2) | TK-GOB-01 política de chaves e mestra · TK-GOB-02 auditoria/inventários e contestação N2 |
| Residente/anfitrião (4) | TK-RES-01 minhas chaves e custódias · TK-RES-02 política e autorizar cópia/depósito · TK-RES-03 estadias: chave/PIN/limpeza · TK-RES-04 incidentes e contestar cobrança |
| Profissional-condomínio C (2) | TK-PRO-C-01 contador: reposições/cambios · TK-PRO-C-02 abogado do conjunto: incidente/caso |
| Profissional-residente R (1) | TK-PRO-R-01 abogado do residente: defesa em cobrança/incidente do cliente |

Navegação de inventário por **ramo primeiro** quando a chave é de unidade
(Propietarios | Inquilinos | Fuera de rama, como no 03) e por zona quando é
da PH — chave sem ramo nem zona não existe.

### 14.5 Templates M74 (14; WhatsApp Baileys com opt-in, fallback push/email/M6)

Conteúdo mínimo, es-CO, sem endereço completo nem código de chave/PIN no
template (PIN só pelo canal do anfitrião, 03 §2.6):

| # | Evento | Para | Exemplo es-CO |
|---|---|---|---|
| 1 | Entrega a hóspede | Anfitrião | "Check-in registrado y llave entregada en portería." |
| 2 | Devolução no check-out | Anfitrião | "Check-out con llave devuelta. PIN de la estadía desactivado." |
| 3 | Não devolução (check-out) | Anfitrião | "La llave no fue devuelta en el check-out. El PIN ya fue bloqueado." |
| 4 | Não devolução +24h | Anfitrião/admin | "Llave sin devolver hace 24 h. Revise el caso y la decisión de cambio de cerradura." |
| 5 | Abertura de lacre de emergência | Proprietário/ocupante | "Se abrió el sello de emergencia de su unidad por un evento registrado. Revise el detalle en la app." |
| 6 | Re-lacre concluído | Proprietário | "Su llave de emergencia fue resellada con un nuevo número de sello." |
| 7 | Perda/roubo reportado | Proprietário/anfitrião/admin | "Se reportó la pérdida de una llave de su unidad. El acceso digital fue bloqueado." |
| 8 | Troca de fechadura concluída | Proprietário/ocupante | "Cambio de cerradura completado y juegos nuevos registrados." |
| 9 | Janela de limpeza abre/fecha | Anfitrião/limpeza | "Ventana de limpieza abierta/cerrada para la unidad." |
| 10 | Limpeza sem devolução | Anfitrião/admin | "La ventana de limpieza venció sin devolución de llave." |
| 11 | Empréstimo de zona/técnica vencido | Admin/supervisor | "Préstamo de llave de zona vencido sin devolución." |
| 12 | Divergência de inventário/lacre | Admin/consejo (+proprietário se unidade) | "Divergencia en inventario de llaves. Caso abierto para revisión." |
| 13 | Cobrança preparada/aprovada | Responsável pelo custo | "Cargo por reposición/cambio de cerradura listo para su revisión. Puede contestarlo." |
| 14 | Troca de administradora: inventário | Consejo/admin que entra | "Inventario extraordinario de llaves programado por cambio de administración." |

### 14.6 Seed es-CO (14 cenários) e implantação FDE

1. Proprietário residente com 2 jogos + lacre de emergência. 2. Arrendatario
longo com handover de 3 jogos. 3. Airbnb autorizado: PIN por estadia +
limpeza em janela. 4. Check-out sem devolução + bloqueio digital. 5. Perda de
arrendatario com troca de cilindro. 6. Chave codificada/patenteada com
tarjeta. 7. Mestra só de zonas comuns em cofre. 8. Copropiedad sem mestra de
unidades e sem depósito de emergência (recusa registrada). 9. Controle de
garagem desprogramado no fim do vínculo. 10. Zona técnica com ordem de
manutenção e devolução no turno. 11. Divergência de contagem de turno.
12. Lacre aberto em inundação + re-lacre. 13. Troca de administradora com ata
de inventário. 14. Chave achada em quarentena destruída com evidência.

Implantação: levantamento físico assistido (FDE) item a item com foto e
código opaco; chave desconhecida entra `borrador_registro` (§2.2.2) e só
circula após atribuição humana — inventário inventado no escritório é pior
que inventário incompleto declarado.

### 14.7 Testes (44)

**Por parte da matriz (19):** LLA-T01 proprietário autoriza cópia/depósito e é
notificado de lacre · T02 não residente não retira chave de unidade arrendada
· T03 arrendatario sem cópia sem autorização · T04 hóspede sem conta recebe/
devolve e PIN morre · T05 anfitrião responde primeiro na não devolução · T06
familiar revogável com devolução pendente visível · T07 visitante nunca
retira chave · T08 trabalhador só na janela · T09 limpeza com credencial
própria atribuível · T10 manutenção só zona da ordem · T11 chaveiro sem
autorização/tarjeta negado · T12 portería sem histórico alheio/cartera · T13
segregação aprovar cobrança ≠ quem registrou · T14 traspaso de administradora
com ata e residente intacto · T15 consejo agregado sem lista de chaves · T16
vizinho sem custódia alheia · T17 plataforma sem leitura fora de support
session · T18 contador sem detalhe de pessoa · T19 entrega a autoridade
registrada.
**Cross-tenant/cross-role (8):** T20 item de outro tenant invisível (RLS) ·
T21 policy nova sem `TO gestiaph_app` falha (regra C) · T22 residente troca
`unit_id` → 0 linhas · T23 portería de outro conjunto não entrega · T24
administradora sem link ativo negada · T25 classe R não lê incidente de
terceiro · T26 código opaco não contém unidade/endereço · T27 exportação de
lista exige papel+motivo e audita.
**Domínio/Airbnb/offline (17):** T28 entrega sem vínculo/estadia/ordem
rejeitada · T29 empréstimo sem janela rejeitado · T30 item extraviado não
entrega · T31 lacre com um ator negado, risco iminente abre com revisão ·
T32 lacre divergente abre incidente e notifica · T33 cópia patenteada sem
tarjeta negada · T34 PIN reusado entre estadias rejeitado · T35 PIN morre no
check-out e limpeza usa PIN próprio · T36 não devolução bloqueia digital já e
física segue fluxo §7 · T37 tarifa sem `legal_basis_ref` não cobra, custo
real documentado sim · T38 cobrança contestada sem mora/bloqueio · T39 perda
de mestra exige troca de todas as alcançadas · T40 contagem de turno
divergente bloqueia fecho limpo do turno · T41 entrega offline sincroniza
idempotente e conflito é visível · T42 vencimento de vínculo/estadia vence
empréstimo junto · T43 hash-chain de `key_custody_event` íntegra sem
UPDATE/DELETE · T44 curta não autorizada não entrega chave nem ativa PIN.

### 14.8 Épicos e estimativa (sem-equipe, como no 03 §4.9)

| Épico | Conteúdo | Dono C | Sem-equipe |
|---|---|---|---|
| E-LLA-01 Fundação inventário/custódia | Tabelas 1–4, RLS regra C, contratos, rotas 1–9/19–20, seed 1–2/7–8 | Database (+SD) | 2,5 |
| E-LLA-02 Portería entrega/devolução offline | QR/NFC app, foto/assinatura/PIN, contagem de turno, telas TK-POR-*, seed 10–11 | FDE (+SEG) | 2,0 |
| E-LLA-03 Airbnb: PIN, limpeza, não devolução | Rotas 17–18, fluxo §7–§9, templates 1–4/9–10, seed 3–4 | System Designer (+FDE) | 1,5 |
| E-LLA-04 Emergência, cópia, perda e troca | Tabelas 5–8, rotas 4/10–16, custo por ramo, seed 5–6/12/14 | Security (+DB) | 1,5 |
| E-LLA-05 Auditoria, inventário e telas | Tabelas 9–10, rotas 21–22, 22 telas, privacidade/retenção, seed 13 | Design Patterns (+SD) | 1,5 |
| **Total** | | | **9,0** |

**Corte vendável = E-LLA-01 + E-LLA-02 = 4,5 sem-equipe** (inventário,
custódia na portería e entrega/devolução provada), acoplável ao corte do M79
(03 §4.9). Migration em **4 fatias** na fila viva, sem slot prometido:
F1 política+item · F2 empréstimo+evento+portaría · F3 lacre+cópia+incidente+
troca · F4 inventário/auditoria — cada fatia nasce `TO gestiaph_app` com
teste LLA-T21.

### 14.9 Gate jurídico CO (8 perguntas — antes de prometer ao cliente)

Desenho de produto, não assessoria jurídica; nenhuma resposta presumida no
código, ponto de variação nomeado:

| # | Pergunta | Se a resposta for X, muda |
|---|---|---|
| Q1 | PH pode exigir depósito de chave de emergência ou cópia na portería? | §5.1 voluntário vira exigência só com base em regulamento |
| Q2 | Tarifa de reposição/troca: natureza e teto válidos (regulamento/ata/contrato)? | `key_policy` tarifas e lançamento §6.3 |
| Q3 | Arrendatario: quem paga troca de fechadura por perda e por desgaste (Ley 820)? | Matriz §6.3 linha arrendatario |
| Q4 | Abertura de unidade em emergência sem consentimento: alcance e prova exigida? | §5.3/§11.3 motivos e revisão |
| Q5 | Chave mestra de construtora/PH sobre unidades: licitude e eliminação? | §2.4 plano de eliminação |
| Q6 | Lockbox externa de anfitrião: PH pode proibir/regular por regulamento? | K14 e `key_policy` |
| Q7 | Retenção de histórico de custódia e foto de evidência (Ley 1581)? | §12 prazos |
| Q8 | Responsabilidade da administradora por chave perdida em custódia da portería? | §6.3 e contrato de administração |

### 14.10 Decisões do Julio (nenhuma trava o corte vendável)

1. Depósito de emergência: incentivar no onboarding (recomendado) vs. só
   oferecer quando pedirem.
2. Lockbox externa de anfitrião: permitir registrada (K14) vs. proibir por
   política padrão sugerida.
3. Cofre inteligente de chaves (K13): piloto em um conjunto vs. expansão
   distante.
4. Mestra de zonas comuns: manter com duplo controle vs. eliminar na
   implantação onde existir.

---

## Números crus

Brainstorm **18** (11 entra · 4 expansão · 3 recusado) · classes de chave
**12** · estados do item **10** · estados do empréstimo **8** · tipos de
evento de custódia **12** · cenários de exceção **12** · matriz de partes
**19** · tabelas **10 novas + 4 estendidas**, RLS regra C `TO gestiaph_app` ·
contratos Zod **16** · rotas **22** · telas **22** nos 7 contextos (hóspede:
0) · templates M74 **14** · seed es-CO **14** cenários · testes **44** ·
épicos **5**, **9,0 sem-equipe**, corte vendável **4,5** · migration em
**4 fatias** na fila viva, sem slot prometido · gate jurídico CO **8**
perguntas · decisões do Julio **4**, nenhuma travando o corte vendável.

*Fim da entrega 04d. Nenhum outro arquivo foi alterado.*
