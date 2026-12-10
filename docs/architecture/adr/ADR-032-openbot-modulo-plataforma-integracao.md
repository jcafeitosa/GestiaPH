---
title: ADR-032 — OpenBot como módulo da plataforma (M64): fronteira de dados, SSO, eventos, UI e fatias
status: proposed
decision_date: 2026-12-10
decided_by: CTO (proposta), para aprovação do CEO. Revogável por Julio.
locale: pt-BR
---

# ADR-032: OpenBot como módulo da plataforma (M64)

## Contexto

Julio decidiu (2026-12-10) que o fork do OpenBot entra no monorepo como módulo da plataforma (`apps/agent-runtime` e `apps/desktop`), como serviço separado. Tudo também roda online na plataforma web e o desktop é cliente local integrado. O fork tem banco próprio isolado e integra-se só por API, SSO, eventos e UI embutida. Agentes se comunicam apenas dentro da mesma organização (administradora ou copropiedad). A licença PolyForm está registrada como risco e não é bloqueio por decisão de Julio.

Este ADR complementa o ADR-026 (runtime do fork e paridade, PRs #113 e #120) e fecha cinco pontos do debate do time. As opções e os riscos vêm de dois revisores (system designer e crítico) lendo o repositório; nenhum viu o código do fork.

## Pontos fechados (proposta)

### 1. Fronteira de dados
- **Opções:** (a) fork lê o banco da plataforma; (b) réplica de leitura; (c) só API e MCP públicos de `apps/api`.
- **Proposta:** (c). O fork só chama a API pública e o MCP. O banco do fork guarda só estado de agente, com `org_id` em toda tabela. Cache de dado PH é efêmero, com TTL. O banco do fork fica fora do RLS e da retenção da plataforma, então precisa de política própria de retenção e de direitos do titular.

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
S0 ADRs e emendas, S1 runtime em contêiner, S2 SSO, S3 API pública para o fork, S4 NATS (em paralelo a S3), S5 eventos, S6 iframe, S7 desktop, S8 hardening e jurídico. Caminho crítico: S0 → S1 → S2 → S3 → S5.

### 6. Estratégia de testes
Matriz cross-org bloqueante em CI (API, NATS e banco do fork); testes de contrato com Zod para cada evento e rota; E2E com Playwright (iframe, OIDC, desktop); verificação de licenças e de segredos na imagem.

## Riscos que bloqueiam a execução (do crítico)

| # | Risco | Ação antes da S1 |
| --- | --- | --- |
| R1 | PolyForm Noncommercial pode proibir SaaS comercial; há GPL/AGPL no mesmo conjunto, e AGPL com UI embutida pode obrigar a abrir o código | Julio mandou não tratar como bloqueio. Registrar como risco aceito, com data de revisão, e isolar o fork atrás do iframe e da API para limitar a contaminação |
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
- Decisão a confirmar com o CEO antes da execução: aceitar o isolamento por instância e a conta NATS por organização como padrão, e manter Computer Use desligado até os gates.
