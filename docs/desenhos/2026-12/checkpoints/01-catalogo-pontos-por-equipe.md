# GestiaPH — Check-points QR: catálogo de pontos verificáveis por equipe (frente 1/3)

**Assinam:** System Designer C + FDE C (carta `gestiaph-time-papeis.md`, autonomia total).
**Data:** 2026-12-12. **Ordem do Julio:** ao configurar o condomínio, cada edifício recebe QR em
todos os pontos verificáveis por equipe — serviços gerais/limpeza (entradas das torres, áreas
comuns, escadarias, hall de cada andar), segurança/vigilância (extintores, câmeras, portas, salas
de máquinas dos elevadores), manutenção/técnico, portería, jardinería, piscina, administração,
SG-SST/brigada — exemplos como piso, não teto. Esta frente entrega o **catálogo** (o quê, quem,
com que frequência e para onde vai a ocorrência). Modelo de dados/anti-fraude e UX de campo são
as frentes 2/3; aqui ficam só os ganchos que elas precisam respeitar (§8).
**Contexto reusado, sem duplicar:** manutenção preventiva
(`gestiaph-manutencao-preventiva-relatorio.md` + `../manutencao/`),
blueprint `../blueprint/`, serviços das administradoras (88 serviços),
paridade (Munily vende rondas QR/NFC — paridade exige; multi-equipe é a superação).
Português pt-BR; termos de produto em es-CO.

## Números crus

```
Tipos de ponto catalogados      95  (13 ASE · 16 SEG · 22 MAN · 9 POR · 7 JAR · 7 PIS · 9 ADM · 12 SST)
Conjunto-tipo (2 torres × 10 pisos, §6)
  placas QR físicas             173
  atribuições instância×equipe  356   (≈2,1 checklists por placa — 1 QR, vários donos)
  leituras/dia (média)          ≈163  (ASE 48 · SEG 79 · MAN 6 · POR 14 · JAR 3 · PIS 8 · ADM 3 · SST 1)
  tempo de verificação/dia      ≈4,1 h somadas todas as equipes (≈1,5 min/leitura média)
  pico mensal (inspeções)       +≈103 leituras se concentrar num dia (escalonar por semana, §6)
Ativo existente reusado         50 dos 95 tipos (20 ativo-equipo + 30 sistema/zona) penduram em ativo/sistema/zona do preventivo (M23/M11)
Ponto puro novo                 45 tipos (presença/inspeção, ligados ao espaço M67 — sem ativo inventado)
```

## 1. Decisões de desenho (valem para as frentes 2/3)

1. **Um QR físico, vários checklists.** A placa do hall do piso serve ASE (diário), SEG (ronda
   noturna) e SST (sinalização trimestral). Quem escaneia vê só o checklist da sua equipe/turno.
   Placa por equipe no mesmo lugar é proibido: vira parede de QR e ninguém sabe qual vale.
2. **Ativo é o mesmo objeto.** Extintor, ascensor, bomba, planta, câmera (sistema CCTV), portón:
   o QR do check-point **é** o `qr_token` do ativo M23/M11 já desenhado no preventivo. Check-point
   é um *tipo de verificação* sobre o ativo, não um cadastro paralelo. Inspeção mensal de
   extintor (SEG) e recarga anual (fornecedor via OT) leem o mesmo QR e escrevem no mesmo ativo.
3. **Ponto puro não inventa ativo.** Hall, escadaria, perímetro, jardim: ponto de presença/
   inspeção ligado ao espaço (M67: torre/piso/zona), sem ficha de patrimônio, garantia ou vida
   útil. Se um dia ganhar equipo (ex.: DEA), promove-se a ativo e o QR não muda.
4. **Check-point ≠ OT ≠ certificação.** Leitura normal = registro leve (presença + checklist
   ok). Item não-ok gera ocorrência roteada (§3). Certificação legal (ascensor, RCI, portón,
   tanque) continua fechando só com certificado na OT do preventivo — nenhum check-point
   substitui organismo acreditado/bomberos.
5. **Foto com política, não por reflexo.** `S` = obrigatória em toda leitura (poucos pontos,
   onde a foto *é* a prova); `C` = condicional, obrigatória se qualquer item for não-ok
   (antes/depois quando corrigir na hora); `N` = não rotineira (privacidade/velocidade —
   ex.: monitor CCTV, posto de portería), mas ocorrência aberta a partir dela sempre pede foto.
6. **Tempo estimado = verificação/registro**, não execução do serviço. Limpar o hall leva
   15 min; provar que limpou e checar 5 itens leva ~1 min. Sem essa distinção o catálogo
   parece inviável e a equipe abandona na primeira semana (FDE).
7. **Frequência é default editável** por copropiedad (regulamento, contrato de aseo/vigilância,
   temporada), com piso legal onde a norma manda (piscina diária, extintor mensal, COPASST).
   `no aplica` justificado segue a regra do preventivo: justificativa + aprovador + visível.
8. **Privacidade e segurança física da placa:** QR de banheiro/vestier fica **na porta, fora**;
   nenhum ponto dentro de unidade privada; placa em cuarto técnico não expõe dado do sistema
   (token opaco, frente 2); câmera se verifica por zona/poste e pelo monitor, não subindo em
   escada para escanear câmera de teto.

## 2. Equipes donas (cargos M52, não pessoas)

| Cód | Equipe (es-CO) | Quem é em campo | Módulos |
|---|---|---|---|
| ASE | Servicios generales / aseo | Auxiliar de aseo (próprio ou empresa de aseo) | M52, M78 |
| SEG | Seguridad / vigilancia | Guarda/vigilante (empresa licenciada SuperVigilancia ou conserjería) | M21, M52 |
| MAN | Mantenimiento / técnico | Todero/técnico do conjunto (+ acompanha fornecedor especializado) | M11, M23 |
| POR | Portería / conserjería | Portero/recepcionista de turno | M3, M4 |
| JAR | Jardinería | Jardinero (jornada ou empresa) | M52, M78 |
| PIS | Piscina | Operador de piscina + salvavidas | M11, M7 |
| ADM | Administración | Administrador / asistente administrativo | M52, M14 |
| SST | SG-SST / brigada | Responsável SG-SST, COPASST/vigía, brigadistas | M76, M21 |

Regra de fusão: conjunto pequeno funde **pessoas** (portero = vigilante; todero = jardinero),
nunca funde **checklists** — a leitura registra o papel exercido, senão a evidência de ronda
vira evidência de portería e não prova nenhuma das duas. Fornecedor especializado (ascensores,
fumigación, recarga) não é equipe dona de ponto: entra por OT do preventivo com pré-autorização
na portería; o MAN acompanha e o ponto dele é o do cuarto/equipo correspondente.

## 3. Para onde vai a ocorrência (destinos)

| Destino | Quando | Exemplo |
|---|---|---|
| **Alerta imediato** (M74 → portería/admin/brigada) | Risco a pessoa ou segurança agora | Porta corta-fogo travada aberta, vazamento grande, intruso, DEA sem carga |
| **OT corretiva** (M11, sobre o ativo/zona) | Defeito físico reparável | Lâmpada queimada, bomba com vazamento, portón não fecha |
| **Minuta** (M3) | Fato de turno sem reparo | Novedad de ronda, veículo mal estacionado, ruido |
| **Convivência** (M25) | Conduta de residente reiterada | Basura fora do shut, mascota sin correa, parqueo en zona prohibida |
| **Interdição de zona** (M7 reservas) | Zona insegura até reparar | Parque infantil quebrado, piscina fora de parâmetro, gimnasio com cabo rompido |
| **SG-SST** (M76) | Perigo laboral / equipo de emergência | Químico sem rótulo, extintor vencido, rota obstruída |
| **PQRS** (M5) | **Só** quando há residente solicitante vinculado | PQRS de ruido confirmada na ronda → resposta com evidência; achado interno **não** vira PQRS |
| **Contrato/fornecedor** (M24/M43) | Falha de serviço contratado | Aseo não executado, guarda ausente na ronda, fumigación sem certificado |

Item não-ok **sempre** exige: foto (política C), destino escolhido da lista curta do ponto e
severidade herdada da criticidade. Leitura 100% ok é 2 toques; o atrito fica só onde há problema.

## 4. Como ler as tabelas

`Tipo`: **●A** ativo-equipo existente (M23/M11) · **◐S** sistema/zona existente do preventivo ·
**○P** ponto puro novo (espaço M67). `Ativo` = código do seed/catálogo do preventivo quando existe.
`Foto`: S/C/N (§1.5). `Crit`: Crítica/Alta/Média/Baixa (mesma escala do ativo no preventivo).
`n` = instâncias no conjunto-tipo (§6). Checklist: 3–7 itens, ok/não-ok salvo medição indicada.

## 5. Catálogo por equipe

### 5.1 ASE — Servicios generales / aseo (13 tipos)

O que se prova: a zona foi limpa **e** está em condição de uso. Aseo é o maior gerador de PQRS
evitável e o serviço que a administradora mais precisa auditar sem estar presente.

| Código | Ponto (es-CO) | Tipo/ativo | Checklist curto | Freq. | Foto | Crit | Tempo | Ocorrência típica → destino | n |
|---|---|---|---|---|---|---|---|---|---:|
| ASE-ENT | Entrada de torre / lobby | ○P | Piso seco e limpo; vidros/porta sem marcas; tapete no lugar; iluminação ok; sem odor nem basura acumulada | 2×/dia | C | Média | 2 min | Piso molhado sem sinalização → alerta+cone; lâmpada → OT | 2 |
| ASE-HALL | Hall de piso | ○P | Piso varrido/lavado; porta do shut fechada e sem odor; luminária ok; sem objetos/basura no hall; extintor/gabinete acessíveis (não obstruídos) | 1×/dia | C | Média | 1 min | Objeto no hall → convivência; odor de shut → OT (SHU-01) | 20 |
| ASE-ESC | Escalera / punto fijo (tramo) | ◐S PFI-01 | Degraus limpos e secos; corrimão firme e limpo; iluminação de emergência visível; rota livre (nada guardado); sinalização de evacuação presente | 3×/semana | C | Alta | 1,5 min | Rota obstruída → alerta SST; corrimão solto → OT | 20 |
| ASE-ASC | Cabina de ascensor (interior) | ●A ASC-01/02 | Piso/paredes limpos; espelho e botoeira sem marcas; sem odor; certificado visível e vigente (só olhar); sem dano novo | 1×/dia | C | Média | 2 min | Dano/vandalismo → OT+minuta; certificado vencido → alerta ADM | 2 |
| ASE-BANO | Baños / vestier zonas comunes (QR na porta) | ○P | Sanitários limpos e com água; insumos (papel/jabón) repostos; piso seco; sem vazamento; odor controlado | 1×/dia (+pós-evento) | C | Alta | 2 min | Vazamento → OT; sem insumos → contrato/aseo | 3 |
| ASE-SALON | Salón social | ◐S SAL-01 | Piso e mobiliário limpos; cozinha/banheiros ok; inventário completo; saídas livres; extintor acessível | 1×/dia (e pós-reserva) | C | Média | 3 min | Dano pós-evento → OT+cobro reserva (M7) | 1 |
| ASE-GIM | Gimnasio | ◐S GIM-01 | Piso/espelhos limpos; equipos higienizados; sem equipo quebrado sem sinalizar; ventilação ok; reglamento visível | 1×/dia | C | Média | 2 min | Equipo quebrado → OT+interdição parcial | 1 |
| ASE-PARQ | Parqueadero sótano (zona) | ○P | Piso sem derrame de óleo/basura; drenos livres; sem veículo abandonado novo; iluminação da zona ok | 3×/semana | C | Média | 3 min | Derrame → OT+SST; veículo abandonado → minuta/ADM | 2 |
| ASE-EXT | Zonas exteriores / plazoleta / andenes | ○P | Piso limpo; canecas esvaziadas; sem excremento de mascota acumulado; drenos livres; mobiliário íntegro | 1×/dia | C | Baixa | 2 min | Caneca quebrada → OT; mascota → convivência | 4 |
| ASE-BAS | Cuarto de basuras / base del shut | ◐S SHU-01 | Contêineres com tampa e sem transbordar; separação/reciclagem ok; piso lavado; sem vetores/odor forte; porta fecha | 1×/dia | S | Alta | 3 min | Transbordo/vetores → OT fumigación+alerta ADM | 1 |
| ASE-CUA | Cuarto de aseo | ◐S ASE-01 | Insumos e químicos rotulados e fechados; ordem e ventilação; equipos (aspiradora etc.) completos; sem vazamento | 1×/semana | C | Média | 3 min | Químico sem rótulo → SG-SST | 1 |
| ASE-LOB | Lobby principal / recepción | ○P | Piso e balcão limpos; vidros ok; correspondência organizada; iluminação; sem odor | 2×/dia | C | Média | 2 min | Dano em vidro → OT | 1 |
| ASE-REC | Cancha / parque infantil (limpeza) | ◐S CAN-01/PIN-01 | Superfície limpa e seca; sem vidro/objeto cortante; canecas esvaziadas; sem dano visível novo | 3×/semana | C | Alta | 2 min | Objeto cortante/dano → OT+interdição | 2 |

### 5.2 SEG — Seguridad / vigilancia (16 tipos)

O que se prova: a ronda **passou, na hora, e olhou** — é o ponto que substitui o relógio de
ronda e a minuta de papel. Rotas diferenciadas (diurna: perímetro/parqueaderos/acessos;
fechamento: zonas comunes; noturna completa: torres piso a piso) — nem todo ponto em toda ronda.

| Código | Ponto (es-CO) | Tipo/ativo | Checklist curto | Freq. | Foto | Crit | Tempo | Ocorrência típica → destino | n |
|---|---|---|---|---|---|---|---|---|---:|
| SEG-PER | Perímetro / cerramiento (ponto de ronda) | ○P | Cerramiento íntegro; sem brecha/escalada; iluminação perimetral ok; sem pessoa/veículo suspeito; vegetação não cobre a cerca | 3×/dia | C | Alta | 1 min | Brecha → alerta imediato+OT; suspeito → alerta+minuta | 4 |
| SEG-APE | Acceso peatonal | ○P | Porta/torniquete fecha e trava; interfone/citófono responde; sem aglomeração suspeita; sinalização ok | 3×/dia | C | Alta | 1 min | Porta não trava → alerta+OT | 1 |
| SEG-AVE | Acceso vehicular / portón y talanqueras | ●A POR-01/TAL-01/02 | Portón fecha completo; talanquera íntegra; sensores/fotocélulas sem obstrução; sem veículo forçando entrada; iluminação ok | 3×/dia | C | Crítica | 1 min | Portón não fecha → alerta imediato+OT emergência | 1 |
| SEG-PAR | Parqueadero sótano (zona de ronda) | ○P | Sem pessoa estranha; veículos sem dano novo aparente; sem vazamento/fumaça; iluminação ok; saídas livres | 3×/dia | C | Alta | 1,5 min | Fumaça/vazamento → alerta; dano a veículo → minuta+foto | 4 |
| SEG-PAV | Parqueadero de visitantes | ○P | Ocupação conforme regra; sem veículo pernoitando sem registro; sem bloqueio de acesso; iluminação ok | 3×/dia | C | Média | 1 min | Pernoite sem registro → minuta/cobro (M56) | 1 |
| SEG-HALL | Hall de piso (ronda noturna) | ○P (mesma placa ASE-HALL) | Porta corta-fogo fechada; hall livre; sem ruido/odor anormal; extintor/gabinete acessíveis; luminária ok | 1×/dia (noite) | C | Alta | 0,5 min | Ruido → minuta/convivência; porta aberta → alerta | 20 |
| SEG-CUB | Puerta de cubierta / terraza | ○P | Porta fechada e travada; sem sinal de acesso; cadeado/fechadura íntegros | 1×/dia (noite) | C | Alta | 0,5 min | Porta aberta → alerta imediato+minuta | 2 |
| SEG-ZON | Zonas comunes no fechamento (piscina, gimnasio, cancha, parque) | ◐S PIS-01/GIM-01/CAN-01/PIN-01 | Zona vazia no horário de cierre; porta/cerramiento travado; luzes apagadas; sem dano novo; equipo guardado | 2×/dia | C | Alta | 1 min | Pessoa após cierre → minuta; dano → OT | 4 |
| SEG-CAM | Zona de cámaras (poste/ponto de câmeras) | ◐S CCTV-01 (sistema) | Câmeras da zona presentes e orientadas; sem lente coberta/pichada; suporte firme; cabo sem corte; iluminação da zona ok | 1×/semana | C | Alta | 2 min | Câmera desviada/coberta → OT+alerta ADM | 12 |
| SEG-MON | Monitor CCTV / DVR (portería) | ●A CCTV-01 | Todas as câmeras com imagem; gravação ativa; relógio do DVR correto; sem alarme de disco; acesso restrito ao posto | 1×/turno (3×/dia) | N | Crítica | 2 min | Câmera sem imagem → OT; sem gravação → alerta ADM | 1 |
| SEG-EXT | Extintor (inspeção visual mensal) | ●A EXT-## | Pressão no verde; pino/lacre íntegros; mangueira sem dano; acesso livre e sinalizado; recarga vigente na etiqueta | 1×/mês | C | Crítica | 1 min | Despressurizado/vencido → OT recarga+SG-SST | 28 |
| SEG-PCF | Puerta cortafuego de punto fijo | ○P | Fecha sozinha até o batente; maçaneta/barra antipânico funciona; sem calço/obstrução; vedação íntegra; sinalização presente | 1×/mês (visual diário no SEG-HALL) | C | Crítica | 1 min | Não fecha → OT urgente+SG-SST | 20 |
| SEG-CUT | Puerta de cuarto técnico (bombas, planta, subestação, ascensor) | ○P (porta; equipo dentro é MAN) | Porta fechada e travada; sem odor/ruido anormal; sem vazamento visível na porta; sinalização de risco presente | 1×/dia (noite) | C | Alta | 0,5 min | Porta aberta/odor a queimado → alerta imediato | 5 |
| SEG-BAS | Cuarto de basuras / shut (ronda) | ◐S SHU-01 | Porta fechada; sem pessoa dentro; sem fumaça/odor a queimado; contêineres sem transbordar | 2×/dia | C | Alta | 0,5 min | Fumaça → alerta brigada | 1 |
| SEG-BIC | Bicicletero / depósitos | ○P | Porta/cerramiento travado; bicicletas presas; sem objeto estranho; iluminação ok | 1×/dia | C | Média | 1 min | Furto/dano → minuta+alerta ADM | 2 |
| SEG-CER | Cerramiento eléctrico (energizador) | ●A CER-01 | Energizador ligado sem alarme; sinalização de advertência presente; sem vegetação tocando fios (visual); caixa fechada | 1×/dia | C | Alta | 0,5 min | Alarme/desligado → alerta+OT | 1 |

Nota FDE: SEG-CAM é por **zona de câmeras** (12 placas para ~24 câmeras no conjunto-tipo), não
uma placa por câmera — metade está em teto/poste alto e QR inalcançável vira QR não lido. A
prova de que a câmera *funciona* é o SEG-MON por turno; a da zona prova que ninguém a desviou.

### 5.3 MAN — Mantenimiento / técnico-todero (22 tipos)

O que se prova: o sistema foi **inspecionado entre preventivos** — é a camada que o quadro de
papel não tem (ele só marca o mês do fornecedor). Frequências casam com o catálogo do preventivo:
check-point diário/semanal do todero, preventivo mensal/semestral do fornecedor via OT, mesmo QR.

| Código | Ponto (es-CO) | Tipo/ativo | Checklist curto | Freq. | Foto | Crit | Tempo | Ocorrência típica → destino | n |
|---|---|---|---|---|---|---|---|---|---:|
| MAN-ASC | Ascensor (prova de funcionamento) | ●A ASC-01/02 | Sobe/desce e nivela; portas abrem/fecham sem ruído; alarme e citofonía respondem; sem vibração nova; certificado vigente | 1×/dia | C | Crítica | 3 min | Falha/nivelação → OT fornecedor+alerta ADM; pessoa presa → alerta emergência | 2 |
| MAN-CUA | Cuarto de máquinas del ascensor | ○P (sala; equipo = ASC) | Sala limpa e seca; sem vazamento de óleo; tabuleiro sem alarme; ventilação ok; acesso restrito e travado ao sair | 1×/semana | C | Crítica | 5 min | Óleo/alarme → OT fornecedor | 2 |
| MAN-BOM | Cuarto de bombas / motobombas de presión | ●A MOT-01/02, BOM-RED | Pressão de rede na faixa (medição); alternância de bombas ok; sem vazamento; tanque hidropneumático sem ruido anormal; tabuleiro sem alarme | 1×/dia | C (foto do manômetro 1×/semana: S) | Alta | 5 min | Pressão fora da faixa → OT; sem água → alerta ADM+aviso residentes | 1 |
| MAN-TAN | Tanque de agua potable (inspeção) | ●A TAN-01 | Tampa fechada e vedada; nível ok; sem infiltração/odor; respiro/tela íntegros; acesso travado | 1×/semana | C | Crítica | 3 min | Tampa aberta/infiltração → OT+alerta (lavado semestral é OT) | 1 |
| MAN-PLA | Planta eléctrica | ●A PLA-01 | Níveis óleo/refrigerante/combustível; baterias/cargador ok; sem vazamento; modo automático ativo; horímetro registrado (medição) | 1×/semana (+prova com carga mensal via OT) | S (tabuleiro/horímetro) | Crítica | 5 min | Não arranca na prova → OT urgente | 1 |
| MAN-SUB | Subestación eléctrica (visual externo) | ●A SUB-01 | Porta/sinalização ok; sem ruido/odor anormal; sem vazamento de óleo visível; ventilação livre; acesso restrito | 1×/mês (só visual; interior = pessoal habilitado) | C | Crítica | 3 min | Odor/ruido → OT empresa elétrica+alerta | 1 |
| MAN-RCI | Cuarto de bomba RCI / siamesa | ◐S RCI-01 | Válvulas abertas e acessíveis; manômetro na faixa (medição); bomba sem alarme; siamesa livre e sinalizada; sem vazamento | 1×/semana | C | Crítica | 5 min | Válvula fechada/pressão baixa → alerta+OT RCI | 1 |
| MAN-GAB | Gabinete de manguera RCI de piso | ◐S RCI-01 (instância por piso) | Gabinete acessível e sinalizado; mangueira/esguicho presentes; válvula sem vazamento; vidro/porta íntegros; lacre ok | 1×/mês | C | Crítica | 1,5 min | Mangueira faltante → OT+SG-SST | 20 |
| MAN-POR | Portón vehicular y talanqueras (prova) | ●A POR-01/TAL-01/02 | Abre/fecha completo; fotocélula para o fechamento (prova); abertura manual em apagão conhecida e acessível; sem ruido de corrente/motor | 1×/semana | C | Crítica | 5 min | Sensor falhando → OT urgente (risco de esmagamento) | 1 |
| MAN-DVR | DVR/NVR CCTV (verificação técnica) | ●A CCTV-01 | Gravação e retenção em dias conferidas; disco sem erro; fontes/UPS ok; lentes limpas nas câmeras acessíveis; relógio sincronizado | 1×/mês | C | Alta | 10 min | Retenção curta/disco → OT | 1 |
| MAN-CIT | Citofonía (panel portería + ascensores) | ◐S CIT-01 | Chamada de torre atendida; áudio bidirecional; citofonía de cabina responde; bateria de respaldo ok | 1×/semana | N | Média | 5 min | Sem áudio → OT | 1 |
| MAN-LUM | Luminarias zonas comunes (rota por zona) | ◐S LUM-01 | Luminárias da zona acesas (rota noturna); sensores funcionam; luz de emergência acende no teste; sem luminária pendurada/danificada | 1×/semana (noite) | C | Alta | 5 min | Zona escura → OT; emergência morta → OT+SG-SST | 6 |
| MAN-GAS | Cuarto de medidores de gas / puertas metálicas | ◐S GAS-01/PME-01 | Ventilação livre; sem odor a gás; porta fecha e trava; sinalização presente; sem objeto guardado no cuarto | 1×/mês | C | Crítica | 3 min | Odor a gás → alerta emergência (não acender nada) | 4 |
| MAN-CUB | Cubierta / terraza / techo | ◐S CUB-01 | Ralos/drenos livres; sem empoçamento; impermeabilização sem bolha/fissura nova; sem objeto solto; acesso travado | 1×/mês (+pós-chuva forte) | S | Alta | 10 min | Empoçamento/infiltração → OT | 2 |
| MAN-FAC | Fachada / cerramiento en vidrio (rota) | ◐S VID-01 | Vidros íntegros; ferragens firmes; sem fissura/umidade nova; sinalização anti-impacto presente; sem objeto em risco de queda | 1×/trimestre | S | Média | 10 min | Vidro trincado → OT+isolamento da área | 4 |
| MAN-BAR | Barandas (rota por torre) | ◐S BAR-01 | Fixação firme (prova manual); sem corrosão avançada; sem vão escalável novo; corrimão contínuo | 1×/trimestre | C | Alta | 10 min | Baranda solta → OT urgente+isolamento | 2 |
| MAN-ALC | Manjoles / alcantarillado (ponto de inspeção) | ◐S MAN-01/ALC-01 | Tampa íntegra e no nível; sem refluxo/odor; sem água parada com vetores; sem entupimento visível | 1×/trimestre | C | Média | 3 min | Refluxo → OT | 6 |
| MAN-PAR | Pararrayos / bajante y puesta a tierra | ●A PAR-01 | Bajante íntegro e conectado; caixa de inspeção fechada; sem corrosão/corte; DPS sem alarme (se visível) | 1×/ano (+pós-raio/obra) | S | Alta | 5 min | Bajante cortado → OT especializada | 2 |
| MAN-AIR | Aire acondicionado (salón/gimnasio/oficina) | ●A AAI-01 | Filtro limpo; dreno sem vazamento; refrigera; termostato responde; sem ruido anormal | 1×/mês (filtro) | C | Baixa | 5 min | Não refrigera → OT | 3 |
| MAN-AME | Amenidades: gimnasio, parque infantil, cancha, salón (inspeção) | ◐S GIM-01/PIN-01/CAN-01/SAL-01 | Ancoragens/parafusos firmes; cabos/correntes sem desgaste; superfície de queda ok; equipo danado bloqueado e sinalizado; reglamento visível | 1×/mês | S | Alta | 10 min | Equipo inseguro → interdição+OT (retirar de serviço no dia) | 4 |
| MAN-SHU | Shut de basuras (ducto, inspeção) | ◐S SHU-01 | Ducto sem obstrução; portas de piso fecham; sem vetor/odor forte na base; contêiner alinhado à descarga | 1×/mês (limpeza profunda semestral via OT) | C | Alta | 5 min | Obstrução → OT+alerta ASE | 1 |
| MAN-MED | Medidores comunes agua/energía (leitura) | ○P | Leitura registrada (medição); sem vazamento no medidor; consumo vs. mês anterior sem salto anormal | 1×/mês | S (foto do medidor) | Média | 3 min | Salto de consumo → OT caça-vazamento+M78 | 3 |

### 5.4 POR — Portería / conserjería (9 tipos)

O que se prova: o posto foi entregue, o que está sob custódia (paquetes, llaves, correspondência)
confere, e a zona reservada foi entregue/devolvida com estado registrado — fim da discussão
"já estava quebrado".

| Código | Ponto (es-CO) | Tipo/ativo | Checklist curto | Freq. | Foto | Crit | Tempo | Ocorrência típica → destino | n |
|---|---|---|---|---|---|---|---|---|---:|
| POR-PUE | Puesto de portería (entrega de turno) | ○P | Minuta do turno anterior lida e assinada; novedades pendentes assumidas; llaves conferidas; paquetes pendentes conferidos; rádio/telefone ok | 1×/turno (3×/dia) | N | Alta | 3 min | Novedad sem assumir → minuta+alerta ADM | 1 |
| POR-PAQ | Paquetería (estante/cuarto de paquetes) | ○P | Paquetes registrados = físicos; nenhum vencido >72h sem aviso; refrigerado identificado; área travada | 2×/dia | C | Média | 3 min | Paquete sumido → minuta+alerta ADM | 1 |
| POR-CIT | Panel de citofonía (prova de turno) | ◐S CIT-01 | Chamada de prova atendida; áudio ok; lista de ramais atualizada; sem alarme ativo | 1×/dia | N | Média | 2 min | Sem áudio → OT (MAN-CIT) | 1 |
| POR-AVE | Talanquera / acceso vehicular (prova de turno) | ●A TAL-01/02 | Abre/fecha pelo comando; laço/controle responde; sem veículo preso; abertura manual localizada | 1×/dia | C | Alta | 2 min | Não abre → OT+operação manual registrada | 1 |
| POR-PAV | Parqueadero de visitantes (ocupação) | ○P (mesma placa SEG-PAV) | Veículos registrados conferem; nenhum além do tempo permitido; vaga de discapacidad livre; sem bloqueio | 2×/dia | C | Média | 3 min | Excedido → minuta/cobro M56 | 1 |
| POR-BIC | Bicicletero (custódia) | ○P (mesma placa SEG-BIC) | Bicicletas registradas conferem (amostra); porta travada; sem bicicleta abandonada nova | 1×/dia | C | Média | 2 min | Abandonada → minuta/ADM | 1 |
| POR-COR | Casilleros de correspondência (por torre) | ○P | Correspondência depositada no dia; nenhum casillero transbordando; sem pacote grande no casillero; porta geral fecha | 1×/dia | C | Baixa | 2 min | Transbordo → aviso residente (M74) | 2 |
| POR-ZON | Entrega/devolução de zona reservada (salón, gimnasio, cancha, BBQ) | ◐S SAL-01/GIM-01/CAN-01 | Estado na entrega registrado; inventário confere; na devolução: dano/limpeza conferidos; llaves devolvidas | Por reserva (≈2 leituras/dia no conjunto) | S (entrega e devolução) | Média | 5 min | Dano → OT+cobro depósito (M7) | 4 |
| POR-LLA | Tablero de llaves / llaves maestras | ○P | Llaves presentes conferem com registro; nenhuma llave fora sem registro; armário travado | 1×/dia (na entrega de turno, mesma leitura POR-PUE) | N | Crítica | 2 min | Llave faltante → alerta imediato ADM | 1 |

### 5.5 JAR — Jardinería (7 tipos)

O que se prova: a zona verde foi atendida na jornada e o risco (árvore, riego vazando) foi
detectado antes de virar dano. Jornada concentrada: a média/dia é baixa, o dia de jornada é cheio.

| Código | Ponto (es-CO) | Tipo/ativo | Checklist curto | Freq. | Foto | Crit | Tempo | Ocorrência típica → destino | n |
|---|---|---|---|---|---|---|---|---|---:|
| JAR-ZON | Jardín / zona verde | ◐S JAR-01 | Grama podada e bordas ok; plantas sem praga visível; resíduos de poda retirados; sem lixo na zona; riego sem vazamento | 1×/semana (jornada) | S (antes/depois na jornada) | Baixa | 3 min | Praga/árvore doente → OT jardinería | 6 |
| JAR-RIE | Punto de riego | ○P | Aspersores/goteo funcionam; sem vazamento nem empoçamento; temporizador ok; sem aspersor quebrado molhando via | 3×/semana (temporada seca; chuvosa: semanal) | C | Média | 3 min | Vazamento → OT (água é custo comum) | 2 |
| JAR-ARB | Árboles de riesgo (rota) | ○P | Sem galho morto sobre via/parqueadero; tronco sem inclinação nova; raízes não levantam piso; sem ninho de vespa em zona de uso | 1×/mês | S | Alta | 5 min | Galho em risco → OT poda (permissão municipal se árvore urbana) | 4 |
| JAR-REC | Borde verde cancha / parque infantil | ◐S JAR-01 | Grama e bordas ok; sem buraco na zona de queda; sem raiz exposta; resíduos retirados | 1×/semana | C | Média | 3 min | Buraco → OT+interdição parcial | 2 |
| JAR-TER | Terraza común / materas | ○P | Plantas regadas e podadas; dreno das materas livre; sem água parada (vetor); mobiliário ok | 1×/semana | C | Baixa | 3 min | Água parada → alerta ASE/SST | 1 |
| JAR-COM | Compostaje / reciclaje orgánico (se houver) | ○P | Material coberto e sem odor forte; sem vetor; separação ok; área limpa | 2×/semana | C | Média | 3 min | Vetor/odor → OT+M78 | 1 |
| JAR-SET | Setos / cerramiento vegetal perimetral | ○P | Seto podado sem cobrir cerca/câmera; sem brecha vegetal; sem galho sobre via pública | 1×/quinzena | C | Média | 5 min | Câmera coberta → OT (SEG-CAM confirma) | 4 |

### 5.6 PIS — Piscina: operador + salvavidas (7 tipos)

O que se prova: a piscina abriu **dentro de parâmetro e com segurança** — é o ponto de maior
risco legal do conjunto (Ley 1209: multa de 50–1.000 SMLMV + fechamento). Liga direto ao
`routine_log` diário do preventivo; medição fora da faixa não é "não-ok" genérico, é interdição.

| Código | Ponto (es-CO) | Tipo/ativo | Checklist curto | Freq. | Foto | Crit | Tempo | Ocorrência típica → destino | n |
|---|---|---|---|---|---|---|---|---|---:|
| PIS-AGU | Piscina — medición de agua | ●A PIS-01 | Cloro residual livre (medição mg/L); pH (medição); transparência ok; temperatura se aplicável; resultado afixado/registrado no livro | 2×/dia de serviço (abertura + meio-dia) | C (foto do kit 1×/semana: S) | Crítica | 8 min | Fora de parâmetro → interdição até corrigir+alerta ADM | 1 |
| PIS-BOM | Cuarto de bombas de piscina / filtro | ●A BOM-PIS | Bomba e filtro operando; pressão do filtro na faixa; retrolavado feito quando devido; dosificador com químico; sem vazamento | 1×/dia de serviço | C | Alta | 5 min | Filtro/bomba falhando → OT+interdição se água degradar | 1 |
| PIS-CER | Cerramiento y puerta de piscina | ◐S PIS-01 (PISC-SEG) | Cerramiento íntegro; porta fecha e trava sozinha; alarme de imersão ativo fora de serviço; sinalização de profundidade e regras visível | 2×/dia (abertura/fechamento) | C | Crítica | 2 min | Porta não trava → alerta imediato+interdição | 1 |
| PIS-VES | Vestier / baños de piscina (QR na porta) | ○P (mesma placa ASE-BANO) | Piso sem empoçamento escorregadio; duchas funcionam; insumos ok; sem vidro/objeto cortante; drenos livres | 1×/dia de serviço | C | Alta | 3 min | Piso escorregadio → alerta+OT | 1 |
| PIS-SAL | Puesto de salvavidas / DEA / botiquín | ○P→●A ao cadastrar DEA | Salvavidas presente e identificado no horário; DEA com carga/eletrodos vigentes; flotadores com corda + bastão com gancho presentes; botiquín completo; telefone/citófono 24h responde | 1×/dia (abertura) | C | Crítica | 3 min | Sem salvavidas/DEA vencido → não abre: interdição+alerta ADM | 1 |
| PIS-PLA | Playa / deck de piscina | ◐S PIS-01 | Deck sem fissura/escorregamento; drenos livres; espreguiçadeiras íntegras; sem vidro na área; grelhas do transbordo firmes | 1×/dia de serviço | C | Alta | 3 min | Grelha solta → OT+isolamento | 1 |
| PIS-QUI | Cuarto de químicos de piscina | ○P | Cloro/químicos rotulados, fechados e separados; ventilação ok; EPP presente; sem vazamento/derrame; acesso restrito | 1×/semana | C | Crítica | 5 min | Derrame/sem rótulo → SG-SST+alerta | 1 |

### 5.7 ADM — Administración (9 tipos)

O que se prova: a administração **supervisiona com evidência**, não só cobra. São pontos de
auditoria/amostragem sobre placas que já existem (mesmo QR, checklist ADM) — nenhum exige placa
nova exceto oficina e carteleras. É também a prova que o consejo pede na rendição.

| Código | Ponto (es-CO) | Tipo/ativo | Checklist curto | Freq. | Foto | Crit | Tempo | Ocorrência típica → destino | n |
|---|---|---|---|---|---|---|---|---|---:|
| ADM-OFI | Oficina de administración / archivo | ○P | Archivo físico ordenado e travado; documentos vigentes localizáveis; caja menor conferida; equipos de cómputo com backup ok | 1×/semana | N | Média | 10 min | Documento faltante → minuta ADM/M16 | 1 |
| ADM-SUP | Ronda de supervisión (rota por zona) | ○P (placas ASE/SEG existentes) | Amostra da zona confere com a última leitura da equipe; sem achado não reportado; foto de evidência da supervisão | 1×/semana (6 zonas) | S | Alta | 5 min | Leitura da equipe não confere → contrato/fornecedor | 6 |
| ADM-PAR | Parqueadero (auditoría de ocupación) | ○P (placa SEG-PAV/PAR) | Veículos vs. atribuição conferem; visitantes tarifados registrados; vaga discapacidad respeitada; sem veículo abandonado | 1×/semana | C | Média | 10 min | Ocupação irregular → minuta/cobro M56 | 1 |
| ADM-ZON | Salón social (inventário) | ◐S SAL-01 | Inventário completo e íntegro; extintor vigente; saídas livres; estado geral registrado p/ rendição | 1×/mês | S | Média | 10 min | Faltante → OT/cobro | 1 |
| ADM-INV | Inventario físico de activos (rotativo) | ●A qualquer ativo M23 | Ativo existe onde o cadastro diz; QR legível; estado confere; placa/serial confere; foto atualizada | Amostra: 30 ativos/mês (críticos mensal, resto trimestral) | S | Alta | 3 min/ativo | Ativo sumido → alerta ADM/consejo (patrimônio) | amostra |
| ADM-CAR | Cartelera de torre (comunicaciones) | ○P | Comunicados vigentes afixados; vencidos retirados; legível e sem dano; convocatória/prazos visíveis quando houver | 1×/semana | S | Baixa | 2 min | Comunicado vencido → M6 republicar | 2 |
| ADM-COM | Equipos de cómputo / UPS portería-administración | ●A COM-01 | Backup verificado; UPS segura no teste; antivírus/atualização ok; inventário confere | 1×/mês | C | Média | 10 min | Sem backup → OT tecnologia | 1 |
| ADM-INS | Depósito de insumos de aseo (estoque) | ○P | Estoque vs. consumo do mês confere; químicos rotulados; sem vencido; compra registrada | 1×/mês | C | Média | 10 min | Divergência → contrato/aseo | 1 |
| ADM-LLA | Llaves maestras (auditoría) | ○P (placa POR-LLA) | Llaves conferem com registro; selo/envelope íntegro; nenhuma cópia sem registro | 1×/mês | N | Crítica | 5 min | Divergência → alerta consejo+troca de fechadura OT | 1 |

### 5.8 SST — SG-SST / brigada (12 tipos)

O que se prova: o equipo de emergência **funciona no dia em que precisar** e a rota de evacuação
está livre — a inspeção que o Decreto 1072 exige e que hoje ninguém registra. SST audita o que
SEG/ASE executam (mesmo QR, checklist de auditoria); não duplica a execução.

| Código | Ponto (es-CO) | Tipo/ativo | Checklist curto | Freq. | Foto | Crit | Tempo | Ocorrência típica → destino | n |
|---|---|---|---|---|---|---|---|---|---:|
| SST-EXT | Extintores (auditoría) | ●A EXT-## (placa SEG-EXT) | Amostra confere com inspeção mensal do SEG; recarga/hidrostática vigentes; sinalização e acesso ok; tipo correto p/ o risco do local | 1×/trimestre (todos) | C | Crítica | 1 min | Vencido → OT recarga+alerta ADM | 28 |
| SST-RUT | Ruta de evacuación / punto fijo (por torre) | ◐S PFI-01 | Rota livre do piso térreo à saída; portas corta-fogo fecham; iluminação de emergência acende; sinalização fotoluminescente presente | 1×/mês | C | Crítica | 10 min | Rota obstruída → alerta imediato+convivência | 2 |
| SST-SEN | Señalización de emergencia de piso | ○P (placa ASE-HALL) | Saída/rota/extintor/gabinete sinalizados; placas legíveis e no lugar; sem placa coberta por objeto | 1×/trimestre | C | Alta | 0,5 min | Placa faltante → OT | 20 |
| SST-LUZ | Luces de emergencia (rota por torre) | ◐S LUM-01 | Teste de autonomia amostral ok; luminárias presentes; sem unidade morta; registro de troca de bateria | 1×/mês | C | Alta | 10 min | Unidade morta → OT | 2 |
| SST-DEA | DEA (desfibrilador) | ○P→●A (placa PIS-SAL) | Carga/bateria ok; eletrodos vigentes; alarme de abertura funciona; sinalização e acesso livre; responsável do turno identificado | 1×/mês (visual diário é PIS-SAL) | C | Crítica | 3 min | Vencido/sem carga → OT+alerta ADM | 1 |
| SST-BOT | Botiquín (portería, piscina, oficina) | ○P | Conteúdo completo e vigente; sem medicamento vencido; local sinalizado e acessível; registro de uso | 1×/mês | C | Alta | 5 min | Vencido/faltante → compra ADM | 3 |
| SST-CAM | Camilla / equipos de emergencia | ○P | Camilla presente e íntegra; correias ok; acesso livre; sinalização presente | 1×/mês | C | Alta | 3 min | Faltante → compra ADM | 2 |
| SST-ENC | Punto de encuentro | ○P | Sinalizado e livre; capacidade p/ o conjunto; sem veículo/objeto ocupando; rota até ele livre | 1×/mês (+simulacro anual) | S | Alta | 3 min | Ocupado → minuta/convivência | 1 |
| SST-QUI | Cuarto de aseo / químicos (risco químico) | ◐S ASE-01 (placa ASE-CUA) | Fichas de segurança (FDS) presentes; rótulos legíveis; incompatíveis separados; EPP disponível; ventilação ok | 1×/mês | C | Alta | 5 min | Sem FDS/EPP → SG-SST+contrato aseo | 1 |
| SST-ANC | Puntos de anclaje / trabajo en alturas (cubierta) | ○P (placa MAN-CUB) | Ancoragens presentes e sem corrosão; linha de vida íntegra se houver; acesso à cubierta controlado; permissão de trabalho exigida registrada | 1×/semestre | S | Crítica | 10 min | Ancoragem danificada → interdição de acesso+OT | 2 |
| SST-PUE | Puestos de trabajo (portería, aseo, vigilancia) | ○P | Posto ergonômico e iluminado; EPP em uso; sem risco elétrico visível; pausas/turno registrados; ordem e asseio | 1×/mês (3 postos) | C | Média | 5 min | Sem EPP → SG-SST+contrato | 3 |
| SST-BRI | Kit de brigada / equipos de emergencia | ○P | Kit completo (lanternas, rádio, megafone, coletes); baterias ok; lista de brigadistas atualizada; acesso rápido | 1×/mês | C | Alta | 5 min | Kit incompleto → compra ADM | 1 |

Fora do QR de propósito: reunião COPASST/vigía (mensal, acta — M76), simulacro (anual, evento
com leitura no SST-ENC), capacitações (lista de presença). Nem tudo que é obrigação é ponto físico.

## 6. Contagem — conjunto-tipo (números crus)

**Premissas do conjunto-tipo** (template `residencial-vertical` do preventivo, áreas comuns
padrão CO): 2 torres × 10 pisos, 4 unidades/piso (80 unidades), 1 ascensor e 1 punto fijo por
torre, hall + gabinete RCI + extintor + puerta cortafuego por piso, lobby principal + portería,
acesso peatonal e vehicular (portón + 2 talanqueras), parqueadero sótano 1 nível + visitantes,
piscina com vestier, gimnasio, salón social, cancha múltiple, parque infantil, bicicletero +
depósitos, cuarto de bombas, planta, subestación, tanque, cuarto de basuras/shut, cuarto de
aseo, oficina de administración, ~24 câmeras em 12 zonas, 28 extintores (20 de piso + 8 de
zonas/cuartos). Piscina aberta 6 dias/semana; leituras de PIS são de **dia de serviço**.

| Equipe | Tipos | Instâncias atribuídas | Leituras/dia (média) | Min de verificação/dia | Onde concentra |
|---|---:|---:|---:|---:|---|
| ASE aseo | 13 | 60 | 48,4 | ≈73 | Hall de piso (20) + entradas/lobby; manhã |
| SEG vigilancia | 16 | 107 | 79,3 | ≈79 | Ronda noturna de halls (20) + perímetro/parqueaderos (24) |
| MAN mantenimiento | 22 | 69 | 6,3 | ≈19 | Diário: ascensores + bombas; resto semanal/mensal |
| POR portería | 9 | 13 | 14,0 | ≈21 | Entregas de turno (3) + paquetería/visitantes |
| JAR jardinería | 7 | 20 | 2,9 | ≈9 | Jornada 1–2 dias/semana (≈15 leituras no dia) |
| PIS piscina | 7 | 7 | 8,1 | ≈33 | Medição de água 2×/dia domina o tempo |
| ADM administración | 9 | 14 + amostra | 2,6 | ≈8 | Supervisão semanal + inventário 30/mês |
| SST SG-SST/brigada | 12 | 66 | 1,1 | ≈3 | Inspeção mensal concentrada (≈16 leituras + auditorias) |
| **Total** | **95** | **356** | **≈163** | **≈245 min (4,1 h)** | Distribuído por ~10 pessoas/turnos |

Leitura dos números (FDE):

- **163 leituras/dia ≈ 1,5 min cada** é viável porque 2/3 são presença com checklist curto
  (SEG-HALL 0,5 min, ASE-HALL 1 min). O que mata o sistema não é o volume, é checklist longo
  em ponto frequente — por isso ponto diário tem ≤5 itens e foto só condicional.
- **173 placas físicas para 356 atribuições**: a economia do "1 QR, vários checklists" é de
  ~180 placas. As placas que mais se multiplicam são as de piso: hall (ASE+SEG+SST),
  extintor (SEG+SST+recarga OT), gabinete RCI (MAN+SST via rota), puerta cortafuego (SEG+SST).
- **Pico mensal:** extintores (28) + gabinetes (20) + puertas cortafuego (20) + inspeção SST
  (≈16) + mensais MAN (≈19) = **≈103 leituras extras** se caírem no mesmo dia. Regra de
  configuração: escalonar por semana (semana 1 extintores torre A, semana 2 torre B, etc.) —
  a frente 2 deve gerar janelas, não um vencimento único mensal.
- **Custo de implantação:** 173 placas (adesivo/placa acrílica ou metal nas zonas úmidas/
  exteriores) + cadastro gerado do template a partir da topologia (torres × pisos × zonas ×
  ativos). Cadastro manual ponto a ponto é o que faz concorrente demorar semanas; aqui o
  onboarding pergunta a topologia e gera o mapa, o administrador só confirma/exclui com
  `no aplica` justificado.
- Sem piscina: −7 tipos PIS, −8 leituras/dia, −6 placas. Casas (horizontal): somem hall/
  escadaria/gabinete por piso (≈−70 placas) e ganham peso perímetro, vias internas e jardines
  por quadra. Comercial/mixto: extintor/RCI por local, AIRE e parqueadero tarifado ganham
  frequência; piscina/parque infantil saem via `no aplica`.

## 7. Reuso dos ativos do preventivo (não duplicar)

| Ativo/sistema existente (M23/M11) | Check-points que leem o mesmo QR | O que o preventivo já faz (não repetir) |
|---|---|---|
| ASC-01/02 ascensores | ASE-ASC, MAN-ASC (+SEG-CUT na porta da sala) | Preventivo mensal do fornecedor, certificação anual ONAC |
| EXT-## extintores (instância por unidade) | SEG-EXT mensal, SST-EXT auditoria | Recarga anual, hidrostática 5/12 anos (OT) |
| RCI-01 red contra incendios | MAN-RCI semanal, MAN-GAB mensal por piso | ITM NFPA 25, conceito bomberos anual |
| CCTV-01 sistema CCTV | SEG-MON por turno, SEG-CAM por zona, MAN-DVR mensal | Manutenção semestral/anual do sistema |
| POR-01/TAL-01/02 portón/talanqueras | SEG-AVE, POR-AVE, MAN-POR prova semanal | Manutenção cuatrimestral, certificação anual |
| MOT/BOM-RED, BOM-PIS bombas | MAN-BOM diário, PIS-BOM diário | Preventivo mensal/semestral |
| PLA-01 planta, SUB-01 subestación, PAR-01, CER-01 | MAN-PLA/SUB/PAR, SEG-CER diário | Prova com carga, plano RETIE, dictamen |
| TAN-01 tanque, GAS-01, CIT-01, LUM-01, PFI-01, BAR-01, VID-01, CUB-01, MAN/ALC, PME-01, AAI-01, COM-01 | MAN-TAN/GAS/CIT/LUM/BAR/FAC/CUB/ALC/AIR, ASE-ESC, SST-RUT/LUZ, ADM-COM | Lavado semestral, revisão quinquenal gás, preventivos por sistema |
| Zonas: PIS-01, GIM-01, SAL-01, CAN-01, PIN-01, JAR-01, SHU-01, ASE-01 | ASE/PIS/JAR/MAN-AME/ADM-ZON/SST-QUI sobre a zona | Plano de saneamento piscina, limpeza profunda shut, fumigación |
| **Novos a cadastrar como ativo** (hoje não existem) | DEA (PIS-SAL/SST-DEA), botiquines, camilla, kit brigada — equipo de emergência com vencimento próprio | Entram no M23 com criticidade crítica; QR nasce no check-point e promove |

Ponto puro (45 tipos) não entra no inventário de patrimônio: hall, escadaria como presença,
perímetro, acessos, parqueaderos como zona de ronda, bicicletero, correspondência, carteleras,
punto de encuentro, jardines por zona. Ligação é com o espaço (M67) e com a equipe (M52).

## 8. Ganchos para as frentes 2/3 (não redesenhar aqui)

1. **Modelo:** `checkpoint_point` (placa, espaço M67, ativo M23 opcional) ×
   `checkpoint_assignment` (equipe/papel, checklist versionado, frequência/janela, política de
   foto, criticidade) × `checkpoint_reading` (quem, quando, itens, foto, ocorrência gerada).
   Um ponto, N assignments — é a decisão §1.1 virando schema. RLS regra C, FK composta tenant.
2. **Anti-fraude proporcional:** token opaco rotativo/assinado na placa (foto do QR não pode
   valer de casa), janela de horário por assignment, sequência de rota para SEG, amostragem
   fotográfica aleatória (ADM-SUP já é a auditoria humana), offline-first com sync (portería
   <60s, staff com PIN sem email — lacunas FDE já registradas).
3. **Geração por template:** topologia (torres, pisos, zonas, ativos do preventivo) → pontos e
   assignments gerados com os defaults deste catálogo; `no aplica` justificado; impressão das
   placas em lote com código legível (ex.: `TA-P03-HALL`) além do QR.
4. **Ocorrência:** item não-ok abre destino da §3 já vinculado a ponto/ativo/zona; OT nasce
   sobre o ativo certo sem redigitar localização; alerta crítico fura horário silencioso (M74).
5. **Dashboards:** cumprimento por equipe/turno/conjunto (lido no prazo / atrasado / não-ok
   aberto), fila de exceções da administradora multi-conjunto, prova para consejo/seguradora.
   Métrica de vaidade proibida: total de leituras sem denominador de assignments devidos.

## 9. Riscos e decisões registradas

- **Fadiga de checklist** é o risco nº 1: se a frente 3 transformar leitura ok em formulário,
  a equipe volta ao papel em 2 semanas. Meta de campo: leitura ok ≤30s (SEG-HALL/ASE-HALL),
  ponto com medição ≤3 min fora a medição em si.
- **Ronda que vira corrida:** frequência SEG pressupõe 2 postos/turnos cobrindo perímetro +
  portería; conjunto com 1 guarda 24h deve reduzir rota noturna de halls para amostragem por
  torre (configuração, não código) — registrar no onboarding para não prometer o impossível.
- **Paridade:** Munily já vende rondas QR/NFC para vigilância; o diferencial aqui é o mesmo
  sistema para **todas** as equipes sobre os ativos do preventivo, com ocorrência roteada a
  OT/PQRS/interdição — nenhum concorrente evidenciou esse fechamento (relatório de paridade).
- **Decisão do time (autonomia total):** parqueaderos, shut/basuras e zonas comunes **entram**
  como pontos das equipes existentes (SEG/POR/ASE/MAN), sem criar equipe nova — dono único por
  checklist, sem zona órfã. Administração e SST entram como auditoria sobre placas existentes,
  não como ronda diária.
- Pendente para o Julio (não trava a frente 2): confirmar se o piloto quer NFC além de QR
  (custo de tag × placa impressa) e se a leitura de residente (reportar dano escaneando o QR
  do hall → PQRS) entra já na Onda 1 — o catálogo suporta como assignment `RES` futuro sem
  placa nova.
