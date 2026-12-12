// Catálogo de tipos de unidad: GET /v1/unit-kinds exige sesión. La lectura de la base está en unit-kinds.test.ts.
import { describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { auth } from "../../auth/auth.ts";
import { unitKindsResponseSchema } from "../../modules/catalog/unit-kinds.ts";
import { db } from "../../db/client.ts";
import { user } from "../../db/schema.ts";
import { eq } from "drizzle-orm";
import { env } from "../../env.ts";

const app = createApp();

describe("GET /v1/unit-kinds", () => {
  test("refuses an anonymous request", async () => {
    const res = await app.handle(new Request("http://localhost/v1/unit-kinds"));
    expect(res.status).toBe(401);
  });
  test.skipIf(!process.env.TEST_DATABASE_URL)("returns the authenticated catalog response", async () => {
    const email = `unit-kinds-${crypto.randomUUID()}@test.local`;
    const password = "unit-kinds-test-password";
    let userId: string | undefined;
    try {
      const created = await auth.api.signUpEmail({ body: { email, password, name: "Catalog test" } });
      userId = created.user.id;
      await db.update(user).set({ emailVerified: true }).where(eq(user.id, userId));
      const { headers } = await auth.api.signInEmail({
        body: { email, password },
        returnHeaders: true,
      });
      const cookie = headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
      const res = await app.handle(
        new Request(`${env.BETTER_AUTH_URL}/v1/unit-kinds`, { headers: { cookie } }),
      );
      expect(res.status).toBe(200);
      const payload = unitKindsResponseSchema.parse(await res.json());
      expect(payload.kinds.length).toBeGreaterThan(0);
      expect(payload.kinds).toContainEqual({
        code: "apartamento",
        label: "Apartamento",
        domain: "residencial",
      });
    } finally {
      if (userId) await db.delete(user).where(eq(user.id, userId));
    }
  });
});
