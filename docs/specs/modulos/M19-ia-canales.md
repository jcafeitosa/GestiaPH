---
modulo: M19
estado: planejado
completude: 5
dono: INT
prioridade: P2
---

# M19 IA y canales: spec técnica

> **Estado (2026-12-12, recorte do #244, slot 0115):** `parcial` · P2 · dono INT — seam LlmProvider, ledger `ai_run`, orçamento `ai_budget`, minimizador de PII, `POST /v1/ai/ask`, `GET /v1/ai/usage` na main. Fronteira com M42: M19 = porta LLM/orçamento (RN-17), M42 = runtime de agentes (D-17). Inbox, RAG, canais e Portero IA não existem (ver seção 9).

Status de evidência: `parcial`. PR 1 (seam de provedor, ledger `ai_run`, orçamento `ai_budget`, minimizador de PII, `POST /v1/ai/ask`, `GET /v1/ai/usage`) existe em `apps/api`. Inbox, RAG, canais e Portero IA não existem (ver seção 9).
Status de preparação: `bloqueado` (gates G-IA, G-LEGAL-WHATSAPP, G-TENANT, G-LEGAL-MKT abertos). Dono: CEO (D-1, D-2, D-5, D-6, D-9, D-10, D-14); asesor (D-3, D-4, D-11, D-13); ver seção 2.
Jurisdição: `CO`. O núcleo é neutro: nenhuma constante de país no código; regras legais entram como dado em `jurisdiction_rule`. Expansão LATAM; Brasil fora do sistema (D-O1).

Fontes: [modulo-ia-canales-multicanal](../../product/modulo-ia-canales-multicanal.md) (draft), [ADR-008](../../architecture/adr/ADR-008-ia-assistants.md) (proposed), [ADR-013](../../architecture/adr/ADR-013-agent-os-platform-runtime.md) (accepted), [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md) (accepted), [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) (accepted), [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) (proposed), [integracion-comunicaciones-whatsapp](../../engineering/integracion-comunicaciones-whatsapp.md) (accepted), [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md), [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md).

## 1. Escopo

Entra (escopo completo do módulo):
- Inbox unificado por copropiedad com canais WhatsApp (ADR-010), e-mail e Telegram. Threads e mensagens com `coproperty_id`.
- Portero IA: asistente de portería que responde visitantes e encaminha à portaria (M3). Piloto da etapa C da fonte de produto (citação; ver D-9).
- Asistente de respostas com RAG sobre documentos publicados (M16) e FAQ publicada por `coproperty_id` (ADR-008).
- Classificador de intenção e sugestões (`ai_suggestion`), sempre com aceitação humana antes de qualquer efeito colateral (RN-4).
- Registro append-only de execuções (`ai_run`), chamadas de ferramenta (`ai_tool_call`) e fontes citadas (`ai_source_ref`), conforme ADR-013.
- Consentimento por canal e categoria (`channel_consent`) antes de qualquer envio fora de conversa iniciada pelo residente.

Sequência de entrega da fonte de produto (citação, não limite): A stub; B RAG e classificador; C Portero IA piloto. Épica no catálogo: `E6 + transversal`, prioridade `P2` (ver D-9 sobre conflito de prioridade com M42).

Fora do sistema: ver seção 14 (cada item com D-n).

## 2. Bloqueios

| Gate / ADR | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-IA | `abierto` (D-O3 §3; estados divergentes em [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L35, L90, L116, L138) | qualquer envio de resposta gerada; Portero IA; RAG em produção | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L35, L90, L116, L138 |
| G-LEGAL-WHATSAPP | `abierto` (Legal + CTO) | envio por Baileys; opt-in; ToS | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L51; [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md) |
| G-TENANT | `en progreso` (D-O3 §3; estados divergentes em [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L25, L80, L109, L127 e L327) | toda tabela de tenant; RLS no RAG e no inbox | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L25, L80, L109, L127; [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |
| G-LEGAL-MKT | `abierto` (D-O3 §3; estados divergentes em [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L27, L82, L110, L129) | qualquer copy de canal ou de IA que mencione direito, prazo ou validez | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L27, L82, L110, L129 |
| G-AGENT-OS | `abierto` (CTO + CSO) | runtime, orquestrador, quotas e ferramentas | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L36; [ADR-013](../../architecture/adr/ADR-013-agent-os-platform-runtime.md) |
| G-AGENT-OPS | `en progreso` (CTO + Legal) | kill switch, ApprovalRequest, horário de agentes | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L74; [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) |
| G-COMMS-PLATFORM | ADR-020 `proposed` | outbox, envelope de evento, `delivery_attempt` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) |
| G-COMMS-EMAIL-SMS | sem provedor escolhido | adaptador de e-mail | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) item 5 |
| G-LEGAL-COMMS-HORARIO | `abierto` | horário de envio fora de cobrança e lembrete | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) item 7 |
| G-COMMS-RETENCION | sem fonte verificada | retenção de `inbox_message`, `ai_run`, `delivery_attempt` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) Consequências |
| Pacote de país (D-J1, D-J5) | proposta; residência de dados `[PENDENTE-ASESOR]` | `jurisdiction_rule` de IA e adaptadores de provedor | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) |

## 3. Atores, permissões e matriz de partes

Papéis reais (`apps/api/src/auth/roles.ts:6-19`, mesma referência de [M16](M16-documentos-contratos.md) seção 3): `platform_operator`, `director`, `admin_ph`, `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal`, `porteria`, `staff`, `residente`, `copropietario`.

Matriz planejada (A = ação; V = ver; C = configurar; vazio = sem acesso):

| Papel | Ver inbox | Responder com sugestão aceita | Aceitar/rejeitar `ai_suggestion` | Ver `ai_run` / `ai_tool_call` | Configurar IA e quotas | Portero IA (ver fila) | Ler conteúdo de conversa fora do conjunto |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `admin_ph` | V | A | A | V | C (conjunto) | V | — |
| `director` | V | — | — | V | C (quotas, kill switch) | V | — |
| `staff` | V (canal atribuído) | A | A | — | — | — | — |
| `porteria` | V (só Portero) | — | — | — | — | V | — |
| `consejero`, `presidente_consejo` | V (PQRS escaladas) | — | A (PQRS, M5) | — | — | — | — |
| `secretario_consejo` | — | — | — | — | — | — | — |
| `revisor_fiscal` | — | — | — | V (metadados) | — | — | — |
| `residente`, `copropietario` | V só a própria thread | — | — | — | — | — | — |
| `platform_operator` (L0) | — | — | — | V (metadados) | C (provedor, região, DPA) | — | break-glass, auditado |

Regras: `platform_operator` configura provedor e não lê conteúdo de conversa L2 sem break-glass (fonte de produto). `porteria` não autoriza entrada (RN-8). Papel `staff` sem ação de aprovação de PQRS (M5).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | resposta rápida e humana quando importa | ver só a própria thread; conversa no SAC (D21) | opt-in por canal | própria thread | aceitar encaminhamento | — | PQRS/SAC; pedir humano |
| Visitante (Portero IA) | ser anunciado | resposta e encaminhamento à portería (M3) | identificar-se | estado do anúncio | — | — | via portería |
| Admin_ph/staff | inbox sem perder caso | sugestão só com aceitação humana | nunca enviar sugestão sem aceitar; registrar no SAC | inbox do conjunto/canal asignado | aceitar/rejeitar sugestão | — | — |
| Director/administradora | quotas e kill switch | configurar quotas, ver `ai_run` | WhatsApp só Baileys, número da administradora (D6) | metadados e quotas | kill switch | assinatura (M60); custo IA conforme plano | via SAC/contrato |
| Consejo | PQRS escalada sob controle | ver escaladas, aceitar sugestão PQRS | não ler conversa alheia | PQRS escaladas | — | — | apontar resposta indevida |
| Revisor_fiscal | trilha de IA auditável | metadados de `ai_run`/`ai_tool_call` | parecer independente | metadados | parecer | honorários fora do app (D20) | apontar uso indevido |
| Platform_operator | provedor/região/DPA corretos | configurar provedor | não ler conteúdo; break-glass auditado, somente leitura no piloto (D16) | metadados | provedor | — | — |
| Provedor LLM/canal | processar inferência/transporte | — | DPA, sem treinar com dado do tenant `[PENDENTE-ASESOR]` | prompt asignado | — | — | via plataforma |
| Plataforma (GestiaPH) | RAG só de documento publicado (M16) | — | fonte citada, sem inventar regra | métricas de sugestão | — | custo da operação | — |

## 4. Histórias e regras

US-1: Como `admin_ph`, quero ver todas as conversas do conjunto em um inbox, para responder sem alternar canais.
US-2: Como `porteria`, quero que o Portero IA registre o visitante e encaminhe a solicitação, para que a decisão de entrada seja humana.
US-3: Como `residente`, quero perguntar sobre regras do conjunto e receber resposta com a fonte publicada, para confiar na informação.
US-4: Como `admin_ph`, quero aceitar ou rejeitar uma resposta sugerida antes do envio, para manter controle humano.
US-5: Como `director`, quero ver cada execução de IA e as fontes citadas, para auditoria (M34).
US-6: Como `residente`, quero registrar ou revogar consentimento por canal, para controlar as mensagens que recebo.

RN-1 (grounding): a IA só responde com base em documentos publicados (M16) e FAQ publicada do mesmo `coproperty_id`. Sem fonte recuperada, a resposta é "escalado a humano" e não há texto afirmativo. Fonte: [ADR-008](../../architecture/adr/ADR-008-ia-assistants.md); [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) Rodada 6, R6-H1 (L210-231).
RN-2 (citas): toda resposta gerada traz ao menos uma `ai_source_ref`. Sugestão sem citação é rejeitada antes de ser mostrada. Fonte: [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) (G-IA: citas obrigatórias).
RN-3 (temas sensíveis): temas legais, fiscais, de cobrança e de PQRS só geram rascunho a partir de plantilla aprovada por humano; a IA não redige fundamento jurídico. Fonte: [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) R6-H2; [debate-cto-agent-os-plataforma](../../archive/2026-12/programa/debates/debate-cto-agent-os-plataforma.md) L101, L142 ("PQRS, DIAN, cobro ejecutable: siempre humano").
RN-4 (aceite humano): nenhum efeito colateral (envio a residente, mudança de estado de M5, cobrança) ocorre sem `accepted_by_user_id` gravado em `ai_suggestion`. Fonte: [ADR-008](../../architecture/adr/ADR-008-ia-assistants.md). Conflito com ADR-019 (agente executa por default): D-2, `pendente CEO`. Até a decisão, vale a regra mais restritiva.
RN-5 (dado pessoal ao provedor): nenhum dado pessoal é enviado ao provedor de IA sem base legal registrada para o `country_code` do tenant em `jurisdiction_rule` (`ai.personal_data_basis`). Sem a regra, a execução é recusada com 422 `JURISDICTION_RULE_MISSING`. Base legal: `[PENDENTE-ASESOR]` (Q-1, D-3). Nenhum padrão de país existe no código.
RN-6 (minimização): antes da chamada ao provedor, nome, telefone e identificadores diretos são removidos ou substituídos por referência opaca. Fonte: [modulo-ia-canales-multicanal](../../product/modulo-ia-canales-multicanal.md) (minimizar PII).
RN-7 (treinamento): mensagens e documentos do conjunto não são usados para treinar modelo global sem opt-in explícito registrado no L0. Provedor com cláusula contratual de não treinamento e sem retenção além da execução (DPA e região `[PENDENTE-ASESOR]`, D-J5). Fonte: [modulo-ia-canales-multicanal](../../product/modulo-ia-canales-multicanal.md); [ADR-008](../../architecture/adr/ADR-008-ia-assistants.md).
RN-8 (Portero IA): o Portero IA nunca libera acesso. Ele registra o visitante, responde dúvidas por FAQ e encaminha a `porteria` (M3) para decisão humana. Fonte: [modulo-ia-canales-multicanal](../../product/modulo-ia-canales-multicanal.md).
RN-9 (envio por canal): envio via WhatsApp passa pela outbox de `integrations/whatsapp/` (ADR-010). Envio que não seja resposta a iniciativa do residente exige `channel_consent` ativo da categoria correspondente; comercial exige opt-in registrado. Fonte: [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) itens 5 e 6; [integracion-comunicaciones-whatsapp](../../engineering/integracion-comunicaciones-whatsapp.md).
RN-10 (horário): envio de cobrança e de lembrete de expensas respeita a janela da Ley 2300 (arts. 3 e 4) por regra em `jurisdiction_rule` (`comms.quiet_hours`), no fuso `America/Bogota`. Aplicação a outras categorias: `[PENDENTE-ASESOR]` (Q-3, G-LEGAL-COMMS-HORARIO). Fonte: [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md); [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) item 7.
RN-11 (logs sem conteúdo): logs e métricas guardam `ai_run_id`, canal, status e contagens; nunca corpo de mensagem, telefone em claro ou prompt completo. Fonte: [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) item 11.
RN-12 (isolamento): a recuperação do RAG filtra por `coproperty_id` na consulta e pela RLS do Postgres. Nenhum resultado de outro tenant entra no contexto do modelo. Fonte: [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md); critico G-TENANT.
RN-13 (sem claim jurídico): copy de canal, FAQ e resposta da IA não afirmam validez jurídica, prazo legal ou efeito de documento sem dictamen. Fonte: [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) G-LEGAL-MKT (L27); [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md).
RN-14 (sem voz): nenhuma interação por voz em GA. Fonte: [ADR-008](../../architecture/adr/ADR-008-ia-assistants.md).
RN-15 (break-glass): leitura de conteúdo L2 por `platform_operator` exige break-glass com motivo, expiração e registro em M34. Fonte: [modulo-ia-canales-multicanal](../../product/modulo-ia-canales-multicanal.md).
RN-16 (kill switch): ativação pelo `director` ou `platform_operator` interrompe novas `ai_run` e envios automáticos do tenant; as pendências vão a `dead` ou a revisão humana. Fonte: [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md); [ADR-013](../../architecture/adr/ADR-013-agent-os-platform-runtime.md).
RN-17 (LlmProvider): `LlmProvider` é a porta única de chamada a provedor de LLM (provedor escolhido em Q-6), com `ai.personal_data_basis`, cota por plano e kill switch (RN-16). Também é usada por agentes de outros módulos como `AiRun` do M42, entre eles o agente de avaliação preventiva de M53, que só retém e é fail-closed (M53 RN-29). Decisão do Julio, 2026-12-10.

## 5. Modelo de dados

Tabelas da PR 1 implementadas na migração `0115_m19_ai`: `ai_budget`, `ai_run`, `ai_tool_call` (desvios em relação às colunas abaixo: seção 9). Decision support (M53): `ai_budget.fraud_risk_daily_token_limit` (integer, nulo, >= 0) é o orçamento diário próprio da finalidade `fraud_risk_assessment`; nulo significa sem chamadas (fail closed). O orçamento geral (`daily_token_limit`) não conta linhas dessa finalidade, e o orçamento de fraude conta só essas linhas. `ai_run.purpose` aceita `fraud_risk_assessment`. As demais tabelas são planejadas e não existem em `apps/api/db/migrations/`. Tabelas com `coproperty_id` recebem RLS com `current_setting('app.coproperty_id')`, padrão de `apps/api/src/db/schema.ts`. `country_code` é `char(2)` ISO 3166-1 alpha-2 em toda entidade com regra ou valor de jurisdição.

`inbox_thread`
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | chave de tenant, RLS |
| country_code | char(2) | não | não | jurisdição |
| channel | text (enum) | não | não | `whatsapp`, `email`, `telegram` |
| contact_person_id | uuid | sim | sim | vínculo a pessoa do conjunto |
| status | text (enum) | não | não | `open`, `waiting_human`, `closed` |
| assigned_user_id | uuid | sim | sim | atendente |
| last_message_at | timestamptz | sim | não | |

Índices: `(coproperty_id, status, last_message_at)`. Unicidade: `(coproperty_id, channel, contact_person_id)` para thread aberta (parcial, `status <> 'closed'`).

`inbox_message`
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant |
| country_code | char(2) | não | não | |
| thread_id | uuid | não | não | FK `inbox_thread` |
| direction | text (enum) | não | não | `in`, `out` |
| body_ref | text | não | sim | conteúdo cifrado em repouso; nunca em log (RN-11) |
| body_hash | char(64) | não | não | SHA-256 do corpo, para dedupe |
| provider_message_id | text | sim | não | id do canal; entrada idempotente |
| sent_by_user_id | uuid | sim | sim | quem enviou |
| created_at | timestamptz | não | não | |

Unicidade: `(coproperty_id, channel, provider_message_id)` para entrada (idempotência de webhook). Retenção: `[PENDENTE-ASESOR]` (Q-2, G-COMMS-RETENCION).

`ai_run` (append-only; mudança de status vai a `ai_run_event`)
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant |
| country_code | char(2) | não | não | |
| provider_key | text | não | não | chave em `ai_provider` |
| purpose | text (enum) | não | não | `reply`, `classify`, `summarize`, `portero` |
| thread_id | uuid | sim | não | |
| input_hash | char(64) | não | não | sem texto de entrada |
| tokens_in, tokens_out | integer | não | não | base para quota |
| cost_minor | bigint | sim | não | valor na moeda do pacote de país |
| created_at | timestamptz | não | não | |

Unicidade: `(coproperty_id, id)`. Índice: `(coproperty_id, created_at)` para quota diária de `max_tokens_day` (ADR-013). Trigger impede UPDATE e DELETE (T-13).

`ai_run_event` (append-only)
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant |
| ai_run_id | uuid | não | não | FK `ai_run` |
| status | text (enum) | não | não | `queued`, `running`, `completed`, `failed`, `blocked_jurisdiction`, `killed` |
| created_at | timestamptz | não | não | |

`ai_tool_call` (append-only)
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant |
| ai_run_id | uuid | não | não | FK |
| tool_id | text | não | não | ferramenta do registro (ADR-013) |
| args_hash | char(64) | não | não | sem argumentos em claro |
| result_status | text (enum) | não | não | `ok`, `denied`, `error` |
| created_at | timestamptz | não | não | |

`ai_suggestion`
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant |
| country_code | char(2) | não | não | |
| ai_run_id | uuid | não | não | FK `ai_run` |
| thread_id | uuid | sim | não | |
| kind | text (enum) | não | não | `reply`, `classification`, `escalation` |
| payload_ref | text | não | sim | texto sugerido, cifrado |
| status | text (enum) | não | não | `proposed`, `accepted`, `rejected`, `expired` |
| accepted_by_user_id | uuid | sim | sim | obrigatório quando `accepted` (RN-4) |
| version | integer | não | não | controle de concorrência (`expected_version`) |
| decided_at | timestamptz | sim | não | |

Unicidade: `(ai_run_id, kind)`. Índice: `(coproperty_id, status)`. Check: `status = 'accepted'` exige `accepted_by_user_id` não nulo.

`ai_source_ref` (append-only)
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant (RN-12) |
| country_code | char(2) | não | não | |
| ai_run_id | uuid | não | não | FK |
| source_type | text (enum) | não | não | `document_version`, `faq_entry` |
| source_id | uuid | não | não | id em M16 ou `faq_entry` |
| score | numeric(5,4) | sim | não | relevância |

`faq_entry`
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant |
| country_code | char(2) | não | não | |
| question | text | não | não | |
| answer | text | não | não | redigida por humano (RN-3, RN-13) |
| status | text (enum) | não | não | `draft`, `published`, `archived` |
| published_by_user_id | uuid | sim | sim | |
| published_at | timestamptz | sim | não | |

Unicidade: `(coproperty_id, question)` para `published`. Só `published` entra no RAG.

`channel_consent`
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant |
| country_code | char(2) | não | não | |
| person_id | uuid | não | sim | titular do consentimento |
| channel | text (enum) | não | não | `whatsapp`, `email`, `telegram` |
| category | text (enum) | não | não | `operativa`, `comercial` (ADR-020 item 6) |
| status | text (enum) | não | não | `granted`, `revoked` |
| source | text | não | não | origem da prova (app, formulário, mensagem) |
| granted_at, revoked_at | timestamptz | sim | não | |

Unicidade parcial: uma linha `granted` ativa por `(coproperty_id, person_id, channel, category)`.

`ai_provider` (catálogo global, sem `coproperty_id`; escrita pelo `platform_operator`)
| Campo | Tipo | Nulo | PII | Notas |
| --- | --- | --- | --- | --- |
| id | uuid | não | não | PK |
| country_code | char(2) | não | não | região e DPA por país |
| provider_key | text | não | não | chave; sem provedor escolhido (D-1) |
| region | text | não | não | `[PENDENTE-ASESOR]` (D-J5) |
| dpa_ref | text | sim | não | referência do DPA assinado |
| no_training | boolean | não | não | exigido `true` (RN-7) |
| retention_days | integer | sim | não | `[PENDENTE-ASESOR]` (Q-2) |
| legal_status | text | não | não | `verified` ou `PENDENTE-ASESOR` |

Unicidade: `(country_code, provider_key)`. Ativação exige `no_training = true` e `dpa_ref` não nulo (T-7).

`jurisdiction_rule` (catálogo global, sem `coproperty_id`; mesmo padrão de [M16](M16-documentos-contratos.md) seção 5)
Chaves usadas por M19: `ai.personal_data_basis`, `ai.provider_region`, `comms.quiet_hours`, `retention.ai_run`, `retention.inbox_message`. Cada linha traz `source_ref` e `legal_status`. Unicidade: `(country_code, rule_key, effective_from)`.

Configuração de quota (`max_tokens_day`, `max_parallel_runs`) é parâmetro do tenant, valor definido pelo CFO (ADR-013); sem valor padrão no código (Q-8).

## 6. API

Rotas da PR 1 existentes em `apps/api/src/app.ts`: `POST /v1/ai/ask` e `GET /v1/ai/usage`. As demais são planejadas; nenhuma rota `/v1/inbox*` existe (seção 9). O prefixo `/v1/ai/*` segue ADR-013; respostas de geração usam SSE (ADR-013).

Escritas com `Idempotency-Key` obrigatório: envio de mensagem, aceite e rejeição de sugestão, criação de `ai_run`. Mesma chave com corpo igual retorna a resposta original; corpo diferente retorna 409 `IDEMPOTENCY_CONFLICT`. Aceite também exige `expected_version`.

| Método | Caminho | Papel | Entrada | Resposta | Erros (HTTP + código) |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/inbox/threads` | `admin_ph`, `director`, `staff`, `porteria` (só Portero) | query: `status`, `channel` | 200 lista paginada | 401 `UNAUTHENTICATED`; 403 `FORBIDDEN_ROLE` |
| GET | `/v1/inbox/threads/:id/messages` | por RBAC; `residente` só própria thread | query: cursor | 200 lista | 404 `NOT_FOUND` (inclusive outro tenant) |
| POST | `/v1/inbox/threads/:id/messages` | `admin_ph`, `staff` | `body`, `channel` | 201 `inbox_message` | 409 `CHANNEL_CONSENT_MISSING`; 422 `QUIET_HOURS`; 422 `JURISDICTION_RULE_MISSING`; 409 `KILL_SWITCH_ACTIVE` |
| POST | `/v1/ai/runs` | `admin_ph`, `staff` (pedido de sugestão) | `purpose`, `thread_id` | 202 `ai_run` (SSE para o conteúdo) | 422 `JURISDICTION_RULE_MISSING`; 429 `AI_QUOTA_EXCEEDED`; 409 `KILL_SWITCH_ACTIVE`; 503 `AI_PROVIDER_UNAVAILABLE` |
| GET | `/v1/ai/suggestions/:id` | `admin_ph`, `staff`, `consejero` (PQRS escaladas) | — | 200 `ai_suggestion` com `ai_source_ref` | 404 `NOT_FOUND`; 403 `FORBIDDEN_ROLE` |
| POST | `/v1/ai/suggestions/:id/accept` | `admin_ph`, `staff` | `expected_version` | 200 `ai_suggestion` `accepted` | 409 `VERSION_CONFLICT`; 409 `INVALID_STATE_TRANSITION`; 403 `FORBIDDEN_ROLE` |
| POST | `/v1/ai/suggestions/:id/reject` | `admin_ph`, `staff` | `expected_version`, `reason` | 200 | 409 `VERSION_CONFLICT`; 409 `INVALID_STATE_TRANSITION` |
| GET | `/v1/ai/runs` | `director`, `revisor_fiscal` (metadados), `platform_operator` (metadados) | query: período | 200 lista (sem conteúdo) | 403 `FORBIDDEN_ROLE` |
| POST | `/v1/ai/faq-entries` | `admin_ph` | `question`, `answer` | 201 `faq_entry` `draft` | 400 `VALIDATION_FAILED` |
| POST | `/v1/ai/faq-entries/:id/publish` | `admin_ph` | `expected_version` | 200 `faq_entry` `published` | 409 `INVALID_STATE_TRANSITION`; 409 `VERSION_CONFLICT` |
| POST | `/v1/inbox/channel-consents` | `residente`, `copropietario` (próprio), `admin_ph` (registro com prova) | `channel`, `category`, `source` | 201 `channel_consent` | 409 `CONSENT_ALREADY_GRANTED`; 403 `FORBIDDEN_ROLE` |
| POST | `/v1/inbox/channel-consents/:id/revoke` | titular ou `admin_ph` | — | 200 | 409 `INVALID_STATE_TRANSITION` |
| POST | `/v1/ai/kill-switch` | `director`, `platform_operator` | `active`, `reason` | 200 | 403 `FORBIDDEN_ROLE` |

Modo `decision_support` (M53, sem rota HTTP): `runDecisionSupport(ctx, request)` em `modules/ai/service.ts`. Nunca lança nem bloqueia o fluxo do chamador. Devolve `{ status: 'ok', output }`, com `score` (0 a 1), `severity` (`low`, `medium`, `high`) e até 5 `reasons` com `code` (`^[a-z0-9_]{3,40}$`) e `summary` (até 160 caracteres, sem PII); qualquer falha de parse ou validação é `invalidOutput`. Caso contrário devolve `{ status: 'ai_unavailable', reason }`, com `reason` em `gateClosed` (flag `AI_DECISION_SUPPORT_ENABLED`, padrão desligada; sem chamada ao provedor), `noProvider`, `aiDisabled`, `budgetExhausted`, `timeout` (`timeoutMs`, padrão 8000, máximo 30000), `invalidOutput`, `providerUnavailable`, `serviceError`, ou erro de entrada (`invalidBody`, `invalidSubjectId`, `invalidFeatures`, `featuresNotMinimized`, `invalidTimeout`). A entrada tem `subjectId` (UUID opaco) e `features` (números e strings curtas de até 40 caracteres, sem PII); não há ferramentas, rascunho de texto nem conteúdo de mensagem de saída. Execuções que chegam ao provedor geram `ai_run` (`completed` ou `failed`, com hash da entrada mínima).

Papel `staff` com ação de aprovação de PQRS não existe; PQRS segue M5 (ver seção 14).

## 7. Eventos

Entrega: outbox transacional por ADR-020 (`proposed`). Tipo no formato `<contexto>.<agregado>.<fato>.v<n>`; `coproperty_id` obrigatório no envelope. Nenhum evento de M19 usa MQTT (MQTT é de M12).

| Tipo | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `inbox.message.received.v1` | M19 (adaptador de canal) | M19 (classificador), M6 (contagem) | `event_id`, `coproperty_id`, `country_code`, `thread_id`, `occurred_at`, `channel` | outbox |
| `inbox.message.sent.v1` | M19 | M34 (trilha), M6 | mesmo + `message_id`, `delivery_status` | outbox |
| `ai.run.completed.v1` | M19 (`ai_run`) | M34, M37 (métricas sem conteúdo) | `event_id`, `coproperty_id`, `country_code`, `ai_run_id`, `tokens_in`, `tokens_out` | outbox |
| `ai.suggestion.proposed.v1` | M19 | M5 (PQRS), inbox | `event_id`, `coproperty_id`, `ai_run_id`, `suggestion_id` | outbox |
| `ai.suggestion.accepted.v1` | M19 | M34, consumidor de efeito (M5/M6) | mesmo + `accepted_by_user_id` | outbox |
| `ai.suggestion.rejected.v1` | M19 | M34 | mesmo + `reason` | outbox |
| `comms.consent.granted.v1` / `comms.consent.revoked.v1` | M19 (`channel_consent`) | M6, adaptador WhatsApp | `event_id`, `coproperty_id`, `country_code`, `channel`, `category` | outbox |
| `ai.kill_switch.activated.v1` | M19 | M37, adaptadores de envio | `event_id`, `coproperty_id`, `actor` | outbox |

Consumidores idempotentes por `event_id` (`processed_event`, ADR-020). Envio de canal segue `delivery_attempt` (ADR-020 item 4). Topologia NATS (subject por `type`, stream por contexto) segue ADR-020 item 12, `proposed`.

## 8. NFR

Jurisdição (CO) e reutilização:
- Específico de Colômbia (não reutilizar sem adaptação): Ley 1581/2012 (base de tratamento, encargado, transferência e subencargado do provedor de IA; `[PENDENTE-ASESOR]`, Q-1); Ley 2300 (horário de contato em cobrança e lembrete; `[PENDENTE-ASESOR]`, Q-3); ToS de WhatsApp para uso de canal não oficial (G-LEGAL-WHATSAPP, Q-4); `America/Bogota`, `es-CO` e `COP` como valores do pacote CO.
- Reaproveitável: `country_code` nas entidades; modelo de consentimento por categoria; `ai_run` e `ai_tool_call` append-only; aceite humano de sugestão; RAG por tenant; outbox e idempotência; adaptadores de canal e de provedor por interface.
- Integração de provedor de IA, de canal, de pagamento ou fiscal segue [multi-pais-nucleo-y-adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md). País novo exige pacote próprio, revisão de advogado local e ADR.

Outros requisitos:
- Retenção: `ai_run`, `inbox_message`, `delivery_attempt` por `jurisdiction_rule` (`retention.*`). Valores `[PENDENTE-ASESOR]` (Q-2, G-COMMS-RETENCION). Purga por job com registro em M34.
- Auditoria: `ai_run`, `ai_run_event`, `ai_tool_call`, `ai_suggestion` e `channel_consent` são trilha imutável; visível a `director` e M34.
- Fuso e locale: `America/Bogota` e `es-CO` do pacote CO, por copropiedade; datas em `timestamptz`.
- Residência de dados: região do provedor de IA e do armazenamento por país é `[PENDENTE-ASESOR]` (D-J5, Q-5).
- Performance: resposta de geração em streaming (SSE, ADR-013). SLO de latência e de custo por conversa: sem fonte; Q-8 com dono CTO e CFO.
- Segurança: ferramentas com escopo mínimo por `purpose`; prompt injection tratado como ameaça (dono CSO). Chaves de provedor fora do repositório, em cofre de segredos.

## 9. Estado real no repo

Evidência (verificada em `apps/api`, branch `claude/m19-ia-pr1`, PR 1):
- Implementado: `apps/api/src/integrations/ai/`. `provider.ts` define a interface `LlmProvider` (`complete(request)` devolve texto, uso de tokens e motivo de parada). `models.ts` registra os ids como string (`claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`). `fake-provider.ts` é o provedor roteirizado dos testes. `registry.ts` não configura provedor real: em produção devolve `null`.
- Implementado: `apps/api/src/modules/ai/`. `ai-rules.ts` tem a guarda de orçamento (sem limite ou com limite NULL, recusa com `aiDisabled`; usado no dia igual ou acima do limite, recusa com `budgetExhausted`), o dia do orçamento em `America/Bogota`, o minimizador de PII (e-mail, celular, CC, NIT, cédula, passaporte, números de 7 a 10 dígitos), a regra de rascunho (respostas e Portero saem como `draft_pending_approval`) e a validação. `service.ts` tem `runAi`: lock `FOR UPDATE` em `ai_budget`, minimização, chamada ao provedor e gravação de `ai_run` na mesma transação.
- Implementado (decision support, M53): `runDecisionSupport` com gate `AI_DECISION_SUPPORT_ENABLED` (desligado por padrão), orçamento próprio por `fraud_risk_daily_token_limit`, timeout com `Promise.race` (padrão 8000 ms, máximo 30000 ms), parser de saída estrito e ledger `ai_run` para cada execução que chega ao provedor, inclusive falhas. Não há rota HTTP para esse modo.
- Implementado: `POST /v1/ai/ask` (papéis `admin_ph` e `presidente_consejo`; sem provedor configurado responde 503 `aiNotConfigured`) e `GET /v1/ai/usage` (`admin_ph`). Registro em `apps/api/src/app.ts`.
- Implementado: tabelas `ai_budget`, `ai_run` e `ai_tool_call`, com RLS `FORCE` e migração `apps/api/db/migrations/0115_m19_ai.sql`. Gatilho append-only (T-13) em `ai_run` e `ai_tool_call`. O app role não tem `UPDATE` nem `DELETE` nessas tabelas.
- Desvios da seção 5 na PR 1: `ai_run` tem `prompt_tokens` e `completion_tokens` (sem `country_code`, `provider_key`, `thread_id`, `cost_minor`); `status` aceita só `completed` ou `failed`, e uma recusa por orçamento não gera linha. Não existem `ai_run_event`, `ai_source_ref`, `ai_suggestion`, `ai_provider`, `jurisdiction_rule` nem `channel_consent`. Motivo: escopo da PR 1 (provedor, ledger e orçamento).
- Não implementado (bloqueia gates abertos): RAG e grounding (RN-1, RN-2). A resposta de `POST /v1/ai/ask` não tem fontes citadas; por isso ela sai só como rascunho pendente de aprovação humana, nunca como texto enviado. Também faltam `ai_suggestion` e aceite (RN-4), `jurisdiction_rule` e a guarda `ai.personal_data_basis` (RN-5; a minimização roda sempre, `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`), kill switch (RN-16), cota de execuções simultâneas (`max_parallel_runs`), inbox, consentimento de canal, canais WhatsApp, e-mail e Telegram, e Portero IA.
- Fixture real, não grounding: `apps/api/src/integrations/openbot/tools.ts`. `gestiaph_list_coproperties` (linha 22) é real, via membresías. `gestiaph_list_pqrs_open` (linha 26), `gestiaph_portfolio_summary` (linha 34) e `gestiaph_draft_pqrs_reply` (linha 42) respondem `not_implemented`. A referência antiga a `delinquent_units: 0` em `tools.ts:35` não existe mais no código: o stub foi removido, e não há mais saldo de cartera fixo.
- Provedores de IA aparecem só em texto: `apps/api/src/integrations/agents/constants.ts` e `apps/api/src/integrations/agents/well-known.ts:25`. Nenhum SDK de provedor está em `package.json`.
- Nenhum publicador de evento de domínio de M19 (ADR-020 segue `proposed`).
- Contratos e web: nenhuma tela de inbox ou de IA em `apps/web/src/`; nenhum schema de IA em `packages/contracts/src/`.
- Integração WhatsApp (Baileys): nenhum código em `apps/api/src/integrations/whatsapp/`.

Decision support (M53, mesmo branch): `apps/api/src/modules/ai/decision-support.ts` (parser e validação puros, `parseDecisionSupportOutput`) e `service.ts` (`runDecisionSupport`). `ai-rules.ts` acrescenta a finalidade `fraud_risk_assessment` (fora de `POST /v1/ai/ask`). Testes: `decision-support.test.ts` (27 testes puros) e `decision-support-rls.test.ts` (18 testes; 4 sem banco: gate, provedor ausente e validação).

Estado de evidência: `parcial` (PR 1). Testes da PR 1: `apps/api/src/modules/ai/ai-rules.test.ts` (regras puras, 19 testes), `ai-rls.test.ts` (Postgres: orçamento ausente e esgotado, tokens gravados, PII fora do payload, isolamento entre copropiedades, append-only e corrida de orçamento; 9 testes) e `ai-http.test.ts` (matriz de papéis e códigos HTTP; 19 testes).

## 10. Testes

Testes planejados. Estado na PR 1 (`parcial`), por teste: T-1 parcial (isolamento de `ai_run` e `ai_budget`; o RAG não existe); T-6 parcial (e-mail, celular e documento por padrão; nomes não são detectados); T-12 implementado (quota por `coproperty_id`; o orçamento de outro tenant não é consumido); T-13 implementado. T-5 não implementado (sem `jurisdiction_rule`). T-2, T-3, T-4, T-7 a T-11, T-14 e T-15 não implementados nesta PR. Cada teste abaixo falha se o defeito indicado existir.

- T-1 (RN-12, US-3): residente de copropiedade A pergunta e recebe trecho de FAQ ou documento de B. Falha se o filtro `coproperty_id` ou a RLS faltar no RAG.
- T-2 (RN-1, RN-2): pergunta sem fonte recuperada não gera texto afirmativo; sugestão sem `ai_source_ref` é rejeitada. Falha se o gerador responder sem grounding.
- T-3 (RN-4, US-4): `POST` de envio com sugestão em `proposed` e sem aceite retorna 409 e não cria `inbox_message` de saída. Falha se o efeito ocorrer antes do aceite.
- T-4 (RN-4, seção 6): aceite com `expected_version` antigo retorna 409 `VERSION_CONFLICT` e não envia. Falha se duas aceitações concorrentes enviarem duas vezes.
- T-5 (RN-5, seção 8): tenant com `country_code` sem `jurisdiction_rule` `ai.personal_data_basis` recebe 422 e nenhuma chamada ao provedor é feita. Falha se houver valor padrão de país no código.
- T-6 (RN-6): payload enviado ao provedor não contém nome, telefone nem identificador direto. Falha se a minimização não remover esses campos.
- T-7 (RN-7, seção 5): `ai_provider` sem `no_training = true` ou sem `dpa_ref` não pode ser ativado. Falha se a ativação aceitar configuração incompleta.
- T-8 (RN-8, US-2): fluxo do Portero IA não chama nenhuma ação de liberação de acesso em M3. Falha se a ferramenta de liberação estiver no registro do Portero.
- T-9 (RN-9, US-6): envio de mensagem comercial sem `channel_consent` `granted` retorna 409 `CHANNEL_CONSENT_MISSING` e não entra na outbox. Falha se o adaptador enfileirar sem consentimento.
- T-10 (RN-10): envio de cobrança fora da janela `comms.quiet_hours` retorna 422 `QUIET_HOURS` no fuso `America/Bogota`. Falha se o cálculo usar UTC ou fuso fixo no código.
- T-11 (RN-11): logs e métricas de `ai_run` capturados não contêm corpo de mensagem nem telefone. Falha se algum campo de conteúdo for registrado.
- T-12 (ADR-013, quota): execução que excede `max_tokens_day` do tenant retorna 429 `AI_QUOTA_EXCEEDED`; a quota de outro tenant não é consumida. Falha se o contador não for por `coproperty_id`.
- T-13 (seção 5, append-only): UPDATE ou DELETE em `ai_run`, `ai_tool_call` e `ai_source_ref` falha. Falha se a trigger não existir.
- T-14 (RN-16, ADR-019): com kill switch ativo, nenhum `ai_run` novo e nenhum envio automático ocorre; pendências vão a `dead` ou revisão humana. Falha se a fila continuar após a ativação.
- T-15 (RN-15): leitura de conteúdo por `platform_operator` sem break-glass retorna 403 `FORBIDDEN_ROLE`. Falha se o papel L0 ler L2 por padrão.

## 11. Debate e decisões

Debate de simulação (não é decisão do CEO). Uma linha por papel da equipe completa; papel sem impacto registra o motivo.

| Papel | Posição | Objeção / condição | Fonte |
| --- | --- | --- | --- |
| CEO | Decide D-1 (provedor), D-2 (HITL), D-9 (prioridade) e D-10 (nome/ID). | Sem decisão, M19-1 não começa; debate não substitui decisão. | [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) L56, L227 |
| CTO | Orquestrador, fila e registro de ferramentas por ADR-013; RAG só sobre M16 e FAQ; outbox por ADR-020; RLS por tenant. | G-TENANT e G-AGENT-OS abertos; nenhum endpoint sem RLS e teste de fuga. | [ADR-013](../../architecture/adr/ADR-013-agent-os-platform-runtime.md); [debate-cto-agent-os-plataforma](../../archive/2026-12/programa/debates/debate-cto-agent-os-plataforma.md) |
| SD | Contextos separados: `inbox`/`ai` (M19) e `communications` (M6). M19 não escreve direto em canal externo. | Envio sempre por outbox (ADR-020 item 1). | [debate-sd](../../archive/2026-12/programa/debates/debate-sd.md); [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) |
| SA | Interfaces `LLMProvider` e `MessageChannelProvider` resolvidas por `country_code`; WhatsApp por ADR-010; e-mail e Telegram sem provedor escolhido. | Sem adaptador de e-mail antes de G-COMMS-EMAIL-SMS. | [debate-sa](../../archive/2026-12/programa/debates/debate-sa.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md) |
| DP | Dado pessoal ao provedor só com base legal por país em `jurisdiction_rule`; minimização; sem constante de país. | Base legal e residência são `[PENDENTE-ASESOR]` (D-3, D-J5). | [debate-dp](../../archive/2026-12/programa/debates/debate-dp.md); [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) |
| CPO | Sequência A, B e C (fonte de produto); Portero IA como piloto; plantillas humanas em es-CO antes de IA redigir avisos. | IA que redige aviso soa não colombiano; plantilla humana primeiro (debate-cpo L307). G-IA aberto. | [debate-cpo](../../archive/2026-12/programa/debates/debate-cpo.md) L307; [modulo-ia-canales-multicanal](../../product/modulo-ia-canales-multicanal.md) |
| CFO | Quota por tenant (`max_tokens_day`, `max_parallel_runs`) é parâmetro do CFO; custo por `ai_run` em `cost_minor`. | Valores de quota sem fonte: Q-8. | [ADR-013](../../architecture/adr/ADR-013-agent-os-platform-runtime.md); [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md) |
| COO | Operação com humano responsável por fila e por PQRS; Portero IA só registra e encaminha. | Agente opera por default (ADR-019) só com kill switch e ApprovalRequest; conflito em D-2. | [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md); [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md) |
| CMO | Nenhum claim de "asesor jurídico", "respuesta legal" ou "atención 24/7 con validez"; copy sem promessa de resposta automática. | G-LEGAL-MKT aberto; RN-13. | [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L27; [debate-cmo](../../archive/2026-12/programa/debates/debate-cmo.md) |
| CHRO | Sem impacto direto no escopo de M19. Motivo: a IA não avalia pessoal. Condição: se `staff` for medido por IA (tempo, qualidade de atendimento), reabrir com CHRO e DP. | Sem métrica de atendente nesta spec. | [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md) |
| CCO | Contratos de provedor de IA e de canal (DPA, subencargado) antes de qualquer piloto. | Sem DPA assinado, sem ativação (`ai_provider.dpa_ref`). | [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md); [critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L28 |
| CCS | Residente sabe que está falando com IA e pode pedir humano a qualquer momento; avisos via M6. | Escalação para humano sempre disponível; sem fingir ser atendente. | [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md) |
| CSO | Prompt injection tratado como ameaça; ferramentas com escopo mínimo; log sem conteúdo; break-glass; kill switch. | Dado de residente no RAG exige avaliação de residência (D-J5). | [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md) L117, L134; [ADR-013](../../architecture/adr/ADR-013-agent-os-platform-runtime.md) |
| Legal | Base legal de envio ao provedor (Ley 1581), janela da Ley 2300 fora de cobrança e ToS do WhatsApp exigem dictamen. | Sem dictamen, nenhum envio automático e nenhum dado pessoal ao provedor. | [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md); [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) item 7 |
| Crítico | Bloqueia uso de IA sem grounding, sem HITL em PQRS/legal e sem fonte; bloqueia envio sem consentimento. | C-1 a C-6 abaixo. | [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) L210-231 |

Objeções do Crítico:
- C-1 (R6-H1, Alta): IA sem grounding responde com informação inventada sobre o conjunto. Bloqueia RN-1 e T-2.
- C-2 (R6-H2, Alta): IA em PQRS ou tema legal sem HITL. Bloqueia RN-3 e RN-4.
- C-3: dado pessoal enviado ao provedor sem base legal por país. Bloqueia RN-5 e T-5.
- C-4: conteúdo de mensagem ou telefone em log (M37). Bloqueia RN-11 e T-11 ([critico-consolidado](../../archive/2026-12/programa/critico-consolidado.md) L79, G-COMPLIANCE-AUDIT).
- C-5: resultado de outro tenant no RAG. Bloqueia RN-12 e T-1 (G-TENANT).
- C-6: copy com claim jurídico em canal ou FAQ. Bloqueia RN-13 (G-LEGAL-MKT).

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Provedor de LLM não escolhido. | [ADR-008](../../architecture/adr/ADR-008-ia-assistants.md) (proposed) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): provedor de LLM atrás de adaptador por capacidade; nenhum provedor fixado nesta spec: a escolha de provedor precisa de ADR própria quando o módulo entrar em código |
| D-2 | HITL (`accepted_by_user_id` antes de efeito) versus ADR-019 (agente executa por default com ApprovalRequest). D-O3 §2 aponta ADR-019 (accepted) sobre ADR-008 (proposed) para ações não sensíveis; ações sensíveis (RN-3) seguem humanas. Baseline até decisão: HITL (RN-4). | [ADR-008](../../architecture/adr/ADR-008-ia-assistants.md); [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md); critico R6 | `aceita` (decidida pelo coordenador, por delegação do dono, 2026-12-10): ações sensíveis seguem com aprovação humana (RN-3); ações não sensíveis seguem ADR-019 |
| D-3 | Base legal para envio de dado pessoal ao provedor de IA, por país (CO: Ley 1581). | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md); [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) | `pendente asesor` |
| D-4 | Retenção de `inbox_message`, `ai_run`, `delivery_attempt` e `ai_suggestion`. | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) (G-COMMS-RETENCION) | `pendente asesor` |
| D-5 | Chat aberto a residente adiado até decisão (RAG só em resumo e busca na etapa B). | [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) R6; [modulo-ia-canales-multicanal](../../product/modulo-ia-canales-multicanal.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): chat aberto a residente adiado; RAG só em resumo e busca na etapa B: reduz risco antes de decisão de G-IA |
| D-6 | E-mail e Telegram: provedor não escolhido; Telegram sem fonte de decisão de canal. | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) item 5; [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) L56 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): e-mail usa o adaptador de e-mail do M6; Telegram fica fora da v1: reaproveita um adaptador; Telegram sem fonte de decisão |
| D-7 | WhatsApp via Baileys (ADR-010 accepted); uso do canal sob ToS é G-LEGAL-WHATSAPP. Substitui a proposta anterior de BSP. | [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md); [integracion-comunicaciones-whatsapp](../../engineering/integracion-comunicaciones-whatsapp.md) | `aceita (ADR-010)`; gate aberto |
| D-8 | Sem treinamento com dados do conjunto sem opt-in explícito no L0. | [modulo-ia-canales-multicanal](../../product/modulo-ia-canales-multicanal.md) | `aceita (produto, draft)` |
| D-9 | Prioridade do módulo: catálogo `P2` stub Capa A versus etapas A/B/C de produto e GAOS M42 `P1 E5`. | [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) L56, L78; [modulo-ia-canales-multicanal](../../product/modulo-ia-canales-multicanal.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): prioridade P2 no catálogo; as etapas A, B e C seguem o produto; GAOS fica no M42: mantém o catálogo como fonte de prioridade |
| D-10 | Nome e ID de M19; "Email M38" (produto) conflita com M38 Google Workspace (catálogo L75). Resolvido por D-O3 §5: M38 = Google Workspace; e-mail/SMS não tem ID próprio (G-COMMS-EMAIL-SMS). Texto da spec que cita "Email M38" deve ser corrigido. | [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) L75; [M38](M38-google-workspace.md) | `resolvido` |
| D-11 | Janela da Ley 2300 aplicada a cobrança e lembrete (default CO) e extensão a outras categorias. | [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md); [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) item 7 | `pendente asesor` [PENDENTE-ASESOR] Q-3 (D-O3 §6: mais restritivo; default de ADR-019 aplicado só a cobrança e lembrete) |
| D-12 | Portero IA não autoriza acesso; decisão humana em M3. | [modulo-ia-canales-multicanal](../../product/modulo-ia-canales-multicanal.md) | `aceita (produto, draft)` |
| D-13 | Residência de dados do provedor e do armazenamento por país. | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) (D-J5) | `pendente asesor` |
| D-14 | Guarda de país sem pacote `jurisdiction_rule` (D-J3): recusa na aplicação. | [multi-pais](../../architecture/multi-pais-nucleo-y-adaptadores.md) (D-J3) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): sem pacote jurisdiction_rule, recusa na aplicação: regra multi-país |
| D-15 | Voz em GA fora deste módulo (ADR-008). | [ADR-008](../../architecture/adr/ADR-008-ia-assistants.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): voz em GA fica fora do M19 (ADR-008): fronteira já definida |
| D-16 | Marketing e comunicação comercial fora deste módulo (M29; G-LEGAL-MKT). | [catalogo-modulos](../../archive/2026-12/programa/catalogo-modulos.md) | `pendente CEO` |
| D-17 | Runtime de agentes e orquestração fora deste módulo (M42, ADR-013, ADR-014). | [ADR-013](../../architecture/adr/ADR-013-agent-os-platform-runtime.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): runtime de agentes fica no M42: fronteira já definida |
| D-18 | Emissão de documento fiscal fora deste módulo (M13, DIAN). | [M13](./M13-fiscal-contabilidad.md) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): emissão de documento fiscal fica fora do M19 (M13): fronteira fiscal |
| D-19 | Brasil fora do sistema (D-O1). | [decisoes-do-dono-2026-12-09](../../archive/2026-12/programa/decisoes-do-dono-2026-12-09.md) D-O1 | `aceita (D-O1: fora do sistema)` |
| D-20 | `LlmProvider` do M19 atende o agente de avaliação preventiva de M53 (`AiRun` do M42), só retém, fail-closed (RN-17; M53 RN-29, D-20) | decisão Julio 2026-12-10 | `[DECIDIDO-CEO 2026-12-10, revogável]` |

Conflitos de fonte (registro: `docs/programa/registro-conflitos/M10a19.md`): D-2 (`pendente CEO`), D-9 (`pendente CEO`), D-10 (`resolvido`), D-11 (`pendente asesor`).

## 12. Perguntas abertas

| ID | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Qual é a base legal, sob a Ley 1581/2012, para enviar nome, conteúdo de mensagem e identificador de residente (ainda que pseudonimizado) a um provedor de IA com sede fora da Colômbia? | Asesor legal CO | antes de G-IA fechar |
| Q-2 | Quais são os prazos de retenção de `inbox_message`, `ai_run`, `ai_suggestion` e `delivery_attempt` para a categoria operativa do conjunto? | Asesor legal CO | antes de M19-1 |
| Q-3 | A janela da Ley 2300 (arts. 3 e 4) se aplica a mensagens operativas além de cobrança e lembrete de expensas? | Asesor legal CO | antes de M19-8 (G-LEGAL-COMMS-HORARIO) |
| Q-4 | O uso de WhatsApp por Baileys (não oficial) para atendimento e avisos é compatível com os termos da Meta? Qual é o risco de bloqueio do número e qual é o plano de contingência? | Legal + CTO | antes de M19-2 (G-LEGAL-WHATSAPP) |
| Q-5 | O provedor de IA aceita DPA com cláusula de não treinamento, sem retenção além da execução e com região na Colômbia ou em país com nível adequado? | CCO + CTO | antes de ativar `ai_provider` |
| Q-6 | Qual provedor de LLM e de e-mail é escolhido, com linha no catálogo, doc oficial e versão estável? | CEO + CTO | antes de M19-4 |
| Q-7 | Telegram entra no escopo de M19 ou fica fora? Qual é o provedor? | CEO | antes de M19-10 |
| Q-8 | Quais são os valores de `max_tokens_day`, `max_parallel_runs` e o SLO de latência e custo por conversa? | CFO + CTO | antes de M19-5 |
| Q-9 | Quem é o responsável de tratamento das conversas (administradora, conjunto ou GestiaPH como encargado) para o registro de ROPA? | Asesor legal CO + CSO | antes de M19-1 |

## 13. Riscos

- R-1: dado pessoal enviado ao provedor de IA sem base legal por país. Mitigação: RN-5, RN-6, T-5, T-6; bloqueio até Q-1.
- R-2: resposta incorreta sobre expensas ou PQRS. Mitigação: RN-1 a RN-4, T-2, T-3; HITL até D-2.
- R-3: vazamento entre copropiedades via RAG. Mitigação: RN-12, T-1; bloqueio em G-TENANT.
- R-4: bloqueio do número WhatsApp por uso de canal não oficial. Mitigação: Q-4, ADR-010 e plano de contingência por canal; sem envio em massa.
- R-5: custo de tokens sem teto por conjunto. Mitigação: quota por tenant (ADR-013), T-12, Q-8.

## 14. Fora de escopo

- Voz em GA (D-15).
- Chat aberto a residente (D-5).
- Autorização de acesso ou de entrada por IA (RN-8; D-12).
- Decisão de PQRS, DIAN ou cobrança executável sem humano (RN-3; D-2).
- Treinamento de modelo com dados do conjunto sem opt-in (RN-7; D-8).
- Marketing e comunicação comercial (M29; D-16).
- Runtime de agentes e orquestração (M42, ADR-013, ADR-014; D-17).
- Provedor de e-mail e SMS antes de G-COMMS-EMAIL-SMS (D-6).
- Emissão de documento fiscal (M13, DIAN; D-18).
- Brasil fora do sistema (D-O1; D-19).

## 15. Backlog

Épica: `E6 + transversal`. Gate indicado em cada item. IDs no formato `<ID>-<n>`.

| ID | Item | Gate | Depende de |
| --- | --- | --- | --- |
| M19-1 | Schema `inbox_thread`, `inbox_message` com RLS e `country_code` | G-TENANT | D-10, Q-2, Q-9 |
| M19-2 | Adaptador WhatsApp de entrada e saída via outbox (ADR-010) | G-LEGAL-WHATSAPP | Q-4, ADR-020 |
| M19-3 | `channel_consent` e opt-in/opt-out com prova | G-LEGAL-WHATSAPP, G-COMMS-PLATFORM | M19-1 |
| M19-4 | RAG por `coproperty_id` sobre M16 e FAQ publicada | G-IA, G-TENANT | M16-2, D-1, Q-6 |
| M19-5 | `ai_run`, `ai_run_event`, `ai_tool_call` append-only e quotas | G-AGENT-OS | ADR-013, Q-8 |
| M19-6 | `ai_suggestion` com aceite, rejeição e `expected_version` | G-IA | D-2, M19-4 |
| M19-7 | Guarda `ai.personal_data_basis` e minimização antes do provedor | G-IA, G-LEGAL-WHATSAPP | D-3, Q-1, Q-5 |
| M19-8 | Janela horária por `comms.quiet_hours` e kill switch | G-AGENT-OPS, G-LEGAL-COMMS-HORARIO | Q-3, ADR-019 |
| M19-9 | Portero IA piloto (etapa C da fonte de produto), sem autorização de acesso | G-IA | M3, M19-6 |
| M19-10 | Adaptadores de e-mail e Telegram | G-COMMS-EMAIL-SMS | Q-7, D-6 |
| M19-11 | Porta `LlmProvider` consumida por agentes de outros módulos, incluindo a avaliação preventiva de M53 (RN-17, D-20) | G-IA, G-AGENT-OPS | M19-5, M53-12 |
