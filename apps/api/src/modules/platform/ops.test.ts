// M63 operations rules without a database: incident transitions (RN-1), flag reason (RN-2), and the no-payload health shape (RN-3).
import { describe, expect, test } from "bun:test";
import { checkIncidentMove, validateReason } from "./ops.ts";

describe("M63 incident transitions (RN-1)", () => {
  test("T-3: investigating without an owner is rejected with 422", async () => {
    const res = checkIncidentMove("open", "investigating", null, null);
    if (!res) throw new Error("expected a 422 response");
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: string }).error).toBe("owner_required");
  });

  test("open -> investigating with an owner passes", () => {
    expect(checkIncidentMove("open", "investigating", "u-1", null)).toBeNull();
  });

  test("resolved needs a root cause", async () => {
    const res = checkIncidentMove("investigating", "resolved", "u-1", null);
    if (!res) throw new Error("expected a 422 response");
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: string }).error).toBe("root_cause_required");
    expect(checkIncidentMove("investigating", "resolved", "u-1", "Fallo de conexión en el pool de la API")).toBeNull();
  });

  test("skipping a step or reopening a resolved incident is 409", () => {
    const skip = checkIncidentMove("open", "resolved", "u-1", "Causa raíz de prueba");
    const reopen = checkIncidentMove("resolved", "investigating", "u-1", null);
    expect(skip?.status ?? 0).toBe(409);
    expect(reopen?.status ?? 0).toBe(409);
  });
});

describe("M63 flag reason (RN-2)", () => {
  test("T-2: a reason under 10 characters is rejected with 422", async () => {
    const res = validateReason("corto");
    expect(res).toBeInstanceOf(Response);
    expect((res as Response).status).toBe(422);
  });

  test("a reason of 10 characters or more is accepted, trimmed", () => {
    expect(validateReason("  Activar la ventana de mantenimiento  ")).toBe("Activar la ventana de mantenimiento");
  });
});
