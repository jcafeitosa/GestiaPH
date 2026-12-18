// M6 #559 over HTTP (createApp, dev auth headers), same pattern as announcements-http.test.ts.
// Channel/body validation runs before any query, so that matrix needs no database. The write and
// tenant-isolation cases need TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { contactPreference, persons, user } from "../../db/schema.ts";
import { createApp } from "../../app.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { contactPreferenceResponseSchema } from "@gestiaph/contracts/communications";

const app = createApp();
const PERSON_ID = "00000000-0000-4000-8000-0000000000f1";

function call(
  method: string,
  path: string,
  userId: string,
  opts: { body?: unknown; copropertyId?: string } = {},
) {
  const headers: Record<string, string> = {
    "x-coproperty-id": opts.copropertyId ?? DEV_COPROPERTY_A,
    "x-dev-user-id": userId,
  };
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  return app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers,
      body:
        opts.body === undefined
          ? undefined
          : typeof opts.body === "string"
            ? opts.body
            : JSON.stringify(opts.body),
    }),
  );
}

const preferencePath = (channel: string) => `/v1/communications/preferences/${channel}`;

describe("M6 #559 HTTP validation (no database)", () => {
  test("unknown channel answers 422 invalid_channel", async () => {
    const res = await call("PUT", preferencePath("telegram"), DEV_USER_ZETA, {
      body: { category: "operativa", opt_in: true },
    });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: "invalid_channel" });
  });

  test("sms has no provider: 422 channel_not_available", async () => {
    const res = await call("PUT", preferencePath("sms"), DEV_USER_ZETA, {
      body: { category: "operativa", opt_in: true },
    });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: "channel_not_available" });
  });

  test("body validation answers stable codes", async () => {
    const broken = await call("PUT", preferencePath("in-app"), DEV_USER_ZETA, { body: "{oops" });
    expect(broken.status).toBe(400);
    expect(await broken.json()).toMatchObject({ error: "invalid_body" });

    const cases: Array<[unknown, string]> = [
      [{ opt_in: true }, "invalid_category"],
      [{ category: "marketin", opt_in: true }, "invalid_category"],
      [{ category: "operativa" }, "invalid_opt_in"],
      [{ category: "operativa", opt_in: "si" }, "invalid_opt_in"],
    ];
    for (const [body, code] of cases) {
      const res = await call("PUT", preferencePath("push"), DEV_USER_ZETA, { body });
      expect(res.status).toBe(422);
      expect(await res.json()).toMatchObject({ error: code });
    }
  });

  test("RN-7: WhatsApp opt-in without Habeas data consent is 422 whatsapp_consent_required", async () => {
    for (const body of [
      { category: "operativa", opt_in: true },
      { category: "operativa", opt_in: true, consent: false },
    ]) {
      const res = await call("PUT", preferencePath("whatsapp"), DEV_USER_ZETA, { body });
      expect(res.status).toBe(422);
      expect(await res.json()).toMatchObject({ error: "whatsapp_consent_required" });
    }
  });
});

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!DB_TESTS)("M6 #559 HTTP with Postgres", () => {
  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Dev M6 prefs" });
    await ownerInsertCoproperties([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
      { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
    ]);
    // The resident persona of ZETA in coproperty A: contact_preference hangs from person, not from user.
    // A previous suite may have seeded its own ZETA person (unique per coproperty+user); remove it so
    // PERSON_ID below is the row the service resolves.
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx.execute(
        sql`delete from contact_preference where person_id in (select id from person where coproperty_id = ${DEV_COPROPERTY_A}::uuid and user_id = ${DEV_USER_ZETA})`,
      );
      await tx.delete(persons).where(and(eq(persons.copropertyId, DEV_COPROPERTY_A), eq(persons.userId, DEV_USER_ZETA)));
    });
    await ownerTx(DEV_COPROPERTY_A, async (tx) => {
      await tx
        .insert(user)
        .values({
          id: DEV_USER_ZETA,
          name: "Residente de prueba",
          email: `${DEV_USER_ZETA}@dev.test`,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .onConflictDoNothing();
      await tx
        .insert(persons)
        .values({
          id: PERSON_ID,
          copropertyId: DEV_COPROPERTY_A,
          countryCode: "CO",
          documentType: "CC",
          documentNumber: `pref-${PERSON_ID}`,
          userId: DEV_USER_ZETA,
          fullName: "Residente de prueba",
        })
        .onConflictDoNothing();
    });
  });

  async function put(channel: string, body: Record<string, unknown>, userId = DEV_USER_ZETA, copropertyId?: string) {
    return call("PUT", preferencePath(channel), userId, { body, copropertyId });
  }

  test("opt-in writes the preference and a repeat opt-out rewrites the same row", async () => {
    const first = await put("in-app", { category: "operativa", opt_in: true });
    expect(first.status).toBe(200);
    const optIn = contactPreferenceResponseSchema.parse(await first.json()).preference;
    expect(optIn).toMatchObject({ person_id: PERSON_ID, channel: "in-app", category: "operativa", source: "self_service" });
    expect(optIn.opt_in_at).not.toBeNull();
    expect(optIn.opt_out_at).toBeNull();

    const second = await put("in-app", { category: "operativa", opt_in: false });
    expect(second.status).toBe(200);
    const optOut = contactPreferenceResponseSchema.parse(await second.json()).preference;
    expect(optOut.person_id).toBe(PERSON_ID);
    expect(optOut.opt_in_at).toBeNull();
    expect(optOut.opt_out_at).not.toBeNull();

    const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .select()
        .from(contactPreference)
        .where(and(eq(contactPreference.personId, PERSON_ID), eq(contactPreference.channel, "in-app"), eq(contactPreference.category, "operativa"))),
    );
    expect(rows).toHaveLength(1);
  });

  test("each channel and category is its own current row; WhatsApp opt-in with consent is stored", async () => {
    expect((await put("push", { category: "operativa", opt_in: true })).status).toBe(200);
    expect((await put("push", { category: "comercial", opt_in: false })).status).toBe(200);
    const wa = await put("whatsapp", { category: "operativa", opt_in: true, consent: true });
    expect(wa.status).toBe(200);
    expect(contactPreferenceResponseSchema.parse(await wa.json()).preference).toMatchObject({
      channel: "whatsapp",
      category: "operativa",
    });
  });

  test("WhatsApp opt-out needs no consent and is stored", async () => {
    const res = await put("whatsapp", { category: "operativa", opt_in: false });
    expect(res.status).toBe(200);
    const pref = contactPreferenceResponseSchema.parse(await res.json()).preference;
    expect(pref).toMatchObject({ channel: "whatsapp", category: "operativa" });
    expect(pref.opt_out_at).not.toBeNull();
  });

  test("tenant isolation: a member of A naming B is refused and B sees no preference", async () => {
    const cross = await put("in-app", { category: "operativa", opt_in: true }, DEV_USER_ZETA, DEV_COPROPERTY_B);
    expect(cross.status).toBe(403);
    expect(await cross.json()).toMatchObject({ error: "forbidden_coproperty" });
    const seenByB = await ownerTx(DEV_COPROPERTY_B, (tx) => tx.select().from(contactPreference));
    expect(seenByB).toEqual([]);
  });

  test("a user without a person row in the coproperty answers 404 person_not_found", async () => {
    const res = await put("in-app", { category: "operativa", opt_in: true }, DEV_USER_ALPHA);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: "person_not_found" });
  });
});
