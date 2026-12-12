// M43 B3: the invitation token travels in the URL fragment and is removed from the address bar after it is read.
import { describe, expect, test } from "bun:test";
import {
  clearTokenFragment,
  forgetInvitationToken,
  readStoredInvitationToken,
  storeInvitationToken,
  tokenFromFragment,
} from "./invitation-token.ts";
import { fetchVendorBidInvitation, submitVendorBid } from "./vendor-client.ts";

function fakeWindow(url: string) {
  const current = new URL(url, "https://app.example.test");
  const win = {
    location: { hash: current.hash, pathname: current.pathname, search: current.search },
    history: {
      state: null as unknown,
      replaceState(state: unknown, _unused: string, next: string) {
        const parsed = new URL(next, "https://app.example.test");
        win.location = { hash: parsed.hash, pathname: parsed.pathname, search: parsed.search };
        win.history.state = state;
      },
    },
  };
  return win;
}

describe("tokenFromFragment", () => {
  test("reads the token after the #", () => {
    expect(tokenFromFragment("#abc_DEF-123")).toBe("abc_DEF-123");
  });

  test("an empty or bare fragment yields no token", () => {
    expect(tokenFromFragment("")).toBe("");
    expect(tokenFromFragment("#")).toBe("");
  });
});

describe("clearTokenFragment", () => {
  test("removes the fragment and keeps path and query, then is a no-op", () => {
    const win = fakeWindow("https://app.example.test/proveedor/invitacion?x=1#tok");
    clearTokenFragment(win);
    expect(win.location.hash).toBe("");
    expect(win.location.pathname).toBe("/proveedor/invitacion");
    expect(win.location.search).toBe("?x=1");
    clearTokenFragment(win);
    expect(win.location.hash).toBe("");
  });
});

describe("vendor client sends the token in a header, never in the path", () => {
  test("lookup and submit use the fixed paths and X-Vendor-Token", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const original = globalThis.fetch;
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ scope_title: "x", closes_at: "2030-01-01T00:00:00Z", id: "b", submitted_at: "t" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;
    try {
      await fetchVendorBidInvitation("secret-token");
      await submitVendorBid("secret-token", { amount_minor: 100, document_ref: "doc" }, "idem-key-0001");
    } finally {
      globalThis.fetch = original;
    }
    expect(calls[0]?.url).toBe("/v1/public/vendor-bids/lookup");
    expect(new Headers(calls[0]?.init.headers).get("X-Vendor-Token")).toBe("secret-token");
    expect(calls[1]?.url).toBe("/v1/public/vendor-bids/submit");
    expect(new Headers(calls[1]?.init.headers).get("X-Vendor-Token")).toBe("secret-token");
    expect(calls.some((c) => c.url.includes("secret-token"))).toBe(false);
  });
});

describe("the token survives a reload and is forgotten after submit (sessionStorage per tab)", () => {
  function memoryStore() {
    const data = new Map<string, string>();
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    };
  }

  test("a token read from the fragment is stored, so a reload (fragment already removed) still finds it", () => {
    const store = memoryStore();
    storeInvitationToken(store, "tok-abc");
    expect(readStoredInvitationToken(store)).toBe("tok-abc");
  });

  test("with nothing stored the token is empty", () => {
    expect(readStoredInvitationToken(memoryStore())).toBe("");
  });

  test("a successful submission forgets the token", () => {
    const store = memoryStore();
    storeInvitationToken(store, "tok-abc");
    forgetInvitationToken(store);
    expect(readStoredInvitationToken(store)).toBe("");
  });

  test("unavailable storage (privacy modes) does not throw; the token is then simply not kept", () => {
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(() => storeInvitationToken(broken, "tok")).not.toThrow();
    expect(readStoredInvitationToken(broken)).toBe("");
    expect(() => forgetInvitationToken(broken)).not.toThrow();
  });
});
