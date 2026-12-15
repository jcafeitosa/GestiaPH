/**
 * Drizzle's query error puts the statement's parameters in its message ("Failed query: ... params: ..."), and the
 * global error handler logs err.message (in error-detail mode). When a parameter is itself sensitive (a sealed bid
 * amount or document reference, an opaque session token), the failure is rethrown without the parameters: a bare
 * error whose cause is the driver error, which keeps the SQLSTATE and message for refusal mapping. Logs then never
 * carry the parameter values. Non-query errors pass through untouched.
 */
export function withoutQueryParams(err: unknown): unknown {
  if (!(err instanceof Error) || !err.message.startsWith("Failed query:")) return err;
  const sanitized = new Error("the database refused the statement");
  sanitized.name = "DatabaseStatementError";
  sanitized.cause = (err as { cause?: unknown }).cause;
  return sanitized;
}

/** Postgres SQLSTATE of err, or undefined. Walks the cause chain (drizzle wraps the driver error) up to 5 levels. */
export function sqlStateOf(err: unknown): string | undefined {
  // The Bun SQL driver reports the SQLSTATE in `errno` (`code` is a generic server-error tag).
  let cur: unknown = err;
  for (let depth = 0; cur && depth < 5; depth++) {
    const e = cur as { code?: unknown; errno?: unknown; cause?: unknown };
    const state = e.errno ?? e.code;
    if (typeof state === "string" && /^[0-9A-Z]{5}$/.test(state)) return state;
    cur = e.cause;
  }
  return undefined;
}

/** Name of the violated constraint, or undefined. Read from the driver error or its cause chain. */
export function violatedConstraint(err: unknown): string | undefined {
  let cur: unknown = err;
  for (let depth = 0; cur && depth < 5; depth++) {
    const e = cur as { constraint?: unknown; constraint_name?: unknown; constraintName?: unknown; cause?: unknown };
    const name = e.constraint_name ?? e.constraintName ?? e.constraint;
    if (typeof name === "string" && name.length > 0) return name;
    cur = e.cause;
  }
  return undefined;
}

/** True when err (or a cause within 5 levels) is a Postgres unique_violation (SQLSTATE 23505). */
export function isUniqueViolation(err: unknown): boolean {
  return sqlStateOf(err) === "23505";
}

/** True when err (or a cause within 5 levels) is a Postgres foreign_key_violation (SQLSTATE 23503). */
export function isForeignKeyViolation(err: unknown): boolean {
  return sqlStateOf(err) === "23503";
}

/** True when err (or a cause within 5 levels) is a Postgres exclusion_violation (SQLSTATE 23P01). */
export function isExclusionViolation(err: unknown): boolean {
  let cur: unknown = err;
  for (let depth = 0; cur && depth < 5; depth++) {
    const e = cur as { code?: unknown; errno?: unknown; cause?: unknown };
    if ((e.errno ?? e.code) === "23P01") return true;
    cur = e.cause;
  }
  return false;
}

/** True when err (or a cause within 5 levels) is a Postgres insufficient_privilege / RLS denial (SQLSTATE 42501). */
export function isInsufficientPrivilege(err: unknown): boolean {
  return sqlStateOf(err) === "42501";
}

/** True when err (or a cause within 5 levels) is a Postgres data exception (SQLSTATE 22023). */
export function isDataException(err: unknown): boolean {
  return sqlStateOf(err) === "22023";
}
