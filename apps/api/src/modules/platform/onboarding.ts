/**
 * M62 Onboarding de clientes (L0): a provisioning run for a client account in M59 `provisioning`.
 * Steps are idempotent and retryable (RN-1); the checklist must be complete and the administrator accepted
 * before `ready` (RN-3). A failed step leaves the account in `provisioning` with no ready event (RN-4).
 * Platform data only: rows hold ids, codes and the error code, never tenant fields or free text.
 *
 * Endpoints (operator unless noted):
 *   POST /v1/platform/onboarding/runs                       body {account_id}; Idempotency-Key required
 *   GET  /v1/platform/onboarding/runs/:id                   operator or support
 *   POST /v1/platform/onboarding/runs/:id/steps/:code/retry Idempotency-Key required
 *   POST /v1/platform/onboarding/runs/:id/checklist/:item   marks one checklist item done
 *   POST /v1/platform/onboarding/runs/:id/ready             422 when steps or checklist are incomplete
 *   POST /v1/platform/onboarding/runs/:id/cancel            closes a stuck run as cancelled|failed (#408)
 */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { runAsPlatformRole } from "./guard.ts";
import type { DbTx } from "../../tenant/rls.ts";
import { sqlStateOf } from "../../db/pg-errors.ts";
import {
  ADMIN_INVITATION_TTL_MS,
  newAdminInvitationToken,
  sendAdminInvitationEmail,
} from "./admin-acceptance.ts";
import { loadWompiConfigFromEnv, type WompiEnvSource } from "../../wompi/config.ts";
import { env as runtimeEnv } from "../../env.ts";

export const STEP_CODES = [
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
/**
 * Steps that gate `ready` (RN-3). `migration_completed` is deliberately excluded: the M31 transfer tool does not
 * exist yet (gate G-MIGRATION-ADMIN, legal), so the step stays visible and never done instead of blocking a fresh
 * go-live or faking success. It joins this list when M31 ships.
 */
export const REQUIRED_STEP_CODES: readonly StepCode[] = STEP_CODES.filter((c) => c !== "migration_completed");
/** Terminal outcomes of a cancelled run (#408). Both free the account for a fresh run; neither deletes done-step data. */
export const CANCEL_OUTCOMES = ["cancelled", "failed"] as const;
export type CancelOutcome = (typeof CANCEL_OUTCOMES)[number];
export type StepCode = (typeof STEP_CODES)[number];
export const CHECKLIST_ITEMS = ["admin_accepted", "units_checked", "sedes_checked", "go_live_reviewed"] as const;
export type ChecklistItem = (typeof CHECKLIST_ITEMS)[number];

const OPERATOR_ROLES = [Role.PLATFORM_OPERATOR];
const READ_ROLES = [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEY_MIN = 8;
const KEY_MAX = 128;
/**
 * Step handlers that exist today (ADR-050): the platform creates the shell, invites the administrator and observes
 * the tenant counts for units and sedes. `account_linked` is a no-op marker of the M59 account itself.
 */
const WIRED_STEPS: readonly StepCode[] = [...STEP_CODES];

type StepOutcome = { ok: true } | { ok: false; code: string };

/**
 * SQLSTATE of the function's raise -> step error code. Anything else is a bug or an outage and rethrows (500).
 * #682: 42501 also covers RLS denials, not only the function's own role raise, so a 42501 carrying the role message is
 * pinned to platform_role_required by message, not by SQLSTATE alone.
 */
export const TENANT_SHELL_ERRORS: Record<string, string> = {
  "42501": "platform_role_required",
  P0002: "account_not_found",
  "22023": "legal_name_invalid",
  GP001: "account_kind_unsupported",
};

/** Role-gate message of platform_create_tenant_shell (migrations 0104/0142): pins 42501 to platform_role_required. */
const ROLE_GATE_MESSAGE = "platform_operator role required";

/**
 * Deepest message in the cause chain: drizzle's wrapper message carries the SQL text and params, so the first
 * message would never hold the refusal; the driver error at the end of the chain does (#681/#682).
 */
function errorMessageOf(err: unknown): string {
  let cur: unknown = err;
  let message = "";
  for (let depth = 0; cur && depth < 5; depth++) {
    const e = cur as { message?: unknown; cause?: unknown };
    if (typeof e.message === "string" && e.message.length > 0) message = e.message;
    cur = e.cause;
  }
  return message;
}

/**
 * Maps an error raised by platform_create_tenant_shell to a step error code, or undefined when it must rethrow (500).
 * #682: 42501 is ambiguous between the function's role raise and an RLS denial, so the message separates them;
 * 22023 (name validation) stays mapped to legal_name_invalid; unmapped SQLSTATEs return undefined.
 */
export function tenantShellErrorCode(error: unknown): string | undefined {
  const state = sqlStateOf(error);
  if (state === "42501") {
    return errorMessageOf(error).includes(ROLE_GATE_MESSAGE) ? TENANT_SHELL_ERRORS["42501"] : undefined;
  }
  return state ? TENANT_SHELL_ERRORS[state] : undefined;
}

/**
 * tenant_created: creates the management_companies shell through platform_create_tenant_shell (SECURITY DEFINER,
 * platform_operator only, audited) and links the account. The legal name is the company of the lead that was won,
 * read from the relational link platform_client_account.won_lead_id (ADR-050, not from the outbox payload).
 * The function runs inside a savepoint: a validation raise becomes a failed step with its error code, and the run's
 * transaction keeps going, so attempts and last_error_code are recorded.
 *
 * Known risk, accepted (ADR-050): a non-null ref_id is trusted as linked. The platform role cannot read tenant rows
 * without scope, so the shell's existence is not re-checked here.
 */
export async function runTenantCreated(tx: DbTx, accountId: string): Promise<StepOutcome> {
  const accounts = await tx.execute(sql`select kind, ref_id from platform_client_account where id = ${accountId}`);
  const [account] = accounts as unknown as { kind: string; ref_id: string | null }[];
  if (!account) return { ok: false, code: "account_not_found" };
  if (account.kind !== "management_company") return { ok: false, code: "account_kind_unsupported" };
  if (account.ref_id) return { ok: true };

  const leads = await tx.execute(sql`
    select l.company_name
    from platform_client_account a
    join platform_lead l on l.id = a.won_lead_id
    where a.id = ${accountId}
  `);
  const [lead] = leads as unknown as { company_name: string }[];
  if (!lead) return { ok: false, code: "lead_not_found" };
  const name = lead.company_name.trim();
  if (name.length < 2 || name.length > 200) return { ok: false, code: "legal_name_invalid" };

  try {
    await tx.transaction(async (savepoint) => {
      await savepoint.execute(sql`select platform_create_tenant_shell(${accountId}::uuid, ${name})`);
    });
  } catch (error) {
    const code = tenantShellErrorCode(error);
    if (code) return { ok: false, code };
    throw error;
  }
  return { ok: true };
}

/**
 * admin_invited (#300): creates the administrator invitation at the management-company level, where ADR-050 says it
 * belongs (memberships need a coproperty and the shell has none yet), and sends it to the won lead's contact e-mail.
 * Idempotent: a pending or accepted invitation is the answer, so a retry never stacks invitations. If the e-mail
 * cannot be sent, the invitation is expired so the next retry can create a fresh one.
 */
export async function runAdminInvited(tx: DbTx, accountId: string): Promise<StepOutcome> {
  const rows = await tx.execute(sql`
    select a.ref_id, l.contact_email
    from platform_client_account a
    left join platform_lead l on l.id = a.won_lead_id
    where a.id = ${accountId}
  `);
  const [account] = rows as unknown as { ref_id: string | null; contact_email: string | null }[];
  if (!account) return { ok: false, code: "account_not_found" };
  if (!account.ref_id) return { ok: false, code: "tenant_not_created" };
  const email = (account.contact_email ?? "").trim().toLowerCase();
  if (email === "") return { ok: false, code: "admin_email_missing" };

  // An expired invitation is closed first: the partial unique index only allows one pending row per account.
  await tx.execute(sql`
    update platform_admin_invitation set status = 'expired'
    where account_id = ${accountId} and status = 'pending' and expires_at <= now()
  `);
  const prior = await tx.execute(sql`
    select id from platform_admin_invitation
    where account_id = ${accountId} and status in ('pending', 'accepted')
    limit 1
  `);
  if ((prior as unknown as unknown[]).length > 0) return { ok: true };

  const { token, tokenHash } = newAdminInvitationToken();
  const invitationId = randomUUID();
  const expiresAt = new Date(Date.now() + ADMIN_INVITATION_TTL_MS);
  await tx.execute(sql`
    insert into platform_admin_invitation (id, account_id, email, token_hash, created_by, expires_at)
    values (${invitationId}, ${accountId}, ${email}, ${tokenHash}, current_setting('app.user_id', true), ${expiresAt.toISOString()})
  `);
  try {
    await sendAdminInvitationEmail({ to: email, token, expiresAt });
  } catch {
    await tx.execute(sql`update platform_admin_invitation set status = 'expired' where id = ${invitationId}`);
    return { ok: false, code: "invitation_email_failed" };
  }
  return { ok: true };
}

/** Counts of the tenant shell for an account, read through the SECURITY DEFINER observer (counts only, ADR-050). */
async function tenantCounts(
  tx: DbTx,
  accountId: string,
): Promise<{ units: number; sedes: number; fiscalRanges: number; activeUsers: number }> {
  const rows = await tx.execute(sql`select units, sedes, fiscal_ranges, active_users from platform_tenant_counts(${accountId}::uuid)`);
  const [counts] = rows as unknown as { units: number; sedes: number; fiscal_ranges: number; active_users: number }[];
  return {
    units: Number(counts?.units ?? 0),
    sedes: Number(counts?.sedes ?? 0),
    fiscalRanges: Number(counts?.fiscal_ranges ?? 0),
    activeUsers: Number(counts?.active_users ?? 0),
  };
}

/** units_imported (#300/#302): the client administrator imported units in its own tenant; the platform observes it. */
export async function runUnitsImported(tx: DbTx, accountId: string): Promise<StepOutcome> {
  const counts = await tenantCounts(tx, accountId);
  return counts.units > 0 ? { ok: true } : { ok: false, code: "units_not_imported" };
}

/** sedes_configured (#300): the account has at least one coproperty (sede) under its management company. */
export async function runSedesConfigured(tx: DbTx, accountId: string): Promise<StepOutcome> {
  const counts = await tenantCounts(tx, accountId);
  return counts.sedes > 0 ? { ok: true } : { ok: false, code: "sedes_not_configured" };
}

/**
 * payments_configured (#409): Wompi is platform-env configured (unset keys = Wompi off). Done only when a full
 * Wompi config loads; missing keys or a half-set WOMPI_ENV stay `pending_configuration` - never a fake success.
 */
export function paymentsOutcome(source: WompiEnvSource): StepOutcome {
  try {
    return loadWompiConfigFromEnv(source) ? { ok: true } : { ok: false, code: "pending_configuration" };
  } catch {
    return { ok: false, code: "pending_configuration" };
  }
}

/** fiscal_configured (#409): the tenant has at least one DIAN numbering range (M13) in some coproperty of the shell. */
export async function runFiscalConfigured(tx: DbTx, accountId: string): Promise<StepOutcome> {
  const counts = await tenantCounts(tx, accountId);
  return counts.fiscalRanges > 0 ? { ok: true } : { ok: false, code: "pending_configuration" };
}

/** users_invited (#409): at least one tenant user holds a membership (invitation accepted) in the shell. */
export async function runUsersInvited(tx: DbTx, accountId: string): Promise<StepOutcome> {
  const counts = await tenantCounts(tx, accountId);
  return counts.activeUsers > 0 ? { ok: true } : { ok: false, code: "users_not_invited" };
}

/**
 * migration_completed (#409): the M31 administradora-transfer tool does not exist yet (open gate G-MIGRATION-ADMIN).
 * The step is visible in the wizard and honest: it never reports done. It does not gate `ready` (REQUIRED_STEP_CODES).
 */
export async function runMigrationCompleted(_tx: DbTx, _accountId: string): Promise<StepOutcome> {
  return { ok: false, code: "pending_configuration" };
}

const STEP_RUNNERS: Partial<Record<StepCode, (tx: DbTx, accountId: string) => Promise<StepOutcome>>> = {
  tenant_created: runTenantCreated,
  admin_invited: runAdminInvited,
  units_imported: runUnitsImported,
  sedes_configured: runSedesConfigured,
  payments_configured: async () => paymentsOutcome(runtimeEnv.WOMPI),
  fiscal_configured: runFiscalConfigured,
  users_invited: runUsersInvited,
  migration_completed: runMigrationCompleted,
};

function err(code: string, message: string, status: number, extra: Record<string, unknown> = {}): Response {
  return Response.json({ error: code, message, ...extra }, { status });
}

export function isUuid(id: string): boolean {
  return UUID_RE.test(id);
}

/** Idempotency-Key: 8 to 128 characters (same rule as M60 billing). Returns the key or a 400 response. */
export function readIdempotencyKey(request: Request): string | Response {
  const key = request.headers.get("idempotency-key")?.trim() ?? "";
  if (key.length < KEY_MIN || key.length > KEY_MAX) {
    return err("missing_idempotency_key", `Idempotency-Key es obligatorio (${KEY_MIN} a ${KEY_MAX} caracteres).`, 400);
  }
  return key;
}

export function isStepCode(code: string): code is StepCode {
  return (STEP_CODES as readonly string[]).includes(code);
}

export function isChecklistItem(item: string): item is ChecklistItem {
  return (CHECKLIST_ITEMS as readonly string[]).includes(item);
}

/** RN-3: lists what blocks `ready`. Empty means the run may become ready. */
export function missingForReady(
  steps: { step_code: string; status: string }[],
  checklist: { item_code: string }[],
): { steps: string[]; checklist: string[] } {
  const doneSteps = new Set(steps.filter((s) => s.status === "done").map((s) => s.step_code));
  const doneItems = new Set(checklist.map((c) => c.item_code));
  return {
    steps: REQUIRED_STEP_CODES.filter((c) => !doneSteps.has(c)),
    checklist: CHECKLIST_ITEMS.filter((c) => !doneItems.has(c)),
  };
}

/** POST /v1/platform/onboarding/runs {account_id}. Replay with the same key returns the stored run (200). */
export function handleStartRun(request: Request): Promise<Response> {
  return runAsPlatformRole(request, OPERATOR_ROLES, async (tx: DbTx, operator) => {
    const key = readIdempotencyKey(request);
    if (key instanceof Response) return key;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return err("invalid_body", "El cuerpo debe ser JSON con account_id.", 400);
    }
    const accountId = (body as { account_id?: unknown } | null)?.account_id;
    if (typeof accountId !== "string" || !isUuid(accountId)) {
      return err("invalid_account", "account_id debe ser un identificador válido.", 422);
    }

    const replay = await tx.execute(sql`
      select id, account_id, status from platform_onboarding_run where idempotency_key = ${key}
    `);
    const [prior] = replay as unknown as { id: string; account_id: string; status: string }[];
    if (prior) {
      if (prior.account_id !== accountId) return err("idempotency_conflict", "La clave ya se usó con otra cuenta.", 409);
      return Response.json({ run: { id: prior.id, account_id: prior.account_id, status: prior.status }, replayed: true });
    }

    const accounts = await tx.execute(sql`select status from platform_client_account where id = ${accountId}`);
    const [account] = accounts as unknown as { status: string }[];
    if (!account) return err("not_found", "Cliente no encontrado.", 404);
    if (account.status !== "provisioning") {
      return err("invalid_account_state", `La cuenta está en ${account.status}; solo se provisiona una cuenta en provisioning.`, 409);
    }

    const runId = randomUUID();
    const inserted = await tx.execute(sql`
      insert into platform_onboarding_run (id, account_id, started_by, idempotency_key)
      values (${runId}, ${accountId}, ${operator.userId}, ${key})
      on conflict (account_id) where status = 'running' do nothing
      returning id
    `);
    if ((inserted as unknown as unknown[]).length === 0) {
      return err("run_already_active", "La cuenta ya tiene un provisionamiento en curso.", 409);
    }
    for (const code of STEP_CODES) {
      await tx.execute(sql`insert into platform_onboarding_step (run_id, step_code) values (${runId}, ${code})`);
    }
    return Response.json({ run: { id: runId, account_id: accountId, status: "running" }, replayed: false }, { status: 201 });
  });
}

async function loadRun(tx: DbTx, runId: string) {
  const rows = await tx.execute(sql`
    select id, account_id, status, started_at, finished_at from platform_onboarding_run where id = ${runId}
  `);
  return (rows as unknown as Record<string, unknown>[])[0];
}

/** GET /v1/platform/onboarding/runs/:id. operator or support. Steps and checklist, no free text. */
export function handleGetRun(request: Request, runId: string): Promise<Response> {
  return runAsPlatformRole(request, READ_ROLES, async (tx: DbTx) => {
    if (!isUuid(runId)) return err("not_found", "Provisionamiento no encontrado.", 404);
    const run = await loadRun(tx, runId);
    if (!run) return err("not_found", "Provisionamiento no encontrado.", 404);
    const steps = await tx.execute(sql`
      select step_code, status, attempts, last_error_code from platform_onboarding_step where run_id = ${runId}
      order by step_code
    `);
    const checklist = await tx.execute(sql`
      select item_code, done_at from platform_onboarding_checklist where run_id = ${runId} order by item_code
    `);
    // #301: the acceptance is evidence read from platform_admin_acceptance; it is never operator free text.
    const acceptance = await tx.execute(sql`
      select terms_version, dpa_version, accepted_by_user_id, accepted_at
      from platform_admin_acceptance where account_id = ${String(run.account_id)}
      order by accepted_at desc limit 1
    `);
    const [administratorAcceptance] = acceptance as unknown as Record<string, unknown>[];
    return Response.json({ run, steps, checklist, administrator_acceptance: administratorAcceptance ?? null });
  });
}

/**
 * POST /v1/platform/onboarding/runs/:id/steps/:code/retry. Idempotency-Key required. A repeated key returns the
 * same step (replayed). A done step answers 409. A failure keeps the account in provisioning (RN-4).
 */
export function handleRetryStep(request: Request, runId: string, code: string): Promise<Response> {
  return runAsPlatformRole(request, OPERATOR_ROLES, async (tx: DbTx) => {
    const key = readIdempotencyKey(request);
    if (key instanceof Response) return key;
    if (!isUuid(runId) || !isStepCode(code)) return err("not_found", "Paso no encontrado.", 404);
    const run = await loadRun(tx, runId);
    if (!run) return err("not_found", "Provisionamiento no encontrado.", 404);
    if (run.status !== "running") return err("run_closed", "El provisionamiento ya no está en curso.", 409);

    const rows = await tx.execute(sql`
      select step_code, status, attempts, last_error_code, idempotency_key
      from platform_onboarding_step where run_id = ${runId} and step_code = ${code}
    `);
    const [step] = rows as unknown as { status: string; attempts: number; last_error_code: string | null; idempotency_key: string | null }[];
    if (!step) return err("not_found", "Paso no encontrado.", 404);
    if (step.idempotency_key === key) return Response.json({ step: { step_code: code, ...step }, replayed: true });
    if (step.status === "done") return err("step_already_done", "El paso ya está completo.", 409);

    const attempts = step.attempts + 1;
    let status: "done" | "failed";
    let lastError: string | null;
    if (WIRED_STEPS.includes(code)) {
      const runner = STEP_RUNNERS[code];
      const outcome: StepOutcome = runner ? await runner(tx, String(run.account_id)) : { ok: true };
      status = outcome.ok ? "done" : "failed";
      lastError = outcome.ok ? null : outcome.code;
    } else {
      status = "failed";
      lastError = "handler_not_wired";
    }
    await tx.execute(sql`
      update platform_onboarding_step
      set status = ${status}, attempts = ${attempts}, last_error_code = ${lastError},
          idempotency_key = ${key}, updated_at = now()
      where run_id = ${runId} and step_code = ${code}
    `);
    return Response.json({
      step: { step_code: code, status, attempts, last_error_code: lastError },
      replayed: false,
    });
  });
}

/** POST /v1/platform/onboarding/runs/:id/checklist/:item. Marks one checklist item done. Repeats are no-ops. */
export function handleChecklistItem(request: Request, runId: string, item: string): Promise<Response> {
  return runAsPlatformRole(request, OPERATOR_ROLES, async (tx: DbTx, operator) => {
    if (!isUuid(runId) || !isChecklistItem(item)) return err("not_found", "Elemento no encontrado.", 404);
    const run = await loadRun(tx, runId);
    if (!run) return err("not_found", "Provisionamiento no encontrado.", 404);
    if (run.status !== "running") return err("run_closed", "El provisionamiento ya no está en curso.", 409);
    // #301: admin_accepted is not self-certified. It requires the invitation acceptance with terms + DPA stored.
    if (item === "admin_accepted") {
      const rows = await tx.execute(sql`
        select id from platform_admin_acceptance where account_id = ${String(run.account_id)} limit 1
      `);
      if ((rows as unknown as unknown[]).length === 0) {
        return err(
          "admin_acceptance_required",
          "El administrador del cliente aún no acepta los términos y el acuerdo de tratamiento de datos.",
          409,
        );
      }
    }
    await tx.execute(sql`
      insert into platform_onboarding_checklist (run_id, item_code, done_by)
      values (${runId}, ${item}, ${operator.userId})
      on conflict (run_id, item_code) do nothing
    `);
    return Response.json({ checklist: { item_code: item, done: true } });
  });
}

/** What a cancel request means for a run in `current` (#408): apply it, replay the same outcome, or refuse (closed). */
export function resolveCancel(
  current: string,
  requested: CancelOutcome,
): { kind: "apply" } | { kind: "replay" } | { kind: "closed" } {
  if (current === "running") return { kind: "apply" };
  if (current === requested) return { kind: "replay" };
  return { kind: "closed" };
}

export function isCancelOutcome(value: unknown): value is CancelOutcome {
  return value === "cancelled" || value === "failed";
}

/**
 * POST /v1/platform/onboarding/runs/:id/cancel {outcome?}. operator only (#408).
 * Rollback semantics: the run closes terminally (cancelled|failed), unfinished steps become cancelled and the
 * one-running slot frees, so the account (still `provisioning`) can start a fresh run. Data from done steps is
 * not deleted - there is no destructive rollback; attempts stay as audit. Repeating the same outcome replays.
 */
export function handleCancelRun(request: Request, runId: string): Promise<Response> {
  return runAsPlatformRole(request, OPERATOR_ROLES, async (tx: DbTx) => {
    if (!isUuid(runId)) return err("not_found", "Provisionamiento no encontrado.", 404);
    let outcome: CancelOutcome = "cancelled";
    try {
      const body: unknown = await request.json();
      const raw = (body as { outcome?: unknown } | null)?.outcome;
      if (raw !== undefined) {
        if (!isCancelOutcome(raw)) return err("invalid_outcome", "El desenlace debe ser cancelled o failed.", 400);
        outcome = raw;
      }
    } catch {
      // No body: the default outcome applies.
    }
    const run = await loadRun(tx, runId);
    if (!run) return err("not_found", "Provisionamiento no encontrado.", 404);
    const accountId = String(run.account_id);
    const decision = resolveCancel(String(run.status), outcome);
    if (decision.kind === "closed") return err("run_closed", "El provisionamiento ya no está en curso.", 409);
    if (decision.kind === "replay") {
      return Response.json({ run: { id: runId, account_id: accountId, status: outcome }, replayed: true });
    }
    await tx.execute(sql`
      update platform_onboarding_run set status = ${outcome}, finished_at = now()
      where id = ${runId} and status = 'running'
    `);
    await tx.execute(sql`
      update platform_onboarding_step set status = 'cancelled', updated_at = now()
      where run_id = ${runId} and status in ('pending', 'running', 'failed')
    `);
    return Response.json({ run: { id: runId, account_id: accountId, status: outcome }, replayed: false });
  });
}

/**
 * POST /v1/platform/onboarding/runs/:id/ready. operator only. 422 lists what is missing (RN-3).
 * On success: the run is ready, the account moves to active (M59), and platform.onboarding.ready is written to the outbox.
 */
export function handleReady(request: Request, runId: string): Promise<Response> {
  return runAsPlatformRole(request, OPERATOR_ROLES, async (tx: DbTx, operator) => {
    if (!isUuid(runId)) return err("not_found", "Provisionamiento no encontrado.", 404);
    const run = await loadRun(tx, runId);
    if (!run) return err("not_found", "Provisionamiento no encontrado.", 404);
    if (run.status !== "running") return err("run_closed", "El provisionamiento ya no está en curso.", 409);

    const steps = await tx.execute(sql`select step_code, status from platform_onboarding_step where run_id = ${runId}`);
    const checklist = await tx.execute(sql`select item_code from platform_onboarding_checklist where run_id = ${runId}`);
    const missing = missingForReady(
      steps as unknown as { step_code: string; status: string }[],
      checklist as unknown as { item_code: string }[],
    );
    if (missing.steps.length > 0 || missing.checklist.length > 0) {
      return err("checklist_incomplete", "Faltan pasos o elementos del checklist.", 422, { missing });
    }

    const accountId = String(run.account_id);
    await tx.execute(sql`
      update platform_onboarding_run set status = 'ready', finished_at = now()
      where id = ${runId} and status = 'running'
    `);
    await tx.execute(sql`
      update platform_client_account set status = 'active' where id = ${accountId} and status = 'provisioning'
    `);
    await tx.execute(sql`
      insert into platform_outbox_event (topic, payload, actor_id)
      values ('platform.onboarding.ready',
              jsonb_build_object('account_id', ${accountId}::text, 'run_id', ${runId}::text),
              ${operator.userId})
    `);
    return Response.json({ run: { id: runId, account_id: accountId, status: "ready" } });
  });
}
