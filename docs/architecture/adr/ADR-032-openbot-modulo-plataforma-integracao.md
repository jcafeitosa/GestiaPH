---
title: ADR-032 — OpenBot como módulo da plataforma (M64): fronteira de dados, SSO, eventos, UI e fatias
status: accepted
decision_date: 2026-12-10
decided_by: CEO (decidido 2026-12-10), executado por System Designer GestiaPH per regra Julio 16/12. Crítico reavalia em PR. Revogável por Julio.
locale: pt-BR
---

# ADR-032: OpenBot como módulo da plataforma (M64)

## Contexto

Julio decidiu (2026-12-10) que o fork do OpenBot entra no monorepo como módulo da plataforma (`apps/agent-runtime` e `apps/desktop`), como serviço separado. Tudo também roda online na plataforma web e o desktop é cliente local integrado. O fork tem banco próprio isolado e integra-se só por API, SSO, eventos e UI embutida. Agentes se comunicam apenas dentro da mesma organização (administradora ou copropiedad). Licenças não entram neste ADR por decisão de Julio, que tem as autorizações necessárias.

Este ADR complementa o ADR-026 (runtime do fork e paridade, PRs #113 e #120) e fecha cinco pontos do debate do time. As opções e os riscos vêm de dois revisores (system designer e crítico) lendo o repositório; nenhum viu o código do fork.

## Pontos fechados (proposta)

### 1. Fronteira de dados
- **Opções:** (a) fork lê o banco da plataforma; (b) réplica de leitura; (c) só API e MCP públicos de `apps/api`.
- **Proposta:** (c). O fork só chama a API pública e o MCP. O banco do fork guarda só estado de agente: uma instância de banco por organização, e `org_id` mantido em toda tabela como defesa em profundidade (as duas coisas não se contradizem: a instância isola, o `org_id` protege contra erro de roteamento). Cache de dado PH é efêmero, com TTL. O banco do fork fica fora do RLS e da retenção da plataforma, então precisa de política própria de retenção e de direitos do titular. A Emenda de 2026-12-13 do ADR-026 mantém esta fronteira e admite o SQLite local segregado do desktop, sem cópia de dado PH de tenant.

### 2. SSO com Better Auth
- **Opções:** cookie compartilhado; token exchange; OIDC completo.
- **Proposta:** Better Auth como provedor OIDC com PKCE e token exchange (RFC 8693). JWT curto com `org_id`, `org_type`, `roles`, `coproperty_ids` e `act` (quem o agente representa). JWKS validado localmente no fork. Sem cookie compartilhado (coerente com o ADR-029). O agente tem **identidade própria**, separada da pessoa que ele representa.
- **Pré-requisito:** "organização" não é conceito da plataforma hoje (ADR-025:23 não adotou o plugin `organization`). Mapear organização para `management_company_id` e `coproperty_id`.

### 3. Eventos via NATS por organização
- **Opções:** subject único com filtro; account por contexto; account por organização.
- **Proposta:** uma account NATS por organização, sem import/export entre accounts. Subjects `gph.<org_id>.<contexto>.<agregado>.<fato>.v<n>` e `gph.<org_id>.agent.>`. Envelope do ADR-020 (outbox, `Nats-Msg-Id`, `processed_event`, DLQ por organização). O produtor é o relay do outbox sobre `event_store` (ADR-024), em construção pela frente F4.
- **Pré-requisito:** o ADR-020 §12 isola por RLS com `coproperty_id` no envelope, o que não vale para um banco que não é da plataforma. O tenancy NATS (account por organização) precisa emendar o ADR-020 e a linha 57 aberta. NATS ainda não existe no código nem no `compose.yaml`.

### 4. UI embutida no dashboard-01
- **Opções:** module federation; rotas proxied; iframe sandboxed.
- **Proposta:** iframe sandboxed em subdomínio dedicado (`agents.gestiaph.co`), com `postMessage` tipado e `frame-src`/`frame-ancestors` ajustados. Module federation e proxy quebram o isolamento de origem.

### 5. Ordem das fatias
S0 ADRs e emendas, S1b plataforma de execução, cofre de segredos e staging (SRE), S1 runtime em contêiner, S2 SSO, S3 API pública para o fork, fatia vertical somente leitura, S4 NATS (só depois da S1b), S5 eventos, S6 iframe, S7 desktop, S8 hardening e jurídico. Caminho crítico: S0 → S1b → S1 → S2 → S3 → leitura → S5.

### 6. Estratégia de testes
Matriz cross-org bloqueante em CI (API, NATS e banco do fork); testes de contrato com Zod para cada evento e rota; E2E com Playwright (iframe, OIDC, desktop); verificação de segredos na imagem.

## Ajustes aprovados pelo CEO e pareceres (2026-12-10)

**CEO (a partir do SRE):**
- A instância por organização é sob demanda, com hibernação, limites por instância e teto de custo de LLM por organização.
- A S1b (plataforma de execução, cofre de segredos e staging) fica antes da S1, sob responsabilidade do SRE. O orquestrador é decidido pelo SRE em ADR próprio, que fecha também o ADR-029.

**SRE:** runtime não divide host nem rede com API e banco; ciclo de vida do volume (criptografia por organização, backup e restore, exclusão por Ley 1581, nunca apagar sem aprovação); NATS por account exige modo operator/JWT com resolver completo, provisionamento automatizado, custódia de chaves, limites por account, cluster de 3 nós, backup de JetStream e host no ADR-029. O agent-runtime entra no pipeline de publicação do PR #213.

**CPO:** (1) matriz de paridade (funcionalidade do fork, equivalente, teste) como gate da S1 e da S7; (2) jornadas por ator com critério de aceite, login único sem segunda tela no iframe ou no desktop, tema e español no iframe; o agente da administradora lê de forma agregada entre copropiedades e age sempre dentro de uma copropiedad; (3) uma fatia vertical somente leitura entre S3 e S5, e o núcleo de R5 e R6 antes de qualquer escrita por agente (agentes somente leitura até lá); (4) plano comercial e teto de custo de LLM por organização antes da S6; (5) o ID M64 colide com o "M64" citado na spec do M65, fixar no catálogo; (6) emendas da S0 registradas como [DECIDIDO-CEO 2026-12-10, revogável].

**CISO:** (1) definir "organização" (administradora versus copropiedad) antes da S2, e a API com RLS impõe o escopo, nunca o fork; (2) token OIDC curto (5 a 10 min), PKCE, `aud` restrito, sem refresh para o agente, downscoping, claims `act` e `mandate_id`, kill switch; (3) o relay do outbox não tem credencial global, usa uma por account; (4) iframe com cookies host-only, sandbox mínimo, `frame-ancestors` e `frame-src` exatos, `postMessage` com origem checada e sem token; (5) Computer Use desligado por construção, com asserção no boot e teste de CI, contêiner sem privilégios e egress por allowlist. Gate G-OPENBOT-SEC por fatia (S1, S2, S4/S5, S6, S8). Sem bloqueio para S0 e S1 além de C18, C19, C21 e C4.

## Riscos que bloqueiam a execução (do crítico)

| # | Risco | Ação antes da S1 |
| --- | --- | --- |
| R2 | Isolamento do NATS ainda sem modelo aprovado | Account por organização (ponto 3) |
| R3 | Memória, `/data`, perfil de navegador e keyring no mesmo contêiner e volume | Uma instância (contêiner e volume) por organização; quem impõe "só fala na mesma organização" é a account NATS e o `org_id` do token |
| R4 | Sandbox: acesso total ao host e Computer Use exigem seccomp relaxado; G-CU-SEC e G-CU-LEGAL abertos | Threat model, política de egress e defesa a prompt injection antes de ligar Computer Use. Ficar desligado até fechar os gates |
| R5 | Agente "como humano": falta `ApprovalRequest`, `AgentMandate` e kill switch; M42 e M53 são só spec | Identidade do agente separada, lista fechada de ações irreversíveis que exigem aprovação humana, e trilha de auditoria escrita pela plataforma, não pelo fork |
| R6 | PII e Ley 1581 no banco do fork, com base legal e retenção `[PENDENTE-ASESOR]` | Marcar `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` com fonte oficial; transferência ao provedor de LLM só com DPA |

P1 a registrar: segredos do keyring em arquivo, acoplamento de conta OpenBot em `src/main`, custo de LLM sem teto, upgrade de 2.665 arquivos sem pipeline, ganho versus GAOS mais plugin.

## Emendas necessárias (S0)

O desenho contradiz documentos aceitos: ADR-021 (decisões 1 e 4, repositório separado), ADR-015 §2 e a nota de M42 ("não entra"). Cada um precisa de emenda explícita. M64 e ADR-026 ainda não estão na `main`.

## Consequências

- Boa: isolamento forte entre organizações, banco do fork fora do alcance do RLS da plataforma sem expô-lo, upgrade do fork desacoplado.
- Custo: serviço novo (NATS, OIDC, contêiner por organização), mais superfície a operar, e emendas a quatro documentos.
- Decisões aprovadas pelo CEO em 2026-12-10: uma instância e volume por organização; Computer Use desligado até os gates G-CU-SEC e G-CU-LEGAL; emendas a ADR-021, ADR-015, ADR-020 e M42 na fatia S0.
