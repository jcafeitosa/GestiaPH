import { getVendorBidByToken } from "../domain/dev-fixtures.ts";

/** GET /v1/public/vendor-bids/:token — M43 extranet stub (no session). */
export function handlePublicVendorBid(token: string): Response {
  const session = getVendorBidByToken(token);
  if (!session) {
    return Response.json(
      {
        error: "bid_not_found",
        message: "Enlace de cotización inválido o vencido.",
      },
      { status: 404 },
    );
  }

  return Response.json({
    title: session.title,
    closes_at: session.closes_at,
    coproperty_id: session.copropertyId,
    _note: "Stub E1 — envío de propuesta en slice posterior.",
  });
}