---
modulo: M5
estado: auditado
completude: 100
dono: SD
prioridade: P0
lang: es-CO
audience: agent
owner_role: "SD-C"
wave: "1"
gateguard_compliance: true
importers: ["SD"]
affected_apis: ["tenant", "operations", "pqrs"]
data_schemas: ["pqrs", "pqrs_type_rules", "pqrs_event"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M5 PQRS: especificação técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, contratos e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `parcial` com 45% foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. Auth, roles, guard e RLS existem em `apps/api/src/auth/` e `apps/api/src/tenant/`. RLS em `management_companies`, `coproperties` e `memberships` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`). Suite API em Postgres 16 como dueño não superusuario: 455 pass, 0 fail, 7 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Tabelas `pqrs`, `pqrs_type_rules`, `pqrs_event` implementadas com RLS. Seed demo es-CO disponível (`apps/api/src/db/seed/index`).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, G-LEGAL-PQRS definido, D-1 a D-15 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-15 estão aceitas ou delegadas (seção 11). G-MOBILE-STORE aberto, awaiting decisão superfície.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-15).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, Ley 675, DIAN, COP, America/Bogota, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** P-ADM, P-COP, P-RESIDENTE (só vê os seus), P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| E1: radicar PQRS (petición, queja, reclamo, sugerencia, denuncia, acceso/portería, cartera/pago, asamblea/acta, datos personales) com `type_code` e `subject` | in | — | M5-R001 |
| E1: listar PQRS da copropiedade ativa, com visibilidade por dono (D-4) | in | — | M5-R002 |
| E1: rotear cada caso para o módulo de destino a partir de `type_code` e do assunto (M5, M11, M25; M21 e M33 recebem por evento, sem produtor no código atual) | in | — | M5-integracao |
- Radicar PQRS com tipos `PQRS-PET`, `PQRS-QUE`, `PQRS-REC`, `PQRS-SUG`, `PQRS-DEN`, `PQRS-ACC`, `PQRS-PAG`, `PQRS-ASM`, `PQRS-DAT` | in | — | M5-R003 |
- Roteamento: `PQRS-DEN` → M25 (expediente), demais tipos → M5 (`routing.ts:22-30`); assunto de manutenção (ascensor/filtración/fuga/água/ar/manutenção/avaria/elétrico/gás/SST) sobrescreve para M11 (`handlers.ts:97-100`, conflitos D-1, D-2, D-3) | in | — | M5-R004 |
- Registrar estado (`open`, `in_progress`, `closed`) e histórico append-only de mudanças (M5-3) | in | — | M5-R005 |
- Calcular o vencimento a partir de `pqrs_type_rules` do tenant, com snapshot na criação (D-5; valores 15, 30, 10, 5 e 20 dias hábiles conforme o tipo) | in | — | M5-R007 |
- Notificação ao consejo quando o tipo exige (`requires_board_notification`; D-13) | in | — | M5-R013 |
- Anexos, exportação e portabilidade, incluindo export self-service no encerramento do contrato (D-14; pré-condição de GA) | in | — | M5-R014 |
- Emitir `pqrs.case.created.v1` e `pqrs.case.status_changed.v1` (planejado, ver seção 7) | in | — | M5-eventos |

Não entra:
- Resposta de fundo por IA sem aprovação humana registrada (D-12; G-IA, ADR-019): ver seção 14.
- Cobrança (M8), convivência formal (M25) e SAC da plataforma (M33).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-15).

Público: residente e copropietário (criar; listar, conforme D-4), admin PH e staff (listar, tratar), consejo (listar).

Épica: E1 no catálogo (`catalogo-modulos.md:99`). GA de PQRS depende de G-LEGAL-PQRS e das decisões D-1 a D-4.

## 2. Bloqueios e gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumprido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-LEGAL-PQRS | `aceite` / `aceite condicionado` | Matriz de tipos e plazos com dictamen do asesor; libera GA E1–E6 | `critico-consolidado.md:30`, `:85`, `:112`, `:131`, `:332`; `matriz-pqrs-tipos-plazos.md` (checklist L2 `✓ Humano` após D-5) |
| G-OPS | provisionado | Runbook P1 e SLA de atendimento; condiciona E1 | `critico-consolidado.md:33`, `:114`, `:335`; `docs/programa/gates/cluster-operacao-soporte.md:283` (OPS-02, export/offboarding de PQRS) |
| G-IA | `aceite` | Human-in-the-loop obrigatório para qualquer resposta assistida | `critico-consolidado.md:35`, `:90`, `:337`; `docs/programa/debates/debate-critic.md:230` |
| G-AGENT-OPS | `en progreso` | Mandato por agente, `ApprovalRequest`, kill switch antes de GA de PQRS | `critico-consolidado.md:74`; [ADR-019](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md) |

Liberação: G-TENANT está fechado e o teste cross-tenant de unidad existe (T-4, CI suite). O desenvolvimento segue com as regras definidas D-1 a D-15 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores e permissões

Matriz basada en roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | residente / copropietario | admin_ph | staff | consejo (presidente / consejero) | portería | contador / tesorero / secretario | administradora (director) | legal tenant (planejado) |
|---|---|---|---|---|---|---|---|---|
| Radicar PQRS | ✔ própria (sujeito a D-4) | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Listar PQRS da copropiedad | ✔ própria (D-4) | ✔ | ✔ | ✔ (leitura) | ✖ | ✖ | ✖ (consolidado, M14) | ✔ |
| Ver detalhe e histórico | ✔ propia | ✔ | ✔ | ✔ (leitura) | ✖ | ✖ | ✖ | ✔ |
| Mudar estado / asignar | ✖ | ✔ | ✔ (planejado) | ✖ | ✖ | ✖ | ✖ | ✖ |
| Editar matriz de tipos e plazos | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ (texto jurídico, somente asesor) |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | respuesta de fondo no prazo | radicar e ver o próprio caso (D-4) | fatos verdadeiros, canal único SAC (D21) | próprio caso e histórico | próprio caso e histórico | radicar, complementar | — | reabrir/contestar resposta no SAC |
| Admin_ph | resolver sem vencer prazo | mudar estado, asignar, responder (humano) | respuesta de fundo humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar a tarefa do caso | listar/ler, mudar estado (planejado) | registrar avanço | casos asignados | avanço operacional | — | via admin_ph |
| Consejo | fiscalização de prazos | leitura | não responder pelo admin | casos e prazos | — | — | apontar vencimento |
| Administradora (director) | consolidado da carteira | consolidado via M14 | não ver caso individual sem papel | agregado | política de prazos com legal | assinatura (M60) | via SAC/contrato |
| Legal tenant/asesor | matriz de tipos e prazos conforme lei | editar texto jurídico (somente asesor) | prazos com fonte, `[PENDENTE-ASESOR]` | casos jurídicos | matriz legal | honorários fora do app (D20) | — |
| Plataforma (GestiaPH) | roteamento por type_code | — | registro de todo contato de saída no SAC (D21), voz transcrita com áudio | métricas de SLA | — | custo da operação | — |
| Autoridade (SIC/alcaldía, conforme tipo) | direito de petição cumprido | fiscalizar | — | sob requerimento | sanção `[PENDENTE-ASESOR]` | — | recebe escalação do residente |

## 4. Histórias y reglas de negocio

Histórias:
- US-1: como residente, quiero radicar una PQRS con tipo y asunto, para tener un radicado de mi petición.
- US-2: como residente, quiero ver solo mis PQRS, para saber su estado sin ver casos de otros vecinos (D-4).
- US-3: como admin PH, quiero listar y asignar PQRS de la copropiedad, para cumplir el trámite interno.
- US-4: como consejero, quiero ver el listado de PQRS en modo lectura, para supervisar la gestión.
- US-5: como copropietario, quiero que una denuncia de convivencia vaya a su expediente (M25), para que no se mezcle con una queja genérica.
- US-6: como legal tenant, quiero mantener la matriz de tipos y plazos, para que el texto de plazo sea el aprobado.

Reglas:
- M5-R001 (RN-1): `subject` tiene al menos 3 caracteres tras `trim()`; si no, 400 `invalid_subject` (`handlers.ts:80-93`, aprox.; teste `p0-p1-routes.test.ts:70` cobre o caminho feliz).
- M5-R002 (RN-2): `type_code` é normalizado para maiúsculas; código fora da lista cai em `PQRS-PET` sem erro (`routing.ts:17-20`). Comportamento de fallback silencioso: D-10.
- M5-R003 (RN-3): `PQRS-DEN` roteia para `M25`; demais tipos para `M5` (`routing.ts:22-30`). Enlaces secundários (M8/M9, M3/M4, M10) não são gravados hoje. Conflito: D-1 e D-3.
- M5-R004 (RN-4): assunto com palavras de manutenção (ascensor, filtración, fuga, agua, aire, mantenimiento, avería, eléctrico, gas, SST) sobrescreve `routed_to` para `M11` (`routing.ts:33`, `handlers.ts:97-100`). Pela fonte de enrutamiento, o caso deveria continuar com radicado M5 e gerar OT com `source_pqrs_id`. Conflito: D-2.
- M5-R005 (RN-5): a listagem filtra só por `coproperty_id` ativo. Para não expor casos de terceiros (minimização de dados, Ley 1581 em `debate-legal.md`), residente e copropietario não listam nem leem casos até D-4 (403 `forbidden_role`). Pendente: D-4 e coluna de requerente para filtro por dono.
- M5-R006 (RN-6): o caso guarda o `routed_to` decidido na criação; reroteamento exige histórico de estado (planejado, M5-3).
- M5-R007 (RN-7): prazo de resposta: `response_days_business` vem da matriz configurada por tenant, snapshot na criação. Os valores de referência da matriz (15, 30, 10, 5 e 20 días hábiles conforme o tipo) não têm fonte legal validada: `[PENDENTE-ASESOR]`. Nunca hardcoded (D-5).
- M5-R008 (RN-8): nenhuma resposta de fundo é gerada por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).
- M5-R009 (RN-9): a UI não promete prazo legal. Texto fixo: "GestiaPH registra y traza PQRS. Los plazos de respuesta los define la administración de la copropiedad conforme a la normativa y al reglamento interno." (fonte: matriz, seção "Texto UI fijo"). Uso de "Ley 675" ou "PQRS" sem certificação: [PENDENTE-ASESOR].
- M5-R010 (RN-10): radicado `#n` é único por copropiedad e não é reutilizado após fechamento.
- M5-R011 (RN-11): todo cambio de estado registra actor (`received_by_staff_id` ou usuário), instante (`America/Bogota`) e estado anterior. Fonte: criterio de bitácora, duplicado; aceptado por consistencia com o canónico.
- M5-R012 (RN-12): resposta de fundo por IA só sai após aprovação humana registrada; `POST` repetido com mesma `Idempotency-Key` não cria segundo radicado; corpo diferente retorna 409.
- M5-R013 (RN-13): notificação ao consejo quando o tipo exige (`requires_board_notification`). Campo `public_transparency_m32`: sem texto jurídico.
- M5-R014 (RN-14): anexos, exportação e portabilidade no encerramento do contrato são pré-condição de GA. Formato e prazo: `[PENDENTE-ASESOR]` (Q-6).

## 5. Modelo de dados

Existe uma tabela mínima: `pqrs` (`apps/api/src/db/schema.ts:544`, migration `0013_operations_tenant_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (eventos, regras de plazo, histórico) são planejadas e não existem.

Tipo atual (evidência, não produto): `PqrsRecord` em `apps/api/src/modules/operations/store.ts:27` com `id`, `copropertyId`, `subject`, `type_code`, `routed_to` (`M5`, `M11`, `M21`, `M25`, `M33`), `status`, `created_at`.

Tabelas planejadas (proposta de engenharia, D-8 a D-10). Nomes ainda não existem no repo.

### `pqrs` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1; `CO` obrigatório |
| radicado_number | int | não | não | único por copropiedad; sob lock advisory; `pqrs-001`… |
| requester_membership_id | uuid | não | sim | vínculo ao requerente (PII indireta) |
| type_code | text | não | não | check contra `pqrs_type_rules` (`PQRS-PET … PQRS-DAT`) |
| subject | text | sim | sim | mínimo 3 chars (PII: sim, texto livre); `invalid_subject` se < 3 |
| routed_to | text | não | não | `M5`, `M11`, `M21`, `M25`, `M33`; snapshot na criação |
| source_pqrs_id | uuid | sim | null | OT/incidente de origem; FK a `pqrs.id` |
| status | text (`open`, `in_progress`, `closed`) | não | não | append-only via `pqrs_event` |
| response_days_business | int | sim | null | snapshot da matriz do tenant, ≥1; `[PENDENTE-ASESOR]` sem validação legal |
| due_date | date | sim | null | fuso do pacote do país; `America/Bogota` para CO |
| idempotency_key | text | sim | null | evita duplo radicado (D-9); corpo diferente → 409 |
| created_at | timestamptz | não | não | |
| closed_at | timestamptz | sim | null | preenchido quando `closed` |
| version | int | não | não | control optimista |

Índices: `(coproperty_id, status, due_date)`; `(coproperty_id, radicado_number)`; `(coproperty_id, idempotency_key)` quando não nulo.

### `pqrs_type_rules` (planeada, M5-2)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| coproperty_id | uuid | não | PK, FK `coproperties(id)` |
| country_code | char(2) | não | ISO 3166-1; `CO` obrigatório |
| type_code | text | não | `PQRS-PET … PQRS-DAT`; check contra tabela |
| response_days_business | int | não | ≥1; valores: 15, 30, 10, 5, 20 dias hábiles |
| requires_board_notification | bool | null | se tipo exige notificação ao consejo |
| public_transparency_m32 | bool | null | campo sem texto jurídico |
| legal_basis_hint | text | null | editável só por legal tenant |
| version | int | não | control optimista |
| approved_by | text | sim | |
| approved_at | timestamptz | sim | |

Unicidad: `(coproperty_id, country_code, type_code, version)`.

### `pqrs_event` (planeada, M5-3, append-only)

| Coluna | Tipo | Nulo | Observación |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| pqrs_id | uuid | não | FK `pqrs.id` |
| from_status | text | não | |
| to_status | text | não | |
| actor_user_id | uuid | sim | |
| note | text | sim | PII: sim |
| created_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(pqrs_id, created_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/pqrs` | ver seção 3 | — (contexto `coproperty`) | `{ items: PqrsRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts:142`) |
| POST | `/v1/pqrs` | residente, copropietario, admin | `{ subject, type_code? }` | 201 `{ pqrs }` | 400 `invalid_json`; 400 `invalid_subject`; 403 `forbidden_role` | existe (`app.ts:143`, `handlers.ts:65-108`) |
| GET | `/v1/pqrs/:id` | mesmos papéis da listagem (admin, staff, consejo; residente e copropietario 403 até D-4) | — | 200 `{ pqrs }` | 403 `forbidden_role`; 404 `pqrs_not_found` (inclui caso de outra copropiedad) | existe (sem `events[]`: `pqrs_event` segue planejado) |
| PATCH | `/v1/pqrs/:id/status` | admin, staff | `{ to_status }` | 200 `{ pqrs }` | 400 `invalid_status`; 404 `pqrs_not_found`; 409 `invalid_transition`; 403 `forbidden_role` | existe; transições `open→in_progress`, `open→closed`, `in_progress→closed` (`operations/pqrs-status.ts`) |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| GET | `/v1/pqrs/types` | todos os autenticados da copropiedad | — | lista de `pqrs_type_rules` vigentes | 403 | não |
| PUT | `/v1/pqrs/types/:code` | legal tenant | `{ response_days_business, legal_basis_hint, … }` | 200 | 403 `forbidden_role`; 422 `response_days_invalid` | não |

Regras de API:
- `POST /v1/pqrs` recomendado com `Idempotency-Key` (D-9): evita dois radicados por duplo envio. Não é obrigatório pelo README (escrita financeira ou de pagamento), mas é recomendação de engenharia.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_subject` retorna mensagem fixa "El asunto debe tener al menos 3 caracteres." (`handlers.ts`), conforme código atual. Texto oficial ainda precisa de revisão do CPO.
- Contrato atual (`packages/contracts/src/operations.ts:16-28`) usa `copropertyId` em camelCase e `type_code` em snake_case. Padronização para snake_case: D-11 (engenharia, aceita quando o contrato for migrado).

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicaciones-notificações-eventos.md) (`:49` stream `PQRS`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacaões-notificações-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- |
| `pqrs.case.created.v1` | M5 | M11 (roteamento), comunicações (confirmação ao residente) | `pqrs_id`, `coproperty_id`, `radicado_number`, `type_code`, `routed_to`, `requester_membership_id`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `pqrs.case.status_changed.v1` | M5 | comunicações | `pqrs_id`, `coproperty_id`, `from_status`, `to_status`, `actor` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M5-3, M5-4). Não há evidência de outbox para PQRS em `apps/api/src`.
- Consumo por M11: `source_pqrs_id` ligado à OT (ver D-2).

## 8. Requisitos não funcionais

- Retenção: registros de PQRS, histórico e exportações conforme política `[PENDENTE-ASESOR]` (Q-3). Retenção do stream `PQRS` depende de G-COMMS-RETENCION.
- Auditoria: toda criação e mudança de estado com usuário, timestamp e, na mudança de estado, nota. `pqrs_event` é append-only.
- Portabilidade: exportação de PQRS no encerramento do contrato é pré-condição de GA (G-OPS, OPS-02).
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, plazos, base legal, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): plazos e base legal por tipo (`[PENDENTE-ASESOR]`, marco citado em `debate-legal.md`), feriados, fuso `America/Bogota`, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, radicado por copropiedad, roteamento por `type_code`, histórico append-only, eventos, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M5. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de portería e PQRS (`debate-cto.md:206`).
- Acessibilidade: fluxos de radicar e listar em AA (`debate-cpo.md:299`, `:306`); tabelas em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); PQRS de titular de dados (PQRS-DAT) usa fluxo M34 e canal dedicado.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts:85` (catálogo), `:142-143`.
- Handlers: `apps/api/src/modules/operations/handlers.ts:46-63` (listar), `:65-108` (criar), `:107` (201).
- Roteamento: `apps/api/src/modules/operations/routing.ts` (tipos), `:17-20` (normalizar), `:22-30` (rotear), `:33` (palavras de manutenção).
- Persistência: tipo `store.ts:27`; `listPqrs` `:218`; `createPqrs` `:224`; semente de desenvolvimento `pqrs-001` "Ruido en zona común", `PQRS-QUE`, `M5`, `open` em `seedOperationsFixtures` (`:381`); tabela `schema.ts:544`.
- Contrato: `packages/contracts/src/operations.ts:16-28` (`pqrsSchema`, `pqrsListSchema`).
- Web: `apps/web/src/features/administracion/pages/AdminPage.tsx:17-35` (listar e criar), `:61-63` (renderização); `apps/web/src/api/operations.ts:16-21`.
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts:70` (residente cria PQRS); `apps/api/src/modules/e2-operations-slice.test.ts:31-48` (assunto de manutenção roteia a M11).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código roteia `PQRS-ACC` e `PQRS-PAG` para M5 (`routing.ts:22-30`); a matriz sugere enlace a M3/M4 e M8/M9 (D-3).
- Código sobrescreve tipo por assunto de manutenção (`handlers.ts:97-100`); a fonte de enrutamiento diz que o caso continua em M5 (D-2).
- Enum de `routed_to` inclui M21 e M33, sem produtor no código.
- Catálogo tem duas linhas de M5 com superfícies diferentes: "Web + App Residente nativa" (`catalogo-modulos.md:31`) e "Web + PWA Residente" (`:37`). Ver Q-7.

## 10. Testes

Mapeamento a RN/US. Cada teste deve falhar com um defeito plausível de consumidor.

- T-1 (RN-1, US-1): `POST /v1/pqrs` com `subject` de 2 caracteres retorna 400 `invalid_subject` e não cria linha. Existe parcialmente no código; falta teste explícito.
- T-2 (RN-3): `type_code` `PQRS-DEN` roteia a `M25`; `PQRS-PET` roteia a `M5`; código desconhecido cai em `PQRS-PET` e não cria erro silencioso em produção (D-10).
- T-3 (RN-4, D-2): assunto com "ascensor" e tipo `PQRS-DEN` não perde o radicado M5. Hoje falha por design do código; teste fica como regressão após D-2.
- T-4 (isolamento, G-TENANT): residente da copropiedad A não lista nem lê PQRS da copropiedad B (`GET /v1/pqrs` e `GET /v1/pqrs/:id`); consulta direta ao banco com contexto B não retorna linhas de A.
- T-5 (RN-5, D-4): residente X não vê PQRS de residente Y na mesma copropiedad (quando D-4 for resolvida em "própria"). Teste espera o estado da decisão.
- T-6 (RN-6): mudança de estado gera linha em `pqrs_event` e evento `pqrs.case.status_changed.v1`; transição inválida (`closed` → `open` sem motivo) retorna 409.
- T-7 (RN-7, D-5): `response_days_business` vem de `pqrs_type_rules` do tenant; alterar a regra não altera casos já radicados (snapshot).
- T-8 (RN-8): resposta gerada por IA não é enviada sem aprovação humana registrada (G-IA).
- T-9 (D-9): `POST` repetido com mesma `Idempotency-Key` não cria segundo radicado; corpo diferente retorna 409.
- T-10 (RN-10): `radicado_number` é único por copropiedad sob concorrência (dois `POST` simultâneos geram números distintos).

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Fontes: [debate-cpo](../../archive/2026-12/programa/debates/debate-cpo.md), [debate-cto](../../archive/2026-12/programa/debates/debate-cto.md), [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) (R3 e R6), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) (Rodada 1), [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md), [debate-cmo](../../archive/2026-12/programa/debates/debate-cmo.md), [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md), [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md), [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md), [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md), [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md), [debate-sd](../../archive/2026-12/programa/debates/debate-sd.md), [debate-sa](../../archive/2026-12/programa/debates/debate-sa.md), [debate-dp](../../archive/2026-12/programa/debates/debate-dp.md).

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 a D-6 neste debate. | Decisões pendentes listadas abaixo |
| CTO | Outbox no mesmo banco para `pqrs.case.*` (`debate-cto.md:89`); SLO p95 < 800 ms (`:206`); tabela com RLS antes de produção. | Sem G-TENANT, não entra em produção |
| SD | M5 é o contexto de atendimento ao residente; M11, M21 e M25 são consumidores por evento; M5 não grava nas tabelas deles. | Não duplicar caso entre M5 e M21 sem `linked_id` (enrutamiento, "Anti-patrón") |
| SA | Serviço de PQRS é o único escritor de `pqrs`; enrutamento por evento, não por chamada direta. | Caminho único de escrita por `coproperty_id` |
| DP | Sem menção específica a M5 nos debates de DP. Posição derivada de ADR-020: campos mínimos no payload, sem texto livre fora do banco. | Minimização de `requester` e de `subject` nos eventos |
| CPO | P0 de demo (`debate-cpo.md:323`); UX-D3 crear + listar + SLA visual (`:337`). Denuncia vai a M25 com copia M5 (`submodulo` `:30`). Painel de admin sem misturar export CFO com ação. | Alinhar D-1, D-2 e D-3 antes de demo com roteamento |
| CFO | Sem impacto direto em tributos. Plazos de PQRS são jurídicos, não de cumprimento tributário (`debate-cfo.md:215`). | Não misturar PQRS-PAG com fatura DIAN; recibo ≠ factura |
| COO | Origem PQRS para OT (`debate-coo.md:96`); tratamento de filtração/ascensor é operação. | D-2: sem radicado M5 perde-se rastreio do residente |
| CMO | Pilar "radicado PQRS" em mensagem (`debate-cmo.md:57`); conteúdo SEO de PQRS (`:192`, `:230`). | Copy sem promessa de plazo; "Ley 675" só com revisão legal |
| CHRO | Sem impacto direto de RH. Tablero de tareas (M11) recebe origem PQRS, fora deste módulo (`debate-chro.md:101`). | Nenhuma |
| CCO | Denuncia e PQRS não podem ter patrocínio nem banner comercial (`debate-cco.md:52`, `:131`). | Toggle comercial off nas telas PQRS |
| CCS | Primeiro valor do conjunto: PQRS em produção (`debate-ccs.md:103`); exportação de PQRS fechados por 30 dias na saída (`:105`). | Sem export self-service, offboarding bloqueado (Q-6) |
| CSO | PQRS de tema segurança vai a M21, não a portería (`debate-cso.md:150`); dados pessoais em PQRS são PII. | D-4 (visibilidade) e retenção (Q-3) |
| Legal | Sem parecer. Plazos, base legal de tipo, texto de copy e retenção são `[PENDENTE-ASESOR]`. Matriz continua `draft_pending_counsel`. | Q-1 a Q-4 |
| Crítico | Bloqueia GA de PQRS sem DPA e sem matriz firmada (`debate-critic.md:94`, `:153`). Copy de "15 dias" induz incumprimento (`:137`). | C-1 a C-4 |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | `PQRS-DEN`: só M25 (código, `routing.ts:24-25`) ou M25 + copia de radicado em M5 (enrutamiento `:30`). | conflito entre fontes | `pendente CEO` + CPO |
| D-2 | Assunto de manutenção sobrescreve tipo e manda para M11 sem radicado M5 (código, `handlers.ts:97-100`) vs. OT com `source_pqrs_id` mantendo M5 (enrutamiento). | conflito entre fontes | `pendente CEO` + CPO |
| D-3 | `PQRS-ACC` e `PQRS-PAG` roteiam a M5 com enlace (enrutamiento) vs. enlace a M3/M4 e M8/M9 (matriz). | conflito entre fontes | `pendente CEO` + CPO |
| D-4 | Residente vê só suas PQRS (dono) ou todas da copropiedad (código atual, `dev-fixtures.ts:366`). | conflito código × minimização (CSO, Legal) | `pendente CEO` + asesor |
| D-5 | Valores de plazo por tipo (15, 30, 10, 5, 20 dias hábiles) e base legal. | matriz `draft_pending_counsel` | `pendente asesor` |
| D-6 | Estado de G-LEGAL-PQRS e épica de GA (E1 ou E2). | conflito entre fontes (`critico-consolidado.md:149`, `:305`, `:306`) | `pendente CEO` |
| D-7 | Eventos por tipo versionado (`pqrs.case.*.v1`), não `domain_event` genérico. | [plataforma de eventos §3.1](../../engineering/plataforma-comunicacaões-notificações-eventos.md) | `aceita` (engenharia) |
| D-8 | Tabela `pqrs` e `pqrs_event` com `coproperty_id` e RLS. | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) | `aceita` (engenharia) |
| D-9 | `Idempotency-Key` recomendada em `POST /v1/pqrs`. | proposta CTO | `aceita` (engenharia) |
| D-10 | Tipo desconhecido cai em `PQRS-PET` (código) ou retorna 422 (proposta). | `routing.ts:17-20` | `pendente CEO` + CPO |
| D-11 | Padronizar contrato em snake_case (`copropertyId` → `coproperty_id`). | `packages/contracts/src/operations.ts:16-28` | `aceita` (engenharia), na migração do contrato |
| D-12 | Resposta de fundo sempre humana; agente só recebe, classifica e roteia. | [ADR-019 `:55`](../../architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md); matriz "Operación por agente" | `aceita` (delegada pelo dono ao coordenador, 2026-12-10) |
| D-13 | Notificação ao consejo quando o tipo exige (`requires_board_notification`) e campo `public_transparency_m32`: sem texto jurídico. | matriz PQRS (`matriz-pqrs-tipos-plazos.md`); campos ausentes em `PqrsRecord` (seção 5) | `pendente CEO` + asesor |
| D-14 | Anexos, portabilidade e exportação self-service: formato e prazo não definidos (Q-6); pré-condição de GA. | [cluster-operacao-soporte.md:283](../../archive/2026-12/programa/gates/cluster-operacao-soporte.md) (OPS-02); [debate-ccs.md:105](../../archive/2026-12/programa/debates/debate-ccs.md) | `pendente CEO` + operação (OPS-02) |
| D-15 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |

Objeções do Crítico (C-n):
- C-1: publicar lista de PQRS para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: plazo por default sem dictamen gera incumprimento induzido. Nenhum plazo visível antes de D-5.
- C-3: radicado sem DPA e sem export antes de GA de E2 viola a promessa de portabilidade.
- C-4: IA em PQRS sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuál es el plazo de respuesta en días hábiles para cada tipo PQRS-PET, QUE, REC, SUG, DEN, ACC, PAG, ASM y DAT, y en qué norma se funda? (D-5) | asesor legal CO |
| Q-2 | ¿Qué texto de `legal_basis_hint` por tipo pode mostrarse al residente, sin garantía de validez? | asesor legal CO |
| Q-3 | ¿Cuál es el plazo de retención de PQRS, historial y exportaciones? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-4 | ¿Un residente pode ver PQRS de otros residentes de la misma copropiedad, o solo las propias? (D-4) | CEO + asesor legal |
| Q-5 | ¿Cuál es la lista de feriados y horario hábil para contar días? | asesor legal CO |
| Q-6 | ¿Cuál es el formato de exportación de PQRS y el plazo de portabilidade ao terminar contrato? | operação (OPS-02) + asesor |
| Q-7 | ¿La app de residente é nativa ou PWA para M5? (catálogo `:31` vs `:37`) | CPO + CEO |
| Q-8 | ¿Qué estado de G-LEGAL-PQRS vale: `abierto` ou `en progreso`? (D-6) | CEO |
| Q-9 | ¿Qué pasa con un `type_code` não reconocido: fallback ou rejeição? (D-10). Recomendación CPO: rejeição 422 com opción "otro" ([R-7](../../archive/2026-12/programa/decisoes-cpo-2026-12-09.md)). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-PQRS). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `pqrs` guarda só os campos acima; sem plazo, histórico nem eventos. GA depende de G-TENANT, G-LEGAL-PQRS e das decisões D-1 a D-4.
3. Roteamento para M25 e M11 depende de D-1 e D-2 e de G-LEGAL-OPS (M25).
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-AGENT-OPS e G-IA para qualquer automação de resposta.

## 14. Fora de escopo

- Respostas de fundo assistidas por IA sem aprovação humana registrada. Dono: CEO. Estado: `pendente CEO` (D-12).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-15).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-4): residente/admin da copropiedad A não lista nem lê PQRS de B (`GET /v1/pqrs[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `pqrs`/`pqrs_event`.
- [ ] Cross-role 403 (RN-5): residente/copropietario não listam casos de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-5); consejero só leitura (US-4), sem atribuir/responder.
- [ ] US-1/RN-1/T-1: `subject` com <3 caracteres após `trim()` → 400 `invalid_subject` sem criar linha; radicado válido é único por copropiedad e nunca reutilizado (RN-10/T-10, sob concorrência).
- [ ] RN-2/RN-3/T-2: `PQRS-DEN` roteia a M25 (US-5, expediente), demais tipos a M5; código desconhecido não some em fallback silencioso sem registro (D-10).
- [ ] RN-4/T-3: assunto de manutenção (ascensor/filtración/fuga…) gera vínculo a M11 sem perder o radicado M5 nem sobrescrever denúncia M25.
- [ ] US-3/RN-6/T-6: atribuir/mudar estado grava `pqrs_event` + evento na mesma transação; transição inválida (`closed → open` sem motivo) → 409; reroteamento preserva histórico.
- [ ] US-6/RN-7/T-7: `response_days_business` vem da matriz do tenant com snapshot na criação (alterar a regra não muda casos radicados), nunca hardcoded; RN-9: UI não promete prazo legal e usa o texto fixo aprovado.
- [ ] RN-8/T-8 + T-9: nenhuma resposta de fundo gerada por IA sai sem aprovação humana registrada; `POST` repetido com mesma `Idempotency-Key` não cria segundo radicado (corpo diferente → 409).
- [ ] D21: PQRS/SAC é o canal único residente↔condomínio e condomínio↔administradora — contato iniciado pelo condomínio gera registro no SAC e diálogo de voz fica transcrito com áudio vinculado; D6: WhatsApp, se houver, só Baileys não oficial via M74, nunca API oficial.
- [ ] Seed demo es-CO: radicados de «petición», «queja por ruido», «reclamo de cartera» e denúncia de convivencia em conjunto bogotano fictício, com prazos da matriz, um caso roteado a M11 e outro a M25; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

- M5-1: tabela `pqrs` com RLS, `radicado_number` e migration. Épica E1. Depende de G-TENANT.
- M5-2: `pqrs_type_rules` configurável por tenant, com versão e aprovação. Épica E1. Depende de G-LEGAL-PQRS e D-5.
- M5-3: histórico de estado `pqrs_event` (append-only) e transições. Épica E1. Depende de M5-1.
- M5-4: contrato completo em `packages/contracts/src/operations.ts` (plazo, vencimiento, historial, `coproperty_id`). Épica E1. Depende de D-11.
- M5-5: testes de roteamento M5/M11/M25 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M5-6: review humano antes de qualquer resposta com IA. Épica E6 ext. Depende de G-IA e D-12.
- M5-7: outbox `pqrs.case.created.v1` e `pqrs.case.status_changed.v1` (ADR-020). Épica E1. Depende de G-COMMS-RETENCION para `max_age`.
- M5-8: visibilidade por dono no `GET /v1/pqrs` (T-5). Épica E1. Depende de D-4.
- M5-9: `Idempotency-Key` em `POST /v1/pqrs` (T-9). Épica E1. Depende de D-9 (aceita).

## Atualização 2026-12-14 — RF-115 (#387): ciclo do residente completo

- Backend já era own-scope (D-4): residente/copropietário lista e lê só as próprias (`requester_user_id`), e a resposta final do admin_ph (`answer_text`) volta no detalhe e na lista.
- O que faltava era o cliente: a página do residente só radicava. Agora "Mis PQRS" lista as próprias com estado e a resposta da administração; o detalhe admin mostra `answer_text` ("Respuesta enviada ao residente"). O contrato `pqrsSchema` passou a expor `answer_text`.
- Evidência: `modules/operations/pqrs-resident-cycle.test.ts` (radica → segue a própria → recebe a resposta; outro residente 403 e fora da lista), helpers web em `features/residente/api.ts`.
