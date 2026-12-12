// Rendición (M32) and transparency-portal state has no persistence yet. Until the M32 migration lands (CTO allocates
// the number), the routes that depend on it answer 501 in every environment. No fixture data is served, not even in
// development: a fake rendición period would look like real accounts to the council.
export function persistenceNotImplementedResponse(): Response {
  return Response.json(
    {
      error: "not_implemented_persistence",
      message: "Esta función aún no está disponible.",
    },
    { status: 501 },
  );
}
