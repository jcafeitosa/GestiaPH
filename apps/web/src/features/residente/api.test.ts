import { describe, expect, test } from "bun:test";
import { residenteEs } from "@/locales/es-CO/residente.ts";
import { parseCreatedResidentePqrs } from "./api.ts";

const createdPqrs = {
  pqrs: {
    id: "pqrs-synthetic-1",
    copropertyId: "11111111-1111-4111-8111-111111111111",
    radicado_number: 47,
    subject: "Ruido en zona común",
    type_code: "PQRS-QUE",
    routed_to: "M5",
    status: "open",
    created_at: "2026-12-12T12:00:00.000Z",
  },
};

describe("created residente PQRS response decoder", () => {
  test("returns the radicado from a valid 2xx response", async () => {
    const radicadoNumber = await parseCreatedResidentePqrs(Response.json(createdPqrs, { status: 201 }));

    expect(radicadoNumber).toBe(47);
    expect(residenteEs.home.pqrs.success(radicadoNumber)).toBe(
      "Tu PQRS quedó radicada con el número de radicado 47. La administración la revisará.",
    );
  });

  test("confirms a 2xx response with invalid protocol without claiming a radicado", async () => {
    const radicadoNumber = await parseCreatedResidentePqrs(Response.json({ unexpected: true }, { status: 201 }));

    expect(radicadoNumber).toBeNull();
    expect(residenteEs.home.pqrs.success(radicadoNumber)).toBe(
      "Tu PQRS fue radicada. El número de radicado no está disponible.",
    );
  });

  test("confirms a 2xx response whose JSON body cannot be decoded", async () => {
    expect(await parseCreatedResidentePqrs(new Response("not-json", { status: 201 }))).toBeNull();
  });
});
