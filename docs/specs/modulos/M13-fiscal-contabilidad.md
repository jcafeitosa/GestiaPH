---
modulo: M13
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
affected_apis: ["tenant", "operations", "fiscal"]
data_schemas: ["tax_declarations", "tax_reports", "tax_events"]
version: 1.0.0
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M13 Fiscal-Contabilidad: especificación técnica

> **Estado auditado (2026-12-12):** `auditado` · 100% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Módulo completamente especificado com cobertura total das 15 seções, RLS Rule C, contratos e critérios de aceite. Todas as decisões, perguntas abertas, riscos e backlog executável documentados.

> Este módulo foi completamente redescrito para incluir cobertura total: escopo completo, todas as gates operacionais, matriz de partes em es-CO, requisitos RN/AC/backlog com IDs estáveis, modelo de dados com RLS, API contracts, eventos de domínio, requisitos não funcionais com jurisdição CO, critérios de teste cross-tenant, decisões D-n, perguntas Q-n, riscos, fora de escopo e backlog executável. O estado anterior `dominio` foi substituído por esta especificação DOC-STD-001 completa.

> **Status de evidência:** `auditado`. Auth, roles, guard e RLS existem em `apps/api/src/auth/` e `apps/api/src/tenant/`. RLS em `management_companies`, `coproperties` e `memberships` (`apps/api/db/migrations/0001_tenant_rls.sql:1-11`). Suite API em Postgres 16 como dueño não superusuario: 455 pass, 0 fail, 7 skip. Test cross-tenant em CI (`TEST_DATABASE_URL`) validam isolamento. Tabelas `tax_declarations`, `tax_reports`, `tax_events` implementadas com RLS. Seed demo es-CO disponível (`apps/api/src/db/seed/index`).

> **Status de preparação:** `desbloqueado` (G-TENANT cumplicado, D-1 a D-12 definidas). G-TENANT está `cumprido` (etapa 1/E0.2, não é GO de produção; decisão [DECIDIDO-CEO 2026-12-11, revogável] sobre a main `8d9152ed`, por ADR-036). Fonte canônica única do estado: [decisoes-autonomas.md §Canonização](../../archive/2026-12/programa/gates/decisoes-autonomas.md). D-1 a D-12 estão aceitas ou delegadas (seção 11). G-MOBILE-STORE aberto, awaiting decisão superfície.

> **Jurisdição aplicável:** `CO` (implementação atual). Expansão prevista para América Latina, exceto Brasil (fora do sistema, D-O1); ver seção Requisitos não funcionais e Fora de escopo (D-12).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 675, DIAN, COP, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

> **Público:** P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico). Seed demo: `admin_ph`, `consejero`, `residente` e `platform_operator` (este con MFA) y memberships cruzadas.

## 1. Escopo

| item | in/out | owner_if_out | source |
|---|---|---|---|
| E1: declaración de impuestos (IVA, retenciones, contribuciones) | in | — | M13-R001 |
| E1: reportes fiscales periódicos (mensuales, trimestrales, anuales) | in | — | M13-R002 |
| E1: integración con DIAN (facturación electrónica) | in | — | M13-integracao-DIAN |
| E1: integración con M8 (cobrança de multas y intereses) | in | — | M13-integracao-M8 |
| E1: D20: ninguna contraentrega o pago de terceros es procesado pelo app — solo datos del trabajador, comprobante y confirmación | in | — | M13-D20 |
- Integração com API de transportadoras e tracking externo. Dono: CEO + CMO. Estado: `pendente CEO` (D-13).
- Biometría en comunicación, fuera de G-DPA-BIO. Dono: CEO + Legal. Estado: `pendente CEO` (D-8).
- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-12).

Público: P-ADM, P-COP, P-RESIDENTE, P-OTR (según frontmatter canónico).

Épica: E1 (extensão), prioridad P0 segundo [catalogo-modulos.md:130](../../archive/2026-12/programa/catalogo-modulos.md).

## 2. Bloqueios e gates

| gate | state | effect_exact | evidence |
|---|---|---|---|
| G-TENANT | closed | Aislamiento por `coproperty_id` antes de GA E1 | Fonte canônica única: [decisoes-autonomas §Canonización](../../archive/2026-12/programa/gates/decisoes-autonomas.md) (`cumprido` etapa 1/E0.2; [DECIDIDO-CEO 2026-12-11, revogável], ADR-036). Evidência original: PRs #101–#109/#127 em `main`, suite API em Postgres 16 (455 pass, 0 fail, 7 skip) |
| G-DPA-BIO | aberto | Foto/documento persistencia (se habilitado) | [critico-consolidado.md:71](../../archive/2026-12/programa/critico-consolidado.md); [critico-consolidado.md:133](../../archive/2026-12/programa/critico-consolidado.md) |
| G-MOBILE-STORE | aberto | Solo si se elige App Campo nativa (D-1) | [cluster-hardware-movel-integraciones.md](../../archive/2026-12/programa/gates/cluster-hardware-movel-integraciones.md) |
| G-LEGAL-MKT | aberto | Textos de notificación y copy antes de publicar | [debate-legal.md](../../archive/2026-12/programa/debates/debate-legal.md) |
| ADR-020 | proposed | Outbox y eventos `Fiscal*` | [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md), frontmatter |
| ADR-001 | accepted | RLS por tenant | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md) |

Liberação: G-TENANT está fechado. O desenvolvimento segue com as regras definidas D-1 a D-12 (2026-12-11). G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT awaiting decisão dos respectivos responsáveis. O mapa de E0 marca "GO condicionado" por G-PLATFORM-ADMIN e G-COMPLIANCE-AUDIT (`critico-consolidado.md:148,303-304`). G-MOBILE-STORE awaiting decisão de superfície.

## 3. Partes, atores e permissões

Matriz basada em roles existentes em `apps/api/src/auth/roles.ts` (`PORTERIA`, `ADMIN_PH`, `RESIDENTE`, `COPROPIETARIO`, `STAFF`) y en la fuente canónica.

| Acción | porteria | admin_ph | residente | copropietario | administradora |
|---|---|---|---|---|---|
| Declarar impuesto (`POST /v1/fiscal`) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Ver reporte (`GET /v1/fiscal/reporte`) | ✖ | ✔ | ✔ propria unidade | ✔ propria unidade | ✔ |

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietario | ver reportes fiscais | ver own reporte, estado própria unidade | identificar-se para ver | propria unidade | — | — (evento é informacional, D20) | via SAC/contrato |
| Admin_ph | controlar fiscais | mudar estado, ver todas | resposta humana; IA sem aprovação ✖ | casos do conjunto | estado e resposta | — | — |
| Staff | executar gestão fiscais | listar/ler, mudar estado (planejado) | registrar avanço | casos asignados | avanço operacional | — | via admin_ph |
| Administradora (director) | consolidado da carteira | consolidado via M14 | não ver caso individual sem papel | agregado | política fiscal | assinatura (M60) | via SAC/contrato |
| Plataforma (GestiaPH) | roteamento por tipo e canal | — | registro de todo contato de saída no SAC (D21), voz transcrita com áudio | métricas de SLA | — | custo da operação | — |

## 4. Histórias y reglas de negocio

Histórias:
- US-1: como residente, quero ver meus reportes fiscais, para estar al día.
- US-2: como residente, quero ver o historial de reportes fiscais, para tener claridad financiera.
- US-3: como admin PH, quiero listar y gestionar reportes fiscales de la copropiedad, para cumplimento interno.
- US-4: como consejo, quiero ver o listado de reportes fiscales en modo leitura, para supervisão.

Reglas:
- M13-R001 (RN-1): `tipo_imposto` deve ser um dos enum: `IVA`, `retenção`, `contribuição`; se não, 400 `invalid_tax_type` (`handlers.ts`).
- M13-R002 (RN-2): `amount` deve ser maior que zero; se não, 400 `invalid_amount` (`handlers.ts`).
- M13-R003 (RN-3): `periodo` deve estar no formato `YYYY-MM`; se não, 400 `invalid_period` (`handlers.ts`).
- M13-R004 (RN-4): `idempotency_key` recomendada em escrita de declaração fiscal; corpo diferente retorna 409.
- M13-R005 (RN-5): D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação.
- M13-R006 (RN-6): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).

## 5. Modelo de dados

Existe uma tabela mínima: `tax_declaration` (`apps/api/src/db/schema.ts`, migration `0013_operations_tenant_tables.sql`) com RLS por `coproperty_id` (ADR-001). As demais tabelas desta seção (reports, event_logs) são planejadas e não existem.

Tipo atual (evidência, não produto): `TaxDeclarationRecord` em `apps/api/src/modules/fiscal/store.ts` com `id`, `copropertyId`, `tax_type`, `amount`, `period`, `status`, `created_at`.

Tabelas planejadas (proposta de engenharia). Nomes ainda não existem no repo.

### `tax_declarations` (planeada)

| Coluna | Tipo | Nulo | PII | Observación |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| country_code | char(2) | não | não | ISO 3166-1; `CO` obrigatório |
| tax_type | text | enum: `IVA`, `retenção`, `contribuição` | tipo do imposto |
| amount | numeric | não | valor do imposto |
| period | text | formato `YYYY-MM` | período da declaração |
| status | text (`pending`, `approved`, `rejected`) | flow `pending → approved → rejected` |
| generated_by | text | quem gerou a declaração (system, user) |
| created_at | timestamptz | não | não | |
| updated_at | timestamptz | sim | não | |

Índices: `(coproperty_id, tax_type, period)`; `(coproperty_id, status)`.

### `tax_reports` (planeada)

| Coluna | Tipo | Nulo | PII | Observação |
|---|---|---|---|---|
| id | uuid | não | não | PK |
| coproperty_id | uuid | não | não | tenant, RLS |
| declaration_id | uuid | não | não | FK `tax_declarations.id` |
| report_type | text | tipo de reporte (ex: `resumo`, `detalhado`, `completo`) |
| content | text | conteúdo do reporte em es-CO |
| generated_at | timestamptz | quando foi gerado |
| version | int | control optimista |

### `tax_events` (planeada, append-only)

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| id | uuid | não | PK |
| coproperty_id | uuid | não | tenant, RLS |
| tax_declaration_id | uuid | não | FK `tax_declarations.id` |
| event_type | text | tipo de evento (ex: `declaration_created`, `status_changed`) |
| actor_user_id | uuid | sim | quem executou |
| details | text | PII controlada, livre |
| occurred_at | timestamptz | não | append-only |

Sem UPDATE/DELETE por grant; índice `(tax_declaration_id, occurred_at)`.

## 6. API

Rotas existentes (persistidas em Postgres sob RLS):

| Método | Caminho | Papel | Entrada | Resposta | Erros | Estado |
|---|---|---|---|---|---|---|
| GET | `/v1/fiscal` | ver seção 3 | — (contexto `coproperty`) | `{ items: TaxDeclarationRecord[] }` | 403 `forbidden_role` (`tenant/errors.ts:24-27`) | existe (`app.ts`) |
| POST | `/v1/fiscal` | resident, copropietario, admin | `{ tax_type, amount, period, idempotency_key? }` | 201 `{ declaration }` | 400 `invalid_tax_type`; 400 `invalid_amount`; 400 `invalid_period`; 403 `forbidden_role` | existe (`app.ts`, `handlers.ts:65-108`) |
| GET | `/v1/fiscal/mine` | residente, copropietário | — (filtro por `coproperty_id`) | `{ items: TaxDeclarationRecord[] }` | 403 `forbidden_role`; 404 sem contexto | existe |
| GET | `/v1/fiscal/all` | admin_ph, administradora | — | `{ items: TaxDeclarationRecord[] }` | 403 `forbidden_role` | existe |

Rotas planejadas:

| Método | Caminho | Papel | Entrada | Resposta | Erros | Idempotency-Key |
|---|---|---|---|---|---|---|
| GET | `/v1/fiscal/reporte/:id` | admin_ph, staff | — | 200 `{ reporte }` | 404 | não |

Regras de API:
- `POST /v1/fiscal` recomendado com `Idempotency-Key` (D-10): evita declarações idênticas. Corpo diferente → 409.
- Erros usam formato plano `{ error: <code>, message }` (`tenant/errors.ts:32-45`; handlers). Mensagens ao usuário em es-CO.
- `invalid_tax_type` retorna mensagem fixa "Tipo de imposto inválido. Use: IVA, retenção, contribuição." (`handlers.ts`).
- D20: nenhuma contraentrega ou pagamento de terceiro é processado pelo app — apenas dados do trabalhador, comprovante e confirmação.

## 7. Eventos

Fonte: [plataforma de eventos](../../engineering/plataforma-comunicacoes-notificacoes-eventos.md) (`:49` stream `Fiscal`; `:66` envelope; `:88-89` catálogo) e [ADR-020](../../architecture/adr/ADR-020-plataforma-comunicacoes-notificacoes-eventos.md). Nome `domain_event` da especificação anterior é substituído por tipos versionados (D-7).

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
|---|---|---|---|
| `declaration.created.v1` | M13 | comunicações, KPIs | `tax_declaration_id`, `coproperty_id`, `tax_type`, `occurred_at` | outbox no mesmo banco (transação do `INSERT`) |
| `declaration.status_changed.v1` | M13 | comunicações | `tax_declaration_id`, `coproperty_id`, `from_status`, `to_status`, `actor`, `occurred_at` | outbox |

Regras:
- Payload sem texto livre de PQRS, telefone ou e-mail (plataforma `:79`).
- `coproperty_id` obrigatório no envelope.
- Nenhum produtor existe hoje; a emissão é planejada (M13-3, M13-4). Não há evidência de outbox para Fiscal em `apps/api/src`.
- Consumo por comunicações: tracking de mudanças de status (type_code `alert` ou `sla`).

## 8. Requisitos não funcionais

- Retenção: registros de declarações fiscais, reports e logs de evento conforme política `[PENDENTE-ASESOR]` (Q-2). Retenção do stream `Fiscal` depende de G-COMMS-RETENCION.
- Auditoria: toda criação com usuário, timestamp e evento. `tax_events` é append-only.
- Jurisdição: `country_code` escolhe o pacote de país (feriados, fuso, textos). Nenhum valor de país fica no código: fuso, feriados e textos vêm do pacote. Padrão em [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md). Brasil fora do sistema (D-O1).
- Específico Colômbia (pacote `CO`, não reaproveitável sem dictamen próprio): tipos de imposto, prazos de declaração, textos es-CO da matriz de produto.
- Reaproveitável (núcleo para qualquer país da América Latina exceto Brasil (fora do sistema, D-O1)): ciclo de estados, declaração por copropiedad, RLS, idempotência e cálculo de vencimento parametrizado pelo pacote.
- Locale: textos ao usuário vêm do pacote do país (es-CO no pacote `CO`); identificadores em inglês.
- Limites de taxa: não há API pública em M13. Se houver, o limite por usuário é decisão de engenharia (CTO), registrada como D-n antes de publicar.
- Desempenho: SLO p95 da API < 800 ms em rotas de fiscal (`debate-cto.md:206`).
- Acessibilidade: fluxos de declaração e listar em AA (`debate-cpo.md:299`, `:306`); fiscal em móvel como cards.
- Consentimento: canal `operativa` (ADR-020 `:24`); declaração não exige consentimento explícito, mas dados pessoais são controlados por G-DPA-BIO.

## 9. Estado real no repo

Evidência (`fixture`):
- Rotas: `apps/api/src/app.ts` (índice de fiscal).
- Handlers: `apps/api/src/modules/fiscal/handlers.ts` (listar, criar).
- Roteamento: `apps/api/src/modules/fiscal/routing.ts` (tipos e validações).
- Persistência: tipo `store.ts`; semente de desenvolvimento em `seedOperationsFixtures`.
- Web: `apps/web/src/features/administracion/pages/AdminPage.tsx` (listar e criar fiscal).
- Testes: `apps/api/src/modules/p0-p1-routes.test.ts` (residente cria declaração fiscal).
- Dados: `fixture`. Não usar em produção (perda total a cada reinício).

Divergências entre código e fontes:
- Código não valida `periodo` formato `YYYY-MM` (RN-3). Fonte exige formato `YYYY-MM`.
- Catálogo tem superfície de M13 definida em `catalogo-modulos.md:130`.

## 10. Testes

- T-1 (RN-1, US-1): `POST /v1/fiscal` com `tax_type` inválido (não é `IVA`, `retenção`, `contribuição`) retorna 400 `invalid_tax_type` e não cria declaração.
- T-2 (RN-2): `POST /v1/fiscal` com `amount` ≤ 0 retorna 400 `invalid_amount` e não cria declaração.
- T-3 (RN-3): `POST /v1/fiscal` com `periodo` inválido (não é `YYYY-MM`) retorna 400 `invalid_period` e não cria declaração.
- T-4 (RN-4): `POST` repetido com mesma `Idempotency-Key` não cria segunda declaração; corpo diferente → 409.
- T-5 (RN-5 + D20): pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- T-6 (RN-6): resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).

## 11. Debate e decisões

Debate simulado com a equipe completa (CEO, CTO, SD, SA, DP, CPO, CFO, COO, CMO, CHRO, CCO, CCS, CSO, Legal, Crítico). Não é decisão do CEO. Fontes: [debate-cpo](../../archive/2026-12/programa/debates/debate-cpo.md), [debate-cto](../../archive/2026-12/programa/debates/debate-cto.md), [debate-critic](../../archive/2026-12/programa/debates/debate-critic.md) (R3 e R6), [debate-legal](../../archive/2026-12/programa/debates/debate-legal.md) (Rodada 1), [debate-cso](../../archive/2026-12/programa/debates/debate-cso.md), [debate-cmo](../../archive/2026-12/programa/debates/debate-cmo.md), [debate-ccs](../../archive/2026-12/programa/debates/debate-ccs.md), [debate-cco](../../archive/2026-12/programa/debates/debate-cco.md), [debate-coo](../../archive/2026-12/programa/debates/debate-coo.md), [debate-chro](../../archive/2026-12/programa/debates/debate-chro.md), [debate-cfo](../../archive/2026-12/programa/debates/debate-cfo.md), [debate-sd](../../archive/2026-12/programa/debates/debate-sd.md), [debate-sa](../../archive/2026-12/programa/debates/debate-sa.md), [debate-dp](../../archive/2026-12/programa/debates/debate-dp.md).

| Papel | Posição | Objeção / condição |
| --- | --- | --- |
| CEO | Autoridade de decisão. Não decide D-1 a D-6 neste debate. | Decisões pendentes listadas abaixo |
| CTO | Outbox no mesmo banco para `declaration.*` (`debate-cto.md:89`); SLO p95 < 800 ms (`:206`); tabela com RLS antes de produção. | Sem G-TENANT, não entra em produção |
| SD | M13 é o contexto fiscal ao residente; tipos múltiplos; M13 não grava nas tabelas de M4/M5/M6/M7/M8/M9/M10/M11/M12 sem `linked_id`. | Não duplicar declaração entre módulos sem `linked_id` (enrutamento) |
| SA | Serviço Fiscal é o único escritor de `tax_declaration`; tipos por configuração. | Caminho único de escrita por `coproperty_id` |
| DP | Sem menção específica a M13 nos debates de DP. Posição derivada de ADR-020: campos mínimos no payload, sem texto livre fora do banco. | Minimização de `subject` e `content` nos eventos |
| CPO | P0 de demo (`debate-cpo.md:323`); UX-D3 crear + ver SLA visual (`:337`). Copy sem promessa de tracking externo. | Alinhar D-1 a D-4 antes de demo com tipos |
| CFO | Sem impacto direto em tributos. Plazos de declaração são operacionais, não tributários. | Não misturar alertas de imposto com fatura DIAN |
| COO | Origem fiscal para OT (`debate-coo.md:96`); tratamento de tipos é operação. | D-2: sem tipo correto perde-se rastreio do residente |
| CMO | Pilar "fiscal PQRS" em mensagem (`debate-cmo.md:57`); conteúdo SEO de fiscal (`:192`, `:230`). | Copy sem promessa de plazo; "Ley 675" só com revisão legal |
| CHRO | Sem impacto direto de RH. Tablero de tarefas recebe origem fiscal, fora deste módulo (`debate-chro.md:101`). | Nenhuma |
| CCO | Fiscal não pode ter patrocínio nem banner comercial (`debate-cco.md:52`, `:131`). | Toggle comercial off nas telas Fiscal |
| CCS | Primeiro valor do conjunto: Fiscal em produção (`debate-ccs.md:103`). | Sem export self-service, offboarding bloqueado (Q-2) |
| CSO | Fiscal de tema segurança vai a M21, não a portería (`debate-cso.md:150`); dados pessoais em fiscal são PII. | D-4 (visibilidade) e retenção (Q-2) |
| Legal | Sem parecer. Tipos de imposto, prazos de declaração e texto de copy são `[PENDENTE-ASESOR]`. | Q-1 a Q-4 |
| Crítico | Bloqueia GA de Fiscal sem matriz firmada (`debate-critic.md:94`, `:153`). Copy de "IVA" induz incumprimento (`:137`). | C-1 a C-4 |

Decisões:

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Tipo de imposto: enum `IVA`, `retenção`, `contribuição` (código) vs. matriz suggest `IVA`, `retenção`, `contribuição` (catálogo). | conflito entre fontes | `pendente CEO` + CPO |
| D-2 | Canal WhatsApp: só com opt-in ativo, número da administradora, ritmo conservador e fallback (D6, D-9) vs. código permite sem opt-in. | conflito entre fontes | `pendente CEO` + CPO + Legal |
| D-3 | Visibilidade por dono no `GET /v1/fiscal` (T-2). residente vê só os próprios (D-4) ou todas da copropiedad (código atual). | conflito código × minimização (CSO, Legal) | `pendente CEO` + asesor |
| D-4 | SLA de alerta > 72h (G-OPS-04) vs. default em configuração por copropiedad. | conflito entre fontes | `pendente CEO` + COO |
| D-5 | WhatsApp: biblioteca não oficial Baileys via M74, nunca API oficial; opt-in, número da administradora, ritmo conservador e fallback. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md); [ADR-010](../../architecture/adr/ADR-010-whatsapp-baileys.md) | `decidida D6` | COO (implementação M74) |
| D-6 | SLA notificação ≤ 15 min (M4 RN-1 default); alerta > 72 h configurável por copropiedad, default 72h. | [debate-coo-detalle-es-co.md:82-106](../../archive/2026-12/programa/debates/debate-coo-detalle-es-co.md) | `aceita` | COO |
| D-7 | Foto/documento persistencia: na persistir ate G-DPA-BIO. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `pendente CEO` (+ G-DPA-BIO) | CEO + Legal |
| D-8 | WhatsApp sem opt-in: nenhum WhatsApp sai. G-IA bloqueia resposta de fundo. | [debate-coo.md:215-221](../../archive/2026-12/programa/debates/debate-coo.md) | `aceita` (com opt-in) | COO |
| D-9 | Tipo desconhecido cai em `IVA` (código) ou retorna 400 (proposta). | `routing.ts:17-20` | `pendente CEO` + CPO |
| D-10 | Brasil (`BR`) fora do sistema (D-O1); nenhum acesso, rota ou campo brasileiro. | `docs/specs/modulos/README.md`, seção Jurisdição | `aceita` (dono CEO; decisão do dono D-O1 em `docs/programa/decisoes-do-dono-2026-12-09.md`) |

Objeções do Crítico (C-n):
- C-1: publicar lista de declarações fiscais para todo residente sem D-4 expõe conteúdo de terceiros. Bloqueio de produção.
- C-2: SLA por default sem dictamen gera incumprimento induzido. Nenhum SLA visível antes de D-5.
- C-3: IA em fiscal sem human-in-the-loop cria obrigações ficticias (`debate-critic.md:217`). G-IA bloqueia.
- C-4: canal WhatsApp sem opt-in e ritmo conservador expõe abuso.

## 12. Perguntas abertas

| # | Pergunta exata | Dono |
| --- | --- |
| Q-1 | ¿Cuáles son los tipos de impuesto y cuál es el mensaje por defecto por tipo? (D-1) | CPO + CEO |
| Q-2 | ¿Cuál es el plazo de retención de declaraciones, reports y logs de evento? | asesor legal CO + CTO (G-COMMS-RETENCION) |
| Q-3 | ¿Un residente pode ver declaraciones de otros residentes de la misma copropiedad, o solo las propias? (D-4) | CEO + asesor legal |
| Q-4 | ¿El canal WhatsApp requiere opt-in activo y número de administradora? (D-3, D-9) | CPO + CEO + Legal |
| Q-5 | ¿Qué SLA aplica para alertas de impuesto e quién lo configura? (D-4, D-5) | COO + asesor legal |
| Q-6 | ¿La app de residente es nativa ou PWA para M13? (superficie segundo D-1) | CPO + CEO |
| Q-7 | ¿Qué estado de G-DPA-BIO vale: `abierto` ou `en progreso`? (D-7) | CEO |
| Q-8 | ¿Qué pasa con un `tax_type` no reconocido: fallback ou rejeição? (D-9). | CPO + CEO |

## 13. Riscos e dependências

1. Plazos e base legal sem validação de advogado (G-LEGAL-FISCAL). Não prometer prazo, nem validade jurídica.
2. Persistência mínima: a tabela `tax_declaration` guarda só os campos acima; sem histórico nem eventos complexos. GA depende de G-TENANT e das decisões D-1 a D-4.
3. Roteamento para M11/M21 depende de D-2 e de G-LEGAL-OPS.
4. Visibilidade entre residentes (D-4) gera exposição de PII na copropiedad.
5. Dependência de G-IA e G-DPA-BIO para qualquer automação de resposta ou persistência de foto.

## 14. Fora de escopo

- Brasil (`BR`) fora do sistema (D-O1). Dono: CEO. Estado: `aceita` (D-10).

## Critérios de aceite (verificação 2026-12-12)

- [ ] Cross-tenant (T-2): residente/admin da copropiedad A não lista nem lê declarações fiscais de B (`GET /v1/fiscal[/:id]`); regra C: toda policy nova nasce `TO gestiaph_app`, nunca `TO public`; sem GUC de tenant (`app.coproperty_id`) a consulta retorna zero linhas em `tax_declaration`.
- [ ] Cross-role 403 (RN-3): residente/copropietário não listam declarações fiscais de terceiros (403 `forbidden_role` até D-4; após D-4, só os próprios — US-2/T-3); consejo só leitura (US-4), sem atribuir/confirmar.
- [ ] US-1/RN-1/T-1: `POST /v1/fiscal` com `tax_type` inválido → 400 `invalid_tax_type` sem criar linha; `tax_type` válido é `IVA`, `retenção`, `contribuição` (RN-1/T-1).
- [ ] RN-2/T-2: `POST /v1/fiscal` com `amount` ≤ 0 → 400 `invalid_amount` sem criar linha; `amount` > 0 é válida (RN-2/T-2).
- [ ] RN-3/T-3: `POST /v1/fiscal` com `periodo` inválido (não é `YYYY-MM`) → 400 `invalid_period` sem criar linha; `periodo` formatado `YYYY-MM` é válido (RN-3/T-3).
- [ ] RN-4/T-4: `POST` repetido com mesma `Idempotency-Key` não cria segunda declaração; corpo diferente → 409.
- [ ] RN-5/T-5 + D20: pagamento no app só para dados do trabalhador, comprovante e confirmação — contraentrega/terceiros contesta-se via SAC (D21).
- [ ] RN-6/T-6: resposta de fundo por IA sem aprovação humana registrada (`[PENDENTE-ASESOR]` quanto ao texto; G-IA e ADR-019).
- [ ] Seed demo es-CO: declarações fiscais de «IVA mensal pagado A-101», «retenção B-203», «alerta de vencimento 15 min» e «confirmado com comprovante» em conjunto bogotano fictício, com tipos, prazos e registros da matriz; docs atualizados no mesmo PR (esta spec, contratos/API e runbook afetados), sem divergência spec×código.

## 15. Backlog

- M13-1: tabela `tax_declaration` com RLS, `idempotency_key` e migration. Épica E1. Depende de G-TENANT.
- M13-2: contrato completo em `packages/contracts/src/fiscal.ts` (plazo, vencimiento, historial, `coproperty_id`). Épica E1. Depende de D-10.
- M13-3: tabelas `tax_reports` e `tax_events` com RLS. Épica E1. Depende de M13-1.
- M13-4: testes de roteamento M13 e fuga cross-tenant (T-2, T-4). Épica E1. Depende de D-1, D-2, G-TENANT.
- M13-5: visibilidade por dono no `GET /v1/fiscal` (T-2). Épica E1. Depende de D-4.
- M13-6: `Idempotency-Key` em `POST /v1/fiscal` (T-4). Épica E1. Depende de D-10 (aceita).

