/**
 * Span and metric attributes for tenant-scoped telemetry (G-OBS-DASHBOARD, PLAT-21).
 * `gestiaph.coproperty_id` lets traces be filtered by tenant without reading personal data.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const COPROPERTY_ID_ATTRIBUTE = "gestiaph.coproperty_id";

/** Returns the tenant attribute, or an empty object when the id is missing or not a UUID (never a guess). */
export function tenantSpanAttributes(copropertyId: string | null | undefined): Record<string, string> {
  if (!copropertyId || !UUID_RE.test(copropertyId)) return {};
  return { [COPROPERTY_ID_ATTRIBUTE]: copropertyId.toLowerCase() };
}
