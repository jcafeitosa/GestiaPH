# Cluster Agentes/Integrações: dossiê e debate

Escopo: gates G-AGENT-OS, G-AGENT-OPS, G-OPENBOT-PLUGIN, G-IA, G-DESKTOP-CLIENT, G-DESKTOP-NIGHTLY-SYNC.
Fonte de verdade: `docs/programa/critico-consolidado.md`. Debate simulado por papel (CTO, CSO, CPO, Legal, Crítico); **não é decisão do CEO**. Itens marcados como **[CEO]** ou **[EXTERNO]** exigem decisão ou ação fora deste cluster. Nada aqui é parecer jurídico.

Restrições aplicadas: mandato CEO (código só na E0, ADR-001, `apps/api`; sem GA de E1–E6 antes dos gates); documentação é o trabalho agora; nenhum número, prazo legal ou certificação inventado.

## Escopo e gates

| Gate | Dimensão | Estado canônico proposto | Estado na tabela fonte (conflitos) | Dono | Dependência externa |
| --- | --- | --- | --- | --- | --- |
| G-AGENT-OS | M42 Centro de agentes (GAOS) | `aberto` | L36 `abierto` (única ocorrência). Sem conflito de estado; conflito de idioma do estado (`abierto`/`aberto`) apenas. Critério "Cola/jobs audit `AiRun`" não tem implementação. | CTO + CSO | Nenhuma obrigatória. CSO interno; pen test externo recomendado [INFERENCE]. |
| G-AGENT-OPS | ADR-019 operação por agentes | `aberto` (a parte documental, ADR-019 accepted, está concluída mas o gate exige implementação: mandato, `ApprovalRequest`, kill switch) | L74 `en progreso` (única ocorrência). Estado da tabela descreve só a parte documental; o gate não pode fechar em `en progreso` sem implementação. | CTO + Legal | **[EXTERNO]** asesor jurídico: dictamen de aplicabilidade da Ley 2300 a administradores de PH; umbrales de monto com CFO + Legal. |
| G-OPENBOT-PLUGIN | Integração OpenBot (ADR-015/016) | `en progreso` | L37 `abierto` (única ocorrência). Pacote `packages/openbot-plugin` e MCP existem; OAuth é 501 e PAT inexistente. Proposta: `en progreso` porque há trabalho ativo e parcial, sem fechamento. | CTO + Legal | **[EXTERNO]** asesor: copy es-CO, marca/disclaimer, política de marketplace; **[EXTERNO]** staging para Spike S-OPENBOT-1. |
| G-IA | M19 IA (ADR-008, IA-01..IA-08) | `aberto` | **Cinco ocorrências em estados diferentes:** L35 `en progreso` (GA IA-02+); L90 `abierto` (GA IA, "human-in-the-loop PQRS"); L116 `abierto` (grounded + HITL + ADR proveedor, "falta ADR IA"); L138 `en progreso` (RAG tenant + HITL + ADR proveedor, "ADR IA + eval offline"); L337 `abierto` (mapa de mandato). Critérios também divergem entre linhas. Canonical: `aberto`, porque não há código de IA (`/v1/ai*` não encontrado), ADR-008 está `proposed`, e o mapa de épicas (L310) marca E6 NO-GO por G-IA. | CPO + CTO | **[EXTERNO]** contrato com provedor LLM (cláusula de não treino sobre dados de clientes; provedor ainda não escolhido); asesor sobre tratamento de dados pessoais (Ley 1581 não verificada) [INFERENCE]. |
| G-DESKTOP-CLIENT | M40 GestiaPH Escritorio | `aberto` (critério a reescrever; ver nota) | L52 `abierto` (única ocorrência). Critério "Fork nightly-labs perfil gestiaph" é de ADR-012, **superseded por ADR-014**. Conflito de critério, não de estado. | CSO + CTO | **[EXTERNO]** certificados de assinatura Apple/Microsoft para firma de builds (só se a decisão de cliente for GO) [INFERENCE]. |
| G-DESKTOP-NIGHTLY-SYNC | M40 manutenção do fork | `aberto` (candidato a retirada; só o CEO retira) | L53 `abierto` (única ocorrência). Critério (subtree/cherry-pick, sync 60d) pertence ao modelo ADR-012 superseded. Conflito com ADR-021 (que propõe container, não subtree). | CTO | **[EXTERNO]** titular da licença upstream (ADR-021), se o fork for retomado. |

Notas de conflito transversais:
- ADR-021: frontmatter `accepted` (decision_date 2026-12-08) vs `docs/architecture/adr/README.md` `proposed`. Resolvido por D-O3(1): ADR `accepted` prevalece sobre índice; índice do ADR deve ser corrigido por dono do ADR-021 (fora deste lote). Pendência do próprio ADR: aprovação do CEO (licença, ver linha 71).
- ADR-008: arquivo `proposed` (last_updated 2026-12-08) vs README `accepted (impl. gated)`.
- ADR-013 cita "Dois UIs (Solid desktop, React web)", contra ADR-014 (desktop com a mesma stack do SPA, `apps/desktop/` a definir em E5). `apps/desktop` não existe no repo.
- Nome do pacote: ADR-012 §5 usa `packages/gestiaph-openbot-plugin/`; ADR-015 e a guia usam `packages/openbot-plugin/` (o que existe no repo).

## Evidência verificada

Caminhos com linhas; "doc" = só documentação; "código" = existe no repo.

Código (`apps/api/src`):
- `app.ts:106–114`: mapa de descoberta `/v1` com `agents.mcp`, `agents.tool`, aliases `openbot.*`.
- `app.ts:200–205`: rotas `POST|GET /v1/agents/mcp`; `/v1/agents/oauth/{authorize,token,register}` → `handleOAuthNotReady` (501).
- `app.ts:208–221`: `/v1/integrations/openbot/mcp`, `/oauth/*` (501), `/tool/:toolId` → `handleToolInvoke`.
- `app.ts` (~190–200): well-known `oauth-protected-resource/mcp`, `oauth-authorization-server`, `gestiaph-mcp-client.json`, `agent-card.json`.
- `integrations/agents/handlers.ts:46–48`: `isAuthorizedMcp` aceita qualquer `Bearer ` com `length > 10`. **Sem validação de token.** Usado em `:56` e `:85` (401 sem Bearer).
- `integrations/agents/handlers.ts:144`: mensagem 501 "OAuth MCP en construcción (E5). Use autenticación de desarrollo y PAT." (PAT citado, não implementado).
- `integrations/agents/mcp-http.ts:82–87`: `tools/list` devolve todos os IDs com `inputSchema: { type: "object", additionalProperties: true }` (sem schema real).
- `integrations/agents/mcp-http.ts` (~L97): `tools/call` valida allowlist; `requireTenantContext` antes de invocar.
- `integrations/agents/mcp-transport.ts:5–32`: `validateMcpOrigin`; `:16–17` aceita `Origin: null` só com `GESTIAPH_E0_DEV_AUTH`. GET SSE é placeholder com keepalive (ver `mcp-transport.ts`).
- `tenant/guard.ts:10`: `requireTenantContext`; `:34` produção usa `auth.api.getSession({ headers })` (cookie Better Auth). Dev: `tenant/auth-dev.ts` exige header `x-dev-user-id` com `GESTIAPH_E0_DEV_AUTH=1`.
- `auth/auth.ts:7`: `betterAuth({...})`; `:12` `emailAndPassword`. **Não encontrado no repo:** plugin `bearer` do Better Auth (grep sem resultado em `apps/api/src/auth`). Logo, `Authorization: Bearer` não autentica no `tools/call` de produção.
- `integrations/openbot/tools.ts:24–26`: `gestiaph_list_pqrs_open` devolve `items: []` com nota "Stub E5".
- `integrations/openbot/tools.ts:35–36`: `gestiaph_portfolio_summary` devolve `delinquent_units: 0` com nota "Stub E5: cartera M8 pendiente" (**dado fabricado com aparência de real**).
- `integrations/openbot/tools.ts:43`: `gestiaph_draft_pqrs_reply` → `code: "not_implemented"`.
- `integrations/openbot/tools.ts:59`: `gestiaph_open_portal_pin` monta `${PUBLIC_APP_URL}/${mod}` sem validar `mod` no servidor (validação só no enum do plugin).
- `integrations/openbot/memberships.ts`: lista memberships por RLS em produção (real).
- `integrations/agents/well-known.ts`: `scopes_supported: ["mcp:tools"]`; anuncia endpoints de autorização que respondem 501.
- `integrations/agents/agent-card.ts:49–50`: `authorizationUrl` e `tokenUrl` apontam para 501.
- `integrations/agents/mcp-http.test.ts`: 4 testes (401 sem auth; initialize/tools/list com auth simulado; ≥5 tools). **Não cobrem** `tools/call`, validade de token, Origin nem cross-coproperty.

Não encontrado no repo (busca por `AiRun|ApprovalRequest|kill.?switch|mandate|IntegrationAudit|ToolCall|AiSuggestion|PAT|gpt_|/v1/ai` em `apps/api/src` e `packages/contracts`): só ocorrência em `handlers.ts:144` (texto). Não encontrado: `/v1/agents/pat`, `/v1/agents/scopes`, `apps/api/src/routes/` (não existe), `apps/desktop/` (não existe), tool registry compartilhado em `packages/contracts/src` (sem schemas de agente/OpenBot), `ai_runs`/`approval_requests` no schema Drizzle.

Pacote (`packages/`):
- `packages/openbot-plugin/src/tools.ts:4–10`: lista de IDs duplicada da API ("keep in sync"). Não há fonte única.
- `packages/openbot-plugin/src/tools.ts:13–43`: Zod schemas dos 5 tools (`pqrs_id` uuid; `module` enum).
- `packages/openbot-plugin/src/mcp-stdio.ts:1–5`: env `GESTIAPH_API_URL`, `GESTIAPH_PAT`, `GESTIAPH_COPROPERTY_ID`.
- `packages/openbot-plugin/src/mcp-stdio.ts` (função `callApiTool`): envia só `Authorization`, `X-Coproperty-Id`. **Não envia `x-dev-user-id`**, e a API não aceita PAT. Em dev e em produção a chamada falha. [Verificado por leitura de `guard.ts`/`auth-dev.ts` e do stdio.]
- `packages/openbot-plugin/catalog/plugin.json`: `server.url = https://api.gestiaph.co/v1/agents/mcp`; `auth.kind = link` (label "Iniciar sesión", es-CO); `privacyPolicyUrl`/`termsUrl` em `gestiaph.co/legal/*` (existência não verificada). `version 0.1.0`.
- `packages/openbot-plugin/package.json`: `license: MIT` (do pacote; não conflita com ADR-021, que trata do fork upstream).

Git:
- `packages/openbot-plugin` e `apps/api/src/integrations/agents/` foram introduzidos em `cc84723` ("feat(api,web): migrate auth to Better Auth with Drizzle"). Fora do mandato "código só na E0" (ver Pendências CEO).

Docs (doc):
- `critico-consolidado.md:35–37, 52–53, 74`: linhas de gate do cluster (estados e critérios). `:90, :116, :138, :337`: outras ocorrências de G-IA. `:301–310`: mapa de épicas (E5 NO-GO por G-LEGAL-ASM/MKT; E6 NO-GO por G-HW-OEM, G-IA, G-PAY). `:195`: R57 (ADR-019, cobrança com franjas Ley 2300 art. 3 por padrão; kill switch e ApprovalRequest "sem desenhar").
- ADR-013 (accepted, CEO 2026-12-08): componentes GAOS; §3 políticas (tenant_id/coproperty_id; ADR-008 com `accepted_by_user_id`; sem danger-full-access; `max_parallel_runs`, `max_tokens_day`); M40 GA só após GAOS G1+G2.
- ADR-014 (accepted): runtime 100% nativo GAOS; `apps/desktop/` próprio; OpenBot só como plugin host; Orca proibido; supersede ADR-012; exclusão OpenBot "superseded por ADR-021".
- ADR-012 (superseded por ADR-014): critérios de fork ainda usados em `critico-consolidado.md:52–53`.
- ADR-015 (accepted, amends ADR-014/013): plugin `packages/openbot-plugin/`; API `/v1/integrations/openbot/*`; OAuth PKCE ou PAT `gpt_*` (rotação 90d); tabela de 5 tools com modos read/suggest/action. **Inconsistência:** texto do gate diz "5 tools read", tabela inclui `draft_pqrs_reply` (suggest) e `open_portal_pin` (action).
- ADR-016 (accepted): MCP 2025-06-18; 401 sem Bearer "válido"; validação de Origin; OAuth real (PKCE, registro dinâmico) E5, "hoje 501"; próximo passo: tools/call com PAT escopado; auditoria M42.
- ADR-019 (accepted, CEO 2026-12-08): mandato por agente (tenant, coproperty_id, módulos, tools, limites de monto); `ApprovalRequest` com prazo e dono; `AiRun`/`ToolCall` append-only; kill switch por módulo e tenant; degradação para humano; §3 lista HUMAN_ONLY (assinatura, dictamen, biometria, traspaso, presença física, DIAN, aprovações Google T3, preços, SAC formal). Ley 2300 arts. 3–5 descritos no ADR; aplicação a PH com dictamen pendente.
- ADR-021 (frontmatter accepted, 2026-12-08; README diz proposed, ver linha 20): fork em repo separado `gestiaph-openbot`; container com seccomp e no-new-privileges; sem Postgres de negócio no container; Better Auth GestiaPH. **Computer Use entra no escopo (D-O2, ADR-023)**: local = contêiner do fork OpenBot no servidor, nunca no cliente; uso produtivo bloqueado por G-CU-SEC (CSO+CTO) e G-CU-LEGAL (Legal/asesor). Fora da v1 permanecem: remote desktop, Marketplace, conectores Slack/Discord/Telegram, CLI full host. **Risco de licença:** upstream PolyForm Noncommercial 1.0.0 proíbe uso comercial; licença comercial do titular é pré-requisito de GA; componentes GPL-3.0 (Sunshine/Moonlight) e AGPL-3.0 exigem parecer [EXTERNO] / [PENDENTE-ASESOR].
- ADR-008 (proposed): IA-02..IA-08 bloqueados até G-IA; RAG só sobre publicações do M16 por `coproperty_id`; provedor no stack-catalog antes do código (stack-catalog não verificado); sem treino com dados de clientes; sem voz no GA.
- `modulo-agent-os-plataforma.md` (M42, accepted): capacidades G1 (AOS-01 fila, AOS-02 pause/cancel), G2 (AOS-03 assistente read-only, AOS-04 rascunhos com Confirm), G3–G5. Nomes de tools da doc (`list_pqrs_open`, `portfolio_delinquency_summary`) diferem dos IDs do código (`gestiaph_*`).
- `integracion-openbot-plugin.md`: status "accepted"; endpoints (OAuth 501); plano E5 `POST /v1/agents/pat` e `GET /v1/agents/scopes` (não implementados); checklist de segurança (PAT nunca logado; revogação em reset de senha/offboarding; sem tools de shell; teste cross-coproperty). Marca MCP/tools/call como "Done", mas a autenticação é só de presença de header. Referências a `apps/api/src/routes/integrations/openbot/{oauth,pat,audit}.ts` e `docs/programa/plano-integracao-openbot-plugin-e5.md`: **não encontrado no repo**.
- `docs/engineering/desktop-nightly-openbot-viabilidad.md:88–92`: spikes S1 (subtree/submodule → `apps/desktop/`), S2 (perfil `gestiaph`), S3 (Better Auth com `gestiaph://callback`), S4 (rail "Mis copropiedades"), S5 (agente leitura com `list_pqrs`, `kpi_portfolio` mock). `:177`: critério "Spike S1–S5 verde em macOS + Windows".
- `docs/product/modulo-cliente-escritorio.md`: existe (não lido em detalhe; não é fonte de gate).
- `docs/product/modulo-ia-canales-multicanal.md:24–31`: IA-01 inbox sem auto-resposta; IA-02 classificação PQRS (sugestão); IA-03 portero FAQ; IA-04 rascunho M6; IA-05 lembrete mora M8; IA-06 reserva M7; IA-07 acta M10; IA-08 voz (roadmap). `:118`: ADR-008 deve ser registrado antes do gate 4 M19.
- `docs/programa/debates/debate-critic.md:224–226` (R6): R6-H1 IA sem grounding (Alta); R6-H2 IA em PQRS/legal sem HITL (Alta). Mitigação (L~230–232): leitura apenas sobre documentos indexados por tenant, citação obrigatória, bloqueio legal/fiscal sem plantilla aprovada, revisão humana no envio PQRS; ADR com provedor, retenção zero de prompts com PII, avaliação offline es-CO.
- `docs/programa/debates/debate-cso.md`: sem menção a OpenBot, agentes, MCP ou PAT (grep). **Não encontrado no repo:** análise de segurança do CSO sobre agentes.
- `debate-ceo-sem-orca-sem-openbot.md` (accepted): GO ADR-014; NO-GO fork ADR-012; M40 app própria + notificações via GAOS; OpenBot só como plugin host.
- `debate-cto-openbot-plugin-estrategia.md`: GO plugin + preparo API; NO-GO fork; spike nightly primeiro; auditoria `source: gaos | openbot-plugin`.
- Ley 2300 (ADR-019): arts. 3 (franjas L–V 7–19, sáb 8–15, sem domingo/festivos, máx. uma por dia / não múltiplos canais na mesma semana), 4 (não contatar referências), 5 (mensagens comerciais). **Aplicação a PH: dictamen pendente [EXTERNO].** Lei 527 e Lei 1581: não verificadas neste dossiê.

## Debate

Formato: proposta → crítica → decisão por papel. Papéis: CTO, CSO, CPO, Legal, Crítico. Simulado; decisões que exigem CEO ou externo estão marcadas.

### Rodada 1: estado canônico e escopo real dos gates

**Proposta (CTO):** consolidar cada gate em um único estado canônico. G-AGENT-OS, G-AGENT-OPS, G-IA e G-OPENBOT-PLUGIN passam a `aberto` ou `en progreso` conforme exista trabalho ativo; G-DESKTOP-CLIENT e G-DESKTOP-NIGHTLY-SYNC continuam `aberto`, mas com critério reescrito ou retirado.

**Crítica (Crítico):**
1. G-IA tem cinco linhas com dois estados e três conjuntos de critérios. Sem canonização, o gate pode ser lido como fechado por uma linha e aberto por outra.
2. G-AGENT-OPS está `en progreso` porque o ADR-019 está accepted. Isso confunde doc aceita com gate em andamento: o critério GO é de implementação (mandato, `ApprovalRequest`, kill switch), e nenhum desses itens existe no repo.
3. G-OPENBOT-PLUGIN `abierto` esconde que já há pacote e MCP parcial. O estado precisa dizer o que falta, não só que não fechou.
4. G-DESKTOP-CLIENT cita critérios do ADR-012 superseded. Manter o critério antigo cria gate impossível de cumprir por desenho errado.
5. G-DESKTOP-NIGHTLY-SYNC não tem mais objeto se o ADR-014 vale; mas o ADR-021 reabre o fork como container. Isso é decisão do CEO, não do cluster.

**Decisão (CTO, com Crítico):** canonização proposta na tabela acima. Canonical de G-IA = `aberto`. G-OPENBOT-PLUGIN = `en progreso`. G-AGENT-OPS = `aberto` (a parte documental está concluída e não muda o gate). G-DESKTOP-CLIENT e G-DESKTOP-NIGHTLY-SYNC mantêm `aberto` **até o CEO aprovar a retirada ou a substituição de critério** [CEO].

### Rodada 2: segurança do canal de agentes (MCP, OAuth, PAT)

**Proposta (CSO):** tratar G-AGENT-OS e G-OPENBOT-PLUGIN como um mesmo risco de autenticação. Antes de qualquer `tools/call` em produção, o servidor precisa validar credencial própria (PAT escopado ou OAuth), não apenas presença de header.

**Crítica (Crítico + CSO):**
6. `isAuthorizedMcp` (`handlers.ts:46–48`) aceita qualquer string `Bearer` com mais de 10 caracteres. Um cliente sem credencial passa de 401 e recebe a lista completa de tools em `tools/list`. Isso é enumeração e não é um controle de acesso.
7. O `tools/call` exige `requireTenantContext` (`guard.ts:34`) com cookie Better Auth. Não existe plugin `bearer` (`auth.ts`). Portanto, PAT e OAuth bearer não autenticam em produção, e o caminho do plugin não funciona. O plano de "PAT escopado" (ADR-016) não tem onde se apoiar hoje.
8. Os endpoints de autorização anunciados em `well-known.ts` e `agent-card.ts:49–50` respondem 501. Um cliente que segue a descoberta falha de forma previsível, mas o `security_requirements` anuncia OAuth que não existe. Resuelto: `security_schemes` y `security_requirements` eliminados de `agent-card.ts`.
9. `gestiaph_portfolio_summary` devolve `delinquent_units: 0` (`tools.ts:35`). Um agente que lê isso pode afirmar que não há inadimplência. É um fake fallback proibido pelas regras do projeto.
10. `gestiaph_open_portal_pin` monta URL com `mod` sem validação no servidor (`tools.ts:59`). O enum existe só no plugin, que é cliente e pode ser contornado.
11. `validateMcpOrigin` aceita `Origin: null` quando `GESTIAPH_E0_DEV_AUTH=1` (`mcp-transport.ts:16–17`). O flag de dev precisa estar desligado em produção; isso não está documentado como check de deploy.

**Decisão (CSO + CTO):**
- Bloqueio de GA do canal: nenhum `tools/call` ou catálogo público até existir (a) credencial validada no servidor (PAT hasheado ou OAuth) e (b) teste de cross-coproperty_id negado. [Decisão técnica do CTO sobre bearer vs PAT: **[CEO]** para registrar em ADR, sem criar ADR agora.]
- Stubs que devolvem zero ou lista vazia passam a responder `not_implemented` (mesmo código de `draft_pqrs_reply`). [INFERENCE: consistência; não há consumidor real hoje.]
- Validação de `module` no servidor (allowlist) é exigida antes de GA.

### Rodada 3: operação por agentes, mandato e Ley 2300

**Proposta (CPO):** G-AGENT-OPS fecha quando o mandato, o `ApprovalRequest` e o kill switch estiverem implementados e a cobrança/PQRS declarar operação por agente. Franjas da Ley 2300 entram como regra de agenda, com dictamen do asesor.

**Crítica (Legal + Crítico):**
12. ADR-019 declara a base legal (arts. 3–5) como "verificada". Isso é leitura do texto, não parecer. Aplicação a administradores de PH (Art. 1) não está resolvida; enquanto o asesor não responder, a regra de franja é hipótese [EXTERNO].
13. Limites de monto e prazo de `ApprovalRequest` dependem de CFO + Legal. Sem valores, o mandato não é testável; qualquer número escrito agora seria inventado.
14. R57 (critico L195) diz "sem desenhar". Não há modelo de dados (`AiRun`, `ApprovalRequest`, `ToolCall`) no repo, nem no schema Drizzle [verificado por grep]. O gate não tem ponto de partida de código.
15. Kill switch "por módulo e tenant" não tem tabela, nem endpoint, nem teste. Não pode ser sinalizado como cumprido por doc.

**Decisão (CPO + Legal):** G-AGENT-OPS segue `aberto`. Parecer sobre Ley 2300 e umbrales são **[EXTERNO]** (asesor) e **[CEO]** (valores). Itens de implementação ficam no backlog (AGENTES-9, AGENTES-10).

### Rodada 4: licença OpenBot, fork e desktop

**Proposta (CTO):** aceitar o plugin host (ADR-014/015) como caminho principal. O fork container (ADR-021) só vai para GA depois de licença comercial. O cliente desktop segue o ADR-014 (`apps/desktop/` próprio, a definir em E5).

**Crítica (Legal + CSO):**
16. ADR-021 está `accepted` no frontmatter e `proposed` no README. O ADR diz que a aprovação do CEO está pendente. Sem resolver isso, o status do fork é indefinido.
17. Upstream OpenBot tem licença PolyForm Noncommercial 1.0.0, que proíbe uso comercial. O ADR-021 reconhece isso e exige licença comercial do titular. Enquanto ela não existir, o GA do fork é bloqueado por licença, não por código [EXTERNO].
18. Componentes GPL-3.0 e AGPL-3.0 do container precisam de parecer; não foi verificado se seriam distribuídos ou apenas usados internamente [EXTERNO].
19. ADR-013 ainda fala em "Solid desktop" e ADR-014 diz mesma stack do SPA. Não há `apps/desktop`. Sem decisão de stack, G-DESKTOP-CLIENT não tem escopo de spike (S1 diz `apps/desktop/` via subtree, que é o modelo do ADR-012 superseded).
20. Os spikes S1–S5 (`desktop-nightly-openbot-viabilidad.md:88–92`) pressupõem fork nightly-labs. Se o ADR-014 vale, S1–S2 são obsoletos. S3–S5 são reaproveitáveis se o cliente for app própria.

**Decisão (CTO + CSO):** a escolha entre plugin host e fork container é **[CEO]**. Pergunta exata na seção de pendências. G-DESKTOP-CLIENT e G-DESKTOP-NIGHTLY-SYNC: critérios de fork são retirados do GO **somente após** o CEO registrar a substituição [CEO]. Até lá, ficam `aberto` com nota de obsolescência.

### Rodada 5: IA (G-IA) e prontidão de desenvolvimento

**Proposta (CPO):** G-IA `aberto`; GA de IA-02 (sugestão de classificação PQRS) só depois de ADR-008 accepted, RAG por tenant, HITL na PQRS e avaliação offline es-CO. IA-01 e IA-03..IA-08 seguem bloqueados.

**Crítica (Crítico + CPO):**
21. Critério GO aparece com três redações: "Grounded; human-in-the-loop PQRS" (L90, L337), "...; ADR proveedor" (L35, L116), "RAG tenant; HITL PQRS; ADR proveedor" (L138). Uma só redação precisa ser canônica.
22. L35 diz "GA IA-02+", L90 diz "GA IA". O mapa de épicas (L310) marca E6 NO-GO por G-IA. Três formulações do mesmo gate.
23. ADR-008 `proposed` bloqueia IA-02..IA-08 por desenho (ADR-008 manda registrar antes). Mas o ADR index diz `accepted (impl. gated)`. Sem resolver, nenhuma linha de IA pode ser "pronta".
24. R6-H1 e R6-H2 (debate-critic.md:224–226) são severidade Alta. A mitigação pede citação obrigatória e bloqueio de tema legal sem plantilla; nada disso existe no repo (busca por `ai`/`/v1/ai` sem resultado).
25. Provedor LLM não selecionado. Contrato com cláusula de não treino (ADR-008) é pré-condição e depende de **[EXTERNO]**.

**Decisão (CPO + CTO + Crítico):** G-IA canonical `aberto`. Critério unificado: "RAG por tenant (leitura, citação obrigatória); HITL obrigatório em PQRS; ADR de provedor aceito; avaliação offline es-CO aprovada; bloqueio de tema legal/fiscal sem plantilla aprovada". ADR-008 status deve ser decidido **[CEO]**. Provedor e contrato **[EXTERNO]**.

### Objeções do Crítico (consolidadas, numeradas)

1. Cinco estados e três critérios para G-IA (rodada 1, item 1).
2. G-AGENT-OPS em `en progreso` com ADR accepted mas zero implementação (rodada 1, item 2).
3. G-OPENBOT-PLUGIN `abierto` oculta trabalho parcial e falsos "Done" (rodada 1, item 3).
4. Critérios do ADR-012 superseded em G-DESKTOP-CLIENT (rodada 1, item 4).
5. G-DESKTOP-NIGHTLY-SYNC sem objeto sob ADR-014, mas reaberto por ADR-021 (rodada 1, item 5).
6. Autenticação MCP só de presença de header (rodada 2, item 6).
7. PAT/OAuth não autenticam em produção; plugin não funciona (rodada 2, item 7).
8. Discovery anuncia OAuth 501 (rodada 2, item 8).
9. Stub de cartera devolve zero como dado (rodada 2, item 9).
10. `open_portal_pin` sem validação no servidor (rodada 2, item 10).
11. Origin `null` depende de flag de dev sem check de deploy (rodada 2, item 11).
12. Base legal da Ley 2300 tratada como verificada sem aplicação a PH resolvida (rodada 3, item 12).
13. Umbrales sem valor; qualquer número seria inventado (rodada 3, item 13).
14. Nenhum modelo de dados de AiRun/ApprovalRequest/ToolCall (rodada 3, item 14).
15. Kill switch sem tabela, endpoint ou teste (rodada 3, item 15).
16. ADR-021 com status contraditório (rodada 4, item 16).
17. Licença PolyForm NC bloqueia GA do fork (rodada 4, item 17).
18. GPL-3.0 e AGPL-3.0 sem parecer (rodada 4, item 18).
19. Stack do desktop indefinida (ADR-013 vs ADR-014; `apps/desktop` ausente) (rodada 4, item 19).
20. Spikes S1–S2 obsoletos sob ADR-014 (rodada 4, item 20).
21. Três redações do critério G-IA (rodada 5, item 21).
22. "GA IA-02+" vs "GA IA" e E6 NO-GO (rodada 5, item 22).
23. ADR-008 proposed vs accepted (rodada 5, item 23).
24. R6-H1/H2 sem mitigação implementada (rodada 5, item 24).
25. Provedor LLM e cláusula de não treino não resolvidos (rodada 5, item 25).

Resposta do CTO às objeções 6–11: aceitas; bloqueio de GA do canal (rodada 2). Resposta às 12–15: aceitas; parecer é externo. Resposta às 16–20: aceitas; decisão de arquitetura é do CEO. Resposta às 21–25: aceitas; canonização proposta acima.

## Dossiê por gate

### G-AGENT-OS (M42 Centro de agentes)

- **Critério GO (fonte, L36):** "Cola/jobs audit `AiRun`; tools RLS; sin shell cliente; límites plan". Dono: CTO + CSO. Épicas bloqueadas: "GAOS G1–G2 antes M40 IA GA".
- **Falta para cumprido:**
  - Modelo `AiRun` e `ToolCall` append-only (não encontrado no repo).
  - Fila/jobs com pause/cancel (AOS-01, AOS-02) (não encontrado).
  - Tools com RLS: MCP `tools/call` hoje exige cookie (`guard.ts:34`) e não existe bearer; RLS existe em `memberships.ts` mas não é o caminho do agente.
  - Limites de plano `max_parallel_runs` e `max_tokens_day` (ADR-013 §3) não encontrados.
  - "Sem shell cliente": nenhum tool de shell encontrado (ok), mas sem checagem automatizada.
  - Autenticação real no MCP (rodada 2).
- **Decisão CEO necessária:** sim. Pergunta exata: "Confirma que G-AGENT-OS (`aberto`) é pré-requisito de GA de M40 IA e M42, e que o registro compartilhado de tools (ADR-015) é implementado em E5 antes de qualquer plugin em GA?"
- **Ação externa:** nenhuma obrigatória. CSO interno revisa autenticação; pen test externo recomendado [INFERENCE].
- **Pronto para desenvolver quando liberado:**
  - Critérios: (a) `tools/call` retorna 401 sem credencial válida e 403 com `coproperty_id` fora do mandato; (b) todo run gera `AiRun` antes da primeira chamada de tool; (c) `ToolCall` é append-only (UPDATE/DELETE negados por RLS/role); (d) fila pausa e cancela run sem perda de auditoria.
  - Testes: integração de 401/403; teste de cross-coproperty_id; teste de append-only; teste de cancelamento.
  - ADR: **existente** ADR-013 (aceito) e ADR-019; **a criar** (não agora): ADR de autenticação de agente (bearer vs PAT), que o CEO decide.
- **Riscos abertos (máx. 3):**
  1. Caminho do agente hoje não autentica em produção; qualquer atalho para "funcionar" pode abrir acesso sem credencial.
  2. Stubs com dado fabricado induzem decisão errada de um agente.
  3. Sem modelo de auditoria, cobrança por agente fica sem trilha exigida pelo ADR-019.

### G-AGENT-OPS (ADR-019 operação por agentes)

- **Critério GO (fonte, L74):** "Mandato por agente, `ApprovalRequest`, kill switch por módulo/tenant, declaración por funcionalidad en M19 y specs". Dono: CTO + Legal. Épica bloqueada: "Antes de GA de cobranza y PQRS".
- **Falta para cumprido:**
  - Mandato por agente (tenant, coproperty_id, módulos, tools, limites de monto): não encontrado.
  - `ApprovalRequest` com prazo e dono: não encontrado.
  - Kill switch por módulo e tenant: não encontrado.
  - Declaração por funcionalidade em M19 e specs de M8/M5: não verificada (documentos de módulo não auditados neste dossiê).
  - Calendário de franjas CO (festivos) como regra configurável: não encontrado.
  - Lista HUMAN_ONLY (ADR-019 §3) refletida em tools: não encontrada.
- **Decisão CEO necessária:** sim. Pergunta exata: "Aprova que cobrança (M8) e PQRS (M5) só entrem em GA com ApprovalRequest e kill switch implementados, e que os valores de monto para aprovação (CFO + Legal) sejam definidos antes de qualquer GA?"
- **Ação externa:** **[EXTERNO]** asesor jurídico responde: (1) Ley 2300 aplica a administradores de PH (Art. 1)? (2) regra de franja vale para cobrança de expensas e recordatorios? (3) Ley 527 e Ley 1581 incidem sobre o fluxo? Responsável: Legal (Dono). Sem parecer, a regra de franja fica como hipótese.
- **Pronto para desenvolver quando liberado:**
  - Critérios: (a) `ApprovalRequest` expira no prazo definido e notifica dono; (b) kill switch de módulo bloqueia tool em < 1 ciclo de run [valor a confirmar]; (c) tool de cobrança fora de franja retorna `blocked_by_schedule`; (d) HUMAN_ONLY não tem tool de execução.
  - Testes: expiração de aprovação; kill switch por módulo e por tenant; bloqueio de franja com festivo; negação de HUMAN_ONLY.
  - ADR: **existente** ADR-019 (aceito). **A criar**: ADR de calendário de franjas (somente após parecer; não agora).
- **Riscos abertos (máx. 3):**
  1. Regra de franja aplicada sem parecer pode bloquear ou permitir cobrança errada.
  2. Umbrales não definidos: qualquer valor é inventado até CFO + Legal decidirem.
  3. Declaração por agente em M19/M5/M8 pode não existir; o gate é documental e de implementação ao mesmo tempo.

### G-OPENBOT-PLUGIN (integração OpenBot)

- **Critério GO (fonte, L37):** "OAuth/PAT; tools allowlist; marketplace draft; copy es-CO". Dono: CTO + Legal. Épica bloqueada: "Spike S-OPENBOT-1 + Legal".
- **Falta para cumprido:**
  - OAuth 2.0 PKCE real (hoje 501, `handlers.ts:144`; `app.ts:202–204`).
  - PAT `gpt_*` com emissão, hash, rotação 90d, revogação (não encontrado; `/v1/agents/pat` não existe).
  - Credencial validada no servidor (hoje só header de tamanho).
  - Tools de leitura reais: `list_pqrs_open` e `portfolio_summary` são stubs (`tools.ts:24–36`).
  - Validação server-side de `module` (`tools.ts:59`).
  - Fonte única de IDs entre plugin e API (plugin `tools.ts:4–10` duplica).
  - Plugin funcionar contra a API: hoje `callApiTool` não envia credencial aceita (ver Evidência).
  - Spike S-OPENBOT-1 (staging, sideload, `test:mcp-catalog`).
  - Copy es-CO e disclaimer de marca revisados por Legal (catalog em es-CO, sem parecer).
- **Decisão CEO necessária:** sim. Pergunta exata: "Confirma o modelo de credencial do agente: PAT `gpt_*` hasheado emitido pelo GestiaPH, OAuth 2.0 PKCE com Better Auth (plugin `bearer` ou equivalente), ou ambos? E aprova o estado canônico `en progreso` para G-OPENBOT-PLUGIN?"
- **Ação externa:** **[EXTERNO]** asesor: (1) copy es-CO do listing e termos; (2) disclaimer de marca OpenBot; (3) regras do marketplace (PR path). **[EXTERNO]** staging para S-OPENBOT-1 (G-STAGING; responsável CTO). Dono: Legal + CTO.
- **Pronto para desenvolver quando liberado:**
  - Critérios: (a) `POST /v1/integrations/openbot/mcp` sem credencial válida retorna 401, inclusive em `tools/list`; (b) PAT revogado retorna 401; (c) PAT de copropiedad A não lê dados de copropiedad B (teste de negação); (d) `open_portal_pin` rejeita `module` fora da allowlist no servidor; (e) stub retorna `not_implemented`, nunca zero ou lista vazia como dado; (f) `test:mcp-catalog` passa após OAuth live.
  - Testes: 401 sem credencial válida; PAT revogado; cross-coproperty; allowlist de módulo; contrato de catálogo; regressão de stubs.
  - ADR: **existente** ADR-015 e ADR-016. **A criar** (não agora): ADR de credencial do agente (bearer vs PAT) após decisão CEO.
- **Riscos abertos (máx. 3):**
  1. Plugin hoje não funciona contra a API; S-OPENBOT-1 pode mostrar falha que a doc dá como "Done".
  2. Stubs com zero fabricado podem gerar resposta errada a usuário final pelo OpenBot.
  3. Copy e marca sem parecer; publicação no marketplace antes disso expõe a marca.

### G-IA (M19 IA)

- **Critério GO (fonte, L90/L337; redação unificada):** "Grounded (RAG por tenant, leitura, citação obrigatória); human-in-the-loop em PQRS; ADR de provedor aceito; avaliação offline es-CO". Dono: CPO + CTO. Épicas: E6 NO-GO (L310); "GA IA-02+" (L35); "GA IA" (L90).
- **Falta para cumprido:**
  - ADR-008 accepted (hoje `proposed`).
  - Provedor LLM escolhido, em stack-catalog, com contrato (não treino com dados de clientes): não encontrado no repo.
  - RAG por tenant sobre publicações do M16 por `coproperty_id`: não encontrado (`/v1/ai*` não existe).
  - HITL na PQRS (IA-02 é sugestão; `AiSuggestion` com `accepted_by_user_id`): não encontrado.
  - Citação obrigatória e bloqueio de tema legal/fiscal sem plantilla aprovada: não encontrado.
  - Avaliação offline com casos es-CO: não encontrada.
  - Mitigação R6 (debate-critic.md): não implementada.
- **Decisão CEO necessária:** sim. Pergunta exata: "Confirma G-IA como `aberto`, critério unificado acima, e ADR-008 como `proposed` até o ADR de provedor ser aceito? Ou aceita ADR-008 accepted agora (sem provedor decidido)?"
- **Ação externa:** **[EXTERNO]** provedor LLM: contrato com cláusula de não treino sobre dados de clientes, retenção zero de prompts com PII; responsável CTO + Legal. **[EXTERNO]** asesor: tratamento de dados pessoais em prompt (Ley 1581 não verificada) [INFERENCE].
- **Pronto para desenvolver quando liberado:**
  - Critérios: (a) resposta de IA sem citação a documento do tenant é bloqueada; (b) RAG nunca retorna documento de outro `coproperty_id`; (c) PQRS nunca é enviada sem `accepted_by_user_id`; (d) tema legal/fiscal sem plantilla aprovada é recusado; (e) avaliação offline com casos es-CO atinge limiar definido pelo CPO [valor a definir].
  - Testes: isolamento RAG cross-coproperty; HITL na PQRS; bloqueio legal; avaliação offline reprodutível.
  - ADR: **existente** ADR-008 (proposed), ADR-013 §3. **A criar** (não agora): ADR de provedor e RAG.
- **Riscos abertos (máx. 3):**
  1. Sem provedor e contrato, qualquer prompt com dados de clientes pode violar ADR-008.
  2. RAG sem isolamento por `coproperty_id` expõe documentos de um conjunto a outro.
  3. IA em PQRS sem HITL é R6-H2 (Alta).

### G-DESKTOP-CLIENT (M40 GestiaPH Escritorio)

- **Critério GO (fonte, L52):** "Fork **nightly-labs** perfil `gestiaph`; Better Auth; Computer Use **en escopo** (D-O2; uso productivo tras G-CU-SEC + G-CU-LEGAL, ADR-023); firma builds". Dono: CSO + CTO. Épica: "Spike S1–S5 + GA Win/Mac/Linux". **Critério obsoleto:** fork nightly-labs é ADR-012 (superseded por ADR-014). Se ADR-014 vale, o critério correto é app própria (`apps/desktop/`, stack a definir em E5). Pendente CEO (registro LF).
- **Falta para cumprido:**
  - Decisão de stack (Tauri ou Electron + WebView) e de modelo (app própria ou fork): não decidida (ADR-014 deixa para E5; ADR-013 fala em Solid).
  - `apps/desktop/`: não existe no repo.
  - Login Better Auth via deep link (S3): não encontrado.
  - WebView do rail "Mis copropiedades" (S4): não encontrado.
  - Computer Use: dentro do escopo (D-O2; ADR-023 registra a revogação das exclusões de ADR-012 §45, ADR-013 §53, ADR-021 §36). Uso produtivo bloqueado até G-CU-SEC e G-CU-LEGAL; sem checagem automatizada.
  - Firma de builds: sem certificado; não encontrado.
- **Decisão CEO necessária:** sim. Pergunta exata: "Confirma que G-DESKTOP-CLIENT usa o modelo ADR-014 (app própria em `apps/desktop/`, stack decidida em E5) e retira o critério de fork nightly-labs do GO? Qual stack: Tauri ou Electron?"
- **Ação externa:** **[EXTERNO]** certificados de assinatura Apple e Microsoft (só se GO de cliente) [INFERENCE]; responsável CSO. Titular da licença upstream se o fork for mantido (ADR-021).
- **Pronto para desenvolver quando liberado:**
  - Critérios: (a) login via Better Auth com deep link retorna sessão válida ao renderer; (b) WebView carrega somente `app.gestiaph.co` (allowlist); (c) nenhum tool de shell/remote desktop no build; (d) build assinado por plataforma antes de distribuição [depende de certificado].
  - Testes: deep link de callback; allowlist de origem do WebView; ausência de tools de shell no build; verificação de assinatura.
  - ADR: **existente** ADR-014 (aceito). **A criar** (não agora): ADR de stack desktop (Tauri vs Electron), após decisão CEO.
- **Riscos abertos (máx. 3):**
  1. Stack indefinida; spike pode ser feito em stack errada.
  2. Critério de fork obsoleto pode levar a build de fork que o ADR-014 proíbe.
  3. Firma de builds sem certificado bloqueia distribuição.

### G-DESKTOP-NIGHTLY-SYNC (M40 manutenção do fork)

- **Critério GO (fonte, L53):** "Política subtree/cherry-pick; tests sandbox IPC verde en CI GestiaPH". Dono: CTO. Épica: "Acta sync 60d". **Critério obsoleto** sob ADR-014 (sem fork em subtree). Sob ADR-021, o modelo é container em repo separado, não subtree.
- **Falta para cumprido:**
  - Política subtree/cherry-pick: não existe (e o modelo é superseded).
  - Testes sandbox IPC em CI GestiaPH: não encontrados; `apps/desktop/` inexistente.
  - Acta de sync a cada 60d: não existe.
- **Decisão CEO necessária:** sim. Pergunta exata: "Retira G-DESKTOP-NIGHTLY-SYNC do escopo (ADR-014 sem fork) ou substitui por critério de imagem container (ADR-021), dependente de licença comercial?"
- **Ação externa:** **[EXTERNO]** titular da licença upstream (PolyForm NC) para qualquer sync de fork em uso comercial; responsável CTO + Legal.
- **Pronto para desenvolver quando liberado:**
  - Se retirado: nenhum desenvolvimento; registrar retirada em ADR pelo CEO.
  - Se substituído por ADR-021: critérios de imagem reprodutível (build com seccomp e no-new-privileges; sem Postgres de negócio no container); teste de compose; teste de ausência de tools fora de v1.
  - ADR: **existente** ADR-021 (status a confirmar). **A criar**: nenhum agora.
- **Riscos abertos (máx. 3):**
  1. Manter o gate como está faz parecer que existe fork a sincronizar; não existe.
  2. Sync de fork sob PolyForm NC em uso comercial é violação de licença.
  3. Sem retirada formal, o gate bloqueia M40 por critério impossível.

## Backlog de desenvolvimento preparado

Sem código. Todos dependem de liberação do gate correspondente. Épicas seguem o mapa de ADRs; "E5" e "E6" são as épicas da fonte. Itens sem épica confirmada estão marcados.

- **AGENTES-1** | Gate: G-AGENT-OS | Entregável: modelo `AiRun` e `ToolCall` append-only, com RLS por tenant e `coproperty_id` | Dependência: ADR-013 §3; ADR-001 | Épica: E5 (GAOS G1)
- **AGENTES-2** | Gate: G-AGENT-OS, G-OPENBOT-PLUGIN | Entregável: registro único de tools em `packages/contracts` (Zod), consumido por API e plugin (remove duplicação de `tools.ts:4–10`) | Dependência: ADR-015 (registro compartilhado) | Épica: E5
- **AGENTES-3** | Gate: G-AGENT-OS | Entregável: fila/jobs com pause e cancel (AOS-01, AOS-02) sobre Redis streams | Dependência: AGENTES-1 | Épica: E5 (GAOS G1)
- **AGENTES-4** | Gate: G-AGENT-OS, G-OPENBOT-PLUGIN | Entregável: validação de credencial no `handleMcpPost` antes de `initialize` e `tools/list` (substitui `isAuthorizedMcp`) | Dependência: AGENTES-5 ou AGENTES-6 (decisão CEO de credencial) | Épica: E5
- **AGENTES-5** | Gate: G-OPENBOT-PLUGIN | Entregável: PAT `gpt_*` (emissão, hash, rotação 90d, revogação); `POST /v1/agents/pat` e `GET /v1/agents/scopes` (planejados em `integracion-openbot-plugin.md`) | Dependência: decisão CEO de credencial; bearer no Better Auth | Épica: E5
- **AGENTES-6** | Gate: G-OPENBOT-PLUGIN | Entregável: OAuth 2.0 PKCE e registro dinâmico reais, substituindo os 501 de `handlers.ts:144` e `app.ts:202–218` | Dependência: decisão CEO; AGENTES-4 | Épica: E5
- **AGENTES-7** | Gate: G-OPENBOT-PLUGIN | Entregável: stubs `tools.ts:24–36` retornam `not_implemented` até M5/M8 existirem; sem zero ou lista vazia como dado | Dependência: M5 e M8 (dados reais) | Épica: E5
- **AGENTES-8** | Gate: G-OPENBOT-PLUGIN | Entregável: allowlist de `module` no servidor para `open_portal_pin` (`tools.ts:59`) | Dependência: nenhuma | Épica: E5
- **AGENTES-9** | Gate: G-AGENT-OPS | Entregável: `ApprovalRequest` com prazo e dono, e kill switch por módulo e tenant | Dependência: AGENTES-1; parecer [EXTERNO] não bloqueia a implementação do mecanismo, só os valores | Épica: E5 (GAOS G1)
- **AGENTES-10** | Gate: G-AGENT-OPS | Entregável: regra configurável de franjas (Ley 2300 art. 3, festivos CO) para cobrança e recordatorios; `blocked_by_schedule` | Dependência: parecer [EXTERNO] Legal sobre aplicação a PH; AGENTES-9 | Épica: E3 (cobrança M8)
- **AGENTES-11** | Gate: G-AGENT-OPS | Entregável: lista HUMAN_ONLY (ADR-019 §3) refletida como tools negadas | Dependência: AGENTES-2 | Épica: E5
- **AGENTES-12** | Gate: G-IA | Entregável: ADR de provedor LLM e RAG (a criar após decisão CEO; não criar agora) | Dependência: contrato [EXTERNO]; ADR-008 | Épica: E6
- **AGENTES-13** | Gate: G-IA | Entregável: RAG por tenant (leitura, citação obrigatória) sobre M16 publicado | Dependência: AGENTES-12; M16 | Épica: E6
- **AGENTES-14** | Gate: G-IA | Entregável: HITL obrigatório em PQRS (`AiSuggestion` com `accepted_by_user_id`) e bloqueio de tema legal/fiscal sem plantilla | Dependência: ADR-008 accepted; parecer [EXTERNO] Legal sobre plantillas | Épica: E6
- **AGENTES-15** | Gate: G-IA | Entregável: harness de avaliação offline com casos es-CO | Dependência: AGENTES-13 | Épica: E6
- **AGENTES-16** | Gate: G-DESKTOP-CLIENT | Entregável: spike de login Better Auth via deep link e WebView allowlist em `apps/desktop/` (re-escopo de S3–S5) | Dependência: decisão CEO de stack (Tauri vs Electron) | Épica: E5
- **AGENTES-17** | Gate: G-DESKTOP-NIGHTLY-SYNC | Entregável: se retirado, nenhum item; se substituído por ADR-021, pipeline de imagem container com seccomp e no-new-privileges | Dependência: decisão CEO; licença comercial [EXTERNO] | Épica: a confirmar
- **AGENTES-18** | Gate: G-OPENBOT-PLUGIN | Entregável: teste de catálogo (`test:mcp-catalog`) e teste de cross-coproperty na credencial do agente | Dependência: AGENTES-5 ou AGENTES-6; staging (S-OPENBOT-1) | Épica: E5
- **AGENTES-19** | Gate: G-AGENT-OS | Entregável: limites de plano `max_parallel_runs` e `max_tokens_day` (ADR-013 §3) | Dependência: valores de plano [CEO/CFO] | Épica: E5

## Pendências para o CEO

1. **[CEO] Licença e fork (ADR-021):** aceitar o fork OpenBot como container (ADR-021, accepted no frontmatter) ou manter a exclusão do ADR-014? Pergunta: "Qual modelo vale para o agente OpenBot: plugin host (ADR-015) ou container fork (ADR-021)? Se fork, aceita que o GA fica bloqueado até licença comercial do titular (PolyForm NC)?" Resolver também o status contraditório de ADR-021 (accepted x proposed).
2. **[CEO] Estados canônicos e critérios obsoletos:** aprova `aberto` para G-IA, G-AGENT-OS, G-AGENT-OPS e G-DESKTOP-*, e `en progreso` para G-OPENBOT-PLUGIN? Retira formalmente os critérios de fork de G-DESKTOP-CLIENT e G-DESKTOP-NIGHTLY-SYNC (ADR-012 superseded)? Define o status de ADR-008 (proposed x accepted)?
3. **[CEO] Credencial do agente e código fora do mandato:** qual modelo de credencial (PAT `gpt_*`, OAuth PKCE, ou ambos)? E o código já existente em `apps/api/src/integrations/agents/` e `packages/openbot-plugin/` (introduzido em `cc84723`) está fora do mandato "código só na E0": manter como spike registrado, congelar, ou remover?

Externos (não são pendência CEO, mas bloqueiam): asesor jurídico sobre Ley 2300 para PH (Art. 1), Ley 527, Ley 1581, GPL/AGPL e copy es-CO do marketplace; titular da licença OpenBot; contrato de provedor LLM com cláusula de não treino; staging para S-OPENBOT-1.
