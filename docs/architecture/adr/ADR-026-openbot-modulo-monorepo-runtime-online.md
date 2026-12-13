---
title: ADR-026 — Runtime de agente do fork OpenBot como serviço isolado e atualizável; integração à plataforma só por API, SSO e eventos
status: accepted
decision_date: 2026-12-10
amended_date: 2026-12-13
decided_by: coordenador (CEO delegado), por instrução de Julio Cezar
amends: ADR-021 (itens 1, 2, 5 e 6); ADR-014 (exclusão do OpenBot no produto); ADR-015 (plugin segue válido para clientes externos)
depends_on: ADR-001 (RLS), ADR-013 (Agent OS), ADR-016 (MCP/A2A), ADR-020 (NATS/JetStream), ADR-023 (Computer Use)
locale: pt-BR
---

# ADR-026: Runtime de agente do fork OpenBot como serviço isolado e atualizável; integração à plataforma só por API, SSO e eventos

## Contexto

- ADR-021 decidiu um fork do OpenBot em repositório separado (`gestiaph-openbot`), publicado como imagem de contêiner própria.
- Julio Cezar definiu a direção: tudo o que funciona no app deve estar na plataforma, funcionando online. O app é um cliente integrado e local.
- Agentes da plataforma e agentes do app se comunicam porque fazem parte da mesma organização (administradora ou copropiedad). A organização é a fronteira de comunicação. Nunca há comunicação entre organizações.
- Emenda de 2026-12-10, por instrução de Julio: o fork mantém todas as funções atuais, sem perda. Ele não se conecta ao banco da plataforma. Usa o próprio armazenamento, isolado. A integração é por login único, API e eventos por organização. A interface embutida do fork nos painéis web é só transição (decisão 1): o destino é página nativa em `apps/web`.
- Emenda de 2026-12-10, por instrução de Julio: atualizações futuras do fork não podem afetar a plataforma. O desenho precisa tratar isso desde o início.
- Leitura do fork local (2026-12-10, só leitura): branch `gestiaph-rebrand` com trabalho não commitado. Backup prévio já feito. O diretório de origem não é alterado.
- A licença do upstream (PolyForm Noncommercial 1.0.0) é registrada como risco. Por decisão do coordenador, não bloqueia esta decisão de arquitetura. Uso comercial continua condicionado a licença do titular ou à substituição do código. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.

## Decisão

### 1. Código do fork em diretório isolado, quase sem modificação

- O código do upstream entra no monorepo como diretório vendorizado, por exemplo `apps/agent-runtime/upstream/`, importado por `git subtree` do repositório do fork (ou ferramenta equivalente, com o mesmo efeito). O histórico do fork fica preservado.
- Regra: nenhuma alteração manual dentro de `upstream/`. Ajustes exigidos pela plataforma vão para a camada de adaptação (decisão 2) ou para os pontos de extensão do próprio fork.
- Ressincronização com um único comando (`sync`), que atualiza `upstream/` para um commit fixado do fork. Conflitos ficam restritos a `upstream/` e são raros, porque o código local não está misturado.
- Estrutura proposta:
  - `apps/agent-runtime/upstream/`: código do fork, sem modificação própria, com versão fixada.
  - `apps/agent-runtime/adapters/`: tudo que é específico do GestiaPH (decisão 2).
  - `apps/desktop/`: cliente local integrado (ADR-014), que usa o mesmo adaptador de cliente.
  - `apps/web/`: superfície online nativa, com chat de agente, workspaces e ferramentas em páginas próprias dos painéis. A UI embutida do fork, enquanto existir, é transição e não conta como paridade.
  - `packages/agent-contracts/`: contrato versionado entre a plataforma e o adaptador (decisão 3).
- Nenhum pacote do upstream fica como dependência de runtime da plataforma. A plataforma nunca importa código de dentro de `upstream/`.
- Plataforma primeiro (emenda de 2026-12-10, CEO, por instrução de Julio): a plataforma é a superfície principal. Toda funcionalidade do app tem página nativa em `apps/web`, nos painéis (shadcn dashboard-01). O desktop é extensão da plataforma: adiciona só capacidades locais (arquivos, terminal, navegador e Computer Use locais) e usa as mesmas contas e o mesmo estado. A paridade é controlada pela matriz de M64 §16.
- Esclarecimento nativa × embutida (2026-12-11): a UI embutida do fork é transição, não destino, e não conta como paridade — uma linha da matriz de M64 §16 só está pronta com a página nativa em `apps/web`. "Mesmo estado" no desktop é estado lógico servido pela plataforma e pelo runtime via API e eventos (contas, conversas e dados de negócio lidos na hora), sem réplica local e sem desenho de sincronização: o desktop não mantém cópia própria do estado para reconciliar depois. O único armazenamento local admitido é o cache de sessão da decisão 6.

### 2. Camada de adaptação separada do upstream

Tudo que é de integração com o GestiaPH fica fora de `upstream/`, em `apps/agent-runtime/adapters/`:

- **Ponte de SSO**: troca o login local do fork pela identidade Better Auth (decisão 5).
- **Cliente da API GestiaPH**: chama `apps/api` com token do usuário e escopo do agente (decisão 6).
- **Ponte NATS**: publica e assina eventos da organização (decisão 4).
- **Embutimento de UI** (transição): expõe a interface do fork nos painéis web enquanto a página nativa equivalente não existe; não conta como paridade (decisão 1) e sai quando a página nativa entra.

Regras:
- O adaptador usa os pontos de extensão e os plugins que o fork já oferece, sempre que existirem. Não remenda o interior do fork.
- Onde não houver ponto de extensão, a necessidade vai para uma lista de pedidos ao upstream, com issue. Enquanto isso, o adaptador envolve a função, sem editar o arquivo do fork.
- O adaptador depende de `@gestiaph/agent-contracts`, não de módulos internos do fork.

### 3. Contrato versionado entre plataforma e adaptador

- `packages/agent-contracts` (`@gestiaph/agent-contracts`) define mensagens, ferramentas, identidade de agente, eventos e a forma de cada chamada de API. Tem versão semântica própria.
- A plataforma só importa esse pacote. Nunca importa código do fork nem do adaptador.
- Mudança de contrato é versão maior, com janela de compatibilidade combinada com a versão do runtime.

### 4. Barramento de agentes por organização

- Transporte: NATS JetStream, self-host (ADR-020).
- Uma conta NATS por organização. Subjects com prefixo `org.<organization_id>.agents.*`.
- Permissões de publicação e assinatura ficam no broker, emitidas pelo servidor. Um agente não assina subject de outra organização. Não há exceção.
- Agente de plataforma (L0) entra no barramento de uma organização só com vínculo de atribuição ativo: sessão de suporte ou contrato de operação, com prazo e registro. Sem vínculo, nenhum acesso. `[INTERPRETAÇÃO a confirmar]`: "mesma empresa" foi lido como vínculo explícito de operação, para manter a regra de sessão de suporte do M64.
- Detalhes de identidade, delegação e auditoria seguem M64 (§4 a §9).

### 5. Identidade: login único por Better Auth

- Better Auth é a única fonte de identidade humana. O login local com senha do fork não é usado como fonte de identidade. A função de login é mantida, mas a credencial vem do SSO do GestiaPH, via ponte de SSO.
- Cada agente tem credencial própria de curta duração, ligada a `agent_id`, `organization_id` e papel (M64 §6).
- A conta central do upstream (`apps/auth-api`, Cloudflare Workers, D1) não é usada. Não há conta OpenBot.

### 6. Dados: armazenamento próprio e isolado; integração por API

- O runtime não se conecta ao Postgres da plataforma, nem lê ou escreve suas tabelas.
- Mantém o próprio armazenamento, o mesmo que o fork usa hoje (SQLite e arquivos locais do upstream, ou o banco que o fork já usa, sem troca de tecnologia). Esse armazenamento roda em contêiner próprio, sem compartilhar banco, schema, usuário ou volume com a plataforma.
- Estado próprio do agente (conversas, memória, workspaces, histórico de ferramentas) fica no armazenamento do runtime, separado por `organization_id` e por usuário.
- Dado de negócio da organização (unidades, pagos, PQRS, cartera) não é copiado para o runtime. Quando o agente precisa dele, pede pela API, com o token do usuário e o escopo do agente.
- Registro de agentes (`AgentRegistration`), delegações e trilha de auditoria entre agentes ficam na plataforma, com RLS, porque são dado de governança da organização (M64 §5).
- Cache local no desktop, se existir, é cifrado, limitado à sessão e apagado ao sair. Não é réplica do estado nem base de sincronização: o estado lógico vive na plataforma e no runtime e é acessado via API e eventos (decisão 1). Exceção: o SQLite local do desktop, regido pela Emenda de 2026-12-13, não é cache de sessão; sua retenção ao sair é pendência dessa emenda.

### 7. Acesso ao host, rede e política

- Nenhuma função do fork é removida. Os modos de maior risco (`danger-full-access`, terminal livre, OAuth MCP de terceiros) continuam existindo, mas são controlados por política da organização. O padrão é desligado, e só o administrador do conjunto liga, com ação explícita e auditoria.
- Acesso a arquivos locais só por concessão explícita do usuário, por pasta.
- Computer Use segue ADR-023, executado no contêiner do runtime, com aprovação humana para ação sensível.
- Rede de saída: por padrão, limitada ao GestiaPH e aos provedores de modelo contratados. Ampliar exige política da organização.

### 8. Escopo funcional: paridade completa com o fork

- Paridade: todo o conjunto de funções que o fork tem hoje é mantido, incluindo marketplace, conectores (Slack, Discord, Telegram), remote desktop e os demais módulos do upstream. Nada é cortado por decisão de arquitetura.
- O que muda é a forma de integração, não o conjunto de funções: identidade, dados de negócio e eventos passam pelos canais das decisões 4 a 6. Funções que gravam em armazenamento local continuam gravando no armazenamento próprio do runtime.
- Itens que dependem de licença ou de terceiros (ex.: conectores, marketplace) entram na mesma ordem de entrega, com a política da decisão 7 aplicada.

### 9. Implantação independente e atualização sem afetar a plataforma

- `apps/agent-runtime` é um contêiner próprio, com release e versão fixada. A plataforma fala com ele só por API e eventos. Pode ser atualizado ou revertido sem tocar `apps/api` nem `apps/web`.
- Versão do upstream fixada por commit em arquivo de versão do runtime. Trocar a versão é mudança de pin, não edição de código.
- Runbook de atualização, em três etapas:
  1. `sync`: atualizar `upstream/` para o novo commit do fork.
  2. Testes de contrato: suíte de contrato que roda contra a versão fixada do fork, na CI. Se falhar, a atualização não entra.
  3. Subir o pin: só depois de (1) e (2) passarem, com canário e plano de reversão.
- Teste de contrato roda na CI a cada mudança do pin e a cada mudança em `packages/agent-contracts`.

### 10. Runtime separado, não microsserviço da API

- `apps/agent-runtime` é um serviço separado de `apps/api`. Motivos: stack diferente (Electron e SolidJS no fork, Elysia e Drizzle na API), necessidade de sandbox por usuário (ADR-021) e escala independente.
- Deploy no compose local e na infra OrbStack, como serviço próprio. Um contêiner por usuário ativo, conforme ADR-021.

## Alterações em ADR-021

- Item 1 (repositório separado): substituído por código do fork vendorizado em `upstream/` com `subtree` (decisão 1).
- Item 2 (imagem própria a partir de `gestiaph-openbot`): substituído por build de `apps/agent-runtime` no monorepo, com pin de versão (decisão 9).
- Item 5 (autenticação GestiaPH): mantido e reforçado (decisão 5).
- Item 6 (escopo): paridade completa com o fork (decisão 8). Computer Use segue ADR-023. A exclusão de marketplace, conectores e remote desktop fica revogada.

## Emenda de 2026-12-13: armazenamento local do desktop

Decisão do dono do produto, registrada em 2026-12-13. Esta emenda supera, no que trata do app desktop:

- o esclarecimento de 2026-12-11 da decisão 1, na parte que diz que o desktop não mantém cópia própria do estado e que o único armazenamento local admitido é o cache de sessão;
- a regra da decisão 6 de cache local "limitado à sessão e apagado ao sair", que não vale para o armazenamento descrito abaixo;
- no que toca ao desktop, a regra "Estado próprio do agente … fica no armazenamento do runtime" (seção de estado do agente). Até a pendência de relação abaixo ser decidida, para o desktop vale a regra 1 desta emenda; para o runtime, a regra anterior segue.

Regras:

1. O app desktop é o fork OpenBot rebrandado como GestiaPH. Mantém o SQLite original do fork, em disco local, para o estado dos agentes.
2. O SQLite local é segregado por `organization_id` e por usuário: cada par organização e usuário tem a sua base. O app não abre base de outra organização ou de outro usuário e não lê dado de uma para outra.
3. Dados da plataforma PH (contas, conversas e dados de negócio de tenant) entram no desktop só por API autenticada, lidos na hora com o token do usuário e o escopo da organização. Nenhuma cópia de dado PH de tenant é gravada no SQLite local.
4. Continua valendo: o runtime não se conecta ao Postgres da plataforma (decisão 6).
5. Esta emenda não cria sincronização entre o SQLite local e a plataforma. Qualquer desenho de sincronização exige nova emenda.

Relação com outras decisões:

- ADR-032 §1 (fronteira de dados) propõe uma instância de banco por organização para o runtime, no servidor. A base do desktop é outra coisa: uma por par organização e usuário, em disco local. As duas coexistem; nenhuma substitui a outra, e a instância do runtime não é copiada para o desktop.
- ADR-036 (modelo de confiança e parâmetros de tenant): o SQLite local fica fora do RLS da plataforma. O isolamento por organização e usuário dele é responsabilidade do app, não do banco da plataforma.

Pendências que esta emenda não decide, para o dono do produto e para a spec do desktop:

- cifragem em repouso do SQLite local (a decisão 6 exigia cifragem do cache);
- retenção e apagamento do SQLite local ao sair, ao trocar de organização e ao remover a conta;
- relação entre o SQLite local e o estado do runtime, inclusive se runtime e desktop leem a mesma base.

Consequência: o desktop passa a ter três armazenamentos (runtime, plataforma e SQLite local). A matriz de paridade de M64 §16 segue a decisão 1: uma linha só está pronta com página nativa em `apps/web`.

## Consequências

- O monorepo passa a conter código de terceiros com licença restritiva. Isso precisa de registro no `NOTICE` do repositório e de decisão jurídica antes de qualquer distribuição comercial. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- Paridade total com o fork exige manter os modos de maior risco como política configurável, e não como remoção. Isso aumenta a superfície de controle que precisa de teste (M64 §13).
- Três armazenamentos: o do runtime, o da plataforma e o SQLite local do desktop (Emenda de 2026-12-13). Sincronização entre runtime e plataforma só por API e eventos, nunca por acesso direto. O SQLite local não é sincronizado com nenhum dos dois.
- Atualizações do fork custam uma rodada de testes de contrato. Em troca, a plataforma não é afetada por mudanças do upstream sem passar pela CI.
- M64 passa a ser o contrato de barramento e identidade deste runtime.

## Fora de escopo deste ADR

- Escolha entre Electron e Tauri para `apps/desktop` (ADR-014 aceita as duas; decidir na spec do desktop).
- Acordo de licença com o titular do upstream.
