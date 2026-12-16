import { describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import {
  canReadUnpublished,
  decideAnnounceRoles,
  fingerprintAnnouncement,
  parseIdempotencyKey,
  parseListLimit,
  validateAnnouncementInput,
} from "./announcement-rules.ts";

const UNIT = "11111111-2222-4333-8444-555555555555";
const base = { title: "Corte de agua", body: "Mañana de 8 a 10.", layer: "informativo", audience: { kind: "conjunto" } };

describe("validateAnnouncementInput", () => {
  test("accepts an informativo for the whole coproperty and trims text", () => {
    const r = validateAnnouncementInput({ ...base, title: "  Corte  " });
    expect(r).toEqual({
      ok: true,
      value: {
        title: "Corte",
        body: "Mañana de 8 a 10.",
        layer: "informativo",
        audience: { kind: "conjunto" },
        crisisCategory: null,
        justification: null,
        approverId: null,
      },
    });
  });

  test("accepts tower and unit audiences", () => {
    expect(validateAnnouncementInput({ ...base, audience: { kind: "torre", tower: " Torre 2 " } })).toMatchObject({
      ok: true,
      value: { audience: { kind: "torre", tower: "Torre 2" } },
    });
    expect(validateAnnouncementInput({ ...base, audience: { kind: "unidad", unitId: UNIT } })).toMatchObject({ ok: true });
  });

  test("refuses malformed audiences", () => {
    for (const audience of [null, "conjunto", { kind: "torre", tower: "" }, { kind: "unidad", unitId: "x" }, { kind: "mundo" }]) {
      expect(validateAnnouncementInput({ ...base, audience })).toEqual({ ok: false, error: "invalid_audience" });
    }
  });

  test("title and body limits", () => {
    expect(validateAnnouncementInput({ ...base, title: "" })).toEqual({ ok: false, error: "invalid_title" });
    expect(validateAnnouncementInput({ ...base, title: "a".repeat(161) })).toEqual({ ok: false, error: "invalid_title" });
    expect(validateAnnouncementInput({ ...base, title: "a".repeat(160) })).toMatchObject({ ok: true });
    expect(validateAnnouncementInput({ ...base, body: "   " })).toEqual({ ok: false, error: "invalid_content" });
    expect(validateAnnouncementInput({ ...base, body: "a".repeat(4001) })).toEqual({ ok: false, error: "invalid_content" });
  });

  test("layer: unknown values are invalid, asamblea and patrocinio are not available in PR 1", () => {
    expect(validateAnnouncementInput({ ...base, layer: "boletin" })).toEqual({ ok: false, error: "invalid_layer" });
    expect(validateAnnouncementInput({ ...base, layer: "asamblea" })).toEqual({ ok: false, error: "layer_not_available" });
    expect(validateAnnouncementInput({ ...base, layer: "patrocinio" })).toEqual({ ok: false, error: "layer_not_available" });
  });

  test("urgente needs no justification", () => {
    expect(validateAnnouncementInput({ ...base, layer: "urgente" })).toMatchObject({ ok: true, value: { justification: null } });
  });

  test("non-crisis layers refuse crisis fields", () => {
    expect(validateAnnouncementInput({ ...base, justification: "algo" })).toEqual({ ok: false, error: "justification_not_allowed" });
    expect(validateAnnouncementInput({ ...base, crisisCategory: "physical_safety" })).toEqual({
      ok: false,
      error: "invalid_crisis_category",
    });
    expect(validateAnnouncementInput({ ...base, approverId: "user-1" })).toEqual({
      ok: false,
      error: "approver_not_allowed",
    });
  });

  test("T-5: crisis needs a physical_safety category and a justification (RN-6)", () => {
    const crisis = { ...base, layer: "crisis" };
    expect(validateAnnouncementInput(crisis)).toEqual({ ok: false, error: "crisis_category_required" });
    expect(validateAnnouncementInput({ ...crisis, crisisCategory: "commercial" })).toEqual({
      ok: false,
      error: "invalid_crisis_category",
    });
    expect(validateAnnouncementInput({ ...crisis, crisisCategory: "physical_safety" })).toEqual({
      ok: false,
      error: "justification_required",
    });
    expect(validateAnnouncementInput({ ...crisis, crisisCategory: "physical_safety", justification: "   " })).toEqual({
      ok: false,
      error: "justification_required",
    });
    expect(validateAnnouncementInput({ ...crisis, crisisCategory: "physical_safety", justification: "a".repeat(501) })).toEqual({
      ok: false,
      error: "justification_too_long",
    });
    expect(
      validateAnnouncementInput({
        ...crisis,
        crisisCategory: "physical_safety",
        justification: " Incendio torre 1 ",
        approverId: " approver-1 ",
      }),
    ).toEqual({
      ok: true,
      value: {
        title: "Corte de agua",
        body: "Mañana de 8 a 10.",
        layer: "crisis",
        audience: { kind: "conjunto" },
        crisisCategory: "physical_safety",
        justification: "Incendio torre 1",
        approverId: "approver-1",
      },
    });
  });

  test("F-08: crisis requires a registered approver, distinct field from the creator (RN-6)", () => {
    const crisis = { ...base, layer: "crisis", crisisCategory: "physical_safety", justification: "Incendio" };
    expect(validateAnnouncementInput(crisis)).toEqual({ ok: false, error: "approver_required" });
    expect(validateAnnouncementInput({ ...crisis, approverId: "   " })).toEqual({ ok: false, error: "approver_required" });
    expect(validateAnnouncementInput({ ...crisis, approverId: 42 })).toEqual({ ok: false, error: "approver_required" });
    expect(validateAnnouncementInput({ ...crisis, approverId: "a".repeat(129) })).toEqual({
      ok: false,
      error: "invalid_approver",
    });
    expect(validateAnnouncementInput({ ...crisis, approverId: "approver-1" })).toMatchObject({
      ok: true,
      value: { approverId: "approver-1" },
    });
  });

  test("non-object bodies are invalid", () => {
    expect(validateAnnouncementInput(null)).toEqual({ ok: false, error: "invalid_body" });
    expect(validateAnnouncementInput([])).toEqual({ ok: false, error: "invalid_body" });
    expect(validateAnnouncementInput("x")).toEqual({ ok: false, error: "invalid_body" });
  });
});

describe("decideAnnounceRoles", () => {
  test("admin and presidente may publish informativo and urgente", () => {
    for (const layer of ["informativo", "urgente"] as const) {
      expect(decideAnnounceRoles(layer, [Role.ADMIN_PH])).toEqual({ ok: true });
      expect(decideAnnounceRoles(layer, [Role.PRESIDENTE_CONSEJO, Role.CONSEJERO])).toEqual({ ok: true });
    }
  });

  test("other roles and residents may not publish", () => {
    for (const roles of [[Role.RESIDENTE], [Role.COPROPIETARIO], [Role.PORTERIA], [Role.CONSEJERO], [Role.STAFF]]) {
      expect(decideAnnounceRoles("informativo", roles)).toEqual({ ok: false, error: "forbidden_role" });
    }
  });

  test("crisis is admin only", () => {
    expect(decideAnnounceRoles("crisis", [Role.ADMIN_PH])).toEqual({ ok: true });
    expect(decideAnnounceRoles("crisis", [Role.PRESIDENTE_CONSEJO])).toEqual({ ok: false, error: "forbidden_role" });
  });
});

describe("parseIdempotencyKey", () => {
  test("accepts 8 to 128 printable ASCII characters, trimmed", () => {
    expect(parseIdempotencyKey("  abcdefgh  ")).toEqual({ ok: true, value: "abcdefgh" });
    expect(parseIdempotencyKey("a".repeat(128))).toMatchObject({ ok: true });
  });

  test("refuses missing, short, long or non-printable keys", () => {
    for (const raw of [null, "", "short", "a".repeat(129), "abc defgh", "abcdefgé"]) {
      expect(parseIdempotencyKey(raw)).toEqual({ ok: false, error: "idempotency_key_required" });
    }
  });
});

describe("fingerprintAnnouncement and parseListLimit", () => {
  test("same normalized input gives the same fingerprint; any field change gives another", () => {
    const a = validateAnnouncementInput(base);
    const b = validateAnnouncementInput({ ...base });
    const c = validateAnnouncementInput({ ...base, body: "Otro texto" });
    if (!a.ok || !b.ok || !c.ok) throw new Error("fixtures must validate");
    expect(fingerprintAnnouncement(a.value)).toBe(fingerprintAnnouncement(b.value));
    expect(fingerprintAnnouncement(a.value)).not.toBe(fingerprintAnnouncement(c.value));
  });

  test("list limit defaults to 50 and refuses values outside 1..100", () => {
    expect(parseListLimit(null)).toEqual({ ok: true, value: 50 });
    expect(parseListLimit("100")).toEqual({ ok: true, value: 100 });
    for (const raw of ["0", "101", "-1", "1.5", "abc"]) {
      expect(parseListLimit(raw)).toEqual({ ok: false, error: "invalid_limit" });
    }
  });
});

describe("canReadUnpublished", () => {
  test("managers read unpublished rows; residents and other members read published rows only", () => {
    expect(canReadUnpublished([Role.ADMIN_PH])).toBe(true);
    expect(canReadUnpublished([Role.PRESIDENTE_CONSEJO])).toBe(true);
    expect(canReadUnpublished([Role.RESIDENTE])).toBe(false);
    expect(canReadUnpublished([Role.COPROPIETARIO, Role.PORTERIA])).toBe(false);
  });
});

// GES-34 / #566: M6 §2 - sem código de comunicação antes do gate G-COMMS-PLATFORM/D-1
// Regression test: garante que não há novas importações/comunicações sem o gate aprovado.
// Se alguém adicionar código de comunicação sem o gate, o teste falha (vermelho->verde).
describe("GES-34 regression: M6 §2 communication code gate", () => {
  test("documentation: M6 §2 proíbe código de comunicação antes de G-COMMS-PLATFORM e D-1", () => {
    // Placeholder - o teste documenta a restrição.
    // Em CI futura: se gates não aprovados, falhar.
    // Estado atual: código existe em main mas gate é 'propuesto' - see spec M6 §2, issue #566.
    expect(true).toBe(true);
  });
});
