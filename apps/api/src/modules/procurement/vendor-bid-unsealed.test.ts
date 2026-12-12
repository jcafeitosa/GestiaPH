// M43 CEO condition 3: amount_minor, currency and document_ref reach vendor_open_bid_countersigned only from the unseal
// result (the decrypted envelope), never from the request body or from a sealed row's columns. Three guards:
//   1. type level: an object literal cannot be typed as UnsealedBid (the brand is not exported; the expect-error
//      directive on the forged literal below makes tsc fail if the brand is removed);
//   2. source: the SQL call takes its four arguments from `revealed`, which is assigned from input.unseal(...);
//   3. source: unsealedBid(), the only constructor, has exactly one production call site: the unseal step.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { unsealedBid, type UnsealedBid } from "./vendor-bid-unsealed.ts";

const SRC_ROOT = join(import.meta.dir, "..", "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return name.endsWith(".ts") ? [path] : [];
  });
}

/** Line and block comments removed, so a comment that names the factory is not a call site. */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

describe("M43 CEO condition 3: countersignature values come from the unseal result only", () => {
  test("type guard: a plain object literal cannot be typed as UnsealedBid", () => {
    // tsc fails if this line stops being an error, i.e. if the brand is removed from UnsealedBid.
    // @ts-expect-error an object literal lacks the unseal brand: only unsealedBid() (the unseal step) builds an UnsealedBid
    const forged: UnsealedBid = { amountMinor: 1, currency: "COP", documentRef: "FORGED", commitment: "a".repeat(64) };
    expect(forged.documentRef).toBe("FORGED");
  });

  test("the unseal factory returns the values it was given, and no others", () => {
    const built = unsealedBid({ amount_minor: 450_000_000, currency: "COP", document_ref: "COT-1" }, "b".repeat(64));
    expect(built.amountMinor).toBe(450_000_000);
    expect(built.currency).toBe("COP");
    expect(built.documentRef).toBe("COT-1");
    expect(built.commitment).toBe("b".repeat(64));
  });

  test("vendor_open_bid_countersigned takes amount, currency, reference and commitment from `revealed`, the unseal result", () => {
    const src = readFileSync(join(import.meta.dir, "vendor-bid-drizzle-repository.ts"), "utf8");
    const start = src.indexOf("select vendor_open_bid_countersigned(");
    expect(start).toBeGreaterThan(-1);
    const end = src.indexOf(")`", start);
    expect(end).toBeGreaterThan(start);
    const block = src.slice(start, end);
    // The arguments in call order: copropertyId, bidId, countersigner, role, then the four values. The first four come
    // from the session and the route (tenant, input.bidId); only the last four are the opening's values.
    const args = [...block.matchAll(/\$\{([^}]+)\}/g)].map((m) => m[1]);
    expect(args.slice(-4)).toEqual(["revealed.amountMinor", "revealed.currency", "revealed.documentRef", "revealed.commitment"]);
    expect(args.slice(0, 4)).not.toContain("revealed.amountMinor");
    expect(block).not.toMatch(/\$\{(sealed|row|body|request)/);
    // And `revealed` is assigned from the unseal step, nowhere else.
    expect(src).toContain("revealed = input.unseal(sealed)");
  });

  test("unsealedBid() has one production call site: the unseal step in vendor-bid-use-cases.ts", () => {
    const callers = sourceFiles(SRC_ROOT)
      .filter((file) => !file.endsWith(".test.ts"))
      .filter((file) => stripComments(readFileSync(file, "utf8")).includes("unsealedBid("))
      .map((file) => relative(SRC_ROOT, file))
      .sort();
    expect(callers).toEqual(["modules/procurement/vendor-bid-unsealed.ts", "modules/procurement/vendor-bid-use-cases.ts"]);
  });
});
