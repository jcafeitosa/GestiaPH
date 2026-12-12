import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

// One error body for every route: { error: "<snake_case_code>", message: "<es-CO text>" }, see
// packages/contracts/src/errors.ts. This scan reads the non-test sources under apps/api/src and fails on the
// two legacy shapes that must not come back: camelCase codes (`error: "forbiddenRole"`) and the message key of
// the old OpenBot/MCP tool body (`message_es_co`). Response bodies are checked at runtime by the route suites.

const SRC = resolve(import.meta.dir, "..");
const CAMEL_CASE_ERROR_CODE = /\berror:\s*["'][a-z]+[A-Z][A-Za-z0-9]*["']/;
const LEGACY_MESSAGE_KEY = /message_es_co/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [path] : [];
  });
}

function offendersOf(pattern: RegExp, files: string[]): string[] {
  return files.flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .flatMap((line, index) => (pattern.test(line) ? [`${relative(SRC, file)}:${index + 1}`] : [])),
  );
}

describe("error body format: static scan of non-test sources", () => {
  const files = sourceFiles(SRC);

  test("the scan reads the api sources", () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files.some((file) => file.endsWith("tenant/errors.ts"))).toBe(true);
  });

  test("no error code is camelCase: use snake_case (error: \"forbidden_role\")", () => {
    expect(offendersOf(CAMEL_CASE_ERROR_CODE, files)).toEqual([]);
  });

  test("no legacy message_es_co key: tool and MCP errors use { error, message }", () => {
    expect(offendersOf(LEGACY_MESSAGE_KEY, files)).toEqual([]);
  });
});
