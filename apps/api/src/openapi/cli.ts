// Generates docs/api/openapi.json, or with --check verifies the committed file is current.
// Run from apps/api under the test preload so the spec does not depend on the environment:
//   bun --preload ./test/preload.ts src/openapi/cli.ts [--check]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { createApp } from "../app.ts";
import { buildOpenApiSpec, operationKeys, serializeSpec } from "./build-spec.ts";

const OUTPUT = resolve(import.meta.dir, "../../../../docs/api/openapi.json");
const DRIFT_MESSAGE = "OpenAPI drift: run `bun run openapi:generate` and commit docs/api/openapi.json";

function committedKeys(text: string): Set<string> {
  try {
    return operationKeys(JSON.parse(text));
  } catch {
    return new Set();
  }
}

async function main(): Promise<number> {
  const check = process.argv.includes("--check");
  const text = serializeSpec(await buildOpenApiSpec(createApp()));

  if (!check) {
    mkdirSync(dirname(OUTPUT), { recursive: true });
    writeFileSync(OUTPUT, text);
    console.log(`OpenAPI spec written to ${relative(process.cwd(), OUTPUT)}`);
    return 0;
  }

  const committed = existsSync(OUTPUT) ? readFileSync(OUTPUT, "utf8") : null;
  if (committed === text) {
    console.log("OpenAPI spec is up to date");
    return 0;
  }

  console.error(DRIFT_MESSAGE);
  if (committed === null) {
    console.error("  docs/api/openapi.json is missing");
    return 1;
  }
  const before = committedKeys(committed);
  const after = operationKeys(JSON.parse(text));
  for (const key of [...after].filter((k) => !before.has(k)).sort()) console.error(`  + ${key}`);
  for (const key of [...before].filter((k) => !after.has(k)).sort()) console.error(`  - ${key}`);
  return 1;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
