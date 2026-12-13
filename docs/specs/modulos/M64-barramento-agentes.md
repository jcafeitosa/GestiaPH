# M64 Barramento e registro de agentes (agentes da plataforma e do app no mesmo ambiente): especificação técnica

Status de evidência: `spec-only`. Nenhum registro, barramento, identidade de agente ou tabela de M64 existe no código. Esta spec não cria código.
Status de preparação: `bloqueado` (depende de M42 G-AGENT-OS, G-IA, G-TENANT, G-PLATFORM-ADMIN; ADR-026 (emenda ADR-021) aceito; decisões D-1 a D-8 abaixo pendentes).
Arquitetura de runtime: [ADR-026](../../architecture/adr/ADR-026-openbot-modulo-monorepo-runtime-online.md). Fronteira de comunicação: a organização (administradora ou copropiedad).
Decisões de produto e técnicas: delegadas ao coordenador (CEO delegado). Questões jurídicas: marcadas `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` ou `[PENDENTE-ASESOR]`.
Jurisdição: `CO`.

Fontes:
- [M42 Agent OS plataforma](M42-agent-os.md): runtime, `AiRun`, `ToolCall`, mandato, kill switch. M64 estende M42 e não a substitui.
- [M52 equipo operativo](M52-equipo-operativo.md) (§4.4): agente como colaborador com cargo e supervisor.
- [M53 anti-fraude](M53-anti-fraude.md) (RN-12 a RN-17): segregação de funções, trilha append-only.
- [ADR-013](../../architecture/adr/ADR-013-agent-os-platform-runtime.md), [ADR-014](../../architecture/adr/ADR-014-runtime-nativo-sem-orca-openbot.md), [ADR-015](../../architecture/adr/ADR-015-integracao-openbot-plugin.md), [ADR-016](../../architecture/adr/ADR-016-agent-connectivity-mcp-a2a.md) (MCP e A2A), [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md), [ADR-021](../../architecture/adr/ADR-021-fork-openbot-servidor-contenedor.md).

Gates:
- G-AGENT-OS: `abierto` (herdado de M42).
- G-TENANT: `abierto` (RLS com FORCE e teste cross-tenant são pré-requisito de qualquer chamada entre agentes).
- G-PLATFORM-ADMIN: `abierto` (herdado de M42; acesso L0 a dado de cliente).
- G-IA: `abierto` (herdado de M42).
- G-CU-SEC e G-CU-LEGAL: ver M42 §2, apenas se o agente local controlar a tela.

## 1. Escopo

Entra:
1. Registro de agentes: cada agente tem identidade, cargo, supervisor, escopo e ciclo de vida em M52.
2. Barramento de mensagens entre agentes, com descoberta por registro e entrega assíncrona.
3. Delegação: um agente age em nome de um usuário, com limites explícitos e não herdados por padrão.
4. Dois ambientes de execução no mesmo plano lógico: agentes da plataforma (L0, P-PLT) e agentes do app (P-ADM, P-COP). Compartilham registro e barramento, não compartilham dado.
5. Cliente local fino (app ou desktop) que só fala com o servidor. Não guarda dado de tenant e não executa código de agente.
6. Auditoria de cada salto entre agentes.

Não entra:
- Comunicação entre organizações. A organização é a fronteira de comunicação.
- Agente que controla a tela do usuário fora de Computer Use (M42 §2 G-CU-SEC).
- Runtime de terceiros como base de negócio (ADR-014). O runtime de agente de app é o fork do OpenBot em contêiner por usuário (ADR-021), com os controles de M64 substituindo os originais (§11). Licença PolyForm Noncommercial registrada como risco (§15).
- Execução de código arbitrário enviado por outro agente.
- Mensagens entre tenants. Não existe canal entre tenants, nem por exceção (ver §4).

Público: P-PLT (operadores e suporte L0), P-ADM (administradora), P-COP (copropiedad). Residentes e campo ficam fora desta spec.

## 2. Bloqueios

| Gate | Estado | Efeito em M64 |
| --- | --- | --- |
| G-AGENT-OS (M42) | `abierto` | Bloqueia qualquer `AiRun` em produção, portanto qualquer agente. |
| G-TENANT | `abierto` | Bloqueia RLS por `coproperty_id` e a regra de não cruzar tenant no barramento. |
| G-PLATFORM-ADMIN | `abierto` | Bloqueia o acesso de agente L0 a dado de cliente (§10). |
| ADR-026 (emenda ADR-021) | `accepted` (coordenador, 2026-12-10) | O fork do OpenBot roda como runtime por usuário em contêiner. O ciclo de vida do contêiner e a substituição dos controles originais (§11) são pré-requisitos. |
| D-1 a D-8 | pendentes (§14) | Nenhuma tabela ou endpoint de M64 é criado antes delas. |

## 3. Atores e permissões

| Ação | Agente de app (dentro do mandato) | Agente de plataforma (L0) | Humano responsável | Admin de conjunto |
| --- | --- | --- | --- | --- |
| Registrar agente | ✖ | ✖ | ✔ (com M52 D-16) | ✖ |
| Descobrir agentes do próprio tenant | ✔ | ✔ (só agentes L0) | ✔ | ✔ |
| Enviar mensagem a agente do mesmo tenant | ✔ (dentro do mandato) | ✖ | ✔ | ✔ |
| Enviar mensagem a agente de outro tenant | ✖ (403) | ✖ (403) | ✖ | ✖ |
| Enviar mensagem de agente L0 a agente de app | ✖ por padrão; só via sessão de suporte (§10) | ✖ por padrão | ✔ | ✔ |
| Suspender ou revogar agente | ✖ | ✔ (kill switch de plataforma) | ✔ | ✔ (do próprio conjunto) |

## 4. Regras de negócio

RN-1: Todo agente tem identidade própria (`agent_id`), cargo, supervisor humano e escopo `coproperty_id` antes de operar (M42 RN-1, M52 RN-13).
RN-2: Toda chamada entre agentes carrega dois sujeitos: o agente que chama e o usuário em cujo nome age (`on_behalf_of_user_id`). Sem usuário, não há chamada.
RN-3: A permissão efetiva de uma chamada é a interseção de três conjuntos: permissões do agente chamador, permissões do usuário delegante e permissões do agente chamado. Nenhum conjunto herda o outro.
RN-4: Tenant é fixado pelo servidor a partir do token. Um agente não escolhe tenant em mensagem, cabeçalho ou payload. Mensagem com `coproperty_id` diferente do mandato retorna 403 `cross_tenant_denied`.
RN-5: Não há canal entre tenants. Mesmo agentes da plataforma não enviam mensagem para agente de tenant sem sessão de suporte aberta (§10).
RN-6: Delegação tem limite explícito: ferramentas permitidas, valor máximo, número máximo de saltos (padrão: 2) e validade (padrão: 15 minutos). Passado o limite, retorna 403 `delegation_limit`.
RN-7: Um agente não delega a outro mais do que recebeu. A delegação só reduz permissões, nunca amplia.
RN-8: Mensagens entre agentes não podem mudar o escopo nem a identidade do sujeito. Só o servidor emite a identidade de cada salto.
RN-9: Ação que altera dado usa o mesmo fluxo de confirmação de M42 RN-6. Um agente não confirma a ação que ele mesmo propôs (M53 RN-12).
RN-10: Conteúdo vindo de outro agente é dado, nunca instrução (§8).
RN-11: Cada salto gera registro append-only com `correlation_id` para reconstituir a cadeia completa (§9).
RN-12: Kill switch por agente, por tenant e global bloqueia novas mensagens e novos `ToolCall`, com efeito em até 60 s (M42 RN-10).

## 5. Modelo de dados (proposta, não implementada)

| Tabela | Colunas principais | Chave de tenant | Observação |
| --- | --- | --- | --- |
| `AgentRegistration` | `id`, `kind` (`app`, `platform`), `role_id`, `supervisor_user_id`, `status` (`active`, `suspended`, `revoked`), `country_code` | `coproperty_id` nulo só para `platform` | Índice `(kind, status)`. Afastamento e desligamento em M52 RN-19 e RN-20. |
| `AgentMessage` | `id`, `correlation_id`, `hop`, `from_agent_id`, `to_agent_id`, `on_behalf_of_user_id`, `coproperty_id`, `payload_hash`, `created_at` | sim (RLS com FORCE) | Append-only, sem `payload` em claro. Corpo em `AiRun` com retenção. |
| `Delegation` | `id`, `from_agent_id`, `to_agent_id`, `user_id`, `tools` (lista), `max_value`, `max_hops`, `expires_at`, `revoked_at` | sim | Sem `revoked_at` nulo após expiração. |
| `AgentAuditEvent` | `id`, `correlation_id`, `event`, `actor`, `result`, `hash`, `prev_hash` | sim | Cadeia de hash, como `ToolCall` (M42 §5, M53 RN-16). |

Dado pessoal (`on_behalf_of_user_id`, corpo da mensagem) entra em retenção definida em D-6.

## 6. Identidade de agente e delegação

- Identidade: cada agente recebe credencial própria, de curta duração, emitida pelo servidor e ligada a `agent_id`, `coproperty_id` e `role_id`. Não há credencial compartilhada entre agentes.
- Delegação: o usuário autoriza explicitamente o agente a agir por ele, com o conjunto de §4 (RN-6). A autorização fica registrada em `Delegation`.
- Revogação: remover a delegação ou suspender o usuário encerra as chamadas em andamento na próxima verificação.
- Better Auth é a fonte de identidade humana. A credencial de agente não é uma sessão de usuário.

### Precedência de papéis

- Ordem de privilégio, do menor para o maior, implementada em `SSO_ROLE_RANK` (`apps/agent-runtime/adapters/sso/sso-session.ts`): `copropietario` (0), `residente` (1), `porteria` (2), `staff` e `platform_sales` (3), `supervisor_seguridad` e `platform_support` (4), `consejero`, `revisor_fiscal`, `platform_finance` e `platform_compliance` (5), `secretario_consejo`, `tesorero_consejo` e `accountant` (6), `presidente_consejo` (7), `admin_ph` (8), `director` (9), `platform_operator` (10).
- Padrão sem `X-Active-Role`: o papel de menor privilégio entre os papéis ativos do usuário no contexto. Nunca o de maior privilégio.
- Papel desconhecido (ausente da tabela) em qualquer vínculo do contexto nega a resolução. Vale também quando o papel escolhido seria válido.
- Toda resolução concedida registra a escolha (`chosen` ou `defaulted`), o papel e os papéis candidatos (auditoria).
- Aprovado pelo CEO, revogável. Mudança de ordem exige nova decisão e atualização da tabela.

## 7. Barramento e registro

- Registro: `AgentRegistration` é a fonte de descoberta. Um agente só descobre agentes do mesmo tenant, mais os agentes L0 publicados.
- Protocolo: MCP para ferramentas e A2A (Agent Card, ADR-016) para descoberta entre agentes. O barramento não aceita protocolo fora desses dois.
- Entrega: assíncrona, com fila por tenant. Mensagem não entregue após o limite de tentativas vai para dead-letter com alerta ao supervisor.
- Idempotência: cada mensagem tem `correlation_id` e chave de idempotência, para evitar execução dupla após retry.
- Limites: taxa por agente e por tenant, alinhados ao limite de custo por plano (M42 RN-15). Excedido: 429 `agent_rate_limited`.
- Transporte: NATS JetStream self-host (ADR-020). Uma conta NATS por organização. Subjects `org.<organization_id>.agents.*`.
- Permissões de publicação e assinatura são emitidas pelo servidor e impostas pelo broker. Um agente não assina subject de outra organização.
- Agentes L0 e agentes do app usam o mesmo barramento da organização, em filas separadas. Nenhuma fila é compartilhada entre organizações.

## 8. Injeção de prompt entre agentes

Uma mensagem de agente pode carregar texto de um PQRS, de um e-mail ou de um documento. Esse texto pode conter instruções.

- Todo conteúdo externo chega marcado como dado, com origem e confiança registradas.
- O agente receptor não executa ação com base só em mensagem de outro agente. Ação que altera dado exige confirmação humana (RN-9).
- Ferramentas recebem parâmetros validados por esquema. Texto livre do outro agente não define nome de ferramenta nem escopo.
- Testes de injeção são obrigatórios antes de produção: mensagem maliciosa tentando trocar tenant, ampliar permissão ou chamar ferramenta fora do cargo deve ser recusada e registrada.

## 9. Auditoria

- Cada salto gera `AgentMessage` e `AgentAuditEvent`, com o mesmo `correlation_id`.
- A trilha reconstitui: quem chamou, em nome de quem, com quais permissões, o que foi recusado e por quê.
- A trilha é append-only e tem cadeia de hash (M53 RN-16). Acesso L0 à trilha de tenant exige justificativa registrada (§10).
- Retenção e acesso seguem D-6.

## 10. Agentes de plataforma (L0) e suporte

- Agente L0 não lê dado de conjunto por padrão. P-PLT não tem acesso a dado de conjunto (M42 §3).
- Quando o suporte precisa de dado de um tenant, abre uma sessão de suporte: tempo limitado, motivo registrado, aprovação do admin do conjunto quando a política exigir, escopo de leitura apenas.
- Dentro da sessão de suporte, o agente L0 age com a identidade da sessão, não com superusuário. Toda chamada gera `AgentMessage` com o motivo.
- Mensagem de agente L0 para agente de app só existe dentro de uma sessão de suporte aberta.
- Painel L0 mostra métricas e custo sem conteúdo de conjunto (G-PLATFORM-ADMIN).

## 11. Runtime e cliente local integrado

- `apps/agent-runtime` (serviço separado, fork do OpenBot absorvido ao monorepo, ADR-026) executa os agentes em contêiner por usuário. Fala com `apps/api` por HTTP com o token do usuário e com o barramento NATS da organização.
- `apps/web` oferece as mesmas capacidades online: chat de agente, workspaces e ferramentas.
- `apps/desktop` é cliente integrado local: renderiza a interface local, recebe notificações e envia pedidos ao runtime. Acesso a pasta local só com concessão explícita do usuário.
- Não guarda dado de tenant persistente. Cache, se existir, é cifrado, limitado por sessão e apagado ao sair.
- Substituições obrigatórias no fork (ADR-021, emendado por ADR-026):
  - Autenticação: Better Auth no lugar do login local com senha (`src/main/team-store.ts`) e da conta central OpenBot. Identidade do agente segue §6.
  - Dados: SQLite local do upstream não guarda dado de tenant. Estado do agente vive no servidor, por `coproperty_id`. Cache local, se houver, é cifrado e apagado ao sair.
  - Acesso ao host: `danger-full-access` é desligado. O agente acessa o GestiaPH só por ferramentas tipadas (§7), com token do usuário e tenant fixado pelo servidor (RN-4).
  - Rede e terminal: saída restrita ao GestiaPH e aos provedores de modelo contratados. Terminal e OAuth MCP livres ficam desligados.
  - Computer Use segue M42 §2 e G-CU-SEC, executado só no contêiner.
- Local-first aceito só para o estado da interface. Dado de negócio fica no servidor (ADR-001).

## 12. Métricas e observabilidade

- Por tenant: mensagens por agente, recusas por motivo (`cross_tenant_denied`, `delegation_limit`, `agent_rate_limited`), taxa de dead-letter.
- Por plataforma: custo por agente e por tenant, sem conteúdo.
- Alertas: qualquer tentativa de `cross_tenant_denied` acima de zero é alerta de segurança.

## 13. Testes e critérios de aceite

- Teste cross-tenant: nenhuma mensagem atravessa tenant, com RLS FORCE ativo (G-TENANT).
- Teste de delegação: permissão efetiva é a interseção de §4 (RN-3), e delegação não amplia (RN-7).
- Teste de injeção (§8): conjunto de mensagens maliciosas recusadas e registradas.
- Teste de kill switch: efeito em até 60 s (RN-12).
- Teste de auditoria: cadeia de `correlation_id` completa para um fluxo com três saltos.
- Nenhum teste de M64 entra em produção sem G-AGENT-OS e G-TENANT fechados.

## 14. Decisões pendentes

| ID | Decisão | Dono | Recomendação |
| --- | --- | --- | --- |
| D-1 | Escopo de M64 como extensão de M42, sem épica própria | Coordenador (CEO delegado) | Sim, M64 é subcapítulo lógico de M42 |
| D-2 | Protocolo do barramento: MCP e A2A apenas | CTO | Sim, conforme ADR-016 |
| D-3 | Limites padrão de delegação (2 saltos, 15 min) | CTO e Produto | Aceitar como padrão e revisar com dado real |
| D-4 | Agente L0 fala com agente de app só em sessão de suporte | CEO delegado e CSO | Sim |
| D-5 | Fila por tenant e dead-letter com alerta ao supervisor | CTO | Sim |
| D-6 | Retenção de `AgentMessage` e de `on_behalf_of_user_id` | Legal `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` | Retenção curta do corpo, trilha longa sem conteúdo |
| D-7 | Runtime `apps/agent-runtime` (ADR-026) como único runtime de agente de app | Coordenador (CEO delegado) | Sim, já decidido por ADR-026; manter só a confirmação de D-9 |
| D-9 | Agente L0 no barramento de uma organização só com vínculo de atribuição (interpretação de "mesma empresa") | Julio, via coordenador | Sim |
| D-8 | Janela de revogação (60 s) | CSO | Aceitar, com teste |

## 15. Fora de escopo e riscos

- Fora: runtimes de terceiros como base, agente que controla tela sem G-CU-SEC, execução de código enviado por outro agente.
- Risco principal: um agente com delegação ampla lendo dado de vários tenants. Mitigado por RN-3, RN-4 e RN-5.
- Risco secundário: custo de chamadas encadeadas. Mitigado por limite de saltos e custo por plano (M42 RN-15).
- Risco de produto: sem casos de uso de agente entre tenants, o barramento só adiciona superfície. Por isso o escopo começa só no tenant.
- Risco de interpretação: "mesma empresa" foi lido como vínculo de atribuição para agente L0 (§10). Confirmar com Julio antes de implementar.
- Risco de licença (registrado, não bloqueante por decisão do coordenador): o código herdado do upstream é PolyForm Noncommercial 1.0.0. Uso comercial exige licença do titular original. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. Gate de comercialização da M64 depende disso.
- Risco de manutenção do fork: o upstream muda quase diariamente. Atualizações passam por revisão de diff nos pontos de §11.

Limite desta spec: rascunho sem código e sem validação com o time. Fica em `bloqueado` até D-1 a D-8 e os gates de M42.
