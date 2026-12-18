import { logError } from "./observability/logger.ts";
import { requestIdOf, routeLabel } from "./observability/http.ts";

// Client-side Elysia errors keep their default responses, except validation (canonical body below); every other error becomes a generic 500.
// Extracted from app.ts (RF-171, #443): the global error contract in one place.
export const CLIENT_ERROR_CODES: Record<string, true> = {
  INVALID_COOKIE_SIGNATURE: true,
  INVALID_FILE_TYPE: true,
  NOT_FOUND: true,
  PARSE: true,
};

/** Minimal shape of the Elysia onError context this handler reads. */
export type AppErrorContext = {
  code: string | number;
  error: unknown;
  request: Request;
  set: { status?: string | number };
  route?: string;
};

/**
 * The one global error contract (RF-168, #440): unknown routes and server faults answer the canonical
 * { error, message } body (see packages/contracts/src/errors.ts), never Elysia's bare text or a stack.
 * 500 bodies also carry request_id, the same id echoed in the x-request-id header and the error log.
 */
export function handleAppError(ctx: AppErrorContext): Response | undefined {
  const { code, error, request, set } = ctx;
  const requestId = requestIdOf(request);
  if (code === "NOT_FOUND") {
    // The access log and RED read the status from `set`, not from a Response returned here.
    set.status = 404;
    return Response.json(
      { error: "not_found", message: "Recurso no encontrado." },
      { status: 404, headers: { "x-request-id": requestId } },
    );
  }
  if (code === "VALIDATION") {
    // B-30 / RF-168: Elysia's default body carries the submitted value (`found`), the schema (`expected`,
    // `errors[].schema`) and the failing property in every environment. The contract answers the canonical body.
    return Response.json(
      { error: "validation_failed", message: "Los datos enviados no son válidos." },
      { status: 422, headers: { "x-request-id": requestId } },
    );
  }
  if (CLIENT_ERROR_CODES[code] === true) return undefined;
  // Route template only: the raw pathname can carry a public vendor-portal token.
  logError(
    "unhandled_error",
    {
      request_id: requestId,
      method: request.method,
      route: routeLabel(ctx.route, 500),
      code: String(code),
    },
    error,
  );
  set.status = 500;
  return Response.json(
    {
      error: "internal",
      message: "Ocurrió un error interno. Intenta de nuevo más tarde.",
      request_id: requestId,
    },
    { status: 500, headers: { "x-request-id": requestId } },
  );
}
