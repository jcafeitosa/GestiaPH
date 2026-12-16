import { sql } from "drizzle-orm";
import { withUserContext } from "../../../tenant/rls.ts";
import { CO_A } from "../context.ts";
import type { DemoUsers } from "./users.ts";

// B1.2 Soporte demo fixture: one support session for the platform owner on copropiedad A,
// so /plataforma/soporte shows an active session on a fresh demo database.
// The table is append-only with a 4h TTL CHECK (0022): the row uses a stable id and
// on-conflict-do-nothing, so reseeding never duplicates it — and never revives it either.
// On a database seeded more than 4 hours ago the session is honestly expired; start a new
// one from the Soporte page. No owner configured means no session (the grant would not exist).
const DEMO_SUPPORT_SESSION_ID = "77777777-7777-4777-8777-777777777777";

// M62 demo (RF-135/136/137): one provisioning account with a running onboarding run, so
// /plataforma/provisionamiento shows the wizard on a fresh demo database. Stable ids and
// on-conflict-do-nothing keep reseeding idempotent. payments_configured starts failed with
// pending_configuration: honest until Wompi keys exist in the environment.
const DEMO_ONBOARDING_ACCOUNT_ID = "99999999-9999-4999-8999-999999999999";
const DEMO_ONBOARDING_RUN_ID = "88888888-8888-4888-8888-888888888888";
const DEMO_ONBOARDING_STEPS = [
  "account_linked",
  "tenant_created",
  "admin_invited",
  "units_imported",
  "sedes_configured",
  "payments_configured",
  "fiscal_configured",
  "users_invited",
  "migration_completed",
] as const;

export async function seedPlataforma(users: DemoUsers): Promise<void> {
  if (!users.owner) return;
  // FORCE RLS: the platform writes need the owner's user context (platform_operator grant and
  // operator_user_id on the support session). Without app.user_id the insert is refused.
  const owner = users.owner;
  await withUserContext(owner, async (tx) => {
    await tx.execute(sql`
      insert into platform_client_account (id, kind, status, plan_code, country_code)
      values (${DEMO_ONBOARDING_ACCOUNT_ID}, 'coproperty', 'provisioning', 'basic', 'CO')
      on conflict (id) do nothing
    `);
    await tx.execute(sql`
      insert into platform_onboarding_run (id, account_id, started_by, idempotency_key)
      values (${DEMO_ONBOARDING_RUN_ID}, ${DEMO_ONBOARDING_ACCOUNT_ID}, ${users.owner}, 'seed-demo-onboarding-001')
      on conflict (id) do nothing
    `);
    for (const stepCode of DEMO_ONBOARDING_STEPS) {
      await tx.execute(sql`
        insert into platform_onboarding_step (run_id, step_code, status, attempts, last_error_code)
        values (
          ${DEMO_ONBOARDING_RUN_ID},
          ${stepCode},
          ${stepCode === "payments_configured" ? "failed" : "pending"},
          ${stepCode === "payments_configured" ? 1 : 0},
          ${stepCode === "payments_configured" ? "pending_configuration" : null}
        )
        on conflict (run_id, step_code) do nothing
      `);
    }
    await tx.execute(sql`
      insert into platform_support_session (id, operator_user_id, coproperty_id, reason, started_at, expires_at)
      values (
        ${DEMO_SUPPORT_SESSION_ID},
        ${users.owner},
        ${CO_A},
        ${"Sesión de demostración: revisión de la copropiedad con el equipo de soporte."},
        now(),
        now() + interval '4 hours'
      )
      on conflict (id) do nothing
    `);
  });
}
