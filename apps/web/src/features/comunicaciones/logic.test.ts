import { describe, expect, test } from "bun:test";
import { announcementCapabilities, type Announcement } from "./api.ts";
import { draftAudience, draftValid, sortAnnouncements, type AnnouncementDraft } from "./logic.ts";

const item = (layer: string, published_at: string): Announcement => ({
  id: "11111111-2222-4333-8444-555555555555",
  layer,
  title: "Aviso",
  body: "Contenido",
  audience: { kind: "conjunto" },
  crisis_category: null,
  justification: null,
  approved_by: null,
  published_at,
  created_at: published_at,
});

const draft = (over: Partial<AnnouncementDraft>): AnnouncementDraft => ({
  title: "Corte de agua",
  body: "Mañana de 8 a 12.",
  layer: "informativo",
  audienceKind: "conjunto",
  tower: "",
  unitId: "",
  justification: "",
  approverId: "",
  canPublishCrisis: false,
  ...over,
});

describe("announcements console rules", () => {
  test("capabilities mirror M6 §3: admin and presidente publish, crisis admin only", () => {
    expect(announcementCapabilities(["admin_ph"])).toEqual({ canPublish: true, canPublishCrisis: true });
    expect(announcementCapabilities(["presidente_consejo"])).toEqual({ canPublish: true, canPublishCrisis: false });
    expect(announcementCapabilities(["residente"]).canPublish).toBe(false);
  });
  test("crisis and urgent first, then newest", () => {
    const sorted = sortAnnouncements([
      item("informativo", "2026-12-12T15:00:00Z"),
      item("urgente", "2026-12-12T10:00:00Z"),
      item("crisis", "2026-12-12T09:00:00Z"),
      item("informativo", "2026-12-12T16:00:00Z"),
    ]);
    expect(sorted.map((a) => a.layer)).toEqual(["crisis", "urgente", "informativo", "informativo"]);
    expect(sorted[2].published_at).toBe("2026-12-12T16:00:00Z");
  });
  test("draft validation mirrors the API rules", () => {
    expect(draftValid(draft({}))).toBe(true);
    expect(draftValid(draft({ title: " " }))).toBe(false);
    expect(draftValid(draft({ audienceKind: "torre" }))).toBe(false);
    expect(draftValid(draft({ audienceKind: "torre", tower: "A" }))).toBe(true);
    expect(draftValid(draft({ audienceKind: "unidad" }))).toBe(false);
    expect(draftValid(draft({ layer: "crisis", justification: "Incendio" }))).toBe(false);
    expect(draftValid(draft({ layer: "crisis", justification: "Incendio", canPublishCrisis: true }))).toBe(false);
    expect(
      draftValid(draft({ layer: "crisis", justification: "Incendio", approverId: "u-2", canPublishCrisis: true })),
    ).toBe(true);
    expect(draftValid(draft({ layer: "crisis", approverId: "u-2", canPublishCrisis: true }))).toBe(false);
  });
  test("audience payload per kind", () => {
    expect(draftAudience(draft({}))).toEqual({ kind: "conjunto" });
    expect(draftAudience(draft({ audienceKind: "torre", tower: " B " }))).toEqual({ kind: "torre", tower: "B" });
    expect(draftAudience(draft({ audienceKind: "unidad", unitId: "u1" }))).toEqual({ kind: "unidad", unitId: "u1" });
  });
});
