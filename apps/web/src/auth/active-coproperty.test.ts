import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { changeActiveCoproperty, endSessionCache, getActiveCopropertyId } from "./active-coproperty.ts";

// Bun has no localStorage; the active-coproperty helper reads it on every call. Installed for this file only (beforeAll).
const store = new Map<string, string>();
let priorLocalStorage: PropertyDescriptor | undefined;
beforeAll(() => {
  priorLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
  });
});

afterEach(() => {
  store.clear();
});

afterAll(() => {
  if (priorLocalStorage) Object.defineProperty(globalThis, "localStorage", priorLocalStorage);
  else delete (globalThis as { localStorage?: unknown }).localStorage;
});

// changeActiveCoproperty resets queries after cancelling them, asynchronously.
async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("changeActiveCoproperty (tenant switch, #374)", () => {
  test("stores the new coproperty and clears data cached for the previous one", async () => {
    const qc = new QueryClient();
    qc.setQueryData(["memberships"], [{ coproperty_id: "cop-a" }]);
    changeActiveCoproperty(qc, "cop-b");
    await flush();
    expect(getActiveCopropertyId()).toBe("cop-b");
    expect(qc.getQueryData(["memberships"])).toBeUndefined();
  });

  test("switching back clears the stored id", async () => {
    const qc = new QueryClient();
    changeActiveCoproperty(qc, "cop-b");
    await flush();
    changeActiveCoproperty(qc, null);
    expect(getActiveCopropertyId()).toBeNull();
  });
});

describe("endSessionCache (sign-out / 401, #374)", () => {
  test("clears every cached query and drops the stored coproperty", async () => {
    const qc = new QueryClient();
    changeActiveCoproperty(qc, "cop-b");
    await flush();
    qc.setQueryData(["memberships"], [{ coproperty_id: "cop-b" }]);
    await endSessionCache(qc);
    expect(qc.getQueryData(["memberships"])).toBeUndefined();
    expect(getActiveCopropertyId()).toBeNull();
  });
});
