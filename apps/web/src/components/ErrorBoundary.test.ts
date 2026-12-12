import { describe, expect, test } from "bun:test";
import { ApiError } from "@/api/client.ts";
import { ErrorBoundary } from "./ErrorBoundary.tsx";

// The boundary keeps the server reference only for a generic server error; the id itself is validated by the client.
describe("ErrorBoundary reference state", () => {
  test("a generic 500 with the server request id keeps the id as the reference", () => {
    const error = new ApiError(500, "internal", { request_id: "boundary-id-1234" }, "boundary-id-1234");
    expect(ErrorBoundary.getDerivedStateFromError(error)).toEqual({ failed: true, requestId: "boundary-id-1234" });
  });

  test("a specific error (no generic copy) shows no reference", () => {
    const error = new ApiError(403, "forbidden_role", { error: "forbidden_role" }, "boundary-id-1234");
    expect(ErrorBoundary.getDerivedStateFromError(error)).toEqual({ failed: true, requestId: undefined });
  });

  test("an invalid request id is never kept as a reference", () => {
    const error = new ApiError(500, "internal", { request_id: "ana@example.com" }, "ana@example.com");
    expect(ErrorBoundary.getDerivedStateFromError(error).requestId).toBeUndefined();
  });
});
