# Análise: taskboard de `chuspeeism/dashi-taskboard` frente ao módulo de tarefas da GestiaPH

Status: análise de cobertura e decisão (docs-only). Branch `docs/module-readiness`, worktree `/tmp/wt-gates`.
Upstream: `https://github.com/chuspeeism/dashi-taskboard` (Apache-2.0, JavaScript, SQLite, UI React, CLI `taskctl`). Fontes lidas via GitHub (README, LICENSE, AGENTS.md, `cloud/migrations/`, `server/`, `shared/`, `cli/`, `scripts/`, `skills/`, `docs/`) na data desta análise. Sem SHA fixado: as linhas citadas valem para a leitura desta data; reconferir antes de implementar.
Convenção de caminhos: `arquivo:linha` sem prefixo é do upstream (raiz do repo); `docs/...` é desta GestiaPH, salvo quando escrito `upstream docs/...`.
Numeração: D-n e Q-n são **locais a este documento**. M11 e M52 usam D-n/Q-n com outro significado; cada referência cruzada tem prefixo do documento de origem (ex.: "M11 D-1").
Termos de produto em es-CO: Pendiente, En curso, Por confirmar, Bloqueado, Hecho, Cancelado, puesto, ronda, OT, conjunto, portería.

## Resposta curta

**Não replicar tudo.** O upstream é um quadro de issues para agentes de código (Codex). Dos 53 itens da matriz (seção 2), 34 têm aproveitamento total ou parcial para o condomínio (ADOTAR 11, ADAPTAR 23): concorrência otimista, bitácora de actividad, arquivo antes de excluir, comentários, dependências antes de reclamar trabalho e as regras de transição de estado que o upstream não impõe no servidor. 16 são de Codex, CDP, Jira, SSH, desktop ou chat de IA (REJEITAR) e 3 dependem de decisão (DECIDIR).

Contagem da matriz (seção 2, 53 linhas): ADOTAR 11 · ADAPTAR 23 · DECIDIR 3 · REJEITAR 16. Seção 5 (segurança): S-6 é ADAPTAR com D-8; S-1 a S-5, S-7 e S-8 são REJEITAR.

Decisões principais: D-1 (copiar código ou reimplementar a partir do comportamento), D-2 (conjunto único de estados de tarefa e OT), D-3 (quem confirma `done`), D-7 (mandato de agente para tomar tarefas).

## 1. Resumo e licença

### 1.1 O que a Apache-2.0 permite e obriga

Fonte: `LICENSE` do upstream (texto Apache-2.0 íntegro, 201 linhas).

| Ponto | Texto (resumo) | Efeito para a GestiaPH |
|---|---|---|
| §2 Licença de copyright | Concede licença perpétua, mundial, não exclusiva para reproduzir, preparar obras derivadas, exibir e distribuir. | Permite usar e adaptar. |
| §3 Licença de patente | Concede licença de patente dos contribuidores sobre a parte que contribuem; termina para quem iniciar litígio de patente alegando que a obra infringe. | Não há litígio nem patente identificada. Sem efeito prático hoje. |
| §4 Redistribuição | Condições (a) a (d) valem para **distribuir** cópias ou obras derivadas. | Obrigações ativam se houver distribuição (ex.: app instalável, versão on-premise, repositório entregue a terceiro). `[INFERÊNCIA]`: hospedagem SaaS própria não é distribuição pelo texto da licença. `[PENDENTE-ASESOR]` Q-6. |
| §4(a) | Entregar cópia da licença aos destinatários. | Anexar `LICENSE` se houver distribuição de código copiado. |
| §4(b) | Arquivos modificados devem trazer aviso destacado de alteração. | Marcar mudanças se houver código copiado. |
| §4(c) | Manter avisos de copyright, patente, marca e atribuição do código-fonte. | Não verifiquei cabeçalhos de copyright nos arquivos do upstream lidos. Se existirem, manter. |
| §4(d) | Se a obra inclui arquivo `NOTICE`, reproduzir suas atribuições. | **Não se aplica**: o repo não tem `NOTICE` (404 em `NOTICE`, `NOTICE.md` não existe). Não citar NOTICE como existente. |
| §5 Contribuições | Contribuições sob a mesma licença. | Não aplicável (não contribuímos ao upstream nesta fase). |
| §6 Marcas | Não concede direito de usar nomes ou marcas. | Não usar "Codex Taskboard" nem o nome do autor como marca do nosso produto. |
| §7–§8 Garantia e responsabilidade | Sem garantia; sem responsabilidade. | Nossa responsabilidade por código próprio segue as regras de contrato da GestiaPH. |

Leitura de `README.md`: não há seção de licença; a seção "Acknowledgements" (`README.md:221`) não substitui atribuição de código.

### 1.2 D-1: copiar código ou reimplementar a partir do comportamento

Responsáveis: CEO + Legal + CTO.

| Opção | Prós | Contras |
|---|---|---|
| A. Copiar ou portar código do upstream | Entrega mais rápida nos pontos de concorrência e de CLI. | Obriga §4(a)–(c) em distribuição. Stack diferente: SQLite e Node do upstream vs PostgreSQL com RLS (`docs/architecture/adr/ADR-001-multi-tenant-rls.md`). Código traz a semântica de Codex, CDP e SSH, que rejeitamos. Porta de código inteiro arrasta dependências desnecessárias. |
| B. Reimplementar a partir do comportamento observado (esta análise) | Sem obrigação de atribuição de código copiado. Stack e modelo nossos (RLS, `coproperty_id`, RBAC, `TaskActivity`). Só entra o que o condomínio precisa. | Risco de se aproximar demais da expressão (nomes, mensagens, estrutura). Exige regra de limpa-sala: quem implementa não copia arquivos, usa esta análise como especificação. |

**Recomendação: B.** Regras de execução: (1) nenhum arquivo do upstream entra no repo; (2) mensagens, rótulos e textos são nossos, em es-CO; (3) nomes de tabelas e campos seguem M11/M52, não o upstream; (4) esta análise registra a origem de cada comportamento (contrato, não código). Se Legal decidir por A, o plano é: copiar `LICENSE`, marcar alterações no cabeçalho de cada arquivo, e documentar a origem em `docs/programa/` (não há `NOTICE` para copiar). Dúvida de propriedade intelectual sob direito colombiano: `[PENDENTE-ASESOR]` (Q-6).

## 2. Matriz de funcionalidades

Escopo: tarefas do condomínio são de **posto**, **ronda** e **OT** (`docs/product/modulo-personal-colaboradores.md:189`, `:207`, `:225`; M52 `coverage_requirements` por `post_id`, `docs/specs/modulos/M52-equipo-operativo.md:24`). A v1 não precisa de todas as funções. Rondas ficam no M21 (`docs/specs/modulos/M52-equipo-operativo.md:34`); o M11 recebe as ocorrências e OT que as rondas geram.

Legenda de classe: **ADOTAR** = copiar o comportamento para nosso modelo; **ADAPTAR** = comportamento aproveitado com mudança para o condomínio (o destino está na seção 3); **REJEITAR** = fora do escopo ou inseguro (motivo na linha); **DECIDIR** = depende de D-n (seção 7).

### 2.1 Modelo de dados

| ID | Função upstream | Fonte | Classe | Adaptação ao condomínio / motivo |
|---|---|---|---|---|
| M-01 | Projeto com contador e identificador legível por tarefa (`identifier UNIQUE`, `next_task_number`) | `cloud/migrations/0001_initial.sql:1-2` | ADOTAR | Código legível por conjunto (ex.: "OT-0001"), único por `coproperty_id`. Facilita portería e referência em PQRS. |
| M-02 | Sete estados: `backlog, todo, in_progress, in_review, blocked, done, canceled` | `shared/domain.mjs:1-9`; `cloud/migrations/0001_initial.sql:2` | DECIDIR (D-2) | Proposta: conjunto único de seis estados (seção 3.2). `backlog` fora da v1. |
| M-03 | Prioridade `none, urgent, high, medium, low` | `shared/domain.mjs:10`; `0001_initial.sql:2` | ADAPTAR | Usar `routine, high, emergency` (`docs/specs/modulos/M11-mantenimiento.md:99`). Limiar de emergência segue M11 D-6 (`:271`). |
| M-04 | Título e descrição em GFM (tabelas, listas de tarefas); HTML cru desligado | `README.md:217-219`; limites de cadeia em `shared/api-fields.mjs` (`stringField`) | ADAPTAR | GFM com sanitização. Título pode conter dado de residente: M11 marca como PII possível (`M11-mantenimiento.md:97`). Não copiar título para log. |
| M-05 | Etiquetas por tarefa (JSON, ≤20, ≤64 caracteres) e catálogo por projeto | `0001_initial.sql:2` (`labels`); `0006_project_labels.sql`; `shared/api-fields.mjs:77-88` | ADAPTAR | Catálogo por conjunto, rótulos em es-CO. Etiqueta **não** concede permissão nem bloqueia por si só; bloqueio de agente vira campo (W-09). |
| M-06 | Data de início `start_date` (além de `due_date`) | `cloud/migrations/0002_add_start_date.sql`; `shared/api-fields.mjs:49` | ADOTAR | Campo `start_at` (timestamptz, nulo), zona `America/Bogota` na UI (`M11-mantenimiento.md:176`). |
| M-07 | Recorrência de tarefa (intervalo 1–365; unidade dia/semana/mês/ano; exige `dueDate`) | `shared/api-fields.mjs:57`; `shared/task-input.mjs:176-177` | ADAPTAR | Recorrência pertence ao **plano preventivo**, não à tarefa: `source_type = preventive_plan` (`M11-mantenimiento.md:100`). Tarefa gerada herda `due_at`. |
| M-08 | Ordem manual em coluna (`sort_order REAL`) e `moveTask` | `0001_initial.sql:2`; `server/database.mjs:2053`; `shared/api-fields.mjs:70-72` | ADOTAR | Ordem manual dentro de cada coluna do tablero. Sem efeito em regra de negócio. |
| M-09 | Relações `parent`, `blocks`, `related`, com detecção de ciclo e mesmo projeto | `0001_initial.sql:4`; trigger de ciclo `server/database.mjs:674`; `0005_task_relation_project_integrity.sql`; origem `0010_task_relation_origin.sql` | ADAPTAR | `parent` (OT agrupa visitas ou itens de uma ronda) e `blocks` (dependência para reclamar, W-08). `related` fora da v1: sem caso de uso no condomínio. Ciclo e mesmo `coproperty_id` aplicam-se como regra de banco. |
| M-10 | Limite de árvore de 1 000 nós (`TASK_TREE_MAX_NODES`) | `server/database.mjs:24`; `TREE_TOO_LARGE` `:1787-1788` | ADOTAR | Limite de consulta de árvore de OT, com erro explícito. Performance antes de crescer. |
| M-11 | Versão otimista: `version` no `PATCH`, `WHERE id = ? AND version = ?`, 409 `VERSION_CONFLICT` | `0001_initial.sql:2`; `server/database.mjs:2019`, `:2088`, `:2123`; erros `:2858-2887` | ADOTAR | Necessário para portería, administración e agentes escrevendo na mesma OT. M11 hoje não tem `version` (`M11-mantenimiento.md:92-106`). |
| M-12 | Bitácora de actividad por tarefa (`task_activities`), gravada em cada mudança | `cloud/migrations/0004_task_activities.sql`; `server/database.mjs:2795` (chamadas `:2044`, `:2093`, `:2128`, `:2166`, `:2253`, `:2350`) | ADOTAR | Esqueleto de `task_activity` de M11 §5.3 (`M11-mantenimiento.md:124-136`). Acrescentar `actor_kind` (humano ou agente), `from_status`, `to_status`, `version`. |
| M-13 | Comentários com `version`, `thread_id` e `change_revision` | `0001_initial.sql` (`comments`); `0007_thread_identity.sql`; `0011_comments_task_updated.sql` | ADAPTAR | Nova entidade `task_comment` (não existe em M11 hoje). Sem `thread_id` de Codex. Conteúdo sujeito a Q-1 e Q-2 (dados de residente). |
| M-14 | Anexos: `kind` inline ou attachment, `body_fallback`, limite de 25 MiB | `0008_attachment_kind.sql`; `0013_attachment_body_fallback.sql`; `server/app.mjs:58`, `:64-72`, `:2386` | DECIDIR (D-8) | Fotos de evidência (`M11-mantenimiento.md:174`). Bloqueado por Q-1 e D-8. Só imagens em inline; sem `svg` nem `html` (lista de `app.mjs:64-72` como referência). |
| M-15 | Arquivo: `archived_at` separado do estado; excluir só tarefa já arquivada | `server/database.mjs:1146-1153`, `:2107`, `:2142`, `:2180` | ADOTAR | Arquivar em vez de apagar. Exclusão física só por `admin_ph`, com registro (Q-2 para retenção). |
| M-16 | Revisão global e eventos em tempo real (`/api/events`) | `0001_initial.sql` (`global_revision`); `server/app.mjs:2095`, `:2519` | ADAPTAR | Eventos de OT (M11 §7, `M11-mantenimiento.md:154-163`). Só depois de G-TENANT (sem canal não autenticado). |
| M-17 | README do projeto versionado (`0009_project_readmes.sql`, `0010_project_readme_attachments.sql`) | migrations 0009 e 0010 | ADAPTAR | Instruções do **puesto** (checklist e procedimiento), versionadas. Checklist por `post_id` já previsto em M52 (`M52-equipo-operativo.md:222`). |
| M-18 | Contexto de desenvolvimento (`branch`, `worktree`) | `0001_initial.sql:2` (`development_context_type`) | ADAPTAR | Substituído por contexto de condomínio: `post_id` (M52), `route_id` (M21) e `asset_id` nulo (`M11-mantenimiento.md:253`). Campos de git descartados. |
| M-19 | Projeto global `local` com `workspace_path` | `0003_global_project.sql`; `0001_initial.sql:1` (`workspace_path`) | REJEITAR | Modelo de instância única local. Não há conceito de `workspace_path` no condomínio. Multi-tenant: `coproperty_id` com RLS (`ADR-001`). |
| M-20 | Quadro de workflow (`workflow_workspaces`), depois removido | `0001_initial.sql` (tabela); `0009_remove_workflow_schema.sql` | REJEITAR | Já removido pelo upstream. Sem equivalente necessário. |
| M-21 | Tarefas importadas do Jira (`JIRA_PROJECT_ID`) | `server/app.mjs:2491-2505`; `server/jira-integration.mjs` | REJEITAR | Sem requisito de Jira em M11 ou M52. Criação via Jira retorna 409 no upstream (`app.mjs:2498-2504`). |

### 2.2 Fluxo de trabalho

| ID | Função upstream | Fonte | Classe | Adaptação ao condomínio / motivo |
|---|---|---|---|---|
| W-01 | Mudança de estado livre: `moveTask` aceita qualquer estado, sem validação de transição no servidor | `server/database.mjs:2053`; sem gate em `server/app.mjs` | ADAPTAR | Máquina de estados **no servidor** (M11 RN-6, `M11-mantenimiento.md:76`; teste T-6 `:231`). É a lacuna do upstream que devemos fechar. Transições da seção 3.2. |
| W-02 | `in_review` como etapa antes de concluir | `skills/manage-taskboard/SKILL.md:38`; `scripts/codex-injector.mjs:1811-1819` (conclusão → `in_review`) | ADAPTAR | Etapa "Por confirmar" (seção 3.3). Operário ou agente entrega em `in_review`, nunca fecha. |
| W-03 | `done` só após aceitação explícita do usuário | `skills/manage-taskboard/SKILL.md:38`; README (convenção, sem enforcement no servidor) | DECIDIR (D-3) | Quem confirma: admin PH ou supervisor humano distinto do executor. Agente nunca confirma o próprio trabalho (M52 RN-15, `M52-equipo-operativo.md:194`). |
| W-04 | Falha de automação → comentário com motivo e estado `blocked` | `scripts/codex-injector.mjs:1826-1840` | ADAPTAR | `blocked` com `blocked_reason` obrigatório (`parts`, `access`, `vendor`, `resident_absent`, `other`). OT `waiting_parts` do M11 vira `blocked` + `parts` (seção 3.2). |
| W-05 | `canceled` como estado final em vez de apagar | `shared/domain.mjs:8`; `0001_initial.sql:2` | ADOTAR | Cancelar mantém trilha. Incluído no conjunto S (seção 3.2). |
| W-06 | `backlog` como estado separado de `todo` | `shared/domain.mjs:2`; `0001_initial.sql:2` | REJEITAR | Sem dono nem atribuição. Uma OT sem `assignee_staff_id` já é `todo` (seção 3.2). Reabrir só se D-2 decidir o contrário. |
| W-07 | Reclamação de tarefa por escaneamento: lista candidatas e reclama com mudança para `in_progress` | `scripts/codex-injector.mjs:1656`, `:1665`, `:1720` | ADAPTAR | Agente reclama tarefa elegível (W-08) com `actor_kind = agent` e `AiRun` (M52 §4.4, `M52-equipo-operativo.md:238`). Humano reclama pela UI com a mesma regra. |
| W-08 | Elegibilidade para reclamar: `todo`, sem rótulo de bloqueio, não arquivada, vínculo de sessão compatível, todas as dependências `done` | `scripts/codex-injector.mjs:1414-1424` | ADAPTAR | Mesma regra para humano e agente (M52 RN-14, `:193`): `todo` no `coproperty_id`, no `team_code` e no `post_id` do agente, dentro do mandato (RN-17 `:196`), dependências `blocks` em `done`. Ver seção 4. |
| W-09 | Rótulo `no-auto-claim` impede o runner de reclamar a tarefa | `README.md:53-59`; `shared/domain.mjs:21`; `scripts/codex-injector.mjs:1412` | ADAPTAR | Campo booleano `agent_claim_blocked` na OT, herdado por `post_id`. Bloqueia reclamação por agente, não o trabalho humano. Equivalente de bloqueio por puesto (seção 4). Depende de D-7. |
| W-10 | Rótulo `ssh-import` para não reiniciar sessão histórica | `scripts/codex-injector.mjs:1412`; `README.md:59` | REJEITAR | Específico de sessões de SSH históricas. Sem equivalente no condomínio. |
| W-11 | Atualização com verificação de versão antes de cada escrita do agente (re-leitura de instantâneo) | `scripts/codex-injector.mjs:1446-1475` | ADOTAR | Mesma função de M-11 aplicada a agentes: escrita do agente falha com 409 se a OT mudou. |
| W-12 | Handoff ao humano quando a automação falha | `scripts/codex-injector.mjs:1826-1840` (comentário e `blocked`) | ADAPTAR | Pacote de contexto e handoff (M52 RN-21, `M52-equipo-operativo.md:200`). Falha de agente também gera `ApprovalRequest` quando afeta pagamento ou ação HUMAN_ONLY (RN-16, `:195`). |
| W-13 | Quadro de três colunas para uso pessoal: "待处理 / 处理中 / 等你确认" (Pendiente, En curso, Por confirmar), com backlog, blocked, done e canceled num painel lateral | upstream `docs/consumer-task-board-chatgpt-pro-review.md:1`, `:24-35` | ADAPTAR | Colunas em es-CO: Pendiente, En curso, Por confirmar. Bloqueado e Hecho em painel. Consistente com a projeção de 3 estados de `docs/programa/debates/debate-cpo.md:232`. |
| W-14 | Painel de tarefas por estado com `in_review` separado | ver W-13 | ADAPTAR | Mapeamento de colunas do tablero da M11 (kanban de 5 estados em `docs/product/submodulo-enrutamiento-novedades-m5-m21-m11.md:44`) para as três colunas de W-13 (seção 3.2). |

### 2.3 Integrações

| ID | Função upstream | Fonte | Classe | Adaptação ao condomínio / motivo |
|---|---|---|---|---|
| I-01 | API HTTP local (`/api/tasks`, `PATCH` com `version`, `/api/events`) | `server/app.mjs:2491-2519`; README `:23`; porta padrão `cli/taskctl.mjs:21` | ADAPTAR | API autenticada em `/v1/...`, já prevista em M11 §6 (`M11-mantenimiento.md:139-150`) e M52 §6 (`M52-equipo-operativo.md:344-364`). Identidade do ator vem do token, não de cabeçalho (S-1, seção 5). |
| I-02 | CLI `taskctl` com comandos de tarefa | `cli/taskctl.mjs:39-87`; envia `x-taskboard-client: taskctl` (`:535`) | REJEITAR | Agente não opera por shell (M52 §4.4, `M52-equipo-operativo.md:216`). Ferramentas registradas substituem a CLI. |
| I-03 | Skill de agente (`skills/manage-taskboard/SKILL.md`, 50 linhas) com regras de uso | `skills/manage-taskboard/SKILL.md:35-38` | ADAPTAR | Mandato e regras do agente (M52 §4.4 e RN-18 `:197`, expediente) e `ApprovalRequest` (ADR-019 §2). Não copiar texto. |
| I-04 | Integração com Jira (sincronização e criação) | `server/jira-integration.mjs`; `server/app.mjs:2491-2505` | REJEITAR | Sem requisito em M11 ou M52. Escopo fora. |
| I-05 | Nuvem colaborativa (`cloud/`) com senha compartilhada | upstream `docs/cloud-collaboration.md:9`, `:21` | REJEITAR | Senha compartilhada; nome de ator "não verificado" (upstream `docs/cloud-collaboration.md:21`). Viola G-TENANT (`docs/programa/critico-consolidado.md:25`). Ver S-3. |
| I-06 | Injeção no Codex via CDP (porta 9229, `--remote-allow-origins`) | `scripts/codex-injector.mjs:45`, `:503`; README `:74-104`, `:169` | REJEITAR | Fora de escopo e inseguro (S-4). |
| I-07 | Runner de auto-reclamação por SSH e remoto | `scripts/codex-injector.mjs:1412-1424`, `:1656-1720`; README `:53-59` | REJEITAR | Executa sessões remotas. O que aproveitamos é a regra de elegibilidade (W-08), não o runner. |
| I-08 | Chat de IA e servidor de app do Codex | `server/ai-chat.mjs`; `server/codex-app-server.mjs` | REJEITAR | Sem uso no M52. Agentes usam ferramentas registradas (ADR-013). |

### 2.4 Experiência

| ID | Função upstream | Fonte | Classe | Adaptação ao condomínio / motivo |
|---|---|---|---|---|
| E-01 | Painel web React do tablero | README `:23` (UI React na descrição do projeto) | ADAPTAR | Painel na nossa stack, em es-CO. Nada de componente copiado (D-1). |
| E-02 | Embutir no Codex (aba do Codex) | README `:72-104`, `:122` | REJEITAR | Produto de Codex. Sem uso no condomínio. |
| E-03 | Aplicativos de desktop (macOS, Linux, Windows; assinatura de código) | README `:105-184` | REJEITAR | Decisão vigente: PWA provisória para o app de campo (`M11-mantenimiento.md:251`). Sem requisito de desktop em M11 ou M52. |
| E-04 | Markdown com diagramas Mermaid em leitura | README `:217-219` | ADAPTAR | GFM com sanitização (M-04). Mermaid fora da v1. |
| E-05 | HTML cru desligado no Markdown de descrição e comentário | README `:217-219` ("raw HTML off") | ADOTAR | Sem HTML cru em tarefa, comentário ou anexo de texto (sanitização de M-04). |
| E-06 | Rótulos padrão do upstream (`DEFAULT_LABEL_NAMES`, em chinês) | `shared/domain.mjs:16-27` | ADAPTAR | Rótulos padrão nossos, em es-CO (`M11-mantenimiento.md:176`). |
| E-07 | Configuração de exibição por projeto (chave de preferência com versão) | `server/app.mjs:73` | REJEITAR | Sem requisito; a configuração de tablero entra em v2 se houver pedido. |
| E-08 | Cabeçalhos de segurança: `x-content-type-options: nosniff`, `referrer-policy: no-referrer` | `server/app.mjs:1733-1734` | ADOTAR | Aplicar em toda resposta da API e da UI. |
| E-09 | Script de usuário que injeta o painel na página do Codex | `inject/codex-taskboard.user.js` | REJEITAR | Injeção em aplicação de terceiros (S-4). |
| E-10 | Origens confiáveis para túnel reverso (`CODEX_TASKBOARD_TRUSTED_ORIGINS`) | `server/app.mjs:74-75`; README `:199` | REJEITAR | Expõe a API fora da rede. Sem acesso externo nesta fase (S-2). |

## 3. Mapeamento para o nosso modelo

### 3.1 Itens ADAPTAR e destino

| Item | Destino na M11 / M52 | Seção de referência |
|---|---|---|
| M-01 código por conjunto | Nova coluna `ref_code` em `work_task`, única por `coproperty_id` | M11 §5.1 (`M11-mantenimiento.md:92-106`) |
| M-03 prioridade | `priority` com `routine, high, emergency` | M11 §5.1 `:99` |
| M-04 título e descrição | Coluna `description` (ausente em §5.1); GFM sanitizado | M11 §5.1 `:97` (PII) |
| M-05 etiquetas | Tabela `work_task_label` com catálogo por `coproperty_id` (proposta) | M11 §5.1 (nova tabela) |
| M-06 início | Coluna `start_at` | M11 §5.1, após `:103` |
| M-07 recorrência | Campo no plano preventivo; tarefa gerada herda `due_at` | M11 §5.1 `:100` (`preventive_plan`) |
| M-09 parent e blocks | Relação `work_task_relation` (`parent`, `blocks`); `blocks` consultada por W-08 | M11 §5.1 (nova tabela) |
| M-11 versão | Coluna `version`; `PATCH` (`M11-mantenimiento.md:142`) exige `version`; 409 em conflito | M11 §5.1; §6 `:139-150` |
| M-12 bitácora | `task_activity` com `actor_kind`, `from_status`, `to_status`, `version` | M11 §5.3 `:124-136`; US-5 `:65` |
| M-13 comentários | Nova entidade `task_comment` | M11 §5 (nova) |
| M-14 fotos | Entidade `evidence_photo`, sujeita a D-8 e Q-1 | M11 §8.1 `:174`; Q-1 `:297` |
| M-15 arquivo | Coluna `archived_at`; estado não muda | M11 §5.1 (nova coluna) |
| M-16 eventos | Eventos de OT: `work_task.status_changed`, `work_task.claimed`, `work_task.blocked` | M11 §7 `:154-163` |
| M-17 instruções do puesto | Entidade `post_instruction` versionada, ligada a `post_id` | M52 `:222` (checklist por `post_id`) |
| M-18 contexto | `post_id` (M52), `route_id` (M21), `asset_id` nulo (M11) | M11 `:253`; M52 `:24` |
| W-01 máquina de estados | Validação no servidor; transição inválida → 409 | M11 RN-6 `:76`; T-6 `:231` |
| W-02 em revisão | Estado `in_review` = "Por confirmar" | M11 RN-1 `:71` |
| W-04 bloqueio | `blocked` + `blocked_reason` | M11 §5.1 `:98` |
| W-07 e W-08 reclamar | Ação de reclamação: `todo` → `in_progress` com ator; regra de elegibilidade | M52 RN-14 `:193`; §4.2 `:192-196` |
| W-09 bloqueio de agente | `agent_claim_blocked` na OT e herança por `post_id` | M52 RN-16 `:195` (D-7) |
| W-11 escrita do agente com versão | Usa M-11 | M52 §4.4 `:238` |
| W-12 handoff | Pacote de handoff | M52 RN-21 `:200` |
| W-13 e W-14 colunas | Pendiente / En curso / Por confirmar; projeção de 6 estados | `docs/product/submodulo-enrutamiento-novedades-m5-m21-m11.md:44`; `docs/programa/debates/debate-cpo.md:232` |
| I-01 API | Rotas `/v1/work-orders` (M11) e `/v1/workforce/agents/...` (M52) | M11 §6 `:139-150`; M52 §6 `:344-364` |
| I-03 mandato do agente | Expediente e mandato; trilha `AiRun` e `ToolCall` | M52 RN-18 `:197`; §4.4 `:238`; ADR-019 §2 |
| E-01, E-04, E-06 | UI em es-CO; GFM sanitizado | M11 §8.1 `:176` |
| E-08 cabeçalhos | Requisito de segurança de toda API | G-TENANT `critico-consolidado.md:25` |

### 3.2 Conflito de estados de OT e tarefa: proposta de conjunto único (D-2)

Fontes conflitantes hoje:

| Fonte | Estados | Referência |
|---|---|---|
| M11 RN-1 (estados de OT) | `todo, in_progress, in_review, done, blocked` (5) | `M11-mantenimiento.md:71`, `:98` |
| Kanban | Por hacer, En curso, En revisión, Hecho, Bloqueado (5) | `docs/product/submodulo-enrutamiento-novedades-m5-m21-m11.md:44` |
| Debate CPO | pendiente, en curso, hecho (3) | `docs/programa/debates/debate-cpo.md:232` |
| OT no módulo de pessoal | `open, assigned, in_progress, waiting_parts, closed, cancelled` (6) | `docs/product/modulo-personal-colaboradores.md:343` |
| Upstream | `backlog, todo, in_progress, in_review, blocked, done, canceled` (7) | `shared/domain.mjs:1-9` |

**Proposta S (seis estados) para tarefa e OT:** `todo`, `in_progress`, `in_review`, `blocked`, `done`, `canceled`.

| Origem | Mapeamento em S |
|---|---|
| Código M11 e kanban (5) | Idênticos a S, com `canceled` acrescentado |
| Upstream `canceled` | Mantido |
| Upstream `backlog` | Removido: usar `todo` sem `assignee_staff_id` |
| OT `open` | `todo` |
| OT `assigned` | `todo` + `assignee_staff_id` preenchido (atribuição é campo, não estado) |
| OT `in_progress` | `in_progress` |
| OT `waiting_parts` | `blocked` + `blocked_reason = parts` |
| OT `closed` | `done` |
| OT `cancelled` | `canceled` |
| Debate CPO (3) | Projeção de tela, não estado: Pendiente = `todo`; En curso = `in_progress`, `blocked`; Por confirmar = `in_review`; Hecho = `done`; `canceled` fica fora da coluna ativa |

Transições válidas (servidor, W-01):

| De | Para | Quem |
|---|---|---|
| `todo` | `in_progress` | Humano com permissão, ou agente elegível (W-08) |
| `todo` | `canceled` | `admin_ph` ou `staff` com permissão de cancelamento |
| `in_progress` | `in_review` | Executor (humano ou agente) |
| `in_progress` | `blocked` | Executor, com `blocked_reason` |
| `blocked` | `in_progress` | Executor, após resolver o motivo |
| `in_review` | `done` | Humano distinto do executor (D-3) |
| `in_review` | `in_progress` | Confirmador, com motivo (devolução) |
| `done` | `in_progress` | Só `admin_ph`, com motivo registrado em bitácora |
| `canceled` | `todo` | Só `admin_ph`, com motivo |

Qualquer outra transição → 409. Dono da decisão: CEO (M11 D-1, `M11-mantenimiento.md:266`), com COO e CTO. Esta proposta fecha o conflito de 5 × 3 × 6 mantendo um único conjunto; a decisão é D-2 (seção 7).

## 4. Agentes como colaboradores (M52)

Princípio: o agente é colaborador com cargo, com as mesmas permissões que um humano do mesmo cargo, 24/7 (M52 RN-13, RN-14, RN-17; `M52-equipo-operativo.md:192-196`). O upstream não tem esse modelo: o agente é um ator fixo por cabeçalho (S-1). O que segue é **desenho**, não cópia.

| Função upstream | Aplicação no M52 | Regra |
|---|---|---|
| Elegibilidade para reclamar (W-08) | Agente reclama só `todo` do seu `coproperty_id`, `team_code` e `post_id`, com dependências em `done` | M52 RN-14 `:193`; RN-17 `:196` (24/7, sem `TimeEntry`) |
| `no-auto-claim` (W-09) | `agent_claim_blocked` na OT; herda por `post_id`. Quando ativo, só humano reclama. Equivalente de bloqueio por puesto | M52 RN-16 `:195`; D-7 |
| `ssh-import` (W-10) | Não se aplica | — |
| Reclamação com `in_progress` (W-07) | Mesmo fluxo para humano e agente; agente grava `AiRun` | M52 §4.4 `:238` |
| Conclusão para `in_review` (W-02) | Agente nunca passa a `done` | M52 RN-15 `:194` (segregação); D-3 |
| Falha → `blocked` + comentário (W-04, W-12) | Handoff ao humano com contexto; `ApprovalRequest` se a ação for HUMAN_ONLY | M52 RN-21 `:200`; RN-16 `:195`; ADR-019 §3 |
| Escrita com versão (W-11) | Escrita do agente recusada com 409 se a OT mudou | M-11 |
| Sessão de agente (`agentSession`, `thread binding`) | `AiRun` e `ToolCall` com ator, ferramenta e resultado | M52 §4.4 `:238`; ADR-013 |
| Parar agentes | Kill switch: nenhuma nova reclamação enquanto suspenso | M52 RN-19 `:198`; D-14 `:589` |
| Limites de frequência e de horário | Limites do mandato por run | M52 §4.4 `:241`; D-15 `:590` |

Quem é dono: ApprovalRequest e kill switch do agente (M52 D-14, `:589`); limiares (D-15, `:590`); ADR "Agentes como colaboradores" ainda não accepted (D-16, `:591`); roles de agente (D-17, `:592`). Risco aberto: R57 (`docs/programa/critico-consolidado.md:195`), kill switch e ApprovalRequest sem desenho.

## 5. Segurança e privacidade: não copiar sem análise

| ID | Item no upstream | Evidência | Motivo | Classe |
|---|---|---|---|---|
| S-1 | Identidade por cabeçalho auto-declarado; padrão `local-user`; agente por `x-taskboard-client: taskctl` | `server/app.mjs:402-411` (`:403-404`, `:407-409`, `:411`) | Qualquer cliente se declara humano ou agente. Viola RBAC (M52 RN-14) e segregação (RN-15) | REJEITAR |
| S-2 | Endereço de escuta padrão `0.0.0.0`; modo LAN sem autenticação | `README.md:189`, `:197`; `server/app.mjs:1372-1375` | Qualquer host da rede lê e escreve. Viola G-TENANT | REJEITAR |
| S-3 | Nuvem com senha compartilhada; nome de ator não verificado | upstream `docs/cloud-collaboration.md:9`, `:21` | Sem identidade por pessoa. Viola G-TENANT (`docs/programa/critico-consolidado.md:25`) e ADR-001 | REJEITAR |
| S-4 | CDP sem autenticação entre processos locais; injeção em app de terceiros | `README.md:169`; `scripts/codex-injector.mjs:45`, `:503` | README admite: "CDP is unauthenticated to other processes on the same machine". Qualquer processo local controla a sessão | REJEITAR |
| S-5 | Execução de sessões remotas por SSH | `scripts/codex-injector.mjs:1656-1720`; README `:53-59` | Agente sem shell (M52 `:241`) | REJEITAR |
| S-6 | Anexos inline de tipos ativos (aceita `application/pdf`, imagens e `text/plain`) | `server/app.mjs:64-72` | Permitido só como referência. Fotos de evidência: apenas imagens inline; PDF e texto como anexo | ADAPTAR (D-8) |
| S-7 | Fotos e notas com dados de residente e de colaborador; retenção sem prazo | M11 §8.1 `:174`; Q-1 `:297`; `docs/product/modulo-personal-colaboradores.md:327`, `:435` | Ley 1581 de 2012: retenção e finalidade são `[PENDENTE-ASESOR]` (Q-1, Q-2). Fotos podem ter geolocalização: se tiver, aplica G-DPA-GEO (`critico-consolidado.md:60`) | REJEITAR até D-8 |
| S-8 | Título e descrição com dado pessoal em logs | `M11-mantenimiento.md:97` | Não logar título ou descrição de OT | REJEITAR (cópia de log) |

Notas: fotos de pessoas podem exigir G-DPA-BIO-STAFF (`critico-consolidado.md:62`) se houver reconhecimento facial; isso é condicional e não se afirma aqui. Ley 1581 e Ley 2300 são `[PENDENTE-ASESOR]` (seção 7).

## 6. Plano de fila por onda

Regra: cada onda só começa quando os gates da sua linha estão fechados. Gates e linhas em `docs/programa/critico-consolidado.md` (tabela de 2026-12-09 em `:20`).

| Onda | Itens (IDs) | Gates que bloqueiam | Evidência do bloqueio |
|---|---|---|---|
| 0. Decisões | D-1, D-2, D-3, D-4 | Nenhum código antes de D-1 e D-2 | `critico-consolidado.md:25` (G-TENANT), `:26` (G-STAGING); M11 C-2 `:286` |
| 1. Núcleo de dados | M-01, M-06, M-08, M-09, M-10, M-11, M-12, M-15 | G-TENANT (RLS, teste de vazamento como bloqueador de merge); D-2, D-4, D-5 | `critico-consolidado.md:25`; M11 C-1 `:285`; T-8 `:233` |
| 2. Fluxo e transições | W-01, W-02, W-04, W-05, W-03 (após D-3) | G-OPS (runbook, SLA) `:33`; D-6 (emergência) | `critico-consolidado.md:33`; M11 D-6 `:271`; RN-6 `:76` |
| 3. Evidência e comentários | M-04, M-13, M-14, E-04, S-6, S-7 | Q-1 e Q-2 `[PENDENTE-ASESOR]`; D-8; G-DPA-GEO `:60` se houver geolocalização | M11 Q-1 `:297`; `critico-consolidado.md:60` |
| 4. Agentes colaboradores | W-07, W-08, W-09, W-11, W-12, M-16 (eventos de agente), I-03 | G-AGENT-OPS `:74`; G-AGENT-OS `:36`; D-7 (M52 D-14 `:589`, D-15 `:590`, D-16 `:591`, D-17 `:592`); kill switch e ApprovalRequest (R57 `:195`) | `critico-consolidado.md:74`, `:36`, `:195` |
| 5. Integrações e tempo real | I-01, M-16, E-01, E-06 | G-TENANT (canal de eventos); G-HW-OEM `:34` para MQTT → OT (M11 RN-7 `:77`) | `critico-consolidado.md:34`; M11 RN-7 `:77` |

Fora da fila (REJEITAR): I-02, I-04, I-05, I-06, I-07, I-08, M-19, M-20, M-21, W-06, W-10, E-02, E-03, E-07, E-09, E-10.

## 7. Decisões pendentes (D-n) e perguntas ao asesor (Q-n)

Decisões (dono e recomendação; sem prazo definido, pois o prazo depende de Onda 0):

| ID | Decisão | Dono | Recomendação |
|---|---|---|---|
| D-1 | Copiar código ou reimplementar (seção 1.2) | CEO + Legal + CTO | Reimplementar a partir do comportamento (opção B). |
| D-2 | Conjunto único de estados (seção 3.2); decide também M11 D-1 (`M11-mantenimiento.md:266`) | CEO, com COO e CTO | Conjunto S de seis estados; `backlog` fora. |
| D-3 | Quem confirma `done` | CEO + COO | Admin PH ou supervisor humano distinto do executor. Agente nunca. Base: M52 RN-15 `:194`. |
| D-4 | Tarefa e OT numa só entidade ou duas (= M11 D-2, `:267`) | CTO + CEO | Uma entidade `work_task` com tipo, para não duplicar estado, bitácora e comentários. |
| D-5 | Posto e ronda como referências na OT | CEO + COO + CTO | `post_id` opcional; rondas ficam no M21 (M52 `:34`). |
| D-6 | Prioridades (`routine, high, emergency`) e limiar de emergência (= M11 D-6, `:271`) | CEO + COO | Três prioridades; limiar segue M11 D-6. Sem fonte legal (`[PENDENTE-ASESOR]` se for exigido). |
| D-7 | Agente reclama tarefa: elegibilidade e `agent_claim_blocked` | CEO + CHRO + CTO; ver M52 D-14 `:589`, D-15 `:590`, D-17 `:592` | Agente reclama dentro do mandato; bloqueio por posto com `agent_claim_blocked`. |
| D-8 | Retenção e acesso a fotos e comentários de OT (= M11 Q-1 `:297`) | Legal + CTO | Sem anexos em produção até Q-1 fechada; comentário sem dado pessoal por padrão. |
| D-9 | Fornecedor (vendor) vê o tablero (= M11 D-8, `:273`) | CEO | Vendor vê só as OT atribuídas a ele, sem listagem geral. |
| D-10 | Bitácora imutável e arquivo em vez de exclusão | Legal + CTO | Bitácora sem edição; arquivo; exclusão física só por `admin_ph` e com registro; prazo `[PENDENTE-ASESOR]` (Q-2). |

Perguntas ao asesor legal (sem parecer; cada uma exige resposta com fonte):

| ID | Pergunta | Referência |
|---|---|---|
| Q-1 | Retenção e finalidade de fotos e notas de OT com dados de residente e de colaborador (Ley 1581 de 2012). | M11 Q-1 `:297`; M11 §8.1 `:174` |
| Q-2 | Prazo de conservação da bitácora (`task_activity`) com ator humano ou agente, e alcance do direito de supressão sobre dados de residente em tarefas. | M11 Q-2 `:298` |
| Q-3 | A Ley 2300 se aplica a notificações automáticas de estado de OT ou PQRS a residentes (horário e franjas)? | `docs/architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md:82` (pendência legal) |
| Q-4 | Ley 675 de 2001 fixa prazo para atender solicitação de manutenção de zona comum? Se não fixa, o prazo é decisão de administración. | M11 Q-3 `:299`; M11 §8.1 `:173` |
| Q-5 | Responsabilidade laboral e civil do supervisor humano pelos atos de agente com cargo. | M52 Q-8 `:684` |
| Q-6 | Reimplementar comportamento observado, sem copiar código, exige atribuição Apache-2.0 ou fica fora do alcance da licença sob o direito de autor colombiano? | Seção 1.1 (LICENSE §2, §4) |

## 8. Link check local

Escopo: os 19 nomes `.md` citados no texto (extraídos com `grep -o`), resolvidos pelo nome na worktree (`docs/...`) ou na cópia do upstream lida para esta análise (`/tmp/dashi-src`, fora do repo). O documento não usa links markdown `[texto](alvo)`; as referências são caminhos em código.

Resultado: 18 de 19 resolvem; 0 quebrados nas referências da GestiaPH. Uma ausência é intencional: `NOTICE.md` é citado para mostrar que o upstream não tem arquivo `NOTICE` (seção 1.1, §4(d)).

## Debate com a equipe completa (15 papéis)

Simulação de debate, não aprovação. Uma linha por papel. Papel sem fonte direta em `debates/` recebe `[INFERÊNCIA]`. Caminhos de `debates/` são relativos a `docs/programa/`.

| Papel | Posição (quais funcionalidades adotar) | Risco | Condição | Fonte |
| --- | --- | --- | --- | --- |
| CEO | Adotar o subconjunto ADOTAR (11 itens) e os ADAPTAR com condição do §6; sem código de tablero antes dos gates. | Escopo cresce antes da governança de agentes. | G-DOC-E0 e G-PROGRAM-DOC fechados; D-2, D-3 e D-11 decididos. | [INFERÊNCIA]; `critico-consolidado.md:40-41` |
| CTO | Mutação otimista só onde a UX exigir; efeitos críticos por outbox em PostgreSQL; processamento in-process só nas fases 1–2. | UI otimista sem reconciliação; evento perdido se o processamento falhar. | Outbox e consumidor idempotente antes de qualquer evento de tarefa. | `debate-cto.md:164`, `:106`, `:91` |
| SD | NFR: disponibilidade 99,5 %, p95 da API < 800 ms, portaria evento→UI < 3 s, RPO 24 h / RTO 4 h; contratos Zod versionados em `/v1/*`; eventos `domain.entity.action.v1`. | Nomes de evento do alvo (§3, M-16) não têm `.v1`. | Renomear eventos antes da Onda 2 (D-14); todo campo com `tenant_id`/`coproperty_id`. | `debate-sd.md:40`, `:48` |
| SA | Camadas L0–L3; tablero visível só no `coproperty_id`; residente e fornecedor (L3) só em app limitada. | Marketplace M28 expõe L1 a L2 sem consentimento. | Nenhum tablero compartilhado entre conjuntos ou entre L1 e L2 sem consentimento. | `debate-sa.md:16`, `:24`, `:26` |
| DP | Outbox com handler idempotente; contexto de tenant por macro; query keys `{scope:'coproperty', id}`; sem `fetch` sem timeout e sem MQTT síncrono no request. | Anti-padrões repetidos no tablero (queries sem `coproperty_id`). | Revisão de query com `coproperty_id` e timeout em todo `fetch` antes do merge. | `debate-dp.md:32`, `:41`, `:49`, `:57-61` |
| CPO | PWA Campo para staff com a cola simplificada de 3 estados; fotos e checklist offline (R5). | 3 estados diferem dos 6 do conjunto S; offline e fotos exigem Legal e CTO. | 3 estados só como projeção de tela (D-11); fotos só após Q-1/D-8 do alvo. | `debate-cpo.md:206-245`, `:232` |
| CFO | Tarefa não gera pagamento; OT com custo segue M36 (SIMPLE/DUAL/TRIPLE/BOARD_*); versionar orçamento e coeficientes com vigência. | Concluir OT com custo libera pagamento sem M36 (D-16). | Fechamento com custo passa por M36; sem valor monetário no tablero. | `debate-cfo-m35-m36-finanzas-aprobaciones.md:13`; `debate-cfo.md:47` |
| COO | OT com `asset_id` nullable e relatório de lacunas; debounce MQTT de 15 min (G-OPS-02); SLA de emergência < 2 h como proposta. | Emergência sem SLA executável; tempestade de OT duplicada. | Debounce 15 min obrigatório; SLA de emergência decidido em D-6 do alvo, com dono COO. | `debate-coo-detalle-es-co.md:108-127`, `:63` |
| CMO | Tablero é padrão competitivo (concorrentes ofertam "multi-tablero"); claims sob G-LEGAL-MKT. | Promessa de "agentes" ou "evaluación" em copy. | Copy aprovado por Legal; sem claim de Ley 675 ou DIAN. | `debate-cmo.md:37`; `critico-consolidado.md:27` |
| CHRO | Kanban; `TaskActivity`; comentários; cierre humano; avaliação P3 (360 rejeitado); estados "Por hacer · En curso · En revisión · Hecho · Bloqueado". | Métricas de tarefa usadas para avaliar pessoas (D-12). | Nenhuma métrica de tarefa entra em avaliação sem G-RH-EVAL; rótulos decididos em D-11. | `debate-chro-detalle-es-co.md:103-143`, `:128` |
| CCO | Não expor tarefa, OT ou dado de tarefa em marketplace ou anúncios; proveedores seguem M24. | Vazamento de operação por canal comercial. | G-ADS sem dado de tarefa; sem posição de tablero no debate. | [INFERÊNCIA]; `debate-cco.md:44` |
| CCS | Tablero de tarefa separado do SAC (G-SAC-TIER); tickets paralelos por função em ferramenta interna. | Tarefa interna confundida com ticket do residente. | Ticket SAC não vira tarefa sem triagem humana. | `debate-ccs.md:45`; `debate-ccs-detalle-es-co.md:97` |
| CSO | Pânico fora do tablero; rondas e bitácora no PWA Campo; atendimento humano do pânico. | Agente classifica pânico como tarefa. | Pânico nunca vira tarefa M11 sem humano; trilha append-only (M52 RN-22 `:201`, RN-29 `:208`). | `debate-cso-detalle-es-co.md:39`, `:65`; M52 `:201`, `:208` |
| Legal | [PENDENTE-ASESOR]: PQRS com histórico imutável; rastreabilidade não substitui resposta de fundo; prazos configuráveis e copy seguro; retenção configurável com borrado programado. | Bitácora imutável conflita com borrado programado (D-15). | Q-2 e D-15 com parecer; sem parecer jurídico nesta análise. | `debate-legal.md:39`, `:47`, `:61-62`, `:92` |
| Crítico | NO-GO para código até G-TENANT; nenhuma funcionalidade de agente ou avaliação entra sem gate. | Pressão de prazo sobre gates de agente e de RH. | G-TENANT (`critico-consolidado.md:25`), G-AGENT-OPS (`:74`) e R57 (`:195`) fechados antes da Onda 2. | `debate-critic.md:27`, `:52`, `:101`, `:103`; `critico-consolidado.md:25`, `:74`, `:195` |

### Divergências (D-n)

| ID | Divergência | Dono |
| --- | --- | --- |
| D-11 | Conjunto de estados: CPO 3 (`debate-cpo.md:232`), CHRO 5 (`debate-chro-detalle-es-co.md:128`), conjunto S de 6 (§3.2 do alvo); M11 D-1 (`M11-mantenimiento.md:266`). | CPO (projeção) + CHRO (rótulos) + CEO (conjunto, D-2 do alvo) |
| D-12 | Bitácora (`task_activity`) como KPI: CHRO aceita métrica parcial como diferencial (`debate-chro-detalle-es-co.md:116`) vs M52 RN-7 e RN-18 (métrica não substitui revisão; avaliação só com G-RH-EVAL). | CHRO + CPO |
| D-13 | Agente reclamar OT `emergency` ou ato de pânico: ADR-019 §3 (`:37-51`) não lista emergência nem pânico; §4 (`:55`) deixa o agente programar OT; M52 RN-22 (`:201`) exige humano. | CSO + CEO (emenda ADR-019 §3, M52 D-20) |
| D-14 | Nome de evento: SD exige `domain.entity.action.v1` (`debate-sd.md:48`); alvo §3 (M-16) usa `work_task.status_changed`, `work_task.claimed`, `work_task.blocked` sem `.v1`. | SD + CTO |
| D-15 | Retenção da bitácora: alvo D-10 (imutável, só `admin_ph`) vs Legal (retenção configurável, borrado programado, `debate-legal.md:92`) e Q-2 [PENDENTE-ASESOR]. | Legal + CTO |
| D-16 | Fechamento de OT com custo: alvo D-3 (humano distinto confirma `done`) não cobre M36 (`debate-cfo-m35-m36-finanzas-aprobaciones.md:13`). | CFO + COO |
| D-17 | Fotos e checklist offline para staff: CPO (`debate-cpo.md:206-245`) vs alvo M-14 (sem anexo em produção até Q-1/D-8). | CPO + Legal + CTO |
