// Zero-touch pairing for edge appliances (ADR-031, M71 §1.2 and P2 slice 2). Three steps:
//   1. announce: the appliance, with no tenant yet, registers a one-time code and keeps a poll token (global table).
//   2. claim: an admin_ph or porteria user types the code in the platform; inside a tenant transaction it creates the
//      edge_device for that coproperty and binds the announcement to it.
//   3. status: the appliance polls with its poll token and learns the device and coproperty ids once claimed.
// Only hashes are stored. Credential delivery (mTLS certificate, MQTT credentials) is the next slice.
import { createHash, randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "../db/client.ts";
import { isUniqueViolation } from "../db/pg-errors.ts";
import { edgeAnnounces, edgeDevices } from "../db/schema.ts";
import { RLS_APP_ROLE, withTenantContext, type DbTx } from "../tenant/rls.ts";
import type { TenantContext } from "../tenant/types.ts";
import { checkPairing, generatePairingCode, hashPairingCode } from "./enrollment.ts";

export class EdgePairingInvalidError extends Error {
  constructor() {
    super("pairing code is invalid, expired or already used");
  }
}

export class EdgeDeviceNameTakenError extends Error {
  constructor() {
    super("edge device name already exists in this coproperty");
  }
}

export type AnnounceResult = { code: string; pollToken: string; expiresAt: Date };

export function hashPollToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Pre-tenant statements (announce, status) run as the RLS role with no tenant scope. The edge_announce policy
 * (migration 0129) admits only the row whose code/poll-token hash the transaction presents, so nothing is listed.
 * SET LOCAL ROLE is the same mechanism the tenant wrappers use; the appliance has no tenant to enter.
 */
function withPairingRole<T>(fn: (tx: DbTx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE ${sql.identifier(RLS_APP_ROLE)}`);
    return fn(tx);
  });
}

/** Step 1. The code is generated here and shown on the appliance; only its hash is stored. */
export async function announceDevice(deviceKey: string, now = new Date()): Promise<AnnounceResult> {
  const pollToken = randomBytes(32).toString("base64url");
  // A collision on the 32^8 code space is astronomically unlikely. ON CONFLICT DO NOTHING keeps the surrounding
  // request transaction usable (a thrown unique violation would abort it) and turns a collision into a retry.
  return withPairingRole(async (tx) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const pairing = generatePairingCode(now);
      // INSERT ... RETURNING also needs the SELECT policy: the transaction presents the code hash it is creating.
      await tx.execute(sql`select set_config('app.edge_announce_code_hash', ${pairing.hash}, true)`);
      const inserted = await tx
        .insert(edgeAnnounces)
        .values({
          deviceKey,
          codeHash: pairing.hash,
          pollTokenHash: hashPollToken(pollToken),
          expiresAt: pairing.expiresAt,
        })
        .onConflictDoNothing({ target: edgeAnnounces.codeHash })
        .returning({ id: edgeAnnounces.id });
      if (inserted.length > 0) return { code: pairing.code, pollToken, expiresAt: pairing.expiresAt };
    }
    throw new Error("could not allocate a unique pairing code");
  });
}

export type ClaimedDevice = { id: string; name: string; status: string; createdAt: string };

/** Step 2. Runs inside the caller's tenant: the new device belongs to ctx.copropertyId, never to a client value. */
export function claimPairing(
  ctx: TenantContext,
  input: { code: string; name: string },
  now = new Date(),
): Promise<ClaimedDevice> {
  return withTenantContext(ctx, async (tx) => {
    const codeHash = hashPairingCode(input.code);
    // Capability for the claim lookup: the policy admits the row with this code hash and nothing else.
    await tx.execute(sql`select set_config('app.edge_announce_code_hash', ${codeHash}, true)`);
    const [row] = await tx.select().from(edgeAnnounces).where(eq(edgeAnnounces.codeHash, codeHash)).for("update");
    // One error for unknown, expired and reused codes: the response must not tell which codes exist.
    if (!row) throw new EdgePairingInvalidError();
    const check = checkPairing(input.code, { codeHash: row.codeHash, expiresAt: row.expiresAt, pairedAt: row.claimedAt }, now);
    if (!check.ok) throw new EdgePairingInvalidError();

    let inserted: (typeof edgeDevices.$inferSelect)[];
    try {
      inserted = await tx
        .insert(edgeDevices)
        .values({ copropertyId: ctx.copropertyId, name: input.name, status: "pending" })
        .returning();
    } catch (err) {
      if (isUniqueViolation(err)) throw new EdgeDeviceNameTakenError();
      throw err;
    }
    const device = inserted[0];
    if (!device) throw new Error("edge device insert returned no row");

    await tx
      .update(edgeAnnounces)
      .set({ claimedAt: now, boundCopropertyId: ctx.copropertyId, deviceId: device.id })
      .where(eq(edgeAnnounces.id, row.id));

    return { id: device.id, name: device.name, status: device.status, createdAt: device.createdAt.toISOString() };
  });
}

export type AnnounceStatus =
  | { status: "waiting"; expiresAt: string }
  | { status: "expired" }
  | { status: "claimed"; deviceId: string; copropertyId: string };

/** Step 3. The poll token is the appliance's secret. An unknown token looks the same as an expired one. */
export async function announceStatus(pollToken: string, now = new Date()): Promise<AnnounceStatus> {
  const tokenHash = hashPollToken(pollToken);
  return withPairingRole(async (tx) => {
    // Capability for the status lookup: the policy admits the row with this poll token hash and nothing else.
    await tx.execute(sql`select set_config('app.edge_announce_poll_token_hash', ${tokenHash}, true)`);
    const [row] = await tx
      .select()
      .from(edgeAnnounces)
      .where(eq(edgeAnnounces.pollTokenHash, tokenHash))
      .limit(1);
    if (!row) return { status: "expired" };
    if (row.claimedAt && row.deviceId && row.boundCopropertyId) {
      return { status: "claimed", deviceId: row.deviceId, copropertyId: row.boundCopropertyId };
    }
    if (now.getTime() > row.expiresAt.getTime()) return { status: "expired" };
    return { status: "waiting", expiresAt: row.expiresAt.toISOString() };
  });
}
