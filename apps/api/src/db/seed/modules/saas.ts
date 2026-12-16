import { sql } from "drizzle-orm";
import { ownerTx } from "../../../tenant/owner-write.ts";
import { CO_A } from "../context.ts";

// M60 metering (RF-132 / #404) + M13 retention (RF-126 / #398) demo fixture.
// Stable ids and on-conflict-do-nothing keep reseeding idempotent. No tariff and no
// legal rate is invented: the retention rule carries a sourceRef and the rate is just
// demo data, never a declaration of law (M13 RN-16, C-1; decision #634 regra C applies
// to the tables themselves, created in migration 0153).
const SAAS_PLAN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SAAS_SUBSCRIPTION_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SAAS_COUNTER_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const RETENTION_RULE_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const RETENTION_APPLIED_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

export async function seedSaasMeteringAndRetencao(): Promise<void> {
  // Tenant tables with FORCE RLS: seed inside the coproperty owner scope (patrimonio pattern),
  // never through the raw owner connection without the tenant GUC.
  await ownerTx(CO_A, async (tx) => {
  await tx.execute(sql`
    insert into saas_plan (id, coproperty_id, code, name, price_minor, currency, interval, active)
    values (
      ${SAAS_PLAN_ID}, ${CO_A}, 'basico', 'Básico', 9900000, 'COP', 'month', true
    )
    on conflict (coproperty_id, code) do nothing
  `);

  await tx.execute(sql`
    insert into saas_subscription (id, coproperty_id, plan_id, status, started_at, ended_at)
    values (
      ${SAAS_SUBSCRIPTION_ID}, ${CO_A}, ${SAAS_PLAN_ID}, 'active', '2026-01-01T00:00:00Z', null
    )
    on conflict (id) do nothing
  `);

  await tx.execute(sql`
    insert into saas_usage_counter (id, coproperty_id, metric, period, "value", "limit")
    values (
      ${SAAS_COUNTER_ID}, ${CO_A}, 'addon_events', '2026-12', 0, 1000
    )
    on conflict (coproperty_id, metric, period) do nothing
  `);

  await tx.execute(sql`
    insert into saas_retention_rule (id, coproperty_id, type, rate_bps, source_ref, country_code, active)
    values (
      ${RETENTION_RULE_ID}, ${CO_A}, 'rete_ica', 1500, 'jurisdiction_rule:rete_ica.co', 'CO', true
    )
    on conflict (coproperty_id, type) do nothing
  `);

  await tx.execute(sql`
    insert into saas_retention_applied (id, coproperty_id, retention_rule_id, base_minor, withheld_minor, period, reference)
    values (
      ${RETENTION_APPLIED_ID}, ${CO_A}, ${RETENTION_RULE_ID}, 20000000, 300000, '2026-12', 'addon-001'
    )
    on conflict (id) do nothing
  `);
  });
}
