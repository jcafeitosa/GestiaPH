import { describe, expect, test } from "bun:test";
import { residenteEs } from "@/locales/es-CO/residente.ts";
import { buildReservationPayload, parseCreatedResidentePqrs, toBogotaIso, visiblePqrsAnswer } from "./api.ts";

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

describe("resident reservation payload builder", () => {
  test("valid form builds the Bogota-offset payload the API expects", () => {
    expect(
      buildReservationPayload({
        areaId: "area-salon",
        unitId: "unit-1",
        startsAt: "2026-12-20T18:00",
        endsAt: "2026-12-20T20:00",
        guests: "4",
      }),
    ).toEqual({
      ok: true,
      payload: {
        area_id: "area-salon",
        unit_id: "unit-1",
        starts_at: "2026-12-20T18:00:00-05:00",
        ends_at: "2026-12-20T20:00:00-05:00",
        guest_count: 4,
      },
    });
  });

  test("missing fields, inverted range and bad guests each answer their error key", () => {
    const base = { areaId: "area-salon", unitId: "unit-1", startsAt: "2026-12-20T18:00", endsAt: "2026-12-20T20:00", guests: "2" };
    expect(buildReservationPayload({ ...base, areaId: "" })).toEqual({ ok: false, error: "required_fields" });
    expect(buildReservationPayload({ ...base, endsAt: "2026-12-20T18:00" })).toEqual({ ok: false, error: "invalid_range" });
    expect(buildReservationPayload({ ...base, guests: "0" })).toEqual({ ok: false, error: "invalid_guests" });
    expect(buildReservationPayload({ ...base, guests: "1.5" })).toEqual({ ok: false, error: "invalid_guests" });
  });

  test("toBogotaIso appends seconds and the -05:00 offset", () => {
    expect(toBogotaIso("2026-12-20T18:00")).toBe("2026-12-20T18:00:00-05:00");
  });
});

// RF-115 (#387): the resident receives the administration answer on her own case.
describe("resident PQRS answer visibility", () => {
  test("shows the final answer once the case is answered", () => {
    expect(visiblePqrsAnswer({ answer_text: "Ya se radicó la visita del técnico." })).toBe(
      "Ya se radicó la visita del técnico.",
    );
  });

  test("shows nothing while the case has no answer", () => {
    expect(visiblePqrsAnswer({ answer_text: null })).toBeNull();
    expect(visiblePqrsAnswer({ answer_text: "   " })).toBeNull();
  });
});
