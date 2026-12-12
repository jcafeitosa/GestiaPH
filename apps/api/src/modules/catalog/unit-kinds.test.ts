// Catálogo de tipos de unidad: el endpoint lee unit_kind de la base. Requiere TEST_DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { listUnitKinds } from "./unit-kinds.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("catálogo de tipos de unidad (Postgres)", () => {
  test("returns the seeded kinds from the database, ordered by domain then code", async () => {
    const { kinds } = await listUnitKinds();
    const codes = kinds.map((k) => k.code);
    expect(codes).toContain("apartamento");
    expect(codes).toContain("parqueadero");
    expect(codes).toContain("apartamento_turistico");
    const sorted = [...kinds].sort((a, b) => (a.domain + a.code).localeCompare(b.domain + b.code));
    expect(kinds.map((k) => k.code)).toEqual(sorted.map((k) => k.code));
  });
});
