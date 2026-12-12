# M63 Operaciones de plataforma (L0): especificação técnica

Status de evidência: `spec-only`. Há health check em `apps/api/src/health.ts` e métricas em `apps/api/src/observability/`; não há painel operacional L0.
Status de preparação: `bloqueado` (G-OBS-DASHBOARD, G-TENANT, G-PLATFORM-ADMIN; decisões D-1 a D-5).
Jurisdição: `CO`. Contexto: plataforma.

## 1. Escopo

Entra: saúde da plataforma por serviço (API, banco, MQTT, filas, Wompi), incidentes e status page interna, filas e jobs (retenção, contagens, outbox), gestão de feature flags, janelas de manutenção, orquestração de pagamentos em nível de provedor (não de cota).
Não entra: métricas técnicas detalhadas e traços (M37); operação diária de conjunto (M3, M11); cobrança (M60).
Público: `platform_operator` (operação), `platform_support` (leitura de incidentes), `platform_compliance` (leitura de incidentes com dado pessoal).
Épica: E2 ext.

## 2. Bloqueios

| Gate | Estado | Efeito |
| --- | --- | --- |
| G-OBS-DASHBOARD | `abierto` | Painel com dado técnico pode expor PII em logs. |
| G-TENANT | `en progreso` | Filas e jobs por tenant precisam de contexto. |
| G-PLATFORM-ADMIN | `abierto` | Papéis de operação não validados. |

## 3. Atores e permissões

| Ação | platform_operator | platform_support | platform_compliance | Cliente |
| --- | --- | --- | --- | --- |
| Ver saúde por serviço | ✔ | ✔ | ✔ | ✖ |
| Abrir incidente | ✔ | ✔ | ✖ | ✖ |
| Alterar feature flag | ✔ (com registro) | ✖ | ✖ | ✖ |
| Reiniciar job | ✔ | ✖ | ✖ | ✖ |
| Ver mensagem MQTT ou payload | ✖ | ✖ | ✖ | ✖ |

## 4. Histórias e regras de negócio

- US-1: Como operador, quero ver a saúde de cada serviço, para agir antes do cliente reclamar.
- US-2: Como operador, quero reiniciar um job travado, para restaurar o serviço.
- RN-1: Incidente tem severidade, dono, linha do tempo e encerramento com causa.
- RN-2: Feature flag tem dono, escopo (global ou tenant) e registro de alteração.
- RN-3: Nenhum painel L0 mostra payload MQTT ou dado de residente.
- RN-4: Janela de manutenção aparece na status page e bloqueia deploy de risco.

## 5. Modelo de dados

| Tabela | Colunas principais | Tenant | PII | Notas |
| --- | --- | --- | --- | --- |
| `platform_incident` | id, severity, title, owner_id, status, opened_at, resolved_at, root_cause | `platform_id` | não | `title` sem dado de tenant |
| `platform_incident_event` | id, incident_id, kind, note, at, actor_id | `platform_id` | não | append-only |
| `platform_feature_flag` | key, scope (`global` \| `tenant`), value, owner_id, updated_at | `platform_id` | não | |
| `platform_flag_change` | id, flag_key, from_value, to_value, actor_id, at | `platform_id` | não | |
| `platform_job_run` | id, job_code, status, started_at, finished_at, error_code | `platform_id` | não | `error_code` sem texto livre |

## 6. API

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/platform/ops/health` | operador, suporte, compliance | — | estado por serviço | 403 |
| POST | `/v1/platform/ops/incidents` | operador, suporte | severity, title | incidente | 422 |
| PATCH | `/v1/platform/ops/flags/:key` | operador | value, reason | flag | 409 (versão) |
| POST | `/v1/platform/ops/jobs/:code/retry` | operador | — | run | 409 |

## 7. Eventos

| Tópico | Produtor | Consumidores | Payload | Entrega |
| --- | --- | --- | --- | --- |
| `platform.incident.opened` | M63 | status page, pager | incident_id, severity | outbox |
| `platform.flag.changed` | M63 | serviços que leem a flag | key, scope | outbox |

## 8. Requisitos não funcionais

Disponibilidade do painel acima de 99,5% (meta a validar). Métricas com retenção conforme M37. Fuso `America/Bogota`. Textos em es-CO. Sem PII em logs (`observability/redact.ts`).

## 9. Estado real no repo

- `apps/api/src/health.ts`: health check existente.
- `apps/api/src/observability/redact.ts`, `red-metrics.ts`: base de métricas e redação (ADR-025).
- Sem tabela `platform_incident` nem flags no repo.

## 10. Testes

- T-1 (RN-3): payload MQTT não aparece em nenhuma resposta de `/v1/platform/ops/*`.
- T-2 (RN-2): alterar flag sem `reason` falha com 422.
- T-3 (RN-1): incidente sem dono é rejeitado ao mudar para `investigating`.
- T-4 (permissão): `platform_support` tentando alterar flag recebe 403.
- T-5 (RN-4): deploy com manutenção ativa é bloqueado no pipeline (teste de configuração).

## 11. Debate e decisões

Debate simulado com a equipe completa (não são decisões do CEO). CTO: saúde por serviço com incidentes; SRE: janelas de manutenção; Compliance: payload fora do painel; Crítico: flag global mudada por engano.

| D-n | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Painel sem payload nem PII | RN-3; ADR-025 | aceita (CEO delegado) |
| D-2 | Flag com registro e escopo | RN-2 | aceita (CEO delegado) |
| D-3 | Incidente com dono e linha do tempo | RN-1 | aceita (CEO delegado) |
| D-4 | Painel L0 nunca mostra PII; dado técnico com identificador pessoal fica fora do painel. G-OBS-DASHBOARD continua como gate de qualquer expansão | M37, RN-3 | aceita (CEO, 2026-12-10) |
| D-5 | Meta de disponibilidade do painel de 99,5% mensal | RN NFR | aceita (CEO, 2026-12-10) |

C-1 (Crítico): flag global por engano derrubar o serviço para todos. Resposta: flag global exige dupla confirmação e registro.

## 12. Perguntas abertas

- A status page será pública ou só interna? Dono: CEO.
- Quem é o plantão L0 fora do horário? Dono: CEO e operação (ver `docs/ops/runbook-sac-l0.md`).

## 13. Riscos e dependências

1. Painel mostrar PII por erro de log (mitigação: redação e teste T-1).
2. Dependência de G-OBS-DASHBOARD.
3. Flag global mal usada (mitigação: dupla confirmação).

## 14. Fora de escopo

- Métricas detalhadas e traços: M37.
- Operação diária de conjunto: M3, M11.
- Cobrança: M60.

## 15. Backlog

| ID | Item | Épica | Dependência |
| --- | --- | --- | --- |
| M63-1 | Painel de saúde por serviço | E2 ext. | G-OBS-DASHBOARD |
| M63-2 | Incidentes e linha do tempo | E2 ext. | M63-1 |
| M63-3 | Flags com registro | E2 ext. | G-PLATFORM-ADMIN |
| M63-4 | Retry de job L0 | E2 ext. | G-TENANT |
