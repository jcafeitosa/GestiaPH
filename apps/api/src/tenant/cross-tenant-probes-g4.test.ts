// G-TENANT criterion 5, group g4: A→B probes for the M69 intranet tables: intranet_post, intranet_post_audit (0083),
// intranet_event and intranet_event_rsvp (0098). The harness (cross-tenant-probe.ts) seeds one row per coproperty through the owner, then runs
// read, INSERT, UPDATE and DELETE checks as tenant A against B's row.
// Needs TEST_DATABASE_URL. Fixture ids carry the prefix `cross-g4-` so cleanup removes only this file's rows.
import { describe } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { intranetEvent, intranetEventRsvp, intranetPost, intranetPostAudit } from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID } from "./dev-store.ts";
import { DB_TESTS, defineProbeSuite, type Probe } from "./cross-tenant-probe.ts";

const DEV_MC = DEV_MANAGEMENT_COMPANY_ID;


const PROBES: Probe[] = [
  {
    table: "intranet_event",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const id = randomUUID();
      await tx.insert(intranetEvent).values({
        id,
        copropertyId: co,
        title: `cross-g4-${id.slice(0, 8)}`,
        audience: "all",
        status: "scheduled",
        startsAt: new Date(Date.now() + 86_400_000),
        endsAt: new Date(Date.now() + 90_000_000),
        createdByUserId: "cross-g4-author",
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`title = 'pwned'`,
    cleanup: async (tx) => {
      // The RSVP probe's parent events share this author; its RSVP rows must go first (FK restrict).
      await tx.execute(sql`delete from intranet_event_rsvp where user_id = 'cross-g4-user'`);
      await tx.execute(sql`delete from intranet_event where created_by_user_id = 'cross-g4-author'`);
    },
  },
  {
    table: "intranet_event_rsvp",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const eventId = randomUUID();
      await tx.insert(intranetEvent).values({
        id: eventId,
        copropertyId: co,
        title: `cross-g4-${eventId.slice(0, 8)}`,
        audience: "all",
        status: "scheduled",
        startsAt: new Date(Date.now() + 86_400_000),
        endsAt: new Date(Date.now() + 90_000_000),
        createdByUserId: "cross-g4-author",
      });
      const id = randomUUID();
      await tx.insert(intranetEventRsvp).values({ id, copropertyId: co, eventId, userId: "cross-g4-user", response: "going" });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`response = 'not_going'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from intranet_event_rsvp where user_id = 'cross-g4-user'`);
      await tx.execute(sql`delete from intranet_event where created_by_user_id = 'cross-g4-author'`);
    },
  },
  {
    table: "intranet_post",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const id = randomUUID();
      await tx.insert(intranetPost).values({
        id,
        copropertyId: co,
        kind: "notice",
        title: `cross-g4-${id.slice(0, 8)}`,
        body: "cross-g4 body",
        audience: "all",
        status: "draft",
        authorUserId: "cross-g4-author",
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`title = 'pwned'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from intranet_post where title like 'cross-g4-%'`);
    },
  },
  {
    table: "intranet_post_audit",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const id = randomUUID();
      await tx.insert(intranetPostAudit).values({
        id,
        copropertyId: co,
        postId: randomUUID(),
        action: "create",
        actorUserId: "cross-g4-actor",
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`action = 'archive'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from intranet_post_audit where actor_user_id = 'cross-g4-actor'`);
    },
  },
];

describe.skipIf(!DB_TESTS)("G-TENANT 5 (g4): tenant A never reads, writes or moves tenant B's rows", () => {
  defineProbeSuite(PROBES, { tables: ["intranet_post", "intranet_post_audit", "intranet_event", "intranet_event_rsvp"] });
});

export { PROBES };
