---
modulo: M14
estado: parcial
completude: 40
dono: SD
prioridade: P0
---

# M14 Dashboards: especificação técnica

> **Estado auditado (2026-12-12):** `parcial` · 40% · P0 · dono SD — [índice único de módulos](../../modulos/README.md). Shells web reais agregando APIs; sem registro de widgets/grants/layout; DB-D com widgets `null`. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `fixture`. Há uma rota de resumo de dashboard do shell DB-D, com M36 vindo do Postgres e widgets M32 `null` até a persistência de rendición (`apps/api/src/modules/council/handlers.ts` — `handleCouncilDashboardSummary`). Não existe motor de shells, registro de widgets nem tabela `dashboard_*`.
Status de preparação: `bloqueado` (gates G-OBS-DASHBOARD, G-PLATFORM-ADMIN e G-TENANT; decisões D-1 a D-20 abaixo, com dono em §11).
Jurisdição aplicável: `CO`. Expansão a outros países por pacote de país (ver §8; D-J1 pendente). Brasil fora do sistema (D-O1).

## 1. Escopo

Entra:
- Motor de shells DB-0 a DB-F: catálogo, composição de layout e enlaces para módulos M1–M39 (`docs/programa/catalogo-modulos.md:51`, `docs/programa/modelo-clientes-dashboards-integrados.md:146-156`).
- Registro de widgets com escopo `platform | portfolio | coproperty | unit` e permissão por widget, papel e escopo.
- Layout persistido por papel e escopo (`management_company` ou `coproperty`), com versão.
- Widgets operativos de DB-A e DB-B (portería, paquetes, OT, reservas, activos, contratos, SLA visual) e drill-down por `coproperty_id` (`docs/programa/modelo-clientes-dashboards-integrados.md:52-76`).
- Shell DB-D (`/consejo`) em modo leitura, com widgets de rendição, aprovações e prestação (`docs/programa/wireframes-texto-db-d-consejo.md:12-36`), sujeito a D-1.
- Eventos de uso para auditoria M37 (§7).

Não entra: telemetria técnica e painéis de saúde da plataforma (M37, `docs/product/modulo-auditoria-observabilidad-dashboards.md`); regras de cobrança e de mora (M8, `docs/specs/modulos/M8-cartera.md`); cálculo fiscal e emissão de documento (M13 e adaptador fiscal); conteúdo dos módulos de origem.

Público: L0 operador GestiaPH (`/platform`, DB-0); L1 administradora (`/director`, DB-A); L2 administrador PH e coordenação (`/admin`, DB-B); consejo (DB-D); contador (DB-C); residente (DB-E, home); portería e staff (DB-F, home).

Épica: `Transversal` (`docs/programa/catalogo-modulos.md:88`, com fatia P0 como citação de prioridade e UX-D5).

## 2. Bloqueios

| Gate | Estado | Efeito em M14 | Evidência |
| --- | --- | --- | --- |
| G-TENANT | `en progreso` | Sem RLS real nos widgets; nenhum dado real de conjunto antes do gate. | `docs/programa/critico-consolidado.md:21` |
| G-OBS-DASHBOARD | `abierto` | Widgets de saúde e de uso (M37) com PII; bloqueia RN-8 e §7. | `critico-consolidado.md:54`; R37 em `:175` |
| G-PLATFORM-ADMIN | `abierto` | Shell DB-0 e sessão de suporte L0 sem papéis separados. | `critico-consolidado.md:63`; `docs/programa/dashboard-plataforma-saas.md` |
| G-COUNCIL-SHELL | `doc cumplido` | Papéis e API E0 do DB-D documentados; implementação só como fixture. | `critico-consolidado.md:47`; `docs/product/personas-consejo-roles-rbac.md` |
| G-OPS | `abierto` (D-O3 §3; `en progreso` em :33,88,114,136 vs `abierto` em :335) | SLA de portería e widgets operativos DB-A/B dependem do runbook P1. | `critico-consolidado.md:33` |
| G-LEGAL-COBRANZA | `en progreso` | Widgets de cobrança e centro jurídico (W-D1, W-D4, W-B10) sem texto aprovado. | `critico-consolidado.md:44`; `docs/product/modulo-dashboard-asesoria-juridica-cobranza.md` |
| G-LEGAL-COMMS-HORARIO | `abierto` | Alertas de cobrança com horário de contacto (Ley 2300). | `critico-consolidado.md:77` |
| G-COMPLIANCE-AUDIT | `abierto` (D-O3 §3; `en progreso` em :79 vs `abierto` em cluster-operacao-soporte) | Retenção de registros de uso (D-6). | `critico-consolidado.md:79` |
| G-FISC / G-PAY | `abierto` (D-O3 §3; `en progreso` em :31-32 vs `abierto` em :86-87) | Widgets W-P4 (Wompi) e W-P5 (DIAN): só leitura de adaptador habilitado. Ver §11. | `critico-consolidado.md:31-32,86-87` |
| M8 D-1 / D-2 | `pendiente` em M8 | Widgets de mora e aging (W-D1, W-D4) dependem de ordem de aplicação e faixas de mora. | `docs/specs/modulos/M8-cartera.md:54-55` |

Liberação: nenhum widget com dado real antes de G-TENANT. Desenvolvimento com dados de fixture rotulados pode continuar em `apps/api` sem gate de produto.

## 3. Atores, permissões e matriz de partes

Papéis existentes em código: `apps/api/src/auth/roles.ts:7-19`. Papéis planejados (sem código): `platform_support`, `platform_finance`, `platform_compliance` (ver D-4).

Legenda: ✔ permitido · ✖ negado · ✔ própria unidade · ✔ agregado = só agregado sem lista nominal.

| Ação | L0 `platform_operator` | L1 `director` | L2 `admin_ph` | `accountant` | Consejo (`presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`) | `revisor_fiscal` | `porteria` | `residente` / `copropietario` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ver shell DB-0 `/platform` | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver portfolio DB-A (`/director`, planejado) | ✖ (sessão de suporte auditada, RN-4) | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver conjunto DB-B (`/admin`) | ✖ (sessão de suporte auditada, RN-4) | ✔ na carteira | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver contabilidade DB-C (`/contador`, planejado) | ✖ | ✔ consolidado | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ |
| Ver Consejo DB-D (`/consejo`) | ✖ | ✖ | ✔ leitura, sem voto | ✖ | ✔ leitura | ✔ leitura | ✖ | ✖ |
| Ver operação de portería DB-F | ✖ | ✖ | ✔ | ✖ | ✖ | ✖ | ✔ | ✖ |
| Ver widget de cobrança (W-D1, W-D4) | ✖ | ✔ agregado | ✔ | ✖ | ✔ agregado | ✖ | ✖ | ✔ própria unidade (W-E1) |
| Editar layout de escopo | ✖ | ✔ portfolio | ✔ copropiedad | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver registro de uso de widgets (M37) | ✔ sem conteúdo PII | ✔ portfolio | ✔ copropiedad | ✖ | ✖ | ✖ | ✖ | ✖ |

Fontes: `docs/programa/modelo-clientes-dashboards-integrados.md:150-156`; `docs/product/personas-consejo-roles-rbac.md:14-37`; `apps/api/src/modules/council/handlers.ts` — `handleCouncilDashboardSummary` (admin_ph lê o resumo do DB-D). Linhas de layout e registro de uso são proposta deste spec.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Platform_operator (L0) | saúde da plataforma | shell DB-0, uso de widgets sem PII | suporte a tenant só em sessão auditada (RN-4), break-glass leitura (D16) | agregados L0 | operação L0 | — | — |
| Director/administradora (L1) | carteira em um olhar | DB-A portfolio, layout portfolio, cobrança agregada | não ver lista nominal de outro cliente | carteira própria | layout L1 | assinatura (M60) | via SAC/contrato |
| Admin_ph (L2) | operar o conjunto | DB-B, DB-C leitura, DB-D leitura sem voto, layout copropiedad | widget só do próprio escopo | conjunto | layout L2 | — | — |
| Accountant | fechamento visível | DB-C contabilidade | não editar layout | contabilidade do conjunto | — | — | apontar widget divergente |
| Consejo | governança transparente | DB-D leitura, cobrança agregada | não votar pelo dashboard | consejo e agregado | — | — | apontar divergência |
| Revisor_fiscal | fiscalização | DB-D leitura | parecer independente | consejo | parecer | honorários fora do app (D20) | apontar irregularidade |
| Portería | operação do turno | DB-F portería | só escopo do turno | operação | — | — | via admin_ph |
| Residente/copropietario | própria unidade clara | widget própria unidade (W-E1) | — | própria unidade | — | cota (M8/M9) | PQRS/SAC |
| Profissional (advogado/contador do conjunto ou do residente) | carteira de clientes separada | shell da sua classe, identidade única e perfis separados | sigilo entre classes | clientes vinculados | — | honorários fora do app (D20) | via SAC |
| Plataforma (GestiaPH) | permissão por widget/papel/escopo | — | nenhum widget atravessa tenant | uso sem conteúdo PII (M37) | — | custo da operação | — |

## 4. Histórias e regras de negócio

Histórias:
- US-1: como administrador PH, quero ver a operação da minha copropiedad em um só lugar, para decidir sem abrir cada módulo.
- US-2: como director de administradora, quero ver KPIs de cada conjunto da carteira com drill-down, para comparar sem misturar dados entre conjuntos.
- US-3: como coordenador de operações, quero ver OT vencidas e paquetes rezagados por sede, para cobrar SLA.
- US-4: como presidente do consejo, quero ver pendências de aprovação e rendição, para atuar sem depender do administrador.
- US-5: como residente, quero ver meu saldo e minha unidade, para não abrir outros módulos.
- US-6: como operador GestiaPH, quero ver a saúde agregada dos tenants sem abrir dados de conjunto, para atender P0 sem violar isolamento.
- US-7: como administrador de plataforma, quero que cada acesso a um widget sensível fique registrado, para auditar quem viu o quê.

Regras de negócio:
- RN-1: acesso a widget exige grant explícito por (shell, widget, papel, escopo). Sem grant, negar. Fonte: fail closed de RLS (`apps/api/src/tenant/rls.ts:18`) e papéis em `docs/product/personas-consejo-roles-rbac.md`.
- RN-2: escopo L2 nunca cruza `coproperty_id`. Acesso cruzado responde 403 `forbidden_coproperty` (`apps/api/src/tenant/errors.ts:18-19`; teste `apps/api/src/modules/council/council-routes.test.ts:41`). Fonte: `docs/programa/modelo-clientes-dashboards-integrados.md:115`.
- RN-3: agregados de DB-B nunca listam bitácora de portería. Para ver detalhe, drill-down por `coproperty_id`. Fonte: `modelo-clientes-dashboards-integrados.md:76`.
- RN-4: L0 não navega dados de conjunto sem sessão de suporte auditada. Fonte: `modelo-clientes-dashboards-integrados.md:115`; G-PLATFORM-ADMIN em `critico-consolidado.md:63`.
- RN-5: widget com valor monetário formata com moeda e locale do pacote de país. Nenhum widget assume COP. Fonte: `docs/architecture/multi-pais-nucleo-y-adaptadores.md` §3 item 1; D-5.
- RN-6: limites visuais de SLA vêm de `dashboard_sla_target` por `coproperty_id`. Valores padrão da COO: walk-in ≤ 3 min; paquete ≤ 48 h; OT emergencia ≤ 2 h; OT críticas com alerta > 48 h sem atribuição; paquetes pendentes > 72 h; contratos por vencer em 30/15/7 dias. Fonte: `modelo-clientes-dashboards-integrados.md:58-64,80-86`. São parâmetros de produto (COO), não prazo legal.
- RN-7: alerta de cobrança fora de horário não é emitido. Horário de contacto da Ley 2300 `[PENDENTE-ASESOR]` (Q-3). Fonte: G-LEGAL-COMMS-HORARIO.
- RN-8: cada leitura de widget com dado de cobrança, jurídico ou de pessoa gera `DashboardWidgetViewed` para M37. Fonte: `docs/product/modulo-auditoria-observabilidad-dashboards.md` (usuário, widget, ação, data); G-OBS-DASHBOARD.
- RN-9: dashboard técnico não aparece em shell de negócio (M37 em `/platform/observability` e `/admin/auditoria-uso`, nunca em DB-A/B como KPI). Fonte: `docs/programa/debates/debate-sd.md:56`.
- RN-10: widget de segurança (CSO) é separado de KPI de portería. Fonte: `docs/programa/debates/debate-cso.md:155`.
- RN-11: `country_code` é nulo em widget neutro e `CO` só em widget que lê adaptador ou regra colombiana (Wompi, DIAN, `America/Bogota`). Não há `if (country)` no código. Fonte: `docs/specs/modulos/README.md` (seção Jurisdição).
- RN-12: widget L3 (DB-E) mostra só `unit_id` do próprio usuário. Fonte: `modelo-clientes-dashboards-integrados.md:113`.

## 5. Modelo de dados

Só nomes planejados. Nenhuma tabela `dashboard_*` existe: `apps/api/db/migrations/` (3 arquivos, grep sem resultado). A chave de tenant é `management_company_id` (L1) ou `coproperty_id` (L2). Shell e widget são catálogo global e não têm chave de tenant.

`dashboard_shell` (catálogo global)

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| shell_id | text (PK) | não | não | `DB-0`, `DB-A`, `DB-B`, `DB-C`, `DB-D`, `DB-E`, `DB-F` |
| layer | text | não | não | `L0`, `L1`, `L2`, `L3` |
| surface | text | não | não | `/platform`, `/director`, `/admin`, `/contador`, `/consejo`, app |
| phase | text | não | não | prioridade da fonte: `P0`, `P1` ou `P2` (citação, não limite; ver D-1) |

`dashboard_widget_def` (catálogo global)

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| widget_id | text (PK) | não | não | Ex.: `W-A1`, `W-D1`, `W-P4` (`docs/programa/dashboards-personas.md`; `docs/programa/dashboard-plataforma-saas.md`) |
| shell_id | text (FK) | não | não | |
| module_id | text | não | não | Módulo de origem (M3, M8, M11…) |
| scope_type | text | não | não | `platform`, `portfolio`, `coproperty`, `unit` |
| value_kind | text | não | não | `count`, `percent`, `money`, `date`, `status` |
| country_code | char(2) | sim | não | ISO 3166-1 alpha-2. Nulo = neutro. `CO` = lê adaptador ou regra colombiana |
| gate_id | text | sim | não | Gate que bloqueia (ex.: `G-PAY`) |

`dashboard_layout` (chave de tenant: `management_company_id` ou `coproperty_id`, via `scope_id`)

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| layout_id | uuid (PK) | não | não | |
| shell_id | text (FK) | não | não | |
| role_id | text | não | não | Papel em `apps/api/src/auth/roles.ts` |
| scope_type | text | não | não | `platform`, `management_company`, `coproperty` |
| scope_id | text | não | não | `management_company_id`, `coproperty_id` ou `platform` |
| country_code | char(2) | não | não | Derivado do país da copropiedad ou da administradora |
| layout_json | jsonb | não | não | Ordem e tamanho de widgets; sem valores |
| version | int | não | não | Controle de concorrência otimista |
| updated_by | uuid | não | não | Usuário que alterou |
| updated_at | timestamptz | não | não | |

Índices e unicidade: `unique (shell_id, role_id, scope_type, scope_id)`; índice `(scope_type, scope_id)`.

`dashboard_widget_grant` (política global; exceções por copropiedad: D-12)

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| grant_id | uuid (PK) | não | não | |
| widget_id | text (FK) | não | não | |
| role_id | text | não | não | |
| scope_type | text | não | não | |
| decision | text | não | não | `allow` ou `deny`. Ausência = negar (RN-1) |
| own_unit_only | boolean | não | não | Default `false`; `true` para RN-12 |

Unicidade: `unique (widget_id, role_id, scope_type)`.

`dashboard_sla_target` (chave de tenant: `coproperty_id`)

| Coluna | Tipo | Nulo | PII | Nota |
| --- | --- | --- | --- | --- |
| sla_target_id | uuid (PK) | não | não | |
| coproperty_id | uuid | não | não | Chave de tenant |
| process_key | text | não | não | `walkin_visit_registration`, `package_delivery`, `emergency_ot_assignment`, `shift_closing_checklist`, `reservation_conflict` |
| target_value | int | não | não | |
| target_unit | text | não | não | `minutes`, `hours`, `days` |
| warn_value | int | sim | não | |
| critical_value | int | sim | não | |
| country_code | char(2) | não | não | Padrão de `CO`, por pacote |
| source_ref | text | não | não | Referência ao documento de origem (RN-6) |

Unicidade: `unique (coproperty_id, process_key)`.

## 6. API

Todos os caminhos são planejados. A única rota existente está em `apps/api/src/app.ts:124` (ver §9).

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/dashboards/shells` | qualquer papel com shell disponível | — | 200 lista de shells visíveis ao papel | 403 `forbidden_role` |
| GET | `/v1/dashboards/{shell_id}?scope_id=` | RN-1 | `scope_id` | 200 `{ shell_id, scope, widgets[] }` com metadados, sem valores | 403 `forbidden_role`; 403 `forbidden_coproperty`; 404 `shell_not_found` |
| GET | `/v1/dashboards/{shell_id}/widgets/{widget_id}` | grant do widget (RN-1) | `scope_id` | 200 `{ widget_id, value, currency?, country_code?, as_of }` | 403 `forbidden_role`; 403 `forbidden_coproperty`; 404 `widget_not_found` |
| PUT | `/v1/dashboards/{shell_id}/layout` | L1 ou L2 do escopo | `{ scope_type, scope_id, layout, expected_version }` | 200 `{ version }` | 403 `forbidden_role`; 409 `version_conflict` |

Idempotência: `Idempotency-Key` não se aplica. Não há escrita financeira. O `PUT` é idempotente pelo `expected_version`.
Limite de taxa: não há API pública.
Mensagens de erro: `apps/api/src/tenant/errors.ts` (es-CO).
Rota existente a substituir (D-8): `GET /v1/council/dashboard-summary` (`apps/api/src/app.ts`, rota `GET /v1/council/dashboard-summary`), contrato do shell `DB-D` com widgets `pending_approvals_m36`, `rendicion_period_open_m32`, `prestacion_administradora_pending`, `portal_transparencia_nivel` (`apps/api/src/modules/council/handlers.ts` — payload de `handleCouncilDashboardSummary`).

## 7. Eventos

Entrega por outbox. Nenhum evento tem payload com valor de widget (RNF de PII).

| Evento | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `DashboardWidgetViewed` | M14 | M37 (uso) | `widget_id`, `shell_id`, `role_id`, `scope_id`, `actor_user_id`, `country_code`, `viewed_at` | outbox |
| `DashboardAccessDenied` | M14 | M37 (uso) | `widget_id`, `shell_id`, `role_id`, `scope_id`, `reason` (`forbidden_role` ou `forbidden_coproperty`), `occurred_at` | outbox |
| `DashboardLayoutChanged` | M14 | M37 (auditoria) | `layout_id`, `shell_id`, `scope_type`, `scope_id`, `role_id`, `version`, `actor_user_id`, `occurred_at` | outbox |

Volume de `DashboardWidgetViewed`: cada leitura ou amostragem é Q-4.

## 8. Requisitos não funcionais

Retenção:
- Registros de uso (`DashboardWidgetViewed`, `DashboardAccessDenied`): padrão de 24 meses, configurável por L0 (`docs/product/modulo-auditoria-observabilidad-dashboards.md:54`). Prazo sem fonte legal: `[PENDENTE-ASESOR]` (D-6, Q-2).
- Métricas quentes de observabilidade: 90 dias (`modulo-auditoria-observabilidad-dashboards.md:54`). Fica no M37.
- Layouts: enquanto a copropiedad existir (proposta; sem fonte de negócio).

Auditoria: `audit_log` (M34) é diferente de métricas (M37) (`docs/programa/debates/debate-cto-m37-m38-plataforma.md:13`). Logs sem PII (`debate-sd.md:56`).

Fuso e idioma: `America/Bogota` e locale `es-CO` para texto ao usuário (`docs/programa/dashboards-personas.md:153`; A-9 e A-10 em `multi-pais-nucleo-y-adaptadores.md:26-27`). Ambos vêm do pacote de país.

Moeda e formato fiscal: por jurisdição (`docs/specs/modulos/README.md`). Formatação de COP só em widget com `country_code = 'CO'`. Decisão em D-5.

Desempenho: leitura de widget com p95 < 800 ms (proposta do SD, `debate-sd.md:40`; D-11). Disponibilidade 99,5 % mensal (`debate-sd.md:40`, proposta).

### Jurisdição (CO)

Específico da Colômbia (dado por `country_pack CO`, não constante):
- `America/Bogota`, `es-CO`, COP (`dashboards-personas.md:153`).
- Widgets W-P4 (recaudo Wompi) e W-P5 (estado DIAN): leem adaptadores colombianos (`docs/architecture/multi-pais-nucleo-y-adaptadores.md` §5).
- Regras de cobrança (Ley 675, Ley 2300, Ley 1581): `jurisdiction_rule` (`multi-pais-nucleo-y-adaptadores.md` A-11). Nenhuma regra embutida aqui.
- Identificação do conjunto e da administradora por NIT: dado do pacote, não campo universal (`README.md` Jurisdição).

Reaproveitável em outro país (sem alteração de núcleo):
- Shells, registro de widgets, grants por papel e escopo, layout e drill-down.
- Modelo de escopo `platform | portfolio | coproperty | unit`.
- Widgets de agregado operacional (portería, paquetes, OT, reservas), com `country_code` nulo.
- Limites de SLA como configuração por copropiedad (`dashboard_sla_target`).

Residência de dados e transferência internacional: `[PENDENTE-ASESOR]` por país (D-J5 em `multi-pais-nucleo-y-adaptadores.md:128`). Sem dado de residente de outro país até decisão.

## 9. Estado real no repo

| Item | Evidência | Estado |
| --- | --- | --- |
| Rota `GET /v1/council/dashboard-summary` | `apps/api/src/app.ts:124-126`; listagem em `app.ts:73` | `fixture` |
| Handler do shell DB-D | `apps/api/src/modules/council/handlers.ts` — `handleCouncilDashboardSummary` (403 `forbidden_role` em `errorResponse("forbiddenRole")`) | `parcial` (M36 real; M32 `null`) |
| Widgets | `apps/api/src/modules/governance/store.ts:57` (`countPendingApprovals`, Postgres); `rendicion_period_open_m32`, `prestacion_administradora_pending` e `portal_transparencia_nivel` são `null` em `apps/api/src/modules/council/handlers.ts` — bloco `widgets` de `handleCouncilDashboardSummary` (fixture `domain/dev-fixtures.ts` não existe mais; nenhum dado de fixture é servido) | `parcial` |
| Papéis de consejo e fiscalização | `apps/api/src/auth/roles.ts:7` (`platform_operator`), `:25` (`COUNCIL_SHELL_ROLES`), `:32` (`FISCAL_OVERSIGHT_ROLES`) | `real` |
| Testes do resumo | `apps/api/src/modules/council/council-routes.test.ts:25,41,54,67`; `apps/api/src/modules/p0-p1-routes.test.ts:35` | `real` (testes sobre fixture) |
| Rota web do consejo | `apps/web/src/App.tsx:58` (`/consejo`), `:60-67` (`/consejo/aprobaciones`, `/consejo/calendario`, `/consejo/finanzas`, sem documentação em `wireframes-texto-db-d-consejo.md`), `apps/web/src/features/consejo/pages/ConsejoPage.tsx`, `apps/web/src/api/council.ts:5` | `fixture` |
| Rotas `/admin` e `/porteria` | `apps/web/src/App.tsx:68,71` | `parcial` |
| Rotas `/director`, `/platform`, `/contador` | `/director` em `apps/web/src/features/administracion/routes.ts:17`; `/contador` em `apps/web/src/features/consejo/routes.ts:24`; `/platform` não existe (rota de plataforma: `/plataforma/sistema`, `apps/web/src/features/plataforma/areas.ts:29`) | `parcial` |
| Tabelas `dashboard_*` | `apps/api/db/migrations/` sem resultado | `spec-only` |
| Contrato de dashboard | `packages/contracts/src/council.ts:3` (`councilDashboardSummarySchema`, resumo do conselho); contrato do M14 não encontrado | `parcial` (só conselho) |
| País e moeda no schema | `apps/api/src/db/schema.ts:104`, `:277`, `:321` (`country_code`); `withTimezone` em `:16`, `:37` | `parcial` para country; moeda não verificada |
| Contexto RLS | `apps/api/src/tenant/rls.ts:18,25,31-36` | `real` |

Nota: o resumo DB-D não consulta tabela; lê dados de fixture em memória. Não tem RLS real até G-TENANT.

## 10. Testes

| ID | Mapeia | Cenário | Defeito que deve capturar |
| --- | --- | --- | --- |
| T-1 | US-1, RN-1 | Usuário sem grant para o widget pede o widget: 403 `forbidden_role` | Leitura sem permissão |
| T-2 | US-2, RN-2 | Usuário de `coproperty` A lê widget de `coproperty` B: 403 `forbidden_coproperty` | Vazamento entre conjuntos |
| T-3 | US-2, RN-3 | Agregado DB-B não retorna lista nominal de visitantes | Exposição de bitácora |
| T-4 | US-2, RN-4 | Operador L0 sem sessão de suporte recebe 403 em dado de conjunto | Acesso L0 indevido |
| T-5 | US-1, RN-5 | Widget `money` retorna `currency` do pacote do país; sem COP fixo para copropiedad de outro país | Valor monetário com moeda errada |
| T-6 | US-3, RN-6 | Widget de OT sinaliza alerta quando passa de 48 h sem atribuição, usando o valor de `dashboard_sla_target` | Alerta com limite errado |
| T-7 | RN-7 | Alerta de cobrança fora da janela bloqueado (depende de Q-3) | Contato fora de horário |
| T-8 | US-7, RN-8 | Leitura de widget de cobrança gera `DashboardWidgetViewed` com actor e widget_id | Uso sem registro |
| T-9 | RN-9, RN-10 | Shell de negócio não lista widget técnico de M37 nem widget de segurança | Mistura de painéis |
| T-10 | RN-11 | Copropiedad com `country_code = 'BR'` é rejeitada na criação de layout (guarda de jurisdição) | Brasil fora do sistema (D-O1) |
| T-11 | US-5, RN-12 | Residente vê só a própria unidade no widget W-E1 | Exposição de outra unidade |

## 11. Debate e decisões

Debate simulado com a equipe completa. Não é decisão do CEO.

| Papel | Posição (simulada) | Objeção ou condição |
| --- | --- | --- |
| CEO | Decide D-1 (prioridade de DB-D), D-2 (IDs M29/M30), D-3 (papel L0) e D-5 (moeda). | Não liberar dado real sem G-TENANT. |
| CTO | M14 é motor de layout e grants; telemetria técnica fica em M37 (`debate-cto-m37-m38-plataforma.md:13`). Um só API com RLS (`modelo-clientes-dashboards-integrados.md:146`). | G-TENANT antes de dado real. Métrica de uso precisa de Q-4. |
| SD | p95 < 800 ms de leitura proposto; dashboard técnico separado de negócio (`debate-sd.md:40,56`). | D-11; sem PII em log. |
| SA | Matriz persona e pacotes de solução (`debate-sa.md:28`). Grant no servidor, nunca só no cliente. | RN-1 e teste T-1. |
| DP | Sem impacto direto em M14 além do registro de widgets. Padrão Strategy e Registry por capacidade (`multi-pais-nucleo-y-adaptadores.md` §8). | Registro de widget sem `if (country)` (RN-11). |
| CPO | Dashboard Admin com 4 widgets e Director com 3 (UX-D5, `debate-cpo.md:339`). Risco de "todas mis copropiedades" em um só painel (`debate-cpo.md:134`). | RN-2 e RN-3; separar DB-A e DB-B. |
| CFO | KPI de portfolio sem misturar PUC de NIT distintos (`debate-cfo.md:169`). Valor fiscal só do adaptador habilitado. | D-5; G-FISC. |
| COO | SLA visual por copropiedad com drill-down; default em `modelo-clientes-dashboards-integrados.md:80-88`. | RN-6; G-OPS. |
| CMO | Dashboard agregado como diferencial para administradora (`debate-cmo.md:31,249`). | Sem promessa de paridade antes de GA (ver C-4). |
| CHRO | Sem widget de RH no M14, a narrativa de RH fica invisível (`debate-chro.md:327`). | Incluir W-B9 quando M11 e M3 estiverem confirmados. |
| CCO | Ids M27–M30 do rascunho CTO estão obsoletos para produto comercial (`debate-cco.md:259`). | D-2. |
| CCS | "Dashboard 90 días" é informe operativo de CS até GA do M14 (`debate-ccs.md:346,350`). | C-4. |
| CSO | Separar KPI de portería e de segurança (`debate-cso.md:155`). Retenção de CCTV fora (`modelo-clientes-dashboards-integrados.md:103`). | RN-10. |
| Legal | Não prometer cumprimento de Ley 675 em copy sem fonte (`debate-legal.md:39`). Retenção justificada (`debate-legal.md:79`). | Q-1, Q-2, Q-3. |
| Crítico | R37 (PII em M37) e R42 (DB-D sem RBAC) em `critico-consolidado.md:175,180`. Risco de "if país" espalhado. | C-1 a C-6. |

Decisões (`aceita` / `pendente CEO` / `pendente asesor`):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Prioridade de DB-D: escopo completo (§1); fontes divergem (P1 vs fase 2). Fonte A: "no fase 2", CEO 2026-12-08. Fonte B: "Consejo (fase 2)". Fonte C: `/consejo` como P1. | `wireframes-texto-db-d-consejo.md:10`; `modelo-clientes-dashboards-integrados.md:154`; `dashboards-personas.md` (`/consejo` P1) | `aceita` (decidida pelo coordenador, por delegação do dono, 2026-12-10): DB-D no escopo completo; prioridade a confirmar com o dono quando houver dado de entrega |
| D-2 | Identidade de M29 e M30. Canônico (catálogo l.66-67): M29 Publicidad, M30 Parceiros. "M29 Dashboard integrado Director" e "M30 Dashboard integrado Admin" (catálogo l.301-302) perdem o ID (D-O3 §5); novo ID livre por LotFontes. | `catalogo-modulos.md:66-67` vs `:301-302` | resolvido |
| D-3 | Papel de operador L0: `superadmin` ou `platform_operator`. | `dashboard-plataforma-saas.md:42`; `dashboards-personas.md:26` vs `apps/api/src/auth/roles.ts:7`; `modelo-clientes-dashboards-integrados.md:150` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): operador L0 usa platform_operator, que já existe em roles.ts: evita criar papel novo; superadmin fica como nome legado |
| D-4 | Papéis L0 secundários: `platform_support`, `platform_finance`, `platform_compliance` (`dashboard-plataforma-saas.md:44-45`) ou `platform_ops`, `director_l1`, `board_member` (`modulo-auditoria-observabilidad-dashboards.md:96-100`). Código usa `director`, `admin_ph` e papéis de consejo. | `dashboard-plataforma-saas.md`; `modulo-auditoria-observabilidad-dashboards.md`; `roles.ts` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): papéis L0 secundários conforme dashboard-plataforma-saas (platform_support, platform_finance, platform_compliance): é a spec de produto do dashboard de plataforma |
| D-5 | Moeda e formato dos valores agregados. MRR e Wompi sem moeda explícita (`dashboard-plataforma-saas.md:104,108,160`). `dashboards-personas.md:153` fixa COP. Regra de jurisdição não assume COP. | `dashboard-plataforma-saas.md`; `dashboards-personas.md:153`; README Jurisdição | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): moeda por país via configuração; CO usa COP: regra de jurisdição: nenhuma constante de moeda no código. Unidade do dinheiro: menor inteira `bigint` (`amount_minor`), decisão do CEO de 2026-12-10 que reverte a leitura anterior (#294) |
| D-6 | Retenção de registros de uso de widgets: 24 meses por padrão, sem base legal citada. **Superado como número fixo (#392):** vale a [política única de retenção](../../seguranca/retencao-politica-unica.md) — sem período em `retention_policy`, nada é purgado; o prazo final é `[PENDENTE-ASESOR]`. | `modulo-auditoria-observabilidad-dashboards.md:54` | `pendente asesor` |
| D-7 | Backend de métricas (OpenTelemetry "pendente no ADR"). | `modulo-auditoria-observabilidad-dashboards.md:62` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): OpenTelemetry como padrão de instrumentação; o backend é decidido no M37: separa instrumentação de backend |
| D-8 | Substituir `GET /v1/council/dashboard-summary` (fixture) pelo registro de widgets, e definir se as rotas `/consejo/aprobaciones`, `/consejo/calendario`, `/consejo/finanzas` (`apps/web/src/features/consejo/routes.ts:24,30,42`) entram no catálogo. | `apps/api/src/app.ts:572`; `apps/web/src/features/consejo/routes.ts:24,30,42` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): widgets vêm do registro de widgets; as rotas /consejo/aprobaciones, /consejo/calendario e /consejo/finanzas entram no catálogo: elimina a fixture e fecha o catálogo de rotas |
| D-9 | Dono do widget de saúde operativa do conjunto (semáforo): M14 ou M37. | `wireframes-texto-m37-observabilidad-dashboards.md:39-49` vs `modulo-auditoria-observabilidad-dashboards.md` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): semáforo operativo do conjunto é do M14; telemetria vem do M37: saúde operativa é dado de gestão, não técnico |
| D-10 | Dono de `/platform/observability`: M37 ou M14 (shell DB-0). | `wireframes-texto-m37-observabilidad-dashboards.md:10-23`; `dashboard-plataforma-saas.md` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): /platform/observability é do M37: telemetria técnica pertence ao M37 |
| D-11 | NFR de desempenho e disponibilidade (p95 < 800 ms, 99,5 %), proposta do SD. | `debate-sd.md:40` | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): adotar a proposta de SD (p95 < 800 ms, 99,5 %), a validar em teste de carga: meta mensurável sem custo de decisão |
| D-12 | Exceções de grant por copropiedad em `dashboard_widget_grant`, fora deste módulo até decisão de escopo. | §5 (`dashboard_widget_grant`) | `pendente CEO + CTO` |
| D-13 | Telemetria técnica, painel de saúde da plataforma e trilha de auditoria completa: M37. | `debate-cto-m37-m38-plataforma.md:13`; §1 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): telemetria técnica, saúde da plataforma e trilha completa ficam no M37: mesmo critério do D-10 |
| D-14 | Cálculo de mora, score de morosidade e régua de cobrança: M8 e spec de score pós-piloto. | `critico-consolidado.md:192` (R54); §1 | `pendente CEO + CFO` |
| D-15 | Emissão de factura electrónica e relatório fiscal: M13 e adaptador fiscal. | `M13-fiscal-contabilidad.md` §14; §1 | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): emissão de fatura eletrônica e relatório fiscal ficam fora do M14 (M13 e adaptador fiscal): fronteira fiscal já definida |
| D-16 | Painel de contabilidade DB-C e consolidado NIIF: M13. | `M13-fiscal-contabilidad.md` §14; §1 | `pendente CEO + CFO` |
| D-17 | Exportação para BI externo e construtor livre de dashboards. | [INFERÊNCIA] (§14 de origem) | `pendente CEO + CPO` |
| D-18 | Personalização por arrastar e soltar além do layout por escopo. | [INFERÊNCIA] (§14 de origem) | decidido (CPO): fora da v1 ([DC-3](../../archive/2026-12/programa/decisoes-cpo-2026-12-09.md)) |
| D-19 | Detalhe de telas DB-E (app Residente) e DB-F (app Campo): só home e widgets listados em §3. | §3; `modelo-clientes-dashboards-integrados.md:146-156` | `pendente CEO + CPO` |
| D-20 | Marca branca (white-label) do L1 no app L3. | [INFERÊNCIA] (§14 de origem) | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): marca branca do L1 fora da v1: sem fonte de demanda registrada |

Objeções do Crítico:

| ID | Objeção | Fonte | Condição de fechamento |
| --- | --- | --- | --- |
| C-1 | Widget de observabilidade e de uso pode exibir PII. | R37, `critico-consolidado.md:175`; G-OBS-DASHBOARD `:54` | Mascaramento e retenção (D-6) antes de RN-8. |
| C-2 | Resumo DB-D retorna widgets de fixture; não pode virar dado real sem RLS. | `handlers.ts:35-47`; `critico-consolidado.md:21` | G-TENANT e D-8. |
| C-3 | Painel único com "todas mis copropiedades" facilita acesso indevido. | `debate-cpo.md:134` | RN-2, RN-3, T-2, T-3. |
| C-4 | Promessa de "dashboard 90 días" ou paridade M14 antes de GA. | `debate-ccs.md:346,350` | Copy restrita a informe operativo até GA. |
| C-5 | Dashboard com moeda COP fixa. | `dashboards-personas.md:153` | D-5 e RN-5. |
| C-6 | Papéis L0 divergentes entre docs e código. | D-3, D-4 | Matriz de §3 só fecha com D-3 e D-4. |

Conflitos de fonte (registro: `docs/programa/registro-conflitos/M10a19.md`):
- G-FISC e G-PAY: `abierto` (D-O3 §3; `critico-consolidado.md:31-32` `en progreso` vs `:86-87` `abierto`).
- Duplicação em `dashboards-personas.md`: seções M1–M30 e M1–M14 repetidas (linhas 6–7 e 40–45 com 73–78); widgets repetidos. Só uma ocorrência é citada aqui.
- Estado de G-TENANT: `abierto` (D-O3 §3; `critico-consolidado.md:21` `en progreso` vs `:109,127` e `:327`).

## 12. Perguntas abertas

| ID | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | A administradora (L1) pode ver saldo e aging por unidad em W-D1 e W-D4, ou só agregado por copropiedad? Qual base legal da Ley 675 e da Ley 1581 se aplica? | asesor legal CO | Antes de G-LEGAL-COBRANZA |
| Q-2 | Qual é o prazo de retenção dos registros de uso de widgets (padrão de 24 meses) e qual base na Ley 1581? | asesor legal CO | Antes de fechar G-COMPLIANCE-AUDIT |
| Q-3 | Qual é a franja horária permitida para alertas de cobrança exibidos em widgets, conforme Ley 2300? | asesor legal CO | Antes de G-LEGAL-COMMS-HORARIO |
| Q-4 | `DashboardWidgetViewed` é emitido em toda leitura ou com amostragem? Qual o volume aceitável para M37? | CTO | Antes de M14-8 |
| Q-5 | O backend de métricas de M37 (D-7) será definido por ADR? Qual o prazo? | CTO | Antes de M14-9 |

## 13. Riscos e dependências

1. Vazamento entre conjuntos ou tenants antes de G-TENANT (T-2, T-3). Dependência: G-TENANT.
2. PII em widget de uso ou de saúde (C-1). Dependência: G-OBS-DASHBOARD e D-6.
3. Papéis divergentes entre docs e código geram RBAC errado (C-6). Dependência: D-3 e D-4.
4. Widgets de cobrança sem base legal, ou com ordem de aplicação e faixas indefinidas (M8 D-1 e D-2). Dependência: G-LEGAL-COBRANZA e Q-1.
5. Promessa comercial de paridade do M14 antes do GA (C-4). Dependência: CCS e CMO.

## 14. Fora do sistema

- Telemetria técnica, painel de saúde da plataforma e trilha de auditoria completa: M37 (D-13).
- Cálculo de mora, score de morosidade (R54, `critico-consolidado.md:192`) e régua de cobrança: M8 e spec de score pós-piloto (D-14).
- Emissão de factura electrónica e relatório fiscal: M13 e adaptador fiscal (D-15).
- Painel de contabilidade DB-C e consolidado NIIF: M13 (D-16).
- Exportação para BI externo e construtor livre de dashboards (D-17).
- Personalização por arrastar e soltar além do layout por escopo (D-18).
- Detalhe de telas DB-E (app Residente) e DB-F (app Campo): só home e widgets listados em §3 (D-19).
- Marca branca (white-label) do L1 no app L3 (D-20).

## 15. Backlog

Épica de todo o item: `Transversal` (`docs/programa/catalogo-modulos.md:88`).

| ID | Item | Gate ou dependência |
| --- | --- | --- |
| M14-1 | Tabelas `dashboard_shell` e `dashboard_widget_def` com seed dos shells DB-0 a DB-F | G-TENANT |
| M14-2 | `dashboard_widget_grant` e verificação de grant no servidor (RN-1, T-1) | G-TENANT, D-3, D-4 |
| M14-3 | `dashboard_layout` com versão e `PUT /v1/dashboards/{shell_id}/layout` | G-TENANT |
| M14-4 | Migrar `GET /v1/council/dashboard-summary` para o registro de widgets (RN-2, T-2) | D-8, G-COUNCIL-SHELL |
| M14-5 | Widgets DB-A (4 widgets UX-D5) com `dashboard_sla_target` (RN-6, T-6) | G-OPS, G-TENANT |
| M14-6 | Widgets DB-B e drill-down por `coproperty_id` (RN-3, T-3) | D-2, G-TENANT |
| M14-7 | Widgets de cobrança W-D1 e W-D4 (RN-5, RN-7) | G-LEGAL-COBRANZA, M8 D-2, Q-1, Q-3 |
| M14-8 | Eventos `DashboardWidgetViewed`, `DashboardAccessDenied` (RN-8, T-8) | G-OBS-DASHBOARD, D-6, Q-4 |
| M14-9 | Shell DB-0 `/platform` com sessão de suporte (RN-4, T-4) | G-PLATFORM-ADMIN, D-3, D-7 |
| M14-10 | Guarda de jurisdição: `country_code` obrigatório em layout e rejeição de `BR` (T-10) | Brasil fora do sistema (D-O1); pacote `CO` em `multi-pais-nucleo-y-adaptadores.md`; D-J3 |

## Fusão SD3..5 (2026-12-12)

Resíduo de produto fundido de `docs/product/` (original arquivado em `docs/archive/2026-12/product/`); itens abaixo entram no backlog/aceite desta spec nas seções indicadas:
- `modulo-consolidado-financiero-grupo-administradora.md`: GAP-11: KPI agregados grupo, fluxo contador multi-sede, modelo borrador → M14 §1/§15 (spec não cita)
- `modulo-dashboard-asesoria-juridica-cobranza.md`: 9,6 KB: modos A/B/C administradora-proveedora, contrato L1→L2, tabs jurídica/cobrança → M14 §1/§3 + M22 §1
- `modulo-empresa-administradora.md`: 10,4 KB visão end-to-end da administradora; candidatos M59–M63/índice — não fundir num M só
- `modulo-operacion-multi-sede.md`: portfolio administradora multi-sede; candidatos M14/M59–M63; corrigir alias M17 ao arquivar/fundir
