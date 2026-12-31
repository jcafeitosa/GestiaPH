// M43 two-step opening on the web (D-12): the requests the admin page sends. The token never travels in a path, and the
// second opener sends no body that names a person.
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import {
  countersignVendorBidOpening,
  fetchOpenedVendorBids,
  fetchPendingVendorBidOpenings,
  requestVendorBidOpening,
} from "./vendor-client.ts";

const BID = "0b1c2d3e-4f50-4617-8899-aabbccddeeff";

/** Authenticated calls read the active coproperty from localStorage; Bun has none, so a memory stand-in is installed for this file. */
let data: Map<string, string>;
let priorLocalStorage: PropertyDescriptor | undefined;
beforeAll(() => {
  data = new Map<string, string>();
  priorLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    },
  });
});
afterEach(() => {
  data.clear();
});
afterAll(() => {
  if (priorLocalStorage) Object.defineProperty(globalThis, "localStorage", priorLocalStorage);
  else delete (globalThis as { localStorage?: unknown }).localStorage;
});

async function capture(run: () => Promise<unknown>, response: unknown = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(response), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
  return calls;
}

describe("opener A requests the opening", () => {
  test("POST /opening with the role in the body and the Idempotency-Key header", async () => {
    const [call] = await capture(() => requestVendorBidOpening(BID, "presidente_consejo", "open-key-0001"));
    expect(call?.url).toBe(`/v1/vendor-bids/${BID}/opening`);
    expect(call?.init.method).toBe("POST");
    expect(JSON.parse(String(call?.init.body))).toEqual({ role: "presidente_consejo" });
    expect(new Headers(call?.init.headers).get("Idempotency-Key")).toBe("open-key-0001");
  });

  test("without a role the body is empty: the API takes the role from the session", async () => {
    const [call] = await capture(() => requestVendorBidOpening(BID, undefined, "open-key-0002"));
    expect(JSON.parse(String(call?.init.body))).toEqual({});
  });

  test("the request never carries a second opener's id", async () => {
    const [call] = await capture(() => requestVendorBidOpening(BID, "secretario_consejo", "open-key-0003"));
    expect(String(call?.init.body)).not.toContain("opener_user_id");
  });
});

describe("opener B countersigns in his own session", () => {
  test("POST /opening/countersign with no body", async () => {
    const [call] = await capture(() => countersignVendorBidOpening(BID));
    expect(call?.url).toBe(`/v1/vendor-bids/${BID}/opening/countersign`);
    expect(call?.init.method).toBe("POST");
    expect(call?.init.body).toBeUndefined();
  });
});

describe("pending approvals", () => {
  test("GET ?status=pending_opening returns the items", async () => {
    const item = { bid_id: BID, opener_role: "presidente_consejo", requested_at: "t", expires_at: "t2", requested_by_you: false };
    let result: unknown;
    const calls = await capture(async () => {
      result = await fetchPendingVendorBidOpenings();
    }, { items: [item] });
    expect(calls[0]?.url).toBe("/v1/vendor-bids?status=pending_opening");
    expect(calls[0]?.init.method).toBe("GET");
    expect(result).toEqual([item]);
  });
});

describe("opened bids", () => {
  const OPENED = {
    bid_id: BID,
    reference_code: "LIC-2026-014",
    amount_minor: 150000000,
    currency: "COP",
    document_ref: "DOC-1",
    submitted_at: "2026-01-10T15:00:00-05:00",
    opened_at: "2026-01-12T09:00:00-05:00",
    opened_by_roles: ["presidente_consejo", "secretario_consejo"],
  } as const;

  test("GET ?status=opened reads the server list, not a session-only state", async () => {
    let result: unknown;
    const calls = await capture(async () => {
      result = await fetchOpenedVendorBids();
    }, { items: [OPENED] });
    expect(calls[0]?.url).toBe("/v1/vendor-bids?status=opened");
    expect(calls[0]?.init.method).toBe("GET");
    expect(result).toEqual([OPENED]);
  });

  test("the call carries the active coproperty header", async () => {
    const copropertyId = "00000000-0000-4000-8000-000000000001";
    const calls = await capture(async () => {
      localStorage.setItem("gestiaph_coproperty_id", copropertyId);
      await fetchOpenedVendorBids();
    }, { items: [] });
    const headers = new Headers(calls[0]?.init.headers);
    expect(headers.get("X-Coproperty-Id")).toBe(copropertyId);
  });
});
