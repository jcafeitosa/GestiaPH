// M17 over HTTP (createApp, dev auth headers), same pattern as operations/handlers.test.ts.
// Role gates run before any query, so the 403 matrix needs no database. The rest needs TEST_DATABASE_URL.
// Spec M17 §10: T-1 (double vote), T-2 (late vote), T-3 (change refused), T-4 (anonymous results), T-7 (disclaimer), T-8 (tenant).
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { user } from "../../db/auth-schema.ts";
import { db } from "../../db/client.ts";
import { persons, unitMemberships, units } from "../../db/schema.ts";
import { unlinkResidentFixture } from "../operations/resident-fixture.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_EPSILON,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  DEV_USER_IOTA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { POLL_DISCLAIMER_ES_CO } from "./poll-rules.ts";

const app = createApp();
const FAKE_ID = "11111111-2222-4333-8444-555555555555";

function call(method: string, path: string, userId: string, body?: unknown, copropertyId = DEV_COPROPERTY_A) {
  const headers: Record<string, string> = { "x-coproperty-id": copropertyId, "x-dev-user-id": userId };
  if (body !== undefined) headers["content-type"] = "application/json";
  return app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

const iso = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString();
const openWindow = () => ({ opensAt: iso(-60_000), closesAt: iso(3_600_000) });
const pollBody = (over: Record<string, unknown> = {}) => ({
  title: "Piscina",
  kind: "votacion_simple",
  options: ["Sí", "No"],
  ...openWindow(),
  ...over,
});

describe("M17 HTTP: roles outside the spec §3 allow-list get 403 forbidden_role (no database)", () => {
  const blocked: Array<[string, string]> = [
    ["porteria", DEV_USER_DELTA],
    ["revisor_fiscal", DEV_USER_EPSILON],
    ["director", DEV_USER_ETA],
    ["staff", DEV_USER_THETA],
    ["accountant", DEV_USER_IOTA],
  ];
  const routes: Array<[string, string, unknown?]> = [
    ["GET", "/v1/polls"],
    ["POST", "/v1/polls", pollBody()],
    ["GET", `/v1/polls/${FAKE_ID}`],
    ["POST", `/v1/polls/${FAKE_ID}/publish`],
    ["POST", `/v1/polls/${FAKE_ID}/close`],
    ["POST", `/v1/polls/${FAKE_ID}/votes`, { optionIds: [FAKE_ID] }],
    ["GET", `/v1/polls/${FAKE_ID}/results`],
    ["GET", `/v1/polls/${FAKE_ID}/export`],
  ];
  for (const [role, uid] of blocked) {
    for (const [method, path, body] of routes) {
      test(`${role} gets 403 on ${method} ${path.replace(FAKE_ID, ":id")}`, async () => {
        const res = await call(method, path, uid, body);
        expect(res.status).toBe(403);
        expect(await res.json()).toMatchObject({ error: "forbidden_role" });
      });
    }
  }

  const residentBlocked: Array<[string, string, unknown?]> = [
    ["POST", "/v1/polls", pollBody()],
    ["POST", `/v1/polls/${FAKE_ID}/publish`],
    ["POST", `/v1/polls/${FAKE_ID}/close`],
    ["GET", `/v1/polls/${FAKE_ID}/results`],
    ["GET", `/v1/polls/${FAKE_ID}/export`],
  ];
  for (const [method, path, body] of residentBlocked) {
    test(`residente gets 403 on ${method} ${path.replace(FAKE_ID, ":id")}`, async () => {
      const res = await call(method, path, DEV_USER_ZETA, body);
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_role" });
    });
  }

  test("presidente_consejo may create and publish but not close or export (spec M17 §6: close and export are admin only)", async () => {
    const close = await call("POST", `/v1/polls/${FAKE_ID}/close`, DEV_USER_GAMMA);
    expect(close.status).toBe(403);
    expect(await close.json()).toMatchObject({ error: "forbidden_role" });
    const exported = await call("GET", `/v1/polls/${FAKE_ID}/export`, DEV_USER_GAMMA);
    expect(exported.status).toBe(403);
    expect(await exported.json()).toMatchObject({ error: "forbidden_role" });
  });

  test("managers and council cannot vote (POST votes is for copropietario/residente only)", async () => {
    for (const uid of [DEV_USER_ALPHA, DEV_USER_GAMMA]) {
      const res = await call("POST", `/v1/polls/${FAKE_ID}/votes`, uid, { optionIds: [FAKE_ID] });
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: "forbidden_role" });
    }
  });

  test("malformed ids answer 400 invalidId before touching the database", async () => {
    for (const [method, suffix, uid, body] of [
      ["GET", "", DEV_USER_ALPHA, undefined],
      ["POST", "/publish", DEV_USER_ALPHA, undefined],
      ["POST", "/close", DEV_USER_ALPHA, undefined],
      ["GET", "/results", DEV_USER_GAMMA, undefined],
      ["GET", "/export", DEV_USER_ALPHA, undefined],
      ["POST", "/votes", DEV_USER_ZETA, { optionIds: [FAKE_ID] }],
    ] as const) {
      const res = await call(method, `/v1/polls/not-a-uuid${suffix}`, uid, body);
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: "invalid_id" });
    }
  });

  test("vote body errors answer 400 (non-uuid option, non-array, bad unitId, broken JSON)", async () => {
    const path = `/v1/polls/${FAKE_ID}/votes`;
    for (const body of [{ optionIds: ["x"] }, { optionIds: "x" }, {}, [], null]) {
      const res = await call("POST", path, DEV_USER_ZETA, body);
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: "unknown_option" });
    }
    const badUnit = await call("POST", path, DEV_USER_ZETA, { optionIds: [FAKE_ID], unitId: 7 });
    expect(badUnit.status).toBe(400);
    expect(await badUnit.json()).toMatchObject({ error: "invalid_id" });
    const broken = await call("POST", path, DEV_USER_ZETA, "{not json");
    expect(broken.status).toBe(400);
    expect(await broken.json()).toMatchObject({ error: "invalid_body" });
  });

  test("create validation answers 400 with stable codes", async () => {
    const cases: Array<[unknown, string]> = [
      ["{oops", "invalid_body"],
      [{ ...pollBody(), title: "  " }, "invalid_title"],
      [{ ...pollBody(), kind: "asamblea" }, "invalid_kind"],
      [{ ...pollBody(), opensAt: "2026-12-20T10:00:00" }, "invalid_dates"],
      [{ ...pollBody(), opensAt: iso(1000), closesAt: iso(0) }, "closes_before_opens"],
      [{ ...pollBody(), options: ["solo"] }, "invalid_options"],
      [{ ...pollBody(), kind: "votacion_multiple", options: ["a", "b", "c"], maxChoices: 4 }, "invalid_max_choices"],
    ];
    for (const [body, code] of cases) {
      const res = await call("POST", "/v1/polls", DEV_USER_ALPHA, body);
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: code });
    }
  });
});

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!DB_TESTS)("M17 HTTP with Postgres", () => {
  const tag = crypto.randomUUID().slice(0, 8);
  const unitId = crypto.randomUUID();
  const personId = crypto.randomUUID();
  const createdPolls: string[] = [];
  let userInserted = false;

  async function createPublished(over: Record<string, unknown> = {}, publish = true) {
    const res = await call("POST", "/v1/polls", DEV_USER_ALPHA, pollBody(over));
    expect(res.status).toBe(201);
    const { poll } = (await res.json()) as { poll: { id: string; options: Array<{ id: string }> } };
    createdPolls.push(poll.id);
    if (publish) expect((await call("POST", `/v1/polls/${poll.id}/publish`, DEV_USER_ALPHA)).status).toBe(200);
    return poll;
  }

  beforeAll(async () => {
    // The dev resident (ZETA) holds one unit in coproperty A, so votes can reach the store.
    const inserted = await db
      .insert(user)
      .values({ id: DEV_USER_ZETA, name: `zeta-${tag}`, email: `zeta-${tag}@test.local`, emailVerified: true, createdAt: new Date(), updatedAt: new Date() })
      .onConflictDoNothing()
      .returning({ id: user.id });
    userInserted = inserted.length > 0;
    await unlinkResidentFixture(DEV_USER_ZETA);
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.insert(units).values({ id: unitId, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", unitCode: `h${tag}`, unitType: "apartamento", kindCode: "apartamento" });
      await tx.insert(persons).values({ id: personId, copropertyId: DEV_COPROPERTY_A, countryCode: "CO", documentType: "CC", documentNumber: `h${tag}`, userId: DEV_USER_ZETA, fullName: `zeta-${tag}` });
      await tx.insert(unitMemberships).values({ unitId, personId, copropertyId: DEV_COPROPERTY_A, role: "residente", validFrom: "2026-01-01" });
    });
  });

  afterAll(async () => {
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      for (const id of createdPolls) await tx.execute(sql`delete from poll where id = ${id}`);
      await tx.execute(sql`delete from unit_membership where unit_id = ${unitId}`);
      await tx.execute(sql`delete from person where id = ${personId}`);
      await tx.execute(sql`delete from unit where id = ${unitId}`);
    });
    if (userInserted) await db.delete(user).where(sql`id = ${DEV_USER_ZETA}`);
  });

  test("T-7: create answers 201 with draft status, disclaimer text and key; list/get/results repeat the disclaimer", async () => {
    const res = await call("POST", "/v1/polls", DEV_USER_GAMMA, pollBody());
    expect(res.status).toBe(201);
    const body = (await res.json()) as { poll: { id: string; status: string; disclaimer_key: string }; disclaimer: string };
    createdPolls.push(body.poll.id);
    expect(body.poll.status).toBe("draft");
    expect(body.poll.disclaimer_key).toBe("poll.disclaimer.non_binding.v1");
    expect(body.disclaimer).toBe(POLL_DISCLAIMER_ES_CO);
    for (const [path, uid] of [
      ["/v1/polls", DEV_USER_ALPHA],
      [`/v1/polls/${body.poll.id}`, DEV_USER_ALPHA],
      [`/v1/polls/${body.poll.id}/results`, DEV_USER_GAMMA],
    ] as const) {
      const r = await call("GET", path, uid);
      expect(r.status).toBe(200);
      expect(((await r.json()) as { disclaimer: string }).disclaimer).toBe(POLL_DISCLAIMER_ES_CO);
    }
  });

  test("status machine over HTTP: publish twice and close a draft answer 409 invalidTransition; unknown id answers 404", async () => {
    const draft = await createPublished({}, false);
    const closeDraft = await call("POST", `/v1/polls/${draft.id}/close`, DEV_USER_ALPHA);
    expect(closeDraft.status).toBe(409);
    expect(await closeDraft.json()).toMatchObject({ error: "invalid_transition" });
    expect((await call("POST", `/v1/polls/${draft.id}/publish`, DEV_USER_ALPHA)).status).toBe(200);
    const again = await call("POST", `/v1/polls/${draft.id}/publish`, DEV_USER_ALPHA);
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ error: "invalid_transition" });
    expect((await call("POST", `/v1/polls/${draft.id}/close`, DEV_USER_ALPHA)).status).toBe(200);
    const reopen = await call("POST", `/v1/polls/${draft.id}/publish`, DEV_USER_ALPHA);
    expect(reopen.status).toBe(409);

    for (const [method, path, uid] of [
      ["GET", `/v1/polls/${FAKE_ID}`, DEV_USER_ALPHA],
      ["POST", `/v1/polls/${FAKE_ID}/publish`, DEV_USER_ALPHA],
      ["POST", `/v1/polls/${FAKE_ID}/close`, DEV_USER_ALPHA],
      ["GET", `/v1/polls/${FAKE_ID}/results`, DEV_USER_GAMMA],
    ] as const) {
      const r = await call(method, path, uid);
      expect(r.status).toBe(404);
      expect(await r.json()).toMatchObject({ error: "poll_not_found" });
    }
    const vote = await call("POST", `/v1/polls/${FAKE_ID}/votes`, DEV_USER_ZETA, { optionIds: [FAKE_ID] });
    expect(vote.status).toBe(404);
  });

  test("T-8: tenant B gets 404 on every route for a poll of tenant A, and its list never contains it", async () => {
    const p = await createPublished();
    const optionId = p.options[0]?.id ?? FAKE_ID;
    for (const [method, path, body] of [
      ["GET", `/v1/polls/${p.id}`, undefined],
      ["POST", `/v1/polls/${p.id}/publish`, undefined],
      ["POST", `/v1/polls/${p.id}/close`, undefined],
      ["GET", `/v1/polls/${p.id}/results`, undefined],
    ] as const) {
      const r = await call(method, path, DEV_USER_BETA, body, DEV_COPROPERTY_B);
      expect(r.status).toBe(404);
      expect(await r.json()).toMatchObject({ error: "poll_not_found" });
    }
    const list = await call("GET", "/v1/polls", DEV_USER_BETA, undefined, DEV_COPROPERTY_B);
    expect(((await list.json()) as { items: Array<{ id: string }> }).items.some((i) => i.id === p.id)).toBe(false);
    // B's admin cannot reach A through the header either: no membership in A for BETA.
    const crossHeader = await call("GET", `/v1/polls/${p.id}`, DEV_USER_BETA, undefined, DEV_COPROPERTY_A);
    expect(crossHeader.status).toBe(403);
    // A is untouched after the attempts.
    const still = await call("GET", `/v1/polls/${p.id}`, DEV_USER_ALPHA);
    expect(((await still.json()) as { poll: { status: string } }).poll.status).toBe("published");
    expect(optionId).toBeTruthy();
  });

  test("residente without allowResidents gets 403 forbidden role; with allowResidents the vote is accepted (201), T-1 second vote 409, T-3 change refused", async () => {
    const closed = await createPublished();
    const [yes, no] = closed.options;
    const denied = await call("POST", `/v1/polls/${closed.id}/votes`, DEV_USER_ZETA, { optionIds: [yes?.id] });
    expect(denied.status).toBe(403);
    expect(await denied.json()).toMatchObject({ error: "forbidden_role" });

    const open = await createPublished({ allowResidents: true });
    const [oy, on] = open.options;
    const ok = await call("POST", `/v1/polls/${open.id}/votes`, DEV_USER_ZETA, { optionIds: [oy?.id] });
    expect(ok.status).toBe(201);
    expect(await ok.json()).toEqual({ voted: true, changed: false });
    const second = await call("POST", `/v1/polls/${open.id}/votes`, DEV_USER_ZETA, { optionIds: [on?.id] });
    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({ error: "already_voted" });
    const sameUnit = await call("POST", `/v1/polls/${open.id}/votes`, DEV_USER_ZETA, { optionIds: [oy?.id], unitId });
    expect(sameUnit.status).toBe(409);
    expect(no).toBeDefined();
  });

  test("allowChange lets the same unit change its vote (200 changed:true)", async () => {
    const p = await createPublished({ allowResidents: true, allowChange: true });
    const [a, b] = p.options;
    expect((await call("POST", `/v1/polls/${p.id}/votes`, DEV_USER_ZETA, { optionIds: [a?.id] })).status).toBe(201);
    const changed = await call("POST", `/v1/polls/${p.id}/votes`, DEV_USER_ZETA, { optionIds: [b?.id] });
    expect(changed.status).toBe(200);
    expect(await changed.json()).toEqual({ voted: true, changed: true });
  });

  test("vote refused for a unit the caller does not hold (403 unitNotHeld) and for option errors (400)", async () => {
    const p = await createPublished({ allowResidents: true });
    const [a, b] = p.options;
    const foreignUnit = await call("POST", `/v1/polls/${p.id}/votes`, DEV_USER_ZETA, { optionIds: [a?.id], unitId: FAKE_ID });
    expect(foreignUnit.status).toBe(403);
    expect(await foreignUnit.json()).toMatchObject({ error: "unit_not_held" });
    const none = await call("POST", `/v1/polls/${p.id}/votes`, DEV_USER_ZETA, { optionIds: [] });
    expect(none.status).toBe(400);
    expect(await none.json()).toMatchObject({ error: "no_option_selected" });
    const dup = await call("POST", `/v1/polls/${p.id}/votes`, DEV_USER_ZETA, { optionIds: [a?.id, a?.id] });
    expect(await dup.json()).toMatchObject({ error: "duplicate_option" });
    const foreignOption = await call("POST", `/v1/polls/${p.id}/votes`, DEV_USER_ZETA, { optionIds: [FAKE_ID] });
    expect(foreignOption.status).toBe(400);
    expect(await foreignOption.json()).toMatchObject({ error: "unknown_option" });
    const tooMany = await call("POST", `/v1/polls/${p.id}/votes`, DEV_USER_ZETA, { optionIds: [a?.id, b?.id] });
    expect(tooMany.status).toBe(400);
    expect(await tooMany.json()).toMatchObject({ error: "too_many_choices" });
  });

  test("T-2: vote outside the window answers 409 pollNotOpen (not yet open, already past, draft, manually closed)", async () => {
    const future = await createPublished({ allowResidents: true, opensAt: iso(3_600_000), closesAt: iso(7_200_000) });
    const past = await createPublished({ allowResidents: true, opensAt: iso(-7_200_000), closesAt: iso(-3_600_000) });
    const draft = await createPublished({ allowResidents: true }, false);
    const manual = await createPublished({ allowResidents: true });
    expect((await call("POST", `/v1/polls/${manual.id}/close`, DEV_USER_ALPHA)).status).toBe(200);
    for (const p of [future, past, draft, manual]) {
      const res = await call("POST", `/v1/polls/${p.id}/votes`, DEV_USER_ZETA, { optionIds: [p.options[0]?.id] });
      expect(res.status).toBe(409);
      expect(await res.json()).toMatchObject({ error: "poll_not_open" });
    }
  });

  test("drafts stay hidden from voters (404 on get, absent from list) and visible to managers", async () => {
    const draft = await createPublished({}, false);
    const asVoter = await call("GET", `/v1/polls/${draft.id}`, DEV_USER_ZETA);
    expect(asVoter.status).toBe(404);
    const voterList = (await (await call("GET", "/v1/polls", DEV_USER_ZETA)).json()) as { items: Array<{ id: string }> };
    expect(voterList.items.some((i) => i.id === draft.id)).toBe(false);
    const adminList = (await (await call("GET", "/v1/polls", DEV_USER_ALPHA)).json()) as { items: Array<{ id: string }> };
    expect(adminList.items.some((i) => i.id === draft.id)).toBe(true);
    expect((await call("GET", `/v1/polls/${draft.id}`, DEV_USER_ALPHA)).status).toBe(200);
  });

  test("T-4: results hidden before close, suppressed below the minimum after close, and carry no unit or voter identity", async () => {
    const p = await createPublished({ allowResidents: true, anonymous: true });
    expect((await call("POST", `/v1/polls/${p.id}/votes`, DEV_USER_ZETA, { optionIds: [p.options[0]?.id] })).status).toBe(201);
    const before = await call("GET", `/v1/polls/${p.id}/results`, DEV_USER_GAMMA);
    expect(before.status).toBe(200);
    expect(await before.json()).toMatchObject({ results: { visible: false, reason: "not_closed" } });
    expect((await call("POST", `/v1/polls/${p.id}/close`, DEV_USER_ALPHA)).status).toBe(200);
    const after = await call("GET", `/v1/polls/${p.id}/results`, DEV_USER_GAMMA);
    const text = await after.text();
    const json = JSON.parse(text) as { results: { visible: boolean; suppressed: boolean; totalResponses: number; options: Array<{ votes: number | null }> } };
    expect(json.results).toMatchObject({ visible: true, suppressed: true, totalResponses: 1 });
    expect(json.results.options.every((o) => o.votes === null)).toBe(true);
    for (const forbidden of [unitId, personId, DEV_USER_ZETA, "unit_id", "unitId", "voter"]) expect(text).not.toContain(forbidden);
  });

  test("export: 409 pollNotClosed while open, 200 CSV after close with no unit or person data, 404 for unknown id", async () => {
    const p = await createPublished({ allowResidents: true });
    const open = await call("GET", `/v1/polls/${p.id}/export`, DEV_USER_ALPHA);
    expect(open.status).toBe(409);
    expect(await open.json()).toMatchObject({ error: "poll_not_closed" });

    expect((await call("POST", `/v1/polls/${p.id}/close`, DEV_USER_ALPHA)).status).toBe(200);
    const exported = await call("GET", `/v1/polls/${p.id}/export`, DEV_USER_ALPHA);
    expect(exported.status).toBe(200);
    expect(exported.headers.get("content-type")).toContain("text/csv");
    const csv = await exported.text();
    expect(csv.startsWith("Opción,Votos\r\n")).toBe(true);
    for (const forbidden of [unitId, personId, DEV_USER_ZETA]) expect(csv).not.toContain(forbidden);

    const missing = await call("GET", `/v1/polls/${FAKE_ID}/export`, DEV_USER_ALPHA);
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ error: "poll_not_found" });
  });

  test("close by presidente_consejo answers 403 and leaves the poll published", async () => {
    const p = await createPublished();
    const res = await call("POST", `/v1/polls/${p.id}/close`, DEV_USER_GAMMA);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "forbidden_role" });
    const still = await call("GET", `/v1/polls/${p.id}`, DEV_USER_ALPHA);
    expect(((await still.json()) as { poll: { status: string } }).poll.status).toBe("published");
  });
});
