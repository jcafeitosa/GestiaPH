import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { appendFileSync, cpSync, rmSync } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Regression for the Baileys execFile validation (#989 on main, Refs #1007).
// Before it, extractVideoThumb built `ffmpeg ... ${path} ...` and ran it through a shell,
// so shell syntax in a path or timestamp executed a command.
//
// The vendor source is never edited (third-party code). The test copies the vendor package
// into a temporary folder next to this file, appends one `export` line to the COPY, and tests
// the copy. The copy keeps the real relative imports, so it exercises the same code main ships.
// These tests run without ffmpeg: the arguments must be refused or reach execFile as literal argv.

const VENDOR_ROOT = resolve(import.meta.dir, "../upstream/packages/whatsapp/vendor/baileys");
// The vendor source imports `../../../../src/signal/...`, which climbs out of the vendor package into
// packages/whatsapp. The copy must sit at the same depth (two levels under packages/whatsapp) so those
// imports resolve to the same real files and the same node_modules.
const COPY_PARENT = resolve(import.meta.dir, "../upstream/packages/whatsapp/.thumb-test");
const COPY_ROOT = join(COPY_PARENT, "baileys");

type ExtractVideoThumb = (
	path: string,
	destPath: string,
	time: string,
	size: { width: number; height: number },
) => Promise<void>;

let extractVideoThumb: ExtractVideoThumb;

beforeAll(async () => {
	rmSync(COPY_ROOT, { recursive: true, force: true });
	cpSync(VENDOR_ROOT, COPY_ROOT, {
		recursive: true,
		filter: (source) => !source.includes("node_modules"),
	});
	appendFileSync(join(COPY_ROOT, "src/Utils/messages-media.ts"), "\nexport { extractVideoThumb }\n");
	({ extractVideoThumb } = await import(join(COPY_ROOT, "src/Utils/messages-media.ts")));
});

afterAll(() => {
	rmSync(COPY_PARENT, { recursive: true, force: true });
});

const withTempDir = async (fn: (dir: string) => Promise<void>) => {
	const dir = await mkdtemp(join(tmpdir(), "baileys-thumb-"));
	try {
		await fn(dir);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
};

const failureOf = (promise: Promise<void>) =>
	promise.then(
		() => undefined,
		(error: Error) => error,
	);

describe("Baileys extractVideoThumb (validation on a copy of the vendor source)", () => {
	test("shell syntax in the input path runs no command", () =>
		withTempDir(async (dir) => {
			const marker = join(dir, "pwned");
			const input = join(dir, `in.mp4; touch ${marker}`);
			await failureOf(extractVideoThumb(input, join(dir, "out.jpg"), "00:00:00", { width: 32, height: 32 }));
			expect(await stat(marker).catch(() => null)).toBeNull();
		}));

	test("a timestamp that is not a time is refused before ffmpeg runs", () =>
		withTempDir(async (dir) => {
			const marker = join(dir, "pwned");
			const error = await failureOf(
				extractVideoThumb(join(dir, "in.mp4"), join(dir, "out.jpg"), `00:00:00; touch ${marker}`, {
					width: 32,
					height: 32,
				}),
			);
			expect(error?.message).toBe("Invalid video thumbnail timestamp");
			expect(await stat(marker).catch(() => null)).toBeNull();
		}));

	test("a width that is not a positive number is refused", () =>
		withTempDir(async (dir) => {
			const error = await failureOf(
				extractVideoThumb(join(dir, "in.mp4"), join(dir, "out.jpg"), "00:00:00", { width: 0, height: 32 }),
			);
			expect(error?.message).toBe("Invalid video thumbnail width");
		}));
});
