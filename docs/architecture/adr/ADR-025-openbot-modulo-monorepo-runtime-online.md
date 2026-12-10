---
title: ADR-025 — Fork do OpenBot absorvido ao monorepo como módulo; runtime de agente online e cliente local integrado
status: accepted
decision_date: 2026-12-10
decided_by: coordenador (CEO delegado), por instrução de Julio Cezar
amends: ADR-021 (itens 1, 2, 5 e 6); ADR-014 (exclusão do OpenBot no produto); ADR-015 (plugin segue válido para clientes externos)
depends_on: ADR-001 (RLS), ADR-013 (Agent OS), ADR-016 (MCP/A2A), ADR-020 (NATS/JetStream), ADR-023 (Computer Use)
locale: pt-BR
---

# ADR-025: Fork do OpenBot absorvido ao monorepo como módulo; runtime de agente online e cliente local integrado

## Contexto

- ADR-021 decidiu um fork do OpenBot em repositório separado (`gestiaph-openbot`), publicado como imagem de contêiner própria, com o monorepo fora do código do upstream.
- Julio Cezar definiu a direção: o fork deve ser absorvido pelo GestiaPH como módulo, de forma completa. Tudo o que funciona no app deve estar na plataforma, funcionando online. O app é um cliente integrado e local.
- Julio também definiu que agentes da plataforma e agentes do app se comunicam porque fazem parte da mesma organização (administradora ou copropiedad). A organização é a fronteira de comunicação. Nunca há comunicação entre organizações.
- Leitura do fork local (2026-12-10, só leitura): branch `gestiaph-rebrand` com trabalho não commitado. O import exige cuidado para não perder esse trabalho. Ver plano de importação em M64 e no PR de documentação.
- A licença do upstream (PolyForm Noncommercial 1.0.0) é registrada como risco. Por decisão do coordenador, não bloqueia esta decisão de arquitetura. Uso comercial continua condicionado a licença do titular ou a substituição do código. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.

## Decisão

### 1. Absorção ao monorepo

- O código do fork entra no monorepo como módulo do GestiaPH, com histórico preservado quando possível. Sem repositório separado em produção.
- Estrutura proposta:
  - `apps/agent-runtime/`: serviço de execução de agentes (base do fork, reescrito nas partes de auth, dados e acesso ao host).
  - `apps/desktop/`: cliente local integrado (ADR-014).
  - `apps/web/`: superfície online completa, com chat de agente, workspaces e ferramentas.
  - `packages/agent-contracts/`: contratos compartilhados (Zod) de mensagens, ferramentas e identidade de agente.
- Nenhum pacote do upstream fica como dependência de runtime. Dependências são reavaliadas uma a uma.

### 2. Tudo online, cliente local integrado

- Qualquer capacidade do app também funciona na plataforma online, pelo mesmo runtime.
- O desktop é cliente: renderiza a interface local, usa o disco e o navegador local somente com concessão explícita do usuário, e sincroniza estado com o runtime.
- Dado de negócio nunca é a fonte de verdade no desktop (ADR-001).

### 3. Runtime separado, não microsserviço da API

- `apps/agent-runtime` é um serviço separado de `apps/api`. Motivos: stack diferente (Electron e SolidJS no fork, Elysia e Drizzle na API), necessidade de sandbox por usuário (ADR-021) e escala independente.
- Deploy no compose local e na infra OrbStack, como serviço próprio. Um contêiner por usuário ativo, conforme ADR-021.
- O runtime não acessa Postgres diretamente. Dado de negócio passa por `apps/api`, com RLS e `X-Coproperty-Id` (ADR-001).

### 4. Barramento de agentes por organização

- Transporte: NATS JetStream, self-host (ADR-020).
- Uma conta NATS por organização. Subjects com prefixo `org.<organization_id>.agents.*`.
- Permissões de publicação e assinatura ficam no broker, emitidas pelo servidor. Um agente não assina subject de outra organização. Não há exceção.
- Agente de plataforma (L0) entra no barramento de uma organização só com vínculo de atribuição ativo: sessão de suporte ou contrato de operação, com prazo e registro. Sem vínculo, nenhum acesso. `[INTERPRETAÇÃO a confirmar]`: "mesma empresa" foi lido como vínculo explícito de operação, para manter a regra de sessão de suporte do M64.
- Detalhes de identidade, delegação e auditoria seguem M64 (§4 a §9).

### 5. Identidade e autenticação

- Better Auth é a única fonte de identidade humana. O login local com senha do upstream é removido.
- Cada agente tem credencial própria de curta duração, ligada a `agent_id`, `organization_id` e papel (M64 §6).
- A conta central do upstream (`apps/auth-api`, Cloudflare Workers, D1) não é usada. Não há conta OpenBot.

### 6. Dados

- O SQLite local do upstream não guarda dado de organização. Estado de agente vive no servidor, com RLS.
- Cache local, se existir, é cifrado, limitado à sessão e apagado ao sair.

### 7. Acesso ao host e rede

- `danger-full-access` é desligado no runtime e no desktop.
- Acesso a arquivos locais só por concessão explícita do usuário, por pasta.
- Computer Use segue ADR-023, executado no contêiner do runtime, com aprovação humana para ação sensível.
- Terminal livre e OAuth MCP de terceiros ficam desligados por padrão. Rede de saída limitada ao GestiaPH e a provedores de modelo contratados.

### 8. Escopo funcional

- Entra: chat de agente, workspaces, ferramentas tipadas, Computer Use (ADR-023), cliente desktop.
- Continua fora: marketplace do upstream, conectores Slack, Discord e Telegram do upstream, remote desktop do upstream (ADR-021 item 6 mantido para esses itens).

### 9. Alterações em ADR-021

- Item 1 (repositório separado): substituído por absorção ao monorepo (decisão 1).
- Item 2 (imagem própria a partir de `gestiaph-openbot`): substituído por build de `apps/agent-runtime` no monorepo.
- Item 5 (autenticação GestiaPH): mantido e reforçado (decisão 5).
- Item 6 (escopo): Computer Use mantido via ADR-023. Demais itens mantidos.

## Consequências

- O monorepo passa a conter código de terceiros com licença restritiva. Isso precisa de registro no `NOTICE` do repositório e de decisão jurídica antes de qualquer distribuição comercial. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- O import do fork local (trabalho não commitado) deve ser feito com backup prévio e sem reset do diretório de origem.
- M64 passa a ser o contrato de barramento e identidade deste runtime.

## Fora de escopo deste ADR

- Escolha entre Electron e Tauri para `apps/desktop` (ADR-014 aceita as duas; decidir na spec do desktop).
- Acordo de licença com o titular do upstream.
