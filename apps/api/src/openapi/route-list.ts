import { ROUTE_CATALOG } from "./catalog.ts";

/**
 * Route map served by GET /v1 in development/test, generated from ROUTE_CATALOG (the single source the
 * OpenAPI builder and the contract suites already read). Groups every catalog key by its tag, sorted, so
 * the list can never drift from the catalog the way the old hand-written map in app.ts did (RF-171, #443).
 * Each entry is the exact catalog key: "METHOD /path/:param".
 */
export function buildRouteList(): Record<string, string[]> {
  const byTag = new Map<string, string[]>();
  for (const key of Object.keys(ROUTE_CATALOG).sort()) {
    const tag = ROUTE_CATALOG[key]?.tag;
    if (tag === undefined) continue;
    const entries = byTag.get(tag);
    if (entries === undefined) byTag.set(tag, [key]);
    else entries.push(key);
  }
  return Object.fromEntries([...byTag.entries()].sort(([a], [b]) => a.localeCompare(b)));
}
