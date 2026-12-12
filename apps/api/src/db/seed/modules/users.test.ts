import { describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!DB_TESTS)("demo user seed", () => {
  test("rerunning the seed does not rewrite an already-verified demo user", async () => {
    const envKeys = [
      "APP_ENV",
      "SEED_DEV_PASSWORD",
      "BETTER_AUTH_SECRET",
      "BETTER_AUTH_URL",
      "WEB_ORIGIN",
      "EMAIL_OUTBOX_FILE",
      "PLATFORM_OWNER_EMAIL",
      "PLATFORM_OWNER_PASSWORD",
    ] as const;
    const previousEnv = new Map(envKeys.map((key) => [key, process.env[key]]));
    const outbox = join(tmpdir(), `gestiaph-seed-idempotence-${randomUUID()}.jsonl`);
    process.env.APP_ENV = "development";
    process.env.SEED_DEV_PASSWORD = randomUUID();
    process.env.BETTER_AUTH_SECRET = randomUUID() + randomUUID();
    process.env.BETTER_AUTH_URL = "http://localhost:3000";
    process.env.WEB_ORIGIN = "http://localhost:5173";
    process.env.EMAIL_OUTBOX_FILE = outbox;
    delete process.env.PLATFORM_OWNER_EMAIL;
    delete process.env.PLATFORM_OWNER_PASSWORD;

    try {
      const [{ db }, { user }, { seedUsers }] = await Promise.all([
        import("../../client.ts"),
        import("../../auth-schema.ts"),
        import("./users.ts"),
      ]);
      await seedUsers();
      const [seeded] = await db
        .select({ id: user.id, updatedAt: user.updatedAt })
        .from(user)
        .where(eq(user.email, "dev-admin@gestiaph.local"));
      expect(seeded).toBeDefined();
      if (!seeded) throw new Error("demo admin user was not seeded");

      const marker = new Date("2001-01-01T00:00:00.000Z");
      await db.update(user).set({ updatedAt: marker }).where(eq(user.id, seeded.id));
      try {
        await seedUsers();
        const [rerun] = await db
          .select({ updatedAt: user.updatedAt })
          .from(user)
          .where(eq(user.id, seeded.id));
        expect(rerun?.updatedAt.getTime()).toBe(marker.getTime());
      } finally {
        await db
          .update(user)
          .set({ updatedAt: seeded.updatedAt })
          .where(eq(user.id, seeded.id));
      }
    } finally {
      for (const [key, value] of previousEnv) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      await Bun.file(outbox).delete().catch(() => {});
    }
  });
});
