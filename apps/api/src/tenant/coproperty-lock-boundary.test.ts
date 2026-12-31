// #286 (review 16/12): clean cutover, no re-exports. lockCoproperty lives in tenant/coproperty-lock.ts and every
// caller imports it from there. A module that re-exports it keeps a second entry point alive, so this guard fails.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, test } from "bun:test";

const SRC = resolve(import.meta.dir, "..");
const LOCK_MODULE = resolve(SRC, "tenant/coproperty-lock.ts");

function sourceFiles(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const full = join(dir, name);
		if (statSync(full).isDirectory()) return sourceFiles(full);
		return name.endsWith(".ts") && !name.endsWith(".d.ts") ? [resolve(full)] : [];
	});
}

describe("lockCoproperty boundary (#286)", () => {
	test("no module re-exports lockCoproperty (clean cutover, no shims)", () => {
		const offenders: string[] = [];
		for (const file of sourceFiles(SRC)) {
			if (file === LOCK_MODULE) continue;
			const source = readFileSync(file, "utf8");
			// A named re-export and a star re-export both expose the name to other modules.
			const reexport = /\bexport\s*\{[^}]*\blockCoproperty\b[^}]*\}\s*from\b/g;
			const star = /\bexport\s*\*\s*from\s*["'][^"']*coproperty-lock(?:\.ts)?["']/g;
			if (reexport.test(source) || star.test(source)) {
				offenders.push(relative(SRC, file));
			}
		}
		expect(offenders).toEqual([]);
	});

	test("every import of lockCoproperty comes from tenant/coproperty-lock.ts", () => {
		const offenders: string[] = [];
		for (const file of sourceFiles(SRC)) {
			if (file === LOCK_MODULE) continue;
			const source = readFileSync(file, "utf8");
			for (const match of source.matchAll(/\bimport\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)) {
				if (!/\blockCoproperty\b/.test(match[1]!)) continue;
				const specifier = match[2]!;
				const target = resolve(dirname(file), specifier);
				const resolved = target.endsWith(".ts") ? target : `${target}.ts`;
				if (resolved !== LOCK_MODULE) {
					offenders.push(`${relative(SRC, file)} -> ${specifier}`);
				}
			}
		}
		expect(offenders).toEqual([]);
	});
});
