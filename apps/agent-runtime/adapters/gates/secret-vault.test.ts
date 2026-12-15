import { describe, expect, test } from "bun:test";
import {
  assertSecretRef,
  createHostSecretVault,
  DenyAllSecretVault,
  InvalidSecretRefError,
  InvalidSecretValueError,
  runWithHostSecret,
  SecretVaultUnavailableError,
  type HostSecretVault,
} from "./secret-vault.ts";

describe("assertSecretRef", () => {
  test("accepts namespaced host secret refs", () => {
    for (const ref of ["model:openai", "mcp:calendar", "host:api-key", "gestiaph:model-openai"]) {
      expect(assertSecretRef(ref)).toBe(ref);
    }
  });

  test("rejects file paths, traversal and credential file names", () => {
    for (const ref of [
      "../secret-storage.key",
      "/data/credentials.json",
      "gestiaph:../credentials.json",
      "model:openai.key",
      "model:openai.json",
      "model:openai.pem",
      "C:\\secrets\\key",
      "model/openai",
      "model:*",
      "model:",
      ":openai",
      "Model:openai",
      "",
      "model:open ai",
    ]) {
      expect(() => assertSecretRef(ref)).toThrow(InvalidSecretRefError);
    }
    expect(() => assertSecretRef(undefined)).toThrow(InvalidSecretRefError);
    expect(() => assertSecretRef(42)).toThrow(InvalidSecretRefError);
  });

  test("rejection carries no ref text", () => {
    try {
      assertSecretRef("../secret-storage.key");
      throw new Error("expected rejection");
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidSecretRefError);
      expect(error instanceof Error ? error.message : "").not.toContain("secret-storage");
    }
  });
});

describe("DenyAllSecretVault (default when no KMS/Vault is injected)", () => {
  const vault = new DenyAllSecretVault();

  test("hasSecret answers existence only and never a value", async () => {
    expect(await vault.hasSecret("model:openai")).toBe(false);
  });

  test("withSecret fails closed and never invokes the callback", async () => {
    let calls = 0;
    await expect(
      vault.withSecret("model:openai", async () => {
        calls += 1;
        return "value";
      }),
    ).rejects.toBeInstanceOf(SecretVaultUnavailableError);
    expect(calls).toBe(0);
  });

  test("provisioning calls fail closed too", async () => {
    await expect(vault.putSecret("model:openai", "value")).rejects.toBeInstanceOf(SecretVaultUnavailableError);
    await expect(vault.deleteSecret("model:openai")).rejects.toBeInstanceOf(SecretVaultUnavailableError);
  });
});

/** In-memory host fake for the delegation tests; never shipped as a fallback. */
class FakeHostVault implements HostSecretVault {
  readonly store = new Map<string, string>();
  calls: string[] = [];

  async hasSecret(ref: string): Promise<boolean> {
    this.calls.push("has:" + ref);
    return this.store.has(ref);
  }

  async withSecret<T>(ref: string, use: (secret: string) => Promise<T>): Promise<T> {
    this.calls.push("with:" + ref);
    const value = this.store.get(ref);
    if (value === undefined) throw new SecretVaultUnavailableError();
    return use(value);
  }

  async putSecret(ref: string, value: string): Promise<void> {
    this.calls.push("put:" + ref);
    this.store.set(ref, value);
  }

  async deleteSecret(ref: string): Promise<void> {
    this.calls.push("delete:" + ref);
    this.store.delete(ref);
  }
}

describe("createHostSecretVault", () => {
  test("requires an injected host implementation, with no fallback", () => {
    expect(() => createHostSecretVault(undefined as never)).toThrow(SecretVaultUnavailableError);
  });

  test("delegates valid refs to the injected host vault", async () => {
    const fake = new FakeHostVault();
    const vault = createHostSecretVault(fake);
    await vault.putSecret("model:openai", "host-only-value");
    expect(await vault.hasSecret("model:openai")).toBe(true);
    expect(fake.calls).toEqual(["put:model:openai", "has:model:openai"]);
  });

  test("file-backed refs are rejected before the delegate runs", async () => {
    const fake = new FakeHostVault();
    const vault = createHostSecretVault(fake);
    await expect(vault.hasSecret("../secret-storage.key")).rejects.toBeInstanceOf(InvalidSecretRefError);
    await expect(vault.putSecret("model:openai.json", "value")).rejects.toBeInstanceOf(InvalidSecretRefError);
    expect(fake.calls).toEqual([]);
  });

  test("empty or oversize secret values are rejected before delegating", async () => {
    const fake = new FakeHostVault();
    const vault = createHostSecretVault(fake);
    await expect(vault.putSecret("model:openai", "")).rejects.toBeInstanceOf(InvalidSecretValueError);
    expect(fake.calls).toEqual([]);
  });
});

describe("runWithHostSecret", () => {
  test("brokered host use returns only the callback result", async () => {
    const fake = new FakeHostVault();
    fake.store.set("model:openai", "host-only-value");
    const vault = createHostSecretVault(fake);
    const result = await runWithHostSecret(vault, "model:openai", async (secret) => {
      expect(secret).toBe("host-only-value");
      return "called-host-side";
    });
    expect(result).toBe("called-host-side");
  });

  test("validates the ref before touching the vault", async () => {
    const fake = new FakeHostVault();
    const vault = createHostSecretVault(fake);
    await expect(runWithHostSecret(vault, "/data/credentials.json", async () => "x")).rejects.toBeInstanceOf(
      InvalidSecretRefError,
    );
    expect(fake.calls).toEqual([]);
  });

  test("default-deny vault never invokes the callback through the helper", async () => {
    let calls = 0;
    await expect(
      runWithHostSecret(new DenyAllSecretVault(), "model:openai", async () => {
        calls += 1;
        return "x";
      }),
    ).rejects.toBeInstanceOf(SecretVaultUnavailableError);
    expect(calls).toBe(0);
  });
});
