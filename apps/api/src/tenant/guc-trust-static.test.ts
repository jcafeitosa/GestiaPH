// ADR-036 option A, static half. Fails when app code sets a tenant GUC (app.*) outside the allow-list.
// Scans every non-test source file for string and template literals (comments are skipped, reads such as
// current_setting in schema.ts do not count). This is a lexical scan, not a full parser: it needs no database and no
// compiler API. Runs without a database.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "bun:test";

const SRC = join(import.meta.dir, "..");

// Only the middleware may set tenant GUC. Each exception is listed with its reason; the test also fails if an entry
// no longer matches, so this list cannot go stale.
const ALLOWED: Record<string, string> = {
  "tenant/rls.ts": "tenant middleware: the only production setter of app.user_id, app.coproperty_id, app.management_company_id",
  "modules/procurement/vendor-bid-drizzle-repository.ts":
    "M43 countersign: sets app.user_id to the session user for the opener lock and the countersign call (tenant scope only, never proof; CISO 2026-12-11).",
  "tenant/owner-write.ts":
    "owner-only root inserts (migration 0084). Runs with the owner role, never with gestiaph_app. Replaced by B' (ADR-036 stage 2).",
  "tenant/cross-tenant-probe.ts": "test harness for the cross-tenant probes. Not on the request path.",
  "modules/governance/fixture-store.ts":
    "resetApprovalFixtures (test and dev only): sets the coproperty scope on the owner connection to seed the dev coproperties and clear the M36 fixtures. Request paths use withTenantContext; the reset is guarded by assertOwnerHelperAllowed and never imported by a request handler.",
  "modules/signatures/fixture-store.ts":
    "resetSignFixtures (test and dev only): sets the coproperty scope on the owner connection to clear the M36 fixtures. Every request path uses withTenantContext; the reset is never imported by a request handler.",
  // RF-101 (#373) allowlist review: this entry was missing and the guard was red on main.
  "edge/pairing-service.ts":
    "pre-tenant edge pairing (ADR-031, M71): sets only the capability GUCs app.edge_announce_code_hash / app.edge_announce_poll_token_hash that the edge_announce policy admits (migration 0129); never app.coproperty_id or app.user_id. The claim path runs in withTenantContext.",
};

const SET_CALL = /set_config\s*\(\s*'app\./i;
const SET_STMT = /\bSET\s+(LOCAL\s+|SESSION\s+)?app\./i;
// A set_config call whose key is not a literal cannot be audited, so it is flagged too.
const DYNAMIC_SET = /set_config\s*\(\s*(?!')/i;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return name.endsWith(".ts") && !name.endsWith(".test.ts") ? [full] : [];
  });
}

// Lexical scan: returns the text of each string and template literal with its line. Comments are skipped. Template
// substitutions (${...}) are code, so their inner literals are scanned as well.
function sqlTextsOf(file: string): { text: string; line: number }[] {
  const src = readFileSync(file, "utf8");
  const out: { text: string; line: number }[] = [];
  let line = 1;
  let i = 0;
  // Stack of open contexts: "code" for plain code and substitutions, "tpl" for a template body.
  const stack: Array<{ kind: "code" | "tpl"; depth: number }> = [{ kind: "code", depth: 0 }];
  const lineAt = (pos: number) => src.slice(0, pos).split("\n").length;
  const readQuoted = (quote: string): string => {
    let buf = "";
    i++;
    while (i < src.length && src.charAt(i) !== quote) {
      if (src.charAt(i) === "\\") {
        buf += src.charAt(i) + src.charAt(i + 1);
        i += 2;
        continue;
      }
      if (src.charAt(i) === "\n") line++;
      buf += src[i++];
    }
    i++;
    return buf;
  };
  while (i < src.length) {
    const top = stack[stack.length - 1]!;
    const c = src.charAt(i);
    if (top.kind === "tpl") {

      const startLine = lineAt(i);
      let buf = "";
      while (i < src.length && src.charAt(i) !== "`" && !(src.charAt(i) === "$" && src.charAt(i + 1) === "{")) {
        if (src.charAt(i) === "\\") {
          buf += src.charAt(i) + src.charAt(i + 1);
          i += 2;
          continue;
        }
        buf += src[i++];
      }
      out.push({ text: buf, line: startLine });

      if (src.charAt(i) === "`") {
        stack.pop();
        i++;
      } else if (src.charAt(i) === "$") {
        stack.push({ kind: "code", depth: 0 });
        i += 2;
      }
      continue;
    }
    if (c === "/" && src.charAt(i + 1) === "/") {
      while (i < src.length && src.charAt(i) !== "\n") i++;
      continue;
    }
    if (c === "/" && src.charAt(i + 1) === "*") {
      const endIdx = src.indexOf("*/", i + 2);
      const stop = endIdx === -1 ? src.length : endIdx + 2;
      line += src.slice(i, stop).split("\n").length - 1;
      i = stop;
      continue;
    }
    if (c === "\n") {
      line++;
      i++;
      continue;
    }
    if (c === "'" || c === '"') {
      const startLine = line;
      const text = readQuoted(c);
      out.push({ text, line: startLine });
      continue;
    }
    if (c === "`") {
      stack.push({ kind: "tpl", depth: 0 });
      i++;
      continue;
    }
    if (c === "{") top.depth++;
    if (c === "}") {
      if (top.depth === 0 && stack.length > 1) {
        // Closing a template substitution: back to the template body.
        stack.pop();
        i++;
        continue;
      }
      top.depth--;
    }
    i++;
  }
  return out;
}

const rel = (file: string) => relative(SRC, file).split("\\").join("/");

describe("ADR-036 static: only the middleware sets tenant GUC", () => {
  const files = sourceFiles(SRC);
  const hits = new Map<string, number[]>();
  for (const file of files) {
    for (const { text, line } of sqlTextsOf(file)) {
      if (SET_CALL.test(text) || SET_STMT.test(text) || DYNAMIC_SET.test(text)) {
        const key = rel(file);
        hits.set(key, [...(hits.get(key) ?? []), line]);
      }
    }
  }

  test("no tenant GUC is set outside the allow-list", () => {
    const offenders = [...hits.entries()].filter(([file]) => !(file in ALLOWED));
    expect(offenders.map(([file, lines]) => `${file}:${lines.join(",")}`)).toEqual([]);
  });

  test("every allow-list entry still sets a GUC (no stale exceptions)", () => {
    const stale = Object.keys(ALLOWED).filter((file) => !hits.has(file));
    expect(stale).toEqual([]);
  });

  test("the scan sees the middleware (guards against an empty scan)", () => {
    expect(hits.has("tenant/rls.ts")).toBe(true);
    expect(files.length).toBeGreaterThan(50);
  });
});
