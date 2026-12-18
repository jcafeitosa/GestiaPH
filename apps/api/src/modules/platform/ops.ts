/**
 * M63 Operaciones de plataforma (L0): service health, incidents with owner and timeline (RN-1), feature flags with
 * scope, reason and change log (RN-2), and job retries. Nothing here returns MQTT payloads or resident data (RN-3):
 * responses carry ids, codes and status only.
 *
 * Endpoints:
 *   GET   /v1/platform/ops/health                  operator, support, compliance
 *   POST  /v1/platform/ops/incidents               operator, support
 *   PATCH /v1/platform/ops/incidents/:id           operator, support; open -> investigating (owner required) -> resolved (root cause)
 *   PATCH /v1/platform/ops/flags/:key              operator; {value, reason, expected_version, confirm_global?}
 *   POST  /v1/platform/ops/jobs/:code/retry        operator; only after a failed run
 */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { runProbe } from "../../health.ts";
import { runAsPlatformRole } from "./guard.ts";
import type { DbTx } from "../../tenant/rls.ts";

const HEALTH_ROLES = [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT, Role.PLATFORM_COMPLIANCE];
const INCIDENT_ROLES = [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT];
const FLAG_ROLES = [Role.PLATFORM_OPERATOR];
const JOB_ROLES = [Role.PLATFORM_OPERATOR];

export const SEVERITIES = ["sev1", "sev2", "sev3", "sev4"] as const;
export const INCIDENT_STATUSES = ["open", "investigating", "resolved"] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];
export const JOB_CODES = ["retention_purge", "counts_refresh", "outbox_relay"] as const;
const FLAG_KEY_RE = /^[a-z][a-z0-9_.]{2,63}$/;
const TITLE_MIN = 3;
const TITLE_MAX = 120;
const REASON_MIN = 10;
const REASON_MAX = 500;
const ROOT_CAUSE_MIN = 10;
const ROOT_CAUSE_MAX = 500;
const VALUE_MAX = 64;
const OWNER_MAX = 64;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function err(code: string, message: string, status: number, extra: Record<string, unknown> = {}): Response {
  return Response.json({ error: code, message, ...extra }, { status });
}

async function readObject(request: Request): Promise<Record<string, unknown> | Response> {
  try {
    const body = await request.json();
    if (body !== null && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    // fall through
  }
  return err("invalid_body", "El cuerpo debe ser un objeto JSON.", 400);
}

/** RN-1 transitions: open -> investigating -> resolved. Investigating needs an owner; resolved needs a root cause. */
export function checkIncidentMove(
  from: IncidentStatus,
  to: IncidentStatus,
  owner: string | null,
  rootCause: string | null,
): Response | null {
  const allowed: Record<IncidentStatus, IncidentStatus[]> = { open: ["investigating"], investigating: ["resolved"], resolved: [] };
  if (!allowed[from].includes(to)) return err("invalid_transition", `No se puede pasar de ${from} a ${to}.`, 409);
  if (!owner) return err("owner_required", "El incidente necesita un dueño antes de investigarlo.", 422);
  if (to === "resolved" && (!rootCause || rootCause.length < ROOT_CAUSE_MIN || rootCause.length > ROOT_CAUSE_MAX)) {
    return err("root_cause_required", `La causa raíz es obligatoria (${ROOT_CAUSE_MIN} a ${ROOT_CAUSE_MAX} caracteres).`, 422);
  }
  return null;
}

/** RN-2: the reason is required, 10 to 500 characters after trimming. */
export function validateReason(raw: unknown): string | Response {
  if (typeof raw !== "string") return err("invalid_reason", "reason es obligatorio.", 422);
  const reason = raw.trim();
  if (reason.length < REASON_MIN || reason.length > REASON_MAX) {
    return err("invalid_reason", `reason debe tener entre ${REASON_MIN} y ${REASON_MAX} caracteres.`, 422);
  }
  return reason;
}

/** GET /v1/platform/ops/health. Service states only: no payloads, no resident data. Unwired probes say `unknown`. */
export function handleHealth(request: Request): Promise<Response> {
  return runAsPlatformRole(request, HEALTH_ROLES, async (tx: DbTx) => {
    const database = await runProbe(async () => {
      // RF-173 P2-1: probe inside a savepoint with a 1 s server-side statement timeout. A timed-out probe
      // rolls back to the savepoint only, so the outer transaction stays usable for the queries below.
      await tx.transaction(async (sub) => {
        await sub.execute(sql`set local statement_timeout = '1000'`);
        await sub.execute(sql`select 1`);
        // SET LOCAL survives RELEASE of the savepoint, so restore the pool default (30 s, db/client.ts
        // POOL_LIMITS) before returning; on the timeout path the rollback to the savepoint already
        // restored it. Without this the queries below would inherit the probe's 1 s bound.
        await sub.execute(sql`set local statement_timeout = '30000'`);
      });
    });
    const failedJobs = await tx.execute(sql`
      select distinct on (job_code) job_code, status from platform_job_run
      order by job_code, requested_at desc, id desc
    `);
    const jobs = failedJobs as unknown as { job_code: string; status: string }[];
    return Response.json({
      status: database === "ok" ? "ok" : "degraded",
      services: [
        { name: "api", status: "ok" },
        { name: "database", status: database },
        { name: "mqtt", status: "unknown" },
        { name: "wompi", status: "unknown" },
      ],
      jobs: JOB_CODES.map((code) => ({
        job_code: code,
        status: jobs.find((j) => j.job_code === code)?.status ?? "none",
      })),
    });
  });
}

/** POST /v1/platform/ops/incidents {severity, title}. operator or support. */
export function handleOpenIncident(request: Request): Promise<Response> {
  return runAsPlatformRole(request, INCIDENT_ROLES, async (tx: DbTx, operator) => {
    const body = await readObject(request);
    if (body instanceof Response) return body;
    const severity = body.severity;
    if (typeof severity !== "string" || !(SEVERITIES as readonly string[]).includes(severity)) {
      return err("invalid_severity", `severity debe ser uno de: ${SEVERITIES.join(", ")}.`, 422);
    }
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (title.length < TITLE_MIN || title.length > TITLE_MAX) {
      return err("invalid_title", `title debe tener entre ${TITLE_MIN} y ${TITLE_MAX} caracteres.`, 422);
    }
    const id = randomUUID();
    await tx.execute(sql`
      insert into platform_incident (id, severity, title, opened_by) values (${id}, ${severity}, ${title}, ${operator.userId})
    `);
    await tx.execute(sql`
      insert into platform_incident_event (incident_id, kind, note, actor_id) values (${id}, 'opened', null, ${operator.userId})
    `);
    await tx.execute(sql`
      insert into platform_outbox_event (topic, payload, actor_id)
      values ('platform.incident.opened', jsonb_build_object('incident_id', ${id}::text, 'severity', ${severity}::text), ${operator.userId})
    `);
    return Response.json({ incident: { id, severity, title, status: "open", owner_id: null } }, { status: 201 });
  });
}

/** PATCH /v1/platform/ops/incidents/:id {status, owner_id?, root_cause?}. operator or support. */
export function handleMoveIncident(request: Request, id: string): Promise<Response> {
  return runAsPlatformRole(request, INCIDENT_ROLES, async (tx: DbTx, operator) => {
    if (!UUID_RE.test(id)) return err("not_found", "Incidente no encontrado.", 404);
    const body = await readObject(request);
    if (body instanceof Response) return body;
    const to = body.status;
    if (typeof to !== "string" || !(INCIDENT_STATUSES as readonly string[]).includes(to) || to === "open") {
      return err("invalid_status", "status debe ser investigating o resolved.", 422);
    }
    let owner: string | null = null;
    if (body.owner_id !== undefined) {
      if (typeof body.owner_id !== "string" || body.owner_id.length === 0 || body.owner_id.length > OWNER_MAX) {
        return err("invalid_owner", "owner_id no es válido.", 422);
      }
      owner = body.owner_id;
    }
    const rows = await tx.execute(sql`select status, owner_id, root_cause from platform_incident where id = ${id}`);
    const [current] = rows as unknown as { status: IncidentStatus; owner_id: string | null; root_cause: string | null }[];
    if (!current) return err("not_found", "Incidente no encontrado.", 404);
    const nextOwner = owner ?? current.owner_id;
    let rootCause: string | null = current.root_cause;
    if (body.root_cause !== undefined) {
      rootCause = typeof body.root_cause === "string" ? body.root_cause.trim() : null;
    }
    const blocked = checkIncidentMove(current.status, to as IncidentStatus, nextOwner, rootCause);
    if (blocked) return blocked;

    const updated = await tx.execute(sql`
      update platform_incident
      set status = ${to}, owner_id = ${nextOwner}, root_cause = ${rootCause},
          resolved_at = ${to === "resolved" ? sql`now()` : sql`null`}
      where id = ${id} and status = ${current.status}
      returning id
    `);
    if ((updated as unknown as unknown[]).length === 0) return err("invalid_transition", "El incidente cambió; reintenta.", 409);
    if (owner !== null && owner !== current.owner_id) {
      await tx.execute(sql`
        insert into platform_incident_event (incident_id, kind, note, actor_id) values (${id}, 'owner_set', ${owner}, ${operator.userId})
      `);
    }
    await tx.execute(sql`
      insert into platform_incident_event (incident_id, kind, note, actor_id)
      values (${id}, 'status_changed', ${`${current.status} -> ${to}`}, ${operator.userId})
    `);
    return Response.json({ incident: { id, status: to, owner_id: nextOwner, root_cause: rootCause } });
  });
}

/**
 * PATCH /v1/platform/ops/flags/:key {value, reason, expected_version, confirm_global?}. operator only (RN-2).
 * A global flag needs `confirm_global` equal to the key (C-1). A stale `expected_version` answers 409 with the current version.
 */
export function handleSetFlag(request: Request, key: string): Promise<Response> {
  return runAsPlatformRole(request, FLAG_ROLES, async (tx: DbTx, operator) => {
    if (!FLAG_KEY_RE.test(key)) return err("not_found", "Flag no encontrada.", 404);
    const body = await readObject(request);
    if (body instanceof Response) return body;
    const reason = validateReason(body.reason);
    if (reason instanceof Response) return reason;
    const value = body.value;
    if (typeof value !== "string" || value.length === 0 || value.length > VALUE_MAX) {
      return err("invalid_value", `value debe tener entre 1 y ${VALUE_MAX} caracteres.`, 422);
    }
    const expected = body.expected_version;
    if (typeof expected !== "number" || !Number.isInteger(expected) || expected < 1) {
      return err("invalid_version", "expected_version es obligatorio (entero >= 1).", 422);
    }
    const rows = await tx.execute(sql`select scope, value, version from platform_feature_flag where key = ${key}`);
    const [flag] = rows as unknown as { scope: string; value: string; version: number }[];
    if (!flag) return err("not_found", "Flag no encontrada.", 404);
    if (flag.scope === "global" && body.confirm_global !== key) {
      return err("global_confirmation_required", `Una flag global requiere confirm_global igual a "${key}".`, 422);
    }
    if (flag.version !== expected) {
      return err("version_conflict", "La flag cambió; vuelve a leerla.", 409, { current_version: flag.version });
    }
    const updated = await tx.execute(sql`
      update platform_feature_flag
      set value = ${value}, version = version + 1, owner_id = ${operator.userId}, updated_at = now()
      where key = ${key} and version = ${expected}
      returning version
    `);
    if ((updated as unknown as unknown[]).length === 0) return err("version_conflict", "La flag cambió; vuelve a leerla.", 409);
    await tx.execute(sql`
      insert into platform_flag_change (flag_key, from_value, to_value, reason, actor_id)
      values (${key}, ${flag.value}, ${value}, ${reason}, ${operator.userId})
    `);
    await tx.execute(sql`
      insert into platform_outbox_event (topic, payload, actor_id)
      values ('platform.flag.changed', jsonb_build_object('key', ${key}::text, 'scope', ${flag.scope}::text), ${operator.userId})
    `);
    return Response.json({ flag: { key, scope: flag.scope, value, version: expected + 1 } });
  });
}

/** POST /v1/platform/ops/jobs/:code/retry. operator only. Only after the latest run of that job failed (409 otherwise). */
export function handleRetryJob(request: Request, code: string): Promise<Response> {
  return runAsPlatformRole(request, JOB_ROLES, async (tx: DbTx, operator) => {
    if (!(JOB_CODES as readonly string[]).includes(code)) return err("not_found", "Job no encontrado.", 404);
    const rows = await tx.execute(sql`
      select status from platform_job_run where job_code = ${code}
      order by requested_at desc, id desc limit 1
    `);
    const [latest] = rows as unknown as { status: string }[];
    if (!latest || latest.status !== "failed") {
      return err("job_not_failed", "Solo se reintenta un job cuya última ejecución falló.", 409);
    }
    const id = randomUUID();
    await tx.execute(sql`
      insert into platform_job_run (id, job_code, status, requested_by) values (${id}, ${code}, 'queued', ${operator.userId})
    `);
    return Response.json({ run: { id, job_code: code, status: "queued" } }, { status: 201 });
  });
}
