# M42 Agent OS plataforma (GAOS): spec técnica
Status: `spec-only`. Evidência: não há fila, worker, `AiRun`, `ToolCall`, `ApprovalRequest` nem kill switch em código (`grep -rln "AiRun\|ai_run\|bullmq\|redis" apps/api/src packages/contracts/src apps/api/db` vazio). Existem apenas rotas MCP e de tool do canal OpenBot/M19 (ver "Estado real"), que não são GAOS.

Gates:
- G-AGENT-OS: `abierto` (`docs/programa/critico-consolidado.md:36`; l.90 em tabela posterior). Bloqueia GAOS G1–G2 antes da IA do M40. Exige cola com auditoria `AiRun`, tools com RLS, sem shell para cliente e limites por plano.
- G-IA: `en progreso` (l.35, l.138) ou `abierto` (l.90). Bloqueia GA IA-02+. Exige grounding, human-in-the-loop e ADR de provedor.

Fontes:
- [agent OS plataforma](../../product/modulo-agent-os-plataforma.md) (front-matter: `status: accepted`, `adr: ADR-013`)
- [ADR-013 runtime GAOS](../../architecture/adr/ADR-013-agent-os-platform-runtime.md)
- [ADR-014 sem Orca/OpenBot](../../architecture/adr/ADR-014-runtime-nativo-sem-orca-openbot.md)
- [ADR-019 operação por agentes humanos residuais](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md)
- [debate CTO agent OS](../../programa/debates/debate-cto-agent-os-plataforma.md)
- [catálogo de módulos](../../programa/catalogo-modulos.md) (M42: l.78, E5, P1)

Caminhos de código relativos à raiz do repo.

## Escopo
Entra: camada em nuvem que orquestra trabalho de IA e automação assistida por cliente (administradora, conjunto, L0). Cola de tarefas, agentes com mandato, tools acotados, escalonamento humano, kill switch e trilha append-only.

Não entra: substituir `apps/api`; contabilidade ou DIAN; shell do residente; runtimes de terceiros (Orca, OpenBot como runtime); Codex ou Claude Code no cliente.

Público: P-ADM, P-COP e P-PLT (L0). Shell: DB-A e DB-B (uso), dashboard L0 (métricas `AiRun`, custo, abuso).

Nome de produto (es-CO): "Centro de agentes GestiaPH". Não expor "GAOS".

Ponto de atenção: `integrations/openbot` e `/v1/agents/mcp` existem como canal de integração (ADR-015), não como GAOS. Não contam como evidência de M42.

## Atores e permissões
- Agente: opera dentro de mandato (tenant, `coproperty_id`, módulos, tools, limite de valor) (ADR-019).
- Humano responsável: recebe `ApprovalRequest` com dono e prazo (planejado).
- Kill switch: por módulo e por tenant (planejado).
- RBAC real: não implementado para agentes. Tools existentes usam `requireTenantContext` (`apps/api/src/integrations/agents/handlers.ts:105-125`).

## Capacidades
1. AOS-01: ver cola "Mis tareas de IA" do usuário (G1).
2. AOS-02: pausar ou cancelar trabalho em curso; após cancelar, nenhum novo ToolCall é executado (G1).
3. AOS-03: assistente de consulta (PQRS, cartera, visitas) só leitura, sem confirmação (G2).
4. AOS-04: rascunho de PQRS ou comunicação; aplicar só após botão "Confirmar" (G2).
5. AOS-05: vários trabalhos em paralelo por portafolio, limite por plano (G3).
6. AOS-06: mesmo estado na web e no escritório (G4, depende de M40).
7. AOS-07: plantillas por departamento (RH, jurídico, finanzas) com tools acotados (G5).
8. Todo run gera `AiRun` e cada chamada gera `ToolCall`, append-only (ADR-019).
9. Escalonamento por valor ou risco acima de umbral gera `ApprovalRequest`; nunca decisão silenciosa.
10. Ações HUMAN_ONLY (firma legal, dictamen, traspaso, certificação DIAN, decisão de preço) não são executadas por agente.

## Modelo de dados
Sem tabela de GAOS em `apps/api/src/db/schema.ts`. Proposta (não implementada): `AiRun` (tenant, agente, status, custo), `ToolCall` (run, tool, entrada, saída, append-only), `ApprovalRequest` (dono, prazo, decisão), `AgentMandate` (tenant, módulos, tools, limite de valor). RLS por `coproperty_id` ou `management_company_id`.

## API e contratos
Existente (canal de integração, não GAOS):
- `POST|GET /v1/agents/mcp` (`apps/api/src/app.ts:200-201`), servidor `gestiaph-mcp` (`apps/api/src/integrations/agents/constants.ts:14`).
- `POST /v1/agents/tool/:toolId` (`app.ts:205`).
- `POST /v1/agents/oauth/authorize|token|register` (`app.ts:202-204`) respondem `handleOAuthNotReady` (OAuth não pronto).
- Tools permitidos (`apps/api/src/integrations/openbot/tools.ts:73-79`): `gestiaph_list_coproperties`, `gestiaph_list_pqrs_open`, `gestiaph_portfolio_summary`, `gestiaph_draft_pqrs_reply`, `gestiaph_open_portal_pin`. Coincidem em parte com os tools do doc (`list_pqrs_open`, `draft_pqrs_reply`); sem `portfolio_delinquency_summary`, `create_communication_draft`, `trigger_niif_pack`.

Não implementado: rotas de cola de tarefas, pausa, cancelamento, kill switch, `ApprovalRequest`.

Contratos em `packages/contracts/src/`: nenhum para agentes.

## Integrações e eventos
- M5 (PQRS), M8 (cartera), M6 (comunicações), M4 e M32 (NIIF), M19 (assistente), M33, M38, M40 e INT-WA (`modulo-agent-os-plataforma.md`, front-matter).
- Redis e worker de fila: previstos em ADR-013; não existem no repo.
- Eventos: nenhum definido.

## Estado real no repo (evidência)
- Existe: `apps/api/src/integrations/agents/` (MCP, handlers, OAuth não pronto), `apps/api/src/integrations/openbot/tools.ts`.
- Não existe: fila, worker, Redis, tabelas `AiRun`/`ToolCall`/`ApprovalRequest`, kill switch, painel de agente, rotas GAOS.
- Teste existente: `apps/api/src/integrations/agents/mcp-http.test.ts` cobre o canal MCP, não GAOS.

## Critérios de aceite para desenvolvimento
1. Tool de leitura executa sem confirmação; tool de rascunho não aplica sem `Confirmar` (teste de estado).
2. Chamada de tool com `coproperty_id` fora do mandato retorna 403 (teste de cross-tenant, usando `apps/api/src/tenant/guard.ts`).
3. Todo run cria `AiRun` e cada chamada cria `ToolCall`; nenhum update ou delete nesses registros (teste de append-only).
4. Ação HUMAN_ONLY é recusada ao agente, sem exceção (teste).
5. Após kill switch por tenant, nenhum ToolCall novo é executado (teste de sequência).
6. Escalonamento gera `ApprovalRequest` com dono e prazo (teste).

## Riscos e dependências
1. G-AGENT-OS e G-IA abertos; sem eles não há IA GA no escritório.
2. Umbrales de monto pendentes de CFO e Legal (ADR-019); sem número aprovado.
3. OAuth do canal MCP não pronto (`app.ts:202-204`).
4. Conflito de doc sobre OpenBot: ADR-014 (sem OpenBot) cita ADR-021 como substituto parcial da exclusão; ADR-021 não foi lido nesta spec.
5. Custo de IA e limite de plano sem métrica definida.

## Fora de escopo nesta fase
Shell de cliente, Codex ou Claude Code no cliente, runtimes de terceiros, Computer Use, decisões fiscais autônomas, plantillas por departamento (G5).

## Backlog
- M42-1 Tabelas `AiRun`, `ToolCall`, `ApprovalRequest`, `AgentMandate` com append-only e RLS. E5. Depende de G-AGENT-OS e G-TENANT.
- M42-2 Fila com worker e cancelamento (AOS-01, AOS-02). E5. Depende de G-AGENT-OS.
- M42-3 Assistente de leitura (AOS-03) com tools de PQRS e cartera. E5. Depende de G-IA.
- M42-4 Rascunhos com confirmação explícita (AOS-04). E5. Depende de G-IA e G-LEGAL-MKT para copy de "automatização".
- M42-5 Kill switch por módulo e por tenant. E5. Depende de G-AGENT-OS.
- M42-6 Escalonamento com `ApprovalRequest` e lista HUMAN_ONLY. E5. Depende de G-AGENT-OS e ADR-019.
- M42-7 Painel L0 de métricas `AiRun` e custo. E5. Depende de G-PLATFORM-ADMIN.
- M42-8 Decisão sobre ADR-021 e sobre o canal OpenBot. Sem gate; decisão CTO.
