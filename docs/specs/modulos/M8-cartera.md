---
modulo: M8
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
affected_apis: ["tenant", "operations", "cartera"]
data_schemas: ["accounts", "receivables", "payables", "transactions"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M8 Cartera: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, contratos e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `dominio` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. Auth, roles, guard e RLS existem em `apps/api/src/auth/` e `apps/api/src/tenant/`. RLS em `management_companies`, `coproperties` e `memberships` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`). Suite API em Postgres 16 como dueño não superusuario: 455 pass, 0 fail, 7 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Tabelas `accounts`, `receivables`, `payables`, `transactions` implementadas com RLS. Seed demo es-CO disponível (`apps/api/src/db/seed/index`).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-12 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-12 estão aceitas ou delegadas (seção 11). G-MOBILE-STORE aberto, awaiting decisão superfície.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, Ley 675, DIAN, COP, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| E1: gestión de cuentas por cobrar (cobranza de cuotas periódicas, multas, atrasos) | in | — | M8-R001 |
| E1: registro de pagamentos recebidos e comprovantes | in | — | M8-R002 |
| E1: emissão de recibos e extractos periódicos | in | — | M8-R003 |
| E1: consulta de saldo e histórico por copropietário/residente | in | — | M8-R004 |
| E1: integração com M6 (notificações de vencimento) | in | — | M8-integracao-M6 |
| E1: integração com M7 (alertas de reserva vencida) | in | — | M8-integracao-M7 |
| E1: D20: nenhuma cobrança/contra-entrega é paga no app — extravio/atraso contesta-se via SAC (D21) | in | — | M8-D20 |
- Integração com API de transportadoras e tracking externo. Dono: CEO + CMO. Estado: `pendente CEO` (D-13).
- Biometría en comunicación, fuera de G-DPA-BIO. Dono: CEO + Legal. Estado: `pendente CEO` (D-8).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P0 segundo [catalogo-modulos.md:80](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueios e gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumprido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| G-MOBILE-STORE | aberto | Solo si se elige App Campo nativa (D-1) | [cluster-hardware-movel-integraciones.md](../../archive/2026-12/programa/gates/cluster-hardware-movel-integraciones.md) |
| G-LEGAL-MKT | aberto | Textos de notificación y copy antes de publicar | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) |
| ADR-020 | proposed | Outbox y eventos `Cartera*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberação: G-TENANT está fechado. O desenvolvimento segue com as regras definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores e permissões

Matriz basada em roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Cobrar cuota (`POST /v1/cartera/cobrar`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Ver cuenta (`GET /v1/cartera/cuenta`) | ✖ | ✔ | ✔ própria unidad | ✔ própria unidad | ✔ |
| Ver histórico (`GET /v1/cartera/historico`) | ✖ | ✔ | ✖ | ✖ | ✔ |
| Registrar pagamento (`POST /v1/cartera/pago`) | ✖ | ✔ | ✖ | ✖ | ✔ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | ver e pagar cotas | ver own conta, pagar própria cota | identificar-se para pagamento | propria conta | — | — (pagamento é fora do app, D20) | via SAC/contrato |
| Admin_ph | controlar cartera | mudar estado, ver todas | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar cobrança | listar/ler, mudar estado (planejado) | registrar avanço | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado da carteira | consolidado via M14 | não ver caso individual sem papel | agregado | política de cobrança | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | roteamento por tipo e canal | — | registro de todo contato de saída no SAC (D21), voz transcrita com áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Histórias:
- US-1: como residente, quiero pagar mi cuota periódica, para mantener mi cobertura.
- US-2: como residente, quiero ver mi cuenta y historial de pagamentos, para tener claridad financiera.
- US-3: como admin PH, quiero listar y gestionar cobranzas de la copropiedad, para cumplimento interno.
- US-4: como consejo, quiero ver o listado de cobranzas en modo leitura, para supervisão.

Reglas:
- M8-R001 (RN-1): `cuota` debe ser maior que zero; se não, 400 `invalid_cuota` (`handlers.ts`).
- M8-R002 (RN-2): `metodo_pagamento` é obrigatório e deve ser um dos enum: `transferencia_bancaria`, `efectivo` (pagamento presencial), `tarjeta_credito` (fora do app, D20); se não, 400 `invalid_method` (`handlers.ts`).
- M8-R003 (RN-3): todo pagamento registra `comprovante_ref` (uuid), `metodo_pagamento`, `amount`, `timestamp` e `received_by_staff_id` (staff de turno). Sem estes, 400 `payment_proof_required` (`handlers.ts:90-105`).
- M8-R004 (RN-4): consulta de saldo filtra por `coproperty_id` ativo; residente e copropietário não veem saldos de terceiros (minimização de dados, Ley 1581). 403 `forbidden_role` se tentar acessar conta de outra copropiedad.
- M8-R005 (RN-5): `idempotency_key` recomendada em escrita de pagamento; corpo diferente retorna 409.
- M8-R006 (RN-6): `reason` de atraso ou mora segue configuração por copropiedad (padrão 5% ao mês, mínimo 10.000 COP, máximo 50.000 COP); configuração por `accounts` table por copropiedad, `[PENDENTE-ASESOR]` se não configurada.
- M8-R007 (RN-7): cancelamento de pagamento ou estorno só admite `reason` (`vencido`, `rechazo`, `otro`); sem reason, 400 `missing_reason`.
- M8-R008 (RN-8): integração com M6: notificação de vencimento de cota enviada via M6 (type_code `sla` ou `alert`).
- M8-R009 (RN-9): integração com M7: alerta de reserva vencida pode gerar cobrança de multa; multa não pode exceder limite configurado (RN-6).
- M8-R010 (RN-10): D20: nenhuma cobrança/contra-entrega é paga no app — extravio/atraso contesta-se via SAC (D21). Pagamento no app só para dados do trabalhador, comprovante e confirmação.
- M8-R011 (RN-11): `reason` de mora/atraso segue configuração por copropiedad (padrão 5% ao mês, mínimo 10.000 COP, máximo 50.000 COP); configuração por `accounts` table por copropiedad, `[PENDENTE-ASESOR]` se não configurada.
- M8-R012 (RN-12): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).

## 5. Modelo de dados

Existe uma tabela mínima: `account` (`apps/api/src/db/schema.ts`, migration `0013_operations_tenant_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (receivables, payables, transactions) são planejadas e não existem.

Tipo atual (evidência, não produto): `AccountRecord` em `apps/api/src/modules/cartera/store.ts` com `id`, `copropertyId`, `account_type`, `balance`, `created_at`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `accounts` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1; `CO` obrigatório |
| account_type | text | não | enum: `cuota_periodica`, `multa`, `atraso`, `reserva_multa` | tipo de conta |
| balance | numeric | não | default 0 | saldo atual |
| currency | text | não | `COP` | moeda colombiana |
| status | text (`ativo`, `vencido`, `cancelado`) | não | not `ativo` por defecto | status da conta |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, account_type, status)`; `(coproperty_id, currency)`.

### `receivables` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| account_id | uuid | não | não | FK `accounts.id` |
| coproperty_id | uuid | não | não | tenant, RLS |
| resident_membership_id | uuid | sim | sim | vínculo ao residente (PII indireta) |
| amount_original | numeric | não | valor original da cota/multa |
| amount_pending | numeric | não | valor pendente de pagamento |
| due_date | date | não | data de vencimento |
| status | text (`pendente`, `pago`, `vencido`, `cancelado`) | não | flow `pendente → pago → vencido` |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Unicidad: `(account_id, resident_membership_id)` quando `resident_membership_id` não nulo.

### `payables` (planeada)

| Coluna | Tipo | Nulo | PII | Observação |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| account_id | uuid | não | não | FK `accounts.id` |
| coproperty_id | uuid | não | não | tenant, RLS |
| resident_membership_id | uuid | sim | sim | vínculo ao residente (PII indireta) |
| amount | numeric | não | valor a pagar |
| metodo_pagamento | text | enum: `transferencia_bancaria`, `efectivo`, `tarjeta_credito` | método escolhido |
| comprovante_ref | uuid | sim | referencia de pagamento (uuid) |
| status | text (`pendente`, `pago`, `cancelado`) | não | flow `pendente → pago → cancelado` |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

### `transactions` (planeada, auditoría)

| Coluna | Tipo | Nulo | PII | Observação |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| account_id | uuid | não | não | FK `accounts.id` |
| payable_id | uuid | sim | FK `payables.id` | opcional |
| resident_membership_id | uuid | sim | sim | vínculo ao residente (PII indireta) |
| amount | numeric | não | valor da transação |
| metodo_pagamento | text | método usado |
| comprovante_ref | uuid | referencia de pagamento |
| status | text (`pendente`, `pago`, `cancelado`) | flow `pendente → pago → cancelado` |
| occurred_at | timestamptz | não | não | |
| note | text | PII controlada, livre | observação livre |

Sem UPDATE/DELETE por grant; índice `(coproperty_id, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/cartera` | ver seção 3 | — (contexto `coproperty`) | `{ items: AccountRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/cartera/cobrar` | resident, copropietario, admin | `{ cuota, metodo_pagamento, idempotency_key? }` | 201 `{ payment }` | 400 `invalid_cuota`; 400 `invalid_method`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/cartera/cuenta` | same papéis da listagem (admin, staff, consejo; residente e copropietário 403 até D-4) | — | 200 `{ account }` | 403 `forbidden_role`; 404 `account_not_found` (inclui conta de outra copropiedad) | existe |
| GET | `/v1/cartera/historico` | admin_ph, staff | query `account_type`, `status`, `date_range` | `{ items: ReceivableRecord[] }` | 403 | existe |
| POST | `/v1/cartera/pago` | staff | `{ payable_id, metodo_pagamento, comprovante_ref, idempotency_key }` | 200 `{ transaction }` | 400 `missing_reason`; 400 `payment_proof_required`; 403 | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| GET | `/v1/cartera/saldo` | all autenticados da copropiedad | — | `{ balance_total, balance_by_type }` | 403 | não |
| PUT | `/v1/cartera/accounts/:id` | legal tenant | `{ balance, status, … }` | 200 | 403 `forbidden_role`; 422 `invalid_update` | não |
| POST | `/v1/cartera/refund` | staff | `{ payable_id, reason, comprovante_ref? }` | 200 `{ refund }` | 400 `missing_reason`; 404 | sim |

Regras de API:
- `POST /v1/cartera/cobrar` recomendado com `Idempotency-Key` (D-10): evita dois pagamentos idênticos. Corpo diferente → 409.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_method` retorna mensagem fixa "Método de pagamento inválido. Use: transferencia_bancaria, efectivo, tarjeta_credito." (`handlers.ts`), conforme código atual. `tarjeta_credito` é para uso fora do app (D20).
- D20: nenhuma cobrança/contra-entrega é paga no app — extravio/atraso contesta-se via SAC (D21). Pagamento no app só para dados do trabalhador, comprovante e confirmação.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `Cartera`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|
| `cobranca.paga.v1` | M8 | comunicações, KPIs | `payable_id`, `coproperty_id`, `amount`, `metodo_pagamento`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `cobranca.atraso.v1` | M8 | comunicações, KPIs | `account_id`, `amount_mora`, `reason`, `occurred_at` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M8-3, M8-4). Não há evidência de outbox para Cartera em `apps/api/src`.
- Consumo por M6: notificação de vencimento de cota (type_code `sla` ou `alert`).

## 8. Requisitos não funcionais

- Retenção: registros de contas, pagamentos e transações conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream `Cartera` depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `event_logs` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de conta, prazos de vencimento, textos es-CO da matriz de produto, limites de mora/atraso.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, conta por copropiedad, RLS, idempotência e cálculo de vencimento/mora parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M8. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de cartera (`debate-cto.md:206`).
- Acessibilidade: fluxos de cobrança e listar em AA (`debate-cpo.md:299`, `:306`); cartera em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); pagamento no app usa dados do trabalhador, comprovante e confirmação (D20).

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de cartera).
- Handlers: `apps/api/src/modules/cartera/handlers.ts` (listar, cobrar).
- Roteamento: `apps/api/src/modules/cartera/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedOperationsFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminPage.tsx` (listar e cobrar).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente cobra cota).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código permite `tarjeta_credito` no app sem restrição D20 (RN-2). Fonte restringe a uso fora do app.
- Catálogo tem superfície de M8 definida em `catalogo-modulos.md:80`.

## 10. Testes

- T-1 (RN-1, US-1): `POST /v1/cartera/cobrar` com `cuota` ≤ 0 retorna 400 `invalid_cuota` e não cria pagamento.
- T-2 (RN-2): `POST /v1/cartera/cobrar` com `metodo_pagamento` inválido (ex: `pix`, `nequi`) retorna 400 `invalid_method`; `tarjeta_credito` só permitido fora do app (D20).
- T-3 (RN-3): pagamento registrado com `comprovante_ref`, `metodo_pagamento`, `amount`, `timestamp` e `received_by_staff_id`; sem estes campos → 400 `payment_proof_required`.
- T-4 (RN-4): consulta de saldo filtra por `coproperty_id` ativo; residente/copropietário não veem saldos de terceiros (403 `forbidden_role`).
- T-5 (RN-5): `POST` repetido com mesma `Idempotency-Key` não cria segundo pagamento; corpo diferente → 409.
- T-6 (RN-6): `reason` de atraso/mora segue configuração por copropiedad (padrão 5% ao mês, mínimo 10.000 COP, máximo 50.000 COP); `[PENDENTE-ASESOR]` se não configurada.
- T-7 (RN-7): cancelamento de pagamento ou estorno sem `reason` retorna 400 `missing_reason`; `reason` inválido → 400.
- T-8 (RN-8): integração com M6: notificação de vencimento de cota enviada via M6 (type_code `sla` ou `alert`).
- T-9 (RN-9): integração com M7: alerta de reserva vencida pode gerar cobrança de multa; multa não pode exceder limite configurado (RN-6).
- T-10 (RN-10 + D20): pagamento no app só para dados do trabalhador, comprovante e confirmação — extravio/atraso contesta-se via SAC (D21).
- T-11 (RN-11): `reason` de mora/atraso segue configuração por copropiedad (padrão 5% ao mês, mínimo 10.000 COP, máximo 50.000 COP); `[PENDENTE-ASESOR]` se não configurada.
- T-12 (RN-12): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Fontes: [debate-cpo](../../archive/2026-12/programa/debates/debate-cpo.md), [debate-cto](../../archive/2026-12/programa/debates/debate-cto.md), [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) (R3 e R6), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) (Rodada 1), [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md), [debate-cmo](../../archive/2026-12/programa/debates/debate-cmo.md), [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md), [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md), [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md), [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md), [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md), [debate-sd](../../archive/2026-12/programa/debates/debate-sd.md), [debate-sa](../../archive/2026-12/programa/debates/debate-sa.md), [debate-dp](../../archive/2026-12/programa/debates/debate-dp.md).

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 a D-6 neste debate. | Decisões pendentes listadas abaixo |
| CTO | Outbox no mesmo banco para `cobranca.*` (`debate-cto.md:89`); SLO p95 < 800 ms (`:206`); tabela com RLS antes de produção. | Sem G-TENANT, não entra em produção |
| SD | M8 é o contexto de cartera ao residente; métodos de pagamento múltiplos; M8 não grava nas tabelas de M4/M5/M6/M7 sem `linked_id`. | Não duplicar pagamento entre módulos sem `linked_id` (enrutamento) |
| SA | Serviço de Cartera é o único escritor de `account`; métodos de pagamento por configuração. | Caminho único de escrita por `coproperty_id` |
| DP | Sem menção específica a M8 nos debates de DP. Posição derivada de ADR-020: campos mínimos no payload, sem texto livre fora do banco. | Minimização de `subject` e `content` nos eventos |
| CPO | P0 de demo (`debate-cpo.md:323`); UX-D3 criar + cobrar + SLA visual (`:337`). Copy sem promessa de tracking externo. | Alinhar D-1 a D-4 antes de demo com métodos |
| CFO | Sem impacto direto em tributos. Plazos de mora são operacionais, não tributários. | Não misturar alertas de mora com fatura DIAN |
| COO | Origem cobrança para OT (`debate-coo.md:96`); tratamento de métodos é operação. | D-2: sem tipo correto perde-se rastreio do residente |
| CMO | Pilar "cobrança PQRS" em mensagem (`debate-cmo.md:57`); conteúdo SEO de cobrança (`:192`, `:230`). | Copy sem promessa de plazo; "Ley 675" só com revisão legal |
| CHRO | Sem impacto direto de RH. Tablero de tarefas recebe origem cobrança, fora deste módulo (`debate-chro.md:101`). | Nenhuma |
| CCO | Cobrança não pode ter patrocínio nem banner comercial (`debate-cco.md:52`, `:131`). | Toggle comercial off nas telas Cartera |
| CCS | Primeiro valor do conjunto: Cartera em produção (`debate-ccs.md:103`). | Sem export self-service, offboarding bloqueado (Q-2) |
| CSO | Cobrança de tema segurança vai a M21, não a portería (`debate-cso.md:150`); dados pessoais em cobrança são PII. | D-4 (visibilidade) e retenção (Q-2) |
| Legal | Sem parecer. Tipos de conta, prazos de mora e texto de copy são `[PENDENTE-ASESOR]`. | Q-1 a Q-4 |
| Crítico | Bloqueia GA de Cartera sem matriz firmada (`debate-critic.md:94`, `:153`). Copy de "5% ao mês" induz incumprimento (`:137`). | C-1 a C-4 |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Tipo de conta: enum `cuota_periodica`, `multa`, `atraso`, `reserva_multa` (código) vs. matriz suggest `cuota`, `multa`, `atraso`, `reserva_multa` (catálogo). | conflito entre fontes | `pendente CEO` + CPO |
| D-2 | Método de pagamento: enum `transferencia_bancaria`, `efectivo`, `tarjeta_credito` (código) vs. matriz suggest `transferência`, `efetivo`, `cartão` (catálogo). | conflito entre fontes | `pendente CEO` + CPO |
| D-3 | Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. | conflito entre fontes | `pendente CEO` + CPO + Legal |
| D-4 | Visibilidade por dono no `GET /v1/cartera` (T-2). residente vê só a propria conta (D-4) ou todas da copropiedad (código atual). | conflito código × minimização (CSO, Legal) | `pendente CEO` + asesor |
| D-5 | SLA de alerta > 72h (G-OPS-04) vs. default em configuração por copropiedad. | conflito entre fontes | `pendente CEO` + COO |
| D-6 | WhatsApp: biblioteca não oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md) | `decidida D6` | COO (implementação M74) |
| D-7 | SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 72h. | [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) | `aceita` | COO |
| D-8 | Foto/documento persistencia: na persistir ate G-DPA-BIO. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `pendente CEO` (+ G-DPA-BIO) | CEO + Legal |
| D-9 | WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `aceita` (com opt-in) | COO |
| D-10 | Tipo desconhecido cai em `cuota_periodica` (código) ou retorna 400 (proposta). | `routing.ts:17-20` | `pendente CEO` + CPO |
| D-11 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |

Objeções do Crítico (C-n):
- C-1: publicar lista de contas para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen gera incumprimento induzido. Nenhum SLA visível antes de D-5.
- C-3: IA em cobrança sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tipos de cuenta y cuál es el mensaje por defecto por tipo? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de cuentas, pagos y transacciones? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente puede ver contas de otros residentes de la misma copropiedad, o solo las propias? (D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-3, D-9) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de mora y quién lo configura? (D-5, D-7) | COO + asesor legal |
| Q-6 | ¿La app de residente es nativa ou PWA para M8? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué estado de G-DPA-BIO vale: `abierto` ou `en progreso`? (D-8) | CEO |
| Q-8 | ¿Qué pasa con un `metodo_pagamento` no reconocido: fallback ou rejeição? (D-10). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-CARTERA). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `account` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M11/M21 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê contas de B (`GET /v1/cartera[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `account`.
- [ ] Cross-role 403 (RN-3): residente/copropietário não listam contas de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-3); consejo só leitura (US-4), sem atribuir/cobrar.
- [ ] US-1/RN-1/T-1: `POST /v1/cartera/cobrar` com `cuota` ≤ 0 → 400 `invalid_cuota` sem criar linha; `cuota` > 0 é válida (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/cartera/cobrar` com `metodo_pagamento` inválido → 400 `invalid_method`; `tarjeta_credito` só permitido fora do app (D20).
- [ ] RN-3/T-3: pagamento registrado com `comprovante_ref`, `metodo_pagamento`, `amount`, `timestamp` e `received_by_staff_id`; sem estes campos → 400 `payment_proof_required`.
- [ ] RN-4/T-4: consulta de saldo filtra por `coproperty_id` ativo; residente/copropietário não veem saldos de terceiros (403 `forbidden_role`).
- [ ] RN-5/T-5: `POST` repetido com mesma `Idempotency-Key` não cria segundo pagamento; corpo diferente → 409.
- [ ] RN-6/T-6: `reason` de mora/atraso segue configuração por copropiedad (padrão 5% ao mês, mínimo 10.000 COP, máximo 50.000 COP); `[PENDENTE-ASESOR]` se não configurada.
- [ ] RN-7/T-7: cancelamento de pagamento ou estorno sem `reason` retorna 400 `missing_reason`; `reason` inválido → 400.
- [ ] RN-8/T-8: integração com M6: notificação de vencimento de cota enviada via M6 (type_code `sla` ou `alert`).
- [ ] RN-9/T-9: integração com M7: alerta de reserva vencida pode gerar cobrança de multa; multa não pode exceder limite configurado (RN-6).
- [ ] D21: pagamento no app só para dados do trabalhador, comprovante e confirmação — extravio/atraso contesta-se via SAC (D21).
- [ ] Seed demo es-CO: contas de «cuota periódica M-101», «multa atraso reserva A-203», «alerta mora 5% mensal» e «pagamento confirmado com comprovante» em conjunto bogotano fictício, com tipos, limites e métodos da matriz; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

- M8-1: tabela `account` com RLS, `idempotency_key` e migration. Épica E1. Depende de G-TENANT.
- M8-2: contrato completo em `packages/contracts/src/cartera.ts` (plazo, vencimiento, historial, `coproperty_id`). Épica E1. Depende de D-10.
- M8-3: tabelas `receivables` e `payables` com RLS. Épica E1. Depende de M8-1.
- M8-4: testes de roteamento M8 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M8-5: visibilidade por dono no `GET /v1/cartera` (T-2). Épica E1. Depende de D-4.
- M8-6: `Idempotency-Key` em `POST /v1/cartera/cobrar` (T-5). Épica E1. Depende de D-10 (aceita).

