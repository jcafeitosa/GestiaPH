# GestiaPH — Contestação de perda de pontos: spec executável (M52, sem módulo novo)

**Assinatura:** Architect C + Database C + Design Patterns C, sob a Lume (centro).
**Data:** 2026-12-12. **Anexo 03** da frente de contestação.
**Base lida e reconciliada:** `../pontuacao/03-spec-simulacao.md`
(6 tabelas/11 contratos/18 rotas, apelação 5d úteis/decisão 10d/silêncio da
gestão = aceita), `../faltas/03-procedimentos-spec.md` (10 tabelas/17
contratos/24 rotas, 4 níveis, art. 115 CST/Ley 2466, impugnação com efeito
suspensivo), relatórios-mestre de pontuação e de faltas/consequências.
**Regras vigentes:** M52 workforce dono do ledger · RLS regra C
`TO gestiaph_app` · audit hash-chain M34 · seed es-CO · B2.9 Onda 2 ·
épicos E-PUN/E-FAL · gate G-FAL · D6 Baileys sem WhatsApp oficial ·
fila de migrations viva, **nenhum slot prometido**.

> **Números crus:** 0 módulo novo · 1 módulo dono (M52) · 4 níveis
> (leve/média/grave/extremamente grave) · 16 estados da contestação ·
> 12 motivos de contestação · **6 tabelas novas + 7 estendidas** ·
> **16 contratos Zod · 24 rotas** · 7 tipos de job de prazo · 8 templates de
> notificação · seed es-CO com 5 casos · 4 épicos E-CON, **~9 sem-equipe**
> incrementais sobre E-PUN/E-FAL · 1 fatia de migration na fila viva.

> ⚠️ **Gate G-FAL vale integralmente aqui:** nenhum texto, prazo ou efeito
> desta spec é vendido como juridicamente válido antes de revisão/assinatura
> de advogado trabalhista colombiano e mapeamento do RIT de cada empregador.
> Até lá: modo sombra/rascunho com a advertência dos templates T1–T5 das
> faltas. A plataforma registra, guia, preserva evidência e calcula prazos;
> **quem disciplina é o empregador** — nunca o algoritmo, nunca o cliente
> sobre terceirizado, nunca o consejo sobre pessoa.

---

## 0. Decisão de arquitetura: um agregado, três momentos distintos

Contestação **não** é um sistema paralelo à apelação da pontuação nem à
impugnação das faltas: é o **agregado único** que unifica as duas sobre o
mesmo objeto — o débito de pontos de um fato (`fact_id`) e, quando houver, a
decisão disciplinar do caso (`case_id`). `staff_score_appeals` (E-PUN-3) é
absorvida/migrada para `staff_contestations` (§4.2); as rotas antigas de
apelação viram alias de compatibilidade, sem segunda máquina de estados.

Três momentos que o sistema **nunca confunde** (confundir = vício de processo):

| Momento | Quando | Efeito |
|---|---|---|
| **Justificativa** (via A) / **descargos** (vias B/C) | Antes da confirmação do débito / antes da decisão | Defesa prévia; silêncio ≠ confissão |
| **Contestação** (este anexo) | Depois do débito confirmado (leve/média via A) ou da decisão notificada (média via B, grave, extremamente grave) | Efeito suspensivo (§2.3); estorno se procedente |
| **Impugnação** | Segunda instância da contestação (leve/média via A) ou nome processual da própria contestação contra decisão formal (média B/grave/extr. grave, art. 115) | Instância distinta; encerra a via interna |

Invariantes-mãe (testáveis, §8): **quem decide ≠ quem aplicou** ·
**estorno sem apagar histórico** (ledger append-only com hash) ·
**1 fato = 1 débito = 1 contestação por instância** (*non bis in idem*) ·
**efeito suspensivo** desde a radicação · **0 sanção legal automática**
(§3: sistema detecta/registra/propõe; punição prevista em lei só vigora com
decisão humana assinada do responsável).

Níveis e faixas herdados sem alteração: leve −1..−5 · média −6..−15 ·
grave −16..−40 · extremamente grave −41..−80 (base 1000, teto 1050;
tetos −30/dia e −60/semana, exceção −80/−120 só para grave/extr. grave
confirmado). O nível da contestação é o **nível efetivo final** do fato
(incluída escalada por reincidência), congelado em snapshot na radicação.

---

## 1. Máquina de estados da contestação

### 1.1 Estados (16) e transições

```
borrador ──radicar──▶ radicada ──▶ en_admisibilidad ──┬─▶ admitida_en_estudio
                              ▲                        ├─▶ subsanacion ──corrigir──▶ en_admisibilidad
                              │                        │        └──silencio──▶ inadmitida_archivada
                              │                        └─▶ inadmitida_archivada (motivada)
admitida_en_estudio ──▶ en_traslado_respuesta ──▶ en_prueba_testimonial ──▶ en_audiencia ──▶ decidida
        │                        │                        │                      │              │
        └────────────────────────┴──── (etapas puláveis com registro motivado) ───┘              ▼
decidida ──▶ ventana_impugnacion ──┬─impugnar──▶ impugnada_en_estudio ──▶ decidida (2ª instância) ──▶ firme
                                   └─vence sin impugnar──▶ firme
cualquier estado en estudio ──vence plazo de decisión──▶ aceptada_por_silencio ──▶ firme
firme ──▶ cerrada   (con estorno aplicado, débito cancelado o sin estorno, según resultado)
borrador/radicada/admitida ──desistir──▶ desistida
```

- `resultado` é campo separado do estado: `procedente | procedente_parcial |
  improcedente | improcedente_con_mala_fe | aceptada_por_silencio |
  inadmitida | desistida`. Estado diz onde está; resultado diz como acabou.
- Transição inválida = **409** com estado atual e transições permitidas.
  Nenhuma transição de mérito é feita por job, exceto
  `aceptada_por_silencio` (§6.2) e fechamentos formais (janela vencida →
  `firme`, subsanação vencida → `inadmitida_archivada`).
- `en_prueba_testimonial` e `en_audiencia` são **obrigatórias** quando há
  testemunha admitida ou nível grave/extremamente grave com fato controvertido;
  nos demais casos podem ser puladas com registro motivado do decisor
  ("sin hechos controvertidos; decisión documental").
- Desistência: só do contestante, registrada com PIN/assinatura; não gera
  antecedente nem presume culpa; débito volta a valer como estava.

### 1.2 Por nível: via, instâncias e quem decide

| Nível (via) | Objeto contestado | 1ª instância decide | Impugnação (2ª instância) | Débito durante |
|---|---|---|---|---|
| **Leve** (A, só pontos) | Débito confirmado −1..−5 | Líder **que não aplicou**; se o líder aplicou/é parte, admin PH/RH do empregador | Admin PH/RH do empregador (≠ 1ª instância), 5d úteis p/ impugnar | Suspenso da faixa desde a radicação |
| **Média** (A, só pontos) | Débito −6..−15 | Idem leve | Idem leve | Idem |
| **Média** (B, advertência formal T2 + pontos) | Decisão T2 (advertência + débito único) | A contestação **é** a impugnação do T2: instância distinta de quem advertiu (admin/RH do empregador) | Não há 3ª instância interna; só nulidade (§1.4) | Débito e efeito de antecedente suspensos |
| **Grave** (C, processo art. 115) | Decisão motivada T4 (sanção + débito −16..−40) | Impugnação art. 115: instância distinta do decisor original, do empregador | Idem média B | Sanção não executável; débito `pendente_processo/congelado`, fora do saldo |
| **Extremamente grave** (C + medida de segurança) | Decisão T4 (sanção + débito −41..−80) | Idem grave, com triagem de admissibilidade imediata | Idem média B | Idem grave; **medida de segurança não suspende** (é proteção, não sanção) — segue com revisão ≤72h |

### 1.3 Motivos de contestação (catálogo fechado, 12)

`hecho_no_ocurrio` · `atribucion_erronea` (não era a pessoa/posto) ·
`sin_oportunidad` (sem escala publicada, insumo, EPP ou acesso) ·
`falla_sistema` (QR/NFC, app, energia, conectividade) ·
`justificacion_no_valorada` · `evidencia_insuficiente` ·
`nivel_o_puntos_desproporcionados` · `reincidencia_indebida` (antecedente
não firme/fora da janela/sem mapeamento RIT) · `vicio_procedimiento`
(sem traslado, sem defesa ≥5d, prazo encurtado) ·
`decisor_parcial` (aplicador decidiu, conflito de interesse) ·
`non_bis_in_idem` (segundo débito/processo pelo mesmo fato) ·
`fuero_bloqueado` (atestado `blocked` ignorado — **sem campo de motivo**,
schema rejeita) · mais texto livre obrigatório de fundamentação e
`otro` com descrição. Cada motivo sugere evidência na UI, mas nenhum exige
prova perfeita na radicação: ônus de provar o fato continua de quem aplicou
(presunção de inocência, *in dubio pro disciplinado*).

### 1.4 Firmeza, reabertura e nulidade

- Firme = janela de impugnação vencida sem impugnar, ou impugnação decidida,
  ou aceita por silêncio. Só fato firme conta para reincidência e só débito
  firme entra em faixa/ciclo.
- Recontestação do mesmo débito após firmeza: **barrada** (unique §4.3),
  exceto **nulidade** (decisor = aplicador, sem traslado/defesa, fuero
  bloqueado) ou **prova nova superveniente** que não existia/não era
  acessível — admissibilidade reforçada pelo admin/RH, registrada como
  `instance = nulidad`, sem reabrir o mérito inteiro por padrão.
- Procedente total/parcial corrige retroativamente: saldo, faixa, antecedente
  de reincidência e snapshot de ciclo são recalculados desde a origem e quem
  viu a faixa/antecedente errado é notificado da correção (bom nome).

### 1.5 Má-fé do contestante (estreita, nunca por perder)

Perder a contestação **não** é má-fé. Má-fé exige achado motivado separado,
com contraditório sobre o achado, limitado a: evidência forjada/adulterada,
testemunha sabidamente falsa cooptada, ou recontestação idêntica após
firmeza para protelar execução. Consequência dentro da contestação: nenhuma
— **0 débito extra, 0 multa, 0 antecedente automático** (*non bis in idem*).
Se a conduta estiver tipificada no RIT/contrato, o empregador pode abrir
**fato novo** pelo catálogo de faltas (processo próprio, com defesa); a
contestação só registra o achado e o link. Decisor do achado ≠ aplicador
original, como em todo o anexo.

---

## 2. Efeito suspensivo e estorno

### 2.1 Efeito suspensivo (desde a radicação, não da admissão)

Radicar suspende provisoriamente; inadmissão motivada levanta a suspensão.
Enquanto suspenso: débito fora do saldo confirmado e do cálculo de faixa
(extrato mostra "saldo confirmado" × "en contestación"), ação de faixa
baseada só nesse débito congelada, advertência média B não conta como
antecedente, sanção grave/extr. grave não executável, glosa ligada ao fato
não descontável. **Não suspende:** medida imediata de segurança por risco
atual, preservação de evidência/legal hold, cobertura do posto, nem o
processo de apuração. Suspensão é estado derivado testável
(`suspensive_effect = true` enquanto estado em estudo), não flag manual.

### 2.2 Estorno sem apagar histórico

- Débito já confirmado (leve/média, ou grave executado): procedente total
  gera lançamento novo no ledger `kind = estorno`, `points = −original`
  (positivo), `reversal_of_event_id`, `contestation_id`, `decision_id`;
  parcial gera `kind = ajuste` com a diferença. Original nunca sofre
  UPDATE de pontos/DELETE; seu status vira `reversed|partially_reversed`
  por projeção.
- Débito ainda não aplicado (grave/extr. grave pré-firmeza): procedente
  **cancela o débito pendente** (`excluido`) — não se inventa estorno de
  débito que nunca existiu; extrato mostra fato, decisão e exclusão.
- Hash do lançamento: SHA-256 sobre payload canônico
  `(tenant, staff, fact_id, kind, points, reversal_of, contestation_id,
  decision_id, prev_entry_hash)` + evento na hash-chain M34
  (`contestation.decided`, `ledger.estorno`). Adulterar qualquer campo
  quebra a verificação (§8).
- Período mensal já fechado: estorno entra no período corrente com
  referência retroativa; snapshot do ciclo M52 é corrigido por adendo
  versionado, nunca reescrito em silêncio. Saldo é sempre reconstruível
  do ledger (job diário de conferência saldo × ledger, herdado E-PUN-1).

---

## 3. Avaliação do responsável: quando a punição prevista em lei exige decisão humana

Regra-mãe (pergunta do Julio, 2026-12-12 13:47): **o sistema detecta,
registra, classifica provisoriamente e propõe; punição prevista em lei
nunca é automática.** Nenhuma sanção legal — advertência formal, suspensão,
multa, terminación, glosa — muda para `vigente` sem decisão humana assinada
do responsável competente pelo vínculo. Sensor/QR/câmera/PQRS/score geram
indício e tarefa de revisão, jamais sanção.

### 3.1 Em que casos/níveis a avaliação do responsável é exigida

| Caso / nível | Sistema pode sozinho | Exige avaliação e assinatura do responsável |
|---|---|---|
| **Leve via A** (só pontos −1..−5) | Registrar indício, abrir janela de justificativa 48h–5d, propor nível/pontos | **Confirmação do débito**: líder (≠ parte) valida atribuição/oportunidade na triagem. Sem validação humana, débito fica `pendente` e **não** entra no saldo — sensor sozinho nunca debita |
| **Média via A** (só pontos −6..−15) | Idem leve + propor via | Idem leve; conversa de seguimento registrada pelo líder |
| **Média via B** (advertência formal) | Montar dossiê, calcular prazo de defesa, gerar rascunho T2 com advertência pré-gate | **Advertência formal**: empregador (admin PH/RH se `direct`; administradora se `management_company`; empresa se `vendor`) aprova e assina após descargos ≥5d. Sem assinatura, T2 é rascunho sem efeito de antecedente |
| **Grave** (processo art. 115) | Preservar evidência/hold, prazos, rascunhos T3/T4, propor faixa de pontos | **Toda sanção** (advertência, suspensão ≤8d/≤2 meses art. 112, multa ≤1/5 salário-dia só atraso/falta art. 113): decisor do empregador assina decisão motivada T4 com `fuero_check = cleared`. Pontos só após firmeza |
| **Extremamente grave** | Idem grave + alertar risco, propor medida de segurança | **Medida de segurança** (retirar do posto, revogar PIN/acesso, recolher chave): humano responsável ordena no ato (admin + empregador/empresa) — é proteção reversível, não sanção, revisão ≤72h. **Sanção/terminación**: só empregador, após processo completo |
| **Terminación con justa causa** (art. 62; baixo rendimento 62-9 + Decreto 1072) | Fornecer cronologia/dossiê com hash, checklist de requisitos, atestado de fuero sem motivo | **Sempre o empregador** (representante legal), fora de qualquer automação: sistema **nunca** rotula "justa causa" por score nem gera o ato como vigente. Registra-se o ato do empregador e seu documento |
| **Glosa / desconto contratual** (vendor) | Agregar scorecard/SLA, montar pacote de evidência, propor valor com teto | **Aprovação humana** do representante autorizado do cliente/administradora após contraditório da empresa; nunca automática por ponto, nunca abaixo da tarifa mínima de vigilância (DL 356) |
| **Solicitação de correção/substituição do serviço** (T5) | Gerar rascunho anti-coadministração | Admin/administradora assina a solicitação sobre o **serviço**; quem decide medida de pessoal é a empresa empregadora |
| **Reconhecimento/bônus** (positivo) | Propor por faixa/eventos | Líder propõe, admin valida (herdado E-PUN-3); bônus só via empregador |

### 3.2 Máquina de estados da proposta de sanção

```
propuesta ──▶ en_evaluacion_del_responsable ──┬─▶ aprobada ──notificar──▶ ventana_impugnacion ──┬─▶ vigente
   (sistema ou humano propõe)                 ├─▶ rechazada                                     └─impugna──▶ suspendida_por_impugnacion
                                              └─▶ devuelta_para_ajuste ──▶ propuesta                  ├─▶ vigente (confirmada/reduzida)
                                                                                                      └─▶ revocada
vigente ──▶ ejecutada ──▶ archivada        rechazada/revocada ──▶ archivada
```

- `propuesta`: nasce de triagem/processo com nível, norma RIT/SLA imputada,
  faixa de pontos proposta e dossiê linkado. Proponente pode ser o sistema
  (`proposed_by = system`, regra versionada) ou humano — em ambos os casos
  é **proposta**, sem efeito.
- `en_evaluacion_del_responsable`: fila do responsável competente (§3.4),
  com SLA e escalação por job (§6.3) — **silêncio nunca aprova sanção**
  (contraste deliberado com §6.2: silêncio aceita contestação de pontos,
  jamais cria punição).
- `aprobada`: decisão humana assinada (§3.3). Ainda **não** é vigente:
  falta notificação formal com prova e janela/decisão de impugnação.
- `vigente`: só após notificação + (janela de impugnação vencida ou
  impugnação decidida mantendo/reduzindo). É o único estado que autoriza
  execução (suspensão em datas, multa em folha do empregador, advertência
  como antecedente, glosa descontável, débito grave no ledger).
- `rechazada`/`devuelta_para_ajuste`: motivação obrigatória; rejeição
  arquiva a proposta e o débito correspondente é excluído/não aplicado;
  devolução reabre proposta sem apagar a versão anterior.

### 3.3 Campos de assinatura, motivação e hash (obrigatórios p/ `aprobada`)

`evaluator_id` (responsável competente) · `evaluator_role` e vínculo
empregador · `decision` (`aprobada|rechazada|devuelta`) ·
`motivation` (texto fundamentado: fatos provados/não provados,
proporcionalidade, antecedentes firmes — mínimo validado por contrato,
sem texto-modelo vazio) · `legal_basis` (artigo RIT/contrato/SLA; sem
mapeamento = proposta apenas informativa, aprovação bloqueada) ·
`fuero_check {by, at, cleared|blocked}` sem motivo (obrigatório grave/
extr. grave/terminación; `blocked` impede `aprobada` adversa) ·
`signed_at` + reautenticação (PIN/senha/firma eletrônica do empregador) ·
`signature_hash` SHA-256 do payload canônico da decisão + hash do documento
T2/T4/T5 gerado · `notified_at` + prova de recebimento (canal formal,
nunca Baileys com conteúdo) · trilha completa na hash-chain M34
(`sanction.proposed|evaluated|approved|rejected|vigente|executed`).

### 3.4 Permissões por vínculo (quem avalia/aprova o quê)

| Vínculo do colaborador | Responsável que aprova sanção | Quem **não** aprova |
|---|---|---|
| `direct` (copropiedad empregadora) | Admin PH / RH da copropiedad (decisor ≠ instrutor/aplicador quando possível; impugnação em instância distinta) | Líder parte do fato, consejo, residente, plataforma |
| `management_company` (administradora empregadora) | RH/decisor da administradora | Admin PH do conjunto e consejo (veem só agregado/serviço) |
| `vendor` (empresa fornecedora) | Empresa empregadora, no seu escopo; cliente só propõe dossiê de serviço/T5 e aprova **glosa contratual** | Copropiedad/administradora/consejo sobre a pessoa (coadministração) |
| Autônomo/empresa (score B) | Não há sanção disciplinar: consequência é contratual (SLA/glosa) com aprovação humana do cliente | — |
| **Consejo** | **Sem rota de sanção**: nenhum endpoint de proposta/aprovação/execução acessível ao papel consejo; só agregado k≥5 (§5). Se o contrato exigir aval financeiro de glosa, é acta externa anexada pelo admin, não rota do consejo | Consejo em qualquer nível |
| Plataforma (operador) | Nunca aprova sanção de tenant; só saúde do motor, break-glass auditado | — |

### 3.5 Invariante testável (a frase, como teste)

> **Nenhuma sanção legal (advertência formal, suspensão, multa,
> terminación, glosa) muda para `vigente` sem decisão humana assinada.**

Implementação em três camadas: (1) **schema** — check/trigger: transição a
`vigente` exige linha de aprovação com `evaluator_id`, `signed_at`,
`motivation`, `legal_basis`, `signature_hash` e, quando aplicável,
`fuero_check = cleared`, `notified_at` com prova e impugnação vencida/
decidida; (2) **serviço** — única função de transição valida o conjunto e
retorna erro nomeado `SANCTION_WITHOUT_SIGNED_DECISION`; jobs não têm
credencial nem código de caminho para aprovar; (3) **testes** — §8.3,
incluindo tentativa via API, via job de escalação vencido e via papel
consejo (403/404), todas falhando sem mudar estado.

---

## 4. Modelo de dados / RLS

### 4.1 Tabelas novas (6)

Todas tenant-scoped: `coproperty_id`, FK composta `(coproperty_id, id)`,
`FORCE ROW LEVEL SECURITY`, policy **`TO gestiaph_app`** com GUC de tenant
(regra C; helper corrigido em B0.3 ou policy à mão até lá), `created_at/
updated_at`, autoria em toda mutação relevante.

| Tabela | Campos-chave | Notas |
|---|---|---|
| `staff_contestations` | `id`, `fact_id`, `score_event_id`, `case_id?`, `staff_id`, `assignment_id`, `employer_kind` (`direct\|management_company\|vendor_company`), `employer_id`, `level` (snapshot), `instance` (`primera\|impugnacion\|nulidad`), `grounds[]`, `statement`, `state`, `resultado?`, `applier_ids[]` (quem registrou/triou/instruiu/decidiu antes), `decider_id?`, `filed_at`, `admitted_at?`, `decision_due_at`, `impugnation_due_at?`, `suspensive_effect` (derivado), `parent_contestation_id?` | Unique parcial: 1 contestação ativa por `(tenant, score_event_id, instance)`; decisor validado contra `applier_ids` no serviço e por check quando atribuído |
| `staff_contestation_evidence` | `contestation_id`, `case_evidence_id?` (reuso) ou upload novo (`storage_ref`, `sha256`, `kind`), `submitted_by`, `trasladada_at?`, `visibility` (`partes\|reserva_identidad\|reserva_total`), `legal_hold` | Append-only; original imutável, derivada referencia original; acesso logado M34; evidência nova da gestão reabre janela de resposta |
| `staff_contestation_witnesses` | `contestation_id`, `witness_staff_id?`/identidade externa cifrada, `proposed_by`, `reserve_level` (`identificada\|reserva_identidad\|reserva_total`), `reserve_reason?`, `invite_token_hash`, `invite_expires_at`, `statement_ref?`, `statement_at?`, `status` (`invitada\|declaro\|no_comparecio\|excusada`) | Testemunha acessa só o próprio convite/depoimento; reserva §5.2 |
| `staff_contestation_decisions` | `contestation_id`, `instance`, `decider_id`, `outcome`, `motivation`, `points_before`, `points_after`, `estorno_event_id?`, `bad_faith_finding?` (fundamentado), `signed_at`, `signature_hash`, `notified_at`, `notification_proof_ref` | 1 decisão por instância; decisão sem motivação/assinatura não transiciona estado |
| `staff_contestation_deadlines` | `contestation_id`, `kind` (7 tipos §6.1), `due_at`, `timezone` (America/Bogota), `status` (`pending\|fired\|cancelled`), `fired_at?`, `idempotency_key` | Job lê daqui; disparo idempotente; relógio só corre de notificação formal comprovada |
| `staff_sanction_proposals` | `fact_id`, `case_id?`, `contestation_id?`, `sanction_kind` (`advertencia_formal\|suspension\|multa\|terminacion_registro\|glosa\|correccion_servicio`), `level`, `proposed_by` (`system\|user_id`), `proposed_points?`, `proposed_days?/amount?` (tetos CST validados), `legal_basis`, `state` (§3.2), `evaluator_id?`, `decision?`, `motivation?`, `fuero_check?`, `signed_at?`, `signature_hash?`, `document_ref?` (T2/T4/T5), `notified_at?`, `vigente_at?`, `executed_at?` | Invariante §3.5 no schema; `terminacion_registro` só registra ato do empregador, nunca o cria |

### 4.2 Tabelas estendidas (7) — sem duplicar dono

| Tabela existente | Extensão |
|---|---|
| `staff_score_events` (E-PUN-1) | `fact_id`, `case_id?`, `kind` (`debito\|estorno\|ajuste\|perdon`), `reversal_of_event_id?`, `contestation_id?`, `entry_hash`, `prev_entry_hash`; unique `(tenant, fact_id)` no débito mantida |
| `staff_score_balances` | `contested_points`, `suspended_points` (projeção; saldo confirmado exclui contestado) |
| `staff_score_appeals` (E-PUN-3) | **Absorvida**: dados migrados p/ `staff_contestations` (`instance=primera`), tabela vira legado somente-leitura até remoção em fatia posterior; rotas antigas = alias |
| `staff_fault_facts` (E-FAL-1) | `contested_at?`, `firm_at?` (só firme conta reincidência) |
| `staff_disciplinary_cases` | `firm_at?`, `active_contestation_id?` |
| `staff_case_decisions` | `sanction_proposal_id`, `impugnation_contestation_id?` |
| `staff_case_evidence` | `visibility`/`reserve_level` reutilizados pela contestação sem recopiar arquivo |

Migration: **1 fatia incremental** na fila viva (depois das tabelas de
E-PUN-1/E-FAL-1 existirem; se entrar antes de E-FAL, nasce só com
leve/média via A e ganha grave/extr. grave quando os casos chegarem).
**Nenhum slot prometido** — turno na fila viva, um por vez, como o resto.

### 4.3 Constraints que carregam as invariantes

Unique ativa por `(tenant, score_event_id, instance)` · unique de estorno
por `decision_id` · check `decider_id NOT IN applier_ids` (quando ambos
presentes; serviço valida também por papel/conflito declarado) · check de
pontos resultantes dentro da faixa do nível final (ou 0 se procedente) ·
check §3.5 para `vigente` · schema de fuero sem campo de motivo (rejeita
extra) · FK composta tenant em tudo · policy nova `TO gestiaph_app`
(gate CI B0.3).

---

## 5. Visibilidade por vínculo, RLS e reserva de testemunha

RLS regra C isola tenant; **vínculo e papel isolam dentro do tenant**
(defesa em profundidade: policy com GUCs `app.coproperty_id`,
`app.employer_id`, `app.actor_staff_id`, `app.actor_role` onde aplicável +
autorização de serviço por self/equipe/empregador; teste cross-role §8).

| Quem | Vê | Não vê |
|---|---|---|
| Colaborador contestante | Própria contestação completa: fato, nível, evidência trasladada, prazos com contagem, decisão motivada, estorno no extrato | Caso de colega; identidade de testemunha em reserva; nome de residente sinalizante |
| Líder de equipe | Contestações da sua equipe em que não é parte; responde como aplicador quando citado | Outras equipes; decidir contestação do próprio fato |
| Admin PH / RH do empregador | Contestações do seu vínculo empregador; fila, admissibilidade, decisão conforme instância | Contestação de vínculo alheio (ex.: admin PH em caso `management_company`) |
| **Terceirizado (`vendor`)** | Contestação vive **só no escopo da empresa empregadora**: colaborador e empresa veem; ledger idem (reconciliação das faltas) | Cliente (copropiedad/admin/consejo/residente) **não** vê nome, pontos nem contestação individual — só dossiê de serviço agregado e T5 |
| Empresa fornecedora | Suas contestações/casos como empregadora; dossiês T5 dos contratos | Caso de outra empresa; ponto individual pelo cliente |
| **Consejo** | **Só agregado k≥5**: nº de contestações por nível/resultado/mês, % procedentes, tempo médio de decisão; célula <5 suprimida (sem quebra que identifique) | Nome, saldo, sanção, testemunha — e **nenhuma rota de sanção/contestação individual** (403) |
| L1 administradora | Fila de exceções multi-conjunto: prazo vencendo/vencido, silêncio prestes a aceitar, proposta de sanção sem avaliação, decisor = aplicador tentado | Ranking nominal entre conjuntos/pessoas |
| Plataforma | Saúde do motor (contestações por estado/prazo) | Conteúdo individual por padrão; break-glass auditado |

### 5.1 Testemunha e reserva

Três níveis, decididos pelo decisor com motivo registrado:
**identificada** (padrão) · **reserva de identidade** (decisor conhece;
partes veem pseudônimo + resumo suficiente do depoimento para se defender;
identidade fora do traslado) · **reserva total** (excepcional: só decisor +
segurança; exige risco concreto de retaliação; depoimento em reserva total
**nunca é fundamento único** de decisão adversa). Testemunha residente:
identidade protegida por padrão (Ley 1581). Retaliação contra testemunha/
denunciante é falta extremamente grave do catálogo (F-045) e dispara alerta
L1. Testemunha que não comparece: decide-se sem ela, sem inferência adversa
contra quem a propôs nem contra ela.

---

## 6. Prazos, jobs, lembretes e silêncio

Dias **hábiles** pelo calendário CO do tenant, fuso America/Bogota, vencimento
23:59; prazo legal mínimo nunca encurtado por configuração; relógio só corre
de **notificação formal com prova** (app com acuse/PIN, entrega pessoal,
correio certificado — Baileys não inicia prazo disciplinar).

### 6.1 Tabela de prazos por nível

| Prazo | Leve (A) | Média (A) | Média (B) / Grave / Extr. grave |
|---|---|---|---|
| Contestar/impugnar desde notificação | 5d úteis | 5d úteis | ≥5d hábeis (RIT pode ampliar) |
| Admissibilidade | ≤1d hábil | ≤2d hábeis | ≤2d hábeis (extr. grave: triagem no ato) |
| Subsanação de defeito formal | 2d hábeis | 2d hábeis | 3d hábeis |
| Resposta do aplicador (traslado) | 2d hábeis | 3d hábeis | 3d hábeis |
| Depoimento de testemunha | 3d hábeis | 5d hábeis | 5d hábeis |
| Audiência (se houver) | — | ≤5d após prova | ≤5d após descargos/prova |
| **Decisão da instância** | **≤10d úteis** | **≤10d úteis** | **≤10d hábeis** |
| Impugnação da decisão (leve/média A) | 5d úteis p/ impugnar, decisão ≤10d úteis | idem | — (já é impugnação) |
| Avaliação de proposta de sanção (§3) | n/a (confirmação em triagem ≤2d) | advertência B ≤5d após descargos | decisão ≤5d após audiência; glosa ≤10d após contraditório da empresa |

### 6.2 Silêncio = aceita (contestação) — e seus limites

Vencido o prazo de decisão sem decisão assinada, job
`silence_acceptance` transiciona para `aceptada_por_silencio`: contestação
**procedente quanto aos pontos** — estorno/cancelamento automático do
débito, antecedente retirado, correção comunicada. Ônus da demora é da
gestão, nunca do colaborador (herdado da pontuação). Limites deliberados,
a confirmar no G-FAL por empregador/RIT: em grave/extr. grave, o silêncio
**não absolve automaticamente no jurídico nem aprova sanção** — a sanção
fica não-firme, não executável e sem débito, com escalação obrigatória ao
empregador/L1; se o RIT mapeado previr efeito pleno do silêncio,
`silence_full_effect = true` por empregador estende a aceitação à sanção.
Silêncio do colaborador (não contestar no prazo) = firmeza do débito/
decisão, sem confissão de mérito. Silêncio de testemunha = §5.1.

### 6.3 Jobs (7 tipos) e lembretes

`filing_window_reminder` (colaborador: D+1, D−2, D−1 da janela de contestar)
· `subsanacion_expiry` · `response_deadline` (aplicador) ·
`witness_deadline` · `decision_reminder_escalation` (decisor a 50% do prazo,
D−2, D0; vencido → L1 + superior do decisor) · `silence_acceptance` (§6.2) ·
`impugnation_window_close` (→ `firme`). O
`decision_reminder_escalation` também cobre, para §3, a proposta de sanção
sem avaliação: lembra e escala, **sem nunca aprová-la** (sem autoaprovação
de sanção em nenhum caminho, inclusive retry/DLQ do job). Todo job é
idempotente (`idempotency_key` por contestação+tipo+prazo), roda sobre
`staff_contestation_deadlines` e registra disparo na hash-chain.

### 6.4 Notificações M74/Baileys sem conteúdo sensível (8 templates)

Canais: in-app (conteúdo completo, acuse) · email formal do empregador
(quando houver) · push genérico · **Baileys 1:1 opt-in, número da
administradora, ritmo conservador, só aviso sem conteúdo** (D6): nível,
pontos, sanção, testemunha e resultado **nunca** vão por Baileys nem em
grupo. Templates: `contestacion_radicada` · `contestacion_admitida` ·
`contestacion_subsanacion` · `contestacion_traslado_respuesta` ·
`testigo_invitado` · `contestacion_decidida` · `contestacion_impugnacion_ventana`
· `sancion_propuesta_evaluacion` (ao responsável). Texto Baileys padrão,
único para todos: *"Tiene una actualización en la plataforma de su
empleador. Ingrese a la aplicación para verla."* Fallback sem opt-in:
in-app + papel com prova quando o ato for formal.

---

## 7. Contratos, rotas e telas

### 7.1 Contratos Zod (16, `packages/contracts`, parse runtime na API)

`ContestationCreate` · `ContestationGround` (enum 12+`otro`) ·
`ContestationSummary` · `ContestationDetail` (timeline + prazos + estado) ·
`ContestationEvidenceAttach` · `ContestationWitnessInvite` ·
`WitnessStatementSubmit` · `ContestationResponseSubmit` (aplicador) ·
`ContestationDecision` (motivação/assinatura obrigatórias, pontos na faixa
do nível) · `ContestationImpugnationCreate` · `ContestationQueueItem` ·
`ContestationAggregate` (k≥5, sem nome) · `ContestationDeadline` ·
`ContestationEstornoView` · `SanctionProposal` · `SanctionApprovalDecision`
(§3.3; rejeita fuero com motivo e aprovação sem assinatura/motivação).

### 7.2 Rotas (24, namespace workforce existente)

Contestação: `POST /v1/workforce/contestations` ·
`GET /v1/workforce/contestations/me` · `GET …/contestations/:id` ·
`GET …/contestations/:id/timeline` · `POST …/contestations/:id/evidence` ·
`GET …/contestations/:id/evidence/:eid` (acesso logado) ·
`POST …/contestations/:id/witnesses` ·
`POST /v1/workforce/contestation-witness/statements` (token/PIN da
testemunha, escopo mínimo) · `POST …/contestations/:id/response` ·
`POST …/contestations/:id/admissibility` ·
`POST …/contestations/:id/hearings` · `POST …/contestations/:id/decide` ·
`POST …/contestations/:id/impugn` · `POST …/contestations/:id/withdraw` ·
`POST …/contestations/:id/recuse` (decisor se declara impedido → reatribuição)
· `POST …/contestations/:id/notify-formal` (registra prova de entrega) ·
`GET …/contestations/:id/estorno` · `GET /v1/workforce/contestations/queue`
(líder/admin/empresa) · `GET /v1/workforce/contestations/aggregate`
(consejo/L1, k≥5) · `GET /v1/workforce/contestations/exceptions` (L1).
Sanção (§3): `POST /v1/workforce/sanctions/proposals` ·
`GET /v1/workforce/sanctions/proposals/queue` (responsável competente) ·
`POST …/sanctions/proposals/:id/evaluate` (aprovar/rejeitar/devolver
assinado) · `POST …/sanctions/proposals/:id/notify` (prova formal →
janela de impugnação). **Nenhuma rota de sanção/contestação individual é
acessível ao papel consejo** (403 por construção, testado §8).

### 7.3 Telas por contexto

| Contexto | O que vê / faz |
|---|---|
| **Colaborador (app, PIN sem email)** | Extrato com botão **contestar** por débito; formulário em linguagem clara es-CO (motivo de catálogo + texto/áudio/foto + testemunhas), prazo com contagem regressiva, estado e efeito suspensivo explicados ("su saldo confirmado no incluye este débito mientras se decide"), decisão motivada, estorno visível, impugnar em 1 fluxo; acessível, leitura assistida |
| **Líder** | Fila da equipe (só onde não é parte), responder traslado como aplicador, propor testemunha, registrar conversa; impedido = tela explica e reatribui, sem acesso ao mérito |
| **Admin PH / RH do empregador** | Fila de admissibilidade/decisão por instância, dossiê com evidência/hash, audiência/acta, decisão assinada, propostas de sanção aguardando avaliação com SLA, exceções de prazo |
| **Empresa fornecedora** | Como empregadora: idem admin no seu escopo. Como contratada: dossiês de serviço/T5 e glosas propostas p/ contraditório — sem contestação individual pelo cliente |
| **Testemunha** | Convite com token/PIN expirável: vê só o fato sobre o qual depõe (resumo necessário), nível de reserva explicado, depoimento texto/áudio com acta, comprovante; sem navegar o caso |
| Consejo | Só agregado k≥5 (§5); sem nome, sem ranking, sem rota de sanção |
| L1 administradora | Exceções: decisão vencendo, silêncio iminente, proposta de sanção sem avaliação, medida sem revisão; drill-down auditado |

---

## 8. Testes e aceite

### 8.1 Cross-tenant / cross-role (mínimo)

Outro tenant = 404 em contestação/evidência/testemunha/decisão/proposta ·
colaborador não lê contestação de colega · líder não decide nem lê mérito
de contestação do próprio fato/equipe alheia · admin PH não acessa caso
`management_company` nem `vendor` individual · empresa não lê caso de outra
empresa · cliente não vê contestação/pontos de terceirizado (só agregado de
serviço) · consejo só agregado, célula k<5 suprimida, e **403 em toda rota
de sanção e de contestação individual** · residente/profissional-residente
403 em tudo · testemunha só o próprio depoimento, token expirado/reusado
rejeitado, identidade em reserva ausente de qualquer payload das partes ·
plataforma sem conteúdo individual.

### 8.2 Invariantes da contestação

**Decisor ≠ aplicador**: atribuição automática exclui `applier_ids` +
testemunhas + conflito declarado; tentativa manual de autoatribuição = 409
nomeado; sem elegível no tenant → escala a RH do empregador/instância
externa, nunca decide a si mesmo · **estorno com hash**: procedente gera
estorno/ajuste único, original intacto, saldo reconstruído do ledger =
projeção, adulterar campo quebra `entry_hash`/hash-chain · **non bis in
idem**: segunda contestação ativa mesma instância rejeitada, segundo débito
do mesmo `fact_id` rejeitado, má-fé sem débito extra, recontestação após
firmeza barrada fora de nulidade/prova nova · **efeito suspensivo**: débito
contestado fora de saldo confirmado/faixa/antecedente desde a radicação,
sanção não executável e glosa não descontável durante, medida de segurança
**não** suspensa · silêncio no prazo de decisão aceita pontos e gera
estorno por job idempotente (replay não duplica) · prazo não corre sem
notificação formal comprovada · evidência nova da gestão reabre resposta ·
decisão sem motivação/assinatura não transiciona · policy nova
`TO gestiaph_app` (gate CI B0.3) · Baileys sem nível/pontos/sanção/
testemunha (teste de conteúdo do template e do payload).

### 8.3 Invariante da sanção legal (§3.5)

Para cada `sanction_kind` (advertência formal, suspensão, multa,
terminación_registro, glosa): transição a `vigente` sem aprovação assinada
falha em API, em serviço e em SQL direto de teste · aprovação sem
motivação/base legal/assinatura/fuero quando exigido = rejeitada · job de
escalação vencido **não** aprova (proposta segue `en_evaluacion`, exceção
L1 gerada) · silêncio do avaliador nunca vira aprovação · consejo, líder
parte, cliente sobre vendor e plataforma recebem 403/404 ao avaliar ·
suspensão/multa fora dos tetos CST rejeitadas · glosa abaixo da tarifa
mínima rejeitada · `vigente` antes de notificação formal ou com impugnação
pendente = bloqueado · assinatura adulterada quebra `signature_hash`.

### 8.4 Aceite verificável

1. Os 5 casos do seed (§9) percorrem ponta a ponta em teste automatizado,
   com estados, prazos, estornos e hashes conferindo.
2. Leve procedente estorna em ≤10d úteis ou por silêncio — nunca fica
   pendente sem dono/prazo visível ao colaborador.
3. Grave/extr. grave: nenhum débito/sanção vigora antes de decisão assinada
   + firmeza; impugnação suspende execução (teste com saldo 1040 e 860,
   mesma regra — score não imuniza nem condena).
4. FDE valida em campo: colaborador contesta sozinho em <5 min no app com
   PIN; testemunha depõe em <5 min sem ver o caso; responsável avalia
   proposta com dossiê completo em <10 min.
5. Modo sombra junto à pontuação (60d): contestação operante sobre pontos
   em sombra desde o dia 1 (é o mecanismo de justiça do piloto);
   consequência disciplinar real só com G-FAL fechado por empregador.

---

## 9. Seed demo (es-CO, 5 casos, idempotente)

Sobre os colaboradores da pontuação (Carlos Andrés Rojas, María Fernanda
López, Jorge Iván Patiño) + 1 empresa de vigilância; nomes fictícios:

1. **Leve procedente:** María, checkpoint omitido −4 (QR M21); contesta com
   foto da placa danificada reportada (`falla_sistema`); líder ≠ aplicador
   decide procedente em 3d úteis; extrato mostra débito −4 e **estorno +4**
   com hash, saldo restaurado, histórico intacto.
2. **Média improcedente:** Jorge, tardanza −10 confirmada; contesta
   (`sin_oportunidad`), traslado traz escala publicada + marcação M39;
   decisão motivada improcedente, impugnação ao admin mantém; débito firme,
   sem estorno, prazos e motivações visíveis.
3. **Grave com testemunha em reserva:** Carlos, ronda não feita imputada
   grave −30; testemunha colega em **reserva de identidade** corrobora
   cobertura de emergência não registrada; procedente parcial: nível cai
   para média, débito final −10 via ajuste +20 (ou cancelamento parcial do
   pendente), identidade da testemunha ausente dos payloads das partes.
4. **Extremamente grave com impugnação:** abandono de posto de vigilância,
   medida de segurança imediata (retirada + PIN revogado + cobertura,
   revisão 72h), processo art. 115, proposta de suspensão avaliada e
   assinada pelo empregador, decisão T4 −60; impugnação em instância
   distinta suspende execução/débito e reduz para −45; firme → sanção
   `vigente`, débito único −45 aplicado só então.
5. **Má-fé:** contestação de média com foto reutilizada de outro fato
   (hash duplicado detectado); contraditório sobre o achado, improcedente
   com má-fé fundamentada, **0 débito extra**; registro linka fato novo
   apenas como possibilidade do empregador se o RIT tipificar.
   Agregado de consejo sobre o seed sai **suprimido por k<5** nas células —
   o seed prova a supressão, não a fura.

---

## 10. Épicos, backlog B2.9, dependências e gate

Estimativas **incrementais** sobre E-PUN/E-FAL (reusa ledger, fatos, casos,
evidência, templates e M74; não conta duas vezes o que E-PUN-3/E-FAL-2 já
entregam — se E-CON entrar antes deles, absorve o escopo e eles encolhem).

| Épico | Onda | Dono C | Escopo | Depende | Est. |
|---|---|---|---|---|---|
| E-CON-1 Agregado + estados + prazos/silêncio + estorno | 2 | Database + Architect | `staff_contestations/decisions/deadlines`, máquina §1, efeito suspensivo, estorno hash, migração de `staff_score_appeals`, jobs §6.3 | E-PUN-1 (ledger), E-PUN-3 ou absorve, B0.3 regra C, B0.6 audit | 3 sem |
| E-CON-2 Evidência, testemunhas e reserva | 2 | Architect + Segurança | `contestations_evidence/witnesses`, traslado, reserva 3 níveis, convite token/PIN, anti-retaliação | E-CON-1, E-FAL-2 (evidência/hold) | 2 sem |
| E-CON-3 Avaliação do responsável (sanção legal) | 2 | Design Patterns + Segurança | `staff_sanction_proposals`, fluxo §3.2, assinatura/hash, invariante §3.5 em schema+serviço+testes, escalação sem autoaprovação | E-FAL-2/3 (processo/templates), E-CON-1 | 2 sem |
| E-CON-4 Telas, notificações, agregado e seed | 2→3 | System Designer + FDE | Colaborador PIN/líder/admin/empresa/testemunha, M74/Baileys sem conteúdo, agregado consejo k≥5, fila L1, seed 5 casos, testes cross-tenant/role | E-CON-1..3, B1.1 M74, B2.10/B2.11 | 2 sem |

Total **~9 sem-equipe**; corte mínimo justo E-CON-1+4 (contestação de pontos
operante no piloto em sombra) = 5 sem. **Entrada no backlog:** dentro de
**B2.9 Pessoal sem folha** (Onda 2), sem módulo novo e sem épico de onda
novo — texto pronto para `../blueprint/06-backlog-ondas.md`:

> **Contestação de perda de pontos (2026-12-12):** extensão do M52 junto à
> pontuação (E-PUN) e às faltas (E-FAL), sem módulo novo. Agregado único que
> unifica apelação de pontos (leve/média via A) e impugnação art. 115
> (média B/grave/extremamente grave): evidências + justificativa +
> testemunhas (reserva em 3 níveis), efeito suspensivo desde a radicação,
> estorno append-only com hash sem apagar histórico, quem decide ≠ quem
> aplicou, 1 fato = 1 débito = 1 contestação por instância, prazos como
> jobs com lembretes e silêncio da gestão = contestação aceita quanto aos
> pontos. **Punição prevista em lei nunca automática:** sistema
> detecta/registra/propõe; advertência formal, suspensão, multa,
> terminación e glosa só mudam para vigente com decisão humana assinada do
> responsável competente pelo vínculo (consejo sem rota de sanção, só
> agregado k≥5; terceirizado só no escopo da empresa). 6 tabelas novas +
> 7 estendidas, 16 contratos, 24 rotas, seed es-CO 5 casos, 4 épicos
> E-CON-1..4 ~9 sem-equipe incrementais, 1 fatia de migration na fila viva
> sem slot prometido, regra C `TO gestiaph_app`. Gate G-FAL antes de
> consequência disciplinar real. Spec em
> `03-spec-executavel.md`.

**Dependências duras:** E-PUN-1 (ledger/estorno) e E-FAL-1/2 (fato/caso/
evidência) para grave/extr. grave; B0.3 (regra C), B0.6 (audit hash-chain),
B1.1 (M74) para prazos/notificações; catálogo de faltas F-### e RIT mapeado
para `legal_basis`. **Gate G-FAL** (advogado trabalhista CO assina catálogo,
procedimento, templates e — nesta frente — prazos/efeitos da contestação,
reserva de testemunha e efeito do silêncio por empregador) antes de vender
validade jurídica ou ativar consequência real; até lá, sombra com
advertência pré-gate e contestação de pontos operante como mecanismo de
justiça do piloto.

---

## 11. Números crus

```
Níveis                        4: leve −1..−5 · média −6..−15 · grave −16..−40
                              extremamente grave −41..−80 (base 1000, teto 1050)
Estados contestação           16 · motivos 12 (+otro) · instâncias: 1ª + impugnação
                              (+nulidade excepcional) · resultado separado do estado
Prazos                        contestar 5d úteis (leve/média A) / ≥5d hábeis (B/C)
                              decisão ≤10d · impugnar 5d · testemunha 3–5d
                              silêncio da gestão = aceita (pontos); nunca aprova sanção
Sanção legal                  proposta → avaliação do responsável → aprovada/rejeitada
                              → notificada → impugnação → vigente; 0 automática
                              consejo sem rota de sanção · terceirizado só empresa
Desenho                       0 módulo novo · M52 dono · 6 tabelas novas + 7 estendidas
                              16 contratos Zod · 24 rotas · 7 jobs · 8 templates M74
                              RLS regra C TO gestiaph_app · audit/estorno hash-chain
Seed                          5 casos es-CO: leve procedente · média improcedente
                              grave c/ testemunha reserva · extr. grave c/ impugnação
                              má-fé sem débito extra · agregado k<5 suprimido
Épicos                        E-CON-1..4, ~9 sem-equipe incrementais, Onda 2/B2.9
                              corte E-CON-1+4 = 5 sem · migration 1 fatia, sem slot
Invariantes                   decisor≠aplicador · estorno sem apagar · non bis in idem
                              efeito suspensivo · nenhuma sanção legal vigente sem
                              decisão humana assinada · 0 conteúdo sensível no Baileys
Gate                          G-FAL; advogado trabalhista CO + RIT por empregador
```

— **Architect C + Database C + Design Patterns C**, sob a Lume (centro).
Contestação pronta para codar como extensão do M52; consequência
disciplinar real só após o gate G-FAL.
