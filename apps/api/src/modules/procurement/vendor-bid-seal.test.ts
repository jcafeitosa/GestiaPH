// M43 sealed bid payload (CISO M3 §2): AES-256-GCM, per-tenant HKDF keys, AAD binding, key rotation, fail-closed keys.
// Pure tests (no database). The database-level guarantees are in vendor-bid-seal-db.test.ts.
import { describe, expect, spyOn, test } from "bun:test";
import { redactForLog } from "../../observability/redact.ts";
import { handleSubmitVendorBid, type VendorPortalDeps } from "./handlers.ts";
import { assertSealKeyring, type SealKeyStore } from "./vendor-bid-seal-keys.ts";
import {
  BidSealError,
  keyCheckValue,
  loadBidSealKeyring,
  openBidPayload,
  sealBidPayload,
  type BidSealContext,
  type BidSealKeyring,
  type SealedBidPayload,
} from "./vendor-bid-seal.ts";
import { FIXTURE_MASTER_KEY_V1, testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";
import { InMemoryVendorBidRepository } from "./vendor-bid-repository.ts";
import {
  countersignBidOpening,
  issueInvitation,
  listOpenedBids,
  requestBidOpening,
  submitBid,
  type Actor,
} from "./vendor-bid-use-cases.ts";

const COPROPERTY = "11111111-1111-4111-8111-111111111111";
const OTHER_COPROPERTY = "22222222-2222-4222-8222-222222222222";
const INVITATION = "33333333-3333-4333-8333-333333333333";
const OTHER_INVITATION = "44444444-4444-4444-8444-444444444444";
const BID = "55555555-5555-4555-8555-555555555555";
const OTHER_BID = "66666666-6666-4666-8666-666666666666";
/** Recognizable canary values: the tests check they never leave the sealed payload. */
const CANARY_AMOUNT = 912_345_678_901;
const CANARY_DOCUMENT = "CANARY-DOC-7f3a9c2e";
const PAYLOAD: SealedBidPayload = { amount_minor: CANARY_AMOUNT, currency: "COP", document_ref: CANARY_DOCUMENT };
const ctx: BidSealContext = { copropertyId: COPROPERTY, invitationId: INVITATION, bidId: BID };

function sealed(overrides: Partial<BidSealContext> = {}) {
  return sealBidPayload(testBidSealKeyring(), { ...ctx, ...overrides }, PAYLOAD);
}

/** Flips the last base64 character of one segment (iv, tag or body), keeping the format valid. */
function flipSegment(ciphertext: string, index: 1 | 2 | 3): string {
  const parts = ciphertext.split(":");
  const bytes = Buffer.from(parts[index]!, "base64");
  bytes[bytes.length - 1]! ^= 0x01;
  parts[index] = bytes.toString("base64");
  return parts.join(":");
}

describe("round trip and format", () => {
  test("a sealed payload opens to the same three values", () => {
    const result = sealed();
    expect(openBidPayload(testBidSealKeyring(), ctx, result)).toEqual(PAYLOAD);
  });

  test("the ciphertext is v1:<iv>:<tag>:<body> and holds no clear amount or reference", () => {
    const { ciphertext, keyVersion } = sealed();
    expect(ciphertext.split(":")).toHaveLength(4);
    expect(ciphertext.startsWith("v1:")).toBe(true);
    expect(ciphertext).not.toContain(String(CANARY_AMOUNT));
    expect(ciphertext).not.toContain(CANARY_DOCUMENT);
    expect(keyVersion).toBe(1);
  });

  test("the same payload sealed twice gives different ciphertexts (random IV)", () => {
    expect(sealed().ciphertext).not.toBe(sealed().ciphertext);
  });

  test("the payload keeps only the three fields, whatever the caller passes", () => {
    const extra = { ...PAYLOAD, note: "extra", amount_cop: 1 } as SealedBidPayload;
    const result = sealBidPayload(testBidSealKeyring(), ctx, extra);
    expect(openBidPayload(testBidSealKeyring(), ctx, result)).toEqual(PAYLOAD);
  });
});

describe("tamper detection (GCM tag)", () => {
  test.each([
    ["the body", 3],
    ["the tag", 2],
    ["the iv", 1],
  ] as const)("a changed byte in %s is integrity_failed", (_label, index) => {
    const tampered = { ciphertext: flipSegment(sealed().ciphertext, index), keyVersion: 1 };
    expect(() => openBidPayload(testBidSealKeyring(), ctx, tampered)).toThrow(BidSealError);
    try {
      openBidPayload(testBidSealKeyring(), ctx, tampered);
    } catch (err) {
      expect((err as BidSealError).reason).toBe("integrity_failed");
    }
  });

  test("a malformed format is malformed_payload, not a crash", () => {
    for (const bad of ["v2:a:b:c", "v1:only-two", "v1:!!:!!:!!", ""]) {
      try {
        openBidPayload(testBidSealKeyring(), ctx, { ciphertext: bad, keyVersion: 1 });
        throw new Error("expected a failure");
      } catch (err) {
        expect((err as BidSealError).reason).toBe("malformed_payload");
      }
    }
  });
});

describe("AAD: a ciphertext moved to another bid, invitation or tenant is rejected", () => {
  const original = () => sealed();

  test("another bid id", () => {
    expect(() => openBidPayload(testBidSealKeyring(), { ...ctx, bidId: OTHER_BID }, original())).toThrow(BidSealError);
  });

  test("another invitation", () => {
    expect(() => openBidPayload(testBidSealKeyring(), { ...ctx, invitationId: OTHER_INVITATION }, original())).toThrow(BidSealError);
  });

  test("another tenant: the per-tenant key and the AAD both differ", () => {
    expect(() =>
      openBidPayload(testBidSealKeyring(), { ...ctx, copropertyId: OTHER_COPROPERTY }, original()),
    ).toThrow(BidSealError);
  });

  test("the same bytes under the right identity still open (the check is the identity, not the bytes)", () => {
    expect(openBidPayload(testBidSealKeyring(), ctx, original())).toEqual(PAYLOAD);
  });

  test("the reason is integrity_failed for a moved ciphertext", () => {
    try {
      openBidPayload(testBidSealKeyring(), { ...ctx, bidId: OTHER_BID }, original());
      throw new Error("expected a failure");
    } catch (err) {
      expect((err as BidSealError).reason).toBe("integrity_failed");
    }
  });
});

describe("key rotation (key_version)", () => {
  const retired = FIXTURE_MASTER_KEY_V1;
  const NEW_MASTER = Buffer.alloc(32, 9).toString("base64");
  const rotated = (): BidSealKeyring =>
    loadBidSealKeyring(
      {
        VENDOR_BID_SEAL_KEY: NEW_MASTER,
        VENDOR_BID_SEAL_KEY_VERSION: "2",
        VENDOR_BID_SEAL_RETIRED_KEYS: `1:${retired}`,
      },
      "production",
    );

  test("a row sealed under version 1 still opens after the keyring moves to version 2", () => {
    const oldRow = sealed();
    expect(oldRow.keyVersion).toBe(1);
    expect(openBidPayload(rotated(), ctx, oldRow)).toEqual(PAYLOAD);
  });

  test("new payloads are sealed with the current version", () => {
    const fresh = sealBidPayload(rotated(), ctx, PAYLOAD);
    expect(fresh.keyVersion).toBe(2);
    expect(openBidPayload(rotated(), ctx, fresh)).toEqual(PAYLOAD);
  });

  test("a keyring without the row's version refuses it: unknown_key_version", () => {
    const v2Only = loadBidSealKeyring({ VENDOR_BID_SEAL_KEY: retired, VENDOR_BID_SEAL_KEY_VERSION: "2" }, "production");
    try {
      openBidPayload(v2Only, ctx, sealed());
      throw new Error("expected a failure");
    } catch (err) {
      expect((err as BidSealError).reason).toBe("unknown_key_version");
    }
  });

  test("a version is derived with its own info: the same master at another version does not open the row", () => {
    const sameMasterV2 = loadBidSealKeyring({ VENDOR_BID_SEAL_KEY: FIXTURE_MASTER_KEY_V1, VENDOR_BID_SEAL_KEY_VERSION: "2" }, "production");
    expect(() => openBidPayload(sameMasterV2, ctx, sealed())).toThrow(BidSealError);
  });
});

describe("master key loading fails closed outside development and test", () => {
  test("missing VENDOR_BID_SEAL_KEY in production is key_missing", () => {
    try {
      loadBidSealKeyring({}, "production");
      throw new Error("expected a failure");
    } catch (err) {
      expect((err as BidSealError).reason).toBe("key_missing");
    }
  });

  test("a staging or unset NODE_ENV is not development: key_missing as well", () => {
    expect(() => loadBidSealKeyring({}, "staging")).toThrow(BidSealError);
    expect(() => loadBidSealKeyring({}, "")).toThrow(BidSealError);
  });

  test("development and test use the fixed development key only when it is opted in", () => {
    expect(loadBidSealKeyring({ VENDOR_BID_SEAL_ALLOW_DEV_KEY: "1" }, "development").currentVersion).toBe(1);
    expect(loadBidSealKeyring({ VENDOR_BID_SEAL_ALLOW_DEV_KEY: "1" }, "test").masters.get(1)!.length).toBe(32);
  });

  test("NODE_ENV=development or test alone does not enable the development key (key_missing)", () => {
    for (const nodeEnv of ["development", "test"]) {
      for (const source of [{}, { VENDOR_BID_SEAL_ALLOW_DEV_KEY: "0" }, { VENDOR_BID_SEAL_ALLOW_DEV_KEY: "true" }]) {
        expect(() => loadBidSealKeyring(source, nodeEnv)).toThrow(BidSealError);
        try {
          loadBidSealKeyring(source, nodeEnv);
        } catch (err) {
          expect((err as BidSealError).reason).toBe("key_missing");
        }
      }
    }
  });

  test("the opt-in is refused on production-like hosts (dev_key_refused), and a configured key wins over it", () => {
    for (const nodeEnv of ["production", "staging", ""]) {
      try {
        loadBidSealKeyring({ VENDOR_BID_SEAL_ALLOW_DEV_KEY: "1" }, nodeEnv);
        throw new Error("expected a failure");
      } catch (err) {
        expect((err as BidSealError).reason).toBe("dev_key_refused");
      }
    }
    const configured = loadBidSealKeyring({ VENDOR_BID_SEAL_KEY: FIXTURE_MASTER_KEY_V1, VENDOR_BID_SEAL_ALLOW_DEV_KEY: "1" }, "production");
    expect(configured.masters.get(1)!.equals(Buffer.alloc(32, 7))).toBe(true);
  });

  test("the master key is checked against strict base64 before its length (a lenient decoder would accept this one)", () => {
    // 43 valid characters and one "!": Buffer.from(..., "base64") skips the "!" and still yields 32 bytes.
    const lenient = Buffer.alloc(32, 7).toString("base64").slice(0, 43) + "!";
    expect(Buffer.from(lenient, "base64").length).toBe(32);
    expect(() => loadBidSealKeyring({ VENDOR_BID_SEAL_KEY: lenient }, "production")).toThrow(BidSealError);
    try {
      loadBidSealKeyring({ VENDOR_BID_SEAL_KEY: lenient }, "production");
    } catch (err) {
      expect((err as BidSealError).reason).toBe("key_invalid");
    }
    // Unpadded or misplaced padding is refused too; the canonical form still loads.
    for (const bad of [Buffer.alloc(32, 7).toString("base64").replace(/=+$/, ""), "AAAA=AAA", "a b"]) {
      expect(() => loadBidSealKeyring({ VENDOR_BID_SEAL_KEY: bad }, "production")).toThrow(BidSealError);
    }
    expect(loadBidSealKeyring({ VENDOR_BID_SEAL_KEY: FIXTURE_MASTER_KEY_V1 }, "production").currentVersion).toBe(1);
  });

  test("a key that is not 32 bytes, a bad version or a duplicate retired version is key_invalid", () => {
    const invalid: Array<Parameters<typeof loadBidSealKeyring>[0]> = [
      { VENDOR_BID_SEAL_KEY: Buffer.alloc(16).toString("base64") },
      { VENDOR_BID_SEAL_KEY: FIXTURE_MASTER_KEY_V1, VENDOR_BID_SEAL_KEY_VERSION: "0" },
      { VENDOR_BID_SEAL_KEY: FIXTURE_MASTER_KEY_V1, VENDOR_BID_SEAL_KEY_VERSION: "1.5" },
      { VENDOR_BID_SEAL_KEY: FIXTURE_MASTER_KEY_V1, VENDOR_BID_SEAL_RETIRED_KEYS: `1:${FIXTURE_MASTER_KEY_V1}` },
      { VENDOR_BID_SEAL_KEY: FIXTURE_MASTER_KEY_V1, VENDOR_BID_SEAL_RETIRED_KEYS: "no-version-here" },
    ];
    for (const source of invalid) {
      try {
        loadBidSealKeyring(source, "production");
        throw new Error(`expected a failure for ${JSON.stringify(source)}`);
      } catch (err) {
        expect((err as BidSealError).reason).toBe("key_invalid");
      }
    }
  });

  test("the submit route answers 500 and stores nothing when the master key is missing (fail closed)", async () => {
    const repo = new InMemoryVendorBidRepository();
    const admin: Actor = { kind: "human", role: "admin_ph", userId: "user-admin-0001" };
    const issued = await issueInvitation(repo, {
      actor: admin,
      copropertyId: COPROPERTY,
      scopeTitle: "Mantenimiento",
      contactEmail: "contacto@proveedor.test",
      closesAt: new Date("2026-12-31T23:00:00Z"),
      now: new Date("2026-12-10T12:00:00Z"),
    });
    if (!issued.ok) throw new Error(issued.message);
    const deps: VendorPortalDeps = {
      repo,
      consumeQuota: async () => true,
      now: () => new Date("2026-12-10T12:00:00Z"),
      keyring: () => loadBidSealKeyring({}, "production"),
    };
    const res = await handleSubmitVendorBid(
      new Request("http://localhost/v1/public/vendor-bids/submit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": "idem-key-0001",
          "x-vendor-token": issued.value.token,
          "x-real-ip": "203.0.113.7",
        },
        body: JSON.stringify({ amount_minor: CANARY_AMOUNT, document_ref: CANARY_DOCUMENT }),
      }),
      deps,
    );
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).toContain("vendor_bid_seal_unavailable");
    expect(text).not.toContain(String(CANARY_AMOUNT));
    expect(repo.bids.size).toBe(0);
    expect(repo.outbox).toHaveLength(1); // only the issuance event; the failed submit wrote nothing
  });
});

describe("countersignature refuses a payload that does not open", () => {
  const admin: Actor = { kind: "human", role: "admin_ph", userId: "user-admin-0001" };
  const presidente: Actor = { kind: "human", role: "presidente_consejo", userId: "user-pres-0001" };
  const secretario: Actor = { kind: "human", role: "secretario_consejo", userId: "user-sec-0002" };
  const now = new Date("2026-12-10T12:00:00Z");
  // [DECIDIDO-CEO 2026-12-10, revogável] Openings only after closes_at: the window closes at 12:30, the opening is at 13:00.
  const closesAt = new Date("2026-12-10T12:30:00Z");
  const openingTime = new Date("2026-12-10T13:00:00Z");

  async function submittedAndRequested() {
    const repo = new InMemoryVendorBidRepository();
    repo.grantMembership(COPROPERTY, presidente.userId, ["presidente_consejo"]);
    repo.grantMembership(COPROPERTY, secretario.userId, ["secretario_consejo"]);
    const issued = await issueInvitation(repo, {
      actor: admin,
      copropertyId: COPROPERTY,
      scopeTitle: "Mantenimiento",
      contactEmail: "contacto@proveedor.test",
      closesAt,
      now,
    });
    if (!issued.ok) throw new Error(issued.message);
    const keyring = testBidSealKeyring();
    const bid = await submitBid(repo, {
      token: issued.value.token,
      idempotencyKey: "idem-key-0001",
      amountMinor: CANARY_AMOUNT,
      documentRef: CANARY_DOCUMENT,
      now,
      keyring: () => keyring,
    });
    if (!bid.ok) throw new Error(bid.message);
    const requested = await requestBidOpening(repo, {
      actor: presidente,
      copropertyId: COPROPERTY,
      bidId: bid.value.id,
      heldRoles: ["presidente_consejo"],
      idempotencyKey: "open-key-0001",
      now: openingTime,
    });
    if (!requested.ok) throw new Error(requested.message);
    return { repo, bidId: bid.value.id, keyring };
  }

  test("a tampered sealed row aborts the opening with bid_unseal_failed; the bid stays sealed and the approval pending", async () => {
    const { repo, bidId, keyring } = await submittedAndRequested();
    const row = repo.bids.get(bidId)!;
    row.sealedPayloadEnc = flipSegment(row.sealedPayloadEnc, 3);

    const result = await countersignBidOpening(repo, { actor: secretario, copropertyId: COPROPERTY, bidId, now: openingTime, keyring });
    expect(result).toEqual({
      ok: false,
      status: 500,
      error: "bid_unseal_failed",
      message: expect.stringContaining("sigue sellada"),
    });
    expect(repo.bids.get(bidId)!.openedAt).toBeNull();
    expect(repo.approvals.has(bidId)).toBe(true);
    expect(repo.outbox.some((item) => item.topic === "vendor.bid.opened.v1")).toBe(false);
    expect(await listOpenedBids(repo, { actor: admin, copropertyId: COPROPERTY })).toEqual({ ok: true, value: [] });
  });

  test("a ciphertext copied from another bid is refused the same way", async () => {
    const { repo, bidId, keyring } = await submittedAndRequested();
    const row = repo.bids.get(bidId)!;
    row.sealedPayloadEnc = sealBidPayload(keyring, { copropertyId: COPROPERTY, invitationId: row.invitationId, bidId: OTHER_BID }, PAYLOAD).ciphertext;

    const result = await countersignBidOpening(repo, { actor: secretario, copropertyId: COPROPERTY, bidId, now: openingTime, keyring });
    expect(result).toMatchObject({ ok: false, status: 500, error: "bid_unseal_failed" });
    expect(repo.approvals.has(bidId)).toBe(true);
  });

  test("the intact row opens and reveals the values, which the list then serves without a key", async () => {
    const { repo, bidId, keyring } = await submittedAndRequested();
    const opened = await countersignBidOpening(repo, { actor: secretario, copropertyId: COPROPERTY, bidId, now: openingTime, keyring });
    expect(opened).toMatchObject({ ok: true, value: { amountMinor: CANARY_AMOUNT, documentRef: CANARY_DOCUMENT } });
    // Later reads serve the revealed columns: the list takes no keyring at all.
    const listed = await listOpenedBids(repo, { actor: admin, copropertyId: COPROPERTY });
    expect(listed).toMatchObject({ ok: true, value: [{ id: bidId, amountMinor: CANARY_AMOUNT }] });
  });
});

describe("redaction: sealed fields never reach a log", () => {
  test("the amount, reference and ciphertext keys are masked whatever their spelling", () => {
    const logged = redactForLog({
      amount_minor: CANARY_AMOUNT,
      amountMinor: CANARY_AMOUNT,
      document_ref: CANARY_DOCUMENT,
      documentRef: CANARY_DOCUMENT,
      sealed_payload_enc: sealed().ciphertext,
      sealedPayloadEnc: sealed().ciphertext,
    });
    const text = JSON.stringify(logged);
    expect(text).not.toContain(String(CANARY_AMOUNT));
    expect(text).not.toContain(CANARY_DOCUMENT);
    expect(text).not.toContain("v1:");
  });
});

describe("key-check registry: a master is verified against the value registered for its version", () => {
  /** In-memory store with the same contract as the table (a version's check is written once). */
  function memoryStore(initial: Record<number, string> = {}) {
    const rows = new Map<number, string>(Object.entries(initial).map(([k, v]) => [Number(k), v]));
    const store: SealKeyStore = {
      async readCheck(version) {
        return rows.get(version) ?? null;
      },
      async registerCheck(version, check) {
        if (!rows.has(version)) rows.set(version, check);
      },
    };
    return { store, rows };
  }
  const v1 = () => testBidSealKeyring();

  test("the first boot registers the check of each version; a second boot with the same master passes", async () => {
    const { store, rows } = memoryStore();
    await assertSealKeyring(v1(), store);
    expect(rows.get(1)).toBe(keyCheckValue(Buffer.alloc(32, 7), 1));
    expect(rows.get(1)).toMatch(/^[0-9a-f]{32}$/);
    await expect(assertSealKeyring(v1(), store)).resolves.toBeUndefined();
  });

  test("a different master under a registered version fails with key_check_mismatch (caught at boot)", async () => {
    const { store } = memoryStore({ 1: keyCheckValue(Buffer.alloc(32, 7), 1) });
    const wrong = loadBidSealKeyring({ VENDOR_BID_SEAL_KEY: Buffer.alloc(32, 9).toString("base64") }, "production");
    try {
      await assertSealKeyring(wrong, store);
      throw new Error("expected a failure");
    } catch (err) {
      expect((err as BidSealError).reason).toBe("key_check_mismatch");
    }
  });

  test("the check is per version: the same master at another version does not match the registered one", () => {
    expect(keyCheckValue(Buffer.alloc(32, 7), 1)).not.toBe(keyCheckValue(Buffer.alloc(32, 7), 2));
  });

  test("a retired master kept in the keyring still verifies its own version", async () => {
    const { store } = memoryStore({ 1: keyCheckValue(Buffer.alloc(32, 7), 1) });
    const rotated = loadBidSealKeyring(
      {
        VENDOR_BID_SEAL_KEY: Buffer.alloc(32, 9).toString("base64"),
        VENDOR_BID_SEAL_KEY_VERSION: "2",
        VENDOR_BID_SEAL_RETIRED_KEYS: `1:${FIXTURE_MASTER_KEY_V1}`,
      },
      "production",
    );
    await expect(assertSealKeyring(rotated, store)).resolves.toBeUndefined();
  });
});

describe("the seal keyring is loaded only for a usable link (fix 6)", () => {
  const broken = () => {
    throw new BidSealError("key_missing");
  };

  test("an unknown, used or closed link never reaches the keyring: 404, 409 and 410 as before", async () => {
    const repo = new InMemoryVendorBidRepository();
    const issued = await issueInvitation(repo, {
      actor: { kind: "human", role: "admin_ph", userId: "user-admin-0001" },
      copropertyId: COPROPERTY,
      scopeTitle: "Mantenimiento",
      contactEmail: "contacto@proveedor.test",
      closesAt: new Date("2026-12-31T23:00:00Z"),
      now: new Date("2026-12-10T12:00:00Z"),
    });
    if (!issued.ok) throw new Error(issued.message);
    let calls = 0;
    const keyring = () => {
      calls++;
      return broken();
    };
    const post = (token: string) =>
      handleSubmitVendorBid(
        new Request("http://localhost/v1/public/vendor-bids/submit", {
          method: "POST",
          headers: { "content-type": "application/json", "idempotency-key": "idem-key-0001", "x-vendor-token": token, "x-real-ip": "203.0.113.7" },
          body: JSON.stringify({ amount_minor: 1000, document_ref: "COT-1" }),
        }),
        { repo, consumeQuota: async () => true, now: () => new Date("2026-12-10T12:00:00Z"), keyring },
      );

    expect((await post("no-such-token-value")).status).toBe(404);
    expect(calls).toBe(0);

    // Used link: consume it with a working keyring first, then probe it with the broken one.
    const working = { repo, consumeQuota: async () => true, now: () => new Date("2026-12-10T12:00:00Z"), keyring: () => testBidSealKeyring() };
    const first = await handleSubmitVendorBid(
      new Request("http://localhost/v1/public/vendor-bids/submit", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": "idem-key-0002", "x-vendor-token": issued.value.token, "x-real-ip": "203.0.113.7" },
        body: JSON.stringify({ amount_minor: 1000, document_ref: "COT-1" }),
      }),
      working,
    );
    expect(first.status).toBe(201);
    const used = await post(issued.value.token);
    expect(used.status).toBe(409);
    expect(calls).toBe(0);
  });

  test("a live link with a broken seal configuration answers 500 vendor_bid_seal_unavailable and logs the reason", async () => {
    const repo = new InMemoryVendorBidRepository();
    const issued = await issueInvitation(repo, {
      actor: { kind: "human", role: "admin_ph", userId: "user-admin-0001" },
      copropertyId: COPROPERTY,
      scopeTitle: "Mantenimiento",
      contactEmail: "contacto@proveedor.test",
      closesAt: new Date("2026-12-31T23:00:00Z"),
      now: new Date("2026-12-10T12:00:00Z"),
    });
    if (!issued.ok) throw new Error(issued.message);
    const errors: unknown[][] = [];
    const spy = spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      errors.push(args);
    });
    try {
      const res = await handleSubmitVendorBid(
        new Request("http://localhost/v1/public/vendor-bids/submit", {
          method: "POST",
          headers: { "content-type": "application/json", "idempotency-key": "idem-key-0003", "x-vendor-token": issued.value.token, "x-real-ip": "203.0.113.7" },
          body: JSON.stringify({ amount_minor: 1000, document_ref: "COT-1" }),
        }),
        { repo, consumeQuota: async () => true, now: () => new Date("2026-12-10T12:00:00Z"), keyring: () => { throw new BidSealError("key_missing"); } },
      );
      expect(res.status).toBe(500);
      expect(await res.json()).toMatchObject({ error: "vendor_bid_seal_unavailable" });
      expect(errors.map((args) => JSON.parse(String(args[0])))).toMatchObject([
        { level: "error", msg: "vendor_bid_seal_unavailable", reason: "key_missing" },
      ]);
      expect(repo.bids.size).toBe(0);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("unseal failure: structured warning and refusal audit (fix 4)", () => {
  const admin: Actor = { kind: "human", role: "admin_ph", userId: "user-admin-0001" };
  const presidente: Actor = { kind: "human", role: "presidente_consejo", userId: "user-pres-0001" };
  const secretario: Actor = { kind: "human", role: "secretario_consejo", userId: "user-sec-0002" };
  const now = new Date("2026-12-10T12:00:00Z");
  const openingTime = new Date("2026-12-10T13:00:00Z");

  test("a tampered row logs vendor_bid_unseal_failed with reason and bid id, never the payload or ciphertext", async () => {
    const repo = new InMemoryVendorBidRepository();
    repo.grantMembership(COPROPERTY, presidente.userId, ["presidente_consejo"]);
    repo.grantMembership(COPROPERTY, secretario.userId, ["secretario_consejo"]);
    const issued = await issueInvitation(repo, { actor: admin, copropertyId: COPROPERTY, scopeTitle: "M", contactEmail: "contacto@proveedor.test", closesAt: new Date("2026-12-10T12:30:00Z"), now });
    if (!issued.ok) throw new Error(issued.message);
    const keyring = testBidSealKeyring();
    const bid = await submitBid(repo, { token: issued.value.token, idempotencyKey: "idem-key-0004", amountMinor: CANARY_AMOUNT, documentRef: CANARY_DOCUMENT, now, keyring: () => keyring });
    if (!bid.ok) throw new Error(bid.message);
    await requestBidOpening(repo, { actor: presidente, copropertyId: COPROPERTY, bidId: bid.value.id, heldRoles: ["presidente_consejo"], idempotencyKey: "open-key-0004", now: openingTime });
    const row = repo.bids.get(bid.value.id)!;
    const ciphertext = flipSegment(row.sealedPayloadEnc, 3);
    row.sealedPayloadEnc = ciphertext;

    const logged: unknown[][] = [];
    const spy = spyOn(console, "warn").mockImplementation((...args: unknown[]) => {
      logged.push(args);
    });
    try {
      const result = await countersignBidOpening(repo, { actor: secretario, copropertyId: COPROPERTY, bidId: bid.value.id, now: openingTime, keyring });
      expect(result).toMatchObject({ ok: false, status: 500, error: "bid_unseal_failed" });
    } finally {
      spy.mockRestore();
    }

    expect(logged.map((args) => JSON.parse(String(args[0])))).toMatchObject([
      { level: "warn", msg: "vendor_bid_unseal_failed", reason: "integrity_failed", bidId: bid.value.id },
    ]);
    const text = JSON.stringify(logged);
    expect(text).not.toContain(ciphertext);
    expect(text).not.toContain(String(CANARY_AMOUNT));
    expect(text).not.toContain(CANARY_DOCUMENT);
    // The refusal is audited, and the approval stays pending.
    // The refusal row names the reason and both openers (CISO P2b); no amount, reference or commitment.
    expect(repo.auditTrail.filter((item) => item.action === "vendor.bid.unseal_failed")).toEqual([
      {
        action: "vendor.bid.unseal_failed",
        userId: secretario.userId,
        copropertyId: COPROPERTY,
        countryCode: "CO",
        details: {
          bid_id: bid.value.id,
          reason: "unseal_failed",
          opener_user_id_a: presidente.userId,
          opener_role_a: "presidente_consejo",
          opener_user_id_b: secretario.userId,
          opener_role_b: "secretario_consejo",
        },
      },
    ]);
    expect(repo.approvals.has(bid.value.id)).toBe(true);
  });
});
