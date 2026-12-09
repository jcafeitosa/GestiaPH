# M37 Auditoría de uso y observabilidad de dashboards: spec técnica
Status: `spec-only`. Evidência: a única observabilidade real é o endpoint de liveness `GET /health` (`apps/api/src/app.ts:60`, `apps/api/src/health.ts:1-9`), que devolve `status`, `service` e `version`. Não há métricas, traces, logs estruturados, OTel, eventos `dashboard.*`, nem rotas `/platform/observability`, `/director/observabilidad` ou `/admin/auditoria-uso`. `apps/api/src/index.ts:9` tem um único `console.log` de boot.
Gates:
- G-OBS-DASHBOARD: `abierto` (`docs/programa/critico-consolidado.md:54`), bloqueia GA de shells M14 e M37. Exige mascaramento de PII, política de retenção e ADR de export OTel (pendente). Risco R37: PII em log de dashboard.
- G-PLATFORM-ADMIN: `abierto` (linha 63), para L0 e impersonação.
- G-COMPLIANCE-AUDIT: `en progreso` (linha 79), M37 alimenta export P6 de M34.
Fontes: [modulo-auditoria-observabilidad-dashboards](../../product/modulo-auditoria-observabilidad-dashboards.md), [modulo-compliance-auditoria-control](../../product/modulo-compliance-auditoria-control.md) (M34), [catalogo-modulos](../../programa/catalogo-modulos.md) (linha 74: E2/E5 ext.), [critico-revisao-onda-2-m37-m38](../../programa/critico-revisao-onda-2-m37-m38.md).

## Escopo
Entra: telemetria de uso por dashboard (`dashboard.shell_opened`, `widget_viewed`, `export_requested`, `filter_changed`, `drill_down`); observabilidade técnica (latência p95/p99, taxa de erro, filas de webhook Wompi e MQTT, jobs de conciliação M35); trace_id correlacionado; SLA de produto (SAC M33, uptime do portal, reprodutor M20).
Não entra: APM comercial de terceiros embutido em UI de cliente; gravação de sessão de tela (cookies de replay); SIEM enterprise no dia 1.
Público: L0 (`platform_ops`, `platform_support`), DB-A (`director_l1`), DB-B (`admin_ph`, auditoria de equipe), DB-C (contador), DB-D (`board_member`, só atividade do consejo). Residente sem acesso.

## Atores e permissões
- Papéis reais: `platform_operator`, `director`, `admin_ph`, `accountant`, consejo (`apps/api/src/auth/roles.ts:6-35`). `platform_ops` e `platform_support` do doc não existem no código (o código usa `platform_operator`).
- RBAC real para M37: nenhum além do `hasCouncilShellAccess` do shell M14 em `apps/api/src/modules/council/handlers.ts:19-33`, que não é observabilidade.
- Planejado: L0 vê observabilidade global sem PII bruta; `platform_support` vê audit de dashboards e impersonação já auditada (G-PLATFORM-ADMIN).

## Capacidades (testáveis)
1. Registrar `dashboard.shell_opened` com `shell_id`, `user_id` e `tenant_scope`.
2. Registrar `dashboard.widget_viewed` com `widget_id`, `dashboard_id` e `duration_ms`.
3. Registrar `dashboard.export_requested` com formato, número de linhas e `rls_scope`, sem conteúdo.
4. Registrar `dashboard.filter_changed` com hash dos filtros, nunca valores de PII.
5. Registrar `dashboard.drill_down` somente para L1 com `from_scope` e `to_coproperty_id`.
6. Expor métricas de latência e erro por rota, com `tenant_id` e `trace_id` nos logs estruturados.
7. Mascarar PII em logs e traces (nome, documento, telefone, email, OTP, PAN). Teste sobre campos.
8. Aplicar retenção: 24 meses para uso (config L0), 90 dias para métricas hot, cold archive conforme custo.
9. Alimentar o export P6 de M34 com eventos de dashboard.

## Modelo de dados
Sem tabela. Planejado: `dashboard_event` (append, com `coproperty_id`, `user_id`, `shell_id`, `event`, `created_at`), `retention_policy`. Não há em `apps/api/src/db/schema.ts`. Os eventos de uso devem ir ao `audit_log` de M34, que também não existe.

## API e contratos
- Real: `GET /health` (`apps/api/src/app.ts:60`), contrato implícito em `apps/api/src/health.ts:1-9`. Não é contrato em `packages/contracts/src/`.
- Não implementado: `/platform/observability`, `/platform/audit/dashboards`, `/director/observabilidad`, `/admin/auditoria-uso`, `/contador/trazabilidad`, `/consejo/actividad`.

## Integrações e eventos
- M34 (`audit_log`): não implementado.
- M14 (widgets de semáforo): fixture; `GET /v1/council/dashboard-summary` (`apps/api/src/app.ts:124`).
- Stack de métricas: OpenTelemetry previsto, mas sem ADR de export (pendente, G-OBS-DASHBOARD). Nenhuma dependência de OTel em `apps/api/package.json`: não verificado nesta spec; ausência de import em `apps/api/src` confirmada.
- Alertas: Wompi, MQTT, DIAN PT, não implementados.

## Estado real no repo (evidência)
- `apps/api/src/health.ts:1-9`: liveness.
- `apps/api/src/index.ts:9`: log de boot.
- `apps/api/src/modules/domain/dev-fixtures.ts:109-114` e `:280-288`: `VisitorLog` com `visitor_name` («Carlos Méndez»). É PII em fixture; hoje não vai a log, mas o risco R37 se aplica quando houver telemetria.
- Nenhum logger estruturado, nenhum middleware de trace, nenhum teste de mascaramento.

## Critérios de aceite para desenvolvimento
1. Mascaramento: teste de que `visitor_name`, email e OTP não aparecem no payload de log ou trace.
2. Evento de filtro: teste de que o payload guarda hash, nunca valores.
3. Retención: teste de purga com relógio controlado (24 meses para uso, 90 dias para métricas hot).
4. Permissão: teste de que residente recebe 403 em qualquer rota M37; `admin_ph` de conjunto A não lê eventos do conjunto B.
5. Export: teste de que `dashboard.export_requested` não contém conteúdo exportado.
6. Health: teste de que `/health` não expõe dados de tenant.

## Riscos e dependências (máx 5)
1. PII em log ou dashboard: bloqueia GA (G-OBS-DASHBOARD, R37). Já há PII em fixture (`dev-fixtures.ts:284`).
2. Export OTel sem ADR: decisão de stack pendente; sem ela não há métrica real.
3. Sem SIEM prometido no v1; qualquer copy que prometa SIEM é proibido.
4. Dependência de M34 (`audit_log`), não implementado.
5. Ambiguidade de papéis: `platform_ops` e `platform_support` do doc vs `platform_operator` no código.

## Fora de escopo nesta fase
APM comercial embutido na UI do cliente; gravação de sessão de tela; SIEM enterprise; score de morosidad explicable (R54, pós-piloto).

## Backlog (IDs `M37-<n>`)
- M37-1: ADR de export OpenTelemetry e backend de métricas. Transversal. G-OBS-DASHBOARD. Decisão CTO.
- M37-2: logger estruturado com `tenant_id`, `trace_id` e mascaramento de PII com teste. E2. G-OBS-DASHBOARD.
- M37-3: tabela `dashboard_event` com retención e purga. E5 ext. G-OBS-DASHBOARD, G-COMPLIANCE-AUDIT.
- M37-4: eventos `dashboard.*` por shell, sem conteúdo nem PII. E5 ext. Depende de M14.
- M37-5: shells de observabilidade L0, DB-A, DB-B, DB-C, DB-D com permissões. E5 ext. G-PLATFORM-ADMIN, G-OBS-DASHBOARD.
- M37-6: alertas de Wompi, MQTT e DIAN PT. E5 ext. Depende de integrações.
- M37-7: export de eventos para o P6 de M34. E5 ext. Depende de M34-6.
