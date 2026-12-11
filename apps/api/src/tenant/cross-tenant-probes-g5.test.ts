// G-TENANT criterion 5, group g5: A→B probes for the M17 polls tables (migration 0053): poll, poll_option, poll_vote,
// poll_ballot. Each child table seeds its own poll as a parent, so the FK (coproperty_id, poll_id) stays inside one
// coproperty. Fixture titles and labels carry the prefix `cross-g5-` so cleanup removes only this file's rows.
// Needs TEST_DATABASE_URL.
import { describe } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { poll, pollBallot, pollOption, pollVote } from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID } from "./dev-store.ts";
import { DB_TESTS, defineProbeSuite, parentOf, setParent, type Probe } from "./cross-tenant-probe.ts";

const DEV_MC = DEV_MANAGEMENT_COMPANY_ID;

/** Inserts a poll for one coproperty and records its id as the "poll" parent. */
async function seedPoll(tx: Parameters<Probe["parents"]>[0], co: string, scope: Parameters<Probe["parents"]>[2]) {
  const id = randomUUID();
  await tx.insert(poll).values({
    id,
    copropertyId: co,
    title: "cross-g5 poll",
    kind: "votacion_simple",
    status: "published",
    opensAt: new Date(Date.now() - 3600_000),
    closesAt: new Date(Date.now() + 3600_000),
    disclaimerKey: "cross-g5",
    createdBy: "cross-g5-author",
  });
  setParent(scope, "poll", co, id);
}

const PROBES: Probe[] = [
  {
    table: "poll",
    parents: async () => {},
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co) => {
      const id = randomUUID();
      await tx.insert(poll).values({
        id,
        copropertyId: co,
        title: "cross-g5 poll",
        kind: "votacion_simple",
        status: "published",
        opensAt: new Date(Date.now() - 3600_000),
        closesAt: new Date(Date.now() + 3600_000),
        disclaimerKey: "cross-g5",
        createdBy: "cross-g5-author",
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`title = 'pwned'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from poll where title = 'cross-g5 poll'`);
    },
  },
  {
    table: "poll_option",
    parents: async (tx, co, scope) => seedPoll(tx, co, scope),
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(pollOption).values({
        id,
        copropertyId: co,
        pollId: parentOf(ctx.scope, "poll", co),
        label: "cross-g5 option",
        position: 0,
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`label = 'pwned'`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from poll_option where label = 'cross-g5 option'`);
    },
  },
  {
    table: "poll_vote",
    parents: async (tx, co, scope) => seedPoll(tx, co, scope),
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(pollVote).values({
        id,
        copropertyId: co,
        pollId: parentOf(ctx.scope, "poll", co),
        unitId: randomUUID(),
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`voter_person_id = null`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from poll_vote where unit_id in (select unit_id from poll_vote where poll_id in (select id from poll where title = 'cross-g5 poll'))`);
    },
  },
  {
    table: "poll_ballot",
    parents: async (tx, co, scope) => seedPoll(tx, co, scope),
    seedManagementCompany: () => DEV_MC,
    insert: async (tx, co, ctx) => {
      const id = randomUUID();
      await tx.insert(pollBallot).values({
        id,
        copropertyId: co,
        pollId: parentOf(ctx.scope, "poll", co),
        optionIds: [randomUUID()],
      });
      return sql`id = ${id}::uuid`;
    },
    mutate: sql`receipt_id = null`,
    cleanup: async (tx) => {
      await tx.execute(sql`delete from poll_ballot where poll_id in (select id from poll where title = 'cross-g5 poll')`);
    },
  },
];

describe.skipIf(!DB_TESTS)("G-TENANT 5 (g5): tenant A never reads, writes or moves tenant B's poll rows", () => {
  defineProbeSuite(PROBES, { tables: ["poll", "poll_option", "poll_vote", "poll_ballot"] });
});

export { PROBES };
