// M61 public pilot lead against Postgres: intake, dedupe, honeypot, rate limit, consent trail and RBAC.
// Gated on TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { db } from "../../db/client.ts";
import { platformRoleGrants, user } from "../../db/schema.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);
// Never skip silently in CI: a missing database must fail the run, not pass it without these tests.
if (!enabled && (process.env.CI || process.env.REQUIRE_DB)) {
  throw new Error("pilot-lead-db.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}
const RUN = crypto.randomUUID().slice(0, 8);

describe.skipIf(!enabled)("M61 public pilot lead (Postgres)", () => {
  const salesId = crypto.randomUUID();
  const app = createApp();
  const body = (over: Record<string, unknown> = {}) => ({
    name: "Rosa Mena",
    email: `piloto.${RUN}@admin.test`,
    company: `Administraciones ${RUN}`,
    coproperty_count: 8,
    consent: true,
    consent_text: "Autorizo el tratamiento de mis datos personales conforme a la Ley 1581 de 2012.",
    consent_version: "pilot-provisional-1",
    ...over,
  });
  const post = (b: unknown, ip: string) =>
    Promise.resolve(
      app.handle(
        new Request("http://localhost/v1/public/pilot-leads", {
          method: "POST",
          headers: { "content-type": "application/json", "x-real-ip": ip },
          body: JSON.stringify(b),
        }),
      ),
    );
  const countLeads = async (email: string): Promise<number> =>
    db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${salesId}, true)`);
      await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
      const rows = await tx.execute(sql`select count(*)::int as n from platform_lead where contact_email = ${email}`);
      return Number((rows[0] as { n: number }).n);
    });

  beforeAll(async () => {
    const now = new Date();
    await db.insert(user).values({ id: salesId, name: "Ventas", email: `${salesId}@test.local`, emailVerified: true, twoFactorEnabled: true, createdAt: now, updatedAt: now });
    await db.insert(platformRoleGrants).values({ userId: salesId, role: "platform_sales" });
  });

  test("stores an unassigned new lead with the consent trail and answers 202, with no session", async () => {
    const b = body();
    const res = await post(b, `10.1.0.${Math.floor(Math.random() * 200) + 1}`);
    expect(res.status).toBe(202);
    expect(await countLeads(b.email)).toBe(1);

    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${salesId}, true)`);
      await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
      return tx.execute(sql`
        select l.stage, l.source, l.owner_id, c.consent_version, c.coproperty_count, length(c.ip_hash) as ip_len
          from platform_lead l join platform_lead_consent c on c.lead_id = l.id
         where l.contact_email = ${b.email}
      `);
    });
    const row = rows[0] as { stage: string; source: string; owner_id: string | null; consent_version: string; coproperty_count: number; ip_len: number };
    expect(row.stage).toBe("new");
    expect(row.source).toBe("pilot_form");
    expect(row.owner_id).toBeNull();
    expect(row.consent_version).toBe("pilot-provisional-1");
    expect(row.coproperty_count).toBe(8);
    expect(row.ip_len).toBe(64);
  });

  test("a duplicate answers 202 and does not create a second lead", async () => {
    const b = body({ email: `dup.${RUN}@admin.test` });
    // Random IPs: the rate limit persists across runs, so fixed addresses would hit 429 on a repeat run.
    const ip = `10.2.${Math.floor(Math.random() * 200) + 1}.1`;
    expect((await post(b, ip)).status).toBe(202);
    expect((await post(b, `${ip}0`)).status).toBe(202);
    expect(await countLeads(b.email)).toBe(1);
  });

  test("a filled honeypot answers 202 and stores nothing", async () => {
    const b = body({ email: `bot.${RUN}@admin.test`, website: "http://spam.example" });
    expect((await post(b, "10.3.0.1")).status).toBe(202);
    expect(await countLeads(b.email)).toBe(0);
  });

  test("invalid input is 422 and stores nothing", async () => {
    const b = body({ email: `bad.${RUN}@admin.test`, consent: false });
    const res = await post(b, "10.4.0.1");
    expect(res.status).toBe(422);
    expect(await countLeads(b.email)).toBe(0);
  });

  test("the sixth submission from one IP in an hour is 429", async () => {
    const ip = `10.5.${Math.floor(Math.random() * 200) + 1}.9`;
    for (let i = 0; i < 5; i += 1) {
      expect((await post(body({ email: `rl${i}.${RUN}@admin.test` }), ip)).status).toBe(202);
    }
    const sixth = await post(body({ email: `rl5.${RUN}@admin.test` }), ip);
    expect(sixth.status).toBe(429);
    expect(sixth.headers.get("retry-after")).toBe("3600");
    expect(await countLeads(`rl5.${RUN}@admin.test`)).toBe(0);
  });

  test("a direct INSERT as the request role is refused: only the definer function writes the intake", async () => {
    const direct = (email: string, owner: string | null, stage: string) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
        await tx.execute(sql`insert into platform_lead (company_name, contact_name, contact_email, source, stage, owner_id, country_code)
          values ('Empresa X', 'Ana', ${email}, 'pilot_form', ${stage}, ${owner}, 'CO')`);
      });
    await expect(direct(`d1.${RUN}@a.test`, null, "new")).rejects.toThrow();
    await expect(direct(`d2.${RUN}@a.test`, salesId, "new")).rejects.toThrow();
    await expect(direct(`d3.${RUN}@a.test`, null, "won")).rejects.toThrow();
  });

  test("the function takes no rate or consent parameters and refuses unknown consent versions and bad fields", async () => {
    const call = (args: string) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
        await tx.execute(sql.raw(`select platform_pilot_lead_submit(${args})`));
      });
    // The old 9-argument signature (caller-chosen rate limit and consent text) no longer exists.
    await expect(call(`'Ana Prueba', 'old.${RUN}@a.test', 'Empresa Vieja', 1, 'pilot-provisional-1', 'hash-aaaaaaaaaaaaaaaa', 1000000, 3600, 'texto'`)).rejects.toThrow();
    // Arbitrary consent version is rejected: the text comes only from platform_consent_version.
    await expect(call(`'Ana Prueba', 'cv.${RUN}@a.test', 'Empresa CV', 1, 'versión-inventada', 'hash-bbbbbbbbbbbbbbbb'`)).rejects.toThrow();
    // Malformed email is rejected before any write.
    await expect(call(`'Ana Prueba', 'no-es-correo', 'Empresa Mail', 1, 'pilot-provisional-1', 'hash-cccccccccccccccc'`)).rejects.toThrow();
    expect(await countLeads(`cv.${RUN}@a.test`)).toBe(0);
    expect(await countLeads("no-es-correo")).toBe(0);
  });

  test("C1 controls and Unicode spaces are rejected by explicit code points (#678)", async () => {
    const call = (name: string, email: string, company: string, bucket: string) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
        const rows = await tx.execute(sql`
          select platform_pilot_lead_submit(${name}, ${email}, ${company}, 1, 'pilot-provisional-1', ${bucket}) as outcome`);
        return (rows as unknown as { outcome: string }[])[0]?.outcome;
      });
    const bucket = (tag: string) => `hash-${tag}-${RUN}`;
    // Every C1 control U+0080-U+009F (incl. U+0085 NEL) in the e-mail local part: the POSIX classes
    // migration 0090 used let these escape under the C locale, where [:space:]/[:cntrl:] are ASCII-only.
    for (const cp of Array.from({ length: 32 }, (_, i) => 0x80 + i)) {
      const ch = String.fromCharCode(cp);
      await expect(call("Ana Prueba", `a${ch}b.${RUN}@a.test`, "Empresa C1", bucket(`c1-${cp}`))).rejects.toThrow();
    }
    await expect(call("Ana\u0085Prueba", `nel-name.${RUN}@a.test`, "Empresa NEL", bucket("nel-name"))).rejects.toThrow();
    await expect(call("Ana Prueba", `nel-co.${RUN}@a.test`, "Empresa\u0085NEL", bucket("nel-co"))).rejects.toThrow();
    await expect(call("Ana\u0001Prueba", `c0.${RUN}@a.test`, "Empresa C0", bucket("c0"))).rejects.toThrow();
    const spaces = [["nbsp", "\u00A0"], ["em", "\u2003"], ["nnbsp", "\u202F"], ["ideo", "\u3000"], ["bom", "\uFEFF"]] as const;
    for (const [tag, sp] of spaces) {
      await expect(call("Ana Prueba", `a${sp}b.${RUN}@a.test`, "Empresa Space", bucket(tag))).rejects.toThrow();
    }
    expect(await countLeads(`nel-name.${RUN}@a.test`)).toBe(0);
    expect(await countLeads(`nel-co.${RUN}@a.test`)).toBe(0);
    const okEmail = `clean.${RUN}@a.test`;
    await expect(call("Ana Prueba", okEmail, `Empresa Limpia ${RUN}`, bucket("clean"))).resolves.toBe("accepted");
    expect(await countLeads(okEmail)).toBe(1);
  });

  test("the request role cannot insert consent rows or touch the rate counter directly", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
        await tx.execute(sql`insert into platform_intake_rate (bucket, window_start, hits) values (${`direct.${RUN}`}, now(), 1)`);
      }),
    ).rejects.toThrow();
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
        await tx.execute(sql`insert into platform_lead_consent (lead_id, consent_text, consent_version, coproperty_count, ip_hash)
          values (${crypto.randomUUID()}, 'texto de prueba suficiente', 'v1', 1, 'x')`);
      }),
    ).rejects.toThrow();
  });

  test("the definer function is the only writer and it is not callable by PUBLIC", async () => {
    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
      return tx.execute(sql`select has_function_privilege('gestiaph_app', 'platform_pilot_lead_submit(text,text,text,integer,text,text)', 'EXECUTE') as ok,
        has_function_privilege('public', 'platform_pilot_lead_submit(text,text,text,integer,text,text)', 'EXECUTE') as pub`);
    });
    const [r] = rows as unknown as { ok: boolean; pub: boolean }[];
    expect(r?.ok).toBe(true);
    expect(r?.pub).toBe(false);
  });

  test("the consent trail is append-only", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.user_id', ${salesId}, true)`);
        await tx.execute(sql`update platform_lead_consent set consent_version = 'x'`);
      }),
    ).rejects.toThrow();
  });
});

describe.skipIf(!enabled)("M61 public pilot lead CORS (Postgres)", () => {
  const app = createApp();
  const marketing = "http://localhost:4321";
  const preflight = (origin: string) =>
    Promise.resolve(
      app.handle(
        new Request("http://localhost/v1/public/pilot-leads", {
          method: "OPTIONS",
          headers: { origin, "access-control-request-method": "POST", "access-control-request-headers": "content-type" },
        }),
      ),
    );

  test("the marketing origin may preflight this route", async () => {
    const res = await preflight(marketing);
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe(marketing);
    expect(res.headers.get("access-control-allow-methods")).toContain("POST");
    expect(res.headers.get("access-control-allow-credentials")).toBeNull();
  });

  test("other origins, including the web app, get no allow-origin on this route", async () => {
    for (const origin of ["http://evil.test", "http://localhost:5173"]) {
      expect((await preflight(origin)).headers.get("access-control-allow-origin")).toBeNull();
    }
  });

  test("the POST answer names the marketing origin and never allows credentials", async () => {
    const res = await app.handle(
      new Request("http://localhost/v1/public/pilot-leads", {
        method: "POST",
        headers: { origin: marketing, "content-type": "application/json", "x-real-ip": "10.77.0.1" },
        body: "{}",
      }),
    );
    expect(res.status).toBe(422);
    expect(res.headers.get("access-control-allow-origin")).toBe(marketing);
    expect(res.headers.get("access-control-allow-credentials")).toBeNull();
  });

  test("the rest of the API keeps credentialed CORS for the web origin only", async () => {
    const res = await app.handle(new Request("http://localhost/health", { headers: { origin: "http://localhost:5173" } }));
    expect(res.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
    expect(res.headers.get("access-control-allow-credentials")).toBe("true");
  });
});
