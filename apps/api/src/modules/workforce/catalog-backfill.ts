// One-off backfill of the M52 workforce catalog for existing coproperties (operator-run, production
// included). Idempotent: running it twice inserts nothing the second time.
//
//   bun run workforce:catalog-backfill <coproperty-id>...
//
// Ids are explicit arguments, like vendor:bid-integrity: enumerating every coproperty would need a
// system-level read across tenants, which this job deliberately does not add (no migration, no new
// SECURITY DEFINER function). The operator lists the coproperties of the environment. Exit 1 when
// any coproperty failed; the others still ran. Product gate: run this before enabling the personal
// screen in production.
import { backfillWorkforceCatalog } from "./catalog.ts";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

if (import.meta.main) {
  const copropertyIds = process.argv.slice(2);
  if (copropertyIds.length === 0 || !copropertyIds.every((id) => UUID_PATTERN.test(id))) {
    console.error("usage: workforce:catalog-backfill <coproperty-id>...");
    process.exit(2);
  }
  try {
    const results = await backfillWorkforceCatalog(copropertyIds);
    // Ids and counts only: no tenant fields.
    console.log(JSON.stringify({ coproperties: results.length, results }));
  } catch (err) {
    console.error(err instanceof Error ? err.message : "workforce catalog backfill failed");
    process.exit(1);
  }
}
