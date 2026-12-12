# GestiaPH — Catálogo de faltas: procedimentos e spec executável (M52)

**Assinatura:** Architect C + Database C + Design Patterns C (líderes), com
Security/FDE C no processo legal, sob a Lume (centro). **Data:** 2026-12-12.
**Frente:** 3/3 — procedimentos + spec. As frentes 1/2 são donas do catálogo de
condutas (códigos `F-###`); esta frente define o que o sistema faz com cada
falta, em que prazo, com que evidência, documento e consequência em pontos.
**Contexto:** pontuação no M52 (`gestiaph-pontuacao-colaboradores-relatorio.md`,
`../pontuacao/03-spec-simulacao.md` — 6 tabelas de ledger), justiça/legal
(`../pontuacao/02-justica-processo-legal.md` — CST art. 115 reescrito pela
Ley 2466/2025, RIT arts. 104–120, fuero, Ley 1581, terceirização, DL 356/1994),
blueprint B2.9 (`../blueprint/06-backlog-ondas.md`), check-points M21
(QR/NFC pelo app, **D19**), marketplace/fornecedores M24/M43, notificações M74
via Baileys (**D6**, sem WhatsApp oficial), regra C (policy nova
`TO gestiaph_app`), seed es-CO, fila de migrations um turno por vez, sem slot
prometido.

> ⚠️ **Gate jurídico (bloqueante para venda):** nenhum procedimento, template
> ou texto desta spec pode ser vendido, anunciado ou apresentado como
> juridicamente válido antes de revisão e assinatura de **advogado
> trabalhista colombiano** (gate G-FAL, §7), com o RIT de cada empregador
> mapeado. Até lá é desenho de produto e piloto interno em modo sombra.
> A plataforma organiza evidência e prazos; **quem disciplina é o
> empregador** (copropiedad, administradora ou empresa fornecedora, conforme
> o vínculo) — nunca o algoritmo, nunca o cliente sobre terceirizado.

---

## 0. Escala de gravidade — decisão do Julio (2026-12-12 13:41)

Quatro níveis, exatamente estes, em todo o sistema (catálogo, processo,
pontos, templates, telas):

| Nível (PT) | Enum | Display es-CO | Fluxo padrão | Perda de pontos (por fato confirmado) |
|---|---|---|---|---|
| **Leve** | `leve` | Leve | Só pontos + conversa de seguimento; sem processo | **−1 a −5** |
| **Média** | `media` | Media | Pontos; **advertência formal + pontos** se reincidente ou com dano a terceiro | **−6 a −15** |
| **Grave** | `grave` | Grave | **Abre processo disciplinar** (art. 115); pontos só após decisão | **−16 a −40** |
| **Extremamente grave** | `extremamente_grave` | Extremadamente grave | **Processo imediato + medida de segurança**, sem esperar faixa de pontos nem reincidência | **−41 a −80** |

Reconciliação com a base 1000 e as faixas canônicas (teto 1050; Excelente
≥1020 · Esperado 980–1019 · Atenção 930–979 · Risco 850–929 · Crítico <850;
tetos −30/dia e −60/semana, com exceção −80/dia e −120/semana para fato
grave/extremamente grave confirmado):

- 1 leve (−5 máx.) ou 1 média (−15 máx.) a partir de 1000 **não tira ninguém
  de Esperado** (995/985) — tropeço isolado não vira estigma.
- 1 grave (−40 máx.) leva a 960 (**Atenção**: conversa/plano), não a Crítico.
- 1 extremamente grave (−80 máx.) leva a 920 (**Risco**, faixa 850–929) — o peso real dela
  é o **processo imediato e a medida de segurança**, não o número; score alto
  (ex.: 1040 − 80 = 960) **não imuniza** e score baixo não é prova.
- Nenhum fato único, de nenhum nível, joga alguém de Esperado direto a
  Crítico (<850): isso exige padrão sustentado ou decisão formal adicional.
  Ponto é evidência e memória, não sentença.

### 0.1 Reincidência sobe de nível (regra do sistema)

O nível **efetivo** do fato novo é calculado pelo sistema a partir de fatos
**confirmados/firmes** anteriores da mesma natureza (mesma família do
catálogo), nunca de fato pendente, absolvido, excluído ou prescrito:

| Regra | Janela | Efeito no fato novo |
|---|---|---|
| 3 faltas leves confirmadas | 90 dias | A 4ª leve da mesma família é tratada como **média** |
| 2 faltas médias confirmadas | 90 dias | A 3ª média da mesma família é tratada como **grave** (abre processo) |
| 1 falta grave firme (decisão não impugnada ou impugnação decidida) | 180 dias | Nova grave da mesma família é tratada como **extremamente grave** no procedimento |
| Extremamente grave firme | 180 dias | Nova falta grave/extremamente grave: processo imediato + medida de segurança avaliada no ato; sanção é decisão do empregador no RIT, sem nível acima |

Regras duras da escalada: (1) sobe **um** nível por vez, nunca dois;
(2) o fato anterior **não é punido de novo** (*non bis in idem*) — ele só
gradua o procedimento e a faixa de pontos do fato novo, e é citado como
antecedente no pliego; (3) escalada só vale se o RIT do empregador / contrato
de serviços prevê reincidência como agravante — sem mapeamento, o sistema
mostra o alerta ao líder mas mantém o nível base (evento informativo);
(4) janela conta da data do fato confirmado, com decaimento da pontuação
(leve 30d · média 45d · grave 90d · extremamente grave 180d de meia-vida)
correndo em paralelo — antecedente fora da janela não escala;
(5) o colaborador vê no extrato por que o nível subiu ("3ª falta leve da
mesma família em 90 dias → tratada como média"), com link aos fatos.

### 0.2 Invariantes (valem para os 4 níveis)

1. **0 automação punitiva:** sensor, QR, câmera, PQRS ou score geram
   *indício e tarefa de revisão*, nunca sanção, desconto, glosa ou
   desligamento automáticos.
2. **1 fato = 1 débito** (*non bis in idem*): um `fact_id` gera no máximo um
   lançamento de pontos, uma advertência e um processo — os três são faces
   do mesmo fato, não três punições (§3).
3. **Sanção só dentro do RIT** do empregador (CST art. 114): conduta sem
   artigo mapeado no RIT/contrato gera conversa e melhoria, não punição.
4. **Empregador disciplina; cliente cobra serviço:** terceirizado
   (`vendor`) não recebe ponto individual (RN-6 do M52) nem processo aberto
   pela copropiedad/administradora — recebe processo da **empresa
   fornecedora**, e o cliente recebe dossiê de serviço + solicitação de
   correção (§1.9, template T5).
5. **Fuero sem motivo gravado:** antes de decisão adversa grave/extremamente
   grave, o empregador atesta `fuero_check: cleared|blocked` (quem/quando);
   o motivo (gestação, saúde, sindicato…) **nunca** entra na plataforma.
   `blocked` congela o fluxo adverso.
6. **Privado por padrão:** nenhum nível é comunicado a residente, a consejo
   em nome individual ou a grupo de mensagens. Baileys (D6) serve para
   alerta operacional interno (líder/administrador) e aviso 1:1 de que há
   algo no app — **notificação disciplinar formal não vai por Baileys**
   (canal formal do empregador, com prova de recebimento, §1.5).
7. **In dubio pro disciplinado:** evidência insuficiente = arquivamento ou
   exclusão do ponto, com correção retroativa do extrato e aviso a quem viu
   a faixa errada (bom nome).

---

## 1. Procedimento passo a passo (executável no sistema)

Visão única — cada etapa tem dono, prazo, ação no sistema e saída. Prazos em
dias hábeis (calendário CO do tenant), salvo indicação contrária; prazo legal
mínimo nunca é encurtado por configuração.

| # | Etapa | Dono | Prazo | Saída |
|---|---|---|---|---|
| 1 | Detecção e registro do fato | Sistema / líder / residente (sinal) | Registro ≤24h do conhecimento | Fato `registrado` com `fact_id` |
| 2 | Triagem e classificação provisória | Líder (não envolvido) | ≤2 dias hábeis; extremamente grave: **imediato** | Nível provisório + via (pontos/advertência/processo) |
| 3 | Preservação de evidência | Líder + sistema | Imediata; legal hold no ato | Pacote de evidência com hash |
| 4 | Medida imediata de segurança (se aplicável) | Administrador + empregador/empresa | Imediata; revisão ≤72h | Risco neutralizado, sem juízo de culpa |
| 5 | Notificação e abertura formal | Empregador | Inmediatez (≤5 dias hábeis do fato conhecido, salvo investigação documentada) | Pliego de cargos entregue com prova |
| 6 | Descargos (defesa) | Colaborador (+ acompanhamento sindical) | **≥5 dias** (art. 115); sistema sugere 5 hábeis | Defesa escrita/verbal em acta |
| 7 | Audiência / diligência de provas | Empregador (instrutor ≠ decisor quando possível) | ≤5 dias hábeis após descargos | Acta de audiência |
| 8 | Decisão motivada | Empregador (decisor) | ≤5 dias hábeis após audiência | Sanção proporcional, absolvição ou arquivamento |
| 9 | Impugnação | Colaborador → instância distinta | ≥5 dias para impugnar; decisão ≤10 dias hábeis | Confirma, revoga ou reduz |
| 10 | Execução | Empregador / empresa | Conforme decisão e RIT | Sanção cumprida / serviço corrigido |
| 11 | Arquivo e retenção | Sistema (instrução do empregador) | Retenção §1.11 | Dossiê íntegro, acesso auditado |

Leve e média sem advertência formal seguem a via curta (§1.2): registro →
justificativa em 48h–5d → confirmação/exclusão do ponto → conversa se
padrão. Grave e extremamente grave seguem as 11 etapas. Média reincidente
com advertência formal segue as etapas 5–9 em rito simplificado, mas com
defesa ≥5 dias sempre que houver efeito disciplinar (art. 115 não admite
atalho por ser "só advertência" se ela entra como antecedente).

### 1.1 Detecção e registro

Fontes de detecção, todas gerando o mesmo objeto `fact` com origem rastreável:

- **Automática (indício):** check-point QR/NFC não lido ou fora de janela
  (M21, D19), marcação de assistência (M39/M52), OT vencida (M11), PQRS
  vencida/reaberta (M5), inspeção SG-SST (M76). Nasce `pendente_justificativa`,
  nunca confirmado.
- **Humana:** líder, administrador, supervisor da empresa ou colega registra
  fato com descrição, data/hora, local e evidência inicial. Registro anônimo
  não abre processo — vira sinal para verificação.
- **Residente:** PQRS/queixa é **sinal**, não fato disciplinar. Só vira fato
  após validação de atribuição pelo líder (quem estava no posto, escala,
  corroboração); nome do residente não aparece no extrato do colaborador.
- **Câmera/IoT:** evento de câmera é indício que exige revisão humana do
  trecho; sem biometria/reconhecimento facial como prova de identidade.

Campos mínimos do registro: `fact_id`, tenant, colaborador/posto atribuído
antes do fato (sem dono atribuído = fila de exceção do líder, não desconto
coletivo), código do catálogo `F-###` (frentes 1/2), nível base do catálogo,
data/hora do fato e do conhecimento (inmediatez se mede do conhecimento),
descrição objetiva (fato, não juízo: "puesto sin cobertura 02:10–02:40", não
"negligente"), fonte e `source_ref` (leitura QR, OT, PQRS, minuta).
Fato criado >72h após a ocorrência nasce `pendente` com justificativa de
atraso obrigatória — registro retroativo em massa é gaming do empregador.

### 1.2 Triagem e classificação provisória

O líder (se for parte do fato, sobe ao administrador/RH do empregador) decide
em ≤2 dias hábeis — imediatamente se houver risco ou indício de extremamente
grave:

1. Confirma atribuição (era a pessoa/posto? escala publicada? insumo/EPP/
   acesso existiam? falha de sistema/QR/clima?). Sem oportunidade válida,
   fato é **excluído** com motivo — não pontua, não vira antecedente.
2. Classifica o nível provisório (base do catálogo ± contexto) e o sistema
   calcula o nível efetivo com a regra de reincidência (§0.1), mostrando os
   antecedentes que escalaram.
3. Escolhe a via: **A** só pontos (leve, média primeira vez) · **B**
   advertência formal + pontos (média reincidente/com dano) · **C** processo
   (grave, extremamente grave, média escalada a grave). Via C é obrigatória
   nos níveis grave/extremamente grave — líder não pode "resolver com
   conversa" uma extremamente grave, nem transformar leve em processo para
   perseguir (proporcionalidade auditada na fila L1).
4. Para via A: colaborador é notificado ≤24h pelo app (e papel se sem
   acesso), justifica em 48h (check-point) a 5 dias; silêncio ≠ confissão —
   segue para decisão do líder com a evidência disponível. Justificativa
   aceita exclui o ponto antes de confirmar; recusada, ponto confirma e cabe
   apelação do ponto em 5 dias úteis (fluxo da pontuação, decisão em 10,
   silêncio da gestão = apelação aceita).

### 1.3 Preservação de evidência (cadeia de custódia)

Ao abrir via B/C — ou ao detectar extremamente grave, antes de qualquer
classificação final — o sistema congela o pacote de evidência:

- **Legal hold imediato:** evidência vinculada ao caso sai da rotina de
  expurgo/retenção curta (câmera que sobrescreve em 15–30 dias, foto,
  leitura QR) até decisão firme + prazo de impugnação. Hold é registrado
  com quem/quando/por quê; liberar hold exige decisão firme ou arquivamento.
- **QR/NFC (M21/D19):** leitura bruta com placa, sessão pessoal, hora do fato
  vs. hora de sincronização (offline conta pela hora do fato), sequência da
  ronda e flag de suspeita (rápida demais, duplicada). Leitura suspeita é
  indício a corroborar, não prova de fraude sozinha.
- **Câmera:** trecho exportado (não só "ver no DVR") com câmera, janela
  ±5 min do fato, hash SHA-256 do arquivo, quem exportou e quando. Acesso
  ao trecho é logado; residente e consejo nunca acessam.
- **Minuta digital (portería):** registro de entrada/saída, visita, encomenda
  com foto/assinatura — exportado com hash; ressalva de validação jurídica
  da minuta digital vale aqui também (piloto papel+digital 30 dias onde
  exigido pelo gate G4 dos check-points).
- **Foto:** arquivo original sem edição, metadados preservados (hora,
  dispositivo; localização só de perímetro externo, nunca trilha contínua),
  hash na ingestão. Foto editada/recortada entra como cópia derivada,
  referenciando o original.
- **Documentos e mensagens:** acta, escala publicada, OT, PQRS, chat
  operacional relevante — anexados como cópia com hash, não link vivo que
  muda depois.
- **Audit hash-chain (M34):** cada evento do caso (registro, classificação,
  hold, notificação, descargos, decisão, acesso a evidência) entra na
  cadeia com hash do anterior; adulteração quebra a verificação. Evidência
  nova após o traslado de provas exige novo traslado e reabre prazo de
  defesa sobre ela — surpresa em dossiê anula o desenho.
- **Testemunhas:** identificação e declaração registrada em acta; testemunha
  residente é identificada ao processo, mas sua identidade só é exposta ao
  colaborador na medida necessária à defesa (decisão do empregador/asesor,
  Ley 1581).

### 1.4 Medidas imediatas de segurança — proteger sem punir

Medida imediata **não é sanção**, não pressupõe culpa e não entra como
antecedente. Serve para neutralizar risco enquanto se apura. Critério:
risco concreto e atual a pessoas, bens, acesso ou à própria investigação
(ex.: indício de furto, agressão, porteiro/vigilante incapacitado no posto,
chave/senha comprometida, ameaça). Sem risco atual, não há medida — há
processo no ritmo normal.

| Medida | Como executa no sistema | Limite |
|---|---|---|
| Retirar do posto / reforço de cobertura | Escala marca posto coberto por substituto da empresa/empregador; colaborador sai da função de risco, não "some" sem registro | Revisão ≤72h; prorrogação exige justificativa nova registrada |
| Revogar acesso | Credencial do app, PIN de portería, QR pessoal e permissões suspensos (estado `suspendido_por_medida`, reversível) | Reativação automática se absolvido/arquivado; acesso ao próprio extrato e à defesa **nunca** é revogado |
| Trocar fechadura/senha/código | OT emergencial M11 + registro de troca de segredo (quem trocou, quando, novo custodiante — nunca a senha em si) | Custo é da operação, não desconto do colaborador antes de decisão |
| Recolher chave/ativo/EPP | Inventário M23 com acta de entrega/devolução fotografada | Devolução registrada ao fim da medida |
| Acompanhar / escoltar saída, preservar local | Registro em acta com testemunha; local isolado até perícia/autoridade se crime | Sem revista corporal, sem retenção da pessoa — isso é autoridade |
| Acionar autoridade / emergência | Polícia, fiscalía, emergência médica, SuperVigilancia conforme o caso; número de radicado anexado | Plataforma não substitui denúncia; vítima recebe canal de apoio (Ley 1010 se acoso) |

Regras: medida é comunicada por escrito ao colaborador e ao empregador/empresa
no ato, com motivo de risco (não acusação), duração e data de revisão;
remuneração e vínculo durante a medida são decisão do empregador conforme
lei/RIT — o sistema **não** marca os dias como ausência injustificada nem
gera ponto negativo por eles (§3.3); se a apuração absolve, a medida é
revertida, o registro sai de qualquer antecedente e quem foi informado da
medida é informado do desfecho (bom nome). Medida repetida contra a mesma
pessoa sem fato novo confirmado dispara alerta de acoso na fila L1.

### 1.5 Notificação e abertura formal (pliego de cargos)

Para via B/C, o empregador comunica formalmente a abertura (CST art. 115,
passos 1–3): fatos/condutas/omissões por escrito, código e **nível** da falta
(leve/média/grave/extremamente grave, com escalada por reincidência se
houver), artigo do RIT/contrato imputado, **traslado de todas as provas** e
prazo de defesa. Template T3 (§2).

- Canal formal com prova de recebimento: entrega pessoal com assinatura,
  correio certificado ou meio eletrônico com acuse previsto no RIT/contrato.
  O app registra o ato e guarda a prova; Baileys só avisa "tiene una
  comunicación formal de su empleador" sem conteúdo disciplinar.
- Recusa em assinar: acta com duas testemunhas registrando a recusa e a
  entrega/disponibilização — o prazo corre da disponibilização comprovada.
- Acompanhamento: colaborador pode ser acompanhado por 1–2 representantes
  sindicais (art. 115) e pedir ajustes razoáveis (deficiência, idioma,
  leitura assistida); o sistema registra o pedido e a resposta.
- Terceirizado: quem notifica é a **empresa fornecedora**; a copropiedad/
  administradora envia à empresa o dossiê de serviço e a solicitação de
  correção (T5), sem pliego contra a pessoa.

### 1.6 Descargos e audiência

- **Descargos:** defesa em **≥5 dias** da notificação (sistema conta dias
  hábeis e bloqueia decisão antes do vencimento, salvo defesa já apresentada
  e renúncia expressa registrada). Pode ser escrita no app/papel ou verbal
  com **acta** (T1). Pode anexar provas e pedir diligências (ouvir
  testemunha, revisar câmera, conferir escala/insumo).
- **Audiência/diligência:** empregador ouve o colaborador, pratica as provas
  pertinentes e registra em acta quem participou, o que foi dito e o que
  foi decidido sobre cada prova pedida (negativa de prova é motivada).
  Instrutor e decisor diferentes sempre que a estrutura permitir; se for a
  mesma pessoa, registra-se e a impugnação vai a instância distinta.
- Silêncio do colaborador não é confissão: decide-se com a evidência
  existente, sob presunção de inocência e *in dubio pro disciplinado*.

### 1.7 Decisão motivada, impugnação, execução, arquivo

**Decisão (T4):** pronunciamento definitivo e motivado — fatos provados e
não provados, nível final (pode baixar do provisório; subir exige novo
pliego e nova defesa), norma do RIT aplicada, proporcionalidade
(antecedentes firmes, dano, intenção/negligência, colaboração, score como
contexto atenuante/agravante leve, nunca como fundamento único), sanção
dentro da escala do RIT e dos tetos legais (suspensão ≤8 dias primeira vez,
≤2 meses em reincidência — art. 112; multa só atraso/falta sem escusa,
≤1/5 do salário-dia, destino a prêmios — art. 113; nenhuma sanção fora do
RIT — art. 114) ou absolvição/arquivamento. Antes de assinar decisão adversa
grave/extremamente grave: `fuero_check` atestado pelo empregador.

**Impugnação:** prazo ≥5 dias, instância distinta de quem decidiu, efeito
registrado no sistema: execução da sanção e débito de pontos ficam
**suspensos** até decisão da impugnação, salvo medida de segurança vigente
por risco atual (que continua sendo medida, não sanção). Impugnação pode
confirmar, revogar ou reduzir; revogação/redução corrige pontos
retroativamente (§3) e comunica a correção a quem viu a decisão.

**Execução:** sanção cumprida conforme decisão (advertência arquivada,
suspensão em datas registradas sem gerar ausência injustificada, multa pela
folha do empregador com destino legal, plano de melhoria com recursos,
correção de serviço pela empresa com prazo contratual). Desligamento, se
for o caso, é ato do empregador com rito próprio (justa causa art. 62 +
aviso/motivos art. 66; baixo rendimento art. 62-9 + Decreto 1072) — o
sistema fornece cronologia e dossiê, **não rotula "justa causa" por score**.

**Arquivo:** dossiê completo (fato, evidência com hashes, notificações,
descargos, actas, decisão, impugnação, execução) arquivado com acesso por
papel e log. Retenção: evidência bruta/foto 12 meses, score/plano 24 meses,
processo formal pelo prazo do empregador (prescrição trabalhista) sob
instrução dele como responsável (GestiaPH encargado, Ley 1581), auditoria
36 meses; legal hold prevalece sobre expurgo. Antecedente firme só conta
para reincidência dentro das janelas do §0.1; fora delas, permanece no
arquivo do empregador mas não escala nem aparece em tela operacional.

---

## 2. Modelos de documento es-CO (templates versionados)

Cinco templates, todos com: versão, idioma es-CO, campos obrigatórios
validados por contrato Zod (§4.3), nível da falta citado, bloco de assinaturas
e a advertência abaixo impressa no rodapé até o gate G-FAL fechar. Template
aprovado pelo advogado do empregador vira versão travada por tenant/empregador;
editar texto aprovado cria versão nova — documento já emitido nunca muda
(guarda `template_version` + hash do PDF gerado).

> **Advertencia (rodapé obrigatório pré-gate):** "Documento generado con apoyo
> de la plataforma GestiaPH a partir de una plantilla en revisión. No
> constituye asesoría jurídica ni garantiza validez legal. Debe ser revisado
> y aprobado por el empleador y su asesor laboral antes de su uso, conforme
> al Reglamento Interno de Trabajo y al artículo 115 del Código Sustantivo
> del Trabajo."

### T1 — Acta (descargos / audiencia / entrega / medida de seguridad)

Uso: defesa verbal, audiência, entrega/devolução de chaves/ativos, registro
de medida imediata, recusa de assinatura.
Campos: ciudad/fecha/hora inicio-fin · lugar · caso `case_id` · nivel de la
falta (leve/media/grave/extremadamente grave) · participantes (nombre,
documento, rol: trabajador, empleador/instructor, acompañante sindical,
testigos) · objeto del acta · hechos manifestados (texto libre fiel, sin
resumen que cambie sentido) · pruebas aportadas/solicitadas y decisión sobre
cada una · compromisos y plazos · lectura y aprobación · firmas (o constancia
de negativa con dos testigos) · anexos con hash.
Esqueleto: "En [ciudad], el [fecha] a las [hora], en [lugar], se reunieron…
con el fin de dejar constancia de [descargos/audiencia/entrega] dentro del
proceso disciplinario [case_id], por presunta falta [nivel] código [F-###].
El trabajador manifestó: «[…]». Se aportaron las siguientes pruebas: […].
Leída el acta, se firma en señal de constancia de lo manifestado, sin que la
firma implique aceptación de los cargos."

### T2 — Llamado de atención (advertência formal — via B)

Uso: média reincidente/com dano, após defesa. Se entra como antecedente, exige
o rito do §1.5–1.7; chamado meramente preventivo/orientador usa o mesmo
template com `efecto: preventivo_sin_antecedente` e **não** conta para
reincidência nem gera ponto além do fato.
Campos: empleador · trabajador/cargo/puesto · fecha de los hechos · hechos
probados · código y **nivel (media)** + antecedentes que escalaron si aplica ·
artículo del RIT · descargos presentados y valoración · decisión (llamado de
atención formal) · consecuencia en puntos (rango −6 a −15, valor exacto y
`fact_id`) · expectativa de corrección y apoyo ofrecido · plazo y vía de
impugnación (≥5 días, instancia) · firmas y constancia de entrega.
Esqueleto: "…se le hace un llamado de atención formal por falta **media**
[…]. Este llamado hará parte de su hoja de vida laboral y podrá ser tenido en
cuenta como antecedente en caso de reincidencia, conforme al artículo […] del
Reglamento Interno de Trabajo. Usted podrá impugnar esta decisión dentro de
los [5] días hábiles siguientes ante [instancia]."

### T3 — Pliego de cargos / comunicación de apertura (vias B e C)

Uso: abertura formal grave/extremamente grave (e média com advertência).
Campos: empleador · trabajador · `case_id` · hechos imputados numerados
(fecha, hora, lugar, conducta/omisión, sin juicios de valor) · código
`F-###` y **nivel imputado (grave/extremadamente grave/media)** con regla de
reincidencia si escaló (antecedentes firmes citados) · normas presuntamente
infringidas (RIT art. […], contrato, CST si aplica) · relación de pruebas con
traslado (anexos con hash; acceso en la plataforma) · medida de seguridad
vigente si la hay, aclarando que no es sanción ni prejuzgamiento · plazo de
defensa (≥5 días, fecha exacta de vencimiento) y cómo presentarla
(escrita/verbal con acta) · derecho a acompañamiento sindical y ajustes
razonables · instructor del proceso · firmas y constancia de entrega/recibido.
Esqueleto: "La empresa [empleador] le comunica la apertura de proceso
disciplinario por los siguientes hechos: 1) […]. La conducta descrita
corresponde presuntamente a una falta **[grave/extremadamente grave]**,
código [F-###], prevista en el artículo […] del Reglamento Interno de
Trabajo. Se le hace traslado de las pruebas relacionadas en el anexo […].
Usted cuenta con un término de [5] días hábiles, hasta el [fecha], para
presentar sus descargos… Se presume su inocencia hasta que exista decisión
motivada en firme."

### T4 — Decisión motivada (sanción / absolución / archivo)

Campos: empleador/decisor · trabajador · `case_id` · resumen del trámite
(apertura, traslado, descargos, audiencia, fechas) · hechos probados y no
probados con valoración de cada prueba · **nivel final** y por qué (incluye
si bajó del imputado) · norma aplicada · proporcionalidad (antecedentes
firmes, daño, intención, colaboración, atenuantes) · `fuero_check` atestado
(solo cleared/blocked, sin motivo) · decisión (archivo/absolución/llamado/
suspensión de [n] días del [fecha] al [fecha]/multa conforme art. 113/otra
prevista en el RIT) · efecto en puntos (valor exacto, `fact_id`, fecha de
aplicación tras firmeza) · plazo/vía de impugnación e instancia distinta ·
efecto suspensivo de la impugnación · firmas y entrega.
Esqueleto: "Valoradas las pruebas y los descargos, se encuentra probado que
[…]. La conducta constituye falta **[nivel]** conforme al artículo […] del
Reglamento Interno de Trabajo. En aplicación de los principios de
proporcionalidad y non bis in idem, se impone […] / se absuelve y se ordena
el archivo, con corrección del registro de puntos. Contra esta decisión
procede impugnación dentro de los [5] días hábiles ante [instancia]."

### T5 — Solicitud de corrección/sustitución del servicio (a empresa fornecedora)

Uso: copropiedad/administradora → empresa contratada, sobre o **serviço**,
nunca ordem disciplinar sobre a pessoa (anti-coadministração). Aplica-se a
falta grave/extremamente grave de pessoal `vendor`, padrão de médias, ou
baixo rendimento com os 7 critérios AND da pontuação cumpridos.
Campos: copropiedad/administradora · empresa contratada y contrato/cláusula
SLA · servicio y puesto (sin ficha personal innecesaria) · periodo · hechos y
evidencia del dossiê anexo (con hash) · **nivel de las faltas** que sustentan
la solicitud · impacto en el servicio · corrección solicitada y plazo de
respuesta (sugerido 5 días hábiles) y de corrección (15–30 días según
gravedad; riesgo inmediato = refuerzo/cobertura por la empresa) · frase
anti-coadministración obligatoria · glosa si aplica, con tope contractual y
sin bajar de la tarifa mínima de vigilancia (DL 356) · firmas.
Esqueleto: "Solicitamos la corrección del servicio de [vigilancia/aseo] en el
puesto [X], conforme a la cláusula [SLA] del contrato [N], por los hechos y
evidencias del dossiê anexo correspondientes al periodo […], que incluyen
faltas calificadas como **[grave/extremadamente grave]** según el catálogo
aplicable al servicio. La empresa, como empleadora, definirá las medidas de
personal a que haya lugar y nos informará el plan y el plazo de corrección.
**No solicitamos el despido ni la sustitución de una persona determinada.**"

---

## 3. Integração com a pontuação (sem dupla punição)

### 3.1 As três vias — decisão por nível, reincidência e contexto

| Via | Quando | Pontos | Documento/processo |
|---|---|---|---|
| **A — Só pontos** | Leve (1ª–3ª); média primeira vez sem dano | Débito na faixa do nível após justificativa (leve −1..−5; média −6..−15) | Alerta privado + conversa se padrão; sem antecedente disciplinar |
| **B — Advertência formal + pontos** | Média reincidente, média com dano a terceiro/serviço, leve escalada a média pela reincidência com persistência | Débito único na faixa de média, aplicado após defesa/decisão | T2 com rito §1.5–1.7; entra como antecedente para reincidência |
| **C — Processo imediato** | **Grave** (sempre); **extremamente grave** (sempre, + medida de segurança avaliada no ato); média escalada a grave | Débito único na faixa do nível final, **só após decisão firme** (grave −16..−40; extremamente grave −41..−80) | T3 → descargos → audiência → T4 → impugnação |

Score não muda a via: extremamente grave com saldo 1040 abre processo igual;
leve com saldo 860 continua leve (o saldo baixo dispara plano de melhoria
pelo fluxo da pontuação, não transforma o fato). O que o score faz é
**contexto de proporcionalidade** na decisão e gatilho de apoio (conversa,
plano) em paralelo — nunca prova do fato nem agravante automático além da
faixa do nível.

### 3.2 Reflexo no extrato — um fato, uma linha, estados visíveis

- Cada fato tem `fact_id` único; o lançamento no ledger
  (`staff_score_events`) referencia `fact_id` + `case_id` quando houver
  processo. Constraint única `(tenant, fact_id)` no débito de falta impede
  o segundo débito do mesmo fato (ex.: checkpoint omitido não debita como
  evento M21 **e** como falta média — é um fato só, classificado uma vez).
- Estados do ponto de falta: `pendente_justificativa` (via A, 48h–5d) →
  `confirmado`; via B/C: `pendente_processo` (visível ao colaborador como
  "en proceso, sin efecto en su saldo") → após decisão firme, `confirmado`
  com o valor da decisão; absolvido/arquivado → `excluido` sem débito;
  impugnado → `congelado` fora do cálculo de faixa até decisão.
- O extrato mostra: data, código e nível da falta, valor, estado, link ao
  caso/documento e, se escalou, o motivo da reincidência. Advertência e
  sanção **não** geram linha extra de pontos: a linha é o fato; o documento
  é a consequência formal do mesmo fato. É assim que advertência + pontos
  não é dupla punição — é um fato com registro de desempenho e registro
  disciplinar, um débito só.
- Correção: decisão revogada/reduzida gera lançamento contrário/ajuste
  (ledger append-only, nunca UPDATE), recalcula saldo e faixa desde a
  origem e notifica quem viu a faixa errada.
- Tetos continuam valendo: dia −30/semana −60, com exceção −80/−120 apenas
  para débito de falta grave/extremamente grave confirmado em decisão.
  Débito que estoura o teto é `capped` com o excedente visível no extrato
  como não aplicado — nunca some em silêncio.
- Vendor: sem linha individual (RN-6); o fato agrega no `VendorScorecard`
  M24/SLA da empresa. Se a empresa disciplina a pessoa, isso vive no
  processo dela; a plataforma guarda o dossiê de serviço, não a sanção.

### 3.3 Suspensão, medida de segurança e pontos

- **Suspensão-sanção** (decisão firme): dias de suspensão não são ausência
  injustificada, não geram evento negativo novo e não contam como
  oportunidade perdida no denominador. O débito é o da falta que originou
  o processo — suspender **e** debitar de novo pelos dias seria dupla
  punição. Saldo e decaimento congelam durante a suspensão; no retorno,
  recuperação normal (+3/semana limpa até 1000) sem penalidade de retorno.
- **Medida imediata de segurança** (§1.4): zero pontos, zero antecedente,
  saldo congelado para fins adversos enquanto durar; se o processo absolve,
  nada fica; se condena, debita-se só a falta, uma vez.
- **Afastamento por fuero bloqueado / licença / incapacidad:** congelamento
  igual ao da pontuação (sem regressão, sem débito), processo adverso
  pausado até liberação do empregador.
- **Plano de melhoria cumprido** perdoa 50% do resíduo do débito que o
  motivou (regra da pontuação), registrado como lançamento de perdão —
  não apaga o antecedente disciplinar firme dentro da janela de
  reincidência, mas tira o peso permanente do saldo.

---

## 4. Spec executável no M52

Sem módulo novo: extensão do **M52 Equipo operativo** (mesma decisão da
pontuação), consumindo M21 (check-points), M11 (OT/ativos), M3 (minuta),
M5 (PQRS), M39/M52 (escalas/assistência), M24/M43 (fornecedor/SLA), M74
(alertas Baileys D6), M34 (audit hash-chain). Migration em **2 fatias** na
fila viva (depois do ledger de pontos E-PUN-1; sem slot prometido): fatia 1
casos/evidência/documentos, fatia 2 medidas/execução/templates versionados.
Toda tabela: `coproperty_id`, FK composta `(coproperty_id, id)`,
`FORCE ROW LEVEL SECURITY`, policy **`TO gestiaph_app`** com GUC de tenant
(regra C; helper corrigido em B0.3 ou policy à mão até lá).

### 4.1 Tabelas novas (10, além das 6 do ledger de pontos)

| Tabela | Conteúdo | Notas |
|---|---|---|
| `staff_fault_catalog` | Código `F-###`, família, **nível** (`leve\|media\|grave\|extremamente_grave`), faixa de pontos, descrição es-CO, mapeamento RIT/SLA por empregador, vigência/versão | Catálogo das frentes 1/2; versão nova nunca reescreve fato passado; sem mapeamento RIT = informativo |
| `staff_fault_facts` | Fato: `fact_id`, colaborador/posto, código, nível base/efetivo, escalada por reincidência (antecedentes citados), fonte/`source_ref`, datas do fato/conhecimento, estado, via A/B/C | Unique `(tenant, source_module, source_ref)` anti-duplicidade; fato sem dono = exceção |
| `staff_disciplinary_cases` | Processo: fato(s), empregador (`direct\|management_company\|vendor_company`), instrutor/decisor, estado, prazos calculados, `fuero_check {by, at, outcome}` sem motivo | 1 fato = no máximo 1 caso; caso de vendor pertence à empresa, cliente vê só dossiê de serviço |
| `staff_case_charges` | Cargos do pliego: fato, nível imputado, norma RIT, ordem | Nível final > imputado exige cargo novo + nova defesa (constraint de fluxo) |
| `staff_case_evidence` | Evidência: tipo (`qr_nfc\|camera\|minuta\|foto\|documento\|testimonio\|escala\|ot\|pqrs`), hash SHA-256, origem, custódia, legal hold, traslado em | Append-only; acesso logado em M34; hold bloqueia expurgo |
| `staff_case_submissions` | Descargos, impugnação, pedidos de prova/ajuste, com autor e prazo | Defesa verbal vira acta T1 anexada; silêncio registrado sem efeito de confissão |
| `staff_case_hearings` | Audiências: participantes, acta, provas praticadas/negadas motivadas | Acta com hash; acompanhamento sindical registrado |
| `staff_case_decisions` | Decisão motivada: nível final, sanção/absolvição, pontos exatos, proporcionalidade, impugnação e seu desfecho | Decisão adversa grave/extremamente grave exige `fuero_check=cleared` (check) |
| `staff_case_measures` | Medidas de segurança e execução de sanção: tipo, motivo de risco, início/revisão/fim, reversão | Medida ≠ sanção no schema (`kind: seguridad\|sancion`); revisão ≤72h gera tarefa |
| `staff_case_documents` | Documentos gerados T1–T5: template/versão, campos, hash do PDF, entrega/prova de recebimento, assinaturas/recusa | Documento emitido é imutável; correção = documento novo que referencia o anterior |

Estados do caso (máquina, sem salto por algoritmo):
`registrado → en_triaje → (via A: justificacion → confirmado|excluido) |
(via B/C: apertura_notificada → descargos → audiencia → decidido →
impugnado? → firme → en_ejecucion → archivado)`, com desvios
`archivado_sin_sancion` e `suspendido_fuero` alcançáveis de qualquer estado
adverso. Transição inválida = 409 com estado atual; prazo vencido gera
tarefa/alerta, nunca decisão automática — exceto apelação de ponto da via A
(silêncio da gestão = aceita, regra da pontuação) e reativação de acesso ao
fim de medida sem prorrogação.

### 4.2 Contratos Zod (`packages/contracts`, parse runtime na API)

`FaultLevel` (enum 4 valores) · `FaultCatalogEntry` · `FaultFactCreate` ·
`FaultFactTriage` (nível efetivo, via, escalada) · `DisciplinaryCase` ·
`CaseCharge` · `CaseEvidenceAttach` · `CaseOpeningNotify` (pliego T3) ·
`CaseDefenseSubmit` · `CaseHearingRecord` (acta T1) · `CaseDecision` (T4,
com pontos dentro da faixa do nível final — validação cruzada) ·
`CaseAppeal` · `SecurityMeasureCreate/Review` · `ServiceCorrectionRequest`
(T5) · `CaseDocument` (T1–T5 + versão/hash) · `CaseAggregate` (consejo/L1,
k≥5, sem nome) · `FueroCheckAttest` (`cleared|blocked`, sem campo de motivo
— schema rejeita campo extra sensível).

### 4.3 Rotas (24, namespace workforce existente)

Fatos/triagem: `POST /v1/workforce/faults/facts` ·
`GET /v1/workforce/faults/facts?state=` (líder/admin) ·
`POST /v1/workforce/faults/facts/:id/triage` ·
`POST /v1/workforce/faults/facts/:id/justify` (colaborador) ·
`GET /v1/workforce/faults/me` (meus fatos/casos/extrato vinculado).
Caso: `POST /v1/workforce/faults/cases` (abrir via B/C) ·
`GET /v1/workforce/faults/cases/:id` ·
`POST …/cases/:id/notify-opening` (gera T3 + traslado) ·
`POST …/cases/:id/defense` · `POST …/cases/:id/hearings` ·
`POST …/cases/:id/evidence` · `GET …/cases/:id/evidence/:eid` (acesso
logado) · `POST …/cases/:id/decision` (gera T4; bloqueia antes do prazo de
defesa e sem fuero quando exigido) · `POST …/cases/:id/appeal` ·
`POST …/cases/:id/appeal/decide` (instância distinta: decisor ≠ impugnante
do decisor original) · `POST …/cases/:id/execute` ·
`POST …/cases/:id/archive`.
Medidas/serviço: `POST …/cases/:id/security-measures` ·
`POST …/security-measures/:id/review` ·
`POST /v1/workforce/faults/service-corrections` (T5 à empresa) ·
`GET /v1/workforce/faults/service-corrections` (empresa/cliente).
Gestão: `GET/PUT /v1/workforce/faults/catalog` (admin, mapeamento RIT) ·
`GET /v1/workforce/faults/aggregate` (consejo/L1, k≥5) ·
`GET /v1/workforce/faults/exceptions` (L1: prazo vencido, medida sem
revisão, fato sem dono, via incompatível com nível).
Produtores internos (M21/M11/M5/M39/M76) criam fato via serviço de domínio
com idempotency key, nunca rota pública.

### 4.4 Telas por contexto

| Contexto | O que vê / faz |
|---|---|
| **Colaborador** | Meus fatos e casos: nível, estado, evidência trasladada, prazo de defesa com contagem, apresentar descargos (texto/áudio/foto), impugnar, extrato com a linha do fato e seu estado; linguagem clara es-CO, acessível por PIN sem email |
| **Líder de equipe** | Fila de triagem da sua equipe (nível sugerido + escalada explicada), justificar/excluir com motivo, conversa/plano, propor via — não decide caso em que é parte, não vê outras equipes |
| **Administrador (PH / RH do empregador)** | Casos do conjunto/empregador: abrir, notificar (T3), audiência, decisão (T4), medidas de segurança, catálogo e mapeamento RIT, dossiê; para vendor, só dossiê de serviço + T5 |
| **Consejo (agregado)** | Só agregado k≥5: nº de faltas por nível/serviço/mês, % resolvidas no prazo, medidas de segurança ativas sem nome; sem pessoa, sem ranking, sem sanção individual |
| **Empresa fornecedora** | Dossiês de serviço e solicitações T5 dos seus contratos, prazo de resposta/correção, seus casos internos se usar o M52 como empregadora (tenant/engagement próprio); nunca vê caso de outra empresa nem ponto individual pelo cliente |
| **L1 administradora (multi-conjunto)** | Fila de exceções: prazos vencendo/vencidos, medida sem revisão >72h, extremamente grave sem processo aberto, nível×via incompatível, conjunto fora da curva por nível; drill-down auditado, sem ranking nominal entre conjuntos |
| Plataforma | Saúde do motor (casos por estado, prazos, holds); sem conteúdo disciplinar individual por padrão, break-glass auditado |

### 4.5 Seed demo (es-CO, casos completos, não só saldo)

Sobre os 3 colaboradores da pontuação + 1 empresa de vigilância, 6 casos
idempotentes cobrindo os 4 níveis e as 3 vias:

1. **Leve via A:** checkpoint omitido (QR M21) justificado e excluído —
   extrato mostra fato sem débito.
2. **Média via A→B:** 3 tardanzas leves em 90 dias, a 4ª escala a média por
   reincidência; advertência formal T2 + débito único −10.
3. **Grave via C absolvida:** ronda não feita imputada grave, descargos com
   escala não publicada provam falta de oportunidade — arquivamento T4,
   ponto excluído, correção comunicada.
4. **Extremamente grave via C:** abandono de posto de vigilância com medida
   de segurança (retirada do posto + revogação de PIN + cobertura), pliego
   T3, audiência T1, decisão T4 com suspensão e débito −60 após firmeza;
   impugnação decidida mantendo a decisão.
5. **Vendor:** fato grave de vigilante terceirizado vira dossiê de serviço +
   T5 à empresa (sem ponto individual, sem pliego do cliente), resposta da
   empresa com plano de correção.
6. **Consejo/L1:** agregado k≥5 com os casos acima e 1 exceção plantada
   (medida sem revisão) para a fila L1.

### 4.6 Testes cross-tenant / cross-role (mínimo)

Outro tenant = 404 em fato/caso/evidência/documento · colaborador não lê
caso de colega nem evidência não trasladada · líder não tria fato próprio
nem de outra equipe · consejo só agregado e k<5 suprime quebra · residente/
profissional-residente 403 em tudo · empresa fornecedora não lê caso de
outra empresa nem sanção interna pelo cliente · vendor sem débito individual
e fato vendor não abre caso do cliente contra a pessoa · decisão bloqueada
antes de vencer defesa ≥5 dias · decisão adversa grave/extremamente grave
sem `fuero_check=cleared` bloqueada · schema de fuero rejeita motivo ·
nível final > imputado sem novo pliego bloqueado · pontos fora da faixa do
nível final rejeitados · segundo débito do mesmo `fact_id` rejeitado
(unique) · impugnação congela pontos e execução, medida de segurança não ·
suspensão não gera ausência nem débito novo · medida sem revisão em 72h
gera exceção e acesso reativa sem prorrogação · escalada por reincidência
só com antecedentes firmes na janela e com mapeamento RIT · evidência sob
legal hold não expurga e acesso gera log M34 · hash-chain quebra se
adulterar evento · template pré-gate imprime advertência e documento
emitido é imutável · policy nova `TO gestiaph_app` (gate CI B0.3) ·
notificação disciplinar não sai por Baileys (só aviso sem conteúdo).

### 4.7 Aceite verificável

1. Os 6 casos do seed percorrem ponta a ponta em teste automatizado, com
   prazos, documentos T1–T5 gerados e extrato conferindo 1 débito por fato.
2. Extremamente grave abre processo + medida sem depender de faixa de
   pontos (teste com saldo 1040 e com saldo 860, mesma via C).
3. Reincidência escala exatamente nas regras do §0.1 e o extrato explica.
4. Nenhuma decisão adversa sai antes da defesa, sem traslado ou sem fuero
   quando exigido — tentativas retornam erro nomeado, não silêncio.
5. FDE valida em campo: colaborador entende nível/prazo e apresenta
   descargos sozinho em <5 min no app; líder tria fato em <2 min.
6. Modo sombra com a pontuação (60 dias): casos reais só com gate G-FAL
   fechado para o empregador; antes disso, registro e evidência sem
   consequência disciplinar vendida como válida.

### 4.8 Épicos (dono C / estimativa / onda)

| Épico | Onda | Dono C | Escopo | Depende | Est. |
|---|---|---|---|---|---|
| E-FAL-1 Fatos, catálogo e triagem | 2 | Database + Architect | `staff_fault_catalog/facts`, nível/reincidência, via A com justificativa, integração ledger 1 fato=1 débito | E-PUN-1, frentes 1/2 (catálogo), B0.3 | 3 sem |
| E-FAL-2 Processo e evidência | 2 | Architect + Segurança | Casos/cargos/evidência com hold e hash, pliego/descargos/audiência/decisão/impugnação, prazos art. 115 | E-FAL-1, B0.6 audit, B1.1 M74 | 4 sem |
| E-FAL-3 Medidas, execução e documentos | 2 | Design Patterns + FDE | Medidas de segurança c/ revisão 72h, execução, templates T1–T5 versionados es-CO, T5 anti-coadministração | E-FAL-2, B2.11 (empresa), gate G-FAL p/ uso real | 3 sem |
| E-FAL-4 Telas, agregado e L1 | 2→3 | System Designer + FDE | Colaborador/líder/admin/consejo k≥5/empresa/L1 exceções, seed 6 casos, testes cross-tenant/role | E-FAL-2/3, B2.10/B2.12 | 2 sem |

Total **~12 sem-equipe**, dentro de **B2.9** (Onda 2), sem módulo novo e sem
épico de onda novo. Corte mínimo operável E-FAL-1+2 = 7 sem (registro,
triagem e processo com evidência; documentos ainda manuais fora da
plataforma até E-FAL-3).

---

## 5. Gate de validação jurídica (G-FAL) — antes de vender validade

Nenhum tenant ativa via B/C com consequência real, e nenhuma copy comercial
promete validade jurídica, antes de fechar, por empregador:

- **G-FAL-1 Advogado trabalhista CO:** revisa e assina catálogo de faltas e
  níveis, procedimentos §1, templates T1–T5 (es-CO) e textos ao colaborador;
  revisão anual ou a cada reforma (Ley 2466/2025 mudou o art. 115).
- **G-FAL-2 RIT mapeado e publicado:** cada código `F-###` mapeado a artigo
  do RIT do empregador (ou cláusula SLA p/ vendor), com escala de faltas e
  sanções (art. 108-16) e reincidência como agravante se for escalar nível;
  sem mapa = informativo.
- **G-FAL-3 Dados (Ley 1581):** papéis responsável/encargado, finalidade,
  retenção §1.11, direitos do titular operáveis, sem dado sensível/fuero
  com motivo, sem biometria.
- **G-FAL-4 Vigilância (DL 356):** licença da empresa e credencial vigentes,
  tarifa ≥ mínimo (glosa nunca abaixo), conserje fora de função de
  vigilância, minuta digital validada ou papel+digital 30 dias.
- **G-FAL-5 Terceirização:** contrato com autonomia da empresa, fluxo T5 sem
  coadministração, administradores treinados ("cobra serviço, não pessoa").
- **G-FAL-6 Piloto calibrado:** 60 dias em sombra com a pontuação, faixas de
  pontos por nível conferidas contra casos reais, viés de avaliador e
  retaliação auditados; saída: 0 sanção automática, prazos art. 115
  cumpridos em 100% dos casos simulados/reais em sombra.
- **G-FAL-7 Comité/SG-SST:** canal de acoso (Ley 1010) e SG-SST (M76) do
  empregador conectados; medida de segurança repetida sem fato firme vira
  alerta de acoso, não rotina.

Enquanto o gate não fecha para um empregador: sistema registra fato e
evidência, mostra prazos e gera rascunho com a advertência do §2 — e a
decisão disciplinar acontece fora da plataforma, por conta e risco do
empregador com seu asesor.

---

## 6. Números crus

```
Níveis de falta (Julio 2026-12-12)  4: leve · média · grave · extremamente grave
Pontos por fato confirmado          leve −1..−5 · média −6..−15 · grave −16..−40
                                    extremamente grave −41..−80 (base 1000, teto 1050)
Faixas canônicas                    Excelente ≥1020 · Esperado 980–1019 · Atenção 930–979
                                    Risco 850–929 · Crítico <850
Tetos                               dia −30 / semana −60 (grave/extr. grave −80/−120)
Reincidência sobe 1 nível           3 leves/90d→média · 2 médias/90d→grave
                                    1 grave firme/180d→extremamente grave
Vias                                A só pontos · B advertência+pontos · C processo
                                    (grave sempre; extr. grave imediato + medida)
Prazos                              triagem ≤2d hábeis (extr. grave imediato) ·
                                    justificativa 48h–5d · defesa ≥5d (art. 115) ·
                                    audiência ≤5d · decisão ≤5d · impugnação ≥5d,
                                    decisão ≤10d · revisão de medida ≤72h
Sanção tetos CST                    suspensão ≤8d / ≤2 meses reincidência (art. 112)
                                    multa ≤1/5 salário-dia, só atraso/falta (art. 113)
Desenho                             0 módulo novo · M52 dono · 10 tabelas novas
                                    (+6 do ledger) · 17 contratos Zod · 24 rotas
                                    7 contextos (6 telas + plataforma) · 5 templates
Seed                                6 casos (4 níveis, 3 vias, vendor, agregado/L1)
Épicos                              E-FAL-1..4, ~12 sem-equipe, Onda 2 dentro de B2.9
                                    corte E-FAL-1+2 = 7 sem · migration 2 fatias
Invariantes                         0 automação punitiva · 1 fato = 1 débito ·
                                    0 ponto individual vendor · 0 motivo de fuero ·
                                    0 notificação disciplinar por Baileys
Gate                                G-FAL-1..7; advogado trabalhista CO assina antes
                                    de vender validade jurídica
```

— **Architect C + Database C + Design Patterns C** (líderes), Security/FDE C
no processo, sob a Lume. Procedimento e spec prontos para as frentes 1/2
plugar o catálogo de condutas; consequência disciplinar real só após G-FAL.
