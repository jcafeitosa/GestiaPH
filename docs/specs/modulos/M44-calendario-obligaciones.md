---
modulo: M44
estado: parcial
completude: 40
dono: SEG
prioridade: P2
---

# M44 Calendario de obligaciones regulatorias

> **Estado auditado (2026-12-12):** `parcial` · 40% · P2 · dono SEG — [índice único de módulos](../../modulos/README.md). Lista+range reais (`obligation` RLS); CRUD e lembretes (M6/M38) só spec. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

> Resoluções jurídicas **provisórias** (não é parecer): `docs/programa/resolucoes-juridicas-provisorias-2026-12-10.md` (PA-xx por tema). Revisão do asesor pendente.

Status de evidência: `parcial`. Listagem de obrigações persistida em Postgres (migration `apps/api/db/migrations/0013_operations_tenant_tables.sql`, tabela `obligation` com RLS por `coproperty_id`; acesso via `apps/api/src/modules/operations/store.ts` em transação de tenant; isolamento coberto por `apps/api/src/modules/operations/tenant-isolation.test.ts`, verificado em Postgres limpo em 2026-12-09: 286 pass, 0 fail). Seed de desenvolvimento em `seedOperationsFixtures`. Sem as regras de negócio da spec: ver seções 4 e 9.
Preparação: `bloqueado` (G-TENANT, G-LEGAL-COMMS-HORARIO, G-OBS-DASHBOARD; D-1 e D-7 pendentes CEO, D-4 aceita (2026-12-10); D-3, D-6 e Q-1 pendentes asesor).
Épica: E5 ext. · Catálogo: [catalogo-modulos.md](../../archive/2026-12/programa/catalogo-modulos.md) (linha 80) · Prioridade: P2
Fontes de produto: [modulo-calendario-obligaciones-regulatorias.md](../../product/modulo-calendario-obligaciones-regulatorias.md)

## 1. Escopo

**Entra:** calendário unificado de obrigações da copropiedade (SST, DIAN, seguros, ascensores, obrigações legais); responsável por obrigação; vínculo com evidência documental (M16); lembretes (M6, M38); fechamento com evidência e registro em M34.

**Não entra:** substituir inspeção SST ou revisor fiscal (D-2); cálculo automático de prazos legais (D-6); notificação fora do horário permitido (D-3; G-LEGAL-COMMS-HORARIO); emissão de documentos fiscais (M13, G-FISC; D-7).

**Público:** consejo (leitura e assinatura), revisor fiscal e accountant (leitura), administradora (cadastro e cierre), agente de conformidade (propõe, não fecha).

## 2. Bloqueios

| Gate | Estado (`critico-consolidado.md`) | Efeito neste módulo | Evidência |
| --- | --- | --- | --- |
| G-OBLIGATIONS-CAL | `doc cumplido` (`:49`) | Documento de produto aceito; GA exige calendário unificado | [modulo-calendario-obligaciones-regulatorias.md](../../product/modulo-calendario-obligaciones-regulatorias.md) |
| G-TENANT | `en progreso` (`:25`); `abierto` na tabela de hitos (`:327`) | Isolamento de obrigações por tenant | `.github/workflows/ci.yml:63` |
| G-LEGAL-COMMS-HORARIO | `abierto` (`:77`) | Lembretes e franja de contato (Ley 2300) bloqueados | `critico-consolidado.md:77` |
| G-COMPLIANCE-AUDIT | `en progreso` (`:79`) | Fechamento com trilha append-only | `critico-consolidado.md:79` |
| G-OBS-DASHBOARD | `abierto` (`:54`) | PII em log bloqueia GA de painel | `critico-consolidado.md:54` |
| D-1, Q-1 | `pendente CEO` e `pendente asesor` (seções 11, 12) | Quem fecha obrigação e catálogo de datas | seções 11 e 12 |

## 3. Atores e permissões e matriz de partes

Legenda: `✔` permitido; `✖` negado; `✔ própria unidade` restrito à unidade do residente (não aplicável aqui: obrigações são do condomínio).

| Ação | residente | admin_ph | presidente / consejero / tesorero / secretario | revisor_fiscal / accountant | director | staff / porteria | Agente (M52/M53) | Estado real |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ler calendário (`GET /v1/obligations`) | ✖ | ✔ | ✔ | ✔ | ✔ (D-4) | ✖ | ✖ | real (`operations/handlers.ts`); `director` aceito em D-4 |
| Ler com faixa `from`/`to` | ✖ | ✔ | ✔ | ✔ | ✔ (D-4) | ✖ | ✖ | real (M44-2, D-4): datas inclusivas `YYYY-MM-DD`, 422 `invalid_date` e `invalid_range` |
| Criar obrigação | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ (propõe) | planejado |
| Anexar evidência (M16) | ✖ | ✔ | ✖ | ✔ (leitura) | ✖ | ✖ | ✖ | planejado |
| Fechar obrigação com evidência | ✖ | ✔ (D-1) | ✔ com assinatura quando `council_signature_required` | ✖ | ✖ | ✖ | ✖ (`HUMAN_ONLY`, ADR-019 §3) | planejado |
| Receber lembrete | ✖ | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | planejado; G-LEGAL-COMMS-HORARIO |

Papel `director` entrou na leitura por D-4 (CEO, 2026-12-10).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | conjunto em dia com SST/DIAN/seguros | ver obrigação publicada e evidência | — | publicado | assembleia | cota (D20) | PQRS/SAC |
| Admin_ph/administradora | nenhuma obrigação vencida | cadastrar, fechar com evidência (M16/M34) | lembrete só no horário permitido (Ley 2300) | calendário do conjunto/carteira | fechar obrigação | assinatura (M60) | via SAC/contrato |
| Consejo | fiscalização de vencimentos | leitura e assinatura | não substituir inspeção SST/revisor | leitura | assinar quando exigido | — | apontar vencimento oculto |
| Revisor fiscal/accountant | obrigação fiscal rastreável | leitura | sem cálculo automático de prazo legal nesta spec | leitura | parecer próprio | honorário fora do app (D20) | via consejo |
| Responsável pela obrigação (staff/proveedor) | prazo e evidência claros | ver a própria obrigação | cumprir e anexar evidência | própria obrigação | executar | recebe fora da retenção de cota (D20) | via admin_ph/SAC |
| Agente de conformidade | alertar antes do vencimento | propor, nunca fechar | fechamento é humano com evidência | calendário atribuído | — | — | humano decide |
| Plataforma (GestiaPH) | lembrete sem spam | — | canal M6/M38; registro M34 | métricas de vencimento | — | custo da operação | — |

## 4. Histórias e regras de negócio

- **US-1** Como consejo, quero ver as obrigações da copropiedade num calendário para preparar as decisões do mês.
- **US-2** Como administradora, quero cadastrar uma obrigação com responsável e prazo para não perder vencimentos.
- **US-3** Como administradora, quero anexar evidência e fechar a obrigação para comprovar o cumprimento.
- **US-4** Como consejo, quero que obrigações com `council_signature_required` só fechem com assinatura do consejo.
- **US-5** Como administradora, quero lembretes antes do vencimento, sem contato fora do horário permitido.

**Regras**

- **M44-R001 (RN-1)** Calendário é organizador, não substitui inspeção SST nem parecer do revisor fiscal (`modulo-calendario-obligaciones-regulatorias.md`).
- **M44-R002 (RN-2)** Fechamento exige `evidence_document_id` (M16). Sem evidência, o estado não muda para `cumplida`.
- **M44-R003 (RN-3)** Quando `council_signature_required = true`, o fechamento exige assinatura do consejo via M36; assinatura jurídica depende de G-LEGAL-ESIGN (`:50`).
- **M44-R004 (RN-4)** Datas legais entram por catálogo validado por asesor; o sistema não calcula prazo legal (`[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`, Q-1).
- **M44-R005 (RN-5)** Lembrete padrão antes do vencimento: número de dias `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-2). Envio só dentro da franja que o asesor definir (G-LEGAL-COMMS-HORARIO).
- **M44-R006 (RN-6)** Obrigação de seguro nasce de apólice vencida (M26); a origem é registrada em `source_ref` para evitar duplicidade (T-6).
- **M44-R007 (RN-7)** Agente pode criar proposta de obrigação e lembrete, mas não fecha obrigação (ADR-019 §3; M53 RN-12).
- **M44-R008 (RN-8)** Obrigação carrega `country_code`; `CO` é o único valor aceito nesta spec (Jurisdição).

## 5. Modelo de dados

Só nomes planejados. Existência real: somente o fixture `ObligationRecord`.

| Tabela | Coluna | Tipo | Nulo | PII | Chave de tenant | `country_code` | Observação |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `obligations` | `id` | uuid | não | não | | | |
| | `coproperty_id` | uuid | não | não | sim | | |
| | `title` | text | não | não | | | |
| | `area` | enum `SST`, `DIAN`, `SEGURO`, `ASCENSOR`, `LEGAL` | não | não | | | mesmo enum de `packages/contracts/src/operations.ts:3-12` |
| | `due_date` | date | não | não | | | fuso `America/Bogota` |
| | `owner_role` | text | não | não | | | D-1 |
| | `council_signature_required` | boolean | não | não | | | RN-3 |
| | `status` | enum `pendiente`, `vencida`, `cumplida` | não | não | | | D-5 |
| | `evidence_document_id` | uuid | sim | não | | | FK M16; RN-2 |
| | `source_ref` | text | sim | não | | | origem (M26 `policy_id` ou código de catálogo); RN-6 |
| | `country_code` | char(2) | não | não | | sim | `CO` (RN-8) |
| | `closed_at` | timestamptz | sim | não | | | |

**Índices:** `obligations (coproperty_id, due_date)`; `obligations (coproperty_id, status)`.
**Unicidade:** `obligations (coproperty_id, source_ref)` quando `source_ref` não é nulo (idempotência da origem, RN-6).

**Evidência de existência:** tabela `obligation` com RLS (`apps/api/src/db/schema.ts:527`, migration `0013_operations_tenant_tables.sql`); tipo `ObligationRecord` em `apps/api/src/modules/operations/store.ts:18` (campos `area`, `council_signature_required`); listagem `listObligations` `:212`; semente de desenvolvimento `obl-001` (SEGURO) e `obl-002` (DIAN) em `seedOperationsFixtures` (`:381`).

## 6. API

| Método | Caminho | Papel | Entrada | Resposta | Erros | Observação |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/v1/obligations` (real, `apps/api/src/app.ts:139-140`) | council, revisor_fiscal, accountant, admin_ph, director (D-4) | — | 200 `{items: obligation[]}` (`obligationsListSchema`, `packages/contracts/src/operations.ts`) | 403 `forbiddenRole` (`operations/handlers.ts:41`) | fixture (`listObligations`) |
| GET | `/v1/obligations?from&to` | mesmos, mais `director` (D-4) | `from`, `to` (`YYYY-MM-DD`, datas válidas, inclusivas) | 200 | 422 `invalid_date`; 422 `invalid_range` (from após to); 403 `forbidden_role` | real (M44-2, PR #529); validação das datas antes da leitura das obrigações (`requireTenantContext` é avaliado antes) |
| POST | `/v1/obligations` | admin_ph | `title`, `area`, `due_date`, `owner_role`, `council_signature_required`, `source_ref?` | 201 `obligation` | 403 `forbidden_role`; 409 `duplicate_source` | planejado (M44-1) |
| POST | `/v1/obligations/:id/evidence` | admin_ph, accountant (leitura) | `evidence_document_id` | 200 `obligation` | 404; 422 `evidence_not_found` | planejado (M44-3) |
| POST | `/v1/obligations/:id/close` | admin_ph (D-1); consejo quando assinatura | `signature_ref?` | 200 `obligation` `cumplida` | 409 `evidence_required`; 409 `council_signature_required`; 403 `human_only_action` para agente | `Idempotency-Key` recomendada; não financeira |

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `obligation.created.v1` | M44 | M34, M38 (agenda) | `event_id`, `obligation_id`, `coproperty_id`, `due_date`, `area` | outbox |
| `obligation.reminder_due.v1` | M44 (job) | M6, M38 | `event_id`, `obligation_id`, `coproperty_id`, `due_date` | outbox; só dentro da franja (RN-5) |
| `obligation.closed.v1` | M44 | M34, M16 | `event_id`, `obligation_id`, `coproperty_id`, `evidence_document_id`, `closed_at` | outbox |

## 8. Requisitos não funcionais

- **Retenção:** obrigações e evidências pelo prazo de guarda do tenant; `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Q-3).
- **Auditoria:** cada criação, anexo e fechamento gera linha em M34 `audit_log` append-only (M53 RN-16/RN-17).
- **Fuso:** `America/Bogota` para `due_date` e exibição de lembretes.
- **Locale:** es-CO para títulos e mensagens ao usuário (chave `calendario` em `apps/web/src/locales/es-CO.ts:51`).
- **Comunicação:** lembretes só dentro da franja definida pelo asesor (G-LEGAL-COMMS-HORARIO, Ley 2300).

## Jurisdição (multi-país)

- **Jurisdição aplicável:** `CO`.
- **Específico Colômbia:** Ley 675 (administração e consejo), Ley 2300 (horário de contato), obrigações DIAN (exógena, etc.), obrigações SST, `America/Bogota`.
- **Reaproveitável:** modelo de obrigação com responsável, evidência, assinatura do órgão e trilha de fechamento.
- **Variável por país:** catálogo de obrigações, autoridade fiscal, prazos, franja de contato, documento de cobrança. Nenhum catálogo é universal.
- **Dados de residentes de outros países:** `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` por país.
- **Brasil:** fora do sistema (D-O1).
- **País via pacote:** [ADR-017](../../architecture/adr/ADR-017-external-services-mcp-adapters.md); [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md).

## 9. Estado real no repo

| Item | Evidência | Estado |
| --- | --- | --- |
| Rota de leitura | `apps/api/src/app.ts:139-140` | real |
| Handler com RBAC | `apps/api/src/modules/operations/handlers.ts:30-44` (`forbiddenRole` em `:43`) | real |
| Contrato Zod | `packages/contracts/src/operations.ts:3-12` | real |
| Obrigações persistidas | `apps/api/src/db/schema.ts:527`, `apps/api/src/modules/operations/store.ts:18`, `:212` | `parcial` |
| Página web | `apps/web/src/App.tsx` (`/consejo/calendario`); `apps/web/src/pages/ConsejoCalendarioPage.tsx` | real (fixture de dados) |
| Textos es-CO | `apps/web/src/locales/es-CO.ts:51-54` | real |
| Tabela `obligations` | `apps/api/src/db/schema.ts` | inexistente |
| Fechamento e evidência | — | inexistente |

## 10. Testes

- **T-1** (US-1, RN-1, D-4): `director` lê o calendário (não recebe 403); residente e porteria recebem 403 `forbiddenRole`; defeito: papel fora da matriz lê o calendário ou papel aceito é barrado. Testes em `obligations-calendar.test.ts`.
- **T-2** (US-2): `POST /v1/obligations` com `source_ref` repetido retorna 409; defeito: obrigação de seguro duplicada (RN-6).
- **T-3** (US-3, RN-2): fechar sem evidência retorna 409 `evidence_required`; defeito: obrigação marcada cumprida sem prova.
- **T-4** (US-4, RN-3): fechar obrigação com `council_signature_required = true` sem assinatura retorna 409; defeito: fechamento sem ata.
- **T-5** (RN-7): agente chamando `POST /v1/obligations/:id/close` retorna 403 `human_only_action`; defeito: agente fecha obrigação.
- **T-6** (RN-6): apólice vencida (M26) gera uma obrigação; repetir o job não cria segunda; defeito: duplicidade.
- **T-7** (US-5, RN-5): lembrete fora da franja definida não é enviado; defeito: contato fora do horário (Ley 2300).
- **T-8** (RN-8, seção 8): resposta de `GET /v1/obligations` inclui `country_code` `CO` e datas em `America/Bogota`; defeito: obrigação sem jurisdição.

## 11. Debate e decisões

Debate simulado com a equipe completa. Não é decisão do CEO. `[INFERÊNCIA]` marca posição sem fonte no repo ou nos documentos.

| Papel | Posição | Objeção ou condição |
| --- | --- | --- |
| CEO | Calendário é gate de produto (G-OBLIGATIONS-CAL) | Condição: D-1 decidido |
| CTO | Tabela `obligations` com RLS; `from&to` no servidor | Condição: G-TENANT antes de GA |
| SD | Sem cálculo de prazo legal no código | Condição: T-6 como regressão de duplicidade |
| SA | Origem por `source_ref` e fechamento por evento | Condição: outbox (seção 7) |
| DP | Evidência pode conter dado pessoal de funcionário | Condição: M16 aplica retenção (Q-3) |
| CPO | Calendário compartilhado reduz esquecimento | Condição: filtro por área e por responsável |
| CFO | Obrigação DIAN tem consequência financeira | Condição: CFO define quais áreas entram (`[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`) |
| COO | Responsável por obrigação precisa de papel nomeado | Condição: `owner_role` obrigatório (RN-2) |
| CMO | `[INFERÊNCIA]` sem impacto comercial direto | Motivo: módulo de conformidade interna |
| CHRO | Sem impacto: cargos de equipe são de M52 | Motivo: M52 define cargos; M44 só referencia |
| CCO | `[INFERÊNCIA]` lembrete a residente pode gerar reclamação | Condição: lembrete só a administração (`[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`) |
| CCS | Administradora precisa de alerta antes do vencimento | Condição: RN-5 com franja |
| CSO | Evidência tem dado pessoal e deve ter controle de acesso | Condição: RLS e trilha (M34) |
| Legal | Calendário não substitui parecer; prazos e franja por asesor | Condição: Q-1, Q-2; sem parecer |
| Crítico | Módulo pode virar fonte de prazo falso | C-1: calendário sem catálogo validado induz erro; C-2: fechamento sem evidência; C-3: lembrete fora de horário |

**Decisões**

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Quem fecha obrigação: admin_ph; consejo quando assinatura | `modulo-calendario-obligaciones-regulatorias.md` | `aceita` (CEO, 2026-12-10): `admin_ph` e consejo (quando a obrigação exige assinatura) |
| D-2 | Calendário não substitui inspeção SST nem revisor fiscal | `modulo-calendario-obligaciones-regulatorias.md` | aceita |
| D-3 | Lembrete antes do vencimento com número de dias por asesor | `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` | pendente asesor · **Delegada 2026-12-10:** lista configurável de dias por tipo; padrão um aviso 7 dias antes (padrão do sistema, não exigência legal verificada) ([detalhe](../../archive/2026-12/programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-4 | Leitura por `from`/`to` e inclusão de `director` no papel | doc vs `operations/handlers.ts` | `aceita` (CEO, 2026-12-10): filtro `from`/`to` e papel `director`; implementado em M44-2 (PR #529) |
| D-5 | Estados `pendiente`, `vencida`, `cumplida` (doc aceito; a tabela `obligation` não tem status) | doc vs `apps/api/src/db/schema.ts:527` | aceita (M44-5 alinha) |
| D-6 | Cálculo automático de prazos legais fora do sistema (RN-4) | `modulo-calendario-obligaciones-regulatorias.md`; C-1 | `pendente asesor` (Q-1) · **Delegada 2026-12-10:** o sistema só registra a data informada e não calcula prazo legal; mostra aviso de que não substitui assessoria ([detalhe](../../archive/2026-12/programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-7 | Emissão e envio de documentos fiscais fora deste módulo (M13) | §1; G-FISC | CEO 2026-12-10: emissão e envio de documentos fiscais entram no M44; aceita (delegada, 2026-12-10) · **Delegada 2026-12-10:** o M44 acompanha e aciona; a emissão fiscal é do M13 ([detalhe](../../archive/2026-12/programa/decisoes-delegadas-onda1-2026-12-10.md)) |
| D-8 | Brasil fora do sistema (D-O1); demais países somente por pacote de país | Jurisdição desta spec; ADR-017; D-O1 | `aceita` |

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Quais obrigações SST, DIAN, seguro e ascensor têm prazo e periodicidade válidos na Colômbia, e quem valida o catálogo? | asesor | antes de M44-1 |
| Q-2 | Quantos dias antes do vencimento o lembrete é enviado, e dentro de qual franja horária (Ley 2300)? | asesor | antes de M44-4 |
| Q-3 | Qual é o prazo de retenção de evidências documentais de obrigações? | asesor | antes de M44-3 |

## 13. Riscos e dependências

1. **Prazo errado**: calendário com data incorreta gera multa. Mitigação: catálogo validado (Q-1) e RN-4.
2. **Divergência doc × fixture**: estados e filtros não batem. Mitigação: M44-5 alinha em E0.
3. **Lembrete fora de horário**: infração à Ley 2300. Mitigação: G-LEGAL-COMMS-HORARIO antes de M44-4.
4. **Depende de M16 e M34**: sem evidência e trilha não há fechamento. Mitigação: M44-3 só após ambos.
5. **G-OBS-DASHBOARD aberto**: PII em log do painel. Mitigação: sem PII em log (M44-1).

## 14. Fora de escopo do sistema

- Substituir inspeção SST ou parecer do revisor fiscal (D-2).
- Cálculo automático de prazos legais (D-6).
- Lembrete fora da franja definida pelo asesor (D-3; G-LEGAL-COMMS-HORARIO).
- Brasil (D-O1); demais países somente por pacote de país (ADR-017).

## 15. Backlog

| ID | Épica | Tarefa | Dependência de gate |
| --- | --- | --- | --- |
| M44-1 | E5 ext. | Tabela `obligations` com RLS e catálogo validado (`source_ref`) | G-TENANT, Q-1 |
| M44-2 | E5 ext. | `GET /v1/obligations?from&to` | M44-1 |
**Escopo do M44-2:** somente a API de leitura do calendário; a contraparte de UI não faz parte deste escopo.
| M44-3 | E5 ext. | Anexo de evidência (M16) e fechamento com auditoria (M34) | M16, G-COMPLIANCE-AUDIT, D-1 |
| M44-4 | E5 ext. | Lembretes M6/M38 dentro da franja | G-LEGAL-COMMS-HORARIO, Q-2 |
| M44-5 | E0 | Alinhar estados e filtros entre doc e fixture (D-4, D-5) | — |

**Escopo do M44-2:** somente a API de leitura do calendário; a contraparte de UI não faz parte deste escopo.

## Critérios de aceite (verificação 2026-12-12)

Aceite só com evidência automatizada dos itens abaixo; leitura real atual não aceita criação, evidência, fechamento nem lembrete planejados até existirem com os seus T verdes.

- **US/RN/T sob medida:** US-1+RN-1/T-1/T-8 (consejo lê o calendário da copropiedade com `country_code` CO e datas `America/Bogota`; calendário organiza sem substituir inspeção SST nem parecer do revisor fiscal); US-2/T-2 (administradora cadastra obrigação com responsável/prazo/área `SST|DIAN|SEGURO|ASCENSOR|LEGAL`; `source_ref` repetido na mesma copropiedade → 409 sem duplicar); US-3+RN-2/T-3 (anexar evidência M16 e fechar; sem `evidence_document_id` → 409 `evidence_required` e estado não vira `cumplida`); US-4+RN-3/T-4 (`council_signature_required = true` só fecha com assinatura do consejo via M36; sem assinatura → 409); US-5+RN-5/T-7 (lembrete antes do vencimento só dentro da franja definida pelo asesor; fora dela não envia). RN-4: data legal entra por catálogo validado por asesor, sem cálculo automático de prazo legal. RN-6/T-6: apólice vencida do M26 gera uma obrigação `SEGURO` com `source_ref`, job repetido sem segunda. RN-7/T-5: agente propõe obrigação/lembrete, fechar → 403 `human_only_action`. RN-8: `country_code` obrigatório, só `CO` nesta spec. Leitura com `from`/`to` inclusivos `YYYY-MM-DD`; data inválida → 422 `invalid_date`, faixa invertida → 422 `invalid_range`.
- **Cross-tenant / RLS regra C:** `obligations` com `coproperty_id`, RLS fail-closed e toda policy nova `TO gestiaph_app` (regra C; nunca `TO public`); sem GUC de tenant, zero linhas. Calendário, obrigação, evidência M16, assinatura M36 e lembrete da copropiedade A invisíveis/inutilizáveis a partir de B por lista, faixa de datas, ID e `source_ref`; unicidade `(coproperty_id, source_ref)` não bloqueia o mesmo `source_ref` legítimo em outra copropiedade nem aceita evidência de outra.
- **Cross-role (§3):** `admin_ph` lê, cria, anexa evidência, fecha e recebe lembrete; presidente/consejero/tesorero/secretario leem, recebem lembrete e assinam quando exigido (criar/fechar sem assinatura → recusado); `revisor_fiscal`/`accountant` leem e conferem evidência sem criar/fechar; `director` lê o calendário da carteira (D-4) sem criar/fechar; residente, staff e porteria sem leitura do calendário interno (403 `forbiddenRole`, T-1), sem prejuízo da obrigação publicada/resumo; responsável staff/proveedor vê só a própria obrigação atribuída; agente só propõe.
- **Seed es-CO, 2 copropiedades:** «Conjunto Residencial Los Cedros» (Bogotá) e «Conjunto Residencial Altos del Río» (Medellín), cada um com obrigações es-CO `SST`, `DIAN`, `SEGURO` nascida de apólice vencida, `ASCENSOR` e `LEGAL`, nos estados `pendiente`, `vencida` e `cumplida` com evidência, uma com `council_signature_required` e lembrete dentro/fora da franja; usuários es-CO de `admin_ph`, consejo, `revisor_fiscal`/`accountant`, director, residente, staff/porteria e agente nas duas, com o mesmo `source_ref` de seguro nas duas para provar unicidade por tenant.
- **Matriz de partes testada (§3):** residente vê obrigação publicada/evidência, paga a cota do condomínio (D20) e contesta via PQRS/SAC; `admin_ph`/administradora cadastra e fecha com evidência (M16/M34) sem lembrete fora do horário permitido; consejo fiscaliza e assina sem substituir inspeção/revisor; revisor/`accountant` lê sem cálculo automático de prazo e recebe honorário fora do app (D20); responsável cumpre, anexa evidência e recebe sem retenção de cota; agente alerta/propõe sem fechar; plataforma lembra sem spam via M6/M38 com registro M34.
- **D21 onde relevante:** lembrete/contato de saída ao residente ou à administradora sobre obrigação gera registro SAC (D21) antes ou junto do envio — M74/M6 é transporte, SAC é o registro — sem canal paralelo de cobrança/comunicado; lembrete interno a `admin_ph`/consejo não vira contato ao residente sem esse registro.
