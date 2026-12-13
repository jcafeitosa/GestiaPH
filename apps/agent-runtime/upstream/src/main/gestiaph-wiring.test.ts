import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { sourceText } from "@gestiaph/i18n/source";
import { completeDesktopLogin } from "./desktop-login";

function readSibling(relativePath: string): string {
	return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

describe("desktop login wiring", () => {
	test("application-services builds the partition transport once and passes it to the auth manager", () => {
		const source = readSibling("./application-services.ts");

		expect(source).toContain('import { createPartitionTransport } from "./gestiaph-account-session"');
		expect(source).toContain("const partitionTransport = createPartitionTransport();");
		expect(source).toContain("partitionTransport,");
		expect(source).not.toContain('import("electron")');
	});

	test("server-safe-mode passes the partition transport to the auth manager", () => {
		const source = readSibling("./server-safe-mode.ts");

		expect(source).toContain('import { createPartitionTransport } from "./gestiaph-account-session"');
		expect(source).toContain("partitionTransport: createPartitionTransport()")
		expect(source).not.toContain('import("electron")');
	});

	test("index forwards the disabled-login failure on the auth-state channel without inline session copies", () => {
		const source = readSibling("./index.ts");

		expect(source).toContain('sourceText("error.auth.login_method_disabled")');
		expect(source).toContain("IPC_ENDPOINTS.auth.event");
		expect(source).not.toContain("persist:gestiaph-account");
		expect(source).not.toContain("function createGestiaphSession");
		expect(source).not.toContain("function createPartitionTransport");
	});

	test("disabled desktop login surfaces the login_method_disabled message", async () => {
		await expect(completeDesktopLogin({ code: "ignored", state: "ignored" })).rejects.toThrow(
			sourceText("error.auth.login_method_disabled"),
		);
	});

	test("login_method_disabled exists in the en and es-CO error catalogs", () => {
		const english = readSibling("../../packages/i18n/src/messages/en/error/auth.ts");
		const spanish = readSibling("../../packages/i18n/src/messages/es/error/auth.ts");

		expect(english).toContain('"error.auth.login_method_disabled"');
		expect(spanish).toContain('"error.auth.login_method_disabled"');
		expect(spanish).toContain("Este método de inicio de sesión en el escritorio está desactivado");
	});
});
