# GestiaPH — Funcionários e diaristas dos residentes · 04c Spec delta das integrações (M72)

> **Auditoria B (2026-12-12) — D20:** F4 (diária pelo app via Bre-B, 2,0 sem-equipe, FUN2-T16..T20) está supersedida; F9 reembolso idem na parte de pagamento. Vale o anexo 05 (dados + comprovante + ack, fora do app). Totais do delta abaixo são pré-D20.

**Time:** Database C + Design Patterns C + Security C (assinando) · **Coordenação:** Lume (centro) · **Data:** 2026-12-12
**Base obrigatória lida:** relatório-mestre `gestiaph-funcionarios-diaristas-relatorio.md` + anexos 01 (catálogo/fronteiras legais), 02 (cadastro/portería) e 03 (spec executável: 10 tabelas novas + 5 estendidas, RLS regra C `TO gestiaph_app`, 20 contratos, 28 rotas, 14 telas, E-FUN-01..05 = 11,0 sem-equipe, corte 5,0). Este arquivo é **delta** sobre o 03: nada aqui redefine tabela, contrato ou invariante da base — só estende. Desenho/documentação, **não implementação**. Produto es-CO, conversa pt-BR, código/identificadores em inglês.

**Premissa declarada (obrigatória):** na hora da leitura, `04a-mapa-integracao-modulos.md` e `04b-brainstorm-funcionalidades.md` **ainda não existiam** na pasta (times irmãos escrevendo em paralelo). Este delta trabalha a partir da lista de 14 funcionalidades aprovadas presumidas entregue na tarefa. Se o 04a/04b final renomear, fundir ou recusar algum item, o delta se ajusta por item — as fronteiras §1 e as recusadas §4 não dependem da lista e valem mesmo assim.

## 0. Números crus do delta

```
Delta desenhado (14 funcionalidades)  ████████████████████  14/14 com dono, tabelas, contratos, rotas, telas, eventos, testes, aceite
Código hoje                           ░░░░░░░░░░░░░░░░░░░░  0% (M72 inteiro é spec; base 03 idem)
```

| Item | Delta (este arquivo) | Base 03 | M72 somado |
|---|---|---|---|
| Funcionalidades de integração | 14 (F1–F14, §2) | — | 14 |
| Tabelas novas | **13** | 10 | 23 |
| Superfícies estendidas | **8** (3 do M72 + 5 de vizinhos) | 5 | 13 |
| Contratos Zod | **38** | 20 | 58 |
| Rotas | **51** | 28 | 79 |
| Telas novas (seções em tela existente não contam) | **11** | 14 | 25 |
| Eventos M73 novos | **36** | (implícitos no 03) | 36 nomeados |
| Testes nomeados | **64** (`FUN2-T01..T64`) | 48 | 112 |
| Épicos | **5** (E-FUN-06..10) | 5 (E-FUN-01..05) | 10 |
| Estimativa | **16,5 sem-equipe** | 11,0 | **27,5** |
| Corte vendável | **4,5** (§5) | 5,0 | **9,5 combinado** |
| Fatias de migration | 5 (F-FUN-5..9, §3), fila viva, **sem slot prometido** | 4 | 9 |

**Tese do delta em 3 frases.** (1) Cada integração entra pela porta que já existe — marketplace classe R (M27), ocupação/huésped (M79), credencial/chaves (M3/04d), paquetería (M4), calendário de obrigações (M44), pagamentos Bre-B (M55), seguros (M26), eventos (M73), notificações (M74) — e o M72 continua dono só do vínculo laboral com a unidade; nenhum vizinho ganha leitura de classe B por integrar. (2) Dinheiro, avaliação e histórico são desenhados para **não** virarem folha, score nem lista negra: a plataforma registra, lembra e exporta com consentimento; quem emprega, paga, avalia e sanciona é sempre humano nomeado fora dela. (3) Tudo que toca acesso (PIN de turno, zona comum, encomenda, emergência) deriva do engagement ativo e morre com ele, na mesma transação lógica do encerramento da base.

## 1. Invariantes de fronteira do delta (valem para F1–F14)

Herdadas da base e reafirmadas porque integração é onde fronteira vaza: **condomínio nunca é empregador nem coempregador** (01 §4, 03 §2.3); **sem score, sem ranking, sem lista negra** (regime D do M52); **privacidade por classe de dado** A/B/C com policy mais estreita que o tenant para classe B; **RLS regra C** — toda policy nova `TO gestiaph_app` + `FORCE RLS`, FK composta `(id, coproperty_id)`, teste de policy por tabela; **migration em fatias na fila viva, sem slot prometido**, snapshot regenerado a partir da segunda fatia. Novas, específicas do delta:

| # | Invariante | Como se verifica |
|---|---|---|
| D-INV-01 | Nenhuma integração concede leitura de classe B a administração, consejo, portería, administradora, vizinho ou plataforma. Vizinho (M27/M4/M26/M44/M55) recebe só o mínimo da sua função, por projeção/contrato próprio — nunca DTO de empregador reusado | FUN2-T05, T29, T41, T58; DTO distinto é erro de compilação |
| D-INV-02 | Engagement criado por integração (marketplace, substituição, estadia curta) nasce `borrador` e só ativa com aceite das duas partes + F2 ativo; nenhuma integração ativa vínculo sozinha | FUN2-T01, T24 |
| D-INV-03 | Todo acesso derivado (PIN de turno F3, zona F12, encomenda F11, emergência F13) exige engagement `activo` na janela e revoga na mesma transação do encerramento/suspensão da base (03 inv. 3) | FUN2-T13, T47, T51 |
| D-INV-04 | A plataforma nunca custodia, retém, compensa ou adianta dinheiro do vínculo (F4/F9): trilho é do residente (Bre-B/conta dele) ou registro de pagamento externo; sem saldo interno de trabalhador | FUN2-T17, T40 |
| D-INV-05 | Avaliação privada (F7) não alimenta marketplace, substituição, agregado classe C nem carta de recomendação (F14) — nem como média, nem como "sinal". Não existe rota que a exponha a outro empregador | FUN2-T30, T31, T62 |
| D-INV-06 | Substituição (F6) nunca herda histórico, avaliação, pagamento ou credencial do substituído; é par F2+engagement novo, temporário e rotulado | FUN2-T25, T26 |
| D-INV-07 | Lembrete (F5) é genérico com fonte e data; não calcula valor devido, não certifica cumprimento e não bloqueia acesso nem pagamento por "inadimplência" presumida | FUN2-T21, T22 |
| D-INV-08 | Nenhum dado novo de vigilância: sem geolocalização contínua, sem câmera/microfone dentro da unidade, sem biometria, sem leitura de chat. Presença é `access_event` da portería e confirmação das partes, como na base | FUN2-T64 (varredura de schema/rotas) |
| D-INV-09 | Criança/idoso acompanhado (F12): autorização é do responsável legal, escopada por zona e janela; o sistema registra autorização, não vigia a criança nem o cuidador dentro da zona | FUN2-T54 |
| D-INV-10 | Exportação do trabalhador (F14) é dele: seletiva, revogável, com hash verificável; empregador não exporta histórico do trabalhador para terceiro sem consentimento dele | FUN2-T60, T61 |
| D-INV-11 | Evento M73 de integração carrega IDs e classe, nunca conteúdo classe B (valor, nota, diagnóstico, documento). Consumidor de evento não vira leitor de classe B | FUN2-T06, T18 |
| D-INV-12 | Agente autônomo: faixa A = expirar PIN/janela, enviar lembrete opt-in, abrir job de limpeza no check-out registrado; faixa B = preparar dossiê/pacote; faixa C (nunca autônomo) = contratar, pagar, avaliar, sancionar, declarar acidente, encerrar vínculo | FUN2-T04, T35, T45 |


## 2. As 14 funcionalidades (delta por item)

Convenção: rotas sob a base do 03 §3.5 (`/v1/coproperties/:copropertyId/trabajadores-unidad`, prefixo a confirmar na implementação); contratos em `packages/contracts/src/trabajadores-unidad.ts` (arquivo da base, seção delta); eventos M73 no padrão `unit_worker.<entidade>.<acao>.v1`, sempre sem conteúdo classe B (D-INV-11); telas reusam contextos TW-* do 03 §3.6 — só conta como nova a tela inteira, seção em tela existente é nomeada como seção.

### F1 · Contratar pelo marketplace classe residente com acesso pronto — **2,0 sem-equipe**
**Dono C:** Design Patterns (+Security) · **Épico:** E-FUN-06 · **Integra:** M27 vitrine classe R → M72 + M79/F2 + credencial M3. Fecha a expansão W10 do 03 §2.8.
- **Desenho:** contratação recorrente no marketplace gera *intenção de contratação* que, com aceite dos dois lados, provisiona em saga idempotente: `person` (reuso por referência cifrada, 02 §1.6) → F2 `trabajador_unidad` → engagement `borrador` pré-preenchido (tipo/regime/agenda do anúncio) → credencial emitida mas inativa até ativação. Diarista ocasional de plataforma continua classe R sem M72 (03 §1.4); só vira engagement se recorrente e com aceite. Comissão do marketplace é do M27 e nunca incide sobre salário/diária registrada no M72.
- **Tabelas delta:** nova `unit_worker_hire_intent` (A: origem marketplace, estado da saga, chave de idempotência, consentimentos, expiração); estendidas: engagement M27 classe R (+`unit_worker_engagement_id`), `unit_worker_engagement` (+`source`/`source_ref`).
- **Contratos (3):** `HireIntentCreate`, `HireIntentAccept`, `HireProvisioningStatus`. Erros: `hire_intent_expired`, `worker_consent_missing`.
- **Rotas (4):** `POST /contrataciones` · `POST /contrataciones/:id/aceptar` (trabalhador) · `POST /contrataciones/:id/rechazar` · `GET /contrataciones/:id` (estado da saga, só as partes).
- **Telas:** 2 novas — TW-RES-06 contratar e acompanhar provisionamento; TW-TRA-03 convite de contratação e aceite (conta opcional; link sem conta aceita).
- **Eventos (3):** `hire_intent.created.v1` · `hire_intent.accepted.v1` · `engagement.provisioned.v1`.
- **Testes FUN2-T01..T06:** T01 sem aceite duplo não ativa · T02 saga idempotente (retry não duplica F2/engagement) · T03 credencial inativa até ativação · T04 agente não contrata (faixa C) · T05 marketplace não lê classe B do engagement gerado · T06 evento sem conteúdo B.
- **Aceite verificável:** contratar diarista recorrente no M27 e, após aceite dela, ela entra pela portería na janela sem nenhum cadastro manual adicional; recusar o convite não cria engagement nem credencial.

### F2 · Limpeza entre estadias (Airbnb/renta corta) disparada por check-out — **1,5 sem-equipe**
**Dono C:** Database (+Design Patterns) · **Épico:** E-FUN-09 · **Integra:** M79 ocupação/huésped (evento de check-out) → M72/F3/F10.
- **Desenho:** check-out registrado da estadia curta cria *job de turnover* para a diarista/empresa já vinculada à unidade (ou convite F1 se não houver), com janela derivada (check-out → próximo check-in menos margem), PIN temporário F3 e checklist de saída (F10 quando existir; checklist mínimo próprio antes). Foto de comprovação é **opcional e das partes** (unidade vazia, consentimento do proprietário e da trabalhadora, cofre M16) — nunca câmera fixa nem foto de hóspede. A PH vê só passagem classe A; ocupação comercial da unidade não vira dado de consejo por esta via.
- **Tabelas delta:** nova `unit_worker_turnover_job` (A/B: engagement, ref. da estadia, janela, estado, checklist, evidência ref. cofre); nenhuma extensão — consome evento de check-out do M79 por referência.
- **Contratos (3):** `TurnoverJobCreate`, `TurnoverJobComplete`, `TurnoverJobDetail` (partes). Erro: `turnover_window_conflict`.
- **Rotas (4):** `POST /turnovers` (manual ou via evento) · `GET /turnovers?unitId&estado` · `POST /turnovers/:id/aceptar` · `POST /turnovers/:id/completar`.
- **Telas:** 1 nova — TW-RES-07 estadias e limpezas entre estadias; seção na TW-TRA-01 (job do dia).
- **Eventos (3):** `turnover.requested.v1` · `turnover.accepted.v1` · `turnover.completed.v1`.
- **Testes FUN2-T07..T11:** T07 check-out cria job uma única vez (idempotência por estadia) · T08 janela do PIN = janela do job, expira sozinha · T09 job sem engagement ativo não emite acesso · T10 foto só com duplo consentimento e só no cofre · T11 consejo/admin sem leitura do job nominal (só agregado C da base).
- **Aceite verificável:** hóspede faz check-out às 11h; diarista recebe job 11h–15h com PIN válido só nessa janela; às 15h01 o PIN não abre nem a portería valida como trabalhadora.

### F3 · Chave/PIN temporário por turno — **1,0 sem-equipe**
**Dono C:** Security (+Database) · **Épico:** E-FUN-07 · **Integra:** credencial M3/03 + custódia de chaves 04d + fechadura inteligente da unidade (adapter).
- **Desenho:** credencial de turno é escopo derivado da agenda (não credencial nova solta): PIN/QR válido só na janela do turno ± tolerância, uso único opcional, revogação imediata pelo empregador e automática no fim do turno/encerramento. Fechadura inteligente recebe PIN temporário via adapter com fila de rotação (estende a fila já prevista no encerramento da base); sem fechadura, vale QR/PIN da portería + chave física por `key_loan`. PIN nunca em claro no banco (hash + rate-limit, padrão base T27).
- **Tabelas delta:** 0 novas; estendidas `access_credential` (+`shift_window`, `single_use`, `lock_adapter_ref`) e `key_loan` (+`shift_ref`).
- **Contratos (2):** `ShiftCredentialIssue`, `ShiftCredentialRevoke`. Erro: `outside_shift_window`.
- **Rotas (3):** `POST /vinculos-laborales/:id/credenciales-turno` · `POST /credenciales-turno/:id/revocar` · `GET /vinculos-laborales/:id/credenciales-turno`.
- **Telas:** 0 novas — seção em TW-RES-02 (agenda/turno) e TW-RES-05 (revogar/rotação); portería reusa TW-POR-01.
- **Eventos (2):** `shift_credential.issued.v1` · `shift_credential.revoked.v1`.
- **Testes FUN2-T12..T15:** T12 PIN fora da janela não valida (online e offline após sincronização) · T13 encerrar/suspender revoga PIN de turno na mesma transação (D-INV-03) · T14 PIN de turno de uma unidade não abre outra da mesma diarista · T15 rotação na fechadura entra em fila e falha do adapter vira pendência nomeada, não silêncio.
- **Aceite verificável:** PIN criado para o turno de terça 8h–12h falha às 12h31 e após revogação manual, com evento registrado nos dois casos.

### F4 · Pagamento da diária pelo app com comprovante (sem virar folha) — **2,0 sem-equipe**
**Dono C:** Design Patterns (+Database, Security) · **Épico:** E-FUN-08 · **Integra:** M55 pagamentos Bre-B / trilho externo do residente → `unit_worker_payment` da base (E-FUN-03).
- **Desenho:** o app orquestra a *intenção* e guarda o *comprovante*; o dinheiro sai da conta do residente para a conta/chave da trabalhadora pelo trilho dele — a plataforma não custodia, não retém, não compensa, não cobra % sobre diária (D-INV-04). Estados: `intencion → enviada → confirmada_trilho → registrada` (cria/atualiza `unit_worker_payment` com ack da base) ou `fallida/expirada`. Pagamento em espécie continua registro manual com ack (base). Texto de tela explícito: isto não é folha, não liquida PILA/prima, não substitui contrato. Gate jurídico 03 §3.10 antes de qualquer promessa de validade.
- **Tabelas delta:** nova `unit_worker_payment_intent` (**B**: engagement, valor, conceito, trilho, ref. externa, estado, comprovante ref. cofre); estendida `unit_worker_payment` (+`payment_intent_id`, `rail`, `external_ref`).
- **Contratos (4):** `PaymentIntentCreate`, `PaymentIntentConfirm`, `PaymentReceipt`, `PaymentIntentStatus`. Erros: `rail_unavailable`, `intent_expired`.
- **Rotas (4):** `POST /vinculos-laborales/:id/pagos/intenciones` · `POST /pagos/intenciones/:id/confirmar` · `GET /pagos/intenciones/:id` · `GET /pagos/:id/comprobante` (só partes/grant).
- **Telas:** 1 nova — TW-RES-08 pagar diária e comprovantes; seção em TW-TRA-02 (recebido + ack).
- **Eventos (3):** `payment_intent.created.v1` · `payment_intent.settled.v1` · `payment_intent.failed.v1` (sem valor no evento, D-INV-11).
- **Testes FUN2-T16..T20:** T16 intenção expirada não debita nem registra pagamento · T17 nenhum saldo interno/ retenção existe em schema ou rota (D-INV-04) · T18 evento e log sem valor nem chave Bre-B · T19 comprovante só às partes e grant escopado · T20 pagamento confirmado no trilho sem ack continua `sin_confirmar` (ack é da base, não do trilho).
- **Aceite verificável:** residente paga a diária por Bre-B pelo app, trabalhadora vê comprovante e dá ack; administração/consejo/portería consultam e recebem 0 linhas.

### F5 · Lembretes PILA / prima / afiliação — **1,0 sem-equipe**
**Dono C:** Database (+Design Patterns) · **Épico:** E-FUN-08 · **Integra:** M44 calendário de obrigações + M74 notificações (opt-in) + evidência da base.
- **Desenho:** regras genéricas versionadas por regime (diarista por dias × mensalista × interna) geram obrigações no M44 ligadas ao engagement: afiliação, PILA, prima (Ley 1788/2016), cesantías, dotação — cada lembrete com fonte e data, texto "confirme com seu contador", sem cálculo de valor e sem selo de cumprimento (D-INV-07; conteúdo final só após gate 01 §6/03 §3.10). Marcar "feito" anexa evidência opcional ao cofre (base) e silencia aquela ocorrência; não marcar **não** bloqueia acesso, pagamento nem gera denúncia — no máximo agregado C anonimizado.
- **Tabelas delta:** nova `unit_worker_reminder_rule` (catálogo versionado: regime, conceito, periodicidade, fonte, texto es-CO); estendida instância de obrigação do M44 (+`unit_worker_engagement_id`, classe B).
- **Contratos (2):** `ReminderRuleCatalog`, `ObligationMarkDone`. Erro: `reminder_rule_without_source` (regra sem fonte não publica).
- **Rotas (3):** `GET /vinculos-laborales/:id/obligaciones` · `POST /obligaciones/:id/marcar` · `PUT /vinculos-laborales/:id/recordatorios` (opt-in/canal).
- **Telas:** 1 nova — TW-RES-09 obrigações e lembretes do vínculo (calendário privado).
- **Eventos (2):** `obligation.due_soon.v1` · `obligation.marked_done.v1`.
- **Testes FUN2-T21..T23:** T21 lembrete sem fonte não é publicado nem enviado · T22 obrigação vencida não bloqueia credencial nem pagamento · T23 lembrete só ao empregador, opt-in M74, nunca à administração com nome.
- **Aceite verificável:** diarista por dias cadastrada gera lembretes de afiliação/PILA/prima com fonte citada; ignorar todos não altera em nada o acesso dela na portería.

### F6 · Substituição por falta via marketplace/agência — **1,5 sem-equipe**
**Dono C:** Design Patterns (+Security) · **Épico:** E-FUN-06 · **Integra:** novidade/ausência da base → M27 classe R ou empresa regime `empresa` → engagement temporário.
- **Desenho:** falta/permiso registrado (ou pedido manual) abre *solicitação de substituição* escopada (data, janela, tipo, tarefas mínimas) para marketplace/agência já vinculada; quem aceita ganha par F2+engagement **temporário e rotulado** (`source='substitucion'`), credencial só na janela, sem herdar histórico/avaliação/pagamento/chave permanente do substituído (D-INV-06). Ao fim da janela, engagement temporário vence e revoga sozinho (faixa A). A trabalhadora substituída não é penalizada no sistema por ter faltado — ausência é registro entre as partes (base §2.5), e a solicitação não expõe motivo da falta ao marketplace.
- **Tabelas delta:** nova `unit_worker_substitution_request` (A/B: engagement origem, janela, canal, estado, engagement temporário gerado); estendida `unit_worker_engagement` (+`substitution_of_engagement_id`, já tem `source` de F1).
- **Contratos (3):** `SubstitutionRequestCreate`, `SubstitutionAccept`, `SubstitutionStatus`. Erro: `substitution_window_past`.
- **Rotas (4):** `POST /vinculos-laborales/:id/sustituciones` · `POST /sustituciones/:id/aceptar` · `POST /sustituciones/:id/cancelar` · `GET /sustituciones/:id`.
- **Telas:** 1 nova — TW-RES-10 substituição do dia (pedir, acompanhar, encerrar); aceite do substituto reusa TW-TRA-03.
- **Eventos (3):** `substitution.requested.v1` · `substitution.filled.v1` · `substitution.expired.v1`.
- **Testes FUN2-T24..T29:** T24 temporário só ativa com aceite das partes · T25 substituto não lê histórico/avaliação/pagamento do substituído · T26 credencial do substituto morre no fim da janela sem ação manual · T27 motivo da falta não vai ao marketplace/agência · T28 agência troca pessoa = novo par, nunca troca silenciosa (base inv. 12) · T29 administração/portería veem só passagem classe A do substituto.
- **Aceite verificável:** diarista falta na quinta; residente pede substituição, substituta aceita, entra só na janela de quinta com PIN próprio e na sexta o acesso dela já não existe.

### F7 · Avaliação privada do residente (sem score público) — **0,5 sem-equipe**
**Dono C:** Security (+Design Patterns) · **Épico:** E-FUN-10 · **Integra:** nenhuma externa — é a *não-integração* desenhada (fecha W8/W11 do 03 §2.8 pelo lado privado).
- **Desenho:** nota e avaliação (ex.: 1–5 + texto) são memória privada do empregador, classe **B1** (subclasse mais estreita que B: só o empregador autor lê; nem grant classe R, nem a trabalhadora, nem outro empregador, nem marketplace). Fatos contestáveis (assistência, pagamento, ausência) continuam visíveis e contestáveis pela trabalhadora na base — o que é privado é a *opinião*, não o fato. Sem média entre casas, sem ranking, sem exportação, sem uso em substituição/marketplace (D-INV-05). Retenção segue a do engagement; anonimização apaga a nota.
- **Tabelas delta:** nova `unit_worker_private_note` (**B1**: engagement, autor, nota opcional, texto, criada/editada); policy de leitura só `employer_bond` autor — ausência de policy para todo o resto, inclusive grant.
- **Contratos (2):** `PrivateNoteUpsert`, `PrivateNoteList` (só autor). Erro: nenhum novo (404/0 linhas para não-autor, sem vazar existência).
- **Rotas (3):** `POST /vinculos-laborales/:id/notas-privadas` · `GET /vinculos-laborales/:id/notas-privadas` · `DELETE /notas-privadas/:id`.
- **Telas:** 0 novas — seção privada em TW-RES-04, rotulada "solo tú ves esto".
- **Eventos (1):** `private_note.recorded.v1` (sem conteúdo, sem nota).
- **Testes FUN2-T30..T33:** T30 outro empregador da mesma diarista recebe 0 linhas · T31 marketplace/substituição/agregado não leem nem derivam da nota · T32 grant classe R não abre B1 · T33 nota não aparece em exportação F14 nem em entrega a autoridade sem ordem específica registrada.
- **Aceite verificável:** residente avalia a diarista; ela, a vizinha que também a emprega, a administração e o marketplace consultam qualquer rota e não encontram a avaliação nem sinal derivado dela.

### F8 · Seguro/acidente: registro e acionamento — **1,0 sem-equipe**
**Dono C:** Database (+Security) · **Épico:** E-FUN-09 · **Integra:** novidade `accidente` da base + evidência/cofre M16 + M26 seguros (só o da PH, fronteira abaixo).
- **Desenho:** acidente/incidente vira registro estruturado entre as partes (fato, data/hora, local na unidade/zonas, atendimento, evidências no cofre) ligado à ausência da base, com *pacote de acionamento* exportável para ARL/EPS/seguradora do empregador (PDF/dossiê gerado, faixa B do agente) e checklist de prazos genérico com fonte. A plataforma **não** adjudica cobertura, não declara acidente de trabalho como ato, não assume SG-SST da unidade (M76 é da PH empregadora, 03 §1.4) e não mistura com apólice da copropiedad (M26): se o fato envolve área comum/terceiro, gera referência cruzada sem fundir os casos. Diagnóstico nunca entra (base inv. 11); só existência de incapacidade e dias.
- **Tabelas delta:** nova `unit_worker_incident` (**B**: engagement, tipo, fato, estado do acionamento, pacote ref. cofre, prazos); estendida `unit_worker_absence` (+`incident_id`).
- **Contratos (3):** `IncidentRegister`, `IncidentPacketExport`, `IncidentStatus`. Erro: `incident_without_engagement`.
- **Rotas (4):** `POST /vinculos-laborales/:id/incidentes` · `GET /vinculos-laborales/:id/incidentes` · `POST /incidentes/:id/paquete` · `PATCH /incidentes/:id` (estado, só partes).
- **Telas:** 1 nova — TW-RES-11 incidente e acionamento; seção em TW-TRA-02 (meu registro, contestar fato).
- **Eventos (3):** `incident.registered.v1` · `incident.packet_generated.v1` · `incident.closed.v1` (sem fato/diagnóstico no evento).
- **Testes FUN2-T34..T38:** T34 pacote só com dados do engagement, sem classe B de outra unidade · T35 agente prepara pacote, não declara cobertura (faixa C) · T36 diagnóstico ausente de schema, rota e pacote · T37 administração vê no máximo fato em área comum sem dado laboral · T38 trabalhadora contesta o fato registrado e a contestação congela sem apagar.
- **Aceite verificável:** queda da diarista na unidade gera registro, pacote para a ARL em um clique e checklist de prazos — e nenhum campo pede diagnóstico nem promete cobertura.

### F9 · Compras/reembolsos da unidade com teto — **1,5 sem-equipe**
**Dono C:** Design Patterns (+Database) · **Épico:** E-FUN-08 · **Integra:** cofre M16 (recibos) + F4 (reembolso pago) + OCR M48 opcional.
- **Desenho:** empregador define teto por período/categoria (mercado, farmácia, insumos da casa); trabalhadora registra compra com recibo (foto no cofre, OCR só sugere valor), empregador aprova/contesta, reembolso vira pagamento F4/registro da base com conceito `reembolso`. Adiantamento é registro entre as partes com teto e prestação de contas — **não** é crédito da plataforma, não gera cartão emitido pela GestiaPH, não desconta de salário automaticamente (desconto é ato humano fora do sistema; o sistema só registra o acordo). Compra acima do teto exige aprovação prévia registrada ou fica como gasto não autorizado contestável, nunca dívida automática da trabalhadora.
- **Tabelas delta:** nova `unit_worker_expense` (**B**: engagement, tipo `compra/adelanto/reembolso`, categoria, valor, recibo ref., estado, aprovação); estendida `unit_worker_engagement` (+`expense_limit_config` classe B).
- **Contratos (3):** `ExpenseRegister`, `ExpenseApprove`, `ExpenseLimitConfig`. Erros: `expense_over_limit`, `receipt_required`.
- **Rotas (4):** `POST /vinculos-laborales/:id/gastos` · `GET /vinculos-laborales/:id/gastos` · `POST /gastos/:id/aprobar` · `PUT /vinculos-laborales/:id/limite-gastos`.
- **Telas:** 1 nova — TW-RES-12 compras e reembolsos (teto, pendências); seção em TW-TRA-02 (registrar compra/recibo).
- **Eventos (3):** `expense.registered.v1` · `expense.approved.v1` · `expense.reimbursed.v1` (sem valor).
- **Testes FUN2-T39..T43:** T39 acima do teto sem aprovação prévia não vira reembolso automático · T40 nenhum desconto salarial automático existe em rota/job · T41 recibo e valores classe B: 0 linhas para admin/consejo/portería · T42 OCR errado é corrigível pelas partes, valor válido é o confirmado · T43 adiantamento sem prestação vira pendência nomeada, não bloqueio de acesso nem de pagamento.
- **Aceite verificável:** teto de mercado definido; compra com recibo dentro do teto é aprovada e reembolsada com comprovante F4; compra acima do teto pede aprovação e, sem ela, não gera dívida automática.

### F10 · Agenda da casa + tarefas/checklist do dia — **1,5 sem-equipe**
**Dono C:** Database (+Design Patterns) · **Épico:** E-FUN-07 · **Integra:** agenda do engagement (base) + M74 lembretes opt-in + F2 (checklist de turnover reusa).
- **Desenho:** modelos de tarefa recorrentes da casa (aseo, lavanderia, cocina, cuidado) geram instâncias do dia ligadas ao turno; conclusão é confirmação simples das partes (feito/não feito/remarcado com nota), **sem** cronômetro de produtividade, sem foto obrigatória, sem ponto por tarefa (D-INV-08; pontuação é M52 e aqui é regime D). Tarefa fora do escopo contratado exige aceite da trabalhadora registrado — agenda não vira ordem unilateral infinita. Checklist é da unidade: outra casa da mesma diarista não vê tarefas, horários nem notas.
- **Tabelas delta:** novas `unit_worker_task_template` (B: engagement, título, recorrência, escopo) e `unit_worker_task_instance` (B: data/turno, estado, confirmações, nota das partes).
- **Contratos (4):** `TaskTemplateUpsert`, `TaskDayList`, `TaskComplete`, `TaskReschedule`. Erro: `task_out_of_scope` (sem aceite).
- **Rotas (5):** `POST /vinculos-laborales/:id/tareas/modelos` · `GET /vinculos-laborales/:id/tareas?fecha` · `POST /tareas/:id/completar` · `POST /tareas/:id/reprogramar` · `GET /mis-tareas` (trabalhadora).
- **Telas:** 2 novas — TW-RES-13 agenda da casa e tarefas; TW-TRA-04 meu dia (tarefas e confirmações).
- **Eventos (3):** `task_day.generated.v1` · `task.completed.v1` · `task.rescheduled.v1`.
- **Testes FUN2-T44..T49:** T44 instância só nasce em dia de agenda/turno ativo · T45 tarefa fora de escopo sem aceite não entra no dia · T46 nenhum campo de tempo/produtividade/ponto em schema ou rota · T47 encerrar engagement cancela instâncias futuras (D-INV-03) · T48 casa A não lê tarefas da casa B da mesma diarista · T49 conclusão contestada fica registrada dos dois lados, sem sanção automática.
- **Aceite verificável:** segunda-feira gera o checklist da diarista; ela marca feito pelo link/app, residente confirma; nenhuma tela mostra "produtividade" nem compara com outra casa.

### F11 · Autorização para receber encomendas — **0,5 sem-equipe**
**Dono C:** Security (+Database) · **Épico:** E-FUN-07 · **Integra:** M4 paquetería + credencial/turno F3.
- **Desenho:** empregador autoriza a trabalhadora a retirar encomendas da unidade só durante o turno/janela, com escopo (qualquer pacote × só com código do residente) e revogação imediata; portería/paquetería vê autorização classe A da passagem ("autorizada a retirar para a unidade X até 12h"), nunca dado laboral. Retirada registra quem retirou e quando na minuta do M4; pacote de valor exige código por pacote se o residente configurar. Encerramento/suspensão mata a autorização na mesma transação (D-INV-03).
- **Tabelas delta:** 0 novas; estendida autorização de retirada do M4 (+`unit_worker_engagement_id`, janela derivada do turno, escopo/código).
- **Contratos (2):** `PackagePickupAuthorize`, `PackagePickupStatus`. Erro: `pickup_outside_window`.
- **Rotas (3):** `PUT /vinculos-laborales/:id/autorizacion-paquetes` · `DELETE /vinculos-laborales/:id/autorizacion-paquetes` · `GET /porteria/paquetes/autorizados` (só A, reusa M4).
- **Telas:** 0 novas — seção em TW-RES-02 (autorizações) e na tela de paquetería existente da portería.
- **Eventos (2):** `package_pickup.authorized.v1` · `package_pickup.revoked.v1` (retirada em si é evento do M4).
- **Testes FUN2-T50..T52:** T50 fora da janela a autorização não valida · T51 encerrar engagement revoga autorização na mesma transação · T52 portería não enumera outras unidades onde a mesma pessoa retira pacotes.
- **Aceite verificável:** diarista retira pacote às 10h dentro do turno com registro na minuta; às 13h, fora da janela, a paquetería não a vê como autorizada.

### F12 · Zonas comuns acompanhando criança/idoso — **1,0 sem-equipe**
**Dono C:** Security (+Database) · **Épico:** E-FUN-07 · **Integra:** M51 locação/reserva de espaços + política de passe da base + credencial F3.
- **Desenho:** niñera/cuidador acompanha criança/idoso em zona comum (parque, piscina, salão) com autorização do responsável legal escopada por zona, janela e acompanhado (referência mínima, sem dado de saúde), respeitando reserva/regra da zona do M51 e política de passe. O sistema autoriza a *presença acompanhada*; não rastreia a criança, não grava, não exige check-in contínuo (D-INV-08/09). Zona com regra própria (piscina com salva-vidas, academia com idade mínima) continua mandando: autorização M72 não fura regra da zona. Portería vê classe A: "acompanhante autorizada, zona parque, até 17h".
- **Tabelas delta:** nova `unit_worker_zone_grant` (A/B: engagement, zona, janela, acompanhado ref. mínima, autorizante responsável, estado).
- **Contratos (2):** `ZoneGrantCreate`, `ZoneGrantList` (projeção portería separada). Erro: `zone_rule_conflict`.
- **Rotas (3):** `POST /vinculos-laborales/:id/zonas` · `DELETE /zonas/:id` · `GET /porteria/zonas/hoy` (só A).
- **Telas:** 0 novas — seção em TW-RES-02 (autorizações) e TW-POR-01 (zonas de hoje).
- **Eventos (2):** `zone_grant.created.v1` · `zone_grant.revoked.v1`.
- **Testes FUN2-T53..T55:** T53 sem autorização do responsável não há grant · T54 grant não expõe dado de saúde/rotina da criança ou idoso à portería · T55 regra da zona (reserva/idade) prevalece sobre o grant.
- **Aceite verificável:** niñera entra no parque com a criança dentro da janela autorizada; fora dela, ou em zona não autorizada, a portería vê "sem autorização" sem ver motivo nem dado da criança.

### F13 · Emergência/contato — **0,5 sem-equipe**
**Dono C:** Security (+Design Patterns) · **Épico:** E-FUN-07 · **Integra:** M74 notificações + M3 portería + M6 comunicações.
- **Desenho:** contatos de emergência dos dois lados (da trabalhadora, da casa/criança/idoso) com escopo de visibilidade por contato, e botão/atalho de emergência para trabalhadora e residente que notifica residente + portería com contexto mínimo (unidade, quem acionou, hora) — sem localização contínua, sem gravação, sem dado médico além do que o titular declarar e selar para emergência. Acionamento é registro append-only; trote/erro se resolve com nota das partes, nunca com punição automática. Portería recebe o necessário para agir e nada da vida laboral.
- **Tabelas delta:** nova `unit_worker_emergency_contact` (B: engagement, lado, nome, telefone cifrado, escopo de visibilidade, selo de emergência); acionamento reusa `unit_worker_event` da base (tipo emergência).
- **Contratos (2):** `EmergencyContactUpsert`, `EmergencyTrigger`. Erro: `emergency_contact_without_scope`.
- **Rotas (3):** `PUT /vinculos-laborales/:id/contactos-emergencia` · `GET /vinculos-laborales/:id/contactos-emergencia` (escopado) · `POST /emergencia` (trabalhadora/residente).
- **Telas:** 0 novas — seção em TW-RES-02/TW-TRA-01 e alerta em TW-POR-01.
- **Eventos (2):** `emergency.triggered.v1` · `emergency.resolved.v1` (sem telefone/dado médico).
- **Testes FUN2-T56..T58:** T56 contato fora de escopo retorna 0 linhas (inclusive admin) · T57 acionamento notifica residente+portería sem dado classe B · T58 telefone cifrado em repouso e mascarado em log/evento.
- **Aceite verificável:** cuidadora aciona emergência; residente e portería recebem alerta com unidade e hora em segundos, e nenhum dos dois vê salário, avaliação ou telefone fora de escopo.

### F14 · Histórico/carta de recomendação exportável pelo trabalhador — **1,0 sem-equipe**
**Dono C:** Security (+Design Patterns) · **Épico:** E-FUN-10 · **Integra:** evidência/cofre M16 + grant classe R da base (leitura) + verificação pública mínima.
- **Desenho:** a trabalhadora monta e exporta o **próprio** histórico (vínculos, períodos, tipos de serviço, cursos que ela guardou) com divulgação seletiva por item e por destinatário, link/QR de verificação com hash e revogação; carta de recomendação é texto do empregador que ele assina/registra e **ela** decide anexar ou não. Avaliação privada F7, faltas, valores e notas do empregador **nunca** entram (D-INV-05/10). Empregador não exporta histórico dela para terceiro; marketplace só recebe o que ela compartilhar. Fecha a expansão W8 do 03 §2.8 pelo lado do consentimento dela, sem virar score portátil.
- **Tabelas delta:** nova `unit_worker_portable_record` (B da trabalhadora: itens selecionados, carta ref. cofre, hash, destinatário/escopo, vigência, revogação).
- **Contratos (3):** `PortableRecordBuild`, `ReferenceLetterSign`, `PortableRecordVerify` (público mínimo: válido/revogado + itens compartilhados). Erro: `export_without_worker_consent`.
- **Rotas (4):** `POST /mis-vinculos/exportacion` · `POST /vinculos-laborales/:id/carta-recomendacion` (empregador assina) · `DELETE /exportaciones/:id` (revogar) · `GET /verificar/:hash` (sem conta, só o compartilhado).
- **Telas:** 1 nova — TW-TRA-05 meu histórico e cartas (montar, compartilhar, revogar); seção em TW-RES-04 (escrever/assinar carta).
- **Eventos (4):** `portable_record.created.v1` · `portable_record.shared.v1` · `portable_record.revoked.v1` · `reference_letter.signed.v1`.
- **Testes FUN2-T59..T64:** T59 exportação só com consentimento e seleção da trabalhadora · T60 empregador não exporta histórico dela nem vê o que ela compartilhou com outro · T61 revogar mata o link/QR na hora · T62 nota privada F7 e valores ausentes de qualquer exportação · T63 verificação pública não enumera vínculos não compartilhados · T64 varredura final do delta: sem geolocalização contínua, câmera na unidade, biometria ou score em schema/rota/evento (D-INV-08).
- **Aceite verificável:** diarista compartilha histórico de 2 das 3 casas + 1 carta com uma nova empregadora via QR; a terceira casa, valores e avaliações não aparecem; revogar invalida o QR imediatamente.

## 3. Migration do delta em fatias (fila viva, sem slot prometido)

Mesmas regras da base 03 §3.9: um turno da fila viva por fatia, snapshot regenerado a partir da segunda, migration fora do journal até seu turno, policies `TO gestiaph_app` + `FORCE RLS` desde a primeira linha, feature flag por copropiedad desligada por padrão. Nenhum slot é prometido aqui; a ordem abaixo é dependência técnica, não reserva na fila.

| Fatia | Conteúdo | Depende de |
|---|---|---|
| F-FUN-5 | Extensões de turno/autorização: `access_credential`/`key_loan` (F3), autorização M4 (F11), `unit_worker_zone_grant` (F12), `unit_worker_emergency_contact` (F13) | F-FUN-2 (credencial/chave da base) |
| F-FUN-6 | Casa e obrigações: `unit_worker_task_template/instance` (F10), `unit_worker_reminder_rule` + obrigação M44 (F5) | F-FUN-1; M44/M74 (sem M74 degrada para in-app) |
| F-FUN-7 | Dinheiro sem folha: `unit_worker_payment_intent` + extensão de `unit_worker_payment` (F4), `unit_worker_expense` (F9) | F-FUN-3 (classe B da base); M55/trilho externo |
| F-FUN-8 | Marketplace e substituição: `unit_worker_hire_intent` (F1), `unit_worker_substitution_request` (F6), extensões M27/engagement | F-FUN-1; M27 classe R operável |
| F-FUN-9 | Estadia, incidente e portabilidade: `unit_worker_turnover_job` (F2), `unit_worker_incident` (F8), `unit_worker_private_note` (F7), `unit_worker_portable_record` (F14) | F-FUN-3; evento check-out M79 (F2) |

Seed delta (es-CO, mesmo conjunto demo da base): +8 cenários sobre os 12 do 03 §3.7 — contratação marketplace aceita/recusada, turnover de estadia curta, PIN de turno expirado, diária paga por Bre-B com ack, substituição de quinta-feira, compra acima do teto contestada, niñera autorizada no parque, carta compartilhada e revogada. Testes cross-tenant/cross-residente do delta entram na suíte da base (FUN2-T05/T30/T41/T48/T52/T56 são os IDOR nomeados).

## 4. Recusadas presumidas (com motivo — não reabrir sem decisão do Julio + gate)

| # | Recusada | Motivo |
|---|---|---|
| R1 | **Score público / ranking / lista negra** de trabalhador (incl. média de avaliações entre casas, "sinal" para marketplace) | Regime D do M52 já decidido; score de empregado doméstico visível a terceiros é vigilância, discriminação potencial e risco de a plataforma virar intermediária que classifica mão de obra. Avaliação existe só privada (F7) e histórico só exportado por ela (F14) |
| R2 | **Folha de pagamento** (liquidar salário, PILA, prima, cesantías, nómina electrónica, desconto em folha) | ADR-007/paridade e fronteira 01 §4: plataforma que liquida vira parte laboral. F4/F5 registram, lembram e exportam para o contador do residente; cálculo com efeito só após gate jurídico e, mesmo assim, como export/integração externa |
| R3 | **Geolocalização contínua** da trabalhadora (GPS no app, cerca virtual, rota) | Desproporcional para trabalho dentro de uma unidade, dado sensível Ley 1581, e desnecessário: presença é `access_event` da portería + confirmação das partes. Nem "só durante o turno" — turno dentro de casa não precisa de GPS |
| R4 | **Câmera/microfone dentro da unidade** (verificação de limpeza por vídeo, escuta, reconhecimento facial) | Intimidade da casa e da trabalhadora; foto opcional de comprovação F2 é ato das partes sobre unidade vazia, não vigilância. Câmera de área comum é M71/vigilância da PH e não alimenta avaliação de trabalhador |
| R5 | Cartão de crédito/adiantamento salarial emitido ou garantido pela plataforma | Vira crédito e custódia (D-INV-04); F9 é teto + registro + reembolso entre as partes |
| R6 | Chat monitorado / leitura de conversa residente×trabalhadora para "qualidade" | Vigilância de comunicação privada sem base; contestação usa registro das partes, não interceptação |
| R7 | Bloquear acesso/pagamento por lembrete vencido, nota baixa ou compra contestada | Sanção automática sobre quem não decidiu o fato (base W12); consequência é humana e fora do agente |

## 5. Épicos do delta, totais e corte vendável

Estimativa em **sem-equipe** (semana de time completo C+B+A+Worker da disciplina dona, com testes/seed/docs), incremental sobre a base E-FUN-01..05 e sobre os vizinhos nomeados (M27/M44/M55/M74/M79) — sem eles, o épico correspondente degrada ou espera, não se finge pronto.

| Épico | Funcionalidades | Dono C | Depende | Sem-equipe |
|---|---|---|---|---|
| E-FUN-06 Marketplace → acesso pronto + substituição | F1 (2,0) + F6 (1,5) | Design Patterns | E-FUN-01, M27 classe R | **3,5** |
| E-FUN-07 Turno e casa autorizada | F3 (1,0) + F10 (1,5) + F11 (0,5) + F12 (1,0) + F13 (0,5) | Security | E-FUN-01/02, M4, M51 | **4,5** |
| E-FUN-08 Dinheiro sem folha + formalidade lembrada | F4 (2,0) + F5 (1,0) + F9 (1,5) | Design Patterns | E-FUN-03, M44, M55, M74 | **4,5** |
| E-FUN-09 Estadia curta + proteção | F2 (1,5) + F8 (1,0) | Database | E-FUN-01/03, M79 check-out | **2,5** |
| E-FUN-10 Confiança privada e portabilidade | F7 (0,5) + F14 (1,0) | Security | E-FUN-03, M16 cofre | **1,5** |
| **Total do delta** | 14 funcionalidades | | | **16,5** |

**Totais crus:** delta = 13 tabelas novas + 8 superfícies estendidas · 38 contratos · 51 rotas · 11 telas novas · 36 eventos · 64 testes · 5 épicos · **16,5 sem-equipe**. M72 somado (base 03 + delta) = 23 tabelas novas + 13 estendidas · 58 contratos · 79 rotas · 25 telas · 112 testes · 10 épicos · **27,5 sem-equipe**.

**Corte vendável do delta = F3 + F5 + F10 + F11 + F13 = 4,5 sem-equipe** (PIN por turno, lembretes de formalidade, agenda/tarefas do dia, encomendas autorizadas, emergência) sobre o corte da base (5,0) = **9,5 combinado**. É o pacote que o residente sente toda semana sem depender de marketplace (M27), trilho de pagamento (M55) nem estadia curta: a diarista entra só no turno, sabe o que fazer, retira o pacote, a casa é lembrada do PILA/prima e emergência funciona. Primeiro incremento pós-corte: F4 pagamento da diária (+2,0) quando o trilho Bre-B estiver operável no piloto; F1/F6 quando o marketplace classe R tiver oferta real no conjunto. F7/F14 (confiança/portabilidade) fecham o delta — valor alto para a trabalhadora, mas exigem contestação madura da base.

**Ondas (recomendação, backlog não editado):** corte do delta junto ao corte da base (fim da Onda 1 se antecipado, senão B2.7/Onda 2); E-FUN-08 na Onda 2 com M44/M74; E-FUN-06 com a vitrine classe R (Onda 2/3); E-FUN-09 onde houver estadia curta no piloto; E-FUN-10 por último dentro do M72.

## 6. Decisões que são do Julio (nenhuma trava o corte do delta)

1. Confirmar a lista presumida F1–F14 contra o 04a/04b final dos times irmãos (premissa §0) — item recusado lá sai daqui por delta de delta, sem retrabalho nas fronteiras.
2. F4: trilho inicial Bre-B (M55) ou só registro+comprovante de transferência externa no primeiro incremento.
3. F2: foto de comprovação de turnover ligada no piloto (duplo consentimento) ou desligada por padrão.
4. F14: carta de recomendação com assinatura eletrônica simples registrada ou só texto assinado no app — gate jurídico decide o peso que se promete.

---

*Assinado: **Database C + Design Patterns C + Security C** · Coordenação Lume · 2026-12-12. Nenhum outro arquivo foi alterado; 04a/04b não existiam na leitura (premissa declarada no §0).*

**Nota de reconciliação (pós-escrita):** 04a e 04b apareceram na pasta durante a escrita deste delta e foram conferidos ao fechar. Alinhamento: substituição (04b #4 entra = F6), compras/reembolsos (#21 entra = F9), escrow recusado (#20 = D-INV-04/R5), vigilância contínua recusada (#57 = R3/R4), lembretes no corte (#25/#35 = F5 no corte §5). Divergência de classificação, não de desenho: contratar pelo marketplace é **expansão com gate** no 04b #1 (intermediação/SPE) — aqui F1/E-FUN-06 já está fora do corte e depende de M27 operável; tratar o gate SPE como pré-requisito do épico. Trilho de pagamento (04b §6.2) segue como decisão/gate, igual à decisão 2 do §6 acima.
