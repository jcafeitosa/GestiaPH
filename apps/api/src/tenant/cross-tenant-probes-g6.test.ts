// G-TENANT criterion 5, group g6: A→B probe for the M70 event credentials table (migration 0086, PR #284):
// wifi_event_credential. The harness (cross-tenant-probe.ts) seeds one row per coproperty through the owner, then runs
// read, INSERT, UPDATE and DELETE checks as tenant A against B's row.
// booker_user_id references "user" (ON DELETE RESTRICT), so each coproperty gets its own user row first.
// Needs TEST_DATABASE_URL. Fixture ids carry the prefix `cross-g6-` so cleanup removes only this file's rows.
import { describe } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { user, wifiEventCredential } from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID } from "./dev-store.ts";
import { DB_TESTS, defineProbeSuite, findParent, parentOf, setParent, type Probe } from "./cross-tenant-probe.ts";

const DEV_MC = DEV_MANAGEMENT_COMPANY_ID;

const PROBES: Probe[] = [
  {
    table: "wifi_event_credential",
    parents: async (tx, co, scope) => {
      const userId = `cross-g6-${randomUUID()}`;
      setParent(scope, "user", co, userId);
      await tx.insert(user).values({
        id: userId,
        name: "cross",
        email: `${userId}@test.local`,
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    },
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      const now = Date.now();
      await tx.insert(wifiEventCredential).values({
        id,
        copropertyId: co,
        reservationId: randomUUID(),
        bookerUserId: parentOf(ctx.scope, "user", co),
        sourceEventId: randomUUID(),
        username: `cross-g6-${randomUUID().slice(0, 8)}`,
        passwordHash: `cross-g6-hash-${randomUUID()}`,
        passwordEnc: `cross-g6-enc-${randomUUID()}`,
        maxGuests: 4,
        validFrom: new Date(now),
        validUntil: new Date(now + 86_400_000),
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`status = 'revoked'`,
    cleanup: async (tx, co, scope) => {
      await tx.execute(sql`delete from wifi_event_credential where username like 'cross-g6-%'`);
      const userId = findParent(scope, "user", co);
      if (userId) await tx.execute(sql`delete from "user" where id = ${userId}`);
    },
  },
];

describe.skipIf(!DB_TESTS)("G-TENANT 5 (g6): tenant A never reads, writes or moves tenant B's rows", () => {
  defineProbeSuite(PROBES, { tables: ["wifi_event_credential"] });
});

export { PROBES };
