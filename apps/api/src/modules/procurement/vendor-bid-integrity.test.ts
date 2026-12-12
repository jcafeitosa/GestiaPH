// M43 integrity audit (CEO condition 2): verifyOpenedBids recomputes the commitment of each opening with the app's key over
// the stored values and compares it with bid_openings.commitment. A tampered stored value must produce one
// vendor.bid.commitment_divergence audit row naming the bid, and a warning that carries no values. Runs only when
// TEST_DATABASE_URL is set (Postgres 16, migration 0092). The owner writes the tamper: gestiaph_app has no UPDATE on bid_openings.
import { beforeAll, describe, expect, spyOn, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import {
  accessAuditLog,
  bidOpeningApprovals,
  bidOpenings,
  memberships,
  vendorBidIntegrityAlerts,
  vendorBids,
  vendorInvitations,
} from "../../db/schema.ts";
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { computeBidCommitment } from "./vendor-bid-commitment.ts";
import { COMMITMENT_DIVERGENCE_ACTION, INTEGRITY_AUDIT_USER, verifyCoproperty } from "./vendor-bid-integrity.ts";
import { enumerateCoPropertiesWithOpenings, runVendorBidIntegrityJob, type IntegrityAlert } from "./vendor-bid-integrity-job.ts";
import { hashInvitationToken } from "./vendor-bid-domain.ts";
import { sealBidPayload } from "./vendor-bid-seal.ts";
import { testBidSealKeyring } from "./vendor-bid-seal-fixture.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const DAY = 86_400_000;

describe.skipIf(!enabled)("M43 integrity audit of the opened bids (CEO condition 2, Postgres)", () => {
  const keyring = testBidSealKeyring();
  const mcId = randomUUID();
  const co = randomUUID();
  const admin = `integ-admin-${randomUUID()}`;
  const pres = `integ-pres-${randomUUID()}`;
  const sec = `integ-sec-${randomUUID()}`;

  beforeAll(async () => {
    const now = new Date();
    for (const id of [admin, pres, sec]) {
      await db.insert(user).values({ id, name: id, email: `${id}@test.local`, createdAt: now, updatedAt: now }).onConflictDoNothing();
    }
    await ownerInsertManagementCompanies({ id: mcId, legalName: "vendor-bid-integrity test" });
    await ownerInsertCopropertiesLinked([{ id: co, managementCompanyId: mcId, displayName: "Integrity", countryCode: "CO" }]);
    await ownerTx(co, (tx) =>
      tx
        .insert(memberships)
        .values([
          { userId: admin, copropertyId: co, managementCompanyId: mcId, roles: ["admin_ph"] },
          { userId: pres, copropertyId: co, managementCompanyId: mcId, roles: ["presidente_consejo"] },
          { userId: sec, copropertyId: co, managementCompanyId: mcId, roles: ["secretario_consejo"] },
        ])
        .onConflictDoNothing(),
    );
  });

  /**
   * An opening made the way the product makes it: a sealed bid with its commitment, a pending approval by the presidente,
   * and the countersignature of the secretario through vendor_open_bid_countersigned, as the app role.
   */
  async function openedBid(amountMinor: number, documentRef: string): Promise<string> {
    const invitationId = randomUUID();
    const bidId = randomUUID();
    const payload = { amount_minor: amountMinor, currency: "COP", document_ref: documentRef };
    const sealed = sealBidPayload(keyring, { copropertyId: co, invitationId, bidId }, payload);
    const bidCommitment = computeBidCommitment(keyring, { copropertyId: co, bidId, keyVersion: sealed.keyVersion }, payload);
    await ownerTx(co, (tx) =>
      tx.insert(vendorInvitations).values({
        id: invitationId,
        copropertyId: co,
        tokenHash: hashInvitationToken(`integ-token-${invitationId}`),
        scopeTitle: "Integridad",
        closesAt: new Date(Date.now() - DAY),
        expiresAt: new Date(Date.now() + 30 * DAY),
        createdBy: admin,
        countryCode: "CO",
      }),
    );
    await ownerTx(co, (tx) =>
      tx.insert(vendorBids).values({
        id: bidId,
        copropertyId: co,
        invitationId,
        sealedPayloadEnc: sealed.ciphertext,
        keyVersion: sealed.keyVersion,
        bidCommitment,
        idempotencyKey: `integ-idem-${bidId}`,
        countryCode: "CO",
      }),
    );
    await ownerTx(co, (tx) =>
      tx.insert(bidOpeningApprovals).values({
        copropertyId: co,
        bidId,
        openerUserId: pres,
        openerRole: "presidente_consejo",
        idempotencyKey: `integ-req-${bidId}`,
        expiresAt: new Date(Date.now() + DAY),
      }),
    );
    await withTenantContext({ userId: sec, copropertyId: co, managementCompanyId: mcId }, (tx) =>
      tx.execute(sql`select vendor_open_bid_countersigned(
        ${co}::uuid, ${bidId}::uuid, ${sec}::text, ${"secretario_consejo"}::text,
        ${amountMinor}::bigint, ${"COP"}::char(3), ${documentRef}::text, ${bidCommitment}::text
      )`),
    );
    return bidId;
  }

  async function divergenceRowsFor(bidId: string) {
    const rows = await ownerTx(co, (tx) =>
      tx
        .select({ userId: accessAuditLog.userId, details: accessAuditLog.details })
        .from(accessAuditLog)
        .where(and(eq(accessAuditLog.copropertyId, co), eq(accessAuditLog.action, COMMITMENT_DIVERGENCE_ACTION))),
    );
    return rows.filter((row) => (row.details as { bid_id?: string } | null)?.bid_id === bidId);
  }

  test("an intact opening is not reported: no divergence, and no audit row for it", async () => {
    const bidId = await openedBid(120_000_000, "COT-INTACT");
    const result = await verifyCoproperty(co, keyring);
    expect(result.checked).toBeGreaterThanOrEqual(1);
    expect(result.divergent).not.toContain(bidId);
    expect(await divergenceRowsFor(bidId)).toHaveLength(0);
  });

  test("a tampered amount in bid_openings is detected: one divergence row naming the bid, and a warning with no values", async () => {
    const bidId = await openedBid(250_000_000, "COT-TAMPER");
    // The owner changes the stored amount after the opening. The app role has no UPDATE on bid_openings, so this is the case
    // the integrity audit exists for (a restore, a manual correction or a compromised owner connection).
    await ownerTx(co, (tx) => tx.update(bidOpenings).set({ amountMinor: 250_000_001 }).where(eq(bidOpenings.bidId, bidId)));

    const warn = spyOn(console, "warn").mockImplementation(() => {});
    let result: Awaited<ReturnType<typeof verifyCoproperty>> | undefined;
    let warnings: unknown[][];
    try {
      result = await verifyCoproperty(co, keyring);
    } finally {
      warnings = warn.mock.calls.map((args) => [...args]);
      warn.mockRestore();
    }

    expect(result.divergent).toContain(bidId);
    const rows = await divergenceRowsFor(bidId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.userId).toBe(INTEGRITY_AUDIT_USER);
    // The audit row names the bid only. The amount, the reference and the commitment never reach the trail or the warning.
    expect(JSON.stringify(rows[0]!.details)).not.toMatch(/250000001|250000000|COT-TAMPER|[0-9a-f]{64}/);
    const divergenceWarnings = warnings!.filter((args) => JSON.parse(String(args[0])).msg === "vendor_bid_commitment_divergence");
    expect(divergenceWarnings).toHaveLength(1);
    expect(JSON.stringify(divergenceWarnings)).not.toMatch(/250000001|250000000|COT-TAMPER|[0-9a-f]{64}/);
  });

  test("a tampered document reference is detected the same way: the commitment covers document_ref", async () => {
    const bidId = await openedBid(80_000_000, "COT-REF-OK");
    await ownerTx(co, (tx) => tx.update(bidOpenings).set({ documentRef: "COT-REF-CHANGED" }).where(eq(bidOpenings.bidId, bidId)));
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    try {
      const result = await verifyCoproperty(co, keyring);
      expect(result.divergent).toContain(bidId);
    } finally {
      warn.mockRestore();
    }
    expect(await divergenceRowsFor(bidId)).toHaveLength(1);
  });

  test("CEO condition B: the daily job enumerates the coproperties with openings through the function and alerts on a tampered one", async () => {
    const bidId = await openedBid(330_000_000, "COT-DAILY");
    await ownerTx(co, (tx) => tx.update(bidOpenings).set({ amountMinor: 330_000_001 }).where(eq(bidOpenings.bidId, bidId)));

    expect(await enumerateCoPropertiesWithOpenings()).toContain(co);

    const alerts: IntegrityAlert[] = [];
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    try {
      await runVendorBidIntegrityJob({
        keyring,
        alert: async (alert) => {
          alerts.push(alert);
        },
      });
    } finally {
      warn.mockRestore();
    }
    expect(alerts).toContainEqual({ job: "vendor-bid-integrity", coproperty_id: co, divergent: expect.any(Number) });
    expect(alerts.find((alert) => alert.coproperty_id === co)!.divergent).toBeGreaterThanOrEqual(1);
    expect(await divergenceRowsFor(bidId)).toHaveLength(1);
  });

  test("CEO condition B: enumeration is not an RLS bypass: the owner sees no opening without the function, and the app role cannot call it", async () => {
    await openedBid(410_000_000, "COT-ENUM");
    // The owner outside any coproperty scope sees no opening: the tenant policy matches nothing.
    const plain = await db.transaction(async (tx) => {
      const rows = (await tx.execute(sql`select count(*)::int as n from bid_openings`)) as unknown as Array<{ n: number }>;
      return rows[0]!.n;
    });
    expect(plain).toBe(0);

    // The app role cannot run the enumeration function at all.
    const denied = await withTenantContext({ userId: sec, copropertyId: co, managementCompanyId: mcId }, (tx) =>
      tx.execute(sql`select vendor_bid_integrity_coproperties()`),
    ).then(
      () => "callable",
      (err) => String(err instanceof Error ? err.message : err) + " " + String((err as { cause?: { message?: string } }).cause?.message ?? ""),
    );
    expect(denied).toMatch(/permission denied/i);
  });

  test("CISO review 3: the app role cannot read the index table, and the index holds ids only", async () => {
    await openedBid(415_000_000, "COT-INDEX");
    const denied = await withTenantContext({ userId: sec, copropertyId: co, managementCompanyId: mcId }, (tx) =>
      tx.execute(sql`select count(*) from bid_opening_index`),
    ).then(
      () => "readable",
      (err) => String(err instanceof Error ? err.message : err) + " " + String((err as { cause?: { message?: string } }).cause?.message ?? ""),
    );
    expect(denied).toMatch(/permission denied/i);

    // Ids and a timestamp only: no amount, reference, commitment or role column exists to leak.
    const columns = (await db.execute(sql`
      select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'bid_opening_index' order by column_name`)) as unknown as Array<{ column_name: string }>;
    expect(columns.map((c) => c.column_name)).toEqual(["coproperty_id", "created_at", "id"]);

    // The index is maintained by the trigger: the coproperty of the opening is indexed.
    const indexed = await db.execute(sql`select 1 from bid_opening_index where coproperty_id = ${co}::uuid`);
    expect(indexed.length).toBeGreaterThan(0);
  });

  test("CISO review 2: the daily job persists one alert row per divergent bid, ids only", async () => {
    const bidId = await openedBid(505_000_000, "COT-PERSIST");
    await ownerTx(co, (tx) => tx.update(bidOpenings).set({ amountMinor: 505_000_001 }).where(eq(bidOpenings.bidId, bidId)));

    const warn = spyOn(console, "warn").mockImplementation(() => {});
    try {
      await runVendorBidIntegrityJob({ keyring, alert: async () => {} });
    } finally {
      warn.mockRestore();
    }

    const rows = await ownerTx(co, (tx) =>
      tx.select().from(vendorBidIntegrityAlerts).where(eq(vendorBidIntegrityAlerts.bidId, bidId)),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.job).toBe("vendor-bid-integrity");
    expect(rows[0]!.copropertyId).toBe(co);
    // The persisted row carries no value: no amount, reference or commitment column exists on the table.
    expect(Object.keys(rows[0]!).sort()).toEqual(["bidId", "copropertyId", "createdAt", "id", "job"]);

    // The app role has no grant on the alert table.
    const appDenied = await withTenantContext({ userId: sec, copropertyId: co, managementCompanyId: mcId }, (tx) =>
      tx.execute(sql`select count(*) from vendor_bid_integrity_alerts`),
    ).then(
      () => "readable",
      (err) => String(err instanceof Error ? err.message : err) + " " + String((err as { cause?: { message?: string } }).cause?.message ?? ""),
    );
    expect(appDenied).toMatch(/permission denied/i);
  });
});
