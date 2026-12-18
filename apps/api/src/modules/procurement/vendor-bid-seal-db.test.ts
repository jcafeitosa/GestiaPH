// M43 sealed bid payload against Postgres (migration 0092, CISO M3 §2). Runs only when TEST_DATABASE_URL is set.
// Covers what the pure tests cannot: the stored row holds no clear amount or reference, the countersignature opens the
// sealed row through its own transaction, a ciphertext changed or moved in the table is refused and leaves the bid
// sealed, key rotation opens rows sealed under an older version, the boot keyring check registers a new version as
// the gestiaph_api login, and the canary values never reach event_store, access_audit_log or the logs.
import { beforeAll, describe, expect, spyOn, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import {
  accessAuditLog,
  bidOpeningApprovals,
  bidOpenings,
  eventStore,
  memberships,
  vendorBidSealKeys,
  vendorBids,
  vendorInvitations,
} from "../../db/schema.ts";
import { violatedConstraint } from "../../db/pg-errors.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { RLS_APP_ROLE, withUserContext } from "../../tenant/rls.ts";
import { redactForLog } from "../../observability/redact.ts";
import { DrizzleVendorBidRepository, readSealedRow, withoutQueryParams } from "./vendor-bid-drizzle-repository.ts";
import { assertSealKeyring, drizzleSealKeyStore } from "./vendor-bid-seal-keys.ts";
import type { Actor } from "./vendor-bid-use-cases.ts";
import {
  countersignBidOpening,
  issueInvitation,
  listOpenedBids,
  requestBidOpening,
  submitBid,
} from "./vendor-bid-use-cases.ts";
import { keyCheckValue, loadBidSealKeyring, sealBidPayload, type BidSealKeyring } from "./vendor-bid-seal.ts";
import { computeBidCommitment } from "./vendor-bid-commitment.ts";
import { FIXTURE_MASTER_KEY_V1, testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
/** gestiaph_api login for the boot child test below (scripts/test-db.sh sets TEST_API_DATABASE_URL; CI also sets APP_DATABASE_URL). */
const apiDatabaseUrl = process.env.TEST_API_DATABASE_URL ?? process.env.APP_DATABASE_URL;
const now = new Date();
const closesAt = new Date(now.getTime() + 7 * 86_400_000);
/** bid id -> invitation id, filled by issueAndSubmit (the bid is hidden from the owner's reads before closes_at). */
const invitationOfBid = new Map<string, string>();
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

  /**
   * The boot transaction of assertVendorSealKeyring on this suite's owner connection: one transaction under
   * gestiaph_app. The gestiaph_api child test below exercises assertVendorSealKeyring itself.
   */
  async function assertSealKeyringAtBoot(keyring: BidSealKeyring) {
    await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
      await assertSealKeyring(keyring, drizzleSealKeyStore(tx));
    });
  }

  beforeAll(async () => {
    for (const id of [admin, presidente, secretario]) {
      await db.insert(user).values({ id, name: id, email: `${id}@test.local`, createdAt: now, updatedAt: now }).onConflictDoNothing();
    }
    await ownerInsertManagementCompanies({ id: mcId, legalName: "Seal test" });
    await ownerInsertCopropertiesLinked({ id: coA, managementCompanyId: mcId, displayName: "Seal A", countryCode: "CO" });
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
    invitationOfBid.set(bid.value.id, issued.value.id);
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
    // The sealed row is hidden until closes_at (vendor_bids_hidden_until_opened), so the invitation is taken from the fixture
    // that submitted the bid, not read back from vendor_bids.
    const invitationId = invitationOfBid.get(bidId);
    if (!invitationId) throw new Error("closeWindowOf: bid was not issued by issueAndSubmit");
    await ownerTx(coA, (tx) =>
      tx
        .update(vendorInvitations)
        .set({ closesAt: new Date(now.getTime() - 86_400_000) })
        .where(sql`${vendorInvitations.id} = ${invitationId}`),
    );
  }

  async function countersignAs(bidId: string, keyring: BidSealKeyring = KEYRING) {
    return countersignBidOpening(repo, { actor: secretarioActor, copropertyId: coA, bidId, now, keyring });
  }

  /** Owner read of the sealed row BEFORE the opening, as the countersigner (the approval row is the proof), then reads. */
  async function sealedRowOf(bidId: string) {
    return ownerTx(coA, async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${secretario}, true)`);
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
      await tx.execute(sql`select set_config('app.user_id', ${secretario}, true)`);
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
      await tx.execute(sql`select set_config('app.user_id', ${secretario}, true)`);
      await tx.update(vendorBids).set({ sealedPayloadEnc: tampered }).where(eq(vendorBids.id, bidId));
    });

    expect(await countersignAs(bidId)).toMatchObject({ ok: false, status: 500, error: "bid_unseal_failed" });
    expect(await pendingApprovals(bidId)).toHaveLength(1);

    // Repaired row (the original ciphertext): the same approval now completes the opening.
    await ownerTx(coA, async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${secretario}, true)`);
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
        .execute(sql`select vendor_open_bid_countersigned(${"not-a-uuid"}::uuid, ${bidId}::uuid, ${secretario}::text,
          'secretario_consejo'::text, ${CANARY_AMOUNT}::bigint, 'COP'::char(3), ${CANARY_DOCUMENT}::text, ${"0".repeat(64)}::text)`)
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

  test("the sealed read needs the countersigner's pending approval: refused without it, and returns no stored commitment", async () => {
    const { bidId, invitationId } = await issueAndSubmit();
    const withoutApproval = await withUserContext(secretario, async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coA}, true)`);
      // A savepoint: the refusal aborts only the savepoint, so the outer transaction still commits.
      return tx.transaction((sub) => readSealedRow(sub, coA, bidId)).then(
        () => "read",
        (err) => violatedConstraint(err),
      );
    });
    expect(withoutApproval).toBe("vendor_read_sealed_bid.not_requested");

    await requestAs(bidId);
    // CISO item 1: the database refuses the read before closes_at, so the window is closed for this positive read.
    await closeWindowOf(bidId);
    const sealed = await withUserContext(secretario, async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coA}, true)`);
      return readSealedRow(tx, coA, bidId);
    });
    expect(sealed).toMatchObject({ id: bidId, copropertyId: coA, invitationId, keyVersion: 1 });
    expect(sealed!.closesAt).toBeInstanceOf(Date);
    expect(Object.keys(sealed!).sort()).toEqual(["closesAt", "copropertyId", "id", "invitationId", "keyVersion", "sealedPayloadEnc"]);
  });

  test("CISO item 1: before closes_at the sealed read raises vendor_read_sealed_bid.before_close; the countersign path answers 409 opening_before_close and writes nothing", async () => {
    const { bidId } = await issueAndSubmit();
    await requestAs(bidId);
    const read = await withUserContext(secretario, async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coA}, true)`);
      return tx.transaction((sub) => readSealedRow(sub, coA, bidId)).then(
        () => "read",
        (err) => violatedConstraint(err),
      );
    });
    expect(read).toBe("vendor_read_sealed_bid.before_close");

    expect(await countersignAs(bidId)).toMatchObject({ ok: false, status: 409, error: "opening_before_close" });
    const openings = await ownerTx(coA, (tx) => tx.select({ id: bidOpenings.id }).from(bidOpenings).where(eq(bidOpenings.bidId, bidId)));
    expect(openings).toHaveLength(0);
    expect(await pendingApprovals(bidId)).toHaveLength(1);
  });

  test("a foreign-tenant bid id reads nothing: the coproperty policy and the approval proof both refuse it", async () => {
    const coB = randomUUID();
    await ownerInsertCopropertiesLinked({ id: coB, managementCompanyId: mcId, displayName: "Seal B", countryCode: "CO" });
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
    await requestAs(ownBid);
    await closeWindowOf(ownBid); // the own bid is readable only after closes_at (CISO item 1)
    // Count first, the refused read last: a refused statement aborts the transaction.
    const foreignView = await withUserContext(secretario, async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coA}, true)`);
      const rows = await tx.execute(sql`select count(*)::int as n from vendor_bids where id = ${foreign.value.id}`);
      const refused = await tx.transaction((sub) => readSealedRow(sub, coA, foreign.value.id)).then(
        () => "read",
        (err) => violatedConstraint(err),
      );
      return { rows: (rows as Array<{ n: number }>)[0]!.n, refused };
    });
    expect(foreignView).toEqual({ rows: 0, refused: "vendor_read_sealed_bid.not_requested" });
    const own = await withUserContext(secretario, async (tx) => {
      await tx.execute(sql`select set_config('app.coproperty_id', ${coA}, true)`);
      return Boolean(await readSealedRow(tx, coA, ownBid));
    });
    expect(own).toBe(true);
  });

  test("a refused countersignature leaves no readable bid behind, keeps the bid sealed, and writes the refusal audit row", async () => {
    const { invitationId, bidId } = await issueAndSubmit();
    await requestAs(bidId);
    await closeWindowOf(bidId);
    const moved = sealBidPayload(KEYRING, { copropertyId: coA, invitationId, bidId: randomUUID() }, { amount_minor: CANARY_AMOUNT, currency: "COP", document_ref: CANARY_DOCUMENT });
    await ownerTx(coA, async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${secretario}, true)`);
      await tx.update(vendorBids).set({ sealedPayloadEnc: moved.ciphertext }).where(eq(vendorBids.id, bidId));
    });

    expect(await countersignAs(bidId)).toMatchObject({ ok: false, status: 500, error: "bid_unseal_failed" });
    // Outside the countersignature's transaction there is no proof: the bid is not readable by any session in this one.
    const outside = await db.execute(sql`select count(*)::int as n from vendor_bids where id = ${bidId}`);
    expect((outside as Array<{ n: number }>)[0]!.n).toBe(0);
    expect(await pendingApprovals(bidId)).toHaveLength(1);

    const audit = await ownerTx(coA, (tx) =>
      tx.select().from(accessAuditLog).where(and(eq(accessAuditLog.copropertyId, coA), eq(accessAuditLog.action, "vendor.bid.unseal_failed"))),
    );
    expect(audit.some((row) => row.userId === secretario)).toBe(true);
  });

  test("the key-check registry accepts the configured master and refuses a different one for a registered version", async () => {
    await expect(assertSealKeyringAtBoot(testBidSealKeyring())).resolves.toBeUndefined();
    const wrong = loadBidSealKeyring({ VENDOR_BID_SEAL_KEY: Buffer.alloc(32, 9).toString("base64") }, "production");
    await expect(assertSealKeyringAtBoot(wrong)).rejects.toMatchObject({ reason: "key_check_mismatch" });
  });

  // Boot as gestiaph_api (#617): the API login holds no direct grant on vendor_bid_seal_keys (migration 0092 grants
  // gestiaph_app only), so assertVendorSealKeyring can register a new version only if its transaction switches to
  // gestiaph_app. Child process on the production roles, like tenant/dev-session-memberships.test.ts; skipped when
  // no API-login URL is set, so plain bun test stays clean. The child imports the module dynamically: its
  // gestiaph_api DATABASE_URL must be in place before db/client loads, which a static import here cannot do.
  test.skipIf(!apiDatabaseUrl)("boot check registers a new key version as gestiaph_api (child process)", async () => {
    const bootVersion = 99;
    const sealKeysModule = resolve(import.meta.dir, "vendor-bid-seal-keys.ts");
    const script = `
const { assertVendorSealKeyring } = await import(${JSON.stringify(sealKeysModule)});
await assertVendorSealKeyring();
console.log(JSON.stringify({ ok: true }));
`;
    const proc = Bun.spawn([process.execPath, "--no-env-file", "-e", script], {
      cwd: resolve(import.meta.dir, "../../.."),
      env: {
        PATH: process.env.PATH ?? "",
        HOME: process.env.HOME ?? "",
        APP_ENV: "development",
        NODE_ENV: "development",
        DATABASE_URL: apiDatabaseUrl as string,
        VENDOR_BID_SEAL_KEY: FIXTURE_MASTER_KEY_V1,
        VENDOR_BID_SEAL_KEY_VERSION: String(bootVersion),
      },
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    if (code !== 0) throw new Error(`seal-keyring child exited ${code}: ${stderr.slice(-2000)}`);
    expect(JSON.parse(stdout.trim().split("\n").at(-1) ?? "") as { ok: boolean }).toEqual({ ok: true });
    // The registration committed: the owner connection reads back the check of the version only the child could write.
    const [row] = await db
      .select({ keyCheck: vendorBidSealKeys.keyCheck })
      .from(vendorBidSealKeys)
      .where(eq(vendorBidSealKeys.keyVersion, bootVersion))
      .limit(1);
    expect(row?.keyCheck).toBe(keyCheckValue(Buffer.from(FIXTURE_MASTER_KEY_V1, "base64"), bootVersion));
  });

  /** Owner write of the sealed payload under the countersignature scope (the path an out-of-band writer would take). */
  async function overwriteRow(bidId: string, values: { sealedPayloadEnc?: string; bidCommitment?: string }) {
    await ownerTx(coA, async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${secretario}, true)`);
      await tx.update(vendorBids).set(values).where(eq(vendorBids.id, bidId));
    });
  }

  test("commitment (P1a): the stored HMAC matches the submitted values; the opening writes one audit row naming both openers", async () => {
    const { bidId } = await issueAndSubmit();
    await requestAs(bidId);
    // The row is visible to the countersigner only after closes_at (vendor_bids_hidden_until_opened), so the window closes first.
    await closeWindowOf(bidId);
    const row = await sealedRowOf(bidId);
    expect(row!.bidCommitment).toMatch(/^[0-9a-f]{64}$/);
    expect(row!.bidCommitment).toBe(
      computeBidCommitment(KEYRING, { copropertyId: coA, bidId, keyVersion: 1 }, { amount_minor: CANARY_AMOUNT, currency: "COP", document_ref: CANARY_DOCUMENT }),
    );
    expect(row!.bidCommitment).not.toContain(CANARY_DOCUMENT);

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
