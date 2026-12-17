---
modulo: M46
estado: dominio
completude: 15
dono: DB
prioridade: P2
---

# M46 Secretaría de asamblea (paquete): especificação técnica

> **Estado auditado (2026-12-12):** `dominio` · 15% · P2 · dono DB — [índice único de módulos](../../modulos/README.md). Shell M10+M16+M38+M36; sem tabela própria nem `/v1/secretaria/*`. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status: `spec-only`. Jurisdição: `CO`. Não é parecer jurídico: toda regra de Ley 675, Ley 2300, Ley 527, Ley 1581 e decretos de asamblea virtual fica `[PENDENTE-ASESOR]` até fonte verificada.

Estado de evidência (módulo): `spec-only`. Itens existentes:
- RBAC do consejo: `real`. `apps/api/src/auth/roles.ts:14` (`secretario_consejo`), `:25-30` (`COUNCIL_SHELL_ROLES`), `:45-47` (`hasCouncilShellAccess`).
- Shell e aprovações: `parcial` (M36 no Postgres; widgets M32 `null`). `apps/api/src/modules/council/handlers.ts` (`handleCouncilDashboardSummary`), `apps/api/src/modules/governance/handlers.ts:13-73` (aprovações, voto e rendición com dados em memória).
- Entidades de assembleia, convocatoria e acta: não existem. `apps/api/src/db/schema.ts` não tem tabela de assembleia; não há fixture de assembleia (`domain/dev-fixtures.ts` foi removida).

Preparação: `bloqueado`. Motivo: G-LEGAL-ASM, G-LEGAL-ESIGN e D-1 a D-3, D-5 e D-6 pendentes.

Atribuição de escopo: M46 cobre convocatoria (M10), acta (M10 gera, M16 arquiva) e firma via M36. Prestação de contas (rendición) não é de M46: fica em M32, com resumo de controles em M52 e M53.

## 1. Escopo

M46 é a tela e a orquestração do `secretario_consejo` para o ciclo de assembleia: preparar convocatoria, gerar rascunho de acta, submeter o rascunho à revisão humana e enviá-lo à firma via M36.

Entra:
- Painel de secretaría (DB-D «Gobierno», es-CO) com status de assembleias, convocatorias enviadas, rascunhos de acta pendentes de revisão e status de firma.
- Revisão de rascunho de acta pela presidencia ou pelo revisor fiscal antes do envio à firma (D-3, mapa C-9).
- Consumo de eventos de M10 (`governance.assembly.acta_generated.v1`) e de M36 (`governance.assembly.acta_signed.v1`).
- Agente com mandato para preparar checklist e rascunho, sem envio (RN-9).

Não entra:
- Motor de convocatoria, quórum, votação e acta: M10.
- Arquivo versionado de acta e poderes: M16.
- Firma, envelope, OTP e pacote de evidência: M36 (GestiaPH Sign).
- Prestação de contas e licitações: M32.
- Agenda no Google Workspace: M38, ver D-6.
- Controles de segregação e cruzamento: M53. Equipe e cargos: M52.

Público: `secretario_consejo` (principal), `presidente_consejo` (revisão), `consejero` e `tesorero_consejo` (leitura), `admin_ph` (leitura), `revisor_fiscal` (leitura e trilha, via M34).

Épica do catálogo: E6 ext. (`docs/programa/catalogo-modulos.md:82`). Gate principal: G-LEGAL-ASM (`docs/programa/critico-consolidado.md:29`). Rótulo de linha no catálogo: M46 = shell M10+M16+M38+M36, DB-D.

## 2. Bloqueios

| Gate | Estado | Efeito | Evidência |
| --- | --- | --- | --- |
| G-LEGAL-ASM | `abierto` (D-O3: `critico-consolidado.md:84`, `:111`, `:331`; `:29` e `:132` dizem `en progreso`, sem dossiê datado) | Bloqueia GA de qualquer acta e de convocatoria com texto final. Bloqueia RN-6 | [critico-consolidado.md:84](../../archive/2026-12/programa/critico-consolidado.md) |
| G-LEGAL-ESIGN | `abierto` em `critico-consolidado.md:50` | Bloqueia envio à firma (RN-5, `send-to-signature`) em GA | [ADR-005](../../architecture/adr/ADR-005-firma-electronica-esign.md) |
| G-COUNCIL-SHELL | `doc cumplido` em `critico-consolidado.md:47`; código `parcial` (`council/handlers.ts` — `handleCouncilDashboardSummary`: M36 real, M32 `null`) | Shell do consejo pode ser publicado como `doc`; dados reais não | [critico-consolidado.md:47](../../archive/2026-12/programa/critico-consolidado.md) |
| G-TENANT | `abierto` (D-O3: `critico-consolidado.md:21` diz `en progreso`; `:327` `abierto`) | Sem RLS de assembleia e acta, o vazamento entre conjuntos não é testável (T-9) | [schema.ts](../../../apps/api/src/db/schema.ts) |
| G-COMPLIANCE-AUDIT | `en progreso` em `critico-consolidado.md:79` | Trilha de revisão e envio exige auditoria append-only (RN-7) | [M34](M34-compliance.md) |
| G-AGENT-OPS | `abierto` (D-O3: `critico-consolidado.md:74` diz `en progreso`; `cluster-agentes-integracoes.md:13` `aberto`) | Agente de preparação exige mandato, kill switch e `AiRun` (RN-9) | [M52](M52-equipo-operativo.md) §4.4 |
| G-GOOGLE-WORKSPACE | `abierto` em `critico-consolidado.md:55` | Bloqueia M46-4 (agenda M38) | [M38](M38-google-workspace.md) |
| M10 | Spec existe (`M10-asambleas.md`); rotas `/v1/assemblies*` não existem no código | M46 não tem dados para exibir; M46-2 depende de M10-1 | [M10](M10-asambleas.md) §6 |
| M36 | `fixture` (`M36-firma-aprobaciones.md` l.2) | Não há envelope nem firmante real; `acta_signed` não é emitido | [M36](M36-firma-aprobaciones.md) |
| D-1, D-2, D-3 | `pendente CEO`, `pendente asesor` (ver §11) | Matriz, disclaimer e revisão antes da firma não definidos | §11 |

## 3. Atores e permissões e matriz de partes

Legenda: `✔` permitido; `✖` negado; `✔ leitura` somente leitura; `✔ própria unidad` só como copropietário da própria unidade; `AP` vira `ApprovalRequest` (ADR-019 §2).

| Ação | presidente_consejo | secretario_consejo | consejero | tesorero_consejo | admin_ph | copropietario habilitado | residente | revisor_fiscal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ver painel M46 (assembleias, convocatorias, actas) | ✔ | ✔ | ✔ leitura | ✔ leitura | ✔ leitura | ✖ | ✖ | ✔ leitura |
| Criar convocatoria (chama M10 `convocations`) | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Gerar rascunho de acta (M10 `acta-drafts`) | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Revisar rascunho de acta antes do envio (D-3) | ✔ | ✖ (autor) | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ |
| Enviar acta à firma (M10 `send-to-signature`) | ✖ | ✔ após revisão | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Assinar acta como consejo (M36) | ✔ | ✖ | ✔ | ✔ | ✖ (solicita, não assina) | ✖ | ✖ | ✖ |
| Votar em assembleia | ✔ própria unidad | ✔ própria unidad (D-1) | ✔ própria unidad | ✔ própria unidad | ✖ | ✔ própria unidad | ✖ | ✖ |
| Ver valor de cobrança ou dívida individual no painel | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Exportar trilha de voto (M34) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ (D-3 de M10) |

Regras de papel:
- `secretario_consejo` não assina acta como membro do consejo e não tem voto de consejo (RN-2). Voto como copropietário segue a própria unidade, decisão em D-1.
- `admin_ph` cria solicitud e não firma como consejo: `docs/specs/modulos/M36-firma-aprobaciones.md`, seção de planejado.
- Cargos e mandato de agente não são redefinidos aqui. Cadastro em M52 §3.1 e §4.4.

Agente-first (ADR-019): um agente com mandato de `secretaria` (cargo a cadastrar em M52, D-17) pode preparar checklist, rascunho de convocatoria e rascunho de acta. Não envia convocatoria, não envia acta à firma e não assina (RN-9). Envio passa por `ApprovalRequest` decidido por humano (`presidente_consejo` ou `secretario_consejo`, conforme D-5).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Secretario_consejo | ciclo de assembleia sem retrabalho | painel DB-D, rascunho de acta, enviar à firma M36 | rascunho sempre com revisão humana antes da firma | assembleias e firmas do conjunto | preparar/enviar | — | via presidente |
| Presidente_consejo/revisor fiscal | acta fiel ao decidido | revisar rascunho antes da firma (D-3) | revisão registrada | rascunho e acta | aprovar revisão | — | devolver rascunho |
| Consejo | convocatoria e acta legítimas | ver status e acta firmada | quórum e conflito (M10/M34) | painel de governo | decidir em assembleia | — | impugnar acta |
| Residente/copropietário | ser convocado e ler a acta | convocatoria pelo SAC/app (D21), acta publicada (M16) | voto conforme coeficiente (Ley 675) | convocatoria e acta | votar | cota (D20) | PQRS/assembleia |
| Admin_ph/administradora | assembleia executável | apoiar convocatoria e logística | não alterar acta firmada | status do ciclo | — | assinatura (M60) | via SAC/contrato |
| Agente/IA de acta (M57) | rascunho assistido | propor texto | nunca firmar nem publicar sozinho | rascunho atribuído | — | — | humano revisa |
| Plataforma (GestiaPH) | orquestração sem tabela própria duplicada | — | shell sobre M10+M16+M38+M36 | métricas do ciclo | — | custo da operação | — |

## 4. Histórias e regras de negócio

US-1: Como `secretario_consejo`, vejo o painel de assembleias do meu conjunto com status de convocatoria, rascunho de acta e firma, para acompanhar o ciclo sem abrir o módulo M10.
- M46-R001 (RN-1): o painel mostra apenas dados do `coproperty_id` da sessão. Fonte: `apps/api/src/modules/council/handlers.ts` — `handleCouncilDashboardSummary` (shape atual); ADR de tenant (G-TENANT).
- M46-R008 (RN-8): o painel não exibe cobrança ou dívida individual nem voto individual. Fonte: M10 C-5 (publicar `choice` viola sigilo e Ley 1581); M53 §4.6 (resumo sem nome e sem valor por unidade).

US-2: Como `secretario_consejo`, envio a convocatoria depois que os itens estão cadastrados, para que a convocatoria seja válida.
- M46-R003 (RN-3): prazo mínimo de convocatoria vem de `jurisdiction_rule` (`rule_key='convocation.min_days'`). Valor `[PENDENTE-ASESOR]` (M10 Q-2). Fonte: [M10](M10-asambleas.md) RN-3.
- M46-R004 (RN-4): canal de envio segue M6 e Ley 2300 `[PENDENTE-ASESOR]`. Fonte: [M10](M10-asambleas.md) RN-4.

US-3: Como `secretario_consejo`, gero o rascunho de acta somente com quórum atingido e itens fechados.
- M46-R017 (RN-17) (M10): acta só gera com `quorum_met=true` e itens fechados; senão `422 quorum_not_met`. Fonte: [M10](M10-asambleas.md) RN-17, AC-5.
- M46-R018 (RN-18) (M10): acta contém disclaimer aprovado em G-LEGAL-ASM. Texto final `[PENDENTE-ASESOR]` (D-2).

US-4: Como presidente, reviso o rascunho de acta antes do envio à firma, para que a acta enviada ao consejo não contenha erro de texto ou de quórum.
- M46-R005 (RN-5): `send-to-signature` exige `review_status='approved'` (proposta; D-3). Sem revisão: `422 review_required`. Fonte: mapa de fraude C-9 (acta redigida e enviada à firma sem validação prévia; solução: revisão por presidente ou revisor fiscal antes do envio, M36).
- RN-5a: quem gerou o rascunho não revisa o próprio rascunho. Sem exceção: `409 self_review`. Fonte: M53 RN-1 e RN-6 (papéis distintos em etapas de dinheiro e de aprovação), aplicado por analogia a aprovação de acta (D-3).
- M46-R006 (RN-6): prazo de revisão do consejo (RN-20 de M10, "48 h configuráveis"). Valor e natureza: D-6 de M10.

US-5: Como `secretario_consejo`, acompanho a assinatura da acta até o fim, para saber quando ela está arquivada.
- M46-R007 (RN-7): estados de `acta_draft` (M10): `draft` → `pending_review` (proposta) → `approved` → `sent_to_signature` → `signed`. Transição inválida: `409 invalid_transition`. Evento `governance.assembly.acta_signed.v1` (M36) muda para `signed`. Fonte: [M10](M10-asambleas.md) RN-19, §7.

US-6: Como agente de preparação, preparo checklist e rascunho sem enviar, para reduzir trabalho manual sem decidir por humanos.
- M46-R009 (RN-9): agente com mandato não envia convocatoria nem envia acta à firma; cria `ApprovalRequest` com prazo e dono. Fonte: [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) §2, §3; M52 RN-15 (aprovador humano) e RN-16 (`403 human_only_action`).
- M46-R010 (RN-10): a ação de assinatura como consejo é `HUMAN_ONLY` (ADR-019 §3: firma de acta com validade legal). Agente não assina em nenhum caso.

US-7: Como `secretario_consejo`, não vejo prestação de contas dentro de M46.
- M46-R011 (RN-11): prestação de contas (rendición) é de M32. M46 só mostra o status de rendición como link, sem escrita. Fonte: `apps/api/src/modules/governance/handlers.ts:54-73` (rendicion fixture); [M32](M32-rendicion-licitaciones.md).

Regras de consistência:
- M46-R012 (RN-12): `country_code` é obrigatório em `assembly` e `acta_draft` (M10 §5). Sem `country_code`, o painel não lista o item. Fonte: [M52](M52-equipo-operativo.md) RN-12.
- M46-R013 (RN-13): idempotência. Não há escrita financeira em M46; `Idempotency-Key` não exigida. Unicidade do rascunho por `(assembly_id, version)` (M10 §5).

Nenhuma regra de quórum, mayoría ou número de dias é fixada aqui. Todas dependem de `jurisdiction_rule` e de `[PENDENTE-ASESOR]`.

## 5. Modelo de dados

M46 não cria tabela própria no escopo inicial. Lê entidades de M10: `assembly`, `assembly_item`, `convocation`, `acta_draft`. Todas com `coproperty_id` (chave de tenant, RLS por `app.coproperty_id`, padrão de `apps/api/db/migrations/0001_tenant_rls.sql:8`) e `country_code`. **Dono único (RF-121, reconciliação 2026-12-14):** `acta_draft` (tabela, estados e rotas `acta-drafts`) é do M10; o M46 é dono só do painel e da revisão (`GET /v1/secretaria/overview`, `POST .../acta-drafts/:draftId/review`), que grava `review_status` na tabela do M10.

Proposta de alteração em M10 (dono: M10), com `review_status` para D-3:

| Tabela | Campo | Tipo | Nulo | PII | Tenant key | country_code | Índices / unicidade / idempotência |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `acta_draft` | review_status | text enum | não | não | — | — | `draft`, `pending_review`, `approved`, `returned`; default `draft` |
| | reviewed_by | uuid | sim | sim (identifica pessoa) | — | — | FK `person(id)`; não pode ser igual a `created_by` (RN-5a) |
| | reviewed_at | timestamptz | sim | não | — | — | `America/Bogota` na apresentação |
| | review_reason | text | sim | sim (texto livre) | — | — | obrigatório se `returned` |
| `acta_review_event` | id | uuid | não | não | — | — | PK |
| | acta_draft_id | uuid | não | não | sim (via acta) | — | índice (acta_draft_id, created_at) |
| | coproperty_id | uuid | não | não | sim | — | RLS por `app.coproperty_id` |
| | country_code | char(2) | não | não | — | sim | |
| | actor_id | uuid | não | sim | — | — | |
| | decision | text enum | não | não | — | — | `approved`, `returned`, `reverted` |

`acta_review_event` é append-only (G-COMPLIANCE-AUDIT). Não há atualização nem deleção.

Painel de secretaría é leitura derivada (sem tabela).

## 6. API

Rotas reusadas de M10 (não existem no código; ver [M10](M10-asambleas.md) §6):
- `POST /v1/assemblies/:id/convocations` (`secretario_consejo`, `presidente_consejo`).
- `POST /v1/assemblies/:id/acta-drafts` (`secretario_consejo`).
- `POST /v1/assemblies/:id/acta-drafts/:draftId/send-to-signature` (`secretario_consejo`; precondição RN-5).

Rotas novas de M46 (planejadas):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/secretaria/overview` | presidente, secretario, consejero (leitura), tesorero (leitura), admin_ph (leitura), revisor_fiscal (leitura) | — | 200 `{ assemblies, convocations_status, acta_drafts_pending_review, signature_status, rendicion_link }` | 403 `forbidden_role` |
| POST | `/v1/assemblies/:id/acta-drafts/:draftId/review` | presidente_consejo, revisor_fiscal | `decision` (`approved` ou `returned`), `reason` (obrigatório se `returned`) | 200 `acta_draft` | 403 `forbidden_role`; 409 `self_review` (RN-5a); 409 `invalid_transition`; 422 `review_reason_required` |

Regras de API:
- Sem `Idempotency-Key`: escrita não financeira. Unicidade por constraint (§5).
- Erro segue o formato do repo `{ error: { code, message_es_co } }`.
- Mensagens em es-CO. Exemplo: `message_es_co: "La revisión de la presidencia es obligatoria antes de enviar el acta a firma."`

Nenhum endpoint de M46 expõe dado individual de cobrança (RN-8).

## 7. Eventos

| Evento | Produtor | Consumidores | Campos | Entrega |
| --- | --- | --- | --- | --- |
| `governance.assembly.convened.v1` | M10 | M6 (convocatoria), M46 (painel) | `assembly_id`, `coproperty_id`, `scheduled_at`, `country_code` | outbox |
| `governance.assembly.acta_generated.v1` | M10 | M16 (GOV), M36, M46 | `acta_draft_id`, `document_ref` | outbox |
| `governance.assembly.acta_reviewed.v1` (proposta, D-3) | M46 | M10 (status), M34 (trilha) | `acta_draft_id`, `decision`, `actor_id`, `country_code` | outbox |
| `governance.assembly.acta_signed.v1` | M36 | M10 (status), M16, M34, M46 | `acta_draft_id`, `envelope_ref` | outbox |

Evento de revisão é transacional com a mudança de `review_status` (outbox).

## 8. Requisitos não funcionais

- Retenção: acta, rascunho, revisão e trilha. Prazo `[PENDENTE-ASESOR]` (M10 Q-9 e D-4; Ley 1581). Em M16, GOV é permanente como política planejada, sem validação legal (`docs/specs/modulos/M16-documentos-contratos.md` l.33).
- Auditoria: `acta_review_event` append-only; export auditor via M34 (G-COMPLIANCE-AUDIT).
- Tempo: `America/Bogota` em toda apresentação de data e horário de convocatoria e revisão.
- Idioma: corpo desta spec em pt-BR; UI em es-CO. Textos de UI: "Secretaría de la asamblea", "Pendiente de revisión por la presidencia", "Enviar a firma", "Acta enviada a firma". Termo de administração: "administradora", nunca "síndico".
- Moeda e formatos fiscais: não se aplica. M46 não move dinheiro nem gera documento fiscal. Formatos de data e horário seguem `es-CO` / `America/Bogota`.
- Desempenho: painel com até 100 assembleias por conjunto deve responder em 2 s p95 (`[INFERÊNCIA]`, a validar com dados reais).

## 9. Estado real no repo

Evidência `real` (RBAC):
- `apps/api/src/auth/roles.ts:14`: `secretario_consejo`.
- `apps/api/src/auth/roles.ts:25-30`: `COUNCIL_SHELL_ROLES` (presidente, consejero, tesorero, secretario).
- `apps/api/src/auth/roles.ts:45-47`: `hasCouncilShellAccess`.

Evidência `fixture` (shell e aprovações):
- `apps/api/src/app.ts:124-126`: `GET /v1/council/dashboard-summary`.
- `apps/api/src/app.ts:127-135`: `GET /v1/governance/approvals`, `POST /v1/governance/approvals/:id/vote`, `GET /v1/governance/rendicion-status`.
- `apps/api/src/modules/council/handlers.ts` — bloco `widgets` de `handleCouncilDashboardSummary`: widgets `pending_approvals_m36` (Postgres) e os três de M32 em `null` até a persistência de rendición; a fixture `dev-fixtures.ts` não existe mais.
- `apps/api/src/modules/governance/handlers.ts:13-73`: listar aprovações (13-27), voto com `404 approval_not_found` (29-52), status de rendición (54-73). Dados em memória.

Não existe (evidência negativa, com busca em `apps/api/src`, `apps/web/src`, `packages/contracts/src`):
- Tabela, rota, serviço ou teste de assembleia, convocatoria ou acta. Único hit em `apps/web/src/locales/es-CO.ts` e `apps/web/src/pages/HomePage.tsx` é texto de tela, não entidade.
- `apps/api/src/db/schema.ts`: tabelas `management_companies` (`:11`), `coproperties` (`:29`), `memberships` (`:50`). Sem entidade de M46.
- Nenhum teste de secretaría.

## 10. Testes

| ID | Tipo | Cenário | Cobre |
| --- | --- | --- | --- |
| T-1 | unidade | `GET /v1/secretaria/overview` por residente → `403 forbidden_role` | US-1, RN-1 |
| T-2 | integração | painel retorna apenas assembleias do `coproperty_id` da sessão (fixture de dois conjuntos) | RN-1, G-TENANT |
| T-3 | integração | painel não contém campo de dívida, cobrança ou voto individual (schema do payload) | RN-8 |
| T-4 | integração | `send-to-signature` sem revisão → `422 review_required` | US-4, RN-5 |
| T-5 | integração | revisão pelo próprio autor → `409 self_review` | RN-5a |
| T-6 | integração | transição `draft` → `signed` sem `sent_to_signature` → `409 invalid_transition` | RN-7 |
| T-7 | integração | agente com mandato tenta `send-to-signature` → `403 human_only_action`; cria `ApprovalRequest` | US-6, RN-9 |
| T-8 | integração | `acta_draft` com `quorum_met=false` → `422 quorum_not_met` (T-6 de M10) | US-3, RN-17 |
| T-9 | integração | acta do conjunto A não aparece no painel do conjunto B | G-TENANT, RN-1 |
| T-10 | unidade | `convocation` antes do prazo `convocation.min_days` (valor marcado como fixture) → `422 convocation_min_days_not_met` (T-1 de M10) | US-2, RN-3 |
| T-11 | unidade | `country_code` ausente em `acta_draft` → item não aparece no painel | RN-12 |

Todos os testes dependem de M10-1 (schema) e de M36 (envelope), com fixtures marcadas.

## 11. Debate e decisões

Debate: simulação de 15 papéis, não aprovação. Papel sem fonte: `[INFERÊNCIA]`. Não substitui decisão do CEO nem parecer do asesor.

| Papel | Posição | Risco | Condição |
| --- | --- | --- | --- |
| CEO | Manter M46 como shell de secretaría; prestação de contas sai de M46 | Escopo crescer e absorver M32 | D-4 e D-6 fechados |
| CTO | M46 lê M10 e não cria motor próprio de acta | Duplicar regra de quórum | Rotas de M10 existentes antes de M46-2 |
| SD | Shell DB-D com leitura e revisão; sem tabela própria no início | Estado de revisão escrito em dois lugares | `review_status` só em `acta_draft` (M10) |
| SA | Limite de contexto: painel só do tenant; eventos via outbox | Vazamento entre conjuntos | T-2, T-9 e G-TENANT |
| DP | Painel sem dado individual; trilha com PII restrita | Ley 1581 | RN-8; Q-9 de M10 |
| CPO | Painel útil para secretario; revisão do presidente como etapa curta | Atrito e atraso de firma | D-3 com prazo de revisão (D-6 de M10) |
| CFO | Não há dinheiro em M46; rendición só como link | Confusão com cobrança | RN-11 |
| COO | Acta enviada só após revisão; traspaso de administradora segue M31 | Atraso de firma em assembleia extraordinária | Prazo de revisão (D-3) |
| CMO | Sem comunicação ao residente em M46; envio segue M6 | Mensagem enviada antes da revisão | RN-4 e RN-5 |
| CHRO | Agente de preparação com cargo em M52; humano decide envio | Agente sem mandato escrito | RN-9; D-5; M52 §4.4 |
| CCO | Canal de convocatoria segue Ley 2300 `[PENDENTE-ASESOR]` | Convocatoria inválida por canal | Q-2 de M10; RN-4 |
| CCS | Sem atendimento direto; painel é de gestão | [INFERÊNCIA] Dúvida do residente chega ao secretario | Canal de atendimento em M33 |
| CSO | Trilha de revisão e envio exige append-only; fixture não conta como evidência | Trilha editável | G-COMPLIANCE-AUDIT; §5 |
| Legal | Disclaimer, quórum, prazo e firma dependem de asesor CO | Texto jurídico sem validação | G-LEGAL-ASM, G-LEGAL-ESIGN, Q-1 e Q-2 |
| Crítico | Revisão humana é condição de envio; sem ela, M46 não sai | Acta com erro vai à firma (mapa C-9) | C-1, D-3 |

Decisões (D-n):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Matriz `secretario_consejo` × `presidente_consejo`: secretario não tem voto de consejo; voto só como copropietário (M10 matriz permite voto como própria unidade; conflito) | M10 §3 (`Votar`); M46 atual (`secretario` não vota) | pendente CEO + CPO; recomendação CPO: voto por unidade ([R-1](../../archive/2026-12/programa/decisoes-cpo-2026-12-09.md)) |
| D-2 | Disclaimer e texto final de acta e convocatoria (RN-6, RN-18 de M10) | G-LEGAL-ASM; M10 RN-18 | pendente asesor |
| D-3 | Revisão obrigatória do rascunho antes do envio à firma: quem revisa (presidente, revisor fiscal ou ambos) e `review_status` em `acta_draft` | Mapa C-9 (`docs/programa/mapa-superficies-fraude.md`) | pendente CEO + asesor |
| D-4 | Escopo: M46 só convocatória, acta e firma; prestação de contas fora (M32; resumo em M52/M53) | Atribuição do main agent; `docs/programa/catalogo-modulos.md:82` | aceita |
| D-5 | Envio de convocatoria por agente exige `ApprovalRequest` humano (sem envio autônomo) | ADR-019 §2, §3; M52 RN-15 | pendente CEO + Legal |
| D-6 | Agenda Google (M38) fora do módulo; reativar só com G-GOOGLE-WORKSPACE e novo D-n | `critico-consolidado.md:55`; M38 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): agenda Google fica fora do M46; reativa com G-GOOGLE-WORKSPACE e novo D-n: fronteira já definida |
| D-7 | Brasil fora do sistema (D-O1) | Jurisdição desta spec; D-O1 | `aceita` |

Objeções do Crítico (C-n):

| ID | Objeção | Mitigação | Teste |
| --- | --- | --- | --- |
| C-1 | Acta enviada à firma sem validação prévia (mapa C-9) | D-3; RN-5; RN-5a | T-4, T-5 |
| C-2 | Secretario que gera a acta também a aprova: auto-aprovação | RN-5a; `409 self_review` | T-5 |
| C-3 | Painel expõe cobrança ou voto individual; vazamento de PII | RN-8; payload sem campo individual | T-3 |

## 12. Perguntas abertas

| ID | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Qual regra de revisão de acta antes da firma é exigida pela Ley 675 e pelo reglamento do conjunto (quem revisa, em que prazo, com que registro)? | Legal (asesor CO) | antes de M46-3 |
| Q-2 | Quais assinantes a Ley 675 exige para a acta (presidente, secretario, revisor fiscal) e em que prazo ela deve ser publicada? | Legal (asesor CO) | antes de M46-3 |
| Q-3 | Agente de preparação pode redigir rascunho de texto jurídico de assembleia, ou essa mudança é HUMAN_ONLY (ADR-019 §3)? | Legal e CTO | antes de M46-1 |
| Q-4 | Consejero pode ver o rascunho de acta antes da revisão da presidencia? | CPO e Legal | antes de M46-2 |

## 13. Riscos e dependências

| Risco | Probabilidade | Impacto | Mitigação |
| --- | --- | --- | --- |
| Acta enviada com erro de quórum ou texto (C-1) | média | alto | D-3; RN-5; T-4 |
| Secretario aprova o próprio rascunho (C-2) | média | alto | RN-5a; T-5 |
| Shell publicado como `doc` sem dados reais (G-COUNCIL-SHELL) | alta | médio | Estado `fixture` explícito; bloqueio em §2 |
| Escopo de M46 absorve M32 (rendición) | média | médio | D-4; RN-11 |
| Agente envia convocatoria sem humano | baixa | alto | RN-9; D-5; T-7 |

## 14. Fora de escopo do sistema

- Brasil (D-O1).

## Jurisdição (multi-país)

- **Colômbia (CO), específico:** Ley 675 de 2001 (regime de propiedad horizontal e asamblea); decretos de asamblea virtual (398 e 579; vigência e ano a confirmar pelo asesor, M10 D-4); Ley 2300 (horário e canal de convocatoria, M10 Q-2); Ley 527 (mensagem de dados e firma, ADR-005); Ley 1581 (custódia e retenção de voto e acta, M10 Q-9); `America/Bogota`; `es-CO`. Termo "administradora". Não há moeda nem cálculo fiscal neste módulo.
- **Reaproveitável (núcleo neutro):** painel de secretaría, fluxo convocatoria → rascunho → revisão → firma, RBAC do consejo, eventos e trilha. Regras de país entram como `jurisdiction_rule`, não como constante (`docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- **Brasil:** fora do sistema (D-O1). Nenhum campo, regra ou integração de BR neste módulo.
- Nenhum valor de quórum, prazo ou mayoría é assumido como universal; todos ficam `[PENDENTE-ASESOR]`.

## 15. Backlog

| ID | Épica | Entrega | Dependência de gate |
| --- | --- | --- | --- |
| M46-1 | E6 ext. | Matriz `secretario_consejo` × `presidente_consejo` (§3); cargo de agente de secretaría em M52 (D-17) | D-1; Q-3; G-AGENT-OPS |
| M46-2 | E6 ext. | Painel `/v1/secretaria/overview` (§6) sobre M10 `assembly`, `acta_draft`; DB-D | M10-1; G-TENANT; G-COUNCIL-SHELL; Q-4 |
| M46-3 | E6 ext. | Fluxo convocatoria → rascunho → revisão (`review_status`, D-3) → firma via M36 | M10-6; D-2; D-3; G-LEGAL-ASM; G-LEGAL-ESIGN |
| M46-4 | E5 ext. | Agenda M38 (D-6) | G-GOOGLE-WORKSPACE; D-6 |

## Fusão SD3..5 (2026-12-12)

Resíduo de produto fundido de `docs/product/` (original arquivado em `docs/archive/2026-12/product/`); itens abaixo entram no backlog/aceite desta spec nas seções indicadas:
- `modulo-capacitacion-consejeros-microlearning.md`: formação consejo/staff; candidatos M46/M52/M69 — sem spec destino
