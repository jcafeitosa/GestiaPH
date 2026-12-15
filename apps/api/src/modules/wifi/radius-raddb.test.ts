// RF-180 (#452): the shipped raddb is ours, not the image defaults. Guards: no upstream
// default secret anywhere in infra/radius, no active client secret in clients.conf
// (provisioning writes per-NAS blocks), and the REST module targets the internal API.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const RADDB = resolve(import.meta.dir, "../../../../../infra/radius");

function readTree(rel: string): string {
  const abs = join(RADDB, rel);
  const out: string[] = [];
  for (const entry of readdirSync(abs, { withFileTypes: true })) {
    if (entry.isDirectory()) out.push(readTree(join(rel, entry.name)));
    else out.push(readFileSync(join(abs, entry.name), "utf8"));
  }
  return out.join("\n");
}

describe("shipped raddb (infra/radius)", () => {
  const all = readTree(".");

  test("no upstream default secret is present anywhere", () => {
    expect(all).not.toContain("testing123");
  });

  test("clients.conf ships no active secret (per-NAS blocks are provisioned, never committed)", () => {
    const clients = readFileSync(join(RADDB, "clients.conf"), "utf8");
    const activeSecrets = clients
      .split("\n")
      .filter((line) => !line.trim().startsWith("#"))
      .filter((line) => /secret\s*=/.test(line));
    expect(activeSecrets).toEqual([]);
  });

  test("the REST module targets the internal authorize endpoint and fails closed at boot", () => {
    const rest = readFileSync(join(RADDB, "mods-available/rest"), "utf8");
    expect(rest).toContain("/v1/internal/radius/%{NAS-Identifier}/authorize");
    expect(rest).toContain("start = 0");
  });

  test("the default site delegates authorization and defines no local user database", () => {
    const site = readFileSync(join(RADDB, "sites-enabled/default"), "utf8");
    const active = site
      .split("\n")
      .filter((line) => !line.trim().startsWith("#"))
      .join("\n");
    expect(active).toContain("rest");
    expect(active).not.toMatch(/^\s*(pap|files|unix)\s*$/m);
  });
});
