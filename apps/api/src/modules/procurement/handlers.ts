import { getVendorBidByToken } from "../domain/dev-fixtures.ts";

/**
 * GET /v1/public/vendor-bids/:token — M43 extranet (no session).
 * No bid summary is served yet: the token is only checked for existence and closing date.
 * Outside development/test the lookup finds nothing, so the answer is the same 404 as for an unknown token.
 * Open bids answer 501 until the extranet reads real persisted bids.
 */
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

  if (Date.parse(session.closes_at) < Date.now()) {
    return Response.json(
      {
        error: "bid_closed",
        message: "La cotización ya cerró.",
      },
      { status: 410 },
    );
  }

  return Response.json(
    {
      error: "not_implemented",
      message: "Envío de cotizaciones aún no está disponible.",
    },
    { status: 501 },
  );
}
