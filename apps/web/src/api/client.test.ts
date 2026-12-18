// Contrato en el borde: una respuesta 2xx que no coincide con el schema se registra y falla con estado de error, sin datos parciales.
import { afterEach, describe, expect, test } from "bun:test";
import { guestPasswordSchema } from "@gestiaph/contracts/directorio";
import { apiGet, apiGetParsed, errorMessage, InvalidResponseError, shouldRetryQuery } from "./client.ts";
import { esCO } from "../locales/es-CO.ts";

// Bun has no localStorage; the active-coproperty helper reads it on every request.
const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
});

const originalFetch = globalThis.fetch;
const originalError = console.error;

function mockJson(body: unknown, status = 200) {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })) as typeof fetch;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  console.error = originalError;
});

const validGuest = {
  guest: {
    username: "gest",
    password: "abcdefgh",
    dateKey: "2026-12-10",
    validUntil: "2026-12-11T05:00:00.000Z",
    timeZone: "America/Bogota",
  },
};

describe("apiGetParsed", () => {
  test("returns the parsed body when it matches the contract", async () => {
    mockJson(validGuest);
    const data = await apiGetParsed("/v1/wifi/guest-password", guestPasswordSchema);
    expect(data.guest.username).toBe("gest");
  });

  test("throws InvalidResponseError, logs only route and paths, and is not retried", async () => {
    const logged: unknown[][] = [];
    console.error = (...args: unknown[]) => {
      logged.push(args);
    };
    mockJson({ guest: { ...validGuest.guest, username: "admin", password: "secret-value" } });

    const error = await apiGetParsed("/v1/wifi/guest-password?x=1", guestPasswordSchema).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(InvalidResponseError);
    expect((error as InvalidResponseError).path).toBe("/v1/wifi/guest-password");
    expect((error as InvalidResponseError).issues.some((i) => i.startsWith("guest.username"))).toBe(true);
    expect(logged.length).toBe(1);
    expect(JSON.stringify(logged)).not.toContain("secret-value");
    expect(JSON.stringify(logged)).not.toContain("admin");
    expect(shouldRetryQuery(0, error)).toBe(false);
  });
});

describe("errorMessage", () => {
  const SERVER_TEXT = "Tu rol no tiene acceso a esta función. Contacta al administrador del conjunto.";

  test("forbidden_role shows the server's es-CO message instead of the generic dictionary entry", async () => {
    mockJson({ error: "forbidden_role", message: SERVER_TEXT }, 403);
    const error = await apiGet("/v1/calls/recording/start").catch((e: unknown) => e);
    expect(errorMessage(error)).toBe(SERVER_TEXT);
  });

  test("forbidden_role without a server message falls back to the dictionary entry", async () => {
    mockJson({ error: "forbidden_role" }, 403);
    const error = await apiGet("/v1/calls/recording/start").catch((e: unknown) => e);
    expect(errorMessage(error)).toBe(esCO.errors.codes.forbidden_role);
  });

  test("other codes keep the dictionary text and never show server text", async () => {
    mockJson({ error: "invalid_payload", message: "Invalid payload: field x" }, 400);
    const error = await apiGet("/v1/calls/recording/start").catch((e: unknown) => e);
    expect(errorMessage(error)).toBe(esCO.errors.codes.invalid_payload);
  });
});
