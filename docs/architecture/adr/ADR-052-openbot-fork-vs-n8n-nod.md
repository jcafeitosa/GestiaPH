---
title: ADR-052 — Manter o fork OpenBot ou trocar para n8n-io/nod como base do runtime de agentes (M64)
status: proposed
decision_date: 2026-12-11
decided_by: CTO (proposta), para aceite do CEO. Revogável por Julio.
locale: pt-BR
---

# ADR-052: Fork OpenBot ou n8n-io/nod como base do runtime de agentes (M64)

## Contexto

Julio perguntou (2026-12-11) se o GestiaPH deve continuar com o fork do OpenBot ou trocar para o projeto `n8n-io/nod`. O link recebido estava cortado (`https://github.com/n8n-io/nod...`). O repositório da organização `n8n-io` com esse nome é **`n8n-io/nod`**, descrito por si mesmo como "Open source personal agent with its own computer. It chases invoices, preps your calls and cancels trials on real websites, and asks before it acts. Runs on your machine with the model you choose. By n8n." Não há outro candidato com esse nome na organização (`n8n-io/n8n-nodes-starter` e os nodes comunitários não são alternativas).

Estado atual do GestiaPH:

- O fork OpenBot (`nightly-labs/openbot`, licença PolyForm Noncommercial 1.0.0, v0.87.0) está absorvido no monorepo em `apps/agent-runtime/upstream/` no ramo `feat/agent-runtime-upstream`. Os PRs #116, #120, #124 e #135 ainda estão abertos.
- ADR-021 (fork como servidor em contêiner), ADR-026 (runtime e paridade) e ADR-032 (módulo da plataforma: fronteira de dados, SSO, NATS por organização, iframe, fatias S0–S8) definem o caminho. O M64 (`docs/specs/modulos/M64-barramento-agentes.md`) exige que agentes operem o sistema como humanos, sem comunicação entre organizações.
- O fork tem banco próprio (SQLite, por organização), integra-se só por API, SSO e eventos, e não lê o banco da plataforma.

Fontes desta análise:

- `n8n-io/nod`: metadados da API do GitHub consultados em 2026-12-11 (7.385 estrelas, último push em 2026-12-11 14:28Z) e README público, lido via WebFetch. **Limitação:** a sessão não tem acesso ao repositório `n8n-io/nod` (HTTP 403, escopo restrito a `jcafeitosa/GestiaPH`). A análise de código do `nod` não foi feita. O WebFetch devolveu uma cópia em cache de novembro com "2.5k stars", número que não bate com a API. Os fatos sobre a arquitetura vêm do README, não do código.
- Fork OpenBot: `apps/agent-runtime/upstream/README.md`, `UPSTREAM.md` e `package.json` no ramo `feat/agent-runtime-upstream`, e os ADRs 021, 026 e 032.

## Comparação

| Critério | Fork OpenBot (atual) | n8n-io/nod |
| --- | --- | --- |
| **Aderência ao M64** | Runtime completo para vários agentes, browser embutido, mensagens entre agentes, transferências de arquivo e canal compartilhado. Mas o padrão é `danger-full-access` e `approvalPolicy: never` (README upstream). Falta de nossa parte: `ApprovalRequest`, `AgentMandate`, kill switch e identidade própria do agente (R5 do ADR-032). | Aprovação antes de ação fora das regras do usuário, política aplicada no servidor e não no prompt, conteúdo de apps e da web tratado como dado não confiável, cofre de segredos (Vault) e workspace isolado. Esse modelo de aprovação está mais perto do R5. Não há conceito de organização, equipe nem agente de plataforma. Agentes entre si não aparecem como API documentada. |
| **Isolamento multi-tenant** | Feito no desenho: uma instância e um volume por organização, `org_id` em toda tabela, account NATS por organização (ADR-032). | Pensado para uma pessoa por máquina. Memória, arquivos e logins ficam no computador do usuário. Gestão hospedada (managed hosting) está só no roadmap. Para PH seria preciso reescrever o modelo de dados e de identidade. |
| **Segurança** | Pendências já registradas: default perigoso, segredos do keyring em arquivo, custo de LLM sem teto, Computer Use com seccomp relaxado (gates G-CU-SEC e G-CU-LEGAL abertos). | Desenho melhor (política no servidor, Vault, dado externo não confiável). Porém, por padrão, as conexões de apps passam por um serviço de conexão hospedado pela n8n, e o compartilhamento de uso com a n8n vem ligado para usuários novos. Isso é um fluxo de dados pessoais de PH para terceiros e precisa ser desligado e substituído antes de qualquer uso. |
| **Stack Bun/TS** | TypeScript, Bun e Electron. Banco SQLite por organização. | TypeScript em Node.js 24, Fastify, React, PostgreSQL e Docker. Postgres combina com a plataforma, mas Node 24 não é Bun. |
| **Maturidade e manutenção** | Release quase diária, mas o fork é de uma organização pequena e com default voltado a power users. | 7,4 mil estrelas, empresa por trás (n8n GmbH), push no dia da análise. O próprio README diz "research preview". Windows e Linux ainda em preview. Os benchmarks são de contas e sites simulados e não foram verificados. |
| **Custo de migração** | Baixo agora: 4 PRs abertos, ADR-021/026/032 aceitos ou propostos, S0 em curso. | Alto: descartar o snapshot, refazer ADR-021/026/032 e o desenho da S1, e reconciliar o M64 com um produto de uso pessoal. |
| **Esforço já investido** | Alto: monorepo absorvido, contratos de agentes importados (#116), ADR-026 com paridade, spec M64. | Nenhum no GestiaPH. |
| **Dependência externa** | nightly-labs (PolyForm). Risco já registrado; Julio mandou ignorar a licença como bloqueio. | n8n GmbH (Apache-2.0). Dependência equivalente em tamanho, mas com telemetria e serviço hospedado por padrão. |

## Decisão proposta

**Manter o fork OpenBot como base do runtime (ADR-021, ADR-026 e ADR-032).** Não trocar para `n8n-io/nod` agora.

Razões principais:

1. A troca descartaria o trabalho já feito e reabriria as decisões de isolamento por organização, que são o requisito central do produto.
2. O `nod` é um agente pessoal. Escalá-lo para PH exigiria reescrever identidade, dados e a fronteira de organização, que é justamente o que o M64 precisa.
3. O que o `nod` faz melhor (política de aprovação no servidor, dado externo não confiável, Vault) é um requisito que devemos implantar no fork de qualquer forma (R4 e R5 do ADR-032).

Ações que decorrem desta proposta:

- Tratar como bloqueio da S1 a aprovação no servidor e o kill switch, com um padrão de `approvalPolicy` por organização. O padrão `never` do upstream não pode chegar à produção.
- Usar o modelo de política e de Vault do `nod` como referência de desenho no ADR de aprovação do M64 (sem copiar código sem revisão do CISO e do jurídico).
- Se o CEO quiser avaliar o `nod` em código, abrir um pedido de acesso ao repositório pelo canal próprio. Esta análise não a substitui.

## Condições para revisar esta decisão

- Os gates da S1 (matriz de paridade, aprovação no servidor, kill switch e isolamento por organização) não fecharem até o fim da S2, ou o fork exigir reescrita maior que a do próprio `nod`.
- A n8n publicar API multi-tenant, gestão hospedada com isolamento por organização e contrato de agentes entre si.

## Consequências

- Boa: nenhum retrabalho nos PRs #116, #120, #124 e #135; o caminho S0 → S1b → S1 segue como está em ADR-032.
- Custo: é preciso fechar o default perigoso do fork e construir a aprovação no servidor, que já estavam no escopo.
- Risco registrado: o fork continua dependente de upstream com licença não comercial. A revisão jurídica segue pendente, como em ADR-032.
- Limitação: a conclusão depende do README do `nod`, não do código. Se o acesso ao código for liberado, esta ADR deve ser revisada.
