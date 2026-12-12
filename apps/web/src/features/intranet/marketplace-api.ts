import {
  vitrineContactRequestResultSchema,
  vitrineProfessionalPageSchema,
  vitrineReviewPageSchema,
  type VitrineContactRequestBody,
  type VitrineContactRequestResult,
  type VitrineProfessionalPage,
  type VitrineReviewPage,
} from "@gestiaph/contracts/vitrine";
import { ApiError, apiGet, apiPost } from "@/api/client.ts";

export type { VitrineContactRequestResult, VitrineProfessionalPage, VitrineReviewPage };

// The marketplace data belongs to M27 (single source). These helpers only call its F5 routes.
const base = (copropertyId: string) => `/v1/coproperties/${encodeURIComponent(copropertyId)}/vitrine/professionals`;

function query(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) search.set(k, v);
  const s = search.toString();
  return s ? `?${s}` : "";
}

/** True when the M27 routes are not served (module not deployed yet): the UI shows "no disponible". */
export function isMarketplaceUnavailable(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 404 || err.status === 501);
}

export async function fetchProfessionalsPage(
  copropertyId: string,
  args: { categoryCode?: string; areaCode?: string; cursor?: string },
): Promise<VitrineProfessionalPage> {
  const raw = await apiGet(
    `${base(copropertyId)}${query({ category_code: args.categoryCode, area_code: args.areaCode, cursor: args.cursor, limit: "20" })}`,
  );
  return vitrineProfessionalPageSchema.parse(raw);
}

export async function fetchReviewsPage(
  copropertyId: string,
  profileId: string,
  args: { cursor?: string },
): Promise<VitrineReviewPage> {
  const raw = await apiGet(
    `${base(copropertyId)}/${encodeURIComponent(profileId)}/reviews${query({ cursor: args.cursor, limit: "20" })}`,
  );
  return vitrineReviewPageSchema.parse(raw);
}

/** `idempotencyKey` must be a UUID that stays the same across retries of the same attempt. */
export async function sendContactRequest(
  copropertyId: string,
  profileId: string,
  body: Pick<VitrineContactRequestBody, "channel">,
  idempotencyKey: string,
): Promise<VitrineContactRequestResult> {
  const payload: VitrineContactRequestBody = { channel: body.channel, origin: "intranet_ficha" };
  const raw = await apiPost(`${base(copropertyId)}/${encodeURIComponent(profileId)}/contact-requests`, payload, {
    headers: { "Idempotency-Key": idempotencyKey },
  });
  return vitrineContactRequestResultSchema.parse(raw);
}
