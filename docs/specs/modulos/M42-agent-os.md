---
modulo: M42
estado: parcial
completude: 28
dono: SEG
prioridade: P1
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M42 Agent OS plataforma (GAOS): especificação técnica

> **Estado auditado (2026-12-12):** `parcial` · 28% · P1 · dono SEG — [índice único de módulos](../../modulos/README.md). MCP/OpenBot + UI mock; sem `AiRun`/fila/worker próprios (drafts #348/#124). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Recorte 2 (slice 2, migration 0118 para o agregado de uso): `GET /v1/gaos/tasks` (lista de `AiRun` do conjunto), `POST /v1/gaos/drafts/:id/confirm` (id = `tool_call_id` do rascunho; aprova a `ApprovalRequest` pendente — segregação RN-9 e `Idempotency-Key` obrigatória) e `GET /v1/gaos/admin/usage?period=YYYY-MM` (métricas de plataforma agregadas por status e módulo, sem conteúdo de conjunto).
Status de evidência: `parcial` (núcleo em código, 2026-12-12). A migration `0117_m42_agent_os_core` (recorte do #348, slot 0117 da fila viva) criou `gaos_agent_mandates`, `gaos_ai_runs`, `gaos_tool_calls` (append-only, hash chain), `gaos_approval_requests`, `gaos_kill_switch` e `gaos_kill_switch_audit` (append-only), com RLS `TO gestiaph_app` (regra C) e rotas `/v1/gaos/*` em `apps/api/src/modules/agent-os/` (mandatos, token de agente, runs, tool calls, aprovações humanas, kill switch por copropriedade/módulo/agente e global em `/v1/platform/ai/kill-switch`), contratos em `packages/contracts/src/agent-os.ts` e seed demo (`seed/modules/agent-os.ts`). Fronteira M19×M42: M19 é o provedor LLM/orçamento; M42 é mandato/run/aprovação/kill switch. Ainda sem fila, worker, executor de tools nem UI própria; as rotas MCP/OpenBot do canal M19 (ver "## 9") seguem separadas e não são GAOS. Completude auditada acima só muda na próxima auditoria.
Status de preparação: `bloqueado` (G-AGENT-OS aberto; G-IA em progresso ou aberto; G-PLATFORM-ADMIN aberto; G-TENANT em progresso; D-1, D-2 e D-3 decididos em 2026-12-13 `[DECIDIDO-CEO 2026-12-13]`; D-4 a D-7, D-10 e D-11 pendentes).
Jurisdição aplicável: `CO` (com agnosticismo de país no núcleo). Ver "## Jurisdição (multi-país)".

Gates:
- G-AGENT-OS: `abierto` (`docs/programa/critico-consolidado.md:36`, único registro). Bloqueia GAOS G1–G2. Exige cola com auditoria `AiRun`, tools com RLS, sem shell para cliente e limites por plano.
- G-IA: `en progreso` (`critico-consolidado.md:35`) × `abierto` (`:90`). Sem dossiê datado: vale `abierto` (D-O3). Bloqueia GA IA-02+. Exige grounding, human-in-the-loop e ADR de provedor.
- G-AGENT-OPS: `en progreso` (`:74`). Operação de agentes (cargos, supervisão, mandato) e base de M52 §4.4.
- G-PLATFORM-ADMIN: `abierto` (`:63`). Bloqueia painel L0 de métricas (AOS-07 e M42-7).
- G-TENANT: `abierto` (`:25`, `:109`, `:127` em `en progreso`; `:327` em `abierto`). Sem dossiê datado: vale `abierto` (D-O3). Fonte de isolamento para RLS e kill switch por tenant.

Fontes:
- [agent OS plataforma](../../product/modulo-agent-os-plataforma.md) (front-matter: `status: accepted`, `adr: ADR-013`)
- [ADR-013 runtime GAOS](../../architecture/adr/ADR-013-agent-os-platform-runtime.md) (`accepted`)
- [ADR-014 runtime nativo sem Orca/OpenBot](../../architecture/adr/ADR-014-runtime-nativo-sem-orca-openbot.md) (`accepted`)
- [ADR-015 integração OpenBot plugin](../../architecture/adr/ADR-015-integracao-openbot-plugin.md)
- [ADR-019 operação por agentes humanos residuais](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md)
- [ADR-021 fork OpenBot em contêiner](../../architecture/adr/ADR-021-fork-openbot-servidor-contenedor.md) (`accepted` no front-matter; aprovação do CEO pendente no corpo)
- [debate CTO agent OS](../../archive/2026-12/programa/debates/debate-cto-agent-os-plataforma.md)
- [M52 equipo operativo](M52-equipo-operativo.md) (§4.4, §8.4, RN-13…RN-21)
- [M53 anti-fraude](M53-anti-fraude.md) (RN-12…RN-17; C-1…C-8)
- [mapa de superfícies de fraude](../../archive/2026-12/programa/mapa-superficies-fraude.md) (C-1…C-17)
- [catálogo de módulos](../../archive/2026-12/programa/catalogo-modulos.md) (M42: `:78`, E5, P1)

Caminhos de código relativos à raiz do repo.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, Ley 527, DIAN, COP, America/Bogota, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Entra: camada em nuvem que orquestra trabalho de IA e automação assistida por cliente (administradora, conjunto, L0). Cola de tarefas, agentes com mandato, tools acotados, escalonamento humano, kill switch e trilha append-only.

Modelo (ADR-019, M52 §4.4): agente é colaborador com cargo, função, supervisor e as mesmas regras e permissões de um funcionário humano, operando 24/7. Humano só para HUMAN_ONLY (ADR-019 §3) e para `ApprovalRequest`. Cadastro de cargos e equipe fica em M52; esta spec não redefine cargos e referencia M52.

Não entra: substituir `apps/api`; contabilidade ou DIAN; shell do residente; runtimes de terceiros (Orca, OpenBot como runtime de negócio); Codex ou Claude Code no cliente.

Público: P-ADM, P-COP e P-PLT (L0). Shell: DB-A e DB-B (uso), dashboard L0 (métricas `AiRun`, custo, abuso).

Nome de produto (es-CO): "Centro de agentes GestiaPH". Não expor "GAOS" na UI.

Ponto de atenção: `integrations/openbot` e `/v1/agents/mcp` existem como canal de integração (ADR-015), não como GAOS. Não contam como evidência de M42.

Fraude: agente que toca dinheiro, contrato, fornecedor, pessoal, comissão, assembleia ou prestação de contas herda os controles de M53 e os pontos C-1…C-17 do mapa. Em especial: C-1 (leitura ampla do agente = superusuário de fato), C-8 (agente sem kill switch por tenant) e C-12 (staff e avaliação, M52).

Base de conhecimento compartilhada (mapa §5A, R-A1…R-A6): global = catálogo de tools e plantillas de cargo; por tenant = todo `AiRun`, `ToolCall`, mandato, memória e dado de conjunto. Nenhum run lê ou escreve dado de outro tenant. Escrita em global é proibida ao agente (RN-13).

Receitas M49–M51: não aplica. Cobrança ou locação ficam em M8 e M51 com mandato próprio.

## 2. Bloqueios

| Gate | Estado | Efeito em M42 | Evidência |
| --- | --- | --- | --- |
| G-AGENT-OS | `abierto` | Bloqueia GAOS G1–G2 e qualquer `AiRun` em produção | `critico-consolidado.md:36` |
| G-IA | `abierto` (`:90`; `:35` diz `en progreso`) | Bloqueia AOS-03 e AOS-04 (IA-02+) | `critico-consolidado.md:35`, `:90` |
| G-AGENT-OPS | `en progreso` | Bloqueia cargos e supervisão de agente (RN-1, RN-2) | `critico-consolidado.md:74` |
| G-PLATFORM-ADMIN | `abierto` | Bloqueia painel L0 (AOS-07, M42-7) | `critico-consolidado.md:63` |
| G-TENANT | `en progreso` | Bloqueia RLS por `coproperty_id` e kill switch por tenant | `critico-consolidado.md:21`, `:109`, `:127`, `:327` |
| M52 D-16 | `[DECIDIDO-CEO 2026-12-13]` sim; pendente CHRO + Legal + CTO para a ADR | Modelo "agente como colaborador" decidido pelo CEO; ADR continua não accepted | `M52-equipo-operativo.md` (D-16) |
| M52 D-14 / D-17 | `[DECIDIDO-CEO 2026-12-13]` (M42 D-3 e D-2); D-15 pendente CEO + CFO + Legal | Dono de `ApprovalRequest` e kill switch; roles de agente (`papel_proprio`) | `M52-equipo-operativo.md` (D-14, D-15, D-17) |
| ADR-021 | `accepted` no front-matter; pendências no corpo | Canal de fork (via B) não pode virar GAOS sem decisão (D-6) | `docs/architecture/adr/ADR-021-fork-openbot-servidor-contenedor.md` |
| G-CU-SEC | `abierto` | Computer Use: ApprovalRequest humano em ação sensível; escopo por tenant; kill switch por tenant e global com efeito ≤ 60 s; log imutável (M37) com alvo, ação e hash da captura; sem credenciais no contexto do agente (vault via M42 RN-10). Execução só no contêiner do fork (ADR-021). Dono CSO + CTO | D-O2; ADR-023 (ausente no repo) |
| G-CU-LEGAL | `abierto` | Captura não captura pessoas fora da tarefa. Dono Legal/asesor. `[PENDENTE-ASESOR]` Q-n (Ley 1581) | D-O2 |

Liberação: M42 não entra em produção enquanto G-AGENT-OS, G-IA e G-TENANT não estiverem fechados. Desenvolvimento de tabelas e testes de append-only pode começar após D-1 e D-3. Decisão de release `[DECIDIDO-CEO 2026-12-13]` `prod_ja`: liberar para uso real assim que integrado; controles fail-closed permanecem (kill switch, segregação de funções, HUMAN_ONLY).

## 3. Atores e permissões e matriz de partes

| Ação | Agente (dentro de mandato) | Humano responsável | Admin de conjunto | P-PLT (L0) |
| --- | --- | --- | --- | --- |
| Ver "Mis tareas de IA" | ✖ | ✔ | ✔ | ✖ |
| Ler dado do conjunto via tool de leitura | ✔ (só `coproperty_id` do mandato) | ✔ | ✔ | ✖ (sem acesso a dado de conjunto) |
| Criar rascunho de PQRS ou comunicação | ✔ | ✔ | ✔ | ✖ |
| Aplicar rascunho | ✖ (exige `Confirmar` humano) | ✔ | ✔ | ✖ |
| Pausar ou cancelar trabalho | ✖ | ✔ | ✔ | ✔ (kill switch por tenant ou módulo) |
| Aprovar `ApprovalRequest` que o agente criou | ✖ (RN-12, M53) | ✔ (dono D-3) | conforme D-3 | ✖ |
| Executar HUMAN_ONLY | ✖ (403 `human_only_action`, RN-9) | ✔ | ✔ quando couber a M52 | ✖ |
| Ver painel de métricas `AiRun`, custo, abuso | ✖ | ✖ | ✖ | ✔ (sem conteúdo de conjunto, G-PLATFORM-ADMIN) |

Regras de cargo e permissão:
- Agente tem cargo, função e supervisor cadastrados em M52 (RN-13, RN-14). Sem perfil completo, não opera.
- RBAC do agente = RBAC do cargo, sem superusuário. `platform_operator` não é superusuário de agente (RN-14, C-2 abaixo).
- Mandato limitado a `coproperty_id`, módulos, tools e limite de valor (ADR-019).

RBAC real: não implementado para agentes. Tools existentes usam `requireTenantContext` (`apps/api/src/integrations/agents/handlers.ts:105-125`).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | serviço sem fricção, humano quando importa | escalamento humano; ato HUMAN_ONLY nunca por agente | — | resultado e registro no SAC (D21) | pedir humano | cota (D20) | SAC/PQRS |
| Agente (colaborador M52) | mandato claro e tools acotados | cargo/função/supervisor como funcionário humano, 24/7 | trilha append-only; kill switch obedecido | contexto do mandato | dentro do mandato | custo de LLM por tenant orçado | supervisor humano revisa |
| Supervisor humano | controle real | ApprovalRequest, kill switch | aprovar ato sensível; nunca sanção/voto/débito automático | fila e trilha | aprovar/parar agente | — | via consejo/administradora |
| Admin_ph/administradora | automação auditável da carteira/conjunto | configurar mandato por tenant | sem dado entre tenants | agregado e trilha do âmbito | mandato | assinatura (M60) + orçamento LLM | via SAC/contrato |
| Consejo | fiscalização do agente | agregado de runs e aprovações | política de mandato | agregado | política | — | apontar run indevido |
| Provedor LLM/runtime terceiro | uso dentro do contrato | termos próprios | DPA; sem treinar com dado de tenant sem base | prompt do mandato | — | recebe da plataforma/tenant fora da cota (D20) | via contrato |
| Plataforma (GestiaPH) | GAOS sem substituir a API | — | break-glass leitura (D16); #124/fork fora até licença resolver | métricas de run | — | custo da operação | — |

## 4. Histórias e regras de negócio

Capacidades (IDs mantidos):

1. AOS-01: ver cola "Mis tareas de IA" do usuário (G1).
2. AOS-02: pausar ou cancelar trabalho em curso; após cancelar, nenhum novo `ToolCall` é executado (G1).
3. AOS-03: assistente de consulta (PQRS, cartera, visitas) só leitura, sem confirmação (G2).
4. AOS-04: rascunho de PQRS ou comunicação; aplicar só após botão "Confirmar" (G2).
5. AOS-05: vários trabalhos em paralelo por portafolio, limite por plano (G3).
6. AOS-06: mesmo estado na web e no escritório (G4, depende de M40).
7. AOS-07: plantillas por departamento (RH, jurídico, finanças) com tools acotados (G5).
8. Todo run gera `AiRun` e cada chamada gera `ToolCall`, append-only (ADR-019).
9. Escalonamento por valor ou risco acima de umbral gera `ApprovalRequest`; nunca decisão silenciosa.
10. Ações HUMAN_ONLY (firma legal, dictamen, traspaso, certificação DIAN, decisão de preço) não são executadas por agente.

Histórias:
- US-1: Como administrador, quero ver o que os agentes estão fazendo para o meu conjunto, para intervir antes de um erro.
- US-2: Como administrador, quero pausar ou cancelar um trabalho, para que o agente pare de agir no meu conjunto.
- US-3: Como administrador, quero revisar um rascunho antes de ser aplicado, para controlar a comunicação em nome da administradora.
- US-4: Como responsável por aprovação, quero receber o que o agente não pode decidir sozinho, com prazo, para não ter decisão silenciosa.

Regras de negócio (fonte entre parênteses):

M42-R001 (RN-1): Agente só opera com perfil completo: cargo, função, supervisor, mandato (400 `agent_profile_incomplete`, M52 RN-13).
M42-R002 (RN-2): Agente tem supervisor humano. Sem supervisor, não há operação (M52 §4.4).
M42-R003 (RN-3): RBAC do agente é o do cargo; mesma regra de um funcionário humano (ADR-019).
M42-R004 (RN-4): Mandato é limitado a `coproperty_id`. Chamada fora do mandato retorna 403 (`apps/api/src/tenant/guard.ts`).
M42-R005 (RN-5): `AiRun` e `ToolCall` são append-only. Sem update ou delete (M53 RN-16, RN-17).
M42-R006 (RN-6): Leitura executa sem confirmação; escrita de rascunho não aplica sem `Confirmar` humano (AOS-03, AOS-04).
M42-R007 (RN-7): Ação HUMAN_ONLY é recusada ao agente com 403 `human_only_action` (M52 RN-16; ADR-019 §3).
M42-R008 (RN-8): Escalonamento (item 9 da lista de capacidades) gera `ApprovalRequest` com dono (D-3) e prazo (D-4). Nunca decisão silenciosa.
M42-R009 (RN-9): Agente não aprova o que criou (M53 RN-12). Violação: 403 `segregation_of_duties` (M52 RN-15).
M42-R010 (RN-10): Kill switch por agente, por módulo e por tenant, e global (efeito ≤ 60 s, D-O2). Após kill switch por tenant, nenhum `ToolCall` novo é executado (M53 RN-14; M52 D-14).
M42-R011 (RN-11): Afastamento = `suspended` (mantém histórico, sem operação). Desligamento = `revoked` (M52 RN-19, RN-20; D-19).
M42-R012 (RN-12): Handoff entre agentes ou humanos tem registro e aceite (M52 RN-21).
M42-R013 (RN-13): Agente não escreve em base global nem em outro tenant (mapa §5A). Escrita em global é proibida (403).
M42-R014 (RN-14): Canal existente (`/v1/agents/mcp`, OpenBot tools) não conta como GAOS. Não recebe mandato de GAOS sem D-6.
M42-R015 (RN-15): Limite de custo por plano é obrigatório antes de produção (ADR-013; Crítico: sem limite = NO-GO). Excedido: 429 `ai_quota_exceeded`.
M42-R016 (RN-16): Agente não emite fatura, DIAN nem firma (ADR-019 §3; Legal).
M42-R017 (RN-17): Agente sem marcação de ponto (M52 RN-17). Aplica-se a M39 e a esta spec.
M42-R018 (RN-18): Agente de avaliação preventiva de M53 (`agente-avaliacao-preventiva`) roda como `AiRun` do M42. Mandato restrito a reter ato e abrir `ApprovalRequest`; sem permissão de liberar, aprovar ou reverter. Fail-closed: falha, timeout, cota excedida ou kill switch mantêm o ato retido (M53 RN-29). Decisão do Julio, 2026-12-10.

## 5. Modelo de dados

Sem tabela de GAOS em `apps/api/src/db/schema.ts`. Proposta (não implementada):

| Tabela | Coluna | Tipo | Nulo | PII | Chave de tenant | `country_code` | Índices e unicidade |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `AiRun` | `id` | uuid | não | não | | | PK |
| | `coproperty_id` | uuid FK | não | não | sim (RLS) | | `(coproperty_id, created_at)` |
| | `agent_id` | uuid FK `agent_profile` | não | não | | | `(agent_id, created_at)` |
| | `status` | enum `queued` \| `running` \| `paused` \| `cancelled` \| `done` \| `failed` | não | não | | | |
| | `cost_micro` | bigint | não | não | | | moeda de referência: COP |
| | `idempotency_key` | text | sim | não | | | único `(coproperty_id, idempotency_key)` |
| `ToolCall` | `id` | uuid | não | não | sim (RLS via `AiRun`) | | PK |
| | `ai_run_id` | uuid FK | não | não | | | `(ai_run_id, seq)` único |
| | `tool_id` | text | não | não | | | |
| | `input_hash` | bytea | não | não | | | |
| | `output_hash` | bytea | sim | não | | | |
| | `prev_hash` | bytea | sim | não | | | cadeia (M53 RN-16) |
| | `created_at` | timestamptz | não | não | | | |
| `ApprovalRequest` | `id` | uuid | não | não | sim | | PK |
| | `owner_user_id` | uuid FK | não | sim | | | dono (D-3) |
| | `due_at` | timestamptz | não | não | | | prazo (D-4) |
| | `decision` | enum `approved` \| `rejected` \| `expired` | sim | não | | | |
| | `requested_by_agent_id` | uuid FK | não | não | | | RN-9 |
| `AgentMandate` | `id` | uuid | não | não | sim | | PK |
| | `agent_id` | uuid FK | não | não | | | `(agent_id, coproperty_id)` único ativo |
| | `modules` | text[] | não | não | | | |
| | `tools` | text[] | não | não | | | |
| | `value_limit_cop` | bigint | sim | não | | `CO` | umbral (D-4) |
| | `country_code` | char(2) | não | não | | | `CO` |

`agent_profile` (cargo, função, supervisor, RBAC) é cadastro de M52 e não é redefinido aqui.

RLS por `coproperty_id` ou `management_company_id` (G-TENANT). Tabelas append-only: sem update ou delete no papel de aplicação.

## 6. API e contratos

Existente (canal de integração, não GAOS):
- `POST|GET /v1/agents/mcp` (`apps/api/src/app.ts:200-201`), servidor `gestiaph-mcp` (`apps/api/src/integrations/agents/constants.ts`, `MCP_SERVER_NAME`).
- `POST /v1/agents/tool/:toolId` (`app.ts:205`).
- `POST /v1/agents/oauth/authorize|token|register` (`app.ts:202-204`) respondem `handleOAuthNotReady` (OAuth não pronto).
- Tools permitidos (`apps/api/src/integrations/openbot/tools.ts:73-79`): `gestiaph_list_coproperties`, `gestiaph_list_pqrs_open`, `gestiaph_portfolio_summary`, `gestiaph_draft_pqrs_reply`, `gestiaph_open_portal_pin`. Coincidem em parte com o doc (`list_pqrs_open`, `draft_pqrs_reply`). Não há `portfolio_delinquency_summary`, `create_communication_draft` nem `trigger_niif_pack`.

Planejado (não implementado; depende de D-1 e D-2):

| Método | Caminho (proposto) | Papel | Entrada | Resposta | Erros (HTTP + código) |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/gaos/tasks` | humano do conjunto | `coproperty_id` | 200 lista de `AiRun` | 401; 403 `role_not_allowed` |
| POST | `/v1/gaos/runs/:id/pause` | humano supervisor | — | 200 `AiRun` | 404 `run_not_found`; 409 `run_not_pausable` |
| POST | `/v1/gaos/runs/:id/cancel` | humano supervisor | — | 200 `AiRun` | 404; 409 `run_already_done` |
| POST | `/v1/gaos/drafts/:id/confirm` | humano responsável | `Idempotency-Key` | 200 rascunho aplicado | 403 `segregation_of_duties` (RN-9); 409 `approval_required` |
| POST | `/v1/gaos/kill-switch` | P-PLT ou administração conforme D-3 | `scope` (`agent` \| `module` \| `tenant`), `target_id` | 200 `{ scope, applied_at }` | 403 `role_not_allowed`; 404 |
| GET | `/v1/gaos/approvals` | dono do `ApprovalRequest` | — | 200 lista | 403 |
| POST | `/v1/gaos/approvals/:id/decision` | dono (D-3) | `Idempotency-Key`, `decision` | 200 | 403 `segregation_of_duties`; 409 `approval_expired` |
| GET | `/v1/gaos/admin/usage` | P-PLT (L0) | `period` | 200 métricas sem conteúdo de conjunto | 403; 429 `ai_quota_exceeded` |

Erros de regra:
- 400 `agent_profile_incomplete` (RN-1).
- 400 `role_not_in_rbac` (M52 RN-14).
- 403 `segregation_of_duties` (RN-9).
- 403 `human_only_action` (RN-7).
- 409 `approval_required` (RN-8).
- 429 `ai_quota_exceeded` (RN-15).

Contratos em `packages/contracts/src/`: nenhum para agentes.

## 7. Eventos

Planejado (não implementado): `ai_run.created.v1`, `ai_run.paused.v1`, `ai_run.cancelled.v1`, `tool_call.recorded.v1`, `approval_request.opened.v1`, `approval_request.decided.v1`, `kill_switch.applied.v1`. Payload sem conteúdo de dado pessoal; referência por id. Consumidores: M37 (observabilidade), M40 (notificação) e M19.

## 8. Requisitos não funcionais

- Fuso: `America/Bogota`. Idioma: es-CO na UI; inglês em identificadores.
- Moeda de referência: COP em `value_limit_cop` e `cost_micro`. Formatos fiscais: não aplica (sem emissão de documento fiscal por agente, RN-16).
- Custo: limite por plano antes de produção (RN-15, ADR-013 `max_parallel_runs` e `max_tokens_day`). Métrica de custo por conjunto e por tenant.
- Latência: pausa ou cancelamento efetivo na próxima chamada de tool (`ToolCall` seguinte não roda). Teste de sequência (AC-5).
- Disponibilidade: kill switch funciona mesmo com fila degradada (caminho síncrono).
- Segurança: sem shell para cliente; tools com RLS; OAuth do canal MCP fora do GAOS até D-6.
- Auditoria: `AiRun` e `ToolCall` com `prev_hash` (M53 RN-16).

## 9. Estado real no repo (evidência)

- Existe: `apps/api/src/integrations/agents/` (MCP, handlers, OAuth não pronto, `handlers.ts:105-125`); `apps/api/src/integrations/openbot/tools.ts:73-79`; `apps/api/src/app.ts:200-205`.
- Não existe: fila, worker, Redis, tabelas `AiRun`/`ToolCall`/`ApprovalRequest`/`AgentMandate`, kill switch, painel de agente, rotas `/v1/gaos/*`, contratos de agente.
- Teste existente: `apps/api/src/integrations/agents/mcp-http.test.ts` cobre o canal MCP, não GAOS.
- Docs existentes: ADR-013 (`accepted`); ADR-014 (`accepted`); ADR-015; ADR-019; ADR-021; `docs/product/modulo-agent-os-plataforma.md`; `docs/programa/debates/debate-cto-agent-os-plataforma.md`.
- Fixture: nenhuma.

## 10. Testes

- T-1 (US-1, RN-3): agente com perfil completo lê dado do conjunto com RBAC do cargo; sem permissão de cargo, 403. Defeito: superusuário de fato (C-1).
- T-2 (US-2, AOS-02): após cancelar, nenhum `ToolCall` novo é executado. Defeito: run continua após cancelamento.
- T-3 (US-3, RN-6): tool de rascunho não aplica sem `Confirmar`. Defeito: comunicação enviada sem revisão.
- T-4 (RN-4): `coproperty_id` fora do mandato retorna 403. Defeito: cross-tenant (C-8).
- T-5 (RN-5): nenhum update ou delete em `AiRun` e `ToolCall`. Defeito: trilha adulterada.
- T-6 (RN-7): HUMAN_ONLY recusado ao agente com 403 `human_only_action`. Defeito: firma ou DIAN por agente.
- T-7 (RN-10): após kill switch por tenant, nenhum `ToolCall` novo. Defeito: kill switch sem efeito entre tenants (C-8).
- T-8 (US-4, RN-8): escalonamento gera `ApprovalRequest` com dono e prazo. Defeito: decisão silenciosa.
- T-9 (RN-9): agente não aprova `ApprovalRequest` que criou (403 `segregation_of_duties`). Defeito: autoaprovação.
- T-10 (RN-15): excedido o limite do plano, 429 `ai_quota_exceeded`. Defeito: custo sem teto.
- T-11 (RN-13): run de tenant A não lê nem escreve dado de tenant B. Defeito: vazamento entre tenants.
- T-12 (RN-14): tool do canal OpenBot/MCP não recebe mandato de GAOS sem D-6. Defeito: canal tratado como GAOS.
- T-13 (RN-18, M53 RN-29): `AiRun` do agente de avaliação preventiva sem permissão de liberar recebe 403; com kill switch ativo ou cota excedida, o ato segue retido. Defeito: ato liberado por falha.

## 11. Debate e decisões

Debate simulado com os 15 papéis. Não é aprovação do CEO. Fonte principal: `docs/programa/debates/debate-cto-agent-os-plataforma.md`; ADR-013, ADR-019, M52 §4.4, M53. Papel sem fonte: [INFERÊNCIA].

| Papel | Posição | Objeção ou condição | Fonte |
| --- | --- | --- | --- |
| CEO | Agente como colaborador (M52 D-16) e ADR-021 em análise | Sem produção antes de G-AGENT-OS e G-IA; decide D-1, D-2 e D-6 | M52 D-16; ADR-021 |
| CTO | GAOS nativo em `apps/api` + workers; clientes thin; roadmap G0–G5 | Canal OpenBot não é GAOS (RN-14); fila e Redis ainda inexistentes | ADR-013; debate CTO |
| SD | Cola e mandato em `apps/api`; tools com RLS | Sem tool com escrita em global (RN-13) | `handlers.ts:105-125` |
| SA | Trilha append-only com `prev_hash`; kill switch síncrono | Pausa e cancelamento sem depender da fila (§8) | M53 RN-16, RN-17 |
| DP | Agente só vê dado do conjunto do mandato; minimização | Sem dado pessoal em evento (§7); Ley 1581 para registro de run | [INFERÊNCIA]; Ley 1581/2012 |
| CPO | Centro de agentes como produto; nome em es-CO | Não expor "GAOS" na UI (D-9) | `modulo-agent-os-plataforma.md` |
| CFO | Limite de custo por plano obrigatório; umbral de valor | Sem limite = NO-GO (C-3); `pendente CFO` + CEO (D-7) | debate CTO; ADR-013 |
| COO | Supervisor humano e escalonamento com prazo | Sem fila sem dono (RN-8, D-3) | M52 §4.4 |
| CMO | Copy de "automatização" não promete decisão autônoma | Depende de G-LEGAL-MKT (M42-4) | [INFERÊNCIA] |
| CHRO | Agente tem cargo e supervisor; sem marcação de ponto | RN-17 (M52); D-2 roles (M52 D-17) | M52 RN-17, D-17 |
| CCO | Sem impacto direto | Sem cobrança pelo agente | [INFERÊNCIA] |
| CCS | Rascunho de PQRS acelera resposta | Resposta só após `Confirmar` (RN-6) | `tools.ts:73-79` |
| CSO | Superfície de agente: OAuth, tools, kill switch | OAuth do canal MCP não pronto (`app.ts:202-204`); C-1 e C-8 | M53 C-1, C-8 |
| Legal | Decisões PQRS, DIAN e cobrança sempre humanas | Agente que emite fatura ou DIAN = NO-GO (C-5) | debate CTO; ADR-019 §3 |
| Crítico | Sem limite de custo, platform_operator superusuário e kill switch sem efeito entre tenants são NO-GO | C-1…C-5 abaixo | M53 C-1, C-8 |

D-n:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Agente como colaborador com cargo e supervisor (proposta ADR) | M52 D-16 | `[DECIDIDO-CEO 2026-12-13]` sim: hierarquia circular; humanos e agentes podem ocupar os mesmos papéis e ter as mesmas permissões no RBAC; capacidades e particularidades de humano e agente são identificadas; decisões que não podem ser tomadas só pelo agente exigem supervisor humano responsável, sempre o superior hierárquico. Proposta ADR segue sem `accepted` até CHRO + Legal + CTO |
| D-2 | Roles de agente no RBAC | M52 D-17; M53 D-9 | `[DECIDIDO-CEO 2026-12-13]` `papel_proprio`: agentes têm papéis próprios no RBAC (podem espelhar papéis e permissões humanos, mas são identificados como papéis de agente); capacidades `HUMAN_ONLY` são negadas a eles. Pendente CTO + CHRO na implementação |
| D-3 | Dono de `ApprovalRequest` e quem aciona o kill switch | M52 D-14 | `[DECIDIDO-CEO 2026-12-13]` `admin_ph_e_plataforma`: o aprovador de `ApprovalRequest` de agente é o supervisor humano ou o admin_ph do condomínio, nunca o próprio agente. Kill switch: admin_ph no escopo do tenant; operador da plataforma no escopo global |
| D-4 | Umbrales de valor e prazo de `ApprovalRequest` | M52 D-15; M53 D-3, Q-5 | `pendente CFO` + Legal |
| D-5 | Lista HUMAN_ONLY (emendas M52 D-11, D-12, D-13, D-20) | ADR-019 §3; M52 | `pendente CEO` + Legal |
| D-6 | ADR-021 × ADR-014 (exclusão de OpenBot e canal de fork) | ADR-014; ADR-021 | `pendente CEO` + Legal + CTO |
| D-7 | Limites de custo por plano (`max_parallel_runs`, `max_tokens_day`) | ADR-013; debate CTO | `pendente CFO` + CEO |
| D-8 | Kill switch depende de M19 RN-16 | M19; ADR-019 §2 | `aceita` |
| D-9 | Nome de produto "Centro de agentes GestiaPH" (sem "GAOS" na UI) | `modulo-agent-os-plataforma.md` | `aceita` |
| D-10 | Shell de cliente, Codex ou Claude Code no cliente e runtimes de terceiros (Orca) fora do GAOS | ADR-014; §1 | `pendente CEO` + CTO |
| D-11 | Computer Use entra no escopo (D-O2; ADR-023 revoga exclusão de ADR-021 §36). Local: contêiner do fork OpenBot no servidor; nunca no cliente. Controles: §2 (G-CU-SEC, G-CU-LEGAL). Revoga a exclusão de M40 D-8 | D-O2 (`aceita`); ADR-023 |
| D-12 | Agente que aprova o que criou (segregação de funções, RN-9) | M53 RN-12 | `aceita` |
| D-13 | Escrita de agente em base global (RN-13) | mapa §5A (R-A1…R-A6) | `aceita` |
| D-14 | Decisões fiscais autônomas por agente fora do GAOS | M42 RN-16; ADR-019 §3 | `aceita` |
| D-15 | Agente de avaliação preventiva de M53 como `AiRun`, só retém, fail-closed (RN-18; M53 RN-29, D-20) | decisão Julio 2026-12-10 | `[DECIDIDO-CEO 2026-12-10, revogável]` |

Objeções do Crítico:
- C-1: sem limite de custo por plano = NO-GO (RN-15, D-7).
- C-2: `platform_operator` como superusuário de agente = NO-GO (RN-3, RN-14, M52 RN-14).
- C-3: agente que emite fatura, DIAN ou firma = NO-GO (RN-16).
- C-4: kill switch sem efeito entre tenants = NO-GO (RN-10, T-7).
- C-5: canal OpenBot/MCP tratado como GAOS = NO-GO (RN-14, T-12).

## 12. Perguntas abertas

- Q-1 (asesor): responsabilidade civil e regime de decisão de agente em comunicação com titular (Legal). `[PENDENTE-ASESOR]`. Antes de AOS-04.
- Q-2 (asesor): residência e retenção de `AiRun` e `ToolCall` com dado pessoal (Ley 1581). `[PENDENTE-ASESOR]`. Antes de G1.
- Q-3 (CEO): limites de custo por plano e critério de corte (D-7). Antes de G1.
- Q-4 (CEO): licença e parecer do fork (ADR-021) antes de qualquer via B. Antes de G3.

## 13. Riscos e dependências

1. G-AGENT-OS, G-IA e G-TENANT abertos ou em conflito: sem eles não há IA GA no escritório nem em produção.
2. Umbrales de valor pendentes de CFO e Legal (D-4): sem número aprovado, nenhum mandato de valor.
3. OAuth do canal MCP não pronto (`app.ts:202-204`); canal não é GAOS (RN-14).
4. ADR-014 exclui OpenBot e ADR-021 substitui a exclusão, com licença pendente (D-6).
5. Custo de IA e limite de plano sem métrica definida (RN-15, D-7).

## 14. Fora de escopo do sistema

Shell de cliente, Codex ou Claude Code no cliente e runtimes de terceiros (D-10); decisões fiscais autônomas (D-14); agente que aprova o que criou (D-12); agente com escrita em base global (D-13); OpenBot como runtime de negócio (D-6). Computer Use não está aqui: está no escopo (D-11).

## 15. Backlog

- M42-1: tabelas `AiRun`, `ToolCall`, `ApprovalRequest`, `AgentMandate` com append-only e RLS (RN-4, RN-5, RN-13). E5. Depende de G-AGENT-OS e G-TENANT.
- M42-2: fila com worker e cancelamento (AOS-01, AOS-02, RN-10). E5. Depende de G-AGENT-OS.
- M42-3: assistente de leitura (AOS-03) com tools de PQRS e cartera (RN-6). E5. Depende de G-IA e G-AGENT-OPS.
- M42-4: rascunhos com confirmação explícita (AOS-04, RN-6). E5. Depende de G-IA e G-LEGAL-MKT para copy de "automatização".
- M42-5: kill switch por módulo e por tenant (RN-10, C-4). E5. Depende de G-AGENT-OS e G-TENANT.
- M42-6: escalonamento com `ApprovalRequest` e lista HUMAN_ONLY (RN-7, RN-8, RN-9). E5. Depende de G-AGENT-OS, D-3, D-5 e ADR-019.
- M42-7: painel L0 de métricas `AiRun` e custo (RN-15). E5. Depende de G-PLATFORM-ADMIN.
- M42-8: decisão sobre ADR-021 e sobre o canal OpenBot (D-6, RN-14). Sem gate; decisão CTO e CEO.
- M42-9: plantillas por departamento (AOS-07, §4), paralelismo por portafólio (AOS-05) e estado compartilhado web e escritório (AOS-06). E5. Depende de G-AGENT-OS, G-AGENT-OPS, M40 (AOS-06) e M52 D-17.
- M42-10: mandato e plantilla do agente de avaliação preventiva de M53 (RN-18, D-15, T-13). Depende de M42-1, M42-5, M42-6 e M53-12.

## Jurisdição (multi-país)

- Jurisdição aplicável: `CO`.
- Específico da Colômbia: Ley 1581/2012 (dados em `AiRun`, `ToolCall`, notificação); Ley 527/1999 (mensagem de dados, quando a comunicação for aceita); decisões PQRS e DIAN sempre humanas (RN-16); CST arts. 158–181 para pessoal via M52 (RN-17); `America/Bogota`; COP; es-CO.
- Reaproveitável em outro país: plataforma de cola, `AiRun`/`ToolCall`, mandato, kill switch, `ApprovalRequest`. Trocar só regras de decisão, textos e `country_pack` (ADR-017; `docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- Sem ramo de país no núcleo.
- Parecer jurídico para cada país antes de habilitar tools de decisão: `[PENDENTE-ASESOR]` + Q-1, Q-2.
