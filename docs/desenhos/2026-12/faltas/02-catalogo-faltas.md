# GestiaPH — Catálogo exaustivo de faltas por tipo de colaborador (Frente 2/3)

> **AUDITORIA-C (2026-12-12):** DIVERGÊNCIA NÃO RESOLVIDA de teto/faixas da pontuação: anexo 02/relatório/faltas/autonomia usam teto 1050/piso 0 (Excelente ≥1020); spec 03/backlog usam techo 1200/piso 400 (Destacado ≥1050, simulação 1177/1024/965). Não implementar faixas até decisão canônica registrada — ver achado C-05 da auditoria frente C.


**Times:** FDE C + System Designer C lideram, sob a Lume no centro (carta
`gestiaph-time-papeis.md`). **Data:** 2026-12-12.
**Classificação do Julio (2026-12-12 13:41 -05):** quatro níveis — **extremamente
grave, grave, média e leve** — em todo o catálogo, sem escala de 3 níveis.
**Insumos:** pontuação (`gestiaph-pontuacao-colaboradores-relatorio.md` +
`../pontuacao/01–03`: base 1000, teto 1050, Excelente ≥1020, Esperado
980–1019, Atenção 930–979, Risco 850–929, Crítico <850), check-points
(`gestiaph-checkpoints-relatorio.md`: 95 tipos de ponto, QR/NFC pelo app),
manutenção preventiva (`gestiaph-manutencao-preventiva-relatorio.md`: OT,
preventiva, certificações), marketplace de fornecedores
(`gestiaph-marketplace-fornecedores-relatorio.md`: 64 categorias, SLA/glosa,
match de 3 vias), Frente 1 (`01-analise-legal.md`) e Frente 3
(`03-procedimentos-spec.md`) desta mesma pasta.
**Natureza:** desenho/documentação, **não é parecer jurídico**. Base legal é
*provável* e cada falta só sanciona se estiver mapeada no RIT do empregador ou
na cláusula de SLA do contrato (CST art. 114); sem mapa, é evento informativo
(conversa/melhoria), nunca punição. Gate: asesor trabalhista colombiano revisa
antes de vender consequência disciplinar.

**Tese:** o catálogo tipifica o *fato*; quem sanciona é o empregador, pelo
devido processo do CST art. 115 (Ley 2466/2025). Ponto é evidência e memória,
não sentença: **extremamente grave não espera faixa de pontos** (abre processo
imediato + medida de segurança), mas espera o devido processo (defesa ≥5 dias).
Terceirizado: o cliente cobra o *serviço* da empresa; disciplina da pessoa é
da empresa empregadora (anti-coadministração).

---

## 1. Os quatro níveis — critério, pontos, consequência, processo

Critério transversal de classificação: **dano/risco (consumado ou iminente) +
intenção/negligência + confiança do posto + ocultação + reincidência**. O nível
da tabela é o do *fato típico*; agravante/atenuante (§2) move **um** nível, com
motivo escrito na decisão — nunca por algoritmo sozinho.

| Nível | Critério | Pontos por fato confirmado | De 1000 vai a | Consequência típica (empregador, via RIT) | Abre processo disciplinar? | Medida imediata de segurança? |
|---|---|---:|---|---|---|---|
| **Leve** | Desvio menor, isolado, baixo impacto, sem quebra de confiança | **−1 a −5** | 995–999 (Esperado) | Alerta privado + conversa de seguimento (não é sanção); capacitação; advertência só se RIT previr e com art. 115 se virar antecedente; multa só atraso/falta sem escusa ≤1/5 salário-dia (art. 113) | Não (só justificativa 48h–5d) | Não |
| **Média** | Desvio operacional com impacto no serviço/terceiro, sem quebra de confiança essencial | **−6 a −15** | 985–994 (Esperado) | Conversa formal, plano de melhoria, capacitação; advertência escrita formal se reincidente ou com dano (art. 115); suspensão só se RIT previr p/ essa falta e proporcional; terceirizado: glosa SLA agregada da empresa | Só se for sancionar formalmente ou reincidir (via B da Frente 3) | Não, salvo risco concreto; correção operacional imediata (refazer ronda/tarefa) |
| **Grave** | Violação relevante de obrigação/proibição, risco relevante ou dano sem gravidade extrema; ou média reincidente escalada | **−16 a −40** | 960–984 (Atenção/Esperado) | Processo art. 115 → advertência escrita, suspensão RIT (≤8 dias 1ª vez; ≤2 meses reincidência, art. 112), plano; justa causa só se houver causal do art. 62; terceirizado: pedido de correção do serviço + glosa contratual | **Sim, sempre** (pontos só após decisão firme) | Se o risco continuar: retirar do posto, revogar acesso sensível até decisão (remunerado/remanejado, não suspensão sem salário disfarçada) |
| **Extremamente grave** | Risco grave a vida/bens, quebra de confiança essencial, ato ilícito ou falsificação provada, dano consumado ou iminente | **−41 a −80** | 920–959 (Risco/Atenção) | Processo imediato art. 115 → **candidata a terminación con justa causa** (art. 62, causal provada, motivo no ato art. 66, fuero check) ou suspensão máxima do RIT; terceirizado: **pedido imediato de correção/substituição do serviço** à empresa + glosa no teto contratual; denúncia à autoridade se ilícito | **Sim, imediato** (abertura ≤24–48h do conhecimento; defesa ≥5 dias) | **Sim, imediata:** retirar do posto, recolher arma/chave/credencial, revogar acesso, reforço, polícia se ilícito — proteção, não sanção, sem perda salarial automática |

Reconciliação com a pontuação (base 1000, teto 1050, faixas canônicas):

- Nenhum fato único joga de Esperado direto a Crítico (<850): leve/média nem
  saem de Esperado; grave máxima (−40) → 960 Atenção; extremamente grave
  máxima (−80) → 920 Risco. Crítico exige padrão sustentado — ou processo,
  que na extremamente grave **não depende do número**: saldo 1040 não imuniza,
  saldo 860 não prova fato novo.
- Tetos herdados da pontuação: dia −30 (só leve/média) e −80 com grave/
  extremamente grave confirmada; semana −60 e −120 com extremamente grave
  confirmada. Excedente vira `capped` visível, nunca some.
- Tetos por fonte (90 dias): residente −20, supervisor único sem corroboração
  −40, sensor/câmera sozinho −20 (−5/evento). Grave/extremamente grave **nunca**
  se confirma só com residente, só com supervisor ou só com sensor: exige
  corroboração independente ou prova documental revisada por humano.
- Decaimento (meia-vida): leve 30d · média 45d · grave 90d · extremamente
  grave 180d. Recuperação +3/semana limpa até 1000; plano cumprido perdoa 50%
  do resíduo. Ponto de grave/extremamente grave só entra após decisão firme;
  antes é `pendente_processo` visível ao colaborador sem efeito no saldo.
- Âncoras do catálogo de eventos da pontuação preservadas na nova escala:
  atraso ≤15 −2 · atraso >15 −5 · ponto de ronda −1..−4 · rota incompleta −10 ·
  retrabalho −5..−8 · falta ao turno −20 · dormir/abandonar posto −30 ·
  falsificar registro e entregar chave/senha saem da antiga faixa única e
  sobem para extremamente grave (−50..−70), porque o peso delas é o processo.

### Reincidência sobe de nível (regra do sistema, a tipificar no RIT)

| Regra | Janela | Efeito no fato novo |
|---|---|---|
| 3 leves confirmadas da mesma família | 90 dias | A 4ª leve é tratada como **média** |
| 2 médias confirmadas da mesma família | 90 dias | A 3ª média é tratada como **grave** (abre processo) |
| 1 grave firme (decisão não impugnada ou impugnação decidida) | 180 dias | Nova grave da mesma família é tratada como **extremamente grave** no procedimento |
| Extremamente grave firme | 180 dias | Nova grave/extremamente grave: processo imediato + medida de segurança avaliada no ato; sem nível acima |

Sobe **um** nível por vez; fato anterior confirmado **não é punido de novo**
(*non bis in idem*) — só gradua procedimento e faixa de pontos do fato novo e
é citado como antecedente. Alerta, ponto pendente, fato absolvido/excluído ou
prescrito **não** conta como antecedente. Sem previsão de reincidência no
RIT/contrato, o sistema alerta o líder mas mantém o nível base.

### Prescrição e prazos (operacional × legal)

Não há prazo legal fixo de caducidade disciplinar privada no CST ⚠ (Frente 1
§11): vale a **inmediatez** (art. 115) — demora injustificada entre
conhecimento e abertura enfraquece a sanção/justa causa (perdão tácito). Os
prazos abaixo são **desenho operacional da plataforma** (registrar data do
fato e data do conhecimento separadas), não lei; RIT/convenção pode fixar
menor. Ação trabalhista do trabalhador prescreve em 3 anos (art. 488); acoso
caduca em 3 anos (Ley 2209/2022); prescrição penal é outra esfera.

| Nível | Registrar fato | Abrir tratativa/processo do conhecimento | Decidir | Antecedente p/ reincidência | Meia-vida do ponto |
|---|---|---|---|---|---|
| Leve | ≤72h | alerta ≤24h; justificativa 48h–5d | ≤30 dias | 90 dias | 30d |
| Média | ≤72h | conversa ≤7 dias | ≤60 dias | 90 dias | 45d |
| Grave | ≤72h (preservar evidência no ato) | abertura art. 115 ≤15 dias | sem demora injustificada; defesa ≥5d | 180 dias | 90d |
| Extremamente grave | no ato | segurança imediata; abertura ≤24–48h | idem, ritmo urgente sem encurtar defesa | 180 dias | 180d |

Fato registrado >72h depois nasce `pendente` com justificativa de atraso;
evento retroativo em massa é gaming do empregador (falta do líder, §11).

## 2. Agravantes, atenuantes e concurso (sem dupla punição)

**Agravam um nível** (motivo escrito): intenção/dolo; ocultação ou falsificação
para esconder; risco a criança, idoso, pessoa com deficiência ou banhista;
posto de confiança (arma, chave mestra, dinheiro, dado); dano consumado;
conluio; benefício econômico; fato durante emergência; vítima subordinada.
**Atenuam um nível:** erro sem intenção com autorreporte imediato; causa
contribuinte do sistema/gestão (escala, insumo, EPP, capacitação ausentes —
nesse caso a falta pode nem ser da pessoa, §4); primeiro fato com histórico
limpo; reparação espontânea do dano; emergência maior simultânea no turno.
Turno noturno (×0,85), carga >120% (×0,8) e demais normalizações da pontuação
ajustam o **ponto**, nunca o nível nem a existência da falta.

**Concurso / *non bis in idem*:** 1 fato = 1 débito, 1 processo, 1 advertência
— faces do mesmo fato, não três punições. Ronda perdida que vira PQRS,
minuta e memorando continua **um** débito (o de maior nível aplicável, com
referências cruzadas). Fatos *distintos* no mesmo turno somam até o teto do
dia/semana. Advertência/suspensão não gera linha extra de pontos; dias de
suspensão-sanção não são ausência injustificada nem oportunidade perdida;
medida de segurança = 0 pontos e 0 antecedente. Glosa à empresa e sanção à
pessoa são sujeitos distintos, mas glosa nunca vira desconto do trabalhador
nem fura a tarifa mínima de vigilância. Esfera penal e disciplinar podem
coexistir (naturezas distintas); denúncia não é prova automática. Falta
específica do tipo (§§6–10) prevalece sobre a transversal equivalente (§5) —
nunca as duas.

## 3. Como ler o catálogo (códigos)

Cada linha: `F-###` (código estável, família p/ reincidência) · falta e tipos
aplicáveis · nível base · base legal/RIT/contrato provável · evidência típica
na plataforma · pontos do fato confirmado · consequência além do padrão do
nível (§1) · reincidência/prescrição quando foge do padrão do nível (§1).
Dimensão da pontuação (D1–D12) entre parênteses liga a falta ao ledger M52.

**Tipos:** VIG vigilância · POR portería/conserjería · ASE aseo · MAN
manutenção/todero · JAR jardinería · PIS piscina/salvavidas · ADM
administração (admin PH, auxiliar, contador alocado, SAC) · LID líder/
supervisor · FOR fornecedor-empresa/autônomo classe C (regime B) · TODOS.
**Famílias:** PRES presença · ROND ronda/check-point · TARE tarefa/qualidade ·
SEG segurança/SG-SST · INTEG integridade/fraude · DADO dado/privacidade ·
TRATO trato/acoso · ATIV ativo/insumo · PROC processo/registro/escalação ·
FIN dinheiro/contrato · LIDER gestão de pessoas.
**Bases prováveis:** `58/60` obrigações/proibições CST · `62-n` justa causa
art. 62 num. n · `RIT` escala de faltas do RIT (art. 108-16, sempre mapear) ·
`115` devido processo · `DL356` Estatuto de Vigilância · `SST` Decreto
1072/Res. 0312 SG-SST · `1010` acoso laboral (+Ley 2365 acoso sexual) ·
`1581` dados pessoais · `675` Ley 675 PH/regulamento · `1209` piscina ·
`SLA` contrato de serviços/marketplace · `PEN` ilícito provável (denunciar,
não condenar na plataforma) · `AMB` norma ambiental/municipal.
**Evidências:** `ESC` escala/assistência M39/M52 · `CP` check-point QR/NFC M21 ·
`MIN` minuta/relevo · `CAM` câmera com acesso legal registrado · `OT` ordem de
trabalho M11 c/ foto antes/depois · `PQRS` M5 corroborada · `FOTO` foto
condicional/amostral c/ hash · `IoT` sensor/alarme · `DOC` documento/ata/
contrato · `AUD` audit log hash-chain M34 · `INV` inventário/estoque ·
`FIN` OC/recebimento/fatura DIAN/CxP · `TEST` testemunha identificada.
**Consequências extra:** `SEG!` medida de segurança imediata · `JC` avaliar
terminación con justa causa · `SUB` pedido de correção/substituição do serviço
à empresa · `GLO` glosa contratual c/ contraditório 48h e teto · `PEN!`
denúncia à autoridade · `CRED` recolher/revogar credencial, chave ou acesso ·
`RES` rescisão/suspensão de contrato do fornecedor. `=nível` = só o padrão
do §1. Pontos `0†` = fato só de processo/gate, sem débito (evita dupla
punição ou gate binário virando ponto).

Onde o ponto pousa depende do vínculo (§12): direto/administradora → ledger
da pessoa (M52); terceirizado → ledger visível à empresa empregadora +
agregado de serviço ao cliente (cliente não vê ranking nominal); autônomo/
empresa → score B do contrato, sem 1000 de pessoa. O peso do fato é o mesmo;
a consequência, não.

## 4. O que NÃO é falta (0 pontos, não registrar como falta)

Ausência justificada (incapacidade, licença, luto, calamidade, férias, folga,
citação legal) · recusa de tarefa insegura/ilegal ou sem EPP · denúncia de
boa-fé, queixa ao Comité de Convivencia, exercício de direito sindical ·
cumprir a regra contra a vontade do residente (queixa nesse contexto nasce
`possível retaliação`) · pausa legal/descanso/amamentação/capacitação paga ·
falta de insumo, peça, ferramenta, EPP ou cobertura (falta de quem devia
prover — §11/§13, não da pessoa) · QR danificado, offline, câmera/sensor fora,
erro de escala do sistema · clima/força maior com reprogramação motivada ·
trabalho particular fora da jornada, sem uso de recurso do conjunto e sem
conflito (só é falta nas condições de F-038) · silêncio em descargos ou não
justificar no prazo (segue p/ revisão; **não é confissão** nem falta nova) ·
certificação vencida como *ponto* (é gate: suspende alocação até renovar,
responsabilidade de quem escala — F-052/F-139).

---

## 5. Faltas transversais (todos os tipos)

| ID · família | Falta (tipos · dimensão) | Nível | Base provável | Evidência típica | Pts | Consequência extra | Reinc./prescr. |
|---|---|---|---|---|---:|---|---|
| F-001 · PRES | Atraso ≤15 min sem escusa (TODOS · D1) | Leve | RIT; 113 se multa | ESC + 1ª leitura CP | −2 | =nível | =nível |
| F-002 · PRES | Atraso >15 min ou saída antecipada sem escusa (TODOS · D1) | Leve | RIT; 60-4 analogia; 113 | ESC, MIN relevo | −5 | =nível; média se deixou posto descoberto | =nível |
| F-003 · PRES | Ausência ao turno sem escusa (TODOS · D2) | Grave | 60-4; RIT; 113 | ESC, escala, MIN | −20 | GLO se terceirizado (cobertura) | =nível |
| F-004 · PRES | Ausências injustificadas sistemáticas ≥3/30d (TODOS · D2) | Grave | 62-10/62-6; RIT | ESC série, processos anteriores | 0† | JC avaliar; cada ausência já debitou (F-003) | janela 30d p/ padrão |
| F-005 · PRES | Sair do posto/área breve sem relevo nem aviso (VIG/POR/PIS/ADM · D2/D10) | Média | 58; RIT; SLA | CP ausência, CAM, MIN | −10 | =nível | =nível |
| F-006 · PRES | Abandonar posto de presença sem substituto (VIG/POR/PIS · D2) | Grave | 58/60; RIT; DL356 se VIG | CP, CAM, MIN, TEST | −30 | SUB/GLO; extremamente grave se prolongado/exposto (F-056/F-081/F-128) | =nível |
| F-007 · PRES | Dormir em serviço (TODOS · D2/D7) | Grave | 58; RIT; DL356 se VIG | CAM, CP lacuna, TEST, supervisor | −30 | SUB; extremamente grave se armado/noturno/piscina (F-063/F-133) | =nível |
| F-008 · TARE | Distração prolongada (celular/jogo/TV) no posto (TODOS · D5) | Leve | RIT | CAM, TEST, PQRS corroborada | −3 | média/grave se durante incidente ou atendimento | =nível |
| F-009 · TARE | Recusa injustificada de tarefa da função (TODOS · D4) | Média | 58; RIT | OT/escala, MIN, TEST | −10 | grave se tarefa de segurança/emergência | =nível |
| F-010 · TARE | Descumprir procedimento/ordem legítima conhecida (TODOS · D4/D11) | Média | 58; RIT; SLA | DOC procedimento, CP/OT, AUD | −10 | =nível | =nível |
| F-011 · SEG | Executar tarefa fora da competência/autorização com risco (MAN/VIG/PIS/ADM · D7) | Grave | 58; SST; RIT | OT, CAM, TEST, credencial | −25 | SEG! parar tarefa; CRED | =nível |
| F-012 · SEG | Não usar EPP ou descumprir norma SG-SST (TODOS · D7) | Média | SST; 58; RIT | FOTO amostral, inspeção SST, CP SST | −12 | grave se risco iminente; 0 se EPP não fornecido (F-188) | =nível |
| F-013 · SEG | Retirar/desativar proteção, bypass de segurança, bloquear sensor (MAN/VIG/PIS · D7) | Extremamente grave | 62-4/62-6; SST; PEN se dano | IoT, CAM, OT, FOTO | −60 | SEG! JC SUB | =nível |
| F-014 · SEG | Apresentar-se/trabalhar embriagado ou sob droga (TODOS · D7) | Grave | 60-2; RIT; DL356 se VIG | TEST, supervisor, exame só via empregador/SST ⚠ | −35 | SEG! retirar do posto; extremamente grave se armado/piscina/condutor | =nível |
| F-015 · SEG | Consumir álcool/droga no local/turno (TODOS · D7) | Grave | 60-2; RIT | CAM, TEST, apreensão registrada | −30 | SEG! | =nível |
| F-016 · INTEG | Vender/fornecer droga ou álcool a residente/colega no conjunto (TODOS · D7) | Extremamente grave | 62-5; PEN; RIT | CAM, TEST, MIN | −70 | SEG! JC SUB PEN! | =nível |
| F-017 · SEG | Portar arma não autorizada no trabalho (TODOS exceto VIG autorizado · D7) | Extremamente grave | 60-3; DL356; PEN | CAM, TEST, acta recolhimento | −70 | SEG! CRED JC SUB PEN! | =nível |
| F-018 · TRATO | Ameaça, agressão ou violência física (TODOS · D8) | Extremamente grave | 62-2; 1010; PEN | CAM, TEST, PQRS, parte médico via autoridade | −80 | SEG! JC SUB PEN! | =nível |
| F-019 · TRATO | Assédio moral/bullying persistente (TODOS/LID · D8) | Grave | 1010; 62-2/62-6; RIT | TEST série, mensagens, Comité | −35 | extremamente grave se persistente após medida | caducidade acoso 3 anos |
| F-020 · TRATO | Assédio sexual (TODOS/LID · D8) | Extremamente grave | Ley 2365; 1010; 62-2/62-5; PEN | TEST, mensagens, CAM, Comité | −80 | SEG! JC SUB PEN! proteger vítima | =nível |
| F-021 · TRATO | Discriminação (raça, gênero, idade, deficiência, origem etc.) no serviço (TODOS · D8) | Grave | 1010; 62-6; RIT; PEN se ato discriminatório | TEST, PQRS corroborada, CAM | −35 | extremamente grave c/ violência/exclusão de acesso | =nível |
| F-022 · TRATO | Trato desrespeitoso/insulto comprovado (TODOS · D8) | Média | 58; RIT; SLA | PQRS corroborada + CAM/TEST | −15 | grave se insulto grave, público ou reincidente | teto fonte residente −20/90d |
| F-023 · INTEG | Furto/roubo de bem do conjunto, residente ou colega (TODOS · D9) | Extremamente grave | 62-5; 60-1; PEN hurto | CAM, INV, TEST, MIN | −80 | SEG! JC SUB PEN! restituição via processo | =nível |
| F-024 · ATIV | Dano intencional a ativo/equipamento (TODOS · D9) | Extremamente grave | 62-4; PEN daño | CAM, FOTO, OT, INV | −60 | SEG! JC SUB PEN! | =nível |
| F-025 · ATIV | Dano por negligência grave a ativo (TODOS · D9) | Grave | 62-4; 58; RIT | OT, FOTO, INV, TEST | −30 | GLO se contrato prever | =nível |
| F-026 · ATIV | Dano por descuido leve a ativo/insumo (TODOS · D9) | Média | 58; RIT | FOTO, INV, OT | −8 | =nível; sem desconto salarial automático | =nível |
| F-027 · ATIV | Uso indevido de insumo/ferramenta/equipamento p/ fim pessoal (TODOS · D9) | Média | 60-1; RIT; SLA | INV, CAM, CP estoque | −12 | grave se repetido ou bem de alto valor | =nível |
| F-028 · INTEG | Desvio/venda sistemática de insumos, peças ou sucata (ASE/MAN/JAR/ADM · D9) | Extremamente grave | 62-5; 60-1; PEN | INV série, FIN, CAM, TEST | −70 | SEG! JC SUB PEN! GLO | =nível |
| F-029 · ATIV | Usar veículo/máquina do conjunto sem autorização (TODOS · D9/D7) | Grave | 58/60; RIT; SLA | CAM, CP, chaveiro, IoT | −25 | SEG! extremamente grave c/ acidente/álcool | =nível |
| F-030 · INTEG | Solicitar/aceitar suborno, propina ou comissão oculta (TODOS/ADM/LID · D9) | Extremamente grave | 62-5/62-6; RIT; SLA; PEN corrupción privada ⚠ | TEST, mensagens, FIN, DOC | −70 | SEG! JC SUB PEN! GLO/RES se fornecedor | =nível |
| F-031 · INTEG | Aceitar presente acima da política ou não declarar presente/conflito menor (TODOS/ADM · D9) | Média | RIT; SLA; política conflito | DOC declaração, TEST, FIN | −10 | grave se influenciou decisão | =nível |
| F-032 · INTEG | Conflito de interesse relevante não declarado (ADM/LID/MAN · D9/D11) | Grave | 58; RIT; SLA; 675 se ADM | DOC, FIN, licitação M43, AUD | −30 | extremamente grave c/ benefício (F-030) | =nível |
| F-033 · INTEG | Extorsão ou cobrança indevida a residente (TODOS · D8/D9) | Extremamente grave | 62-5; PEN; RIT | TEST, mensagens, PQRS, FIN | −70 | SEG! JC SUB PEN! | =nível |
| F-034 · DADO | Vazar dado de residente (telefone, rotina, ausência, cartera) (POR/VIG/ADM · D11) | Grave | 1581; 58 sigilo; 62-8 se segredo; RIT | AUD acesso, mensagens, TEST | −40 | CRED; extremamente grave se p/ crime/venda | =nível |
| F-035 · DADO | Vender/ceder base de dados de residentes/colaboradores (ADM/POR/LID · D11) | Extremamente grave | 1581; 62-5/62-8; PEN datos | AUD exportação, FIN, TEST | −80 | SEG! CRED JC PEN! notificar responsável 1581 | =nível |
| F-036 · DADO | Acessar dado/câmera/sistema sem necessidade do cargo (TODOS/ADM · D11) | Grave | 1581; RIT; SLA | AUD, CAM acesso, DOC perfil | −30 | CRED; extremamente grave se voyeurismo (F-037) | =nível |
| F-037 · DADO | Voyeurismo: olhar/gravar banheiro, vestiário, unidade ou câmera íntima (VIG/POR/ASE/MAN · D8/D11) | Extremamente grave | 62-5; 1581; PEN | AUD CAM, TEST, dispositivo | −80 | SEG! CRED JC SUB PEN! | =nível |
| F-038 · INTEG | Trabalho particular p/ residente dentro da jornada, c/ recurso do conjunto, cobrando no posto ou em conflito proibido (TODOS · D4/D9) | Média | RIT; SLA; 58 | CAM, ESC, TEST, FIN | −12 | grave se desviou serviço/cliente ou usou insumo; fora dessas condições não é falta (§4) | =nível |
| F-039 · SEG | Compartilhar senha, PIN ou credencial pessoal (TODOS · D11) | Grave | 58; 1581; RIT; SLA | AUD sessão, CP, TEST | −35 | CRED reemitir; extremamente grave se p/ fraude | =nível |
| F-040 · SEG | Entregar chave, senha ou acesso a terceiro não autorizado (POR/VIG/ADM/MAN · D7) | Extremamente grave | 62-6; DL356 se VIG; RIT; SLA | CAM, chaveiro, AUD, MIN | −60 | SEG! CRED trocar fechadura/senha JC SUB | =nível |
| F-041 · INTEG | Falsificar leitura QR/NFC, presença, foto ou checklist (TODOS · D3/D11) | Extremamente grave | 62-5/62-6; RIT; SLA; DL356 se ronda VIG | CP sequência/tempo, hash foto, CAM, AUD | −60 | SEG! JC SUB GLO; suspeita algorítmica ≠ prova | =nível |
| F-042 · INTEG | Ler QR/assinar por outro ou emprestar PIN p/ simular presença (TODOS · D3/D11) | Grave | 58/60; RIT; SLA | CP, CAM, AUD sessão | −40 | extremamente grave se conluio p/ encobrir ausência/furto | =nível |
| F-043 · INTEG | Alterar, apagar ou ocultar evidência, minuta, log ou ocorrência (TODOS/LID/ADM · D11) | Extremamente grave | 62-5/62-6; 1581; PEN falsedad ⚠ | AUD hash-chain, CAM, DOC versões | −70 | SEG! CRED JC PEN! | =nível |
| F-044 · INTEG | Mentir ou ocultar fato relevante em apuração/relato (TODOS · D11) | Grave | 58 boa-fé; RIT | DOC contraditório, CAM/CP, TEST | −35 | extremamente grave se encobriu ilícito | =nível |
| F-045 · TRATO | Retaliar denunciante/testemunha ou obstruir queixa (LID/ADM/TODOS · D8) | Extremamente grave | 1010; 62-6; RIT | ESC/escala série, mensagens, TEST, Comité | −70 | SEG! JC; proteger denunciante | caducidade acoso 3 anos |
| F-046 · INTEG | Sabotagem de sistema, ativo ou operação (TODOS · D9) | Extremamente grave | 62-4/62-5; PEN | IoT, CAM, AUD, OT | −80 | SEG! JC SUB PEN! | =nível |
| F-047 · INTEG | Apresentar certificado/documento falso p/ obter/manter emprego ou função (TODOS · D11) | Extremamente grave | 62-1; PEN falsedad; DL356 se credencial VIG | DOC verificação, entidade emissora | −70 | CRED JC SUB PEN! | =nível |
| F-048 · SEG | Fumar/vaping em área proibida (TODOS · D7) | Leve | RIT; SST; 675 manual | CAM, TEST, CP | −3 | grave perto de inflamável/gás/piscina química | =nível |
| F-049 · TARE | Sem uniforme, identificação ou apresentação exigida (TODOS · D5) | Leve | RIT; SLA; DL356 se VIG | FOTO amostral, supervisor, PQRS | −2 | 0 se empregador não forneceu uniforme | =nível |
| F-050 · TARE | Trazer pessoa não autorizada a área restrita/posto ou comércio/rifa no posto (TODOS · D5) | Média | 60-8; RIT; SLA | CAM, MIN acesso, TEST | −8 | grave se área de segurança/dado | =nível |
| F-051 · TARE | Faltar sem escusa a capacitação obrigatória paga (TODOS · D12) | Média | SST; 58; RIT | ESC capacitação, DOC lista | −8 | =nível; reagendar | =nível |
| F-052 · SEG | Atuar sabendo com certificação/credencial vencida e ocultar (VIG/PIS/MAN/ADM · D7) | Grave | DL356; 1209; SST; SLA; RIT | DOC validade, AUD alocação | −25 | CRED suspender alocação; vencimento simples sem ocultação = gate 0† de quem escala | =nível |

## 6. Vigilância (VIG — empresa licenciada SuperVigilancia; conserje ≠ vigilante)

| ID · família | Falta (dimensão) | Nível | Base provável | Evidência típica | Pts | Consequência extra | Reinc./prescr. |
|---|---|---|---|---|---:|---|---|
| F-053 · ROND | Ponto de ronda perdido sem justificativa, por ponto normalizado (D3) | Leve | DL356; SLA; RIT empresa | CP denominador, janela rota | −1..−4 | =nível; máx. 3 leves iguais/dia contam | =nível |
| F-054 · ROND | Rota de ronda incompleta <80% sem justificativa (D3) | Média | DL356; SLA; RIT | CP rota, MIN | −10 | GLO agregado; grave se sistemática | =nível |
| F-055 · ROND | Ronda rápida/superficial sem verificar (tempo implausível, checklist vazio) (D3/D5) | Média | DL356; SLA; RIT | CP tempo mínimo, amostragem 5–10%, CAM | −12 | suspeita ≠ débito; falsificação provada = F-041 | 3 suspeitas corroboradas/30d = 1 média |
| F-056 · PRES | Abandonar posto/perímetro prolongado deixando conjunto exposto (D2/D7) | Extremamente grave | 62-6; DL356; SLA; RIT | CP lacuna, CAM, MIN, TEST | −60 | SEG! JC SUB GLO | =nível |
| F-057 · SEG | Deixar portão/acesso de segurança aberto ou destravado (D7) | Grave | DL356; SLA; RIT | CAM, IoT porta, CP | −35 | extremamente grave se facilitou ilícito | =nível |
| F-058 · SEG | Deixar entrar pessoa/veículo sem autorização/verificação (D7) | Grave | DL356; SLA; RIT; 675 | CAM, MIN acesso, placa, TEST | −40 | extremamente grave se conluio/crime (F-070) | =nível |
| F-059 · PROC | Não registrar visitante, veículo ou ocorrência de acesso (D11) | Média | DL356 minuta; SLA; RIT | MIN lacuna, CAM, AUD | −10 | grave se ocultou entrada relevante | =nível |
| F-060 · SEG | Ignorar/silenciar alarme sem verificar (D7/D10) | Grave | DL356; SLA; RIT | IoT alarme, CAM, CP reação | −35 | extremamente grave c/ dano/incêndio | =nível |
| F-061 · TRATO | Uso desproporcional de força/contenção (D8) | Extremamente grave | 62-2; DL356; PEN lesiones | CAM, TEST, parte médico | −80 | SEG! CRED JC SUB PEN! | =nível |
| F-062 · SEG | Manuseio inseguro de arma, arma fora do protocolo ou perder arma/munição (D7) | Extremamente grave | DL356; 62-6; PEN se perda | Acta arma, CAM, INV, TEST | −80 | SEG! CRED JC SUB PEN! SuperVigilancia via empresa | =nível |
| F-063 · PRES | Dormir em posto armado ou noturno de perímetro (D2/D7) | Extremamente grave | 62-6; DL356; SLA | CAM, CP, TEST, supervisor | −60 | SEG! JC SUB | =nível |
| F-064 · DADO | Revelar rotina de segurança, pontos cegos, escala ou senha operacional (D11) | Extremamente grave | 62-8; DL356; 1581 | Mensagens, TEST, AUD | −70 | SEG! CRED JC SUB PEN! se p/ crime | =nível |
| F-065 · SEG | Desligar câmera/alarme ou não reportar câmera fora do ar (D7/D11) | Grave | DL356; SLA; RIT | IoT/CAM log, AUD, CP | −35 | extremamente grave se desligou p/ encobrir (F-043) | não reportar isolado = média −12 |
| F-066 · SEG | Revista/abordagem abusiva ou sem procedimento autorizado (D8) | Grave | DL356; 1010 analogia; RIT | CAM, TEST, PQRS corroborada | −35 | extremamente grave c/ violência/discriminação | =nível |
| F-067 · SEG | Permitir parqueo/acesso a área restrita por propina ou favor (D7) | Extremamente grave | 62-5; DL356; SLA | CAM, placa, TEST, FIN | −60 | SEG! JC SUB GLO | =nível |
| F-068 · PROC | Não reagir/escalar pessoa suspeita, invasão ou emergência (D10) | Grave | DL356; SLA; RIT | CAM, MIN, IoT, TEST | −35 | extremamente grave c/ dano evitável | =nível |
| F-069 · PRES | Atuar como vigilante sem credencial/licença da empresa vigente (D7) | Grave | DL356 arts. 3/91; SLA | DOC credencial/licença, AUD alocação | 0† | CRED retirar de função; falta principal da empresa (F-196); multa contratante 20–40 SMLMV se empresa sem licença | gate, sem ponto à pessoa |
| F-070 · INTEG | Conluio com furto/invasão ou facilitar ilícito (D7/D9) | Extremamente grave | 62-5; PEN; DL356 | CAM, CP, mensagens, TEST | −80 | SEG! JC SUB PEN! GLO/RES | =nível |

## 7. Portería / conserjería (POR — acesso, paquetería, citofonía; sem função de vigilância licenciada)

| ID · família | Falta (dimensão) | Nível | Base provável | Evidência típica | Pts | Consequência extra | Reinc./prescr. |
|---|---|---|---|---|---:|---|---|
| F-071 · SEG | Deixar entrar visitante/fornecedor sem anúncio/autorização (D7) | Grave | RIT; SLA; 675 manual | MIN acesso, CAM, citofonía log | −30 | extremamente grave se facilitou ilícito | =nível |
| F-072 · SEG | Liberar veículo desconhecido sem verificar placa/autorização (D7) | Grave | RIT; SLA; 675 | CAM placa, MIN, IoT portão | −30 | =nível | =nível |
| F-073 · ATIV | Entregar paquetería/correspondência a terceiro errado ou extraviar (D9/D11) | Média | 58; RIT; SLA | Registro paquetería QR, CAM, assinatura | −15 | grave se bem de valor ou repetido | =nível |
| F-074 · INTEG | Apropriar-se de encomenda/correspondência (D9) | Extremamente grave | 62-5; PEN hurto/abuso confianza | CAM, registro QR, TEST | −70 | SEG! JC SUB PEN! | =nível |
| F-075 · PROC | Não registrar correspondência, paquetería ou acesso (D11) | Média | RIT; SLA | MIN/registro lacuna, CAM | −10 | =nível | =nível |
| F-076 · SEG | Entregar chave de unidade sem autorização do residente (D7) | Extremamente grave | 62-6; RIT; SLA | Chaveiro, CAM, MIN, TEST | −60 | SEG! CRED trocar fechadura JC SUB | =nível |
| F-077 · SEG | Emprestar/copiar chave mestra ou de área comum (D7) | Extremamente grave | 62-6; RIT; SLA | Chaveiro INV, CAM, TEST | −70 | SEG! CRED JC SUB PEN! se p/ ilícito | =nível |
| F-078 · TARE | Não atender citofonía/telefone de forma repetida (D5/D8) | Média | RIT; SLA | Log citofonía, PQRS corroborada | −8 | grave se emergência não atendida | teto fonte residente |
| F-079 · DADO | Revelar se residente está/ausente, rotina ou dado de unidade (D11) | Grave | 1581; 58 sigilo; RIT | TEST, mensagens, CAM | −35 | extremamente grave se p/ crime (F-034) | =nível |
| F-080 · TARE | Autorizar mudança, obra, fornecedor ou uso de área comum sem permissão (D4) | Média | 675 manual; RIT; SLA | MIN, reserva M, CAM | −12 | grave se obra/risco ou propina | =nível |
| F-081 · PRES | Abandonar portería deixando acesso sem cobertura (D2) | Grave | 58; RIT; SLA | CAM, MIN, CP portería | −30 | extremamente grave prolongado/noturno | =nível |
| F-082 · ATIV | Extraviar chave/chaveiro e não reportar de imediato (D9/D11) | Grave | 58; RIT; SLA | INV chaveiro, MIN, CAM | −25 | extravio reportado no ato = média −10 | =nível |
| F-083 · DADO | Ler/abrir correspondência de residente (D11) | Grave | 1581; PEN violación correspondencia ⚠; RIT | CAM, TEST, envelope | −40 | extremamente grave se divulgou/usou conteúdo | =nível |
| F-084 · TRATO | Negar acesso arbitrário ou discriminatório a residente/visitante autorizado (D8) | Grave | 1010 analogia; 675; RIT | CAM, MIN, TEST, PQRS | −30 | cumprir regra ≠ falta (§4); retaliação de residente não pontua | =nível |
| F-085 · PROC | Não escalar vazamento, incêndio, pessoa suspeita ou emergência vista da portería (D10) | Grave | 58; RIT; SLA | CAM, MIN, IoT, TEST | −35 | extremamente grave c/ dano evitável | =nível |
| F-086 · INTEG | Cobrar por acesso, parqueo ou liberação (D9) | Extremamente grave | 62-5; RIT; SLA | TEST, mensagens, FIN, CAM | −60 | SEG! JC SUB | =nível |

## 8. Aseo / servicios generales (ASE)

| ID · família | Falta (dimensão) | Nível | Base provável | Evidência típica | Pts | Consequência extra | Reinc./prescr. |
|---|---|---|---|---|---:|---|---|
| F-087 · TARE | Rota/área não limpa ou incompleta sem justificativa (D3/D5) | Média | RIT; SLA | CP ASE, FOTO amostral, inspeção | −10 | ponto isolado perdido = leve −2 | =nível |
| F-088 · INTEG | Marcar checklist de limpeza sem executar (D11/D5) | Grave | 58 boa-fé; RIT; SLA | CP tempo, FOTO hash, inspeção 24–72h | −25 | extremamente grave se sistemático/fraude (F-041) | =nível |
| F-089 · SEG | Misturar químicos ou usar produto incompatível (D7) | Grave | SST; RIT; SLA | FOTO, INV químico, TEST, incidente | −30 | SEG! extremamente grave c/ lesão/gás | =nível |
| F-090 · SEG | Deixar químico/equipamento acessível a criança ou área pública (D7) | Grave | SST; RIT; SLA | FOTO, CP, inspeção | −30 | SEG! recolher no ato | =nível |
| F-091 · SEG | Não sinalizar piso molhado/área em limpeza (D7) | Média | SST; RIT; SLA | FOTO, CAM, TEST | −12 | grave c/ queda/lesão | =nível |
| F-092 · SEG | Descarte errado de resíduo (RESPEL, cortante, químico) (D7) | Grave | SST; AMB; SLA | FOTO, INV, TEST, manifesto resíduo | −30 | GLO; PEN/AMB se contaminação | =nível |
| F-093 · TARE | Deixar resíduo/área insalubre, não recolher lixo da rota (D5) | Média | RIT; SLA; 675 | CP, FOTO, PQRS corroborada | −10 | grave se risco sanitário | =nível |
| F-094 · SEG | Entrar em unidade sem autorização ou fora do protocolo (D7/D8) | Grave | RIT; SLA; 1581 | CAM, MIN acesso, TEST | −40 | extremamente grave se furto/voyeurismo | =nível |
| F-095 · ATIV | Desperdício/desvio de insumo de limpeza (D9) | Média | 60-1; RIT; SLA | INV consumo vs. rota, CAM | −12 | desvio sistemático/venda = F-028 | =nível |
| F-096 · ATIV | Danificar superfície/mobiliário com produto ou técnica errada (D9/D5) | Média | 58; RIT; SLA | FOTO antes/depois, OT | −10 | negligência grave = F-025 | =nível |
| F-097 · TARE | Não repor consumível ou deixar banheiro/área sem insumo da rota (D5) | Leve | RIT; SLA | CP, inspeção, PQRS | −3 | 0 se estoque vazio por gestão | =nível |
| F-098 · SEG | Bloquear saída de emergência/corredor com material/equipamento (D7) | Grave | SST; RCI/bomberos; SLA | FOTO, CP SST, CAM | −30 | SEG! desobstruir no ato | =nível |
| F-099 · PROC | Não reportar vazamento, dano ou risco encontrado na rota (D10/D6) | Média | 58; RIT; SLA | CP sem ocorrência, CAM, OT posterior | −10 | grave se dano ampliou | =nível |
| F-100 · TARE | Não separar resíduo/reciclagem conforme rota (D5) | Leve | AMB municipal; RIT; SLA | FOTO amostral, inspeção | −3 | =nível | =nível |

## 9. Manutenção / técnico interno / todero (MAN)

| ID · família | Falta (dimensão) | Nível | Base provável | Evidência típica | Pts | Consequência extra | Reinc./prescr. |
|---|---|---|---|---|---:|---|---|
| F-101 · TARE | Não executar preventiva programada no prazo (D4) | Média | RIT; SLA; plano M11 | OT vencida, CP ativo QR | −12 | grave se item legal vencido (ascensor/RCI/extintor) | =nível |
| F-102 · INTEG | Fechar OT sem executar ou com foto/evidência falsa (D11/D5) | Grave | 58 boa-fé; RIT; SLA | OT, hash foto, CP ativo, reinspeção | −40 | extremamente grave se sistemático ou item de segurança | =nível |
| F-103 · PROC | Aplazar OT sem motivo de catálogo, nova data ou aprovação (D4/D11) | Média | RIT; SLA; regra aplazado M11 | OT histórico, AUD | −10 | =nível | =nível |
| F-104 · TARE | Reparo defeituoso com retrabalho confirmado (D5) | Média | 58; RIT; SLA | OT reaberta 24–72h, FOTO, aceite | −8 | retrabalho leve isolado −5 | =nível |
| F-105 · SEG | Não bloquear/etiquetar energia (LOTO) ou trabalhar energizado sem protocolo (D7) | Extremamente grave | SST; RETIE ⚠; 62-6 | OT, FOTO, TEST, CAM | −60 | SEG! parar tarefa CRED JC avaliar | =nível |
| F-106 · SEG | Trabalho em altura/elétrico/gás sem EPP, permissão ou competência (D7) | Grave | SST; RIT; SLA | FOTO, permissão trabalho, TEST | −35 | extremamente grave risco iminente; 0 se EPP não fornecido | =nível |
| F-107 · SEG | Improvisar peça, anular proteção ou deixar sistema inseguro (D7/D9) | Extremamente grave | 62-4/62-6; SST; SLA | OT, FOTO, inspeção, IoT | −60 | SEG! JC SUB | =nível |
| F-108 · INTEG | Falsificar medição/inspeção de ativo (planta, bomba, RCI, extintor) (D11) | Grave | 58 boa-fé; SST; SLA; PEN se certificado | CP ativo, IoT horas, FOTO hash, OT | −40 | extremamente grave se certificação/segurança de vida | =nível |
| F-109 · SEG | Deixar ferramenta, tampa, poço ou área de trabalho insegura (D7) | Média | SST; RIT; SLA | FOTO, CAM, TEST | −12 | grave c/ queda/lesão ou área de criança | =nível |
| F-110 · SEG | Entrar em unidade sem autorização/acompanhante do protocolo (D8) | Grave | RIT; SLA; 1581 | MIN acesso, CAM, OT aceite | −35 | extremamente grave se furto/voyeurismo | =nível |
| F-111 · INTEG | Cobrar residente por reparo que é da copropiedad ou já pago (D9) | Extremamente grave | 62-5; SLA; RIT | TEST, mensagens, FIN, OT | −60 | SEG! JC SUB restituição | =nível |
| F-112 · ATIV | Vender peça retirada/sucata sem autorização ou não entregar ao estoque (D9) | Grave | 60-1; RIT; SLA | INV, FIN, CAM, OT peça | −35 | sistemático = F-028 extremamente grave | =nível |
| F-113 · PROC | Não escalar risco estrutural, elétrico, gás ou incêndio detectado (D10) | Grave | 58; SST; RIT; SLA | OT/CP sem ocorrência, CAM, TEST | −40 | extremamente grave c/ dano evitável | =nível |
| F-114 · ATIV | Perder ferramenta ou não fazer inventário/entrega de ferramenta (D9/D10) | Média | 58; RIT; SLA | INV, MIN relevo, CAM | −10 | sem desconto automático; grave se ferramenta crítica | =nível |
| F-115 · TARE | Instalar peça incompatível sabendo ou sem testar/entregar com aceite (D5) | Grave | 58; RIT; SLA | OT, FOTO, aceite segregado, retrabalho | −25 | não testar isolado = média −10 | =nível |
| F-116 · SEG | Desligar sistema de incêndio/ascensor/bomba sem aviso/autorização (D7/D10) | Grave | SST; RCI; SLA; 675 | IoT log, CAM, MIN, OT | −40 | extremamente grave se emergência ou ocultação | =nível |
| F-117 · INTEG | Ocultar dano causado ou achado grave em OT (D11) | Grave | 58 boa-fé; RIT; SLA | OT vs. FOTO/CAM, reinspeção | −30 | extremamente grave se encobriu risco/ilícito | =nível |

## 10. Jardinería (JAR) e piscina/salvavidas (PIS)

| ID · família | Falta (dimensão) | Nível | Base provável | Evidência típica | Pts | Consequência extra | Reinc./prescr. |
|---|---|---|---|---|---:|---|---|
| F-118 · TARE | Não podar, regar ou manter rota de áreas verdes (JAR · D3/D5) | Média | RIT; SLA | CP JAR, FOTO amostral | −10 | ponto isolado = leve −2 | =nível |
| F-119 · ATIV | Podar/remover árvore sem permissão ou danificar árvore protegida (JAR · D9) | Grave | AMB municipal; 675; SLA | FOTO antes/depois, DOC permissão, TEST | −30 | GLO; multa ambiental é da copropiedad/empresa conforme contrato | =nível |
| F-120 · SEG | Aplicar pesticida sem EPP, aviso ou isolamento da área (JAR · D7) | Grave | SST; AMB; SLA | FOTO, INV químico, TEST, CP | −35 | SEG! extremamente grave perto de piscina/criança | =nível |
| F-121 · TARE | Deixar resíduo de poda bloqueando via/saída ou área comum (JAR · D5/D7) | Média | RIT; SLA; SST | FOTO, CP, PQRS | −10 | grave se bloqueou emergência | =nível |
| F-122 · ATIV | Danificar irrigação ou deixar riego vazando sem reportar (JAR · D9) | Média | 58; RIT; SLA | IoT consumo, FOTO, OT | −12 | grave se dano/vazamento grande | =nível |
| F-123 · SEG | Usar roçadeira/motosserra sem proteção ou capacitação (JAR · D7) | Grave | SST; RIT; SLA | FOTO, TEST, DOC capacitação | −30 | SEG! parar máquina | =nível |
| F-124 · ATIV | Plantar, remover ou alterar paisagismo sem autorização (JAR · D5) | Média | 675; RIT; SLA | FOTO, DOC plano, TEST | −10 | =nível | =nível |
| F-125 · PROC | Não reportar árvore/ramo com risco de queda (JAR · D10) | Grave | 58; SST; SLA | CP sem ocorrência, FOTO, OT posterior | −30 | extremamente grave c/ queda/dano evitável | =nível |
| F-126 · SEG | Queimar resíduo ou aplicar químico com chuva/contaminando piscina/água (JAR · D7) | Grave | AMB; SST; SLA | FOTO, CAM, TEST, medição piscina | −35 | SEG! GLO | =nível |
| F-127 · ATIV | Desviar planta, insumo ou ferramenta de jardim (JAR · D9) | Grave | 60-1; RIT; SLA | INV, CAM, TEST | −25 | sistemático/venda = F-028 | =nível |
| F-128 · PRES | Abandonar posto de salvavidas com banhistas na piscina (PIS · D2/D7) | Extremamente grave | 1209; 62-6; SLA; RIT | CAM, CP PIS, TEST, ESC | −70 | SEG! fechar piscina JC SUB | =nível |
| F-129 · PROC | Não medir/registrar cloro, pH e parâmetros da água (PIS · D11) | Média | 1209; SLA; RIT | CP PIS, registro medição, IoT se houver | −12 | grave se piscina aberta sem medição do dia | =nível |
| F-130 · INTEG | Falsificar medição da água ou registro de piscina (PIS · D11) | Extremamente grave | 1209; 62-5/62-6; SLA | Medição contraprova, hash foto, AUD | −60 | SEG! fechar se fora de parâmetro JC SUB | =nível |
| F-131 · SEG | Permitir uso com água fora de parâmetro ou não fechar piscina insegura (PIS · D7) | Grave | 1209 (multa 50–1.000 SMLMV/fechamento); SLA | Medição, CAM, MIN, TEST | −40 | extremamente grave c/ doença/lesão ou ordem de fechamento descumprida | =nível |
| F-132 · TARE | Não manter filtro/casa de máquinas ou deixar equipamento sem funcionar (PIS · D4/D5) | Média | 1209; SLA; plano M11 | CP PIS/MAN, OT, IoT | −12 | grave se afetou parâmetro/segurança | =nível |
| F-133 · PRES | Dormir em posto de salvavidas (PIS · D2/D7) | Extremamente grave | 1209; 62-6; SLA | CAM, TEST, CP lacuna | −60 | SEG! JC SUB | =nível |
| F-134 · SEG | Permitir criança sem adulto ou conduta perigosa sem intervir (PIS · D7/D8) | Média | 1209; manual piscina; SLA | CAM, TEST, MIN | −15 | grave se risco imediato/lesão | =nível |
| F-135 · SEG | Não verificar/deixar indisponível equipamento de resgate (PIS · D7) | Média | 1209; SST; SLA | CP PIS, FOTO, inspeção | −15 | grave se piscina aberta sem resgate | =nível |
| F-136 · SEG | Armazenar/misturar químico de piscina de forma insegura (PIS · D7) | Grave | SST; 1209; SLA | FOTO, INV, CP casa máquinas | −35 | SEG! extremamente grave c/ gás/lesão | =nível |
| F-137 · PROC | Não registrar/escalar incidente, quase-afogamento ou lesão (PIS · D10/D11) | Grave | 1209; SST; SLA; RIT | CAM, MIN lacuna, TEST, PQRS | −35 | extremamente grave se ocultou lesão grave | =nível |
| F-138 · SEG | Deixar portão da piscina aberto/fora do horário sem controle (PIS · D7) | Grave | 1209; 675 manual; SLA | CAM, IoT porta, CP | −30 | extremamente grave c/ criança/acidente | =nível |
| F-139 · SEG | Operar piscina sem salvavidas/certificação exigida sabendo (PIS · D7) | Grave | 1209; SLA; RIT | DOC certificação, ESC, AUD alocação | 0† | CRED fechar/suspender alocação; falta principal de quem escala/empresa | gate, sem ponto se só vencimento |

## 11. Administração (ADM — admin PH, auxiliar, contador alocado, SAC)

Administração pontua por prazo/documento/dinheiro (D4/D5/D9/D10/D11), não por
presença de posto. Admin PH é representante legal (Ley 675 art. 51): falta
dele pode ser da pessoa, da administradora-empresa (regime B) ou de ambos —
um fato, um débito por sujeito, sem duplicar no mesmo ledger.

| ID · família | Falta (dimensão) | Nível | Base provável | Evidência típica | Pts | Consequência extra | Reinc./prescr. |
|---|---|---|---|---|---:|---|---|
| F-140 · PROC | Não responder PQRS/solicitação no prazo sem justificativa (D4/D8) | Média | 675; SLA administradora; RIT | PQRS M5 prazo, AUD | −10 | atraso isolado menor = leve −5 | =nível |
| F-141 · PROC | Não convocar assembleia/consejo ou não lavrar/entregar ata no prazo legal (D11) | Grave | 675; regulamento PH; SLA | DOC convocação/ata, AUD | −30 | =nível; consequência de governo é da assembleia | =nível |
| F-142 · FIN | Não pagar serviço/imposto/obrigação causando multa, corte ou mora (D4/D9) | Grave | 675; SLA; RIT; DIAN se tributo | FIN CxP, DOC multa, AUD aprovação | −35 | extremamente grave se ocultou ou repetiu | =nível |
| F-143 · FIN | Erro contábil/financeiro por negligência (lançamento, cartera, conciliação) (D5/D11) | Média | RIT; SLA; Ley 43 se contador ⚠ | FIN, DOC contábil, revisor fiscal | −15 | grave se dano/multa; falsificar = F-144 | =nível |
| F-144 · INTEG | Falsificar contabilidade, relatório, ata ou documento (D11) | Extremamente grave | 62-5; PEN falsedad; 675; SLA | DOC versões, AUD, FIN, revisor | −80 | SEG! CRED JC PEN! | =nível |
| F-145 · FIN | Desviar/apropriar dinheiro da copropiedad ou usar conta p/ fim pessoal (D9) | Extremamente grave | 62-5; PEN abuso confianza/hurto; 675 | FIN banco/CxP, AUD, DOC | −80 | SEG! CRED JC PEN! restituição | =nível |
| F-146 · FIN | Pagar sem suporte, sem aprovação ou sem match OC×recebimento×fatura (D9/D11) | Grave | 675; SLA; controle interno | FIN match 3 vias, AUD aprovação | −35 | extremamente grave se conluio/benefício | =nível |
| F-147 · FIN | Contratar fornecedor em conflito, sem licitação/cotação exigida ou fatiando umbral (D9) | Grave | 675; SLA; marketplace M43 | DOC licitação, AUD, FIN, declaração conflito | −35 | extremamente grave c/ propina (F-030) | =nível |
| F-148 · FIN | Não manter póliza, certificação ou licença do conjunto vigente (D4/D7) | Grave | 675 arts. 15/50; SLA; M44 | DOC vencimento, alertas 60/30/15/7 | −35 | extremamente grave se sinistro sem cobertura por omissão conhecida | =nível |
| F-149 · FIN | Executar obra/gasto fora do orçamento ou sem aprovação do consejo/assembleia (D9) | Grave | 675; regulamento; SLA | DOC aprovação, FIN, OT/obra | −35 | =nível | =nível |
| F-150 · PROC | Não entregar documentos, rendição de contas ou informação ao consejo/revisor (D11/D10) | Grave | 675; SLA; RIT | DOC solicitação, AUD, ata consejo | −30 | atraso menor = média −12 | =nível |
| F-151 · INTEG | Favorecer unidade: exonerar multa/cartera, liberar acesso/obra sem autoridade (D9/D8) | Grave | 675; regulamento; RIT; SLA | AUD alteração cartera, DOC, FIN | −35 | extremamente grave c/ benefício/propina | =nível |
| F-152 · TRATO | Retaliar residente reclamante ou negar documento/serviço por represália (D8) | Grave | 675; 1010 analogia; 1581; SLA | PQRS série, AUD, mensagens | −35 | extremamente grave se persistente | =nível |
| F-153 · PROC | Não escalar ao consejo risco legal, financeiro, estrutural ou de segurança conhecido (D10) | Grave | 675 art. 51; SLA; RIT | DOC/ata lacuna, AUD, TEST | −40 | extremamente grave c/ dano consumado | =nível |
| F-154 · PROC | Não supervisionar fornecedor ou aceitar serviço não prestado p/ pagamento (D5/D9) | Grave | SLA; 675; controle interno | CP/OT cumprimento, FIN aceite, AUD | −35 | extremamente grave se conluio | =nível |
| F-155 · FIN | Glosar/descontar indevidamente ou abaixo da tarifa mínima de vigilância (D9) | Grave | DL356 tarifa mínima; SLA; 675 | FIN glosa, contrato, tarifa vigente | −35 | corrigir glosa; nunca descontar do trabalhador | =nível |
| F-156 · FIN | Contratar/manter vigilância sem licença vigente (D7/D9) | Grave | DL356 arts. 3/91 (multa 20–40 SMLMV); SLA | DOC licença, contrato, AUD | −40 | SEG! regularizar/trocar empresa; extremamente grave se sabia e ocultou | =nível |
| F-157 · LIDER | Dar ordem disciplinar direta a terceirizado (coadministração) (D10) | Média | 34/35 CST; SLA; desenho anti-coadministração | Mensagens, MIN, AUD fluxo | −12 | grave se repetido/após capacitação; cobra-se serviço à empresa | =nível |
| F-158 · DADO | Não manter confidencialidade de consejo, cartera ou dado de residente (D11) | Grave | 1581; 58 sigilo; SLA | AUD, mensagens, TEST | −35 | venda/base = F-035 extremamente grave | =nível |
| F-159 · PROC | Não atualizar cadastro, RIT, SG-SST ou documento obrigatório do empregador (D11/D7) | Grave | RIT arts. 104–120; SST; 115 | DOC versões, AUD, inspeção | −30 | sem RIT mapeado, sanção de terceiro cai (art. 114) | =nível |
| F-160 · TARE | Atraso reiterado de relatório/rendição mensal (D4) | Leve | SLA; RIT | AUD entrega, DOC | −5 | média se reincidente ou bloqueou decisão | =nível |
| F-161 · TRATO | Trato discriminatório ou negar atendimento/documento sem base (D8) | Grave | 675; 1581; RIT; SLA | PQRS corroborada, AUD, TEST | −30 | =nível | teto fonte residente |

## 12. Faltas de processo e omissão (PROC — o que não se fez)

Omissão é falta quando havia dever, oportunidade, insumo e canal — sem isso é
falha de gestão/sistema (§4), não da pessoa. É aqui que check-points,
manutenção e marketplace viram evidência: ocorrência não registrada, OT não
aberta, alerta ignorado e evidência não preservada quebram a cadeia inteira.

| ID · família | Falta (tipos · dimensão) | Nível | Base provável | Evidência típica | Pts | Consequência extra | Reinc./prescr. |
|---|---|---|---|---|---:|---|---|
| F-162 · PROC | Não registrar ocorrência relevante vista (TODOS · D11/D10) | Média | 58; RIT; SLA; DL356 se VIG | CAM/CP vs. MIN lacuna, TEST | −12 | grave se ocorrência de segurança | =nível |
| F-163 · PROC | Registrar ocorrência incompleta ou tardia sem motivo (TODOS · D11) | Leve | RIT; SLA | MIN/AUD timestamps | −5 | média se prejudicou reação/apuração | =nível |
| F-164 · PROC | Não escalar emergência (incêndio, invasão, lesão, vazamento grave) (TODOS · D10) | Grave | 58; SST; RIT; SLA | CAM, IoT, MIN lacuna, TEST | −35 | extremamente grave c/ dano/morte evitável | =nível |
| F-165 · PROC | Escalar tarde ou pelo canal errado atrasando reação (TODOS · D10) | Média | RIT; SLA; protocolo emergência | AUD alerta M74, MIN, TEST | −12 | grave se atraso causou dano | =nível |
| F-166 · PROC | Não preservar evidência (foto, vídeo, objeto, registro) do fato (TODOS/LID · D11) | Grave | 58 boa-fé; 115 traslado provas; SLA | AUD, CAM retenção, DOC cadeia custódia | −30 | apagar de propósito = F-043 extremamente grave | =nível |
| F-167 · PROC | Relevo de turno ausente ou sem informar risco/ocorrência aberta (VIG/POR/PIS/MAN · D10) | Média | RIT; SLA; DL356 minuta se VIG | MIN relevo, CP, TEST par de turno | −10 | grave se ocultou risco (F-117 analogia) | =nível |
| F-168 · PROC | Não abrir OT/PQRS a partir de achado de ronda/inspeção (VIG/ASE/MAN/LID · D10) | Média | RIT; SLA; M11/M21 | CP ocorrência sem OT, AUD | −10 | grave se risco de segurança | =nível |
| F-169 · INTEG | Fechar PQRS/OT sem resolver ou com fechamento falso (ADM/MAN/LID · D5/D11) | Grave | 58 boa-fé; SLA; RIT | PQRS/OT reabertura, FOTO, AUD | −30 | extremamente grave se sistemático | =nível |
| F-170 · PROC | Não acompanhar OT, preventiva ou SLA vencido da sua alçada (LID/ADM · D4/D10) | Média | SLA; RIT; M11/M24 | OT vencida, fila L1, AUD | −12 | grave se item legal/segurança | =nível |
| F-171 · PROC | Não reportar acidente, quase-acidente ou perigo SG-SST (TODOS · D7/D11) | Média | SST; RIT; SLA | CAM, TEST, registro SST lacuna | −12 | grave se lesão ocultada; reporte grave SST 2 dias hábeis ⚠ via empregador | =nível |
| F-172 · PROC | Ignorar alerta do sistema repetidamente (ponto não visitado, alarme, vencimento) (LID/ADM/VIG · D10) | Grave | SLA; RIT; DL356 se VIG | AUD alerta M74, CP, MIN | −30 | alerta isolado perdido = média −10 | =nível |
| F-173 · PROC | Não entregar relatório/minuta de turno exigido (VIG/POR/LID · D11) | Média | DL356 minuta; RIT; SLA | MIN lacuna, AUD | −10 | =nível | =nível |
| F-174 · PROC | Não comunicar ausência/atraso previsto quando podia avisar (TODOS · D10/D1) | Leve | RIT; SLA | ESC, mensagens, MIN | −5 | soma-se ao fato principal? Não: é o mesmo fato de F-001..F-003, um débito só | =nível |

## 13. Faltas do líder / supervisor (LID)

Líder é avaliador e avaliado: o score dele inclui a qualidade da avaliação que
faz. Falta do líder que retira oportunidade/insumo do subordinado **anula** o
débito do subordinado pelo mesmo fato e debita no líder/empresa.

| ID · família | Falta (dimensão) | Nível | Base provável | Evidência típica | Pts | Consequência extra | Reinc./prescr. |
|---|---|---|---|---|---:|---|---|
| F-175 · LIDER | Não supervisionar ronda/equipe conforme plano (D3/D10) | Média | RIT; SLA; DL356 se supervisão VIG | CP supervisão, AUD, TEST | −12 | grave se posto crítico sem supervisão reiterada | =nível |
| F-176 · LIDER | Aprovar checklist/OT/ronda sem verificar (D5/D11) | Grave | 58; RIT; SLA | AUD aprovação, CP/FOTO, reinspeção | −30 | extremamente grave se aprovou fraude sabendo | =nível |
| F-177 · INTEG | Falsificar supervisão, visita ou inspeção (D11) | Extremamente grave | 62-5/62-6; RIT; SLA | CP, CAM, AUD, hash foto | −60 | SEG! JC SUB | =nível |
| F-178 · LIDER | Escalar insuficiente ou deixar posto descoberto sem plano de cobertura (D10/D2) | Grave | SLA; RIT; DL356 cobertura VIG | ESC, CP lacuna, MIN | −35 | GLO empresa; subordinado não debita | =nível |
| F-179 · SEG | Ordenar tarefa insegura ou ilegal (D7) | Extremamente grave | SST; 62-6; RIT; PEN se dano | Mensagens, OT, TEST | −70 | SEG! JC; recusa do subordinado é protegida | =nível |
| F-180 · INTEG | Ordenar falsificação de ronda, OT, medição ou registro (D11) | Extremamente grave | 62-5/62-6; RIT; SLA | Mensagens, AUD, TEST, CP | −70 | SEG! JC SUB; subordinado coagido atenua/exclui | =nível |
| F-181 · TRATO | Perseguição, avaliação enviesada ou meta impossível contra subordinado (D8) | Grave | 1010; 115 princípios; RIT | AUD eventos série, coorte supervisores, TEST | −35 | extremamente grave se acoso persistente; eventos dele rebaixados a pendente | caducidade acoso 3 anos |
| F-182 · INTEG | Ocultar falta grave de subordinado ou não escalar p/ processo (D11/D10) | Grave | 58; RIT; SLA | MIN/AUD lacuna, CAM, TEST | −35 | extremamente grave se encobriu ilícito | =nível |
| F-183 · LIDER | Sancionar, advertir formalmente ou descontar sem devido processo/RIT (D11) | Grave | 115; 111–114; 1010 | DOC sanção, AUD, TEST | −40 | anular sanção e corrigir extrato; extremamente grave se desconto salarial | =nível |
| F-184 · DADO | Expor score, faixa, falta ou ranking de subordinado publicamente (D8/D11) | Grave | 1581; 1010; 115 bom nome | Mensagens grupo, tela, TEST | −35 | retirar exposição e corrigir a quem viu | =nível |
| F-185 · TRATO | Atribuir escala/tarefa discriminatória ou retaliatória (D8/D2) | Grave | 1010; RIT; SLA | ESC série, mensagens, TEST | −35 | extremamente grave se retaliação a denúncia (F-045) | caducidade acoso 3 anos |
| F-186 · LIDER | Não investigar/escalar queixa de assédio ou discriminação (D8/D10) | Grave | 1010; Ley 2365; Comité Convivencia | DOC queixa, AUD, TEST | −40 | extremamente grave se vítima continuou exposta | caducidade acoso 3 anos |
| F-187 · LIDER | Não entregar plano de melhoria com recursos/capacitação prometidos (D12/D10) | Grave | 115 proporcionalidade; desenho pontuação; RIT | DOC plano, AUD, TEST | −30 | plano inválido p/ consequência adversa até cumprir | =nível |
| F-188 · SEG | Não prover EPP, insumo, ferramenta ou capacitação exigida (D7/D9) | Grave | SST; SLA; RIT | INV, DOC entrega EPP, TEST | −35 | débito do subordinado pelo mesmo fato = 0 | =nível |
| F-189 · LIDER | Escala/jornada ilegal, hora extra não pactuada imposta ou descanso negado (D2) | Grave | CST jornada; RIT; SLA; DL356 tarifa/recargos | ESC série, FIN folha via empregador | −35 | corrigir escala; glosa nunca abaixo da tarifa | =nível |
| F-190 · INTEG | Favoritismo/conflito em escala, avaliação ou distribuição de tarefa (D8/D12) | Média | RIT; SLA; 1010 se persistente | ESC/AUD série, TEST | −15 | grave se benefício econômico/discriminação | =nível |
| F-191 · INTEG | Manipular score: apagar positivo, evento retroativo em massa, inflar denominador (D11) | Extremamente grave | 115; 1581; RIT; SLA | AUD hash-chain, série eventos | −70 | SEG! CRED JC; recalcular extratos afetados | =nível |
| F-192 · LIDER | Conluio de avaliação (validar sempre o mesmo par, elogio/queixa combinados) (D11/D12) | Grave | RIT; SLA; desenho anti-gaming | AUD grafo validação, série | −30 | quarentena de avaliações; amostragem externa | =nível |
| F-193 · LIDER | Ignorar fuero check bloqueado ou decidir adverso sem atestado do empregador (D11) | Grave | Fuero/estabilidade reforçada; 115; RIT | AUD fuero_check, DOC decisão | −40 | congelar fluxo adverso; motivo do fuero nunca na plataforma | =nível |
| F-194 · LIDER | Coadministrar terceirizado: ordem diária, disciplina ou substituição de pessoa determinada (D10) | Média | 34/35 CST; SLA | Mensagens, MIN, AUD fluxo | −15 | grave se repetido; risco trabalhista do cliente | =nível |

## 14. Fornecedor-empresa e autônomo classe C (FOR — regime B, sem 1000 de pessoa)

Aqui o sujeito é a empresa/profissional contratado (marketplace M24/M43):
consequência é contratual (glosa com contraditório 48h e teto, suspensão de
novos contratos, rescisão, licitação futura), nunca sanção ao empregado dela
pelo cliente. Pontos = 0† no ledger pessoal; o fato alimenta o
`VendorScorecard`/SLA. Se a pessoa alocada é recorrente, a falta pessoal dela
é a linha correspondente das §§5–13 no ledger da empregadora — um fato, um
débito por sujeito.

| ID · família | Falta (dimensão B) | Nível | Base provável | Evidência típica | Pts | Consequência extra | Reinc./prescr. |
|---|---|---|---|---|---:|---|---|
| F-195 · PRES | Não cobrir posto/turno contratado ou cobertura parcial (SLA cobertura) | Grave | SLA; DL356 se VIG | ESC, CP, MIN | 0† | GLO SUB; extremamente grave se posto de segurança descoberto | =nível |
| F-196 · SEG | Enviar pessoal sem credencial, licença ou certificação exigida (gate legal) | Extremamente grave | DL356; 1209; SLA marketplace gate duro | DOC credencial/licença, AUD alocação | 0† | SEG! CRED retirar de função GLO RES avaliar | =nível |
| F-197 · INTEG | Falsificar PILA, certificado, licença ou documento de habilitação | Extremamente grave | SLA; PEN falsedad; DL356 se VIG | DOC verificação, PILA, entidade emissora | 0† | SEG! GLO RES PEN! suspender novos contratos | =nível |
| F-198 · FIN | Faturar serviço/insumo não prestado ou quantidade maior (match 3 vias) | Extremamente grave | SLA; DIAN fatura; PEN se fraude | FIN OC×recebimento×CUFE, CP/OT | 0† | GLO RES PEN! não pagar divergência | =nível |
| F-199 · FIN | Subcontratar sem autorização ou trocar equipe/escopo sem aviso | Grave | SLA; 34 CST solidariedade | DOC contrato, ESC, TEST | 0† | GLO; regularizar ou RES | =nível |
| F-200 · FIN | Não pagar salário, prestação ou seguridade da equipe alocada | Grave | 34 CST solidariedade; SLA; PILA condição CxP | PILA, DOC folha via empresa, queixa equipe | 0† | reter liberação CxP conforme contrato ⚠; extremamente grave se reiterado | =nível |
| F-201 · TARE | Autônomo/profissional não entregar no prazo ou abandonar encargo | Média | SLA/contrato prestação; RIT não se aplica | DOC prazo, AUD, TEST | 0† | GLO contratual; grave se abandono c/ dano | =nível |
| F-202 · INTEG | Propina, conflito oculto ou colusão em cotação/licitação | Extremamente grave | SLA; M43 licitação selada; PEN corrupción privada ⚠ | AUD ofertas, mensagens, FIN | 0† | RES PEN! excluir de licitação conforme contrato | =nível |
| F-203 · DADO | Vazar/usar dado de residente ou do conjunto fora do contrato | Extremamente grave | 1581; SLA; PEN datos | AUD acesso/exportação, TEST | 0† | SEG! CRED RES notificar responsável | =nível |
| F-204 · TARE | Entregar insumo divergente, vencido ou sem qualidade contratada | Média | SLA; marketplace catálogo; AMB se químico | Recebimento QR/foto, INV, DOC lote | 0† | GLO/devolução; grave se risco saúde/segurança | =nível |

## 15. Matriz falta × vínculo — quem sanciona, quem só reporta

Regra-mãe: **sanciona o empregador; quem não emprega reporta fato e cobra
serviço.** Administradora gerindo o conjunto age como preposta da copropiedad
para o direto, e como empregadora para a equipe dela — nunca como empregadora
do terceirizado. Consejo recebe agregado por serviço (k≥5), nunca nome/score
de operacional; residente é insumo amostral, nunca avaliador disciplinar.

|  | Direto da copropiedad | Da administradora (alocado) | Terceirizado (empresa) | Autônomo / empresa classe C |
|---|---|---|---|---|
| Empregador/contratante | Copropiedad (admin PH preposto) | Administradora | Empresa fornecedora | Copropiedad/administradora por contrato |
| Quem sanciona a pessoa | Copropiedad, art. 115 + RIT dela | Só a administradora, art. 115 + RIT dela | Só a empresa, art. 115 + RIT dela | Ninguém: consequência é contratual |
| Quem reporta fato | Líder, admin, sistema, residente (insumo) | Admin/consejo reportam serviço à administradora | Admin/líder do conjunto reportam fato/serviço à empresa | Admin/consejo reportam descumprimento contratual |
| Onde pousa o ponto | Ledger da pessoa, visível a ela e à gestão | Ledger da pessoa, visível a ela e à administradora; consejo vê agregado | Ledger visível à empresa empregadora; cliente vê agregado SLA do posto/serviço | Score B do contrato; sem 1000 |
| Advertência/suspensão/multa | Copropiedad, dentro RIT arts. 111–114 | Administradora idem | Empresa idem; cliente não adverte nem suspende | Não se aplica; multa/glosa só cláusula contratual |
| Terminación con justa causa | Copropiedad, art. 62 + fuero check | Administradora idem | Empresa idem; cliente pede correção/substituição **do serviço** | Rescisão do contrato conforme cláusula |
| Glosa | Não (é folha própria; desconto só art. 113) | Contra administradora-empresa se SLA prever | Contra a empresa, teto contratual, contraditório 48h, sem furar tarifa mínima VIG | Contra o contratado, teto contratual |
| Medida imediata de segurança | Admin/líder retira do posto, recolhe chave/arma, revoga acesso; empregador decide o resto | Idem no local; comunica administradora no ato | Idem no local (proteger pessoas/bens) + comunica empresa no ato; empresa decide pessoa/prazo | Revogar acesso/credencial de portería; suspender encargo conforme contrato |
| Risco se errar | Desconto/sanção automática ilegal | Subordinação aparente cria vínculo c/ copropiedad | Coadministração/intermediación (arts. 34/35), solidariedade | Pontuar resultado de terceiro; disfarçar vínculo laboral |

### Por nível × vínculo (ação máxima de cada lado)

| Nível | Direto | Administradora | Terceirizado | Autônomo/empresa |
|---|---|---|---|---|
| Leve | Alerta + conversa do líder; ponto no ledger | Alerta à pessoa via administradora; admin reporta fato | Fato à empresa + agregado SLA; empresa conversa | Registro no score B; correção do serviço |
| Média | Conversa formal/plano; advertência escrita se reincidente (art. 115) | Administradora decide; consejo cobra serviço | Pedido de correção à empresa; glosa agregada se SLA; empresa decide advertência | Glosa/notificação contratual; plano de correção |
| Grave | Processo art. 115 da copropiedad; suspensão RIT possível | Processo da administradora; cliente recebe dossiê de serviço | Dossiê de fatos à empresa + pedido de correção c/ prazo; processo é da empresa; glosa no teto | Processo contratual c/ contraditório; glosa/suspensão de novos encargos |
| Extremamente grave | Segurança imediata + processo imediato; candidata a justa causa | Segurança imediata no local + processo imediato da administradora | Segurança imediata no local + **pedido imediato de correção/substituição do serviço**; empresa decide pessoa; glosa/rescisão conforme contrato | Segurança imediata (revogar acesso) + rescisão/suspensão contratual; denúncia se ilícito |

Texto-modelo do pedido ao terceirizado (anti-coadministração, da pontuação
§8.3): solicitar **correção do serviço** no posto, com dossiê de fatos e
cláusula SLA; a empresa, como empregadora, define as medidas de pessoal e
informa plano/prazo; **não** solicitar desligamento de pessoa determinada,
não indicar substituto pelo nome, não fixar data de saída da pessoa.

## 16. Spec de seed (p/ Frente 3 / M52)

Cada linha vira um registro versionado de catálogo, nunca texto livre solto:

```
fault_code F-### · family · level_base (leve|media|grave|extremamente_grave)
types_applicable[] · dimension D1..D12 · points_base (inteiro; 0 = gate/processo)
legal_anchor[] · evidence_min[] · immediate_safety_allowed bool
consequence_extra[] · recidivism_family = family · decay_half_life_days
rit_mapping_required = true · sla_mapping_required (terceirizado/fornecedor)
display_es_co (nome curto) · description_es_co · version · effective_from
```

- **Gate de mapeamento:** falta sem artigo do RIT do empregador (ou cláusula
  SLA) mapeado nasce `informativo`: registra, conversa, **não sanciona nem
  debita como antecedente**. Mapeamento é por empregador/contrato, não global.
- **Evidência mínima:** leve = 1 fonte com denominador válido; média = 1 fonte
  + justificativa, corroboração se houver dano a terceiro; grave/
  extremamente grave = ≥2 fontes independentes ou prova documental inequívoca
  revisada por humano + preservação de evidência + traslado ao trabalhador.
  Sensor, residente ou supervisor sozinho nunca confirma grave/extremamente
  grave (tetos por fonte, §1).
- **Estados:** `registrado → pendente_justificativa|pendente_processo →
  confirmado|excluido|capped`, com `fact_id` único (constraint anti-duplo
  débito), nível base × nível efetivo (reincidência/agravante com motivo),
  datas do fato/conhecimento/decisão, `fuero_check` sem motivo, e correção
  retroativa por lançamento contrário (ledger append-only).
- **Catálogo versionado com vigência futura:** mudar nível/ponto de falta não
  reescreve fato passado nem vale retroativamente; seed es-CO com os 204
  códigos, famílias e displays; teste de aceite: nenhum código sem família,
  nível fora dos 4, ponto fora da faixa do nível (exceto 0† gate) ou tipo
  aplicável vazio.
- **Fronteiras herdadas:** papel `vigilancia` e `supervisor_seguridad`
  persistível são pré-requisito (hoje lacuna); conserje não pontua função de
  vigilância licenciada; check-point é indício com justificativa em 48h;
  Baileys (D6) só alerta operacional, nunca notificação disciplinar formal.

## 17. Números crus

Contagem conferida por script sobre as linhas `F-###` do arquivo (IDs
sequenciais F-001..F-204, nenhum ponto fora da faixa do nível):

```
Faltas catalogadas                 204
Por nível (Julio, 4 níveis)        extremamente grave 46 · grave 95 · média 52 · leve 11
Por tipo/seção                     transversais 52 · vigilância 18 · portería 16 · aseo 14
                                   manutenção 17 · jardinería 10 · piscina 12
                                   administração 22 · processo/omissão 13 · líder 20
                                   fornecedor/autônomo (regime B) 10
Por família (reincidência)         SEG 45 · INTEG 33 · PROC 28 · TARE 21 · ATIV 15
                                   PRES 14 · TRATO 12 · FIN 12 · LIDER 11 · DADO 10 · ROND 3
Pontos por fato confirmado         leve −1..−5 · média −6..−15 · grave −16..−40
                                   extremamente grave −41..−80 · gate/processo 0† em 13 linhas
Base / teto / faixas               1000 / 1050 · Excelente ≥1020 · Esperado 980–1019
                                   Atenção 930–979 · Risco 850–929 · Crítico <850
Pior fato único de 1000            leve 995 · média 985 · grave 960 · extremamente grave 920
Tetos                              dia −30 (−80 grave/extr. grave) · semana −60 (−120 extr. grave)
                                   fonte residente −20/90d · supervisor único −40/90d · sensor −20/90d
Meia-vida do ponto                 leve 30d · média 45d · grave 90d · extremamente grave 180d
Reincidência sobe 1 nível          3 leves/90d→média · 2 médias/90d→grave
                                   1 grave firme/180d→extremamente grave (procedimento)
Processo                           grave e extremamente grave sempre abrem art. 115
                                   extremamente grave: segurança imediata + abertura ≤24–48h
                                   defesa ≥5 dias em qualquer sanção formal
Matriz vínculo                     4 vínculos (direto · administradora · terceirizado ·
                                   autônomo/empresa) × 4 níveis; sanciona só o empregador
Não é falta (§4)                   12 grupos protegidos/excluídos, 0 pontos
Automação punitiva                 0 · sanção fora do RIT/SLA mapeado 0 · dupla punição 0
```

Leitura da distribuição: o catálogo é largo nas graves porque tipifica o
risco (segurança, integridade, dinheiro, dado); na operação real, a
*frequência* esperada é inversa — leves e médias do dia a dia (atraso, ponto
de ronda, rota, registro) devem dominar os eventos, e extremamente grave ser
rara. Se o piloto mostrar o contrário, o problema é classificação/escala, não
a equipe.

## 18. Fontes e lastro

Contexto interno (não repetir aqui o que já está provado lá): pontuação
`../pontuacao/02-justica-processo-legal.md` (CST art. 115 Ley 2466/2025,
RIT arts. 104–120, art. 62-9, fuero, Ley 1581, terceirização, DL 356/1994,
Ley 1010, faixas/tetos/decaimento), `01-brainstorm-dimensoes.md` (56 tipos, 4
regimes, D1–D12, vínculo muda consequência), check-points (95 tipos de ponto,
anti-fraude proporcional, nenhuma sanção automática), manutenção preventiva
(OT, aplazado, certificações, Ley 1209 piscina), marketplace (64 categorias,
gate legal, match de 3 vias, SLA/glosa), Frente 1 `01-analise-legal.md`
(escala de 4 níveis mapeada à lei, arts. 58/60/62, inmediatez/prescrição,
medida imediata × sanção) e Frente 3 `03-procedimentos-spec.md` (vias A/B/C,
reincidência, um fato uma linha). ⚠ marcados no texto = confirmar com asesor
colombiano/texto oficial antes de regra dura (corrupción privada, falsedad,
violación de correspondencia, RETIE, Ley 43 contador, exame de embriaguez,
reporte SST, retenção CxP por PILA).

---
**Assinado: C — FDE + System Designer** (times sob a Lume no centro).
Catálogo exaustivo em 4 níveis; implementação, mapeamento RIT/SLA por
empregador e gate jurídico são pré-condição para qualquer consequência.
