/** True when err (or a cause within 5 levels) is a Postgres unique_violation (SQLSTATE 23505). */
export function isUniqueViolation(err: unknown): boolean {
  // The Bun SQL driver reports the SQLSTATE in `errno` (`code` is a generic server-error tag); drizzle wraps it in `cause`.
  let cur: unknown = err;
  for (let depth = 0; cur && depth < 5; depth++) {
    const e = cur as { code?: unknown; errno?: unknown; cause?: unknown };
    if ((e.errno ?? e.code) === "23505") return true;
    cur = e.cause;
  }
  return false;
}

/** True when err (or a cause within 5 levels) is a Postgres foreign_key_violation (SQLSTATE 23503). */
export function isForeignKeyViolation(err: unknown): boolean {
  let cur: unknown = err;
  for (let depth = 0; cur && depth < 5; depth++) {
    const e = cur as { code?: unknown; errno?: unknown; cause?: unknown };
    if ((e.errno ?? e.code) === "23503") return true;
    cur = e.cause;
  }
  return false;
}
