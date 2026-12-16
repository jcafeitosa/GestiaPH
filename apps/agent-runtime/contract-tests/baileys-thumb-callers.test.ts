import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// Guard for #1007 (revert of the #989 vendor change, Segurança finding).
// The Baileys vendor code builds video thumbnails by running ffmpeg. Its input
// path must always be a value the library generated itself (encryptedStream
// output and generateMessageIDV2), never a value taken from the WhatsApp
// message (file name, mime, url). The #1007 revert restores exec(cmd) with
// string interpolation, so a caller that passes message data would turn into
// shell injection. This test reads the vendor source (read-only, nothing is
// modified) and fails when a call site changes. No mocks: it checks the real
// files on disk.

const VENDOR_SRC = resolve(import.meta.dir, "../upstream/packages/whatsapp/vendor/baileys/src");

type Sources = Record<string, string>;

// Expected call sites: the only places allowed to call the thumbnail helpers,
// with the exact text of the arguments that must be passed.
const ALLOWED_CALLS = [
	{ file: "Utils/messages.ts", callee: "generateThumbnail", arg0: "originalFilePath!" },
	{ file: "Utils/messages-media.ts", callee: "extractVideoThumb", arg0: "file", arg1: "imgFilename" }
];

// The values that feed the ffmpeg path must come from these generators.
const GENERATED_DEFINITIONS = [
	{
		file: "Utils/messages-media.ts",
		pattern: /const imgFilename = join\(getTmpFilesDirectory\(\), generateMessageIDV2\(\) \+ '\.jpg'\)/
	},
	{
		file: "Utils/messages-media.ts",
		pattern: /originalFilePath = join\(getTmpFilesDirectory\(\), mediaType \+ generateMessageIDV2\(\) \+ '-original'\)/
	}
];

function readVendorSources(root = VENDOR_SRC): Sources {
	const sources: Sources = {};
	for (const rel of readdirSync(root, { recursive: true }) as string[]) {
		if (!rel.endsWith(".ts")) continue;
		sources[rel] = readFileSync(resolve(root, rel), "utf8");
	}
	return sources;
}

const CALL_SITE = /(?<!function\s)\b(generateThumbnail|extractVideoThumb)\s*\(/g;

// Returns human-readable violations. An empty array means the guard holds.
function checkThumbCallers(sources: Sources): string[] {
	const violations: string[] = [];
	const found = new Set<string>();

	for (const [file, text] of Object.entries(sources)) {
		for (const match of text.matchAll(CALL_SITE)) {
			const callee = match[1]!;
			const args = text.slice(match.index! + match[0].length - 1); // starts at "("
			const arg0 = /^\(\s*([^,]+?)\s*,/.exec(args)?.[1];
			const arg1 = /^\(\s*[^,]+?\s*,\s*([^,]+?)\s*,/.exec(args)?.[1];
			const allowed = ALLOWED_CALLS.find((a) => a.file === file && a.callee === callee);

			if (!allowed) {
				violations.push(`${file}: unexpected call to ${callee}(${arg0 ?? "?"}) — not in the allowlist`);
				continue;
			}
			found.add(`${file}|${callee}`);
			if (arg0 !== allowed.arg0) {
				violations.push(`${file}: ${callee} first argument is "${arg0}", expected "${allowed.arg0}"`);
			}
			if (allowed.arg1 !== undefined && arg1 !== allowed.arg1) {
				violations.push(`${file}: ${callee} second argument is "${arg1}", expected "${allowed.arg1}"`);
			}
		}
	}

	for (const allowed of ALLOWED_CALLS) {
		if (!found.has(`${allowed.file}|${allowed.callee}`)) {
			violations.push(`${allowed.file}: expected call to ${allowed.callee} is missing`);
		}
	}

	for (const def of GENERATED_DEFINITIONS) {
		if (!def.pattern.test(sources[def.file] ?? "")) {
			violations.push(`${def.file}: output path is no longer generated (${def.pattern.source})`);
		}
	}

	return violations;
}

describe("baileys thumbnail callers (#1007 guard)", () => {
	test("the vendor source passes only generated paths to the thumbnail helpers", () => {
		expect(checkThumbCallers(readVendorSources())).toEqual([]);
	});

	test("the expected call sites exist exactly once", () => {
		const violations = checkThumbCallers(readVendorSources());
		for (const allowed of ALLOWED_CALLS) {
			expect(violations.filter((v) => v.includes(allowed.file))).toEqual([]);
		}
	});

	test("fails when messages.ts passes a message field instead of originalFilePath", () => {
		const sources = readVendorSources();
		sources["Utils/messages.ts"] = sources["Utils/messages.ts"]!.replace(
			"generateThumbnail(\n\t\t\t\t\t\toriginalFilePath!,",
			"generateThumbnail(\n\t\t\t\t\t\tuploadData.fileName!,"
		);
		expect(checkThumbCallers(sources).length).toBeGreaterThan(0);
	});

	test("fails when extractVideoThumb receives a message value as the input path", () => {
		const sources = readVendorSources();
		sources["Utils/messages-media.ts"] = sources["Utils/messages-media.ts"]!.replace(
			"extractVideoThumb(file, imgFilename",
			"extractVideoThumb(options.url, imgFilename"
		);
		expect(checkThumbCallers(sources).length).toBeGreaterThan(0);
	});

	test("fails when the output file name stops being generated", () => {
		const sources = readVendorSources();
		sources["Utils/messages-media.ts"] = sources["Utils/messages-media.ts"]!.replace(
			"const imgFilename = join(getTmpFilesDirectory(), generateMessageIDV2() + '.jpg')",
			"const imgFilename = join(getTmpFilesDirectory(), file + '.jpg')"
		);
		expect(checkThumbCallers(sources).length).toBeGreaterThan(0);
	});

	test("fails on a new unlisted caller anywhere in the vendor source", () => {
		const sources = readVendorSources();
		sources["Socket/extra-caller.ts"] = "export const f = async (msg: any) => generateThumbnail(msg.url, 'video', {})";
		expect(checkThumbCallers(sources).length).toBeGreaterThan(0);
	});
});
