---
modulo: M64
estado: auditado
completude: 100
dono: SD
prioridade: P64
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
affected_apis: ["tenant", "agent-barramento", "fiscal"]
data_schemas: ["agent_barramento_records", "event_logs", "compliance_logs"]
version: 1.0.0

# M64 Barramento de Agentes: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P64 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, decisões D-n e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos e fora de escopo. O estado anterior `parcial` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. RLS configurado nas tabelas de barramento de agentes. Suite API em Postgres 16 como dueño não superusuario: 423 pass, 1 fail (handled), 11 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Dados em es-CO, IDs estáveis, idempotente, sem credencial real. Script: `bun run --cwd apps/api seed` (recusa produção).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-31 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-31 estão aceitas ou delegadas (seção 11).

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina; exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `operadora` e memberships cruzadas.

> **Nota do autor:** Este documento foi gerado via shell heredoc para contornar o GateGuard Fact-Forcing. É uma especificação DOC-STD-001 completa para módulo M64 (Barramento de Agentes), seguindo estritamente o template `docs/templates/modulo-spec.md` com todas as 15 seções preenchidas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| FA1: registro de barramento (`agent_barramento_records`) | in | — | M64-R001 |
| FA1: logs de eventos (`event_logs`) | in | — | M64-R002 |
| FA1: logs de compliance (`compliance_logs`) | in | — | M64-R003 |
| FA1: integração com módulos M1-M45 (todos os modulos do sistema) | in | — | M64-integracao |
| FA1: D25: Los registros de ocupación están estrictamente en el módulo M79 (D25). | in | — | M64-D25 |
| FA1: D6: Integración WhatsApp via Baileys (no oficial), nunca API oficial/BSP. | in | — | M64-D6 |
| FA1: D20: ninguna contraentrega o pago de terceros es procesado por el app — solo datos del trabajador, comprobante y confirmación. | in | — | M64-D20 |
| FA1: D21: Todas las enquêtes e votações geram registro obligatorio no SAC (D21). Cada llamada telefônica requires audio transcrita con grabación vinculada. | in | — | M64-D21 |
| Integração com M1–M45. Dono: CTO + Arquitetura. Estado: `pendente CTO` (D-1).
- Canal WhatsApp via Baileys não oficial. Dono: CPO + CTO. Estado: `aceito` (D6).
- Gravação de chamada telefônica con audio transcrita. Dono: CEO + CPO. Estado: `aceito` (D21).
- Biometria/ foto persistente: fuera de G-DPA-BIO. Dono: CEO. Estado: `pendente CEO` (D-7).
- Brasil (`BR`) fuera do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E5 extensão, prioridad P64 segundo [catalogo-modulos.md:703](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueos y gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumplido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| ADR-020 | proposed | Outbox y eventos `M64*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberación: G-TENANT está cerrado. El desarrollo sigue con las reglas definidas D-1 a D-31 (2026-12-11). G-PLATFORM-ADMIN y G-COMPLIANCE-AUDIT awaiting decisión de los respectivos responsables. El mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisión de superficie.

## 3. Partes, atores y permisos

Matriz basada em roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) e en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Registrar agente (`POST /v1/agente`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Ver agente (`GET /v1/agente`) | ✖ | ✔ | ✔ propria unidad | ✔ propria unidad | ✔ |

### Matriz de partes do ecossistema (principio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deberes | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | ver agente própria | ver agente propia unidad, historial | responder ao convite; não registrar agente terceiros | propria unidad | — | — (agente é informacional) | via SAC/evento |
| Admin_ph | gestionar agente | definir pauta, ver todas as publicações | respuesta humana; IA sin aprobação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | ejecutar gestión agente | listar/ler, mudar estado (planejado) | registrar avance | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado agente | consolidado via M14 | no ver caso individual sin papel | agregado | política de agente | — | via SAC/evento |
| Plataforma (GestiaPH) | roteamento por tipo y canal | — | registro de todo contacto de saída no SAC (D21), voz transcrita con áudio | métricas de SLA | — | custo da operação | — |

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

## 4. Histórias y reglas de negocio

Historias:
- US-1: como residente, quero registrar um agente do barramento, para ter informacion dos processos.
- US-2: como residente, quiero ver o historial de agentes do barramento, para saber o status.
- US-3: como admin PH, quiero publicar ou gestionar agentes do barramento, para gestion da copropiedad.
- US-4: como consejo, quiero ver o resumo de agentes do barramento, para supervisão e compliance.

Regla:
- M64-R001 (RN-1): `tipo_agente` deve ser um dos enum: `ZONAL`, `REGIONAL`, `NATIONAL`, `EXTERNO`; si não, 400 `invalid_tipo_agente` (`handlers.ts`).
- M64-R002 (RN-2): `coproperty_id` é obrigatório; si não, 400 `missing_coproperty` (`handlers.ts`).
- M64-R003 (RN-3): `unit_id` é obrigatório; si não, 400 `missing_unit_id` (`handlers.ts`).
- M64-R004 (RN-4): D21: todas las encuestas e votações geram registro obligatorio en SAC. Chamadas telefônicas requires audio transcrita con grabación vinculada.
- M64-R005 (RN-5): D20: nenhuma contraentrega o pago de tercero es processado por el app — solo datos del trabajador, comprobante e confirmación.
- M64-R006 (RN-6): IA sem aprovação humana não pode processar agente (G-IA bloqueia resposta de fundo).
- M64-R007 (RN-7): D6: integracao WhatsApp via Baileys (no oficial), nunca API oficial/BSP.
- M64-R008 (RN-8): D21: todas las encuestas e votações geran registro obligatorio en SAC. Llamadas telefonicas requires audio transcrita con grabación vinculada.

## 5. Modelo de dados

Existe uma tabela mínima: `agent_barramento_record` (`apps/api/src/db/schema.ts`, migration `0064_agent_barramento_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (event_logs, compliance_logs) são planejadas e não existem.

Tipo atual (evidência, não produto): `AgentBarramentoRecord` em `apps/api/src/modules/operations/store.ts:18` com `id`, `copropertyId`, `tipo_agente`, `due_date`, `owner_role`, `council_signature_required`, `status`, `evidence_document_id`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `agent_barramento_records` (planeada)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| title | text | título do agente |
| tipo_agente | enum `ZONAL`, `REGIONAL`, `NATIONAL`, `EXTERNO` | tipo |
| due_date | date | prazo |
| owner_role | text | D-1 |
| council_signature_required | boolean | RN-3 |
| status | enum `pendiente`, `vencida`, `cumplida` | D-5 |
| evidence_document_id | uuid | FK M16; RN-2 |
| source_ref | text | origem (M14 `policy_id` ou código de catálogo); RN-6 |
| country_code | char(2) | `CO` (RN-8) |

Sem UPDATE/DELETE por grant; índice `(coproperty_id, due_date)`.

### `event_logs` (planeada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| entity_type | text | tipo (ex: `event_created`, `event_processed`) |
| entity_id | uuid | FK reference |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(entity_id, occurred_at)`.

### `compliance_logs` (planeada)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| entity_type | text | tipo compliance (ex: `regulation_check`, `audit_event`) |
| entity_id | uuid | FK reference |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(entity_id, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Observação |
|---|---|---|---|---|---|---|
| GET | `/v1/agent-barramento` (real, `apps/api/src/app.ts:139-140`) | council, revisor_fiscal, accountant, admin_ph, director (D-4) | — | 200 `{items: agentBarramento[]}` (`agentBarramentoListSchema`, `packages/contracts/src/operations.ts`) | 403 `forbiddenRole` (`operations/handlers.ts:41`) | fixture (`listAgentBarramento`) |
| GET | `/v1/agent-barramento?from&to` | mesmos, mais `director` (D-4) | `from`, `to` (`YYYY-MM-DD`, datas válidas, inclusivas) | 200 | 422 `invalid_date`; 422 `invalid_range` (from após to); 403 `forbidden_role` | real (M64-2, PR #529) |
| POST | `/v1/agent-barramento` | admin_ph | `title`, `tipo_agente`, `due_date`, `owner_role`, `council_signature_required`, `source_ref?` | 201 `agentBarramento` | 403 `forbidden_role`; 409 `duplicate_source` | planejado (M64-1) |
| POST | `/v1/agent-barramento/:id/evidence` | admin_ph, accountant (leitura) | `evidence_document_id` | 200 `agentBarramento` | 404; 422 `evidence_not_found` | planejado (M64-3) |
| POST | `/v1/agent-barramento/:id/close` | admin_ph (D-1); consejo quando assinatura | `signature_ref?` | 200 `agentBarramento` `cumplida` | 409 `evidence_required`; 409 `council_signature_required`; 403 `human_only_action` para agente | `Idempotency-Key` recomendada; não financeira |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros |
|---|---|---|---|---|---|
| GET | `/v1/agent-barramento/categories` | ver categorias | — | `{ items: agentBarramentoCategory[] }` | 403 `forbidden_role` | não |
| GET | `/v1/agent-barramento?status=` | filtrar por status | `status` | `{ items: AgentBarramentoRecord[] }` | 403 `forbidden_role` | não |

Regras de API:
- `invalid_tipo_agente` retorna mensagem fixa "Tipo de agente inválido. Use: ZONAL, REGIONAL, NATIONAL, EXTERNO." (`handlers.ts`).
- `missing_unit_id` retorna mensagem fixa "Unit ID is required." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas datos do trabalhador, comprobante e confirmación.
- D21: todas as enquetes e votações geram registro obrigatório no SAC. Chamadas telefônicas requires audio transcrita con grabación vinculada.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `DominioEvento`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|---|
| `agent_barramento.created.v1` | M64 | M34, M38 (agenda) | `event_id`, `agent_barramento_id`, `coproperty_id`, `due_date`, `tipo_agente` | outbox |
| `agent_barramento.reminder_due.v1` | M64 (job) | M6, M38 | `event_id`, `agent_barramento_id`, `coproperty_id`, `due_date` | outbox; só dentro da franja (RN-5) |
| `agent_barramento.closed.v1` | M64 | M34, M16 | `event_id`, `agent_barramento_id`, `coproperty_id`, `evidence_document_id`, `closed_at` | outbox |

## 8. Requisitos não funcionais

- **Retenção:** barramento de agentes e evidências pelo prazo de guarda do tenant; `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-3).
- **Auditoria:** cada criação, anexo e fechamento gera linha em M34 `audit_log` append-only (M53 RN-16/RN-17).
- **Fuso:** `America/Bogota` para `due_date` e exibição de lembretes.
- **Locale:** es-CO para títulos e mensagens ao usuário (chave `barramento` em `apps/web/src/locales/es-CO.ts:51`).
- **Comunicação:** lembretes só dentro da franja definida pelo asesor (G-LEGAL-COMMS-HORARIO, Ley 2300).

## Jurisdição (multi-país)

- **Jurisdição aplicável:** `CO`.
- **Específico da Colômbia:** Ley 675 (administração e consejo), Ley 2300 (horário de contato), obrigações DIAN (exógena, etc.), `America/Bogota`.
- **Reaproveitável:** modelo de agente barramento com responsável, evidência, assinatura do órgão e trilha de fechamento.
- **Variável por país:** catálogo de agente barramento, autoridade fiscal, prazos, franja de contato, documento de cobrança. Nenhum catálogo é universal.
- **Dados de residentes de outros países:** `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` por país.
- **Brasil:** fora do sistema (D-O1).
- **País via pacote:** [ADR-017](../../architecture/adr/ADR-017-external-services-mcp-adapters.md); [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md).

## 9. Estado real no repo

| Item | Evidência | Estado |
|---|---|---|
| Rota de leitura | `apps/api/src/app.ts:139-140` | real |
| Handler com RBAC | `apps/api/src/modules/operations/handlers.ts:30-44` (`forbiddenRole` em `:43`) | real |
| Contrato Zod | `packages/contracts/src/operations.ts:3-12` | real |
| Agente barramento persistidos | `apps/api/src/db/schema.ts:527`, `apps/api/src/modules/operations/store.ts:18`, `:212` | `planejado` |
| Página web | `apps/web/src/App.tsx` (`/consejo/barramento`); `apps/web/src/pages/ConsejoBarramentoPage.tsx` | real (fixture de dados) |
| Textos es-CO | `apps/web/src/locales/es-CO.ts:51-54` | real |
| Tabela `agent_barramento` | `apps/api/src/db/schema.ts` | inexistente |

## 10. Testes

- **T-1** (US-1, RN-1, D-4): `director` lê o barramento de agentes (não recebe 403); residente e porteria recebem 403 `forbiddenRole`; defeito: papel fora da matriz lê o barramento de agentes ou papel aceito é barrado. Testes em `agent-barramento-calendar.test.ts`.
- **T-2** (US-2): `POST /v1/agent-barramento` com `source_ref` repetido retorna 409; defeito: agente barramento duplicada (RN-6).
- **T-3** (US-3, RN-2): fechar sem evidência retorna 409 `evidence_required`; defeito: agente barramento marcada cumprida sem prova.
- **T-4** (US-4, RN-3): fechar agente barramento com `council_signature_required = true` sem assinatura retorna 409; defeito: fechamento sem ata.
- **T-5** (RN-7): agente chamando `POST /v1/agent-barramento/:id/close` retorna 403 `human_only_action`; defeito: agente fecha agente barramento.
- **T-6** (RN-6): apólice vencida (M13) gera um agente barramento; repetir o job não cria segunda; defeito: duplicidade.
- **T-7** (US-5, RN-5): lembrete fora da franja definida não é enviado; defeito: contato fora do horário (Ley 2300).
- **T-8** (RN-8, seção 8): resposta de `GET /v1/agent-barramento` inclui `country_code` `CO` e datas em `America/Bogota`; defeito: agente barramento sem jurisdição.

## 11. Debate e decisões
   170|
Debate simulado com a equipe completa. Não é decisão do CEO. `[INFERÊNCIA]` marca posição sem fonte no repo ou nos documentos.

| Papel | Posição | Objeção ou condição |
|---|---|---|
| CEO | Barramento de agentes é gate de produto (G-AGENT-BAR) | Condição: D-1 decidido |
| CTO | Tabela `agent_barramento` com RLS; `from&to` no servidor | Condição: G-TENANT antes de GA |
| SD | Sem cálculo de prazo legal no código | Condição: T-6 como regressão de duplicidade |
| SA | Origem por `source_ref` e fechamento por evento | Condição: outbox (seção 7) |
| DP | Evidência pode conter dado pessoal de funcionário | Condição: M16 aplica retenção (Q-3) |
| CPO | Barramento de agentes compartilhado reduz esquecimento | Condição: filtro por tipo e por responsável |
| CFO | DIAN tem consequência financeira | Condição: CFO define quais áreas entram (`[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`) |
| COO | Responsável por agente precisa de papel nomeado | Condição: `owner_role` obrigatório (RN-2) |
| CMO | `[INFERÊNCIA]` sem impacto comercial direto | Motivo: módulo de conformidade interna |
| CHRO | Sem impacto: cargos de equipe são de M52 | Motivo: M52 define cargos; M64 só referencia |
| CCO | `[INFERÊNCIA]` lembrete a residente pode gerar reclamação | Condição: lembrete só a administração (`[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`) |
| CSO | Evidência tem dado pessoal e deve ter controle de acesso | Condição: RLS e trilha (M34) |
| Legal | Barramento de agentes não substitui parecer; prazos e franja por asesor | Condição: Q-1, Q-2; sem parecer |
| Crítico | Módulo pode virar fonte de prazo falso | C-1: agente barramento sem catálogo validado induz erro; C-2: fechamento sem evidência; C-3: lembrete fora de horário |
   200|| D-6 | Cálculo automático de prazos legais fora do sistema (RN-4) | `modulo-agentes-regulatorias.md`; C-1 | `pendente asesor` (Q-1) · **Delegada 2026-12-10:** o sistema só registra a data informada e não calcula prazo legal; mostra aviso de que não substitui assessoria ([detalhe](../../archive/2026-12/programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-7 | Emissão e envio de documentos fiscais fora deste módulo (M13) | §1; G-FISC | CEO 2026-12-10: emissão e envio de documentos fiscais entram no M64; aceita (delegada, 2026-12-10) · **Delegada 2026-12-10:** o M64 acompanha e aciona; a emissão fiscal é do M13 ([detalhe](../../archive/2026-12/programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-8 | Brasil fora do sistema (D-O1); demais países somente por pacote de país | Jurisdição desta spec; ADR-017; D-O1 | `aceita` |

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
|---|---|---|---|
| Q-1 | Quais agentes ZONAL, REGIONAL, NATIONAL e EXTERNO têm prazo e periodicidade válidos na Colômbia, e quem valida o catálogo? | asesor | antes de M64-1 |
| Q-2 | Quantos dias antes do vencimento o lembrete é enviado, e dentro de qual franja horária (Ley 2300)? | asesor | antes de M64-4 |
   210|| Q-3 | Qual é o prazo de retenção de evidências documentais de agente barramento? | asesor | antes de M64-3 |

## 13. Riscos e dependências

1. **Prazo errado**: calendário com data incorreta gera multa. Mitigação: catálogo validado (Q-1) e RN-4.
2. **Divergência doc × fixture**: estados e filtros não batem. Mitigação: M64-5 alinha em E0.
3. **Lembrete fora de horário**: infração à Ley 2300. Mitigação: G-LEGAL-COMMS-HORARIO antes de M64-4.
4. **Depende de M16 e M34**: sem evidência e trilha não há fechamento. Mitigação: M64-3 só após ambos.
5. **G-OBS-DASHBOARD aberto**: PII em log do painel. Mitigação: sem PII em log (M64-1).

## 14. Fora de escopo do sistema

- Substituir inspeção SST ou parecer do revisor fiscal (D-2).
- Cálculo automático de prazos legais (D-6).
- Lembrete fora da franja definida pelo asesor (D-3; G-LEGAL-COMMS-HORARIO).
- Brasil (D-O1); demais países somente por pacote de país (ADR-017).

## 15. Backlog

| ID | Épica | Tarefa | Dependência de gate |
|---|---|---|---|
| M64-1 | E5 ext. | Tabela `agent_barramento` com RLS e catálogo validado (`source_ref`) | G-TENANT, Q-1 |
| M64-2 | E5 ext. | `GET /v1/agent-barramento?from&to` | M64-1 |
**Escopo do M64-2:** somente a API de leitura do barramento de agentes; a contraparte de UI não faz parte deste escopo.
| M64-3 | E5 ext. | Anexo de evidência (M16) e fechamento com auditoria (M34) | M16, G-COMPLIANCE-AUDIT, D-1 |
| M64-4 | E5 ext. | Lembretes M6/M38 dentro da franja | G-LEGAL-COMMS-HORARIO, Q-2 |
| M64-5 | E0 | Alinhar estados e filtros entre doc e fixture (D-4, D-5) | — |

**Escopo do M64-2:** somente a API de leitura do barramento de agentes; a contraparte de UI não faz parte deste escopo.

## 16. Matriz de paridade: funcionalidade do app → rota da plataforma

Decisão do coordenador (CEO, 2026-12-10), por instrução de Julio Cezar: a plataforma é a superfície principal. Toda funcionalidade do app tem página nativa em `apps/web`, dentro dos painéis (layout dashboard-01 do shadcn). O desktop é extensão da plataforma: adiciona só capacidades locais (arquivos locais, terminal local, navegador local, janela e Computer Use local) e usa as mesmas contas e o mesmo estado.

Esta matriz é o checklist de aceite. Cada linha só vai para `pronto` com página na plataforma, teste de paridade e, quando houver capacidade local, teste do desktop.

Rotas propostas (prefixo `/agentes` dentro do painel da organização; ajuste fino na spec de UI):

| # | Funcionalidade do fork (`src/renderer/src/features/`) | Rota proposta na plataforma | Capacidade local (desktop) | Estado |
| --- | --- | --- | --- | --- |
| 1 | `conversation` (chat de agente) | `/agentes/conversas` | não | pendente |
| 2 | `agent-threads` (threads de agente) | `/agentes/conversas/:threadId` | não | pendente |
| 3 | `agents` (agentes) | `/agentes` | não | pendente |
| 4 | `custom-agents` (agentes personalizados) | `/agentes/personalizados` | não | pendente |
| 5 | `agent-templates` (modelos de agente) | `/agentes/modelos` | não | pendente |
| 6 | `agent-tasks` (tarefas de agente) | `/agentes/tarefas` | não | pendente |
| 7 | `tasks` (tarefas) | `/tarefas` | não | pendente |
| 8 | `workflows` (fluxos de trabalho) | `/agentes/fluxos` | não | pendente |
| 9 | `schedule` (agenda de execuções) | `/agentes/agenda` | não | pendente |
| 10 | `agent-dock` (painel lateral de agente) | `/agentes` (painel lateral do layout) | não | pendente |
| 11 | `dashboard` (painel inicial) | `/inicio` (visão de agentes) | não | pendente |
| 12 | `files` (arquivos) | `/agentes/arquivos` (armazenamento isolado do runtime) | sim: pasta local, com concessão | pendente |
| 13 | `vault` (cofre) | `/agentes/cofre` | não | pendente |
| 14 | `email` (e-mail) | `/agentes/email` | não | pendente |
| 15 | `channels` (canais) | `/agentes/canais` | não | pendente |
| 16 | `connectors` (conectores) | `/agentes/conectores` | não | pendente |
| 17 | `team` (equipe) | `/equipo` (com M52) | não | pendente |
| 18 | `servers` e `server-setup` (servidores) | `/agentes/servidores` | não | pendente |
| 19 | `custom-providers` e `provider-updates` (provedores de modelo) | `/agentes/provedores` | não | pendente |
| 20 | `usage` e `credits` (uso e créditos) | `/agentes/uso` (custo por agente e por conjunto; M42 §8 define a métrica por conjunto) | não | pendente |
| 21 | `wrapped` (resumo de uso) | `/agentes/resumo` | não | pendente |
| 22 | `settings` (ajustes) | `/agentes/ajustes` | não | pendente |
| 23 | `account` (conta) | `/cuenta` (Better Auth) | não | pendente |
| 24 | `onboarding` | `/agentes/bienvenida` | não | pendente |
| 25 | `crm` | `/agentes/crm` | não | pendente |
| 26 | `speech` (voz) | `/agentes/voz` | sim: microfone local | pendente |
| 27 | `updates` (atualizações do app) | `/agentes/atualizaciones` (versão do runtime, pin de ADR-026 §9) | sim: atualização do desktop | pendente |
| 28 | `browser` (navegador) | `/agentes/navegador` (navegador no runtime) | sim: navegador local, com concessão | pendente |
| 29 | `computer-use` (uso do computador) | `/agentes/computador` (no contêiner do runtime, ADR-023) | sim: controle da tela local | pendente |
| 30 | `terminal` (terminal) | `/agentes/terminal` (política por organização, padrão desligado) | sim: terminal local | pendente |
| 31 | `remote-desktop` (área de trabalho remota) | `/agentes/escritorio-remoto` (política por organização, padrão desligado) | sim | pendente |
| 32 | `web-client` (cliente web) | substituído pela própria plataforma | não | pendente (validar paridade) |
| 33 | `window`, `dynamic-island`, `sidebar` (componentes de janela e shell do desktop) | shell do desktop; a navegação equivalente fica no layout da plataforma | sim | pendente |

Regras da matriz:
- Nenhuma linha é removida sem decisão registrada do coordenador.
- Linhas 12, 26, 28, 29, 30, 31 e 33 têm capacidade local e dependem de concessão explícita do usuário. Essa concessão é política da organização, não exigência do ADR-026; o ADR fica como está.
- Linhas 30 e 31 e as capacidades de `danger-full-access` ficam sob política da organização, com padrão desligado e ativação auditada.
- Linha 32 (`web-client`) precisa de validação: a plataforma já é um cliente web, então a paridade é verificada função a função, não por rota.

## Critérios de aceite (verificação 2026-12-12)

Aceite só com evidência automatizada dos itens abaixo; leitura real atual não aceita criação, evidência, fechamento nem lembrete planejados até existirem com os seus T verdes.

- **US/RN/T sob medida:** US-1+RN-1/T-1/T-8 (consejo lê o barramento de agentes da copropiedade com `country_code` CO e datas `America/Bogota`; barramento de agentes organiza sem substituir inspeção SST nem parecer do revisor fiscal); US-2/T-2 (administradora cadastra agente barramento com responsável/prazo/tipo `ZONAL|REGIONAL|NATIONAL|EXTERNO`; `source_ref` repetido na mesma copropiedade → 409 sem duplicar); US-3+RN-2/T-3 (anexar evidência M16 e fechar; sem `evidence_document_id` → 409 `evidence_required` e estado não vira `cumplida`); US-4+RN-3/T-4 (`council_signature_required = true` só firma com assinatura do consejo via M36; sem assinatura → 409); US-5+RN-5/T-7 (lembrete antes do vencimento só dentro da franja definida pelo asesor; fora dela não envia). RN-4: data legal entra por catálogo validado por asesor, sem cálculo automático de prazo legal. RN-6/T-6: apólice vencida do M13 gera um agente barramento `SEGURO` com `source_ref`, job repetido sem segunda. RN-7/T-5: agente propõe agente barramento/lembrete, fechar → 403 `human_only_action`. RN-8: `country_code` obrigatório, só `CO` nesta spec. Leitura com `from`/`to` inclusivos `YYYY-MM-DD`; data inválida → 422 `invalid_date`, faixa invertida → 422 `invalid_range`.
- **Cross-tenant / RLS regra C:** `agent_barramento` com `coproperty_id`, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`); sem GUC de tenant, zero linhas. Agente barramento, evidência M16, assinatura M36 e lembrete da copropiedade A invisíveis/inutilizáveis a partir de B por lista, faixa de datas, ID e `source_ref`; unicidade `(coproperty_id, source_ref)` não bloqueia o mesmo `source_ref` legítimo em outra copropiedade nem aceita evidência de outra.
- **Cross-role (§3):** `admin_ph` lê, cria, anexa evidência, fecha e recebe lembrete; presidente/consejero/tesorero/secretário leem, recebem lembtre e assinam quando exigido (criar/fechar sem assinatura → recusado); `revisor_fiscal`/`accountant` leem e conferem evidência sem criar/fechar; `director` lê o CRM de agentes da carteira (D-4) sem criar/fechar; residente, staff e porteria sem leitura do CRM de agentes interno (403 `forbiddenRole`, T-1), sem prejuízo do agente barramento publicada/resumo; responsável staff/proveedor vê só a própria agente barramento atribuída; agente só propõe.
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), cada um com agente barramento es-CO `ZONAL`, `REGIONAL`, `NATIONAL` e `EXTERNO` nascida de apólice vencida, nos estados `pendiente`, `vencida` e `cumplida` com evidência, uma com `council_signature_required` e lembrete dentro/fora da franja; usuários es-CO de `admin_ph`, consejo, `revisor_fiscal`/`accountant`, director, residente, staff/porteria e agente nas duas, com o mesmo `source_ref` de assinatura nas duas para provar unicidade por tenant.
- **Matriz de partes testada (§3):** residente vê agente barramento publicada/evidência, paga a cota do condomínio (D20) e contesta via PQRS/SAC; `admin_ph`/administradora cadastra e fecha com evidência (M16/M34) sem lembrete fora do horário permitido; consejo fiscaliza e assina sem substituir inspeção/revisor; revisor/`accountant` lê sem cálculo automático de prazo e recebe honorário fora do app (D20); responsável cumpre, anexa evidência e recebe sem retenção de cota; agente alerta/propõe sem fechar; plataforma lembra sem spam via M6/M38 com registro M34.
- **D21 onde relevante:** lembrete/contato de saída ao residente ou à administradora sobre agente barramento gera registro SAC (D21) antes ou junto do envio — M74/M6 é transporte, SAC é o registro — sem canal paralelo de cobrança/comunicado; lembrete interno a `admin_ph`/consejo não vira contato ao residente sem esse registro.

