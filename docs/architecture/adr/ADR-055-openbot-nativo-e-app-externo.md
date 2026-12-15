---
title: ADR-055 — OpenBot nativo na plataforma e app externo conectado por agentes
status: proposed (aguarda aceite do CEO)
amends: ADR-015 (§2 "o que não fazemos": fork/subtree no monorepo), ADR-016 (escopo de tenant e de sessão humana)
locale: pt-BR
---

# ADR-055: OpenBot nativo na plataforma e app externo conectado por agentes

## Contexto

O ADR-015 decidiu que o GestiaPH é um plugin para o OpenBot, que é um host externo, e proibiu fork ou subtree do OpenBot no monorepo. O ADR-016 definiu a superfície MCP e A2A para clientes externos.

Duas exigências novas mudam essa decisão:

1. O app OpenBot continua existindo como produto próprio. Ele se conecta a todos os agentes da administradora ou do condomínio, por MCP e A2A, com OAuth em nome de uma pessoa.
2. A própria plataforma também usa o OpenBot, integrado ao GestiaPH como módulo nativo.

Hoje o repositório já contém `apps/agent-runtime/upstream`, uma cópia do fork do OpenBot (snapshot d97af05, cerca de 9.231 arquivos, sem histórico). Ela existe fora do desenho do ADR-015 e não tem fronteira de módulo. Este ADR fixa essa fronteira.

## Decisão

### 1. Dois usos, um só catálogo de agentes

| Uso | Onde vive | Como fala com os agentes |
| --- | --- | --- |
| **Runtime nativo** da plataforma | Módulo no monorepo (`apps/openbot-runtime`, nome provisório) | Contrato interno tipado (`packages/contracts`) e a mesma API que o app externo usa |
| **App OpenBot** (desktop, mobile, extensão) | Fora deste repositório, ou repositório próprio | Só API pública: MCP Streamable HTTP em `/v1/agents/mcp` (alias `/v1/integrations/openbot/mcp`) e A2A (`/.well-known/agent-card.json`) |

O catálogo de agentes é um só. Os dois usos leem o mesmo registro, com as mesmas regras de tenant e de ferramenta. Nenhum uso acessa o banco diretamente.

### 2. Substituição parcial do ADR-015

- Fica **revogado** o item "fork/subtree OpenBot no monorepo" da lista "o que não fazemos" do ADR-015, apenas para o runtime nativo descrito aqui.
- Continuam **valendo** do ADR-015: o plugin (`packages/openbot-plugin`), o app externo sem código de negócio dentro do monorepo, e a regra de que o banco de negócio é só o do GestiaPH.

### 3. Adaptação obrigatória ao GestiaPH (sem perda funcional)

O código do fork entra adaptado, não copiado:

- **Identidade:** sessão e token por Better Auth. Nenhum login próprio do fork.
- **Dados (decisão do dono, 2026-12-15):** o módulo do runtime usa **SQLite** para o estado próprio do runtime (sessões, memória, fila local, histórico de execução). O **PostgreSQL é usado apenas pela plataforma**, para tudo que é negócio do tenant (RLS, `coproperty_id`, ADR-001). O runtime nunca grava negócio diretamente no PostgreSQL; quando precisa de dado de negócio, pede pela API. O mapeamento de esquema que o inventário pedia deixa de ser "migrar para PostgreSQL" e passa a ser "manter SQLite e isolar por tenant no arquivo".
- **Eventos:** publicação e consumo pelo contrato de comunicações (ADR-020), não por canal próprio.
- **Auditoria:** cada ação de agente grava auditoria no módulo de agentes (M42) e passa pela política de ferramenta.
- **Dependências:** nenhuma referência a `apps/auth-api` (ADR-026 §5).

"Nada se perde" é uma regra de inventário: cada área de nível superior do fork recebe uma disposição registrada, sem exceção:

- **embutida**: vira parte do runtime nativo;
- **app externo**: sai do monorepo e segue como cliente;
- **removida**: com justificativa escrita e aprovação registrada.

O inventário inicial é o entregável da fase 0.

### 4. Escopo por tenant

- Uma **administradora** vê os agentes dos condomínios que contratou direto, e os conjuntos que a própria administradora liberou (regra de vínculo do projeto de dashboards).
- Um **condomínio** vê só os seus agentes.
- O escopo é aplicado no servidor, a partir da sessão e de `X-Coproperty-Id`. Nada vem do corpo da requisição.

### 5. Sessão humana nas rotas MCP

- As rotas MCP aceitam sessão de pessoa. Esse é o fluxo OAuth do plugin (`packages/openbot-plugin/catalog/plugin.json`, `auth.kind: link`).
- A restrição é aplicada **por ferramenta**, não por rota. Cada ferramenta declara se é leitura, rascunho ou ação sensível.
- Ações sensíveis exigem confirmação na web (ADR-008).
- Ações que a ADR-019 reserva a pessoas continuam bloqueadas para agentes, na ferramenta.
- O gate `human_only_action` implementado e depois revertido no branch `fix/main-ci-consolidated` não faz parte deste desenho.

## Consequências

- O fork deixa de ser um subtree solto e passa a ter dono, fronteira e teste de contrato.
- O inventário e a remoção dos arquivos de suporte (`apps/auth-api`, envs e segredos de `remote`) viram tarefas com registro.
- Os 137 achados de gitleaks suprimidos no subtree (`TRIAGE.md`) precisam ser revisados depois da adaptação, porque parte deles deixa de existir.
- O CI de `agent-runtime` hoje roda só typecheck, testes focais e gitleaks. A cobertura passa a incluir os testes do runtime adaptado.

## Fases

| Fase | Entrega | Critério de aceite |
| --- | --- | --- |
| 0 | Inventário de todas as áreas do fork com disposição (embutida, app externo, removida) | Toda área tem disposição; zero área sem registro |
| 1 | Runtime nativo com identidade Better Auth e persistência em PostgreSQL/RLS | Teste cross-tenant e teste de sessão para cada rota |
| 2 | Catálogo de agentes por tenant exposto por MCP e A2A | Administradora e condomínio veem só o escopo correto (testes A→B) |
| 3 | Ferramentas com classificação (leitura, rascunho, sensível) e auditoria M42 | Ação sensível sem confirmação web é recusada |
| 4 | App externo conectado por OAuth e marketplace | Fluxo ponta a ponta com uma conta de administradora e uma de condomínio |

### 6. Recursos disponíveis ao runtime nativo (decisão do dono, 2026-12-15)

O dono definiu que o fork OpenBot integrado pode usar todos os recursos disponíveis da plataforma. Interpretação aplicada, que mantém as regras acima:

- **Pode usar:** os agentes, ferramentas, contratos, eventos, filas e serviços que a plataforma expõe para o tenant da sessão, inclusive os da administradora e dos condomínios que ela administra, dentro do escopo já definido na seção 4.
- **Continua restrito:** toda leitura e escrita passa por RLS e `coproperty_id` (ADR-001). Ação sensível exige confirmação na web (ADR-008). Ação reservada a pessoas (ADR-019) continua bloqueada para agentes. Toda ação grava auditoria (M42).
- **Não é concedido por esta decisão:** acesso direto ao PostgreSQL fora da API, leitura de valores de segredos, credenciais de outros tenants, ou privilégio de role de banco (`gestiaph_owner`, `gestiaph_auth`). Qualquer um desses itens exige decisão separada, com ADR próprio.
- **Pendente de confirmação do dono:** se "todos os recursos" inclui algum dos itens da lista acima.

### 7. Integração no sentido plataforma → runtime (pedido do dono, 2026-12-15)

A integração é nos dois sentidos. A seção 3 cobre o runtime usando a plataforma. Esta seção cobre a plataforma usando o runtime, sem atalhos.

- **Módulo de controle na API** (`apps/api`): cria, inicia, pausa e encerra sessões do runtime para o tenant da sessão. Usa o mesmo escopo e as mesmas ferramentas da seção 4.
- **Aprovações:** toda decisão que o runtime propõe entra no fluxo de aprovação da plataforma (M36 e governança). O runtime não aprova para si.
- **Kill switch:** a plataforma interrompe qualquer sessão do runtime pelo mesmo controle de emergência do M42 (`KILL_SWITCH_ROLES`). O runtime precisa obedecer em até um ciclo de polling.
- **Eventos:** o runtime publica o resultado das sessões no contrato de comunicações (ADR-020), por outbox. A plataforma não lê o estado interno do runtime.
- **Interface:** a web da plataforma mostra sessões, aprovações e histórico do runtime por tenant. A forma exata da interface (embutida ou não) está na questão aberta 1.
- **Contratos:** os tipos de sessão, ferramenta e evento ficam em `packages/contracts`, usados pela API, pela web e pelo runtime.
- **Saúde:** a plataforma consulta o estado do runtime e marca como indisponível quando ele não responde, sem derrubar a API.

Pré-requisito: a inventário de áreas (seção 3) precisa fechar antes de qualquer implementação.

### 8. Licenciamento (decisão do dono, 2026-12-15)

O dono declarou que possui todas as autorizações necessárias e que a base integrada será distribuída como código aberto. A restrição de PolyForm Noncommercial deixa de bloquear a integração.

Pendências que este ADR não resolve e que o dono precisa decidir:

- **Licença de destino: Apache-2.0 (confirmada pelo dono).** (escolhida pelo agente principal, a pedido do dono, para código da plataforma e componentes permissivos). Motivos: cláusula de patentes explícita; arquivo `NOTICE` para atribuição; padrão em projetos de plataforma. MIT foi descartada por não ter a cláusula de patentes. Confirmação do dono pendente.
- **Compatibilidade com GPL-3.0** (Apache-2.0 pode entrar num produto GPL-3.0, mas um conjunto distribuído que contenha Sunshine ou moonlight precisa ser GPL-3.0 como um todo). Sunshine e moonlight são GPL-3.0. Código GPL incorporado a um produto distribuído exige que o conjunto seja distribuído sob licença compatível com GPL. Licenças permissivas como Apache-2.0 ou MIT não são compatíveis com GPL nessa combinação. É preciso isolar esses componentes ou escolher GPL-3.0 para o conjunto.
- **Sunshine e moonlight (GPL-3.0): mantidos como estão (decisão do dono, 2026-12-15).** Não são isolados nem trocados, para não alterar decisões já aceitas (ADR-026 e o inventário). Consequência: qualquer distribuição que contenha esses componentes é distribuída sob GPL-3.0 como um todo. A plataforma sem esses componentes continua sob Apache-2.0.
- **Autorizações por escrito.** Para cada componente de terceiros, a autorização do titular dos direitos precisa ser registrada (arquivo, data e autor). Este ADR não verifica essas autorizações.
- **Atribuição.** `NOTICE` e cabeçalhos de licença dos arquivos de origem precisam ser mantidos na base relicenciada.

Pendências de licença resolvidas pelo dono, 2026-12-15: a licença é assumida como resolvida (item 1). Os segredos do `remote/README.md` serão rotacionados depois (item 2). A troca de `LICENSE` da plataforma já está na branch `chore/license-apache-2.0`.

### 9. Telas do OpenBot nos dashboards da plataforma (requisito do dono, 2026-12-15)

Todas as telas do OpenBot devem aparecer integradas nos dashboards da plataforma, por papel. Nenhuma tela fica só no app externo sem entrada no dashboard correspondente.

- O inventário inicial das telas está no renderer do fork (`src/renderer/src/features/*`, cerca de 67 arquivos de tela, painel e página, sem stories).
- Cada tela recebe um destino: dashboard de administradora, de condomínio, de porteria, de conselho ou de residente, conforme o papel que a usa.
- A integração segue o design system da plataforma (tokens, shadcn dashboard-01, textos em espanhol de Colombia), não a interface do fork.
- Telas que só fazem sentido no desktop continuam no app externo, com link a partir do dashboard. Essa exceção precisa de registro por tela.

### 10. Paridade funcional (requisito do dono, 2026-12-15)

Tudo do OpenBot deve funcionar na plataforma. Todas as funcionalidades, recursos e comportamentos são mantidos, e podem ser melhorados. Nenhum recurso é removido sem decisão registrada do dono.

- Critério de aceite por funcionalidade: o comportamento do OpenBot original tem um teste equivalente na plataforma, que passa.
- Qualquer diferença de comportamento é listada como melhoria ou como exceção aprovada, com justificativa.
- O mapa de telas (seção 9) e o inventário de áreas (seção 3) são a lista de controle. Uma funcionalidade só é dada como integrada quando está mapeada, implementada e testada.

### 9.1 Decisões de dashboard (proposta, 2026-12-15, a confirmar pelo dono)

**D1. Papéis.** O OpenBot não tem papéis GestiaPH. A proposta de equivalência:

| papel do OpenBot | papel GestiaPH proposto | acesso |
|---|---|---|
| owner do servidor | admin_ph | tudo do servidor, incluindo cofre, cobrança, catálogo e conectores |
| admin do servidor | director | administração do condomínio: CRM, email, biblioteca, tarefas, workflows, uso de agentes |
| member do servidor | residente, copropietario, staff, porteria, consejero | só as telas do próprio dashboard, sem configurações de servidor |

Papéis do consejo (`presidente_consejo`, `secretario_consejo`, `consejero`) veem os canais e conversas de equipe (DASH-CONSEJO). `tesorero_consejo` vê uso e créditos em leitura. Contabilidade e revisoria veem uso de agentes em leitura. Atendimento (`sac_agent`, `helpdesk_admin`) vê o chat base do agente.

**D2. Web.** O OpenBot aparece dentro da web da plataforma. O `WebWorkspace.tsx` deixa de ser shell próprio: cada tela entra no dashboard do seu papel, e o shell vira só o contêiner de navegação. A fronteira com o desktop segue D3.

**D3. Desktop.** As telas DESKTOP-ONLY (janelas Electron, permissões do macOS, dock, ilha dinâmica, terminal, desktop remoto) ficam no app externo. Cada uma tem registro próprio e link a partir do dashboard correspondente. Nenhuma tela de negócio fica só no desktop.

## Questões em aberto (para o CEO)

1. A interface do OpenBot aparece **dentro** da web da plataforma, ou só o runtime fica embutido?
2. O app externo fica em repositório próprio ou em uma pasta fora do monorepo?
3. O nome `apps/openbot-runtime` é definitivo?
4. Quem é dono do catálogo de agentes: a plataforma, a administradora ou cada condomínio?

## Referências

- ADR-001 (RLS e `coproperty_id`), ADR-008 (confirmação de escrita), ADR-015 (plugin), ADR-016 (MCP e A2A), ADR-019 (operação por agentes e ações humanas), ADR-020 (comunicações e eventos), ADR-026 (`auth-api`).
- `apps/agent-runtime/upstream/UPSTREAM.md` e `apps/agent-runtime/TRIAGE.md`: estado atual do subtree.
