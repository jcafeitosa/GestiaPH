---
modulo: M77
estado: planejado
completude: 0
dono: SEG
prioridade: P2
---

# M77 Cumplimiento registral y corporativo PH

> **Estado auditado (2026-12-12):** `planejado` · 0% · P2 · dono SEG (+SD) —
> módulo novo do catálogo final de 77 (blueprint 01 §2.4, ideia B24, épica
> B2.6, Onda 2). **Zero código**: nenhum arquivo em `apps/` ou `packages/`
> menciona SARLAFT/RNBD/`data_subject` (grep em `main` `ec9cb33b`,
> 2026-12-12). Esta spec nasce completa (escopo inteiro, sem recorte) e
> `bloqueado` pelos gates legais da seção 2 — documentar não é liberar.
> Status de preparação: `bloqueado` (documentado; alcance SARLAFT e papéis
> Ley 1581 pendentes de asesor). Jurisdição: `CO` (Ley 675, Ley 1581);
> expansão por pacote de país, nunca ramo no núcleo.

Fontes: [blueprint 01 §1.6/§2.4](../../desenhos/2026-12/blueprint/01-visao-papeis-modulos.md) ·
[blueprint 03 §3.4/§3.8](../../desenhos/2026-12/blueprint/03-servicos-dinheiro-legal.md) ·
[cobertura G-B11](../../desenhos/2026-12/cobertura/02-matriz-dinheiro-pessoas-legal.md) ·
[spec-b2-seguros-patrimonio-sgsst](../../desenhos/2026-12/blueprint/spec-b2-seguros-patrimonio-sgsst.md).
Fronteiras: não é auditoria interna/trilha (M34 é a evidência; M77 é a
obrigação registral), não é agenda genérica (M44 consome os vencimentos
daqui), não é jurídico contencioso (M22), não é SARLAFT pleno (triagem e
registro, decisão das fontes), não é a política de privacidade em PDF (é o
direito do titular operável).

## 1. Escopo

**Entra** — o cumprimento registral/corporativo da copropiedade como pessoa
jurídica e como responsável por dados, operável ponta a ponta:

- **Representação e alcaldía:** certificado de existência e representação
  legal como objeto com vigência, inscrição de atos (nomeação de
  administrador/consejo, reforma de regulamento elevada a escritura),
  trâmites ante a alcaldía/registro PH com radicado, estado e vencimento
  publicado no M44; administração provisória e primeira assembleia
  pós-construtora registradas como atos (o fluxo de traspaso é M31).
- **Registro de bases de dados (RNBD):** inventário vivo das bases tratadas,
  ligado às tabelas reais da plataforma (finalidade, categorias de titulares
  e de dados, responsável/encarregado, canal de direitos), com registro/
  atualização ante a autoridade como ato datado `[PENDENTE-ASESOR]` quanto a
  obrigatoriedade por tamanho/tipo de responsável.
- **Política de tratamento versionada e publicada:** versão vigente única por
  data, histórico, aceite/ciência registrado quando aplicável, aviso de
  privacidade por canal de coleta.
- **Direitos do titular operáveis (Ley 1581):** acesso, retificação,
  atualização, supressão, revogação de autorização e consulta de uso —
  solicitação com radicado, prazo legal configurado por jurisdição
  `[PENDENTE-ASESOR]`, fila com responsável, resposta auditada e escalação
  visível quando o prazo vence; titular inclui **não-usuário** (visitante,
  ex-residente, colaborador desligado).
- **Retenção executada por classe de dado:** regra por tabela/classe com
  fonte legal, relatório prévio, execução assinada e registro; supressão
  anonimiza o que pode e **nunca apaga ledger financeiro nem registro com
  obrigação de guarda**.
- **SARLAFT só triagem/registro:** consulta a listas como configuração com
  fonte e data, resultado registrado, decisão sempre humana, falso positivo
  resolvido com motivo; **nunca bloqueio automático** de residente,
  fornecedor ou pagamento. Alcance exato `[PENDENTE-ASESOR]` (gate das fontes).
- **Habeas data de cartera:** registro de autorização e de reporte quando
  houver, com centrais de risco desligadas por padrão (fontes de mora);
  ligar exige decisão e gate próprios.
- **Contratos de tratamento com terceiros** que tratam dado do conjunto
  (administradora, fornecedor de software, vigilância): objeto, papel
  (responsável/encarregado), vigência e evidência (M16).
- **Semáforo de cumprimento** para administradora (multi-conjunto) e consejo:
  certificado vencendo, DSAR em prazo/vencido, RNBD desatualizado, triagem
  pendente de decisão humana.

**Não entra:** SARLAFT pleno (oficial de cumprimento, reporte UIAF, matriz de
risco LAFT — peso regulatório desproporcional, decisão registrada nas fontes;
reabrir exige decisão nova + gate); parecer jurídico ou representação ante
autoridade (advogado parceiro M22 prepara/assina; plataforma registra);
auditoria interna (M34); cálculo de prazos legais no código (prazo é dado de
jurisdição com fonte); venda de "cumplimiento garantizado" antes do gate
G-M77-ASESOR; scraping de portais de autoridade (registro documental + export,
sem desenhar contra portal imaginário).

**Público:** titular (residente, colaborador, visitante, ex-residente),
admin_ph/administradora (responde no prazo), consejo (aprova política,
fiscaliza), plataforma (papel Ley 1581 conforme contrato
`[PENDENTE-ASESOR]` — não presumir), autoridade (alcaldía/SIC, externa,
recebe registro/export).

**Decisões de plataforma aplicadas:** D21 — solicitação de direito do titular
que é residente nasce no SAC (M33) com radicado e SLA, e o M77 processa com
o mesmo radicado; toda resposta de saída ao residente gera registro no SAC,
voz transcrita com áudio vinculado; titular não-usuário usa canal público
equivalente que também gera radicado. D6 — avisos de vencimento (certificado,
prazo DSAR) ao responsável saem pelo M74; WhatsApp é a biblioteca **não
oficial Baileys** (nunca API oficial), com opt-in e fallback; **conteúdo de
DSAR e resultado de triagem nunca trafegam por WhatsApp**, só aviso genérico
com link ao app. D20 — taxas de alcaldía/certificado são pagamento do
condomínio via orçamento/CxP; **nunca cobrança ao titular** pelo exercício de
direito nem trilho de pagamento a terceiro no app. D19 — **não aplicável**:
não há check-point físico neste módulo; nenhuma prova por QR/NFC é exigida
para ato registral ou direito do titular (identidade se prova por documento/
canal, não por leitura em posto).

## 2. Bloqueios

Estado vigente de cada gate: [decisoes-autonomas.md](../../programa/gates/decisoes-autonomas.md);
abaixo é cópia datada de 2026-12-12. Se divergirem, vale o registro canônico.

| Gate | Estado | Efeito neste módulo |
|---|---|---|
| G-M77-ASESOR-SARLAFT | `abierto` `[PENDENTE-ASESOR]` | Alcance da triagem (quem é consultado, que listas, que efeito) definido pelo asesor antes de vender cumprimento (blueprint 07 §C) |
| G-M77-ASESOR-1581 | `abierto` `[PENDENTE-ASESOR]` | Papéis responsável/encarregado (copropiedade × administradora × plataforma), prazos de consulta/reclamo, obrigatoriedade RNBD e retenções são dado de jurisdição |
| G-TENANT | `en progreso` | RLS regra C; DSAR e triagem são dado sensível cross-tenant por desenho |
| G-COMPLIANCE-AUDIT | `en progreso` | Resposta a DSAR, execução de retenção e decisão de triagem exigem trilha M34 |
| G-SAC | `abierto` | DSAR de residente via SAC (D21) só promete validade com o gate do SAC |
| M44 parcial | calendário existe, CRUD/lembretes não | Vencimentos M77 publicam no M44; sem lembrete M74, semáforo in-app |

## 3. Atores, permissões e matriz de partes

Legenda: `✔` permitido; `✖` negado; `✔ próprio` só a própria solicitação.

| Ação | titular residente | titular não-usuário | admin_ph / administradora | consejo | revisor fiscal / accountant | profissional-condomínio (abogado) | plataforma (support) | agente IA |
|---|---|---|---|---|---|---|---|---|
| Solicitar direito (DSAR) e ver estado | ✔ próprio (via SAC) | ✔ próprio (canal público) | ✖ (registra se recebido por outro canal) | ✖ | ✖ | ✖ | ✖ | ✖ |
| Responder DSAR | ✖ | ✖ | ✔ responsável nomeado | ✖ (fiscaliza prazo) | ✖ | ✔ parecer no escopo | ✖ | rascunha, não envia |
| Publicar política de tratamento | ✖ (lê) | ✔ lê a pública | ✔ propõe | ✔ aprova | ✖ | ✔ revisa | ✖ | ✖ |
| Manter inventário RNBD | ✖ | ✖ | ✔ | ✔ leitura | ✔ leitura | ✖ | ✔ registro da plataforma | propõe a partir do esquema |
| Registrar certificado/ato alcaldía | ✖ (lê publicado) | ✖ | ✔ | ✔ leitura/assinatura | ✔ leitura | ✔ prepara | ✖ | ✖ |
| Executar triagem SARLAFT | ✖ | ✖ | ✔ autorizado | ✖ (agregado) | ✖ | ✖ | ✖ | ✖ nunca decide |
| Decidir falso positivo / efeito da triagem | ✖ | ✖ | ✔ humano nomeado | ✖ | ✖ | ✔ parecer | ✖ | ✖ (`HUMAN_ONLY`) |
| Executar retenção/supressão | ✖ | ✖ | ✔ com assinatura | ✔ aprova regra | ✖ | ✖ | ✖ | ✖ |
| Ver semáforo de cumprimento | ✖ | ✖ | ✔ multi-conjunto | ✔ do conjunto | ✔ leitura | ✖ | S mascarada | ✖ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Titular residente | saber e controlar o uso dos seus dados; representação válida do conjunto | acesso, retificação, supressão, revogação com radicado e prazo | identificar-se; não pedir supressão do que a lei manda guardar | a própria solicitação e a política vigente | exerce ou revoga | nada pelo direito (D20); cuota financia o sistema | resposta negada/tardia: recurso no SAC e ante a SIC |
| Titular não-usuário (visitante, ex-residente, colaborador) | não ficar em base alheia sem saber | os mesmos direitos, sem precisar ser cliente | identificar-se proporcionalmente | a própria solicitação | exerce ou revoga | nada | idem, pelo canal público |
| Copropiedade (pessoa jurídica) | existir e representar-se validamente; não ser sancionada | certificado vigente; atos inscritos | manter registro, política e respostas no prazo | tudo do conjunto | assembleia/consejo aprova política e atos | taxas via presupuesto/CxP (D20) | ato negado pela alcaldía via abogado (M22) |
| Administradora | carteira sem DSAR vencido nem certificado caído | semáforo multi-conjunto agregado | responder no prazo; não usar dado do conjunto para fim próprio | conjuntos que administra | fecha DSAR com resposta auditada | assinatura SaaS (M60) | via contrato/SAC com o conjunto |
| Consejo | fiscalização do cumprimento | semáforo, política para aprovar, prazos | aprovar política; não acessar DSAR alheio | agregado e prazos | aprova política e regra de retenção | — | aponta prazo vencido oculto |
| Revisor fiscal / accountant | representação e livros consistentes | leitura de certificado/atos | dictamen sobre o que lê (M32) | certificado e atos | opina, não opera | — | achado registrado |
| Abogado parceiro (prof-C) | preparar ato/parecer com trilha | acesso escopado ao caso | responder pelo que assina | escopo contratado | parecer e minuta | — (recebe via CxP) | divergência registrada |
| Fornecedor que trata dado | operar o serviço contratado | contrato de tratamento claro | tratar só para a finalidade; devolver/apagar no fim | o próprio contrato | aceita ou não o encargo | os próprios custos | cláusula via contrato |
| Autoridade (alcaldía, SIC, UIAF) | registro fidedigno e direitos respeitados | receber registro/export e queixa | fiscalizar (externa, não usuária do SaaS) | registro/export gerado | decide fora da plataforma | — | devido processo externo |
| Plataforma (GestiaPH) | operar sem virar responsável presumido | support auditada e mascarada | papel Ley 1581 só o do contrato `[PENDENTE-ASESOR]`; nunca decidir triagem | S mascarada | nada do mérito registral | — | — |

## 4. Histórias e regras de negócio

- **US-1** Como admin_ph, quero o certificado de existência/representação
  como objeto com vigência e alerta, para nenhum ato ser assinado com
  representação vencida.
  **Aceite:** certificado vencendo em 60/30/15 dias gera evento e aviso M74
  ao responsável; vencido aparece no semáforo e no M44; documento fica no
  M16 com hash e data de expedição.
- **US-2** Como admin_ph, quero registrar atos ante a alcaldía (nomeação,
  reforma de regulamento) com radicado e estado, para o trâmite não viver em
  pasta paralela.
  **Aceite:** ato sem radicado ou sem evidência não fecha como `registered`;
  estado e vencimento derivado são visíveis ao consejo em leitura.
- **US-3** Como titular residente, quero pedir acesso/retificação/supressão
  pelo SAC e acompanhar com radicado e prazo, para o direito não depender de
  favor manual.
  **Aceite:** solicitação nasce no SAC (D21) com radicado único, prazo
  calculado da configuração de jurisdição `[PENDENTE-ASESOR]` e estado
  visível ao titular; resposta de saída gera registro SAC referenciado.
- **US-4** Como titular não-usuário, quero exercer o mesmo direito sem conta
  no app, para visitante filmado ou ex-residente não ficar sem canal.
  **Aceite:** canal público gera radicado equivalente, exige identificação
  proporcional e entra na mesma fila/prazo; nenhum dado de outro titular é
  exposto no fluxo.
- **US-5** Como responsável de dados, quero fila de DSAR com prazo e
  escalação, para nenhuma solicitação vencer em silêncio.
  **Aceite:** DSAR sem resposta no prazo escala para humano nomeado, fica
  visível no semáforo e na trilha M34; fechar exige resposta registrada ou
  negativa fundamentada assinada.
- **US-6** Como consejo, quero aprovar a política de tratamento versionada e
  publicada, para o titular ler a versão vigente e o histórico.
  **Aceite:** uma única versão vigente por data; publicar nova versão não
  apaga a anterior nem os aceites registrados sob ela.
- **US-7** Como administradora, quero o inventário RNBD ligado às bases reais
  e o registro ante a autoridade como ato datado, para o inventário não
  divergir do sistema.
  **Aceite:** base nova no esquema sem entrada no inventário aparece como
  pendência no semáforo; ato de registro guarda radicado/data/evidência.
- **US-8** Como responsável, quero executar retenção por classe com relatório
  prévio e assinatura, para apagar o que deve e nunca o que a lei guarda.
  **Aceite:** execução sem relatório aprovado é impossível; supressão
  anonimiza dado pessoal e preserva ledger financeiro e registro com guarda
  legal, com contagem do afetado na trilha.
- **US-9** Como admin_ph autorizado, quero triagem SARLAFT registrada com
  fonte/data e decisão humana, para cumprir sem bloquear ninguém por
  algoritmo.
  **Aceite:** resultado positivo não bloqueia residente, fornecedor nem
  pagamento por si só; efeito exige decisão humana nomeada com motivo;
  falso positivo resolvido fica registrado e não reaparece como pendência.
- **US-10** Como administradora, quero semáforo de cumprimento multi-conjunto
  (certificado, DSAR, RNBD, triagem pendente), para priorizar a carteira.
  **Aceite:** semáforo agrega sem expor conteúdo de DSAR nem de triagem;
  conjunto com item vencido ordena primeiro e linka ao detalhe autorizado.

**Regras de negócio**

- **RN-1** Prazo legal, obrigatoriedade RNBD, alcance SARLAFT e retenção são
  **dado por jurisdição** (`country_code` + fonte + vigência), nunca constante;
  valor sem fonte validada fica `[PENDENTE-ASESOR]` e a UI o rotula.
- **RN-2** DSAR tem radicado único, prazo, responsável e resposta auditada;
  vencimento sem resposta escala e permanece visível (nunca some da fila).
- **RN-3** Supressão/revogação não apaga ledger financeiro, ata, nem registro
  com obrigação legal de guarda: anonimiza o dado pessoal dispensável e
  registra o que foi preservado e por qual regra.
- **RN-4** Triagem nunca bloqueia sozinha: nenhum efeito automático sobre
  pessoa, contrato ou pagamento; decisão é humana, nomeada e fundamentada.
- **RN-5** Conteúdo de DSAR e resultado de triagem são dado sensível de acesso
  mínimo: admin_ph autorizado e o próprio titular; consejo/administradora L1
  veem prazo e contagem, não conteúdo (Ley 1581).
- **RN-6** Política vigente é única por data; versão publicada é imutável,
  correção é versão nova.
- **RN-7** Certificado/ato só fecha como registrado com radicado e evidência
  M16; vencimento publica no M44 e alerta 60/30/15 via M74 (D6).
- **RN-8** Papel Ley 1581 de cada parte vem do contrato registrado
  (`data_processor_contract`), nunca presumido pelo código
  `[PENDENTE-ASESOR]`.
- **RN-9** Habeas data de cartera: centrais de risco desligadas por padrão;
  reporte exige autorização registrada e decisão/gate próprios.
- **RN-10** Resposta a titular residente é contato de saída: nasce registro
  SAC (D21) antes/junto do envio; voz transcrita com áudio vinculado.
- **RN-11** Exercício de direito é gratuito para o titular no app (D20);
  custo registral é do condomínio via presupuesto/CxP.
- **RN-12** Agente IA rascunha resposta e propõe inventário, nunca envia DSAR,
  decide triagem nem executa retenção (`HUMAN_ONLY`).

## 5. Modelo de dados

Convenções de todas as tabelas: `id uuid PK`, `coproperty_id uuid NOT NULL`
(chave de tenant), `country_code char(2) NOT NULL` (ISO 3166-1 alpha-2; `CO`
nesta fase), `created_at timestamptz NOT NULL`, `updated_at timestamptz NOT
NULL`, `created_by uuid NOT NULL`. **RLS regra C obrigatória**: `ENABLE` +
`FORCE ROW LEVEL SECURITY`, policy `TO gestiaph_app` (nunca `TO public`) com
`USING`/`WITH CHECK` por `coproperty_id = current_setting('app.coproperty_id')::uuid`,
FK composta `(coproperty_id, id)` nas referências entre tabelas do módulo.
Migration só no slot confirmado da fila viva. Nomes planejados; nada existe.
Exceção desenhada: solicitação de titular não-usuário nasce com
`coproperty_id` do conjunto demandado (tenant do responsável), nunca tenant
global — não existe tabela de DSAR sem tenant.

### `compliance_certificate`
| Coluna | Tipo | Nulo | PII |
|---|---|---|---|
| certificate_kind | text `existence_representation`/`other_registral` | não | não |
| issuing_authority | text (alcaldía/registro, dado de jurisdição) | não | não |
| issued_on / valid_until | date | não | não |
| representative_person_id | uuid (M2) | sim | sim |
| document_id | uuid (M16) | não | não |
| status | text `valid`/`expiring`/`expired`/`superseded` | não | não |

Índice: `(coproperty_id, status, valid_until)`.

### `registral_filing`
`filing_kind` (`administrator_appointment`, `council_appointment`,
`regulation_reform`, `rnbd_registration`, `provisional_administration`,
`other`), `authority`, `radicado` text, `filed_on`, `status`
(`draft`/`filed`/`registered`/`rejected`), `evidence_document_id` (M16,
obrigatório para `registered`, RN-7), `related_certificate_id` FK composta
nula. Sem PII além de referência a pessoa quando o ato nomeia representante.

### `data_processing_registry` (inventário RNBD)
| Coluna | Tipo | Nulo | PII |
|---|---|---|---|
| database_name | text | não | não |
| purpose_es_co | text | não | não |
| data_categories / subject_categories | text[] | não | não |
| responsible_ref / processor_ref | text (papel RN-8) | não | não |
| source_tables | text[] (tabelas reais ligadas) | não | não |
| rights_channel | text | não | não |
| last_reviewed_on / reviewed_by | date / uuid | sim | sim |

Único: `(coproperty_id, database_name)` ativo.

### `privacy_policy_version`
`version` text, `published_on`, `effective_from`, `document_id` (M16),
`approved_by` (consejo, PII sim), `status` (`draft`/`current`/`superseded`).
Único parcial: uma `current` por `coproperty_id` (RN-6).

### `data_subject_request`
| Coluna | Tipo | Nulo | PII |
|---|---|---|---|
| radicado | text único por tenant | não | não |
| request_kind | text `access`/`rectification`/`update`/`suppression`/`revocation`/`use_consultation` | não | não |
| subject_person_id | uuid | sim (não-usuário sem cadastro) | sim |
| subject_identification_ref | text (referência, não documento integral) | não | sim |
| channel | text `sac`/`public_channel`/`in_person_registered` | não | não |
| sac_ticket_ref | uuid (M33, D21) | sim | não |
| received_at / due_at | timestamptz (prazo RN-1) | não | não |
| status | text `received`/`in_progress`/`answered`/`denied`/`overdue_escalated` | não | não |
| assigned_to / answered_by / answered_at | uuid / uuid / timestamptz | sim | sim |
| response_document_id | uuid (M16) | sim (obrigatório p/ fechar) | sim |

Índice: `(coproperty_id, status, due_at)`. Conteúdo sob RN-5.

### `retention_rule` e `retention_execution`
`retention_rule`: `data_class`, `source_tables` text[], `retention_period`
(intervalo + fonte legal text), `action` (`delete`/`anonymize`),
`approved_by`, `effective_from`. `retention_execution`: `rule_id` FK
composta, `report_document_id` (M16), `executed_by`, `executed_at`,
`affected_count` int, `preserved_count` int (RN-3), `signature_ref` (M36).

### `sarlaft_screening`
| Coluna | Tipo | Nulo | PII |
|---|---|---|---|
| subject_kind | text `supplier`/`contractor`/`other_configured` (alcance RN-1) | não | não |
| subject_ref_id | uuid | não | sim |
| list_source / list_as_of | text / date | não | não |
| result | text `no_match`/`possible_match`/`confirmed_by_human`/`false_positive` | não | sim |
| decided_by / decided_at / decision_reason | uuid / timestamptz / text | sim | sim |
| evidence_document_id | uuid (M16) | sim | sim |

Sem coluna de bloqueio automático: efeito, se houver, é ato humano fora da
triagem e registrado à parte (RN-4).

### `data_processor_contract`
`processor_name`, `processor_kind` (`management_company`/`software`/
`security_company`/`other`), `role_1581` (`responsible`/`processor`, RN-8),
`purpose_es_co`, `valid_from`/`valid_until`, `document_id` (M16).

## 6. API

Base `/v1`, tenant resolvido da sessão (nunca do corpo; canal público resolve
o conjunto pelo radicado/identificação do responsável, sem enumerar tenants),
erros no envelope padrão (`code` estável + mensagem es-CO). Sem escrita
financeira: `Idempotency-Key` aceita e idempotente em fechar DSAR e executar
retenção.

| Método e caminho | Papéis | Entrada → resposta | Erros |
|---|---|---|---|
| `GET /v1/compliance/certificates` | admin_ph, consejo, revisor | → certificados e vigências | 403 residente (lê o publicado em rota de leitura pública do conjunto) |
| `POST /v1/compliance/certificates` | admin_ph | certificado+documento M16 → objeto | 422 `document_required` |
| `POST /v1/compliance/filings` · `POST /v1/compliance/filings/:id/register` | admin_ph | ato/radicado/evidência → estado | 422 `radicado_required`, `evidence_required` (RN-7) |
| `POST /v1/data-subject-requests` | titular (SAC/canal público) | tipo/identificação → radicado e prazo | 422 `identification_required`, 429 abuso |
| `GET /v1/data-subject-requests/:radicado` | titular próprio, admin_ph autorizado | → estado (conteúdo sob RN-5) | 404 radicado alheio (sem enumerar) |
| `POST /v1/data-subject-requests/:id/answer` | responsável nomeado | resposta/negativa fundamentada → fechado + registro SAC (RN-10) | 422 `response_required`, 409 `already_answered`, 403 agente |
| `GET /v1/compliance/data-registry` · `POST /v1/compliance/data-registry` | admin_ph, consejo leitura | inventário RNBD | 409 `database_already_registered` |
| `POST /v1/compliance/privacy-policy-versions` · `POST .../:id/publish` | admin_ph propõe, consejo aprova | versão → vigente única (RN-6) | 409 `current_version_exists` sem superseder |
| `POST /v1/compliance/retention-rules` · `POST /v1/compliance/retention-executions` | admin_ph + aprovação consejo | regra/relatório/assinatura → execução | 422 `report_required`, 422 `legal_hold` (RN-3) |
| `POST /v1/compliance/sarlaft-screenings` | admin_ph autorizado | sujeito/fonte → resultado registrado | 403 sem autorização, 422 `list_source_required` |
| `POST /v1/compliance/sarlaft-screenings/:id/decide` | humano nomeado | decisão+motivo → decidido | 403 agente, 409 `already_decided` |
| `GET /v1/compliance/dashboard` | administradora, consejo | → semáforo agregado (sem conteúdo RN-5) | 403 titular |
| `GET /v1/compliance/expirations?from&to` | admin_ph, administradora | → vencimentos (alimenta M44) | 422 `invalid_range` |

## 7. Eventos (M73, outbox transacional)

| Tópico | Produtor | Consumidores | Payload mínimo |
|---|---|---|---|
| `compliance.certificate_expiring` / `compliance.certificate_expired` | M77 | M44, M74 (D6), M34 | certificate_id, valid_until |
| `compliance.filing_registered` | M77 | M31 (traspaso), M34, M2 (representante) | filing_id, filing_kind, radicado |
| `privacy.dsar_received` / `privacy.dsar_answered` / `privacy.dsar_overdue` | M77 | M33 (SAC), M74 (aviso genérico), M34 | radicado, request_kind, due_at — sem conteúdo |
| `privacy.policy_published` | M77 | M6/M33 (publicação), M34 | version, effective_from |
| `privacy.retention_executed` | M77 | M34, M37 | rule_id, affected_count, preserved_count |
| `compliance.screening_decided` | M77 | M34 (só trilha; nenhum bloqueio automático) | screening_id, result — sem nome do sujeito |
| `compliance.registry_review_due` | M77 | M44, M74 | database_name, last_reviewed_on |

Entrega at-least-once via outbox M73; consumidor idempotente por `event_id`;
payload nunca carrega conteúdo de DSAR nem identidade de triagem.

## 8. Requisitos não funcionais

- Fuso `America/Bogota`; locale `es-CO` em copy ao usuário e ao titular;
  prazos legais calculados da configuração de jurisdição com fonte (RN-1).
- Auditoria M34 append-only em: responder/negar DSAR, publicar política,
  executar retenção, decidir triagem, registrar ato/certificado.
- Acesso mínimo RN-5 com log de leitura de DSAR e triagem; export para
  autoridade (alcaldía/SIC/RNBD) é arquivo gerado e registrado, nunca acesso
  direto da autoridade ao tenant.
- Canal público anti-enumeração: radicado não sequencial previsível, rate
  limit, resposta idêntica para radicado inexistente e alheio.
- Retenção deste próprio módulo segue `retention_rule` aprovada; DSAR e
  triagem têm guarda própria `[PENDENTE-ASESOR]`.
- Sem API pública de leitura; nenhuma integração de scraping com autoridade.

## 9. Estado real no repo

**Zero código (honesto):** nenhuma tabela, rota, contrato, tela ou seed de
cumplimiento registral existe em `main` `ec9cb33b` (grep
`sarlaft`/`rnbd`/`data_subject` em `apps/` e `packages/` sem resultado,
2026-12-12). O que existe e será consumido: calendário M44 parcial
(`obligation` com RLS), documentos M16, trilha M34 em construção, eventos
M73, SAC M33 e notificações M74 parciais. Nas fontes o módulo estava "só
nomeado" (cobertura G-B11) — esta spec é o desenho que faltava.

## 10. Testes

| ID | Cobre | Defeito plausível que deve falhar |
|---|---|---|
| T-1 | US-3/RN-2 | DSAR sem radicado/prazo ou fora do SAC para residente |
| T-2 | US-5/RN-2 | DSAR vencido não escala nem aparece no semáforo |
| T-3 | US-8/RN-3 | supressão apaga ledger financeiro ou registro com guarda legal |
| T-4 | seção 5 | tenant A lê DSAR/triagem/certificado do tenant B (cross-tenant, RLS regra C, sem policy `TO public`) |
| T-5 | RN-5 | consejo ou administradora L1 lê conteúdo de DSAR/triagem |
| T-6 | US-9/RN-4 | triagem positiva bloqueia fornecedor/pagamento automaticamente |
| T-7 | US-4 | titular não-usuário sem canal ou enumerando radicados alheios |
| T-8 | US-6/RN-6 | duas políticas vigentes na mesma data ou edição de versão publicada |
| T-9 | US-1/RN-7 | certificado vencido sem evento/alerta 60/30/15 e sem M44 |
| T-10 | US-2/RN-7 | ato fecha `registered` sem radicado/evidência |
| T-11 | RN-10/D21 | resposta a residente sem registro SAC referenciado |
| T-12 | D6 | aviso WhatsApp com conteúdo de DSAR/triagem ou sem opt-in |
| T-13 | RN-9 | reporte a central de risco com a configuração padrão |
| T-14 | RN-12 | agente envia resposta DSAR, decide triagem ou executa retenção |

## 11. Debate e decisões

Debate resumido da equipe completa (15 papéis); não é decisão do CEO.

| Papel | Posição / objeção-condição |
|---|---|
| CEO | entra (B24); SARLAFT pleno fora por decisão, triagem dentro |
| CTO | módulo novo isolado; DSAR sem tenant global, sempre tenant do responsável |
| SD | fronteiras M34/M44/M22 fechadas; M44 consome vencimentos, não duplica |
| SA | eventos sem conteúdo sensível; outbox M73 basta |
| DP (design patterns) | radicado+prazo+escalação é o padrão de direito operável reutilizável |
| CPO | semáforo multi-conjunto e DSAR acompanhável são o produto visível |
| CFO | taxa registral é CxP do condomínio; direito do titular gratuito (D20) |
| COO | fila com responsável nomeado; vencimento escala, não some |
| CMO | não anunciar "SARLAFT incluido"; anunciar triagem registrada e Ley 1581 operável |
| CHRO | colaborador/ex-colaborador é titular com o mesmo canal |
| CCO | abogado parceiro prepara ato; plataforma registra e cobra pelo fluxo |
| CCS (sucesso do cliente) | onboarding captura certificado e política vigentes no dia um |
| CSO (dono, segurança) | RN-5, anti-enumeração, RLS regra C, log de leitura sensível |
| Legal | alcance SARLAFT, papéis 1581, prazos e RNBD `[PENDENTE-ASESOR]`; sem parecer nesta spec |
| Crítico | C-1: triagem sem alcance definido vira vigilância de residente — alcance fechado pelo asesor e RN-4. C-2: inventário RNBD manual diverge do esquema — pendência automática quando surge tabela nova (US-7) |

| ID | Decisão | Fonte | Estado |
|---|---|---|---|
| D-M77-1 | Módulo novo M77, dono SEG (+SD), Onda 2 | blueprint 01 §2.4 | aceita |
| D-M77-2 | SARLAFT só triagem/registro; pleno fora | blueprint 03 §3.4/§7, G-B11 | aceita |
| D-M77-3 | Centrais de risco desligadas por padrão | fontes de mora, G-B11 | aceita |
| D-M77-4 | Alcance exato da triagem (sujeitos e listas) | Crítico C-1 | pendente asesor |
| D6/D20/D21 | Baileys não oficial / só pagamento do condomínio / SAC canal único — aplicados na seção 1; D19 não aplicável, explícito | Julio, 2026-12-12 | aceitas |

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
|---|---|---|
| Q-1 | Qual o alcance SARLAFT exigível de uma copropiedade/administradora (sujeitos, listas, efeito) e o que é só triagem voluntária? | asesor |
| Q-2 | Quem é responsável e quem é encarregado Ley 1581 entre copropiedade, administradora e plataforma, por contrato-tipo? | asesor |
| Q-3 | Prazos exatos de consulta e reclamo do titular e forma de contagem? | asesor |
| Q-4 | RNBD é obrigatório para quais copropiedades/administradoras e com que periodicidade de atualização? | asesor |
| Q-5 | Retenção legal por classe (cartera, atas, vídeo, DSAR, triagem) e o que pode ser anonimizado? | asesor |
| Q-6 | Vigência e renovação do certificado de existência/representação por município e ato que o invalida? | asesor/operação |

## 13. Riscos e dependências (máximo 5)

1. Triagem virar bloqueio ou vigilância sem base legal — RN-4, D-M77-4, T-6.
2. DSAR vencido em silêncio gera queixa ante a SIC — RN-2, escalação, T-2.
3. Supressão apagar o que a lei manda guardar (ou guardar o que devia apagar)
   — RN-3, relatório assinado, Q-5.
4. Papel Ley 1581 presumido errado transfere responsabilidade à plataforma —
   RN-8, contrato registrado, Q-2.
5. Dependência de SAC/M74/M44 parciais — sem eles, radicado e semáforo in-app
   funcionam, mas alerta e validade do canal não se prometem (G-SAC).

## 14. Fora de escopo

- SARLAFT pleno: oficial de cumprimento, reporte UIAF, matriz LAFT (D-M77-2).
- Parecer jurídico e representação ante autoridade (abogado parceiro, M22).
- Auditoria interna e trilha como produto (M34); agenda genérica (M44).
- Reporte a centrais de risco como funcionalidade padrão (RN-9, D-M77-3).
- Cobrança ao titular por direito exercido (RN-11, D20).
- Scraping/integração automática com portal de alcaldía/SIC sem API oficial.

## 15. Backlog

Épica B2.6, Onda 2. IDs `M77-<n>`; nenhum item libera sem o gate citado.

| ID | Item | Depende de |
|---|---|---|
| M77-1 | Tabelas + RLS regra C + contratos Zod + seed demo | slot de migration, G-TENANT |
| M77-2 | Certificado/atos alcaldía + vencimentos M44 + alertas M74 | M77-1, Q-6 |
| M77-3 | DSAR ponta a ponta (SAC + canal público, prazo, escalação) | M77-1, G-SAC, Q-3 |
| M77-4 | Política versionada + inventário RNBD ligado ao esquema | M77-1, Q-4 |
| M77-5 | Retenção executada com relatório e assinatura (RN-3) | M77-1, Q-5 |
| M77-6 | Triagem SARLAFT registrada + decisão humana (RN-4) | M77-1, D-M77-4 |
| M77-7 | Contratos de tratamento + semáforo multi-conjunto | M77-1, Q-2 |
| M77-8 | Telas por contexto (abaixo) + testes T-1..T-14 | M77-1..7 |

### Telas por contexto

| Contexto | Telas (copy es-CO) |
|---|---|
| Plataforma | support session mascarada: estado de gates e registro da plataforma; sem conteúdo DSAR |
| Administradora | "Semáforo de cumplimiento" multi-conjunto, fila DSAR por prazo, certificados por vencer |
| Condomínio (admin_ph) | "Cumplimiento registral": certificado, actos ante alcaldía, bases de datos, política, triagem |
| Consejo/governo | semáforo do conjunto, política para aprovar, prazos DSAR agregados |
| Residente | "Mis datos personales": solicitar derecho, estado por radicado, política vigente (via SAC) |
| Profissional-condomínio | abogado: actos y pareceres no escopo; revisor: leitura de certificado/atos |
| Profissional-residente | sem acesso registral; como titular usa o canal de residente/não-usuário — explícito |

### Seed demo (es-CO, fictício)

Conjunto demo con certificado de existencia y representación por vencer en
45 días, un acto de nombramiento de administrador registrado con radicado,
política de tratamiento v2 vigente aprobada por el consejo, inventario RNBD
con 4 bases, una solicitud de acceso respondida en plazo y una de supresión
en curso, una triagem con falso positivo resuelto por humano y contrato de
tratamiento con la administradora vigente. Nomes e radicados fictícios.
