// Pure rules for the M6 announcements console, shared by the page and its tests.
import type { Announcement, AnnouncementAudience, AnnouncementLayer } from "./api.ts";

const LAYER_RANK: Record<string, number> = { crisis: 0, urgente: 1, informativo: 2 };

/** Crisis and urgent first, then newest first: the resident reads what matters on top. */
export function sortAnnouncements(items: readonly Announcement[]): Announcement[] {
  return [...items].sort(
    (a, b) =>
      (LAYER_RANK[a.layer] ?? 3) - (LAYER_RANK[b.layer] ?? 3) ||
      b.published_at.localeCompare(a.published_at),
  );
}

export type AnnouncementDraft = {
  title: string;
  body: string;
  layer: AnnouncementLayer;
  audienceKind: AnnouncementAudience["kind"];
  tower: string;
  unitId: string;
  justification: string;
  approverId: string;
  canPublishCrisis: boolean;
};

/** Mirrors announcement-rules.ts: crisis is admin-only with justification and approver; torre/unidad need their target. */
export function draftValid(draft: AnnouncementDraft): boolean {
  if (draft.title.trim() === "" || draft.title.trim().length > 160) return false;
  if (draft.body.trim() === "" || draft.body.trim().length > 4000) return false;
  if (draft.audienceKind === "torre" && draft.tower.trim() === "") return false;
  if (draft.audienceKind === "unidad" && draft.unitId === "") return false;
  if (draft.layer === "crisis") {
    if (!draft.canPublishCrisis) return false;
    if (draft.justification.trim() === "" || draft.justification.trim().length > 500) return false;
    if (draft.approverId.trim() === "" || draft.approverId.trim().length > 128) return false;
  }
  return true;
}

export function draftAudience(draft: AnnouncementDraft): AnnouncementAudience {
  if (draft.audienceKind === "torre") return { kind: "torre", tower: draft.tower.trim() };
  if (draft.audienceKind === "unidad") return { kind: "unidad", unitId: draft.unitId };
  return { kind: "conjunto" };
}
