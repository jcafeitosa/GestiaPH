---
modulo: M37
estado: parcial
completude: 30
dono: SEG
prioridade: P1
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M37 — Auditoría de uso, observabilidad y dashboards

> **Estado auditado (2026-12-12):** `parcial` · 30% · P1 · dono SEG — [índice único de módulos](../../modulos/README.md). RED/health/redação reais; uso de dashboard e shell de observabilidade só spec. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

- **Estado de evidência:** `spec-only` (há `GET /health` e log de boot; nenhum evento de uso de dashboard, nenhuma métrica, nenhum shell de observabilidade).
- **Estado de preparação:** `bloqueado` (G-OBS-DASHBOARD `abierto`; G-PLATFORM-ADMIN `abierto`; D-1, D-3, D-4 e D-6 a D-8 pendentes).
- **Épica:** E2 (observabilidade técnica) e E5 ext. (dashboards de uso) (catálogo L74).
- **Fontes:** [modulo-auditoria-observabilidad-dashboards.md](../../product/modulo-auditoria-observabilidad-dashboards.md) (eventos L42–55; técnica L56–68; relação com M34 L69–91; permissões L92–102); [modulo-compliance-auditoria-control.md](../../product/modulo-compliance-auditoria-control.md); [critico-revisao-onda-2-m37-m38.md](../../archive/2026-12/programa/critico-revisao-onda-2-m37-m38.md).
- **Controles de fraude:** M37 registra uso para M34 (P6) e para a detecção de padrão de M53. Não é controle de fraude por si; alimenta os alertas de M53 (C-12 do mapa: cadastro e avaliação de M52 consomem eventos de uso). Detalhes em [M53](M53-anti-fraude.md) e no [mapa de fraude](../../archive/2026-12/programa/mapa-superficies-fraude.md).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, DIAN, Wompi, America/Bogota, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Entra:
- Auditoria de uso de dashboards: quem abriu qual shell, qual widget, qual filtro, qual exportação e qual drill-down.
- Observabilidade técnica: latência p95 e p99, taxa de erro, filas de Wompi e MQTT, jobs de M35.
- Identificador de rastreio (`trace_id`) entre requisição e log.
- SLA de produto: disponibilidade, tempo de resposta de SAC (M33), reprodutor de incidente (M20).
- Shells: L0 `/platform/observability`, DB-A `/director/observabilidad`, DB-B `/admin/auditoria-uso`, DB-C `/contador/trazabilidad`, DB-D `/consejo/actividad`.

Não entra:
- APM comercial embutido na UI (D-6).
- Gravação de tela (D-7).
- SIEM corporativo (D-5; aceita).

## Jurisdição (multi-país)

- Jurisdição aplicável: `CO`.
- Específico da Colômbia: Ley 1581 de 2012 (finalidade e retenção de dado de uso); `America/Bogota` para todos os painéis; prazos de retenção `[PENDENTE-ASESOR]`.
- Reaproveitável: logger estruturado, mascaramento, `dashboard_event`, retenção, trace_id, métricas técnicas. Regra de retenção por país em `retention_policy` (`country_code`), não no código.
- Não assumir Ley 1581 nem `America/Bogota` como universais; outro país: pacote de retenção e de finalidade próprio (ADR-017).

## 2. Bloqueios

| ID | Bloqueio | Efeito | Fonte | Estado |
| --- | --- | --- | --- | --- |
| G-OBS-DASHBOARD | Mascaramento de PII, retenção de evento de uso, ADR de OpenTelemetry pendente; copy de "auditoria" sem SIEM | Bloqueia GA de shells M14 e M37 | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) L54; R37 L175 | `abierto` |
| G-PLATFORM-ADMIN | Acesso de L0 a shells de conjunto; decisão de CTO e Crítico | Bloqueia `/platform/observability` | critico L63 | `abierto` |
| G-COMPLIANCE-AUDIT | `audit_log` e P6 de M34 (export de trilha) | Bloqueia export P6 (M37-7) | critico L79 | `en progreso` |
| G-AGENT-OPS | Monitoramento como colaborador (ADR-019) | Bloqueia alerta operado por agente | critico L74 `en progreso`; cluster-agentes-integracoes.md:13 `aberto` (conflito) | `abierto` (regra D-O3 3) |

Pendência de fato: M37 não tem evento de uso nem métrica. Nenhuma dependência de OpenTelemetry em `apps/api/package.json`.

## 3. Atores e permissões e matriz de partes

Papéis reais: `Role` em `apps/api/src/auth/roles.ts:6-19`. Papel de plataforma real: `platform_operator` (documento de produto cita `platform_ops`; divergência registrada na seção 13). Shells por papel:

| Ação | platform_operator | director | admin_ph | accountant | consejo (COUNCIL_SHELL_ROLES) | residente | agente |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Ver saúde técnica (p95, erro, filas) | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✔ (monitoramento, ADR-019) |
| Ver uso de L0 sem dado de conjunto | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver uso da carteira (DB-A) | ✖ | ✔ própria carteira | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver uso do conjunto (DB-B) | ✖ | ✖ | ✔ próprio conjunto | ✖ | ✖ | ✖ | ✖ |
| Ver trilha de conciliação (DB-C) | ✖ | ✖ | ✖ | ✔ próprio conjunto | ✖ | ✖ | ✖ |
| Ver atividade do consejo (DB-D) | ✖ | ✖ | ✖ | ✖ | ✔ próprio conjunto | ✖ | ✖ |
| Exportar (sem conteúdo, RN-6) | ✖ | ✔ própria carteira | ✔ próprio conjunto | ✖ | ✖ | ✖ | ✖ |

Regras de papel:
- Residente recebe 403 em todos os shells de observabilidade.
- Acesso de L0 a dado de conjunto é proibido; L0 vê só agregado (G-PLATFORM-ADMIN).
- `hasCouncilShellAccess` (`apps/api/src/modules/council/handlers.ts:19-33`) é RBAC do shell do consejo, não RBAC de observabilidade. Não reaproveitar.
- Agente de monitoramento lê métricas técnicas. Não lê dado de uso por pessoa nem exporta (ADR-019; M53 RN-12).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | app rápido e dado de uso protegido | habeas data sobre dado de uso | — | — | — | cota (D20) | SAC |
| Admin_ph | uso do conjunto visível | shell DB-B do próprio conjunto | sem PII em log de dashboard | uso do conjunto | — | — | via administradora |
| Consejo | atividade do consejo auditável | shell DB-D próprio | — | atividade do consejo | — | — | apontar uso indevido |
| Accountant | trilha de conciliação | shell DB-C próprio | — | trilha própria | — | honorário fora do app (D20) | via consejo |
| Administradora/director | uso da carteira | shell DB-A da própria carteira | sem misturar conjuntos | carteira agregada | — | assinatura (M60) | via SAC/contrato |
| Platform_operator | saúde técnica p95/erro/filas | shell L0 sem dado de conjunto | redação de PII; retenção por política | técnico agregado | incidente | custo da operação | — |
| Agente de monitoramento | alertar cedo | monitorar (ADR-019) | sem gravação de tela nem APM comercial na UI | métricas técnicas | alertar humano | — | humano decide |

## 4. Histórias e regras de negócio

Histórias:
- US-1: como `platform_operator`, quero ver p95 e erro por rota, para agir antes do cliente reclamar.
- US-2: como `director`, quero ver quem abriu o painel da carteira, para cobrar uso.
- US-3: como `admin_ph`, quero ver a atividade de uso do conjunto, para auditar sem ver conteúdo.
- US-4: como `accountant`, quero ver a trilha de exportação de conciliação, para o cierre.
- US-5: como `consejero`, quero ver a atividade do consejo, para cumprir a prestação de contas.

Regras de negócio:
- M37-R001 (RN-1): evento de uso (`dashboard_event`) é append-only. Sem UPDATE e sem DELETE (fonte: M34 RN-5).
- M37-R002 (RN-2): `user_id` vai pseudonimizado (hash com sal por tenant) e nunca em claro em log.
- M37-R003 (RN-3): filtro de busca por pessoa usa hash, não nome (seção 8).
- M37-R004 (RN-4): campos mascarados: nome, documento, telefone, e-mail, OTP, PAN (cartão). Mascaramento acontece no logger, não na tela.
- M37-R005 (RN-5): `trace_id` por requisição; propagado em log, evento e outbox.
- M37-R006 (RN-6): exportação de uso contém só metadado (evento, shell, data, contagem). Nunca conteúdo de widget. Limite de exportação: D-8 de M34 (1 por tenant por hora, proposta).
- M37-R007 (RN-7): purga por política: 24 meses para evento de uso (config L0; `[PENDENTE-ASESOR]`, D-3); 90 dias para métrica quente; arquivo frio depois disso.
- M37-R008 (RN-8): `coproperty_id` é nulo em evento de L0 (sem dado de conjunto).
- M37-R009 (RN-9): `dashboard.drill_down` de L1 registra `from_scope` e `to_coproperty_id`. Drill-down para conjunto fora da carteira é recusado (T-5).
- M37-R010 (RN-10): SLA e disponibilidade não são prometidos em copy sem medição real (ver D-5).

## 5. Modelo de dados

Existente: nenhum modelo de evento. `GET /health` devolve `{status, service, version}` sem dado de tenant (`apps/api/src/health.ts:1-9`).

Planejado:

| Tabela | Colunas principais (nome, tipo, nulo, PII) | Chave de tenant | `country_code` | Índices e unicidade |
| --- | --- | --- | --- | --- |
| `dashboard_event` | `id uuid`; `coproperty_id uuid` nulo (nulo em L0, RN-8); `shell_id text`; `event text` (shell_opened, widget_viewed, export_requested, filter_changed, drill_down); `user_pseudo_id char(64)` (PII sim, pseudonimizado, RN-2); `from_scope text` nulo; `to_coproperty_id uuid` nulo; `trace_id uuid`; `created_at timestamptz`; `country_code char(2)` | `coproperty_id` (nulo em L0) | sim | índice (`coproperty_id`, `created_at`); índice (`event`, `created_at`) |
| `retention_policy` | `id uuid`; `category text` (dashboard_event, metric_hot, metric_cold, audit); `country_code char(2)`; `scope text` (platform, tenant); `retention_days int`; `status text` | — (global) | sim | unique (`category`, `country_code`, `scope`); compartilhada com M34 |
| `metric_sample` | `id uuid`; `route text`; `p95_ms int`; `p99_ms int`; `error_rate_bp int` (basis points); `window_start timestamptz`; `trace_id uuid` nulo | — (sem dado de tenant) | não | índice (`route`, `window_start`) |

Escrita de `dashboard_event` é append. Nenhum campo de nome, documento, telefone ou e-mail (RN-4). Métrica não tem dado de tenant.

Fixture com PII (estado atual, a remover): `visitor_name` em `apps/api/src/modules/domain/dev-fixtures.ts` (tipo) e valor `"Carlos Méndez"` em `:284`. Não pode alimentar dashboard nem log.

## 6. API

Existente:
- `GET /health` (`apps/api/src/app.ts:536`; `apps/api/src/health.ts:1-9`). Sem autenticação; sem dado de tenant.
- `GET /v1/council/dashboard-summary` (`apps/api/src/app.ts:572`). Fixture do widget do consejo (M14). Não é endpoint de observabilidade.
- Log de boot (`apps/api/src/index.ts:9`). Texto livre; sem `trace_id`.

Não implementado (sem rota). As rotas abaixo são **API sob `/v1`** (RF-125); os caminhos de shell web da §1 não levam `/v1` — não confundir (ex.: o shell L0 real hoje é `/plataforma/observabilidad`):

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/platform/observability` | `platform_operator` | `window` | métricas agregadas | 403 |
| GET | `/v1/platform/audit/dashboards` | `platform_operator` | `window` | uso agregado sem conjunto (RN-8) | 403 |
| GET | `/v1/director/observabilidad` | `director` | `window` | uso da carteira | 403 |
| GET | `/v1/admin/auditoria-uso` | `admin_ph` | `window`, `cursor` | eventos do conjunto (metadado) | 403 |
| GET | `/v1/contador/trazabilidad` | `accountant` | `period` | trilha de exportação e conciliação | 403 |
| GET | `/v1/consejo/actividad` | `COUNCIL_SHELL_ROLES` | `window` | atividade do consejo | 403 |
| POST | `/v1/audit/dashboard-events` | cliente (shell) | `shell_id`, `event`, `from_scope`, `to_coproperty_id` | 202 | 422 `invalid_event`; 403 |

Filtro por pessoa exige `user_pseudo_id` (hash); busca por nome não existe (RN-3).

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload mínimo | Entrega |
| --- | --- | --- | --- | --- |
| `dashboard.shell_opened` | M37 (shell) | M37 (agregação), M34 (P6) | `shell_id`, `user_pseudo_id`, `trace_id` | append (`dashboard_event`) |
| `dashboard.widget_viewed` | M37 | M37 | `shell_id`, `widget_id`, `trace_id` | append |
| `dashboard.export_requested` | M37 | M34 (P6), M37 | `shell_id`, `export_kind`, `trace_id` | append e outbox |
| `dashboard.filter_changed` | M37 | M37 | `shell_id`, `filter_key` (sem valor) | append |
| `dashboard.drill_down` | M37 | M37, M34 (P6) | `from_scope`, `to_coproperty_id`, `trace_id` | append e outbox |

Observabilidade técnica não é evento de negócio: métricas são amostras de janela (`metric_sample`) e alertas via M6. Sem MQTT para métrica.

## 8. Requisitos não funcionais

- Mascaramento: nome, documento, telefone, e-mail, OTP e PAN nunca em log, evento ou export (RN-4). Filtro por pessoa só por hash (RN-3).
- Retenção: 24 meses para evento de uso `[PENDENTE-ASESOR]` (RN-7, D-3); 90 dias para métrica quente; arquivo frio depois. Retenção de auditoria financeira segue M34 (RN-7).
- Moeda: não aplicável a evento; métricas em ms e basis points.
- Fuso: `America/Bogota` em todos os painéis e em `created_at` exibido (armazenado em UTC).
- Locale: es-CO em toda UI. Termo "administradora" na UI. Nunca "síndico". Copy de "auditoría de uso" sem promessa de SIEM (Q-4).
- Desempenho: painel por janela com agregado pré-computado; sem varredura de `dashboard_event` em tempo de requisição.
- Disponibilidade: o painel de observabilidade não depende do banco de dados de negócio para mostrar saúde (`/health`).
- Auditoria: a própria consulta de auditoria gera `dashboard.shell_opened`.
- Segurança: L0 sem dado de conjunto (RN-8); exportação só com metadado (RN-6).

## 9. Estado real no repo

- `apps/api/src/app.ts:60`: rota `/health`.
- `apps/api/src/health.ts:1-9`: `createHealthBody()` com `{status:"ok", service:"gestiaph-api", version}`.
- `apps/api/src/index.ts:9`: log de boot (texto livre).
- `apps/api/src/app.ts:124`: `GET /v1/council/dashboard-summary` (fixture do M14).
- `apps/api/package.json`: sem dependência de OpenTelemetry. `apps/api/src`: sem referência a `opentelemetry` (busca vazia). Nenhum ADR de OTel em `docs/architecture/adr/`.
- `apps/api/src/modules/council/handlers.ts:19-33`: `hasCouncilShellAccess` (RBAC do shell do consejo; não de observabilidade).
- `apps/api/src/modules/domain/dev-fixtures.ts` e `:284`: `visitor_name` (PII em fixture).
- Não existe: `dashboard_event`, `retention_policy`, `metric_sample`, nenhum shell listado na seção 6, nenhum `trace_id` em log.

Estado de evidência: `spec-only`.

## 10. Testes

Especificação de aceite (nenhum existe hoje).

- T-1 (RN-4): log de uma requisição com nome, documento, telefone, e-mail, OTP e PAN não contém os valores em claro. Falha se o valor aparecer.
- T-2 (RN-3): filtro por pessoa com `user_pseudo_id` retorna o mesmo resultado que o hash; busca por nome não existe. Falha se devolver dado por nome.
- T-3 (RN-7): evento com idade acima de 24 meses é purgado com relógio controlado. Falha se permanecer.
- T-4 (RN-6): exportação de uso não contém conteúdo de widget. Falha se contiver.
- T-5 (RN-9, DB-A): drill-down de L1 para conjunto fora da carteira recebe 403. Falha se abrir.
- T-6 (RN-8): evento de L0 tem `coproperty_id` nulo. Falha se tiver valor.
- T-7 (seção 3): residente recebe 403 em todos os shells. Falha se acessar.
- T-8 (RN-1): `dashboard_event` não aceita UPDATE nem DELETE. Falha se aceitar.
- T-9 (seção 8): `/health` não devolve dado de tenant. Falha se devolver.

## 11. Debate e decisões

Debate simulado com a equipe completa. É simulação, não decisão do CEO. Papel sem fonte no módulo: `[INFERÊNCIA]`.

| Papel | Posição | Risco | Condição |
| --- | --- | --- | --- |
| CEO | Auditoria de uso é diferencial para o consejo; não vender como SIEM. | Promessa de SIEM. | Copy sem SIEM (D-5, Q-4). |
| CTO | OTel ou logger próprio: ADR antes de implementar (G-OBS-DASHBOARD). | Stack paralela sem decisão. | D-1 decidido por ADR. |
| SD | `dashboard_event` como tabela append; métricas por janela. | Escrita síncrona no caminho da requisição. | Escrita por outbox (seção 7). |
| SA | Particionamento de `dashboard_event` por mês; índice em `coproperty_id`. | Volume de evento. | ADR de particionamento antes de M37-3 `[INFERÊNCIA]`. |
| DP | Pseudonimização por hash com sal por tenant; mascaramento no logger. | Re-identificação. | RN-2 e T-1; base legal Q-1. |
| CPO | Shells com um filtro de janela e um de escopo; sem tela técnica para consejo. | Excesso de informação. | DB-D só atividade própria do consejo. |
| CFO | Sem impacto direto; custo de retenção de evento. | Custo de armazenamento. | Política de retenção (D-3). |
| COO | Monitoramento 24/7 por agente; humano só para alerta com plazo (ADR-019). | Alerta sem dono. | `approval_request`-like com dono (M36 RN-8 referência). |
| CMO | Copy de "auditoría" sem promessa de SIEM. | Claim técnico. | Q-4. |
| CHRO | Sem impacto; papéis de equipe em M52 (referência). | — | Sem impacto (motivo: cargos em M52). |
| CCO | Dado de uso de cliente com contrato por país. | Contrato sem finalidade. | Q-1 respondida. |
| CCS | Suporte consulta `trace_id` e métrica, não dado de pessoa. | Suporte com acesso a PII. | Suporte sem leitura de `user_pseudo_id`. |
| CSO | Uso anômalo de dashboard é sinal para M53; não bloqueia sozinho. | Vazamento por export. | RN-6 e T-4; alertas em M53. |
| Legal | Finalidade e retenção de dado de uso (Ley 1581). Sem parecer. | Dado de uso sem finalidade. | Q-1 e Q-3 respondidas. |
| Crítico | Sem ADR de OTel; PII em fixture; "auditoria" sem SIEM. | Bloqueia GA de shells. | C-1 a C-4 tratadas; sem liberação. |

Decisões (D-n):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | OpenTelemetry ou logger próprio (ADR) | G-OBS-DASHBOARD; critico-revisao-onda-2-m37-m38.md | pendente CTO |
| D-2 | Política de mascaramento de PII no logger e em evento | RN-4; T-1 | aceita (critério de aceite) |
| D-3 | Retenção de 24 meses para evento de uso | modulo-auditoria-observabilidad-dashboards.md (retenção); Ley 1581 | pendente CEO + asesor |
| D-4 | Acesso de L0 aos shells de conjunto | G-PLATFORM-ADMIN | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): L0 vê só agregados; sem acesso aos shells de conjunto por padrão: privacidade por tenant |
| D-5 | SIEM fora do sistema; copy sem promessa de SIEM | critico-revisao-onda-2-m37-m38.md | aceita (técnica); copy pendente asesor (Q-4) |
| D-6 | APM comercial embutido na UI fora do sistema | seção 1 e 14 | pendente CEO (dono CEO + CMO) |
| D-7 | Gravação de tela fora do sistema | seção 1 e 14 | pendente CEO (dono CSO + DP) |
| D-8 | Painel de SLA contratual sem medição fora do sistema | seção 14 | pendente CEO (dono CEO + COO) |

Objeções do Crítico (C-n):
- C-1: sem ADR de OTel; logger próprio sem decisão. Ação: D-1.
- C-2: PII em fixture (`visitor_name`). Ação: remover fixture antes de shell (M37-5; T-1).
- C-3: copy de "auditoría" sugere SIEM. Ação: D-5; Q-4.
- C-4: acesso de L0 a dado de conjunto. Ação: D-4; T-6.

## 12. Perguntas abertas

| # | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Qual é a base legal e a finalidade do registro de uso de dashboard (Ley 1581)? `[PENDENTE-ASESOR]` | asesor legal | antes de M37-3 |
| Q-2 | OpenTelemetry ou logger próprio? Quem decide e em qual ADR? | CTO | antes de M37-1 |
| Q-3 | Retenção de 24 meses para evento de uso é aprovada? Qual prazo para métrica fria? `[PENDENTE-ASESOR]` | CEO + asesor | antes de M37-3 |
| Q-4 | O copy "auditoría de uso" pode ser usado sem promessa de SIEM? `[PENDENTE-ASESOR]` | asesor legal + CMO | antes de M37-5 |

## 13. Riscos e dependências

1. PII em log bloqueia GA de shell (C-2). Mitigação: T-1 e remoção da fixture.
2. Sem ADR de OTel (C-1). Mitigação: D-1 antes de M37-2.
3. Dependência de M34 (`audit_log` e P6). Mitigação: M37-7 só após M34-6.
4. Divergência de papel de plataforma: documento cita `platform_ops` e `platform_support`; código tem `platform_operator`. Mitigação: seção 3 usa o código; ajustar o documento de produto.
5. Copy de SIEM (C-3). Mitigação: D-5 e Q-4.

## 14. Fora de escopo

- APM comercial embutido na UI (D-6; dono CEO + CMO; `pendente CEO`).
- Gravação de tela (D-7; dono CSO + DP; `pendente CEO`).
- SIEM corporativo (D-5; `aceita`, técnica).
- Painel de SLA contratual sem medição (D-8; dono CEO + COO; `pendente CEO`).

## 15. Backlog

| ID | Épica | Entrega | Dependência de gate |
| --- | --- | --- | --- |
| M37-1 | E2 | ADR de OpenTelemetry ou logger próprio (D-1) | G-OBS-DASHBOARD |
| M37-2 | E2 | Logger estruturado com mascaramento e `trace_id` (RN-4, RN-5, T-1) | M37-1 |
| M37-3 | E5 ext. | `dashboard_event` append com retenção (RN-1, RN-7, RN-8, T-3, T-8) | G-OBS-DASHBOARD; G-COMPLIANCE-AUDIT; M34-1 |
| M37-4 | E5 ext. | Eventos `dashboard.*` por outbox (seção 7) | M14 |
| M37-5 | E5 ext. | Shells L0, DB-A, DB-B, DB-C e DB-D (seção 6; T-5, T-6, T-7) | G-PLATFORM-ADMIN; G-OBS-DASHBOARD |
| M37-6 | E5 ext. | Alertas de Wompi, MQTT e DIAN por PT (M6) | G-AGENT-OPS; G-PAY |
| M37-7 | E5 ext. | Export P6 de uso (RN-6, D-8 de M34) | M34-6; G-COMPLIANCE-AUDIT |
