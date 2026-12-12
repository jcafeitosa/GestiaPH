# GestiaPH — Contestação de perda de pontos: desenho completo (anexo 02)

**Assinatura:** FDE + System Designer C, sob a Lume no centro do círculo.
**Data:** 2026-12-12. **Natureza:** desenho/documentação pronto para codar; não é
implementação nem parecer jurídico. Gate G-FAL/G1–G7 continua valendo: advogado
trabalhista colombiano revisa textos es-CO, prazos e RIT de cada empregador antes de
vender validade jurídica ou ativar consequência real.

**Insumos lidos:** `gestiaph-pontuacao-colaboradores-relatorio.md`,
`../pontuacao/01-brainstorm-dimensoes.md`,
`../pontuacao/02-justica-processo-legal.md`,
`gestiaph-faltas-consequencias-relatorio.md`,
`../faltas/02-catalogo-faltas.md` (204 faltas F-001–F-204) e
`../faltas/03-procedimentos-spec.md` (11 etapas, vias A/B/C, templates T1–T5).

## 0. Contexto fixo e tese

| Item | Regra herdada, não renegociada aqui |
|---|---|
| Escala | Base **1000**, teto **1050**, piso 0; janela móvel 90 dias |
| Níveis | Leve **−1..−5** · média **−6..−15** · grave **−16..−40** · extremamente grave **−41..−80** |
| Identidade/canal | App com **PIN, sem email**; QR/NFC só pelo app (**D19**) |
| WhatsApp | Baileys (**D6**) só aviso sem conteúdo disciplinar: "tiene una novedad en la app", nunca fato, nível, sanção ou prazo |
| Grave | Débito grave/extremamente grave **só após decisão firme** (antes: `pendente_processo`, sem efeito no saldo) |
| Apelação | **5 dias úteis** para apelar/contestar, com **congelamento** do ponto; **silêncio da gestão em 10 dias = aceita** |
| Terceirizado | Ledger individual visível **só à empresa empregadora**; cliente (copropiedad/administradora/consejo) vê **agregado** SLA/scorecard |
| Regimes | **A** colaborador 1000 · **B** score de serviço/empresa · **C** reputação marketplace (classe R) · **D** sem pontuação |

**Tese FDE + System Designer C:** contestar tem de ser mais fácil do que o erro que
gerou o débito. Se o colaborador precisa de email, de vir de dia sem pagamento, de
escrever como advogado ou de pedir permissão ao chefe que o avaliou, o direito de
defesa existe no papel e morre na portería às 2h da manhã. Por isso este desenho
trata canal, formulário, evidência, testemunha e silêncio da gestão como parte do
devido processo — não como UX decorativa. Três invariantes herdadas valem em cada
tela: **0 automação punitiva, 0 dado sensível no motor, 0 coadministração.**

### 0.1 Vocabulário: três momentos, um só direito de defesa

Para não duplicar instâncias nem confundir o colaborador, a plataforma usa **uma
porta** ("Contestar / presentar mi versión") e três nomes internos:

1. **Justificativa / descargos (antes do débito):** leve/média via A justificam em
   48h–5 dias antes de confirmar; grave/extremamente grave apresentam descargos
   ≥5 dias no processo art. 115 (pliego T3 → descargos → audiência T1 → decisão T4).
2. **Contestação/apelação do ponto (depois do débito leve/média):** 5 dias úteis do
   débito confirmado; congela o ponto; silêncio de 10 dias úteis = aceita.
3. **Impugnação (depois da decisão grave/extremamente grave ou advertência formal):**
   ≥5 dias úteis, instância distinta, efeito suspensivo sobre débito e execução.

Regra de contagem do limite (§11.4): **1 contestação por fato + 1 impugnação**.
Justificativa/descargos prévios não consomem a contestação; impugnação não é
"segunda contestação do mesmo" — é a instância distinta que a lei exige. Fato novo
ou evidência nova relevante reabre (§11.4).

### 0.2 Princípios que decidem casos omissos

1. **Presunção de inocência e *in dubio pro disciplinado*** (CST art. 115, Ley
   2466/2025): evidência empatada ou insuficiente anula/reduz a favor do
   colaborador; nunca "mantém porque já debitou".
2. **Contestar nunca agrava.** Pedir revisão não sobe nível, não gera ponto, não
   entra como antecedente e não pode ser citado como "má atitude". Só falsificação
   intencional provada, em processo separado, é falta (§11.1).
3. **Quem aplicou não decide a contestação** (§8). Sem exceção por tamanho da equipe:
   se não há outra pessoa, sobe um nível (administrador → RH da empregadora →
   instância da administradora/empresa fora do conjunto).
4. **Silêncio do colaborador ≠ confissão; silêncio da gestão = aceita.** A assimetria
   é deliberada: quem tem o poder e o sistema é a gestão.
5. **Um fato = um débito = uma contestação** (*non bis in idem*). Ronda perdida que
   virou PQRS e minuta continua um fato, com referências cruzadas.
6. **Correção retroativa e bom nome:** anular/reduzir recalcula saldo e faixa desde a
   origem, por estorno com hash (§9.2), e avisa quem viu a faixa errada — sem expor
   o caso a residente/consejo em nome individual.

---

## 1. Prazos por nível (quadro-mestre)

Dias são **dias úteis/hábeis** do calendário colombiano do tenant, salvo "48h"
operacional de justificativa de check-point. Prazo legal mínimo nunca encurta por
configuração; RIT/contrato pode alongar, nunca encurtar abaixo deste desenho sem
gate jurídico.

| Momento | Leve (−1..−5) | Média (−6..−15) | Grave (−16..−40) | Extremamente grave (−41..−80) |
|---|---|---|---|---|
| Notificação ao colaborador | ≤24h do registro | ≤24h | Pliego T3 ≤5 dias hábeis do fato conhecido (inmediatez) | Medida de segurança imediata + pliego ≤24–48h |
| Justificativa/descargos antes do débito | 48h (check-point) a 5 dias; débito só confirma depois | 48h–5 dias via A; ≥5 dias se advertência formal (via B) | Descargos **≥5 dias** (art. 115); débito inexistente até decisão firme | Descargos **≥5 dias**; urgência não encurta defesa |
| Contestação/apelação do débito | **5 dias úteis** do débito confirmado | **5 dias úteis** | Não se aplica: impugna-se a decisão | Não se aplica: impugna-se a decisão |
| Impugnação da decisão/advertência | Só se virou antecedente formal (então ≥5 dias úteis) | ≥5 dias úteis se advertência formal | **≥5 dias úteis** | **≥5 dias úteis** |
| Decisão da contestação/impugnação | ≤**10 dias úteis** | ≤**10 dias úteis** | ≤**10 dias úteis** | ≤**10 dias úteis** |
| Silêncio da gestão | **10 dias úteis = aceita** (anula o débito) | **10 dias úteis = aceita** | **10 dias úteis = aceita** nos efeitos: débito não entra/cai e sanção não executa (§8.3) | Idem; medida de segurança só continua se risco atual revisado ≤72h |
| Efeito enquanto pendente | Ponto **congelado** fora de faixa/consequência | Ponto **congelado** | `pendente_processo`: saldo intocado; impugnação suspende execução | Idem + medida de segurança ≠ sanção |
| Emenda da contestação | Até o fim do prazo + 2 dias úteis p/ anexar evidência anunciada | Idem | Até audiência; evidência nova gera traslado e reabre defesa sobre ela | Idem |
| Fato novo/evidência nova | Reabre sem prazo de decadência interno enquanto o débito afetar saldo/faixa/antecedente (janela de reincidência 90/180d) | Idem | Idem; após firmeza, só fato novo relevante | Idem |

### 1.1 Como o prazo corre (regras anti-armadilha)

- **Início:** dia útil seguinte à **notificação efetiva** — leitura no app com PIN,
  entrega em papel com assinatura/recusa em acta com 2 testemunhas, ou
  disponibilização comprovada no canal formal do empregador. Aviso Baileys **não**
  inicia prazo (não tem conteúdo nem prova de leitura do ato).
- **Turno noturno:** quem recebe às 23h não perde o dia; contagem é por dia útil
  inteiro, e o app aceita envio 24h. Prazo que vence em folga/descanso do
  colaborador prorroga ao próximo dia de turno ou dia útil, o que for mais tarde,
  para leve/média; para descargos/impugnação formal vale o prazo do pliego, mas a
  audiência é agendada em horário de turno ou pago.
- **Licença, férias, incapacidad, fuero bloqueado:** prazo do colaborador **suspende**
  e retoma no retorno, com recalibração de 7 dias sem débito leve (pontuação).
  Prazo da gestão não suspende por férias do decisor: substituto assume ou o
  silêncio aceita.
- **Sem acesso ao app** (celular quebrado, PIN bloqueado, sem smartphone): prazo só
  corre após oferta real do canal papel assistido (§2.2) registrada; falha do
  sistema/QR/offline favorece o colaborador.
- **Atraso do colaborador:** contestação leve/média fora dos 5 dias úteis ainda é
  recebida como **pedido de retificação** (Ley 1581: reclamo 15+8 dias hábeis) e
  como fato novo se trouxer evidência; o que se perde é o congelamento automático,
  não o direito de corrigir dado errado. Grave/extremamente grave: impugnação
  tardia com fato novo relevante é admitida pela instância distinta com motivo
  escrito; sem fato novo, decisão firme se mantém e restam vias externas
  (Comité de Convivencia, Ministério, juiz) — a plataforma informa, não bloqueia.
- **Alertas de prazo:** colaborador vê contagem regressiva em linguagem simples
  ("Le quedan 3 días hábiles, hasta el viernes 19"); gestão recebe tarefa em
  D+1, lembrete em D+5 e escalada em D+8 — antes de o silêncio aceitar em D+10.

---

## 2. Canal: contestar sem email, sem smartphone, sem vir de dia

### 2.1 App com PIN (canal principal)

- Login por **PIN pessoal sem email** (identidade individual de staff é
  pré-condição do score; login compartilhado de portería é proibido para débito
  nominal). PIN esquecido: reemissão presencial com documento + registro em acta;
  nunca pelo líder avaliador sozinho.
- Entrada em ≤3 toques do extrato: cada linha de débito tem botão
  **"No estoy de acuerdo / Contestar"** já com fato, nível, pontos, evidência e
  prazo preenchidos — o colaborador não digita código F-### nem `fact_id`.
- **Offline-first:** rascunho e anexos guardados no aparelho, envio quando houver
  rede; vale a **hora da criação assinada no aparelho** se o envio atrasar por
  falha de rede do conjunto, com flag de sincronização (mesma regra da leitura
  QR/NFC offline dos check-points).
- Áudio vale como texto: gravar a versão (≤5 min por áudio, vários áudios) com
  transcrição automática revisável; quem não escreve bem não perde defesa.
- Recibo imediato: número de radicado, data/hora, hash do conteúdo e prazo de
  decisão — na tela e, se quiser, impresso. Sem recibo, não houve contestação
  válida no desenho; o sistema não aceita "enviei e sumiu".

### 2.2 Papel assistido (sem smartphone ou sem letramento digital)

- Formulário em papel es-CO idêntico ao digital (§3), disponível na portería/
  administração e com a empresa empregadora, **sem pedir ao avaliador**.
- **Assistente neutro** (administração, RH da empregadora ou pessoa designada que
  não aplicou o débito) lê, escreve o que o colaborador ditar, lê de volta, e o
  colaborador assina ou põe digital/PIN. Assistente assina como escriba, não como
  autor; divergência entre ditado e escrito resolve-se pela leitura de volta
  registrada.
- Papel é digitalizado no mesmo dia útil, com hash, e o original fica com o
  colaborador (cópia) e no dossiê (original ou cópia autenticada pela acta de
  recebimento). Prazo conta da **entrega do papel**, não da digitalização.
- Caixa/urnas ou entrega a terceiro não autorizado **não** valem como canal
  (risco de extravio e exposição); entrega é a pessoa designada com recibo, ou
  correio certificado ao empregador, que a plataforma registra ao receber.

### 2.3 Acessibilidade e idioma (es-CO simples)

- **Idioma:** es-CO claro, frases curtas, sem juridiquês; nível exibido como
  "leve / media / grave / extremadamente grave" com explicação de uma linha.
  Ajuste razoável de idioma/leitura assistida é direito registrado (art. 115):
  intérprete, leitura em voz alta, acompanhante sindical 1–2 pessoas.
- **Acessibilidade:** fonte ampliável, alto contraste, leitor de tela, botões
  grandes para luva/mão molhada (aseo/piscina), navegação por teclado, vídeo curto
  "cómo contestar" com legendas, sem captcha visual como única porta.
- **Deficiência:** meta/ajuste pactuado com o empregador fica fora do motor (só a
  meta, nunca o diagnóstico); contestação pode ser feita por representante/
  acompanhante autorizado, registrado.
- **Baixo letramento:** formulário guiado por perguntas e ícones com texto (§3),
  opções tocáveis antes de texto livre, áudio sempre disponível. Ninguém precisa
  citar norma, artigo ou código de falta para contestar.

### 2.4 Turno noturno e jornada

- Contestação pode ser **enviada a qualquer hora**; canal assistido tem janela que
  cobre a noite ao menos 2× por semana ou por agendamento no próprio turno —
  exigir vinda diurna não paga para defender ponto é barreira proibida no desenho.
- Audiência/descargos verbais em horário de turno ou com tempo pago e cobertura do
  posto; vigilante não abandona posto para se defender — a empresa cobre.
- Notificação de débito não acorda quem dorme de dia com tom disciplinar: app
  registra, Baileys só avisa sem conteúdo em horário razoável configurável, e o
  prazo só corre da notificação efetiva (§1.1).

---

## 3. Formulário guiado es-CO (campos e textos-chave)

Uma tela por pergunta, progresso visível ("Paso 2 de 5"), salvar rascunho automático.
Campos marcados * são obrigatórios; o resto é opcional e a ausência **não** invalida
a contestação.

| Passo | Campo | Tipo / regra |
|---|---|---|
| 0. Fato (pré-preenchido) | Qué pasó según el registro: fecha, hora, lugar, falta (código + nome simples), nivel, puntos, evidencia enlazada, quién lo registró (rol, sin exponer residente) | Somente leitura; botão "Esto no corresponde a mi turno" atalho p/ erro de identidade/escala |
| 1. Posição* | "¿Qué pide?" — opções: **No ocurrió / No fui yo / Tenía una razón válida / El nivel o los puntos no corresponden / Otra** | Escolha única + pode marcar segunda; define o roteiro das perguntas seguintes |
| 2. Versão* | "Cuente con sus palabras qué pasó" (texto ou áudio) + "¿Cuándo y dónde estaba usted?" | Mínimo simbólico (texto curto ou áudio de 10s); sem mínimo de caracteres punitivo |
| 3. Motivo guiado | Checklist de justificativas (§5): fuerza mayor, orden de un superior, falta de insumos/EPP, falla del sistema, emergencia, error de identidad/turno, ausencia justificada, cumplí la regla, otro | Múltipla escolha; cada marca abre 1 pergunta específica ("¿Quién le dio la orden?") |
| 4. Evidência | Anexar foto/documento/áudio, indicar câmera/minuta/QR a revisar, ou "No tengo evidencia, pido que revisen [cámara/turno/minuta]" | Pedir revisão de evidência da plataforma vale tanto quanto anexar (§4.3) |
| 5. Testemunhas | "¿Alguien vio lo que pasó?" nome/rol/contato ou "prefiere no exponerse" (§6.4) | Opcional; plataforma convida, colaborador não precisa convencer ninguém |
| 6. Pedido* | "¿Qué espera?" — anular los puntos / bajar el nivel o los puntos / corregir el registro / que lo revisen de nuevo | O decisor pode conceder mais do que o pedido (anular quando pediram reduzir), nunca menos sem motivar |
| 7. Acompanhamento | Quero acompanhante sindical / leitura assistida / intérprete / audiência verbal em acta | Registra pedido; resposta obrigatória antes de decidir |
| 8. Confirmação* | Resumo lido em voz alta (opcional) + PIN/assinatura + recibo com radicado e prazo | Assinatura = "esta es mi versión", **não** aceitação do cargo |

**Textos-chave (es-CO, travados por versão; mudança exige gate jurídico):**

> **Abertura:** "Usted puede contar su versión. Contestar no le quita puntos ni
> empeora su caso. Mientras revisamos, estos puntos quedan congelados y no afectan
> su nivel."
>
> **Prazo:** "Tiene hasta el [fecha] (5 días hábiles). Si no alcanzamos a decidir
> en 10 días hábiles, su contestación se acepta y los puntos se anulan."
>
> **Sem evidência:** "No necesita tener pruebas para contestar. Si la evidencia
> está en cámaras, la minuta o el registro de rondas, pida que la revisemos."
>
> **Testemunha:** "Puede nombrar a quien vio lo que pasó. Nosotros le preguntamos;
> usted no tiene que convencer a nadie. Nadie puede castigarlo por declarar."
>
> **Envio:** "Recibimos su contestación el [fecha/hora]. Su número de radicado es
> [####]. Le avisaremos la decisión en la app y, si lo pide, en papel. El aviso por
> WhatsApp no trae detalles de su caso."
>
> **Decisão (modelo curto):** "Revisamos su caso. Decisión: [se anulan / se reducen
> a −X / se cambia el nivel a ___ / se mantiene] porque [motivo en lenguaje
> simple, evidencia valorada]. Su saldo queda en [####]. Si no está de acuerdo,
> puede impugnar hasta el [fecha] ante [instancia distinta]."

Formulário em papel reproduz os mesmos passos e textos, com espaço para áudio
transcrito pelo assistente e campo de radicado carimbado na entrega.

---

## 4. Evidência: tipos aceitos e como validar

### 4.1 Regra geral

Vale **qualquer evidência lícita e pertinente**, dentro ou fora da plataforma. A
plataforma não pode exigir só evidência que ela mesma gera: quem foi acusado por
ausência de leitura QR pode se defender com testemunha, foto do próprio celular ou
documento em papel. O peso é de quem decide, com motivação (§8–§9); o sistema só
organiza, preserva e sinaliza integridade — **hash prova que o arquivo não mudou
desde a ingestão, não que o conteúdo é verdadeiro.**

Toda evidência anexada ganha na ingestão: hash SHA-256, data/hora de recebimento,
autor/canal (app PIN, papel digitalizado, sistema), vínculo ao `fact_id`/`case_id`,
estado de traslado (a outra parte viu?) e legal hold enquanto houver contestação/
processo pendente. Evidência nova após o traslado gera **novo traslado** e reabre
prazo de defesa sobre ela. Acesso a evidência é logado (audit hash-chain M34);
residente e consejo nunca acessam evidência individual.

### 4.2 Matriz de tipos e validação

| Tipo | Exemplos na contestação | Como validar | Limites / armadilhas |
|---|---|---|---|
| **Foto** (app ou galeria) | Área limpa, EPP ausente, placa QR danificada, vazamento, antes/depois de OT | Original sem edição + hash; metadados (hora, dispositivo; localização só perímetro externo); comparar com foto da acusação e com hash conhecido (foto repetida/antiga = suspeita, não prova automática) | Foto editada/recortada entra como derivada referenciando o original; ausência de metadado (celular simples, WhatsApp que comprime) **não** invalida — corrobora-se com contexto/testemunha |
| **Leitura QR/NFC (M21, D19)** | "Estuve en el punto", sequência de ronda, hora do fato vs. sincronização | Placa + sessão pessoal PIN + janela da rota + tempo mínimo plausível entre pontos; offline conta pela hora do fato | Leitura rápida/duplicada/fora de janela = `suspeita` a corroborar, nunca fraude provada sozinha; placa danificada/sem rede = falha do sistema a favor do colaborador |
| **Câmera** | Trecho que mostra presença, trato, ordem recebida, emergência simultânea | Exportação do trecho ±5 min com câmera, janela, hash, quem exportou; revisão humana registrada; acesso logado | Sem biometria/reconhecimento facial como prova de identidade; câmera fora do ar/sobrescrita antes do hold não pode prejudicar quem contestou — lacuna de prova da acusação é da acusação |
| **Minuta / relevo** | Entrada/saída, visita negada por regra, pacote, ocorrência aberta, relevo completo | Minuta digital com hash e trilha de edição (versões, nunca sobrescrita); piloto papel+digital onde o gate exigir | Minuta incompleta do turno anterior protege quem recebeu; defeito registrado na entrega não é culpa de quem entregou nem de quem recebeu |
| **Documento** | Escala publicada, ordem escrita, OT, PQRS, acta, contrato/RIT, licença, recibo de insumo | Cópia com hash (não link vivo); conferir versão vigente na data do fato; escala vale a **publicada antes**, não a corrigida depois | Documento interno que o colaborador nunca viu não fundamenta falta ("procedimento desconhecido" atenua/exclui, cf. F-010) |
| **Atestado / justificativa de ausência** | Incapacidad, licença, luto, calamidade, citación legal | Empregador valida fora da plataforma; sistema guarda **categoria** ("ausência justificada — empregador"), sem diagnóstico/CID/anexo médico | Dado de saúde é sensível (Ley 1581): atestado completo fica com empregador/EPS/ARL; plataforma nunca exige foto de atestado no app do conjunto |
| **Áudio / declaração própria** | Versão ditada, ordem verbal relatada, conversa operacional lícita | Transcrição revisável + áudio original com hash; data/hora e participantes declarados | Gravação de conversa alheia/íntima pode ser ilícita: decisor com asesor avalia admissibilidade; dúvida sobre licitude não vira falta nova automática |
| **Mensagens / chat operacional** | Ordem do superior por mensagem, aviso de atraso, pedido de cobertura | Exportação/captura com contexto (quem, quando, conversa completa relevante), hash; corroborar com escala/minuta | Captura recortada sem contexto tem peso baixo; Baileys é canal de aviso — ordem disciplinar por WhatsApp pessoal não substitui canal formal |
| **Registro de sistema** | Assistência M39, OT M11, PQRS M5, inspeção SG-SST M76, log de citofonía/alarme, audit M34 | `source_ref` + trilha; conferir denominador de oportunidades e oportunidade válida (insumo, acesso, tempo) | Sensor/IoT sozinho tem teto (−5/evento, −20/90d) e nunca confirma grave; erro de escala/sistema exclui o fato |
| **Testemunha** | Residente, líder, colega, terceiro (§6) | Declaração na plataforma/acta com PIN/assinatura, identidade conhecida do processo | Ver §6: peso, reserva de identidade e conflito |
| **Evidência fora da plataforma** | Foto pessoal, documento em papel, recibo de transporte, registro de autoridade, prova de força maior (clima, via fechada) | Digitalizar com hash + declarar origem e data; decisor pode pedir original em audiência; força maior corrobora-se com fonte pública/registro do conjunto | Não se exige formato notarial para contestar ponto leve/média; exigência desproporcional de forma é barreira de defesa proibida |

### 4.3 Pedir evidência que está com a gestão

O colaborador pode contestar **pedindo revisão** de câmera, minuta, escala ou
leitura QR sem anexar nada. Nesse caso a gestão tem o dever de preservar (legal
hold imediato ao receber a contestação) e de trasladar o trecho/registro relevante
ou motivar por que não existe/não pode mostrar (dado de terceiro, retenção vencida
antes do fato ser conhecido). Se a evidência existia, estava sob controle da gestão
e sumiu depois da contestação, o decisor resolve a lacuna **a favor do colaborador**
(*in dubio*) e o fato entra na auditoria do avaliador (§11.2; cf. F-166 não
preservar evidência = grave, F-043 apagar = extremamente grave).

### 4.4 O que não é evidência suficiente sozinho

Nota de residente sem fato identificável; PQRS bruta sem validação; suspeita
algorítmica (ronda rápida, checklist <3s); score/faixa atual; antecedente pendente,
absolvido ou prescrito; denúncia anônima (vira sinal de verificação, não fato);
"todo mundo sabe". Grave/extremamente grave exige corroboração independente ou
prova documental revisada por humano — nunca só residente, só supervisor ou só
sensor (tetos por fonte da pontuação).

---

## 5. Justificativas típicas por falta (mapeadas ao catálogo)

O checklist do formulário (§3, passo 3) usa estas seis famílias + ausência
justificada + cumprimento de regra. Cada uma, quando provada, tem efeito típico:
**excluir** (não era falta), **anular** o débito, **reclassificar** o nível para
baixo ou **transferir** a responsabilidade a quem devia prover/ordenar. Exemplos
com códigos reais do catálogo de 204 faltas:

| Justificativa | Pergunta guiada (es-CO) | Efeito típico | Exemplos do catálogo onde aparece |
|---|---|---|---|
| **Força maior / clima / via fechada** | "¿Qué pasó fuera de su control? ¿Avisó a alguien?" | Exclui ou reprograma com motivo; atraso com aviso ≠ atraso silencioso | F-001/F-002 atraso; F-101 preventiva não executada; F-118 jardinería; F-129 medição piscina com área interditada; poda/piscina com chuva (§4 do catálogo: não é falta) |
| **Ordem de superior** | "¿Quién le dio la orden y cómo (verbal, mensaje, minuta)?" | Exclui/atenua do subordinado; responsabilidade sobe a quem ordenou; ordem ilegal/insegura recusada é protegida | F-009 recusa de tarefa; F-010 descumprir procedimento; F-179 ordenar tarefa insegura (extremamente grave do líder); F-180 ordenar falsificação (idem); F-157/F-194 ordem direta a terceirizado (coadministração) |
| **Falta de insumo / EPP / ferramenta / cobertura** | "¿Qué le faltaba para hacer el trabajo? ¿Lo reportó?" | Débito do subordinado = **0**; falta é de quem devia prover | F-012 não usar EPP (0 se não fornecido); F-049 sem uniforme (0 se não fornecido); F-087 área não limpa sem químico; F-188 líder não prover EPP/insumo (grave); F-178 escala insuficiente/posto descoberto (grave do líder/empresa) |
| **Falha de sistema / QR / app / câmera** | "¿La placa, el celular o la app fallaron? ¿Tiene foto?" | Exclui; leitura offline sincroniza pela hora do fato | F-053 ponto de ronda perdido; F-054 rota incompleta; F-059/F-075 não registrar (minuta fora do ar); F-065 câmera fora não reportada vs. desligada; erro de escala do sistema (§4: não é falta) |
| **Emergência simultânea** | "¿Qué emergencia atendió en ese momento?" | Eventos leves do turno = 0; tarefa deslocada reprograma; atender emergência é o comportamento certo | F-053–F-055 ronda interrompida; F-078 citofonía não atendida durante emergência; F-140 PQRS atrasada; F-164/F-165 escalar emergência (quem escalou não debita pelo resto) |
| **Erro de identidade / escala / atribuição** | "¿Ese turno/puesto era suyo? ¿Quién estaba de turno?" | Anula e corrige atribuição; débito nunca migra automaticamente a outra pessoa sem processo dela | F-003 ausência de quem não estava escalado; F-006/F-056/F-081 abandono atribuído a quem já tinha relevo; F-042 ler QR por outro (distinguir erro de login compartilhado de fraude); fato sem dono = fila de exceção, não desconto coletivo |
| **Ausência justificada** | "¿Su ausencia fue por incapacidad, licencia, luto o citación?" (categoria, sem diagnóstico) | Não pontua; sai do denominador | F-003 ausência sem escusa vira justificada; F-051 capacitação perdida com justificativa; presenteísmo doente não ganha ponto |
| **Cumpri a regra / recusa protegida** | "¿Estaba cumpliendo el reglamento o negándose a algo inseguro/ilegal?" | Exclui; queixa de residente nesse contexto nasce `possível retaliação` | F-022 trato (firmeza ao aplicar regra ≠ insulto); F-071/F-084 negar acesso sem autorização; F-011/F-106 recusar tarefa sem competência/EPP; denúncia de boa-fé e queixa ao Comité nunca pontuam |

Regras de leitura para o decisor: (1) justificativa provada de causa de gestão
(insumo, escala, sistema) **transfere** o fato para a fila do responsável —
não some, vira fato do líder/empresa (F-178/F-188) ou do score B; (2) ordem de
superior não protege quem executou ilícito evidente (furto, agressão), mas atenua
e obriga apurar quem ordenou; (3) força maior sem aviso quando podia avisar pode
reclassificar (ex.: ausência grave F-003 → média/leve pelo não aviso, um débito só,
cf. F-174); (4) justificativa repetida do mesmo tipo é sinal de processo quebrado
(placa sempre danificada, insumo sempre faltando) e entra na fila L1 como exceção
do conjunto, não como suspeita automática contra a pessoa.

---

## 6. Testemunhas

### 6.1 Quem pode testemunhar

| Testemunha | Pode declarar sobre | Cautelas |
|---|---|---|
| **Colega / par de turno** | Relevo, cobertura, emergência, ordem ouvida, presença no posto | Par que recebeu o relevo confirma completude (D10); colega subordinado ao avaliador: §6.5 |
| **Líder/supervisor** (que não é o avaliador do fato) | Inspeção, escala, insumo entregue, ocorrência | Líder que aplicou o débito é parte/acusação, não testemunha neutra do próprio ato |
| **Residente** | Fato identificável que presenciou (trato, acesso, qualidade na unidade) | Insumo amostral, nunca avaliador disciplinar; retaliação: §11.3; identidade protegida: §6.4 |
| **Terceiro** (visitante, fornecedor, técnico, autoridade) | Fato presenciado, entrega, ordem, força maior | Identidade e contato registrados; declaração remota/escrita vale com verificação de identidade proporcional |
| **Acompanhante sindical / representante** | Regularidade do procedimento, o que foi dito em audiência | Não substitui a versão do colaborador; pode pedir diligências e ajustes |

Ninguém é obrigado pela plataforma a testemunhar contra si; testemunha pode
declarar só sobre o que viu/ouviu diretamente — boato e "ouvi dizer" são
registrados como tal e têm peso baixo. Menor de idade e vítima de acoso/violência
seguem protocolo do empregador/Comité com asesor, fora do fluxo comum de ponto.

### 6.2 Como declara (plataforma, assinatura/PIN)

1. Colaborador indica testemunha no formulário (nome/rol/contato) **ou** a gestão
   convida testemunha da acusação — nos dois casos a plataforma convida, com aviso
   sem conteúdo disciplinar por Baileys e acesso por PIN/link pessoal sem email
   para colega; residente/terceiro usa canal próprio já existente (app do
   residente, papel assistido).
2. Declaração guiada es-CO: "¿Qué vio o escuchó directamente? ¿Cuándo y dónde?
   ¿Cómo lo sabe?" + relação com as partes e interesse no caso (conflito declarado).
3. Assinatura: **PIN pessoal** (colega/líder), assinatura em papel/acta T1, ou
   confirmação no app do residente. Declaração verbal vira acta lida e assinada.
   PIN compartilhado invalida a declaração como prova de autoria até ratificação.
4. Traslado: declaração entra no pacote e é mostrada à outra parte na medida do
   §6.4; perguntas complementares são feitas pelo decisor/instrutor, não por
   confronto direto entre colaborador e testemunha residente.
5. Prazo: testemunha indicada na contestação é convidada em ≤2 dias úteis e tem
   ≥3 dias úteis para declarar; se não responder, o caso decide com o que há —
   ausência de testemunha não prejudica quem a indicou, salvo se era a única prova
   de fato que só ela podia confirmar (aí vale *in dubio*, não presunção contra).

### 6.3 Peso da prova testemunhal

- Testemunha direta, coerente, sem interesse e corroborada por registro (minuta,
  câmera, QR) tem peso alto; testemunha única de fato grave, sem corroboração,
  **não confirma grave/extremamente grave sozinha** — no máximo sustenta média ou
  abertura de apuração.
- Contradição entre testemunhas resolve-se por corroboração e proximidade do fato,
  não por cargo: residente não vale mais que vigilante, líder não vale mais que
  colega. Decisor motiva por que acreditou em quem (§8.2).
- Declaração que muda depois é registrada em versões; mudar de versão não é falta
  automática — só falsidade intencional provada, em processo separado (§11.1).
- Testemunha da acusação que não quer declarar quando chamada enfraquece a
  acusação que dependia dela; o colaborador não tem de "provar inocência" contra
  testemunha fantasma.

### 6.4 Testemunha que não quer se expor: reserva de identidade e limites

Três níveis, escolhidos pela testemunha e validados pelo decisor:

| Nível | O que o colaborador vê | Quando cabe | Limite |
|---|---|---|---|
| **Identificada** (padrão) | Nome, rol e declaração | Colega/líder em fato operacional comum | — |
| **Identidade reservada** | Rol genérico ("residente de la torre B", "compañero de turno") + conteúdo integral da declaração; identidade conhecida só do decisor/instrutor e registrada sob sigilo | Medo plausível de retaliação, residente vizinho, subordinado do avaliador | Conteúdo nunca é secreto: defesa precisa saber **o que** se afirma para responder; só o **quem** se reserva |
| **Relato protegido** (Comité/asesor) | Resumo validado pelo instrutor, sem detalhes que identifiquem | Acoso, violência, discriminação, denúncia contra superior | Não sustenta sozinho débito grave/extremamente grave; exige corroboração independente e decisão do empregador com asesor |

Limites duros: **prova secreta não condena** — fato decisivo que o colaborador não
pôde conhecer nem controverter não fundamenta débito nem sanção (traslado total,
art. 115). Reserva não protege testemunha de responder por falsidade provada em
processo próprio, com identidade revelada à instância que apura. Se a reserva
impedir a defesa de forma insuperável, o decisor reduz o peso ou exclui a prova —
a proteção da testemunha não pode custar o devido processo do acusado, nem o
contrário.

### 6.5 Proteção anti-retaliação, subordinado ao avaliador e conflito

- **Anti-retaliação:** retaliar denunciante/testemunha ou obstruir queixa é
  **F-045, extremamente grave (−70)**; escala/tarefa retaliatória é F-185 (grave);
  expor score/caso é F-184 (grave). Sistema monitora pós-declaração: mudança de
  escala, pico de débitos leves ou avaliação negativa da testemunha em 90 dias
  gera alerta L1 e quarentena dos eventos até revisão por instância distinta.
- **Testemunha subordinada ao avaliador:** declara a instrutor/decisor que **não**
  seja seu chefe direto; chefe não vê declaração reservada de subordinado nem pode
  pedir "quem falou". Se o avaliador é o chefe da única testemunha, a contestação
  sobe de instância automaticamente (§8.1).
- **Conflito de interesse da testemunha:** parentesco, relação com residente
  reclamante, disputa por turno/posto, benefício com a saída do colaborador —
  declarado no formulário e valorado no peso, não como exclusão automática.
  Testemunha com conflito ocultado e provado perde peso e responde pelo §11.1 só
  se houve falsidade intencional.
- **Conluio:** declarações idênticas em rajada, mesmo texto, contas novas ou par
  que sempre valida o outro entram em quarentena de 7 dias com peso 0 até revisão
  (anti-gaming da pontuação; cf. F-192 conluio de avaliação, grave).

---

## 7. Efeito suspensivo por nível

| Nível | Ao contestar/impugnar | O que continua valendo |
|---|---|---|
| **Leve** | Débito **congelado**: sai do cálculo de faixa, de reincidência e de qualquer consequência até decidir; extrato mostra "en revisión, sin efecto en su saldo" | Conversa de seguimento pode acontecer; fato continua visível ao titular e ao decisor |
| **Média** (via A) | Idem: congelado; não conta para escalada a grave nem para plano enquanto pendente | Correção operacional (refazer tarefa/ronda) pode ser pedida — corrigir serviço não é sanção |
| **Média** (via B, advertência formal) | Impugnação suspende efeito de antecedente e débito; advertência não é citada em reincidência até firmeza | Registro do processo e evidência preservados |
| **Grave** | Débito ainda não existe (`pendente_processo`); impugnação da decisão **suspende débito e execução** da sanção até decidir | Medida de segurança por risco atual, revisada ≤72h, continua — é proteção, não sanção; plano de melhoria com recursos pode seguir se não for punitivo |
| **Extremamente grave** | Idem: sem débito antes de decisão firme; impugnação suspende débito/execução | Medida imediata (retirar do posto, revogar acesso sensível, recolher chave/arma) continua só com risco atual motivado e revisão ≤72h; acesso ao próprio extrato e à defesa **nunca** é revogado; denúncia à autoridade segue seu curso próprio |

Congelamento é automático ao protocolar (recibo = congelamento), sem depender de
aceite do líder. Se a contestação for manifestamente de outro fato/pessoa (erro de
protocolo), o decisor corrige o vínculo em ≤2 dias úteis mantendo a data original —
erro de formulário não faz perder o efeito suspensivo.

---

## 8. Quem decide, prazos de decisão e silêncio

### 8.1 Quem decide (nunca quem aplicou)

| Instância | Decide | Nunca decide |
|---|---|---|
| **Contestação leve/média via A** | Líder de outro turno/equipe, administrador do conjunto ou RH da empregadora — quem **não** registrou/aplicou o débito | Quem aplicou, quem é testemunha decisiva, residente reclamante, consejo |
| **Advertência formal média (via B)** | Responsável do empregador (§10.4) distinto de quem propôs; impugnação sobe ao superior dele | Líder direto sozinho se foi parte/testemunha |
| **Grave/extremamente grave** | Decisor do empregador no processo art. 115 (instrutor ≠ decisor sempre que a estrutura permitir); impugnação em **instância distinta** de quem decidiu | Cliente sobre terceirizado; administradora sobre empregado da empresa; plataforma |
| **Score B (empresa/autônomo)** | Gestor do contrato da copropiedad/administradora para glosa/SLA; impugnação ao superior/comité contratual | Quem aceitou o serviço e gerou a glosa, sozinho, na impugnação |
| **Reputação C (classe R)** | Moderação da plataforma sobre visibilidade/disputa do serviço contratado | Condomínio sobre profissional do residente (fronteira F1) |

**Conflito e impedimento (declaração obrigatória na tela de decisão, §10.3):**
parentesco/relação com parte ou testemunha decisiva, benefício com o resultado,
ter sido vítima/testemunha/avaliador do fato, ter ordenado a conduta contestada,
disputa prévia registrada (Comité, queixa). Impedido se declara e o sistema
reencaminha sem que o colaborador precise pedir; se o colaborador apontar conflito
com fato concreto, decide o superior em ≤2 dias úteis com o prazo de decisão
suspenso só nesse incidente — nunca além do teto de 10 dias sem aceitar a
contestação de ponto.

**Instância distinta na impugnação** significa pessoa diferente, com autoridade
igual ou maior, que não participou da decisão impugnada nem da instrução decisiva.
Em estrutura pequena sem segunda pessoa, sobe para fora do conjunto: RH/direção da
administradora ou da empresa empregadora. "Revisado pelo mesmo e mantido" não é
impugnação — o sistema bloqueia decisor = impugnado.

### 8.2 Como decide: motivação obrigatória

Decisão sem motivação é inválida no desenho e o sistema não a publica. Campos
obrigatórios (§10.3): fatos provados e não provados; evidência valorada uma a uma
(inclusive por que testemunha foi acreditada ou não); justificativa acolhida ou
rejeitada com motivo; nível final e pontos exatos dentro da faixa; norma/RIT ou
cláusula SLA aplicada; proporcionalidade (antecedentes **firmes**, dano, intenção/
negligência, colaboração, normalização de turno/carga); efeito no extrato e prazo/
via de impugnação. Modelo curto es-CO em linguagem simples acompanha a decisão
formal T4 quando houver processo. Decidir "mantém porque o sistema registrou" é
proibido: registro é indício, decisão é juízo humano motivado.

### 8.3 Prazos de decisão e o silêncio que aceita

- **Contestação/impugnação: decidir em ≤10 dias úteis** do protocolo (leve, média,
  grave e extremamente grave). Alertas em D+1/D+5, escalada ao suplente/superior
  em D+8 (§10.5).
- **Silêncio em 10 dias úteis = contestação aceita.** Leve/média: débito anulado
  por estorno automático registrado como "aceptada por silencio de la gestión",
  com responsável pela fila identificado na auditoria. Grave/extremamente grave:
  impugnação aceita **nos efeitos** — débito não entra ou cai por estorno e sanção
  não executa; medida de segurança só permanece se risco atual for remotivado e
  revisado ≤72h. O fato e o processo ficam arquivados com o desfecho; reabrir o
  mesmo fato para punir depois viola *non bis in idem* e a inmediatez — só fato
  novo abre caso novo.
- **Sanção nunca nasce do silêncio** (§10.6): silêncio não confirma advertência,
  suspensão, multa, glosa nem terminación. O silêncio só opera **a favor** de quem
  contestou ou contra a proposta punitiva que ninguém avaliou.
- Decisão tardia depois do silêncio não revive o débito; se a gestão descobrir
  fraude na contestação, o caminho é processo separado por falsificação (§11.1),
  não ressuscitar o ponto anulado.
- Prorrogação: só com motivo registrado **antes** de vencer e ciência do
  colaborador, uma vez, até +5 dias úteis, em grave/extremamente grave com
  diligência pendente de terceiro (autoridade, perícia). Leve/média não prorroga:
  10 dias é o teto e o silêncio aceita.

---

## 9. Resultados possíveis e registro no extrato

### 9.1 Quatro resultados (e só estes)

| Resultado | Quando | Efeito em pontos | Efeito formal |
|---|---|---|---|
| **Anular** | Fato não ocorreu, não era a pessoa, sem oportunidade válida, justificativa excludente, evidência insuficiente | Estorno integral; fato sai de reincidência e de faixa | Sem antecedente; correção comunicada a quem viu faixa/decisão errada |
| **Reduzir** | Fato ocorreu, mas pontos desproporcionais (normalização, atenuante, dano menor) | Estorno parcial; novo valor dentro da faixa do nível | Antecedente, se formal, fica com o valor reduzido |
| **Reclassificar nível** | Fato é de nível menor (ou maior só com novo pliego e nova defesa — nunca na contestação do colaborador) | Estorno e novo débito na faixa do nível correto, um lançamento líquido auditável | Via muda junto: grave reclassificada a média sai do processo para via B/A; advertência incompatível cai |
| **Manter** | Fato provado, nível e pontos proporcionais, justificativa rejeitada com motivo | Débito descongela e volta a contar desde a origem (decaimento recalculado, sem punir o tempo de revisão) | Cabe impugnação se ainda não houve; firmeza após prazo/decisão da impugnação |

Resultado parcial misto é permitido por fato (ex.: anula 1 ponto de ronda, mantém
outro) desde que cada `fact_id` tenha um desfecho único e motivado. Decisor pode
conceder além do pedido (anular quando pediram reduzir) e deve registrar de ofício
erro de sistema que encontrar, mesmo se o colaborador contestou outra coisa.

### 9.2 Estorno com hash, sem apagar histórico

Ledger é **append-only**: nada se apaga nem se sobrescreve.

```
Linha original:   fact_id F-053 · −4 · confirmado · hash H1
Contestação:      radicado #1234 · congelado · hash H2 (ref. H1)
Decisão:          anular · decisor [rol] · motivação · hash H3 (ref. H2)
Estorno:          +4 · estorno de F-053 · hash H4 (ref. H1+H3) · saldo recalculado
```

- Extrato do colaborador mostra a história inteira em linguagem simples: débito,
  "en revisión", decisão e estorno, com saldo antes/depois e link ao caso.
- Saldo e faixa recalculam **desde a origem** (decaimento e tetos reaplicados);
  quem viu faixa errada (líder, administrador, agregado de consejo) recebe
  correção sem detalhe disciplinar novo.
- Antecedente anulado sai da janela de reincidência; antecedente reduzido/
  reclassificado conta pelo nível final. Fato anulado nunca é citado em pliego
  futuro como antecedente — citá-lo é erro que a impugnação corrige.
- Retenção: bruto/foto 12 meses, score/plano 24 meses, auditoria 36 meses,
  processo formal pelo prazo do empregador; legal hold prevalece sobre expurgo.
  Exportação do titular (Ley 1581) inclui contestações, decisões e estornos.

---

## 10. Avaliação do responsável para punições previstas em lei

> Pergunta do Julio (2026-12-12 13:47): em que casos/níveis o sistema precisa da
> avaliação do responsável para aplicar punições previstas em lei?
> **Resposta curta: em todos os casos em que há punição legal — advertência formal
> com antecedente, suspensão, multa, terminación, glosa contratual e qualquer
> efeito sobre salário, vínculo ou contrato. O sistema detecta, registra, propõe
> nível/pontos e organiza evidência; punição legal nunca é automática, em nenhum
> nível, nem por silêncio, nem por limiar de score.**

### 10.1 Matriz: o que o sistema faz sozinho × o que exige responsável

| Caso / nível | Sistema pode sozinho | Exige avaliação e assinatura do responsável (§10.4) |
|---|---|---|
| **Leve via A** (só pontos −1..−5, conversa) | Detectar indício, registrar `pendente`, notificar ≤24h, propor pontos, congelar ao contestar, estornar por silêncio de 10 dias | Confirmar débito contestado ou com justificativa; qualquer advertência que vire antecedente, multa por atraso/falta (art. 113) ou efeito em folha — aí já não é "só ponto" e entra o rito formal |
| **Média via A** (só pontos −6..−15, 1ª vez sem dano) | Idem + sugerir conversa/plano por padrão | Confirmar débito contestado; decidir plano com consequência adversa; escalar por reincidência quando isso mudar a via |
| **Média via B** (advertência formal + pontos) | Montar dossiê, calcular prazos, gerar rascunho T2/T3, bloquear decisão antes da defesa ≥5 dias | **Sempre:** abrir, ouvir descargos, decidir advertência/suspensão/multa dentro do RIT, assinar T4; impugnação em instância distinta |
| **Grave** (−16..−40) | Preservar evidência com hold, propor nível, impedir débito antes de firmeza, alertar prazos | **Sempre:** processo art. 115 completo, medida de segurança se houver risco, decisão motivada e sanção proporcional; débito só após firmeza |
| **Extremamente grave** (−41..−80) | Alerta imediato, hold, proposta de medida, bloqueio de débito automático | **Sempre e imediato:** humano avalia medida de segurança no ato; processo urgente sem encurtar defesa; terminación con justa causa só com causal art. 62 provada, motivo no ato (art. 66), aviso quando exigido e `fuero_check` atestado |
| **Reincidência que sobe nível** | Calcular escalada com antecedentes firmes e explicar no extrato | Validar que RIT/contrato prevê reincidência como agravante; sem mapeamento, mantém nível base (informativo) |
| **Baixo rendimento / substituição** | Mostrar AND de 7 critérios e o que falta; gerar dossiê com hash | Empregador decide rito art. 62-9/Decreto 1072 (direto) ou empresa decide medidas de pessoal (terceirizado); cliente só pede correção do **serviço** (T5) |
| **Glosa / score B** (empresa/autônomo) | Calcular SLA, propor glosa com teto, abrir contraditório 48h | Gestor do contrato decide glosa/rescisão; nunca abaixo da tarifa mínima de vigilância; nunca desconto do trabalhador |
| **Reputação C** (classe R) | Registrar avaliação, quarentena anti-conluio, propor moderação | Moderador humano decide suspensão de vitrine/disputa; não é sanção trabalhista nem decisão do condomínio |
| **Regime D** (morador, consejo, visitante) | Registrar fato para o instituto próprio (M25 sanciones, assembleia) | Sem pontuação e sem punição pela plataforma; devido processo é o do regulamento/Ley 675 |

Regras duras da matriz: (1) limiar de score/faixa só cria **tarefa humana**, nunca
sanção; (2) desconto salarial por ponto é impossível no código — multa só a do
art. 113 (atraso/falta sem escusa, ≤1/5 do salário-dia, destino a prêmios) decidida
pelo empregador; (3) suspensão só dentro do RIT e dos tetos do art. 112 (≤8 dias,
≤2 meses em reincidência); (4) conduta sem artigo do RIT/cláusula mapeada é
informativa — conversa e melhoria, não punição (art. 114); (5) `fuero_check`
`blocked` congela decisão adversa grave/extremamente grave, sem gravar o motivo.

### 10.2 Fila de avaliação do responsável (o que chega, SLA por nível)

Fila única por empregador/contrato, ordenada por risco e prazo — não por quem
grita mais alto. Cada item chega com: fato e nível proposto, evidência com hash e
estado de traslado, justificativa/contestação, histórico firme, prazo restante e
ação pedida em uma frase ("Confirmar, reducir o anular −10" / "Decidir sanción
grave" / "Revisar medida de seguridad").

| Tipo de item | Entra na fila quando | SLA do responsável |
|---|---|---|
| Triagem de fato novo | Detecção/registro | ≤2 dias hábeis; extremamente grave **imediato** |
| Justificativa leve/média | Colaborador justifica ou vence 48h–5d | Decidir confirmação/exclusão em ≤5 dias hábeis; sem decisão em 10, ponto não confirma (cai) |
| Contestação de ponto | Protocolo com radicado | **≤10 dias úteis**; silêncio aceita (§8.3) |
| Abertura grave / extremamente grave | Triagem via C | Pliego ≤5 dias hábeis / ≤24–48h |
| Medida de segurança | Risco atual detectado | Avaliar no ato; **revisar ≤72h** e a cada prorrogação |
| Decisão após descargos/audiência | Defesa apresentada ou prazo vencido | ≤5 dias hábeis da audiência |
| Impugnação | Protocolo | **≤10 dias úteis**, instância distinta; silêncio aceita nos efeitos |
| Glosa score B | SLA descumprido com contraditório 48h | Decidir em ≤5 dias hábeis do contraditório |
| Exceções L1 | Prazo vencendo, medida sem revisão, avaliador fora da curva (§11.2), fato sem dono | Triagem ≤2 dias hábeis pela administradora/empresa |

Fila mostra envelhecimento (verde/amarelo D-3/vermelho D-1), responsável atual e
suplente, e bloqueia atalhos: item grave não pode ser fechado como "conversa",
item com defesa pendente não aceita decisão, item sem `fuero_check` não aceita
decisão adversa grave. Volume não é desculpa de desenho: se a fila estoura o SLA
de forma repetida, isso é métrica de gestão auditada (§11.2), não motivo para
automatizar punição.

### 10.3 Tela de decisão (evidência + histórico + contestação)

Uma tela, sem caça a anexos, nesta ordem:

1. **Resumo do fato:** o que se imputa, código F-###, nível proposto/final, pontos
   na faixa, data do fato e do conhecimento (inmediatez), via A/B/C.
2. **Evidência dos dois lados:** pacote com hash, traslado feito?, lacunas
   (câmera fora, testemunha que não declarou), força de cada item e tetos por
   fonte aplicados.
3. **Versão do colaborador:** justificativa/descargos/contestação na íntegra
   (texto/áudio transcrito), justificativas marcadas (§5), pedido feito,
   acompanhante/ajustes pedidos e respondidos.
4. **Testemunhas:** declarações, nível de reserva (§6.4), conflito declarado,
   corroboração cruzada.
5. **Histórico que pode contar:** só antecedentes **firmes** dentro da janela
   (90/180d), plano de melhoria e recursos entregues, score como contexto
   (faixa 90d, denominador, normalização) — nunca como prova do fato.
   Antecedente pendente/anulado/prescrito aparece riscado como "no cuenta".
6. **Base legal/contratual:** artigo do RIT ou cláusula SLA mapeada, escala de
   sanção permitida, tetos arts. 112–113, `fuero_check: cleared|blocked` sem
   motivo, alertas de coadministração/tarifa mínima quando terceirizado.
7. **Decisão:** botões anular / reducir / reclasificar / mantener (contestação) ou
   absolver / arquivar / sancionar com sanção escolhida da escala do RIT
   (processo); pontos exatos validados contra a faixa do nível; **motivação
   obrigatória** com campos guiados (§8.2) — botão de assinar só habilita com
   motivação, conflito declarado e bloqueios resolvidos.
8. **Assinatura:** step-up com PIN pessoal do responsável + confirmação do texto
   ("Decido y firmo esta decisión") gerando documento com hash, data/hora e
   versão do template. PIN de outra pessoa, assinatura por delegação verbal ou
   "aprovado no WhatsApp" não valem.

### 10.4 Quem é o responsável, por vínculo

| Vínculo | Responsável que avalia e assina punição | Quem **não** é responsável |
|---|---|---|
| **Direto da copropiedad** | Administrador PH como preposto do empregador, com RH/asesor; impugnação ao superior/consejo apenas como instância do empregador quando o RIT assim previr, sem expor caso a residentes | Consejo decidindo sanção individual em reunião aberta; residente; líder que aplicou |
| **Da administradora** (alocado) | RH/direção da administradora (empregadora); administrador do conjunto fornece evidência do serviço | Copropiedad/consejo dando ordem disciplinar direta ao empregado da administradora |
| **Terceirizado** (empresa de vigilância/aseo/serviço) | Supervisor/RH **da empresa empregadora** decide pessoa; cliente decide só correção/glosa do **serviço** (T5) | Administrador/consejo pontuando, advertindo ou pedindo demissão de pessoa determinada |
| **Autônomo/empresa classe C (B)** | Gestor do contrato decide glosa, multa contratual, rescisão — sem sanção trabalhista | Plataforma retendo pagamento por score sem contraditório contratual |
| **Classe R (C)** | Moderação da plataforma decide reputação/vitrine; cliente decide sua relação privada | Condomínio/administradora sobre profissional do residente |
| **Regime D** | Instituto próprio (assembleia, regulamento, autoridade) | Plataforma pontuando ou punindo morador/consejo/visitante |

### 10.5 Delegação, ausência e nunca autoaprovação

- **Suplente pré-registrado:** cada responsável tem suplente nomeado de autoridade
  igual/maior, registrado antes da ausência, com vigência e escopo. Delegação é
  ato registrado (quem, para quem, de quando a quando, quais filas) — nunca
  empréstimo de PIN/senha, que é falta grave F-039 e invalida a assinatura.
- **Ausência imprevista:** fila reencaminha ao suplente em D+2 sem ação do
  responsável ou de imediato em extremamente grave/medida de segurança. Férias do
  decisor não suspendem prazo do colaborador nem salvam a gestão do silêncio.
- **Nunca autoaprovação:** quem propôs/aplicou, quem é parte/testemunha, quem
  ordenou a conduta e quem se beneficia não decide nem impugna o próprio ato; o
  sistema bloqueia por identidade, não por confiança. Responsável não aprova a
  própria contestação, a própria glosa nem a própria medida prorrogada sem revisão
  de outro.
- **Delegação para baixo proibida em punição legal:** líder pode instruir e propor;
  advertência formal, suspensão, multa, terminación e glosa só assinam os
  responsáveis da §10.4 ou suplente de mesmo nível. Estagiário/auxiliar prepara
  rascunho, não decide.
- Toda delegação e reencaminhamento entra na auditoria com hash; colaborador vê
  o **rol** de quem decidirá e pode apontar conflito (§8.1) sem saber dados
  pessoais desnecessários do decisor.

### 10.6 Se o responsável não decide no prazo

| Situação | Pontos | Sanção/punição legal |
|---|---|---|
| Contestação leve/média sem decisão em 10 dias úteis | **Aceita: estorno integral** | Nenhuma nasce; advertência não confirmada não vira antecedente |
| Justificativa sem confirmação em 10 dias hábeis | Ponto proposto **não confirma** e cai | Sem sanção; fato arquivado como não confirmado |
| Grave/extremamente grave sem decisão no prazo do processo | Débito **não entra** (só após firmeza) | **Sanção não se aplica por silêncio**; caso escala ao superior, inmediatez fica registrada contra a gestão, medida de segurança expira ou é remotivada ≤72h |
| Impugnação sem decisão em 10 dias úteis | Aceita nos efeitos: estorno/não débito | Execução suspensa se torna definitiva; sanção não executa |
| Glosa B sem decisão após contraditório | Score B não debita a glosa proposta | Glosa não cobra; contrato segue sem desconto até decisão motivada |
| Medida de segurança sem revisão em 72h | Zero pontos, como sempre | Medida **expira**: acesso/credencial reativa salvo nova avaliação de risco atual assinada por responsável |

Resumo operacional: **o relógio pune a gestão, nunca o colaborador.** Atraso
repetido do responsável é métrica auditada (§11.2) e, se intencional para
prejudicar (segurar defesa, deixar medida vencer contra a pessoa, decidir sem
processo), pode ser falta do líder — F-183 sancionar sem devido processo (grave),
F-181 perseguição/avaliação enviesada (grave), F-191 manipular score
(extremamente grave).

### 10.7 Registro de quem decidiu e motivação

Cada decisão guarda, imutável e auditável: decisor (identidade, rol, vínculo com o
empregador), suplente/delegação se houver, conflito declarado, data/hora,
assinatura PIN com hash do documento e versão do template, motivação completa
(§8.2), evidência valorada, nível/pontos/sanção, prazo e instância de impugnação,
e quem foi notificado da correção. Colaborador acessa a decisão e a motivação no
app/papel; L1 audita prazos e padrões sem ranking nominal; plataforma só acessa
conteúdo disciplinar por break-glass auditado. Decisão editada depois é documento
novo que referencia o anterior — nunca sobrescrita silenciosa.

---

## 11. Anti-abuso dos dois lados e limite de contestações

### 11.1 Contestação de má-fé / evidência falsa: que nível é?

**Contestar e perder não é falta.** Versão rejeitada, exagero, erro de memória,
justificativa fraca ou testemunha que não convenceu = contestação improcedente,
sem ponto, sem antecedente, sem citação futura como "má-fé". Só vira falta a
**falsidade intencional provada** em processo separado, com descargos próprios e
decisor distinto do que negou a contestação — reconciliado com o catálogo:

| Conduta provada (dolo, não erro) | Código do catálogo | Nível | Pontos |
|---|---|---|---|
| Foto/documento/checklist falso para sustentar contestação ou presença | F-041 falsificar leitura QR/NFC, foto ou checklist | **Extremamente grave** | −41..−80 (âncora −60) |
| Certificado/atestado/documento falso para obter vantagem ou justificar ausência | F-047 documento falso; F-197 se empresa (score B) | **Extremamente grave** | −41..−80 (âncora −70) |
| Alterar/apagar evidência, minuta ou log para vencer contestação | F-043 | **Extremamente grave** | −41..−80 (âncora −70) |
| Mentir/ocultar fato relevante em apuração | F-044 | **Grave** (extremamente se encobriu ilícito) | −16..−40 (âncora −35) |
| Ler QR/assinar por outro ou emprestar PIN para simular presença/testemunho | F-042 (F-039 compartilhar PIN) | **Grave** (extremamente se conluio p/ encobrir ausência/furto) | −16..−40 |
| Testemunha que declara fato falso intencionalmente | F-044 por analogia; conluio F-192 se combinado | **Grave**; extremamente se encobriu ilícito | −16..−40 ou faixa extrema |
| Contestação repetida sem fato novo, só para congelar ponto | Nenhum código: não é falta | — | 0; trata-se pelo limite §11.4 (não reabre sem fato novo), sem punir o ato de contestar |

Salvaguardas: suspeita algorítmica (hash repetido, metadado estranho) abre
verificação, não processo automático; ônus de provar dolo é da gestão; defesa
pode alegar erro, celular compartilhado, foto ilustrativa identificada como tal.
Punição por falsidade segue §10 (responsável, processo, nunca automática) e não
revive débito anulado por silêncio (§8.3).

### 11.2 Avaliador que perde repetidamente: métricas e limiares de auditoria

Quem avalia também é avaliado — no processo, não em ranking público. Janela móvel
de 90 dias, só com amostra mínima para não punir ruído:

| Métrica (por avaliador/decisor) | Amostra mínima | Amarelo: calibração | Vermelho: auditoria L1 + segundo avaliador |
|---|---|---|---|
| Contestações anuladas+reduzidas / decididas | ≥20 decisões | >30% | >40% ou ≥3 graves anuladas |
| Débitos excluídos por erro de sistema/atribuição que ele confirmou | ≥20 fatos | >10% | >20% |
| Decisões fora do prazo / silêncios que aceitaram | ≥10 itens | >10% ou 2 silêncios | >20% ou 4 silêncios |
| Desvio vs. pares (taxa de débito por oportunidade, mesma função/turno) | Coorte ≥5 avaliadores | Fora de 2 desvios-padrão | Fora de 2 desvios por 2 janelas seguidas |
| Concentração numa pessoa (débitos a 1 colaborador / total dele) sem corroboração | ≥15 débitos | >40% | >60% ou padrão pós-denúncia/testemunho |
| Medidas de segurança sem revisão ≤72h ou repetidas sem fato firme | ≥3 medidas | 1 vencida | 2+ vencidas ou repetição contra a mesma pessoa |

Consequências escalonadas, também com devido processo do avaliador: feedback e
calibração com segundo avaliador → eventos dele nascem `pendente` até co-assinatura
→ suspensão temporária de aplicar grave/extremamente grave → processo se houver
dolo/perseguição (F-181 grave, F-183 grave, F-184 grave, F-191 extremamente
grave). Métrica é gatilho de auditoria, nunca prova automática de viés; avaliador
vê os próprios números e pode contestar a métrica pelo mesmo canal.

### 11.3 Residente em retaliação

- Queixa de residente **nunca debita sozinha**: teto de fonte −20/90 dias,
  corroboração obrigatória para passar de leve, fato identificável exigido.
- Contexto de regra cumprida no mesmo turno (acesso negado, registro exigido,
  manual aplicado) marca a queixa como `possível retaliação`; só conta se revisão
  humana afastar a hipótese com motivo escrito.
- Residente com ≥3 queixas improcedentes em 90 dias: peso de avaliação 0,25×;
  reincidência: peso 0 por 90 dias, comunicado ao administrador — nunca ao
  colaborador avaliado, e sem expor o residente a confronto.
- Rajada combinada (≥3 unidades em 24h, texto similar): quarentena 7 dias, peso 0
  até revisão. Residente é regime D: não perde "pontos"; consequência é peso da
  fonte, PQRS respondida com o fato e, se houver ameaça/acoso, instituto próprio
  (manual de convivência, Comité, autoridade). Administrador que retalia
  residente reclamante é F-152 (grave); líder que usa queixa retaliatória para
  perseguir é F-181 (grave).
- Identidade do residente reclamante não é exposta ao colaborador além do
  necessário à defesa (§6.4); resultado da contestação não é comunicado ao
  residente como "ganhou/perdeu" — ele recebe resposta do seu PQRS/serviço.

### 11.4 Limite sem bloquear defesa

- **1 contestação por fato + 1 impugnação** da decisão. Dentro do prazo, emendas e
  anexos são livres e contam como a mesma contestação.
- **Fato novo reabre:** evidência nova relevante que não estava disponível, erro
  de identidade/sistema descoberto depois, testemunha antes inacessível, decisão
  baseada em evidência que caiu (câmera de outro dia). Reabertura é pedida à
  instância distinta, que decide admissibilidade em ≤5 dias úteis com motivo;
  admitida, congela de novo e decide em ≤10.
- **Sem cota mensal, sem taxa, sem "já contestou muito":** quem tem muitos débitos
  errados pode contestar todos; padrão de contestação é métrica do avaliador
  (§11.2), não culpa de quem contesta.
- Contestação idêntica repetida sem fato novo é juntada ao caso e respondida com
  referência à decisão anterior — não gera novo congelamento nem falta.
- Vias externas nunca são bloqueadas nem condicionadas a esgotar a plataforma:
  Comité de Convivencia, sindicato, Ministério do Trabalho, SIC (Ley 1581) e juiz
  são informados no rodapé da decisão, em es-CO simples.

---

## 12. Por vínculo: contesta perante quem, quem vê o quê

| Vínculo / regime | Contesta perante quem | Quem vê a contestação e o ledger | Quem vê só agregado / nada |
|---|---|---|---|
| **Direto da copropiedad (A)** | Empregador copropiedad: instância distinta do avaliador (§8.1), impugnação ao superior/RH | Colaborador (tudo de si), decisor, RH/asesor do empregador | Consejo: agregado k≥5 sem nome; residente: nada do caso |
| **Da administradora (A adaptado)** | Administradora empregadora; conjunto fornece evidência do serviço | Colaborador, administradora; administrador do conjunto vê estado do serviço, não dossiê disciplinar | Consejo/copropiedad: agregado do serviço da administradora |
| **Terceirizado (A na empresa)** | **Empresa empregadora** — contestação, descargos e impugnação são dela; cliente não recebe contestação da pessoa nem decide ponto dela | Colaborador, supervisor/RH da empresa; ledger individual **só à empresa** | Copropiedad/administradora/consejo: agregado SLA/scorecard, dossiê de serviço e T5, sem ranking nominal nem sanção interna |
| **Autônomo/empresa classe C (B)** | Gestor do contrato (glosa/SLA) com contraditório 48h; impugnação à instância contratual distinta | Empresa/autônomo, gestor do contrato, consejo no nível do contrato | Residente: status do serviço; empregados da empresa: caso interno é da empresa |
| **Profissional classe R (C)** | Moderação da plataforma (reputação/disputa); cliente residente na relação privada | Profissional, cliente contratante no limite do serviço, moderação | Condomínio/administradora: **nada** (fronteira F1); sem ledger trabalhista |
| **Regime D** (morador, consejo, visitante, trabalhador da unidade, plataforma) | Instituto próprio: M25/assembleia (morador), empregador residente (trabalhador da unidade, fora da plataforma), canais internos (plataforma) | Conforme o instituto | Sem pontuação, sem contestação de pontos porque não há pontos |

Score não viaja entre empresas/conjuntos como ficha: nova relação começa em
1000/calibração; contestação antiga não é mostrada a novo empregador. Dentro do
mesmo vínculo, histórico firme acompanha com denominador e contexto; anulado não
acompanha como antecedente (§9.2).

---

## 13. Fluxos por nível em passos numerados (com tempos)

### 13.1 Leve (−1..−5) — via A

1. **D0, ≤24h:** sistema/líder registra indício `pendente`; colaborador é avisado
   no app (Baileys só "tiene una novedad") com fato, evidência e prazo.
2. **48h–5 dias:** colaborador justifica no app/papel/áudio ou silencia (silêncio
   ≠ confissão). Justificativa aceita → fato excluído, 0 pontos, fim.
3. **≤5 dias hábeis após justificativa/prazo:** líder valida oportunidade e
   confirma ou exclui; sem confirmação em 10 dias hábeis, ponto cai (§10.6).
4. **Débito confirmado:** extrato mostra −1..−5, motivo e botão contestar.
5. **5 dias úteis:** contestação protocola com radicado e **congela** o ponto.
6. **≤10 dias úteis:** instância distinta decide anular/reduzir/reclassificar/
   manter com motivação; silêncio = aceita e estorna.
7. **Firmeza:** sem contestação no prazo ou com decisão mantendo, ponto conta e
   decai (meia-vida 30d); 3 leves firmes/90d fazem a 4ª da família virar média.

### 13.2 Média (−6..−15) — via A e via B

1. **D0, ≤24h:** registro `pendente` e aviso como na leve; triagem ≤2 dias hábeis
   escolhe via A (1ª vez, sem dano) ou via B (reincidente/com dano a terceiro).
2. **Via A:** justificativa 48h–5d → confirmação do líder → débito −6..−15 →
   contestação em 5 dias úteis congela → decisão ≤10 dias úteis, silêncio aceita.
3. **Via B:** pliego/abertura com traslado → descargos **≥5 dias** → audiência se
   pedida/necessária → responsável do empregador decide advertência formal +
   débito único com motivação e assinatura PIN (§10).
4. **Impugnação via B:** ≥5 dias úteis a instância distinta, suspende antecedente
   e débito; decisão ≤10 dias úteis, silêncio aceita nos efeitos.
5. **Firmeza e decaimento:** meia-vida 45d; 2 médias firmes/90d fazem a 3ª da
   família virar grave e abrir processo.

### 13.3 Grave (−16..−40) — via C, processo sempre

1. **D0:** registro e preservação de evidência com legal hold; triagem ≤2 dias
   hábeis; medida de segurança só se risco atual, revisada ≤72h.
2. **≤5 dias hábeis do fato conhecido:** empregador notifica pliego T3 com fatos,
   nível, artigo do RIT e traslado total das provas; extrato mostra
   `pendente_processo` sem efeito no saldo.
3. **≥5 dias:** descargos escritos/verbais em acta T1, com acompanhante sindical
   e ajustes razoáveis; pode pedir diligências e testemunhas (§6).
4. **≤5 dias hábeis após descargos:** audiência/diligências, acta com provas
   praticadas e negadas motivadas.
5. **≤5 dias hábeis após audiência:** decisor do empregador (≠ instrutor quando
   possível) decide motivado T4, com `fuero_check` atestado antes de decisão
   adversa; sanção só dentro do RIT/tetos legais.
6. **≥5 dias úteis:** impugnação a instância distinta suspende débito e execução;
   decisão ≤10 dias úteis; silêncio aceita nos efeitos (§8.3).
7. **Firmeza:** só então débito −16..−40 entra, uma linha por fato, meia-vida 90d;
   absolvição/arquivamento exclui ponto e corrige quem viu a faixa.

### 13.4 Extremamente grave (−41..−80) — via C imediata + segurança

1. **Imediato:** humano responsável avalia medida de segurança (retirar do posto,
   recolher arma/chave/credencial, revogar acesso sensível, cobertura, autoridade
   se ilícito) — proteção sem juízo de culpa, 0 pontos, revisão ≤72h.
2. **No ato:** legal hold de câmera/minuta/QR/documentos; registro com data do
   fato e do conhecimento.
3. **≤24–48h:** pliego T3 do empregador (terceirizado: empresa; cliente recebe
   dossiê de serviço + T5) com traslado; saldo intocado, `pendente_processo`.
4. **≥5 dias:** descargos com acompanhante/ajustes; urgência não encurta defesa;
   audiência em horário de turno/pago com cobertura do posto.
5. **≤5 dias hábeis:** decisão motivada T4 do responsável, `fuero_check`, sanção
   do RIT ou avaliação de terminación con justa causa (art. 62, motivo no ato,
   aviso quando exigido) — nunca automática por nível/score.
6. **≥5 dias úteis:** impugnação distinta suspende débito/execução; medida só
   continua com risco atual remotivado; decisão ≤10 dias úteis, silêncio aceita
   nos efeitos.
7. **Firmeza:** débito −41..−80 uma única vez, meia-vida 180d; saldo alto não
   imunizou, saldo baixo não foi prova; absolvição reverte medida, exclui ponto
   e comunica correção a quem foi informado.

---

## 14. Aceite verificável e números crus

**Aceite (testável):** contestar em ≤3 toques do extrato e em <5 min com áudio;
papel assistido gera radicado no ato; protocolo congela ponto no mesmo instante;
decisor = aplicador é bloqueado; decisão sem motivação/conflito/`fuero_check`
(quando exigido) não publica; silêncio de 10 dias úteis estorna leve/média e
impede execução grave; sanção sem assinatura PIN do responsável da §10.4 não
existe no sistema; estorno preserva histórico com hash-chain verificável;
terceirizado não expõe ledger nominal ao cliente em nenhuma tela/relatório;
Baileys nunca carrega fato, nível, prazo ou sanção.

```
Base / teto                         1000 / 1050
Níveis                              leve −1..−5 · média −6..−15
                                    grave −16..−40 · extremamente grave −41..−80
Contestação/apelação                5 dias úteis, congela o ponto
Decisão                             ≤10 dias úteis; silêncio = aceita
Descargos grave/extr. grave         ≥5 dias (art. 115); débito só após firmeza
Impugnação                          ≥5 dias úteis, instância distinta, suspensiva
Limite                              1 contestação/fato + 1 impugnação; fato novo reabre
Canais                              app PIN sem email · papel assistido · áudio
                                    Baileys só aviso sem conteúdo (D6) · QR/NFC app (D19)
Evidência                           11 tipos aceitos (foto, QR/NFC, câmera, minuta,
                                    documento, atestado-categoria, áudio, mensagens,
                                    sistema, testemunha, fora da plataforma)
Justificativas guiadas              8 famílias mapeadas ao catálogo F-001–F-204
Testemunhas                         5 tipos · 3 níveis de reserva · prova secreta não condena
Resultados                          4: anular · reduzir · reclassificar · manter
                                    estorno append-only com hash, sem apagar histórico
Punição legal                       0 automática · responsável assina com PIN
                                    sanção nunca por silêncio · nunca autoaprovação
Fila do responsável                 triagem ≤2d (extr. grave imediato) · medida revisão ≤72h
                                    decisão pós-audiência ≤5d · contestação/impugnação ≤10d
Auditoria do avaliador              6 métricas · janela 90d · amostra mínima 10–20
Má-fé provada                       F-041/F-043/F-047 extremamente grave
                                    F-042/F-044 grave · perder contestação = 0 falta
Vínculos                            direto · administradora · terceirizado (só empresa vê)
                                    B score serviço/empresa · C reputação · D sem pontos
```

— **FDE + System Designer C**, sob a Lume no centro. Contestação desenhada para a
portería às 2h da manhã, não só para o escritório às 10h: canal sem email, prazo
que congela, silêncio que aceita, responsável que assina — e punição legal que
nunca nasce de algoritmo.
