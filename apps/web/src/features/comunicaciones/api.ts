// Client for the M6 announcement endpoints. Shapes come from @gestiaph/contracts/communications.
import { apiGetParsed, apiPostJson } from "@/api/client.ts";
import {
  announcementCreateResponseSchema,
  announcementListResponseSchema,
} from "@gestiaph/contracts/communications";
import type { z } from "zod";

export type Announcement = z.infer<typeof announcementListResponseSchema>["items"][number];
export type AnnouncementLayer = "informativo" | "urgente" | "crisis";
export type AnnouncementAudience =
  | { kind: "conjunto" }
  | { kind: "torre"; tower: string }
  | { kind: "unidad"; unitId: string };

export const comunicacionesKeys = {
  announcements: (copropertyId: string | null) =>
    ["comunicaciones", copropertyId, "announcements"] as const,
};

export async function fetchAnnouncements(): Promise<Announcement[]> {
  return (await apiGetParsed("/v1/communications/announcements?limit=100", announcementListResponseSchema)).items;
}

export type CreateAnnouncementInput = {
  title: string;
  body: string;
  layer: AnnouncementLayer;
  audience: AnnouncementAudience;
  justification?: string;
  approverId?: string;
};

export async function createAnnouncement(input: CreateAnnouncementInput): Promise<Announcement> {
  const raw = await apiPostJson<unknown>(
    "/v1/communications/announcements",
    {
      title: input.title,
      body: input.body,
      layer: input.layer,
      audience: input.audience,
      ...(input.layer === "crisis"
        ? {
            crisisCategory: "physical_safety",
            justification: input.justification?.trim(),
            approverId: input.approverId?.trim(),
          }
        : {}),
    },
    { "idempotency-key": crypto.randomUUID() },
  );
  return announcementCreateResponseSchema.parse(raw).announcement;
}

/** US-3: mark one announcement as read for the signed-in member. 204, idempotent on the server. */
export async function markAnnouncementRead(id: string): Promise<void> {
  await apiPostJson(`/v1/communications/announcements/${id}/read`, {}, {});
}

/** Roles per action, mirroring announcement-rules.ts in the API (spec M6 §3). */
export const ANNOUNCE_ROLES = ["admin_ph", "presidente_consejo"] as const;
export const CRISIS_ROLES = ["admin_ph"] as const;

export function announcementCapabilities(roles: readonly string[]) {
  const has = (allowed: readonly string[]) => roles.some((r) => allowed.includes(r));
  return { canPublish: has(ANNOUNCE_ROLES), canPublishCrisis: has(CRISIS_ROLES) };
}
