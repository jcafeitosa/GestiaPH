// withoutQueryParams: Drizzle query errors carry statement parameters in their message ("params: ..."). When a
// parameter is sensitive (a sealed-bid value, an opaque session token), the rethrown error must not carry it, while
// the driver cause (SQLSTATE / refusal message) stays reachable for the callers that map refusals.
import { describe, expect, test } from "bun:test";
import { withoutQueryParams } from "./pg-errors.ts";

const SECRET_TOKEN = "raw-session-token-value";

function drizzleLikeError(): Error {
  const driver = new Error("tenant_scope_denied");
  (driver as { code?: string }).code = "28000";
  const wrapped = new Error(
    `Failed query: select * from app_enter_tenant_scope($1, $2)\nparams: ${SECRET_TOKEN}, 00000000-0000-4000-8000-000000000001`,
  );
  wrapped.cause = driver;
  return wrapped;
}

describe("withoutQueryParams", () => {
  test("a query error is rethrown bare: no parameters in the message, driver cause preserved", () => {
    const sanitized = withoutQueryParams(drizzleLikeError());
    expect(sanitized).toBeInstanceOf(Error);
    const err = sanitized as Error;
    expect(err.message).toBe("the database refused the statement");
    expect(err.message).not.toContain(SECRET_TOKEN);
    expect(err.name).toBe("DatabaseStatementError");
    const cause = err.cause as Error;
    expect(cause.message).toContain("tenant_scope_denied");
  });

  test("a non-query error passes through untouched", () => {
    const plain = new Error("boom");
    expect(withoutQueryParams(plain)).toBe(plain);
    expect(withoutQueryParams("nope")).toBe("nope");
  });
});
