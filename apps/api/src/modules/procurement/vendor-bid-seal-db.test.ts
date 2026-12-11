// M43 sealed bid payload against Postgres (migration 0085, CISO M3 §2). Runs only when TEST_DATABASE_URL is set.
// Covers what the pure tests cannot: the stored row holds no clear amount or reference, the countersignature opens the
// sealed row through its own transaction, a ciphertext changed or moved in the table is refused and leaves the bid
// sealed, key rotation opens rows sealed under an older version, and the canary values never reach event_store,
// access_audit_log or the logs.
import { beforeAll, describe, expect, spyOn, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import {
  accessAuditLog,
  bidOpeningApprovals,
  bidOpenings,
  eventStore,
  memberships,
  vendorBids,
  vendorInvitations,
} from "../../db/schema.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { withUserContext } from "../../tenant/rls.ts";
import { redactForLog } from "../../observability/redact.ts";
import { DrizzleVendorBidRepository, COUNTERSIGN_BID_SETTING, readSealedRow, withoutQueryParams } from "./vendor-bid-drizzle-repository.ts";
import { assertSealKeyring, drizzleSealKeyStore } from "./vendor-bid-seal-keys.ts";
import type { Actor } from "./vendor-bid-use-cases.ts";
import {
  countersignBidOpening,
  issueInvitation,
  listOpenedBids,
  requestBidOpening,
  submitBid,
} from "./vendor-bid-use-cases.ts";
import { loadBidSealKeyring, sealBidPayload, type BidSealKeyring } from "./vendor-bid-seal.ts";
import { computeBidCommitment } from "./vendor-bid-commitment.ts";
import { FIXTURE_MASTER_KEY_V1, testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const now = new Date();
const closesAt = new Date(now.getTime() + 7 * 86_400_000);
/** Recognizable canary values. They must never appear in the sealed row, the events, the audit rows or the logs. */
const CANARY_AMOUNT = 912_345_678_901;
const CANARY_DOCUMENT = "CANARY-DOC-7f3a9c2e";
const CANARY_AMOUNT_TEXT = String(CANARY_AMOUNT);
/** JSON for scanning rows that may hold bigint columns. */
const serialize = (value: unknown) => JSON.stringify(value, (_key, item) => (typeof item === "bigint" ? item.toString() : item));

describe.skipIf(!enabled)("M43 sealed bids (Postgres)", () => {
  const repo = new DrizzleVendorBidRepository();
  const KEYRING = testBidSealKeyring();
  const mcId = randomUUID();
  const coA = randomUUID();
  const admin = `seal-admin-${randomUUID()}`;
  const presidente = `seal-pres-${randomUUID()}`;
  const secretario = `seal-sec-${randomUUID()}`;
  const adminActor: Actor = { kind: "human", role: "admin_ph", userId: admin };
  const presidenteActor: Actor = { kind: "human", role: "presidente_consejo", userId: presidente };
  const secretarioActor: Actor = { kind: "human", role: "secretario_consejo", userId: secretario };

  beforeAll(async () => {
    for (const id of [admin, presidente, secretario]) {
      await db.insert(user).values({ id, name: id, email: `${id}@test.local`, createdAt: now, updatedAt: now }).onConflictDoNothing();
    }
    await ownerInsertManagementCompanies({ id: mcId, legalName: "Seal test" });
    await ownerInsertCoproperties({ id: coA, managementCompanyId: mcId, displayName: "Seal A", countryCode: "CO" });
    await ownerTx(coA, (tx) =>
      tx
        .insert(memberships)
        .values([
          { userId: admin, copropertyId: coA, managementCompanyId: mcId, roles: ["admin_ph"] },
          { userId: presidente, copropertyId: coA, managementCompanyId: mcId, roles: ["presidente_consejo"] },
          { userId: secretario, copropertyId: coA, managementCompanyId: mcId, roles: ["secretario_consejo"] },
        ])
        .onConflictDoNothing(),
    );
  });

  async function issueAndSubmit(keyring: BidSealKeyring = KEYRING) {
    const issued = await issueInvitation(repo, {
      actor: adminActor,
      copropertyId: coA,
      scopeTitle: "Mantenimiento de ascensores",
      contactEmail: "contacto@proveedor.test",
      closesAt,
      now,
    });
    if (!issued.ok) throw new Error(issued.message);
    const bid = await submitBid(repo, {
      token: issued.value.token,
      idempotencyKey: `seal-key-${randomUUID()}`,
      amountMinor: CANARY_AMOUNT,
      documentRef: CANARY_DOCUMENT,
      now,
      keyring: () => keyring,
    });
    if (!bid.ok) throw new Error(bid.message);
    return { invitationId: issued.value.id, bidId: bid.value.id };
  }

  async function requestAs(bidId: string) {
    const requested = await requestBidOpening(repo, {
      actor: presidenteActor,
      copropertyId: coA,
      bidId,
      heldRoles: ["presidente_consejo"],
      idempotencyKey: `open-${randomUUID()}`,
      now,
    });
    if (!requested.ok) throw new Error(requested.message);
  }

  /**
   * Fixture: moves the bid's invitation closes_at into the past, so its envelope may open (CEO decision: only after
   * closes_at). Owner write; the app role cannot update closes_at.
   */
  async function closeWindowOf(bidId: string) {
    await ownerTx(coA, async (tx) => {
      // The sealed row is hidden until opened: read its invitation under the same one-bid GUC the countersignature uses.
      await tx.execute(sql`select set_config(${COUNTERSIGN_BID_SETTING}, ${bidId}, true)`);
      await tx
        .update(vendorInvitations)
        .set({ closesAt: new Date(now.getTime() - 86_400_000) })
        .where(sql`${vendorInvitations.id} = (select invitation_id from vendor_bids where id = ${bidId})`);
    });
  }

  async function countersignAs(bidId: string, keyring: BidSealKeyring = KEYRING) {
    return countersignBidOpening(repo, { actor: secretarioActor, copropertyId: coA, bidId, now, keyring });
  }

  /** Owner read of the sealed row BEFORE the opening: sets the one-bid GUC the countersignature uses, then reads. */
  async function sealedRowOf(bidId: string) {
    return ownerTx(coA, async (tx) => {
      await tx.execute(sql`select set_config(${COUNTERSIGN_BID_SETTING}, ${bidId}, true)`);
      const rows = await tx.select().from(vendorBids).where(eq(vendorBids.id, bidId));
      return rows[0];
    });
  }

  /** Owner read of the raw row (after opening the policy shows it). Only used to inspect what the database holds. */
  async function rawBidRow(bidId: string) {
    const rows = await ownerTx(coA, (tx) => tx.select().from(vendorBids).where(eq(vendorBids.id, bidId)));
    return rows[0];
  }

  async function pendingApprovals(bidId: string) {
    return ownerTx(coA, (tx) => tx.select({ id: bidOpeningApprovals.id }).from(bidOpeningApprovals).where(eq(bidOpeningApprovals.bidId, bidId)));
  }

  test("the table has no clear amount, currency or reference column, and the row holds only the sealed payload and version", async () => {
    const columns = await db.execute(sql`
      select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'vendor_bids'`);
    const names = (columns as Array<{ column_name: string }>).map((row) => row.column_name);
    expect(names).toEqual(expect.arrayContaining(["sealed_payload_enc", "key_version"]));
    for (const gone of ["amount_minor", "currency", "document_ref", "sealed_payload_ref"]) {
      expect(names).not.toContain(gone);
    }

    const { bidId } = await issueAndSubmit();
    await requestAs(bidId);
    await closeWindowOf(bidId);
    const opened = await countersignAs(bidId);
    expect(opened.ok).toBe(true);

    const row = await rawBidRow(bidId);
    expect(row).toBeDefined();
    const text = JSON.stringify(row);
    expect(text).not.toContain(CANARY_AMOUNT_TEXT);
    expect(text).not.toContain(CANARY_DOCUMENT);
    expect(row!.sealedPayloadEnc.startsWith("v1:")).toBe(true);
    expect(row!.keyVersion).toBe(1);
  });

  test("submit, request and countersign round trip: the opened view and the list carry the revealed values", async () => {
    const { bidId } = await issueAndSubmit();
    await requestAs(bidId);
    await closeWindowOf(bidId);
    const opened = await countersignAs(bidId);
    expect(opened).toMatchObject({
      ok: true,
      value: { id: bidId, amountMinor: CANARY_AMOUNT, currency: "COP", documentRef: CANARY_DOCUMENT },
    });

    // Later reads do not need the key: the list takes no keyring and serves the revealed columns.
    const listed = await listOpenedBids(repo, { actor: adminActor, copropertyId: coA });
    expect(listed).toMatchObject({ ok: true });
    expect(listed.ok && listed.value.find((item) => item.id === bidId)).toMatchObject({
      amountMinor: CANARY_AMOUNT,
      documentRef: CANARY_DOCUMENT,
    });
  });

  test("a ciphertext moved from another bid is refused at countersignature; the bid stays sealed and the approval pending", async () => {
    const first = await issueAndSubmit();
    const second = await issueAndSubmit();
    await requestAs(first.bidId);
    await closeWindowOf(first.bidId);

    // Someone with write access to the table swaps in a ciphertext sealed for the second bid's identity. The owner
    // write uses the countersignature scope, so the row is reachable to the policy the same way the app's path is.
    const moved = sealBidPayload(
      KEYRING,
      { copropertyId: coA, invitationId: first.invitationId, bidId: second.bidId },
      { amount_minor: CANARY_AMOUNT, currency: "COP", document_ref: CANARY_DOCUMENT },
    );
    await ownerTx(coA, async (tx) => {
      await tx.execute(sql`select set_config(${COUNTERSIGN_BID_SETTING}, ${first.bidId}, true)`);
      await tx.update(vendorBids).set({ sealedPayloadEnc: moved.ciphertext }).where(eq(vendorBids.id, first.bidId));
    });

    const result = await countersignAs(first.bidId);
    expect(result).toMatchObject({ ok: false, status: 500, error: "bid_unseal_failed" });
    expect(await pendingApprovals(first.bidId)).toHaveLength(1);
    const listed = await listOpenedBids(repo, { actor: adminActor, copropertyId: coA });
    expect(listed.ok && listed.value.some((item) => item.id === first.bidId)).toBe(false);
  });

  test("a single flipped byte in the stored ciphertext is refused the same way, and the opening can be retried after repair", async () => {
    const { invitationId, bidId } = await issueAndSubmit();
    await requestAs(bidId);
    await closeWindowOf(bidId);

    const sealed = sealBidPayload(
      KEYRING,
      { copropertyId: coA, invitationId, bidId },
      { amount_minor: CANARY_AMOUNT, currency: "COP", document_ref: CANARY_DOCUMENT },
    );
    const parts = sealed.ciphertext.split(":");
    const body = Buffer.from(parts[3]!, "base64");
    body[0]! ^= 0x01;
    parts[3] = body.toString("base64");
    const tampered = parts.join(":");
    await ownerTx(coA, async (tx) => {
      await tx.execute(sql`select set_config(${COUNTERSIGN_BID_SETTING}, ${bidId}, true)`);
      await tx.update(vendorBids).set({ sealedPayloadEnc: tampered }).where(eq(vendorBids.id, bidId));
    });

    expect(await countersignAs(bidId)).toMatchObject({ ok: false, status: 500, error: "bid_unseal_failed" });
    expect(await pendingApprovals(bidId)).toHaveLength(1);

    // Repaired row (the original ciphertext): the same approval now completes the opening.
    await ownerTx(coA, async (tx) => {
      await tx.execute(sql`select set_config(${COUNTERSIGN_BID_SETTING}, ${bidId}, true)`);
      await tx.update(vendorBids).set({ sealedPayloadEnc: sealed.ciphertext }).where(eq(vendorBids.id, bidId));
    });
    expect(await countersignAs(bidId)).toMatchObject({ ok: true, value: { amountMinor: CANARY_AMOUNT } });
  });

  test("key rotation: a row sealed under version 1 opens after the keyring moves to version 2, and keeps its version", async () => {
    const { bidId } = await issueAndSubmit(testBidSealKeyring());
    await requestAs(bidId);
    await closeWindowOf(bidId);
    const rotated = loadBidSealKeyring(
      {
        VENDOR_BID_SEAL_KEY: Buffer.alloc(32, 9).toString("base64"),
        VENDOR_BID_SEAL_KEY_VERSION: "2",
        VENDOR_BID_SEAL_RETIRED_KEYS: `1:${FIXTURE_MASTER_KEY_V1}`,
      },
      "production",
    );
    expect(await countersignAs(bidId, rotated)).toMatchObject({ ok: true, value: { amountMinor: CANARY_AMOUNT } });
    expect((await rawBidRow(bidId))!.keyVersion).toBe(1);
  });

  test("canary: the amount and the reference never reach event_store, access_audit_log or the logs", async () => {
    const logged: string[] = [];
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((level) =>
      spyOn(console, level).mockImplementation((...args: unknown[]) => {
        logged.push(args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg) ?? String(arg))).join(" "));
      }),
    );
    try {
      const { bidId } = await issueAndSubmit();
      await requestAs(bidId);
      await closeWindowOf(bidId);
      expect((await countersignAs(bidId)).ok).toBe(true);
    } finally {
      for (const spy of spies) spy.mockRestore();
    }

    const events = await ownerTx(coA, (tx) => tx.select().from(eventStore).where(eq(eventStore.copropertyId, coA)));
    const audit = await ownerTx(coA, (tx) => tx.select().from(accessAuditLog).where(eq(accessAuditLog.copropertyId, coA)));
    // The check is not vacuous: the bid events and audit rows of this flow are there.
    expect(events.some((row) => serialize(row).includes("vendor.bid.opened.v1"))).toBe(true);
    expect(audit.some((row) => row.action === "vendor.bid.open")).toBe(true);

    const haystacks = {
      event_store: serialize(events),
      access_audit_log: serialize(audit),
      logs: logged.join("\n"),
    };
    for (const [where, text] of Object.entries(haystacks)) {
      expect({ where, leaked: text.includes(CANARY_AMOUNT_TEXT) }).toEqual({ where, leaked: false });
      expect({ where, leaked: text.includes(CANARY_DOCUMENT) }).toEqual({ where, leaked: false });
    }
  });

  test("canary, failure paths (CISO P2): a refused opening and a driver error from the opening statement log no amount and no reference", async () => {
    const logged: string[] = [];
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((level) =>
      spyOn(console, level).mockImplementation((...args: unknown[]) => {
        logged.push(args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg) ?? String(arg))).join(" "));
      }),
    );
    let refused: { ok: boolean } | undefined;
    let driverError: unknown;
    try {
      // The window is still open: the countersignature is refused before the payload is opened, and the refusal is audited.
      const { bidId } = await issueAndSubmit();
      await requestAs(bidId);
      refused = await countersignAs(bidId);
      // The same failure a database refusal would produce: the opening statement fails with the canary in its parameters.
      // The global error handler logs redactForLog(error) of the error the repository rethrows, so this is what it logs.
      driverError = await db
        .execute(sql`select vendor_open_bid(${"not-a-uuid"}::uuid, ${bidId}::uuid, 'presidente_consejo'::text, ${presidente}::text,
          'secretario_consejo'::text, ${secretario}::text, ${CANARY_AMOUNT}::bigint, 'COP'::char(3), ${CANARY_DOCUMENT}::text, ${"0".repeat(64)}::text)`)
        .then(
          () => undefined,
          (err: unknown) => err,
        );
      console.error("[api] POST failed:", redactForLog(withoutQueryParams(driverError)));
    } finally {
      for (const spy of spies) spy.mockRestore();
    }

    // The checks are not vacuous: the raw driver error does carry the canary (the reason for the rethrow), and the
    // refusal really happened and was audited.
    expect(refused?.ok).toBe(false);
    expect(String((driverError as Error).message)).toContain(CANARY_DOCUMENT);
    expect(logged.length).toBeGreaterThan(0);
    const audit = await ownerTx(coA, (tx) => tx.select().from(accessAuditLog).where(eq(accessAuditLog.copropertyId, coA)));
    expect(audit.some((row) => row.action === "vendor.bid.open_refused")).toBe(true);

    const text = logged.join("\n");
    expect(text).not.toContain(CANARY_AMOUNT_TEXT);
    expect(text).not.toContain(CANARY_DOCUMENT);
  });

  test("the countersignature's sealed read clears its GUC in the same transaction (the bid is readable only for that read)", async () => {
    const { bidId } = await issueAndSubmit();
    const seen = await withUserContext(secretario, async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coA}, true)`);
      const sealed = await readSealedRow(tx, coA, bidId);
      const after = await tx.execute(sql`select coalesce(current_setting(${COUNTERSIGN_BID_SETTING}, true), '') as v`);
      return { found: Boolean(sealed), after: (after as Array<{ v: string }>)[0]!.v };
    });
    expect(seen).toEqual({ found: true, after: "" });
  });

  test("a foreign-tenant bid id in the GUC reads nothing: the coproperty policy still applies", async () => {
    const coB = randomUUID();
    await ownerInsertCoproperties({ id: coB, managementCompanyId: mcId, displayName: "Seal B", countryCode: "CO" });
    const issuedB = await issueInvitation(repo, {
      actor: { kind: "human", role: "admin_ph", userId: admin },
      copropertyId: coB,
      scopeTitle: "Otra copropiedad",
      contactEmail: "contacto@otro.test",
      closesAt,
      now,
    });
    if (!issuedB.ok) throw new Error(issuedB.message);
    const foreign = await submitBid(repo, {
      token: issuedB.value.token,
      idempotencyKey: `foreign-${randomUUID()}`,
      amountMinor: CANARY_AMOUNT,
      documentRef: CANARY_DOCUMENT,
      now,
      keyring: () => KEYRING,
    });
    if (!foreign.ok) throw new Error(foreign.message);

    const { bidId: ownBid } = await issueAndSubmit();
    const result = await withUserContext(secretario, async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coA}, true)`);
      // The GUC names a bid of coproperty B while the session is scoped to A: zero rows, whatever the GUC says.
      await tx.execute(sql`select set_config(${COUNTERSIGN_BID_SETTING}, ${foreign.value.id}, true)`);
      const rows = await tx.execute(sql`select count(*)::int as n from vendor_bids where id = ${foreign.value.id}`);
      const viaRead = await readSealedRow(tx, coA, foreign.value.id);
      const own = await readSealedRow(tx, coA, ownBid);
      return { rows: (rows as Array<{ n: number }>)[0]!.n, viaRead: viaRead ?? null, own: Boolean(own) };
    });
    expect(result).toEqual({ rows: 0, viaRead: null, own: true });
  });

  test("a refused countersignature leaves no GUC behind, keeps the bid sealed, and writes the refusal audit row", async () => {
    const { invitationId, bidId } = await issueAndSubmit();
    await requestAs(bidId);
    await closeWindowOf(bidId);
    const moved = sealBidPayload(KEYRING, { copropertyId: coA, invitationId, bidId: randomUUID() }, { amount_minor: CANARY_AMOUNT, currency: "COP", document_ref: CANARY_DOCUMENT });
    await ownerTx(coA, async (tx) => {
      await tx.execute(sql`select set_config(${COUNTERSIGN_BID_SETTING}, ${bidId}, true)`);
      await tx.update(vendorBids).set({ sealedPayloadEnc: moved.ciphertext }).where(eq(vendorBids.id, bidId));
    });

    expect(await countersignAs(bidId)).toMatchObject({ ok: false, status: 500, error: "bid_unseal_failed" });
    // Outside any transaction the GUC is gone: nothing leaked to the pooled connection.
    const leftover = await db.execute(sql`select coalesce(current_setting(${COUNTERSIGN_BID_SETTING}, true), '') as v`);
    expect((leftover as Array<{ v: string }>)[0]!.v).toBe("");
    expect(await pendingApprovals(bidId)).toHaveLength(1);

    const audit = await ownerTx(coA, (tx) =>
      tx.select().from(accessAuditLog).where(and(eq(accessAuditLog.copropertyId, coA), eq(accessAuditLog.action, "vendor.bid.unseal_failed"))),
    );
    expect(audit.some((row) => row.userId === secretario)).toBe(true);
  });

  test("the key-check registry accepts the configured master and refuses a different one for a registered version", async () => {
    await expect(assertSealKeyring(testBidSealKeyring(), drizzleSealKeyStore)).resolves.toBeUndefined();
    const wrong = loadBidSealKeyring({ VENDOR_BID_SEAL_KEY: Buffer.alloc(32, 9).toString("base64") }, "production");
    await expect(assertSealKeyring(wrong, drizzleSealKeyStore)).rejects.toMatchObject({ reason: "key_check_mismatch" });
  });

  /** Owner write of the sealed payload under the countersignature scope (the path an out-of-band writer would take). */
  async function overwriteRow(bidId: string, values: { sealedPayloadEnc?: string; bidCommitment?: string }) {
    await ownerTx(coA, async (tx) => {
      await tx.execute(sql`select set_config(${COUNTERSIGN_BID_SETTING}, ${bidId}, true)`);
      await tx.update(vendorBids).set(values).where(eq(vendorBids.id, bidId));
    });
  }

  test("commitment (P1a): the stored HMAC matches the submitted values; the opening writes one audit row naming both openers", async () => {
    const { bidId } = await issueAndSubmit();
    const row = await sealedRowOf(bidId);
    expect(row!.bidCommitment).toMatch(/^[0-9a-f]{64}$/);
    expect(row!.bidCommitment).toBe(
      computeBidCommitment(KEYRING, { copropertyId: coA, bidId, keyVersion: 1 }, { amount_minor: CANARY_AMOUNT, currency: "COP", document_ref: CANARY_DOCUMENT }),
    );
    expect(row!.bidCommitment).not.toContain(CANARY_DOCUMENT);

    await requestAs(bidId);
    await closeWindowOf(bidId);
    expect(await countersignAs(bidId)).toMatchObject({ ok: true, value: { amountMinor: CANARY_AMOUNT } });

    const audits = await ownerTx(coA, (tx) =>
      tx
        .select({ userId: accessAuditLog.userId, details: accessAuditLog.details })
        .from(accessAuditLog)
        .where(and(eq(accessAuditLog.copropertyId, coA), eq(accessAuditLog.action, "vendor.bid.open"), sql`${accessAuditLog.details}->>'bid_id' = ${bidId}`)),
    );
    expect(audits).toHaveLength(1);
    expect(audits[0]!.userId).toBe(secretario);
    expect(audits[0]!.details).toEqual({
      bid_id: bidId,
      opener_user_id_a: presidente,
      opener_role_a: "presidente_consejo",
      opener_user_id_b: secretario,
      opener_role_b: "secretario_consejo",
    });
    expect(serialize(audits)).not.toContain(CANARY_DOCUMENT);
  });

  test.each([
    ["amount", { amount_minor: CANARY_AMOUNT + 1, currency: "COP", document_ref: CANARY_DOCUMENT }],
    ["currency", { amount_minor: CANARY_AMOUNT, currency: "USD", document_ref: CANARY_DOCUMENT }],
    ["document_ref", { amount_minor: CANARY_AMOUNT, currency: "COP", document_ref: "CANARY-DOC-CHANGED" }],
  ] as const)(
    "commitment (P1a): a %s changed after submit, re-sealed under the right key, is refused by the commitment; the bid stays sealed and the approval pending",
    async (_field, changed) => {
      const { invitationId, bidId } = await issueAndSubmit();
      await requestAs(bidId);
      await closeWindowOf(bidId);
      // A writer with the key rewrites the payload with the changed value: the AEAD tag is valid, only the commitment differs.
      const resealed = sealBidPayload(KEYRING, { copropertyId: coA, invitationId, bidId }, changed);
      await overwriteRow(bidId, { sealedPayloadEnc: resealed.ciphertext });

      expect(await countersignAs(bidId)).toMatchObject({ ok: false, status: 409, error: "bid_commitment_mismatch" });
      expect(await pendingApprovals(bidId)).toHaveLength(1);
      const [opening] = await ownerTx(coA, (tx) => tx.select({ id: bidOpenings.id }).from(bidOpenings).where(eq(bidOpenings.bidId, bidId)));
      expect(opening).toBeUndefined();
      const listed = await listOpenedBids(repo, { actor: adminActor, copropertyId: coA });
      expect(listed.ok && listed.value.some((item) => item.id === bidId)).toBe(false);

      // The refusal is audited with its reason and both openers.
      const refusals = await ownerTx(coA, (tx) =>
        tx
          .select({ action: accessAuditLog.action, details: accessAuditLog.details })
          .from(accessAuditLog)
          .where(and(eq(accessAuditLog.copropertyId, coA), eq(accessAuditLog.action, "vendor.bid.open_refused"), sql`${accessAuditLog.details}->>'bid_id' = ${bidId}`)),
      );
      expect(refusals).toHaveLength(1);
      expect(refusals[0]!.details).toMatchObject({
        reason: "commitment_mismatch",
        opener_user_id_a: presidente,
        opener_role_a: "presidente_consejo",
        opener_user_id_b: secretario,
        opener_role_b: "secretario_consejo",
      });
      expect(serialize(refusals)).not.toContain(CANARY_DOCUMENT);
    },
  );

  test("commitment (P1a): a stored commitment changed by a writer is refused, and the repaired row opens with the same approval", async () => {
    const { bidId } = await issueAndSubmit();
    await requestAs(bidId);
    await closeWindowOf(bidId);
    const original = (await sealedRowOf(bidId))!.bidCommitment;
    await overwriteRow(bidId, { bidCommitment: "0".repeat(64) });

    expect(await countersignAs(bidId)).toMatchObject({ ok: false, status: 409, error: "bid_commitment_mismatch" });
    expect(await pendingApprovals(bidId)).toHaveLength(1);

    await overwriteRow(bidId, { bidCommitment: original });
    expect(await countersignAs(bidId)).toMatchObject({ ok: true, value: { amountMinor: CANARY_AMOUNT } });
  });
});
