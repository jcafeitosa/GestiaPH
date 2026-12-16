import { describe, expect, test } from "bun:test";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { extractVideoThumb } from "../upstream/packages/whatsapp/vendor/baileys/src/Utils/messages-media";

// Regression for the Baileys vendor patch registered in GESTIAPH-PATCHES.md (PR #989, Refs #1007).
// Before the patch, extractVideoThumb built `ffmpeg ... ${path} ...` and ran it through a shell,
// so shell syntax in a path or timestamp executed a command. These tests run without ffmpeg:
// with the patch the arguments reach execFile as literal argv, so nothing else runs.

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

describe("Baileys extractVideoThumb (GESTIAPH PATCH)", () => {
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
