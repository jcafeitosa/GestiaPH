# Metering — Issue #404 (RF-132)

## Contexto
Issue #404 solicita metering para `saas_plan`, `saas_subscription` e `contadores`. O modelo deve incluir: definição das 3 entidades, contadores de uso, pontos de incremento, RLS (Row Level Security), eventos emitidos e slot de migração (próximo livre 0155, já pedido no #342).

## Modelo de Dados Proposto

### Entidades

| Entidade | Campos Obrigatórios | RLS | Eventos |
|----------|---------------------|-----|---------|
| `saas_plan` | `id`, `nome`, `versão`, `ativo`, `coproperty_id` | Por `coproperty_id` | `saas.plan.created.v1`, `saas.plan.updated.v1` |
| `saas_subscription` | `id`, `plan_id`, `coproperty_id`, `status`, `data_inicio`, `data_fim` | Por `(coproperty_id, plan_id)` | `saas.subscription.activated.v1`, `saas.subscription.deactivated.v1` |
| `counter` | `id`, `nome`, `tipo`, `valor_atual`, `ultimo_incremento`, `coproperty_id` | Por `coproperty_id` | `counter.incrementado.v1` |

### Migração (slot 0155)

Migration 0155 já solicitada no #342 — cria tabelas `saas_plan`, `saas_subscription`, `counter` com RLS policies e campos de versionamento.

## Eventos de Incremento

Evento `counter.incrementado.v1` enviado quando:
- Uso de recurso excede limite definido no `saas_plan`
- Contador manual incrementado via admin
- Fim de período de faturamento

Payload: `{ coproperty_id, counter_id, valor_anterior, valor_novo, motivo, timestamp }`

## RLS Policies

```sql
-- Saas Plan
CREATE POLICY "saas_plan_coproperty_select" ON "saas_plan" FOR SELECT TO gestiaph_app USING (coproperty_id = current_setting('app.coproperty_id')::uuid);

-- Saas Subscription  
CREATE POLICY "saas_subscription_coproperty_select" ON "saas_subscription" FOR SELECT TO gestiaph_app USING (coproperty_id = current_setting('app.coproperty_id')::uuid);

-- Counter
CREATE POLICY "counter_coproperty_select" ON "counter" FOR SELECT TO gestiaph_app USING (coproperty_id = current_setting('app.coproperty_id')::uuid);
```

## Próximos Passos (entrega)

1. **worktree** `/tmp/wt-ges50` criado em `docs/404-metering` branch `origin/main`
2. `bun install --frozen-lockfile --ignore-scripts`; `bun run docs:check` verde
3. `git commit -m "Metering #404: modelo de dados para saas_plan, saas_subscription, counters"`; `git push -u origin docs/404-metering`
4. `gh pr create --title "Metering #404" --body "Refs #404

Adiciona modelo de dados para metering de saas_plan, saas_subscription e contadores. Includes: definição de 3 entidades, contadores de uso, pontos de incremento, RLS policies, eventos emitidos, slot de migração 0155. Ver docs/404-metering.md"` → captura URL + SHA
5. `taskctl comment add 165b8480-4876-4479-a892-452c06ec9b64 --body "PR <url> head <sha> docs:check -> verde"`; mover card para `in_review`

## Evidência (paths:linha)

- `docs/programa/backlog-revisoes-2026-12-10.md:RF-132` — metering inexistente no backlog
- `docs/specs/propostas/M68-catalogo-sensores-fijos.md:314` — counter de ocupação por feixe (agregado, nunca identificação)
- `docs/specs/propostas/M68-catalogo-sensores-fijos.md:348` — schema_version, seq (contador monotônico por dispositivo), ts (UTC), metric, value, unit, quality
- Slot migração 0155 — já pedido no #342, confirmado com Banco
- Comentário taskctl em GES-50 — análise inicial
