---
modulo: M76
estado: planejado
completude: 0
dono: SD
prioridade: P2
---

# M76 SG-SST y seguridad laboral

> **Estado auditado (2026-12-12):** `planejado` · 0% · P2 · dono SD (+FDE) —
> módulo novo do catálogo final de 77 (blueprint 01 §2.4, ideia B23, épica
> E11/B2.5, Onda 2). **Zero código**: nenhum arquivo em `apps/` ou
> `packages/` menciona SG-SST/`sst_` (grep em `main` `ec9cb33b`,
> 2026-12-12). Esta spec nasce completa (escopo inteiro, sem recorte) e
> `bloqueado` pelos gates legais da seção 2 — documentar não é liberar.
> Status de preparação: `bloqueado` (documentado; gates de asesor/especialista
> SST pendentes). Jurisdição: `CO` (Decreto 1072/2015, Resolución 0312/2019
> citados nas fontes); expansão por pacote de país, nunca ramo no núcleo.

Fontes: [blueprint 01 §1.6/§2.4](../../desenhos/2026-12/blueprint/01-visao-papeis-modulos.md) ·
[blueprint 03 §3.6/E11](../../desenhos/2026-12/blueprint/03-servicos-dinheiro-legal.md) ·
[cobertura G-B6](../../desenhos/2026-12/cobertura/02-matriz-dinheiro-pessoas-legal.md) ·
[spec-b2-seguros-patrimonio-sgsst](../../desenhos/2026-12/blueprint/spec-b2-seguros-patrimonio-sgsst.md).
Fronteiras: não é folha/PILA (M52/M39 + export externo, ADR-007), não é
manutenção (M11 executa a OT; M76 autoriza/bloqueia por SST), não é pontuação
de colaboradores (M52 consome fatos, nunca o inverso para punir), não é
consultoria SST (especialista parceiro assina o conteúdo técnico).

## 1. Escopo

**Entra** — a obrigação da copropiedade **empregadora/contratante** operável
ponta a ponta, configurada por tamanho/risco (padrões mínimos por faixa
`[PENDENTE-ASESOR]`):

- Programa SG-SST por empregador (copropiedade, administradora ou empresa
  contratada — quem emprega responde): política, objetivos, responsável
  (vigia/comitê conforme faixa), autoavaliação e plano de melhoria.
- Matriz de perigos e avaliação de riscos por posto/área/tarefa, ligada aos
  check-points QR/NFC e aos ativos (M11/M23), com controles e responsáveis.
- Plano anual de trabalho: itens com responsável, prazo, evidência (M16) e
  fechamento auditado (M34); vencimentos publicados no calendário M44.
- Comitês: COPASST/vigia SST e comitê de convivencia laboral — composição,
  atas, reuniões e compromissos (limiares de obrigatoriedade
  `[PENDENTE-ASESOR]`).
- Capacitação: plano, sessões, presença e registro por colaborador.
- Exames médicos ocupacionais (ingresso, periódico, retiro, pós-incapacidade):
  **só estado, tipo, data e vencimento — diagnóstico não tem coluna para
  existir**; aptidão registrada como estado emitido pelo prestador, sem
  detalhe clínico.
- EPP/dotação: catálogo por posto, entrega assinada, reposição e vencimento.
- Incidentes/acidentes de trabalho e doença laboral (registro): relato,
  investigação, ações corretivas, reporte à ARL/autoridade registrado
  (prazos `[PENDENTE-ASESOR]`); gravidade legal nunca classificada por agente.
- Verificação SST de contratistas: seguridade social (PILA do contratista),
  pólizas e SG-SST vigentes como **condição** para ordem de trabalho (M11) e
  contrato (M16/M43); altura e elétrico sem verificação não autorizam.
- Indicadores mínimos e semáforo SST (junto a póliza/ascensor/contratos) para
  administradora e consejo; auditoria anual e revisão pela direção registradas.
- Gestão de mudanças e plano de emergência (brigada, simulacros) como itens
  do plano com evidência — o plano de emergência detalhado é do M21; aqui
  vive o registro de cumprimento.

**Não entra:** folha, liquidação de PILA/nómina electrónica (externo,
ADR-007); diagnóstico, história clínica ou qualquer dado de saúde além de
estado/vencimento; consultoria SST própria da plataforma (conteúdo técnico é
do especialista parceiro); execução física de vigilância/aseo/jardinería
(orquestrar, não executar); sanção disciplinar (catálogo de faltas/M52, com
devido processo — fato SST nunca gera punição automática); promessa comercial
de "cumprimento garantido" antes do gate G-M76-ASESOR.

**Público:** administradora e admin_ph (opera), consejo (indicadores e
assinatura), colaborador (o próprio), contratista e especialista SST
parceiro (profissional-condomínio, comprova/assina), residente (só aviso de
obra/risco que o afeta, via SAC).

**Decisões de plataforma aplicadas:** D6 — lembretes (exame, capacitação,
vencimento de verificação) saem pelo M74; WhatsApp é a biblioteca **não
oficial Baileys** (nunca API oficial), número da administradora/condomínio,
opt-in por finalidade e fallback email/push; **nenhum conteúdo de saúde ou de
incidente trafega por WhatsApp**, só aviso genérico com link ao app. D19 —
presença em capacitação, entrega de EPP e inspeção de posto podem ser
provadas por QR/NFC **lidos pelo app da plataforma** (leitura fora do app não
conta como prova). D20 — exames, EPP e especialista são custo do empregador
via orçamento/CxP do condomínio (M45/M35); **nunca cobrança ao colaborador
no app** e nenhum pagamento a terceiro pelo trilho do residente. D21 — aviso
a residente (obra, risco, interdição de área) nasce como registro no SAC
(M33) antes/junto do envio, com transcrição se houver voz; a relação
empregador↔colaborador não é SAC de residente e vive neste módulo, sem
canal paralelo informal.

## 2. Bloqueios

Estado vigente de cada gate: [decisoes-autonomas.md](../../programa/gates/decisoes-autonomas.md);
abaixo é cópia datada de 2026-12-12. Se divergirem, vale o registro canônico.

| Gate | Estado | Efeito neste módulo |
|---|---|---|
| G-M76-ASESOR-SST | `abierto` `[PENDENTE-ASESOR]` | Especialista SST CO valida matriz/plano/padrões mínimos por tamanho/risco (Decreto 1072/2015, Res. 0312/2019) antes de vender cumprimento; sem ele, módulo é registro, não promessa legal |
| G-M76-ASESOR-LABORAL | `abierto` `[PENDENTE-ASESOR]` | Prazos de reporte de acidente à ARL/MinTrabajo, limiares COPASST/convivencia, periodicidade de exames e retenção de registros ocupacionais são dado de jurisdição, não constante |
| G-TENANT | `en progreso` | RLS regra C e isolamento cross-tenant são pré-condição de qualquer tabela nova (seção 5) |
| G-COMPLIANCE-AUDIT | `en progreso` | Fechamento de plano, investigação e bloqueio de OT exigem trilha append-only M34 |
| M74 (gargalo) | WhatsApp/push zerados na auditoria | Lembrete SST depende do M74 com D6; sem M74, só aviso in-app/email |
| M52/M39 | equipe/assistência parciais | Colaborador, posto e turno vêm do M52/M39; M76 não duplica cadastro de pessoas |

## 3. Atores, permissões e matriz de partes

Legenda: `✔` permitido; `✖` negado; `✔ próprio` só o próprio registro.

| Ação | residente | admin_ph / administradora | consejo (presidente/consejero) | colaborador (staff) | contratista (prof-C) | especialista SST (prof-C) | plataforma (support) | agente IA |
|---|---|---|---|---|---|---|---|---|
| Ver programa, matriz e plano do conjunto | ✖ | ✔ | ✔ | ✔ (resumo do posto) | ✖ | ✔ (escopo contratado) | S auditada | ✖ |
| Criar/editar item do plano, matriz, comitê | ✖ | ✔ | ✖ (assina) | ✖ | ✖ | ✔ propõe/assina conteúdo | ✖ | propõe, não fecha |
| Registrar exame (estado/vencimento) | ✖ | ✔ | ✖ (agregado) | ✔ próprio (leitura) | ✖ | ✖ | ✖ | ✖ |
| Entregar/confirmar EPP | ✖ | ✔ | ✖ | ✔ próprio (assina recebimento) | ✖ | ✖ | ✖ | ✖ |
| Reportar incidente | ✔ (risco que o afeta, via SAC) | ✔ | ✔ | ✔ | ✔ (o próprio) | ✖ | ✖ | ✖ |
| Investigar e fechar incidente | ✖ | ✔ com responsável SST | ✔ leitura | ✖ | ✖ | ✔ parecer técnico | ✖ | ✖ (`HUMAN_ONLY`) |
| Enviar comprovação de contratista | ✖ | ✔ (valida) | ✖ | ✖ | ✔ próprio | ✖ | ✖ | ✖ |
| Autorizar OT de altura/elétrico | ✖ | ✔ se verificação vigente (RN-6) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ nunca |
| Ver indicadores | ✖ | ✔ multi-conjunto | ✔ do conjunto | ✖ | ✖ | ✔ escopo | S mascarada | ✖ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Colaborador (porteiro, todero, aseo, vigilância) | trabalhar sem se lesionar; privacidade de saúde | exame/EPP/capacitação próprios; ver o próprio registro; reportar risco sem retaliação | usar EPP, assistir capacitação, reportar incidente | o próprio + resumo do posto | assina recebimento de EPP; reporta | nada (D20) | registro errado via admin_ph/SAC interno; fato SST não vira sanção automática |
| Copropiedade empregadora | cumprir a lei sem multa nem acidente | exigir comprovação de contratista; indicadores | financiar programa, exames e EPP; manter comitês | tudo do conjunto | aprova plano e orçamento (assembleia/consejo) | cuota vía presupuesto/CxP (D20) | cobrança do especialista via contrato |
| Administradora | carteira sem vencimento SST oculto | semáforo multi-conjunto agregado | operar plano, lembretes no horário permitido | conjuntos que administra | fecha item com evidência | assinatura SaaS (M60) | via SAC/contrato com o conjunto |
| Consejo | fiscalização sem gerir o dia a dia | indicadores, atas, assinatura quando exigida | não substituir especialista nem inspeção | indicadores e plano | assina revisão pela direção | — | aponta vencimento oculto; pede auditoria |
| Residente | obra/área comum segura | aviso prévio de obra/risco (SAC, D21) | respeitar interdição e EPP de visitante quando aplicável | aviso que o afeta | assembleia (orçamento) | cuota (D20) | PQRS/SAC |
| Contratista (empresa/prof-C) | ser contratado sem burocracia duplicada | ver o que falta comprovar e o prazo | manter PILA/pólizas/SST vigentes; reportar incidente próprio | a própria comprovação | envia/renova comprovação | os próprios custos de cumprimento | bloqueio de OT com motivo e evidência exigida |
| Especialista SST parceiro (prof-C) | assinar conteúdo técnico com trilha | acesso escopado ao conjunto contratado | responder tecnicamente pelo que assina | escopo contratado | parecer, matriz, plano (conteúdo) | — (recebe via CxP do condomínio) | divergência registrada, nunca edição silenciosa |
| ARL / MinTrabalho / autoridade | prevenção e reporte tempestivo | receber reporte e export | fiscalizar (externo, não usuária do SaaS) | export/reporte gerado | decide fora da plataforma | — | devido processo externo |
| Plataforma (GestiaPH) | vender registro operável, não consultoria | support session auditada e mascarada | nunca armazenar diagnóstico; nunca prometer cumprimento sem gate | S mascarada | nada do mérito SST | — | — |

## 4. Histórias e regras de negócio

- **US-1** Como admin_ph, quero configurar o programa SG-SST do conjunto por
  faixa de tamanho/risco, para saber exatamente quais padrões mínimos se
  aplicam sem interpretar a norma sozinho.
  **Aceite:** programa criado com faixa, responsável nomeado e itens do plano
  gerados da configuração da faixa; faixa sem validação do especialista exibe
  aviso es-CO "Configuración pendiente de validación del especialista SST" e
  não emite selo de cumprimento.
- **US-2** Como responsável SST, quero manter a matriz de perigos por
  posto/área ligada a check-points, para que inspeção e controle tenham prova.
  **Aceite:** perigo sem controle/responsável não fecha; leitura QR/NFC pelo
  app (D19) registra inspeção com autor, hora `America/Bogota` e posto.
- **US-3** Como administradora, quero semáforo SST multi-conjunto com
  vencimentos (exame, EPP, capacitação, verificação de contratista, plano),
  para nenhum vencimento legal ser descoberto por acaso.
  **Aceite:** vencimento em 60/30/15 dias gera evento e lembrete M74 (D6) ao
  responsável; item vencido aparece vermelho no semáforo e no M44.
- **US-4** Como colaborador, quero ver meu exame, EPP e capacitações e assinar
  o recebimento do EPP, para comprovar o que recebi e quando vence.
  **Aceite:** colaborador só vê o próprio registro (cross-role testado);
  assinatura de recebimento fica com data/hora e item; nenhum diagnóstico é
  exibido porque nenhum é armazenado (RN-2).
- **US-5** Como admin_ph, quero registrar exame ocupacional só com estado e
  vencimento, para cumprir sem virar depositário de dado clínico.
  **Aceite:** formulário e API rejeitam campo de diagnóstico/observação
  clínica (`422 clinical_data_forbidden`); exame vencido alerta e marca o
  poste, sem bloquear salário nem gerar sanção.
- **US-6** Como admin_ph, quero que OT de altura/elétrico de contratista sem
  verificação vigente seja rejeitada pelo sistema, para o risco não depender
  de memória.
  **Aceite:** `POST` de OT (M11) com contratista vencido retorna
  `409 contractor_compliance_expired` com o item faltante; renovar a
  comprovação libera sem intervenção manual no banco.
- **US-7** Como colaborador ou residente, quero reportar incidente/risco em
  menos de um minuto, para o fato nascer registrado com hora e lugar.
  **Aceite:** relato cria incidente `reported` com autor, poste/área e foto
  opcional; residente reporta via SAC (D21) e o registro SST referencia o
  radicado SAC; acidente com lesão escala para humano nomeado de imediato.
- **US-8** Como responsável SST, quero investigar incidente com ações
  corretivas e prazos, para fechar com evidência e não com opinião.
  **Aceite:** fechamento exige investigação, ação corretiva ou justificativa
  assinada e registro de reporte à ARL quando aplicável `[PENDENTE-ASESOR]`;
  agente IA não classifica gravidade legal nem fecha incidente.
- **US-9** Como consejo, quero indicadores agregados e a revisão pela direção
  assinável, para fiscalizar sem acessar dado de saúde individual.
  **Aceite:** painel do consejo não expõe exame/EPP por pessoa (só contagens
  e vencimentos agregados); revisão assinada entra na trilha M34.
- **US-10** Como especialista SST parceiro, quero assinar matriz/plano do
  conjunto contratado com trilha, para responder pelo conteúdo técnico.
  **Aceite:** assinatura (M36) vincula versão do documento, autor e conjunto;
  edição posterior cria nova versão e invalida o selo até nova assinatura.

**Regras de negócio**

- **RN-1** Quem emprega responde: todo registro carrega `employer_kind`
  (`coproperty`/`management_company`/`contractor_company`) e o empregador;
  administradora que só administra não vira empregadora por operar a tela.
- **RN-2** Diagnóstico não existe: sem coluna, sem campo livre clínico, sem
  anexo de história clínica; exame é estado (`fit`/`fit_with_restrictions`/
  `unfit`/`pending`) emitido pelo prestador `[PENDENTE-ASESOR]` quanto aos
  estados admissíveis e ao tratamento de restrição.
- **RN-3** Padrões mínimos, prazos, limiares de comitê e periodicidades são
  **dado por jurisdição** (`country_code` + fonte + vigência), nunca constante
  no código; valor sem fonte validada fica `[PENDENTE-ASESOR]` e a UI o
  rotula como pendente de validação.
- **RN-4** Item do plano só fecha com evidência (M16) e autor; fechar sem
  evidência é impossível na API, não só escondido na UI.
- **RN-5** Vencimento gera alerta 60/30/15 (fonte: spec-b2) e evento M73;
  lembrete respeita opt-in e horário permitido (Ley 2300) via M74/D6.
- **RN-6** OT/contrato de tarefa de alto risco (altura, elétrico e demais
  classes configuradas `[PENDENTE-ASESOR]`) exige `contractor_compliance`
  vigente na data da execução; vencimento durante a execução suspende novas
  OTs e alerta, sem apagar o histórico.
- **RN-7** Incidente com lesão escala para humano nomeado e registra reporte
  externo; classificação de gravidade legal e decisão de sanção são
  `HUMAN_ONLY` — agente propõe rascunho, nunca decide.
- **RN-8** Fato SST (exame vencido, ausência em capacitação, incidente) nunca
  gera punição, desconto ou ponto negativo automático; qualquer consequência
  disciplinar segue o catálogo de faltas com devido processo (M52).
- **RN-9** Dado individual de saúde/estado é visível só para admin_ph
  autorizado, o próprio colaborador e o especialista no escopo; consejo e
  administradora L1 veem agregado (Ley 1581, ligação M77).
- **RN-10** Retenção de registros ocupacionais segue regra por jurisdição
  `[PENDENTE-ASESOR]` executada via M77; supressão nunca apaga registro com
  obrigação legal de guarda.
- **RN-11** Aviso a residente sobre obra/risco nasce no SAC (D21) e referencia
  o item SST; contato de saída sem registro SAC é defeito, não atalho.
- **RN-12** Nenhuma cobrança ao colaborador ou a terceiro pelo app (D20);
  custo SST é CxP/orçamento do condomínio ou custo próprio do contratista.

## 5. Modelo de dados

Convenções de todas as tabelas: `id uuid PK`, `coproperty_id uuid NOT NULL`
(chave de tenant), `country_code char(2) NOT NULL` (ISO 3166-1 alpha-2; `CO`
nesta fase), `created_at timestamptz NOT NULL`, `updated_at timestamptz NOT
NULL`, `created_by uuid NOT NULL`. **RLS regra C obrigatória**: `ENABLE` +
`FORCE ROW LEVEL SECURITY`, policy `TO gestiaph_app` (nunca `TO public`) com
`USING`/`WITH CHECK` por `coproperty_id = current_setting('app.coproperty_id')::uuid`,
FK composta `(coproperty_id, id)` nas referências entre tabelas do módulo.
Migration só no slot confirmado da fila viva. Nomes planejados; nada existe.

### `sst_program`
| Coluna | Tipo | Nulo | PII |
|---|---|---|---|
| employer_kind | text enum RN-1 | não | não |
| employer_ref_id | uuid | não | não |
| size_band / risk_band | text (config jurisdição) | não | não |
| policy_document_id | uuid (M16) | sim | não |
| responsible_person_id | uuid (M52) | sim | sim |
| validation_status | text `pending_specialist`/`validated` | não | não |
| validated_by / validated_at | uuid / timestamptz | sim | sim |

Único: `(coproperty_id, employer_kind, employer_ref_id)` ativo.

### `sst_risk_matrix_item`
| Coluna | Tipo | Nulo | PII |
|---|---|---|---|
| program_id | uuid FK composta | não | não |
| work_post_id / area_ref | uuid (M52) / text | sim | não |
| hazard_kind / hazard_description | text | não | não |
| risk_level | text (config) | não | não |
| control_description / control_kind | text | não | não |
| checkpoint_ref | uuid (check-point QR/NFC) | sim | não |
| responsible_person_id / review_due_on | uuid / date | não | sim/não |

### `sst_annual_plan_item`
| Coluna | Tipo | Nulo | PII |
|---|---|---|---|
| program_id | uuid FK composta | não | não |
| item_kind | text (capacitação, inspeção, simulacro, auditoria, revisão, mudança, outro) | não | não |
| title_es_co | text | não | não |
| responsible_person_id / due_on | uuid / date | não | sim/não |
| status | text `planned`/`in_progress`/`done`/`overdue`/`cancelled` | não | não |
| evidence_document_id | uuid (M16) | sim (obrigatório p/ `done`, RN-4) | não |
| closed_by / closed_at | uuid / timestamptz | sim | sim |

Índice: `(coproperty_id, status, due_on)`.

### `sst_committee` e `sst_committee_member`
`sst_committee`: `program_id`, `committee_kind`
(`copasst`/`vigia`/`convivencia`), `term_starts_on`, `term_ends_on`,
`minutes_document_id` (M16, nulo). `sst_committee_member`: `committee_id` FK
composta, `person_id` (PII sim), `side` (`employer`/`worker`), `role_in_committee`.

### `sst_training_record`
| Coluna | Tipo | Nulo | PII |
|---|---|---|---|
| plan_item_id | uuid FK composta | sim | não |
| person_id | uuid (M52) | não | sim |
| topic_es_co / delivered_on / expires_on | text / date / date | não/sim | não |
| attendance_proof | text `app_qr`/`app_nfc`/`signature` (D19) | não | não |
| provider_ref | text | sim | não |

### `sst_medical_exam_status` (RN-2: sem diagnóstico)
| Coluna | Tipo | Nulo | PII |
|---|---|---|---|
| person_id | uuid (M52) | não | sim |
| exam_kind | text `entry`/`periodic`/`exit`/`post_disability` | não | não |
| fitness_status | text enum RN-2 | não | sim (dado de saúde, acesso RN-9) |
| performed_on / expires_on | date | não | não |
| provider_name | text | não | não |
| certificate_document_id | uuid (M16, só certificado de aptidão) | sim | sim |

Proibido por desenho: coluna de diagnóstico, observação clínica ou anexo de
história clínica; payload com esses campos é rejeitado (US-5).

### `sst_ppe_delivery`
`person_id` (PII), `ppe_kind`, `work_post_id`, `delivered_on`,
`expires_on`/`replace_due_on`, `received_signature_ref` (M36),
`delivery_proof` (`app_qr`/`app_nfc`/`signature`, D19), `returned_on` nulo.

### `sst_incident`
| Coluna | Tipo | Nulo | PII |
|---|---|---|---|
| reported_by / involved_person_id | uuid | não / sim | sim |
| incident_kind | text `incident`/`accident`/`occupational_disease_report`/`near_miss` | não | não |
| occurred_at / area_ref / description | timestamptz / text / text | não | sim (relato) |
| sac_ticket_ref | uuid (M33, D21) | sim | não |
| investigation_status | text `reported`/`investigating`/`closed` | não | não |
| corrective_action / corrective_due_on | text / date | sim | não |
| external_report_ref / external_reported_at | text / timestamptz | sim | não |
| closed_by / closed_at | uuid / timestamptz | sim | sim |

Sem campo de gravidade legal preenchível por agente (RN-7); gravidade é
registro humano com fonte `[PENDENTE-ASESOR]`.

### `contractor_compliance`
| Coluna | Tipo | Nulo | PII |
|---|---|---|---|
| contractor_id | uuid (M24/M43) | não | não |
| check_kind | text `social_security_pila`/`insurance_policy`/`sst_program`/`height_certification`/`electrical_certification` | não | não |
| status | text `valid`/`expired`/`pending_review`/`rejected` | não | não |
| valid_from / valid_until | date | não | não |
| evidence_document_id | uuid (M16) | não | não |
| reviewed_by / reviewed_at | uuid / timestamptz | sim | sim |

Único parcial: um registro `valid` por `(coproperty_id, contractor_id,
check_kind)`; índice `(coproperty_id, contractor_id, valid_until)`.

### `sst_indicator_snapshot`
`program_id`, `period` (date, mês), `indicators` jsonb (contagens agregadas,
sem PII), `computed_at`. Alimenta consejo/administradora sem expor pessoa.

## 6. API

Base `/v1`, tenant resolvido da sessão (nunca do corpo), erros no envelope
padrão (`code` estável + mensagem es-CO). Escrita sem efeito financeiro: sem
`Idempotency-Key` obrigatório, exceto fechamento de plano/incidente, que
aceita a chave e é idempotente por `(id, status)`.

| Método e caminho | Papéis | Entrada → resposta | Erros |
|---|---|---|---|
| `POST /v1/sst/programs` | admin_ph | faixa/empregador → programa + itens gerados | 422 `unknown_size_band`, 409 `program_exists` |
| `GET /v1/sst/programs/:id` | admin_ph, consejo, especialista escopado | → programa, validação, semáforo | 404 cross-tenant |
| `POST /v1/sst/risk-matrix-items` | admin_ph, especialista | perigo/controle/posto → item | 422 `control_required` |
| `POST /v1/sst/plan-items` | admin_ph | item do plano → item | 422 `due_date_required` |
| `POST /v1/sst/plan-items/:id/close` | admin_ph | evidência M16 → item `done` | 422 `evidence_required` (RN-4), 409 `already_closed` |
| `POST /v1/sst/committees` · `POST /v1/sst/committees/:id/members` | admin_ph | comitê/membro → registro | 422 `term_invalid` |
| `POST /v1/sst/training-records` | admin_ph | pessoa/tema/prova D19 → registro | 422 `attendance_proof_required` |
| `POST /v1/sst/medical-exam-statuses` | admin_ph | estado/vencimento → registro | 422 `clinical_data_forbidden` (RN-2) |
| `GET /v1/sst/my-records` | colaborador | → exames/EPP/capacitações próprios | 403 se pedir de outro |
| `POST /v1/sst/ppe-deliveries` · `POST /v1/sst/ppe-deliveries/:id/confirm-receipt` | admin_ph · colaborador próprio | entrega/assinatura → registro | 409 `already_confirmed` |
| `POST /v1/sst/incidents` | admin_ph, colaborador, contratista, residente via SAC | relato → incidente `reported` | 422 `description_required` |
| `POST /v1/sst/incidents/:id/investigate` · `POST /v1/sst/incidents/:id/close` | responsável SST/admin_ph | investigação/ação → fechado | 422 `corrective_action_required`, 403 agente |
| `POST /v1/contractors/:id/compliance` | contratista próprio, admin_ph | comprovação+evidência → `pending_review` | 422 `evidence_required` |
| `POST /v1/contractors/:id/compliance/:checkId/review` | admin_ph | aprovar/rejeitar com motivo → estado | 409 `already_reviewed` |
| `GET /v1/sst/dashboard` | administradora, consejo | → semáforo e indicadores agregados | 403 residente/colaborador |
| `GET /v1/sst/expirations?from&to` | admin_ph, administradora | → vencimentos (alimenta M44) | 422 `invalid_range` |

Bloqueio de OT é contrato com o M11: a criação de OT de alto risco consulta
`contractor_compliance` vigente e falha com `409
contractor_compliance_expired` (RN-6) — a regra vive no servidor, não na tela.

## 7. Eventos (M73, outbox transacional)

| Tópico | Produtor | Consumidores | Payload mínimo |
|---|---|---|---|
| `sst.program_validated` | M76 | M34, M44 | coproperty_id, program_id, validated_by |
| `sst.plan_item_due` / `sst.plan_item_closed` | M76 | M44, M74, M34 | item_id, due_on, responsible_person_id |
| `sst.exam_expiring` / `sst.ppe_expiring` / `sst.training_expiring` | M76 | M74 (D6, sem conteúdo de saúde), M52 (estado) | person_id, expires_on, kind |
| `sst.incident_reported` / `sst.incident_closed` | M76 | M34, M33 (se veio do SAC), M74 (escalação humana) | incident_id, kind, occurred_at |
| `contractor.compliance_expiring` / `contractor.compliance_expired` | M76 | M11 (bloqueio RN-6), M43, M74, M44 | contractor_id, check_kind, valid_until |
| `sst.indicator_snapshot_computed` | M76 | M14, M75 (agregado) | program_id, period |

Entrega at-least-once via outbox M73; consumidor idempotente por `event_id`;
payload sem diagnóstico e sem relato integral de incidente (só referência).

## 8. Requisitos não funcionais

- Fuso `America/Bogota`; locale `es-CO` em toda copy ao usuário; datas de
  vencimento são `date` no fuso do conjunto, alertas 60/30/15 (RN-5).
- Auditoria M34 append-only em: fechar plano/incidente, validar programa,
  revisar comprovação de contratista, assinar matriz/plano, bloquear OT.
- PII/saúde: acesso RN-9 com log de leitura de `sst_medical_exam_status`;
  export para ARL/autoridade é arquivo gerado e registrado, nunca acesso
  direto da autoridade ao tenant.
- Retenção por regra de jurisdição executada via M77 (RN-10)
  `[PENDENTE-ASESOR]`; nada é apagado por job sem regra assinada.
- Offline de campo: reportar incidente e confirmar EPP funcionam offline no
  app e sincronizam com hora do fato e hora do sync separadas.
- Rate limit nas rotas de escrita por tenant; sem API pública neste módulo.

## 8. Estado real no repo

**Zero código (honesto):** nenhuma tabela, rota, contrato, tela ou seed de
SG-SST existe em `main` `ec9cb33b` (grep `sst_`/`SG-SST` em `apps/` e
`packages/` sem resultado, 2026-12-12). O que existe e será consumido:
calendário de obrigações M44 parcial (`obligation` com RLS), documentos M16,
eventos M73, notificações M74 (gargalo), equipe M52 parcial. Lacuna
reconhecida nas fontes como RF-150/#422 sem dono — este módulo é o dono.

## 9. Testes

| ID | Cobre | Defeito plausível que deve falhar |
|---|---|---|
| T-1 | US-1/RN-3 | faixa sem validação emite selo de cumprimento |
| T-2 | US-5/RN-2 | payload com diagnóstico é aceito ou ecoado |
| T-3 | US-4/RN-9 | colaborador lê exame/EPP de outro (cross-role) |
| T-4 | seção 5 | tenant A lê/escreve programa, exame ou incidente do tenant B (cross-tenant, RLS regra C, sem policy `TO public`) |
| T-5 | US-6/RN-6 | OT de altura criada com PILA vencida do contratista |
| T-6 | US-3/RN-5 | vencimento em 30 dias não gera evento/lembrete M74 |
| T-7 | US-8/RN-7 | agente fecha incidente ou classifica gravidade |
| T-8 | RN-4 | item do plano fecha sem evidência M16 |
| T-9 | US-9/RN-9 | painel do consejo expõe exame por pessoa |
| T-10 | RN-8 | exame vencido gera desconto/punição automática |
| T-11 | US-7/D21 | aviso de risco a residente sem registro SAC referenciado |
| T-12 | D6 | lembrete WhatsApp contém estado de saúde ou sai sem opt-in |
| T-13 | US-10 | edição pós-assinatura mantém selo de validado |
| T-14 | RN-1 | administradora operadora vira empregadora no registro |

## 10. Debate e decisões

Debate resumido da equipe completa (15 papéis); não é decisão do CEO.

| Papel | Posição / objeção-condição |
|---|---|
| CEO | entra (B23); vender cumprimento só após G-M76-ASESOR-SST |
| CTO | módulo novo isolado; bloqueio de OT como contrato M11, não acoplamento |
| SD (dono) | fronteiras M52/M11/M44 fechadas; configuração por faixa, não código por faixa |
| SA | eventos M73 e semáforo agregado; sem broker novo |
| DP (design patterns) | estado/vencimento como padrão reutilizável de "cumprimento sem conteúdo sensível" |
| CPO | semáforo multi-conjunto é a tela que vende; colaborador vê o próprio |
| CFO | custo é CxP do condomínio (D20); sem take-rate sobre exame/EPP |
| COO | operação de campo offline; incidente em <1 min |
| CMO | não anunciar "SG-SST garantido"; anunciar registro auditável |
| CHRO | exame sem diagnóstico e sem punição automática são inegociáveis (RN-2/RN-8) |
| CCO | especialista parceiro assina conteúdo; plataforma não vira consultoria |
| CCS (sucesso do cliente) | seed e onboarding por faixa evitam planilha paralela |
| CSO (segurança) | RN-9, log de leitura de saúde, RLS regra C desde a primeira migration |
| Legal | prazos/limiares/estados `[PENDENTE-ASESOR]`; nada de parecer nesta spec |
| Crítico | C-1: sem especialista validando, isto é agenda bonita — gate antes da venda. C-2: bloqueio de OT pode travar emergência; exige override humano assinado e auditado, nunca silencioso |

| ID | Decisão | Fonte | Estado |
|---|---|---|---|
| D-M76-1 | Módulo novo M76, dono SD (+FDE), Onda 2 | blueprint 01 §2.4 | aceita |
| D-M76-2 | Diagnóstico sem coluna; só estado/vencimento | blueprint 03 §3.6, G-B6 | aceita |
| D-M76-3 | Override de emergência ao bloqueio RN-6: humano nomeado, motivo, trilha M34, prazo de regularização | Crítico C-2 | pendente CEO |
| D6/D19/D20/D21 | Baileys não oficial / QR-NFC pelo app / só pagamento do condomínio / SAC canal único — aplicados na seção 1 | Julio, 2026-12-12 | aceitas |

## 11. Perguntas abertas

| # | Pergunta exata | Dono |
|---|---|---|
| Q-1 | Quais padrões mínimos da Res. 0312/2019 se aplicam por faixa de trabalhadores/risco a uma copropédia residencial, comercial e mista? | asesor SST |
| Q-2 | Prazos exatos de reporte de acidente grave/mortal à ARL e ao MinTrabajo e formato exigido? | asesor |
| Q-3 | Limiar de trabalhadores para COPASST vs. vigia e para comitê de convivencia na PH? | asesor |
| Q-4 | Periodicidade de exame por posto/risco e estados de aptidão admissíveis sem expor diagnóstico? | asesor SST |
| Q-5 | Retenção legal de registros ocupacionais e de investigação de incidentes? | asesor |
| Q-6 | Override de emergência (D-M76-3) é aceitável e com que prazo de regularização? | CEO |

## 12. Riscos e dependências (máximo 5)

1. Vender cumprimento sem validação do especialista gera responsabilidade
   comercial/jurídica — mitigado por G-M76-ASESOR-SST e RN-3.
2. Dado de saúde vazando por tela agregada ou WhatsApp — RN-2/RN-9, D6, T-9/T-12.
3. Bloqueio de OT travando emergência real — D-M76-3 pendente; sem override
   desenhado, o bloqueio não entra em produção.
4. Dependência de M52 (pessoas/postos), M74 (lembretes) e M44 (calendário)
   parciais — módulo degrada para registro in-app, sem fingir alerta entregue.
5. Faixa de tamanho/risco errada no onboarding subdimensiona o programa —
   autoavaliação assistida e revisão do especialista na validação.

## 13. Fora de escopo

- Folha/PILA/nómina electrónica próprios (ADR-007, decisão aceita; export em M52).
- Consultoria SST e assinatura técnica pela plataforma (especialista parceiro).
- História clínica/diagnóstico em qualquer forma (RN-2, decisão aceita).
- Execução física de vigilância/aseo/jardinería (orquestrar, não executar).
- Sanção disciplinar automática a partir de fato SST (RN-8).
- SG-SST do residente como empregador doméstico: trabalhador por unidade é
  M72; aqui só o empregador coletivo/contratante do conjunto.

## 14. Backlog

Épica E11 (B2.5), Onda 2. IDs `M76-<n>`; nenhum item libera sem o gate citado.

| ID | Item | Depende de |
|---|---|---|
| M76-1 | Tabelas + RLS regra C + contratos Zod + seed demo | slot de migration, G-TENANT |
| M76-2 | Programa por faixa + matriz de perigos + plano anual com evidência | M76-1, Q-1 |
| M76-3 | Exames/EPP/capacitação do colaborador (RN-2/RN-9) | M76-1, M52 |
| M76-4 | Comprovação de contratista + bloqueio de OT no M11 (RN-6) | M76-1, D-M76-3 |
| M76-5 | Incidentes: relato, investigação, escalação humana, reporte registrado | M76-1, Q-2 |
| M76-6 | Semáforo/indicadores + vencimentos M44 + lembretes M74 (D6) | M76-2, M74 |
| M76-7 | Comitês, auditoria anual, revisão pela direção assinada (M36) | M76-2, Q-3 |
| M76-8 | Telas por contexto (abaixo) + testes T-1..T-14 | M76-1..7 |

### Telas por contexto

| Contexto | Telas (copy es-CO) |
|---|---|
| Plataforma | support session mascarada: estado do programa e gates; sem dado de saúde |
| Administradora | "Semáforo SST" multi-conjunto, vencimentos 60/30/15, contratistas bloqueados |
| Condomínio (admin_ph) | "Programa SG-SST", matriz de perigos, plano anual, comitês, incidentes, comprovações |
| Consejo/governo | indicadores agregados, atas, revisão pela direção para assinar |
| Residente | aviso de obra/risco via SAC; reportar risco (sem tela SST própria) |
| Profissional-condomínio | especialista: matriz/plano para assinar; contratista: "Mis comprobaciones SST" |
| Profissional-residente | sem acesso (SST do empregador doméstico é M72) — não aplicável, explícito |

### Seed demo (es-CO, fictício)

Conjunto demo com programa `pending_specialist`: portero e todero com exame
vigente e EPP entregue assinado, un examen por vencer en 20 días, contratista
de fachada con PILA vencida bloqueado para trabajo en altura, un incidente
`near_miss` cerrado con acción correctiva, comité de convivencia conformado y
plan anual con 3 ítems (capacitação, simulacro, inspección de extintores).
Nomes e documentos fictícios; nenhum dado real de saúde.

---
**Integração do checklist GES-42/#422:** Conteúdo adicionado a partir do checklist de ingresso/retiro (Decreto 1072/2015, Resolução 1843/2025, Resolução 0312/2019). Itens RN-2 through RN-12 mantidos do especificação original; checklist de implementação (T-1 a T-14) adicionado na seção 9 para teste verde→vermelho. Legal obligation: aguarda asesor SST. Novas perguntas Q-1 a Q-6 adicionadas na seção 11. FDE/422-sg-sst branch.
