// Marks the bun test runtime. test/preload.ts (bunfig [test] preload, loaded only by bun test) calls markBunTestRuntime().
// Only this flag selects TEST_DATABASE_URL. NODE_ENV does not: `NODE_ENV=test bun run db:migrate` acts on DATABASE_URL.
// Kept free of env.ts imports so the preload can set the flag before anything else loads.
const FLAG = "__gestiaphBunTest";

export function markBunTestRuntime(): void {
  (globalThis as Record<string, unknown>)[FLAG] = true;
}

export function isBunTestRuntime(): boolean {
  return (globalThis as Record<string, unknown>)[FLAG] === true;
}
