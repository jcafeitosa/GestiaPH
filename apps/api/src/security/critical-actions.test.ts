// M53 anti-fraud: every mutable route in app.ts must be classified in critical-actions.ts.
// Reads app.ts as source text, so no database or server is needed. Other threads add routes concurrently; a new
// route without a classification fails here with the instruction to add one.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CRITICAL_ACTIONS, classifyRoute, READ_ROUTES } from "./critical-actions.ts";

const APP_SOURCE = readFileSync(
	fileURLToPath(new URL("../app.ts", import.meta.url)),
	"utf8",
);
const SRC_ROOT = fileURLToPath(new URL("..", import.meta.url));

// Matches registrations such as `.post("/v1/persons", ...` and `.delete("/v1/wifi/credentials/:id", ...`.
// Read routes (.get) change no state; .all is handled separately by the catch-all rule below.
const MUTABLE_ROUTE_RE = /(?<!headers)\.(post|put|patch|delete)\(\s*"([^"]+)"/g;

// Any string-literal path registered with a mutating verb, in any file (used by the scan of other files).
const MUTABLE_PATH_ANYWHERE_RE =
	/\.(post|put|patch|delete)\(\s*["'`](\/[^"'`]*)["'`]/g;

// Catch-all registrations (`.all(`) are not classified per route, so each one must be listed here with a reason.
// A new `.all(` in app.ts fails the test until it is added with a reason that says why it is safe.
const ALLOWED_CATCH_ALL: readonly { path: string; reason: string }[] = [
	{
		path: "/api/auth/*",
		reason:
			"Authentication library handler (sign-in, sign-up, session and OAuth endpoints). Its mutations are the auth " +
			"library's own flows, not platform actions, so they are not in CRITICAL_ACTIONS; review them under the auth module.",
	},
];

function mutableRoutesInApp(): { method: string; path: string }[] {
	const routes: { method: string; path: string }[] = [];
	for (const [, method = "", path = ""] of APP_SOURCE.matchAll(
		MUTABLE_ROUTE_RE,
	)) {
		routes.push({ method: method.toUpperCase(), path });
	}
	return routes;
}

function catchAllRoutesInApp(): string[] {
	return [...APP_SOURCE.matchAll(/\.all\(\s*"([^"]+)"/g)].map(
		([, path = ""]) => path,
	);
}

/** Every non-test .ts file under apps/api/src, except app.ts (which is scanned by the rules above). */
function sourceFilesOutsideApp(
	dir: string = SRC_ROOT,
	out: string[] = [],
): string[] {
	for (const name of readdirSync(dir)) {
		const full = join(dir, name);
		if (statSync(full).isDirectory()) {
			sourceFilesOutsideApp(full, out);
		} else if (
			name.endsWith(".ts") &&
			!name.endsWith(".test.ts") &&
			full !== join(SRC_ROOT, "app.ts")
		) {
			out.push(full);
		}
	}
	return out;
}

const key = (method: string, path: string) => `${method} ${path}`;

describe("critical actions inventory", () => {
	const routes = mutableRoutesInApp();

	test("app.ts exposes mutable routes to scan", () => {
		expect(routes.length).toBeGreaterThan(0);
	});

	test("every mutable route in app.ts is classified", () => {
		const classified = new Set(
			CRITICAL_ACTIONS.map((entry) => key(entry.method, entry.path)),
		);
		const unclassified = routes
			.filter((route) => !classified.has(key(route.method, route.path)))
			.map(
				(route) =>
					`${route.method} ${route.path} is not classified in apps/api/src/security/critical-actions.ts. ` +
					`Add an entry there and set classification to "critical" if it moves money, changes roles, access or ` +
					`council limits, edits or deletes controlled records, exports data, or changes anti-fraud configuration; ` +
					`otherwise set "routine" with a concrete reason.`,
			);
		expect(unclassified).toEqual([]);
	});

	test("every classified entry still matches a mutable route (no stale entries)", () => {
		const inApp = new Set(routes.map((route) => key(route.method, route.path)));
		const stale = CRITICAL_ACTIONS.filter(
			(entry) => !inApp.has(key(entry.method, entry.path)),
		).map(
			(entry) =>
				`${entry.method} ${entry.path} (${entry.action}) has no matching route in apps/api/src/app.ts. ` +
				`Remove it from critical-actions.ts or restore the route.`,
		);
		expect(stale).toEqual([]);
	});

	test("critical entries carry risk of at least medium, at least one signal and a reason", () => {
		const problems = CRITICAL_ACTIONS.filter(
			(entry) => entry.classification === "critical",
		).flatMap((entry) => {
			const label = `${entry.method} ${entry.path} (${entry.action})`;
			const out: string[] = [];
			if (entry.risk === "low")
				out.push(
					`${label} is critical but has risk "low"; use medium or higher.`,
				);
			if (entry.signals.length === 0)
				out.push(
					`${label} is critical but lists no signals for the risk evaluation.`,
				);
			if (entry.reason.trim().length === 0)
				out.push(`${label} is critical but has no reason.`);
			return out;
		});
		expect(problems).toEqual([]);
	});

	test("routine entries still state a reason", () => {
		const missing = CRITICAL_ACTIONS.filter(
			(entry) => entry.classification === "routine" && !entry.reason.trim(),
		).map(
			(entry) =>
				`${entry.method} ${entry.path} (${entry.action}) is routine but has no reason.`,
		);
		expect(missing).toEqual([]);
	});

	test("no method+path appears twice", () => {
		const seen = new Map<string, number>();
		for (const entry of CRITICAL_ACTIONS) {
			const k = key(entry.method, entry.path);
			seen.set(k, (seen.get(k) ?? 0) + 1);
		}
		const duplicates = [...seen]
			.filter(([, count]) => count > 1)
			.map(([k]) => `${k} is listed more than once.`);
		expect(duplicates).toEqual([]);
	});

  test("M3: explicit read classifications point at registered GET routes and carry a reason", () => {
    const getRoutes = new Set([...APP_SOURCE.matchAll(/\.get\(\s*"([^"]+)"/g)].map(([, path = ""]) => path));
    const problems = READ_ROUTES.flatMap((entry) => {
      const label = `GET ${entry.path} (${entry.action})`;
      const out: string[] = [];
      if (!getRoutes.has(entry.path)) out.push(`${label} has no matching GET route in apps/api/src/app.ts.`);
      if (entry.reason.trim().length === 0) out.push(`${label} has no reason.`);
      if (entry.classification === "critical" && entry.signals.length === 0) out.push(`${label} is critical but lists no signals.`);
      return out;
    });
    expect(problems).toEqual([]);
    expect(READ_ROUTES.find((entry) => entry.path === "/v1/patrimonio/export/inventory.csv")?.classification).toBe("critical");
    expect(READ_ROUTES.find((entry) => entry.path === "/v1/patrimonio/reports/summary")?.classification).toBe("routine");
  });

	test("classifyRoute finds a route by method and path", () => {
		expect(
			classifyRoute("post", "/v1/documents/assets/:id/publish")?.classification,
		).toBe("critical");
		expect(classifyRoute("POST", "/v1/does-not-exist")).toBeUndefined();
	});

	test("(a) holdMode is set on every critical entry and agrees with holdRecommended", () => {
		const problems = CRITICAL_ACTIONS.filter(
			(entry) => entry.classification === "critical",
		).flatMap((entry) => {
			const label = `${entry.method} ${entry.path} (${entry.action})`;
			const out: string[] = [];
			if (entry.holdMode === undefined)
				out.push(`${label} is critical but has no holdMode.`);
			if (entry.holdMode === "before" && !entry.holdRecommended) {
				out.push(
					`${label} has holdMode "before" but holdRecommended is false.`,
				);
			}
			if (entry.holdRecommended && entry.holdMode !== "before") {
				out.push(
					`${label} has holdRecommended true but holdMode is "${entry.holdMode}" (expected "before").`,
				);
			}
			return out;
		});
		expect(problems).toEqual([]);
	});

	test("(b) critical entries with risk high or critical list at least two signals", () => {
		const problems = CRITICAL_ACTIONS.filter(
			(entry) =>
				entry.classification === "critical" &&
				(entry.risk === "high" || entry.risk === "critical"),
		)
			.filter((entry) => entry.signals.length < 2)
			.map(
				(entry) =>
					`${entry.method} ${entry.path} (${entry.action}) is ${entry.risk} with ${entry.signals.length} signal(s); list at least two.`,
			);
		expect(problems).toEqual([]);
	});

	test("(c) routine entries list zero signals", () => {
		const problems = CRITICAL_ACTIONS.filter(
			(entry) => entry.classification === "routine" && entry.signals.length > 0,
		).map(
			(entry) =>
				`${entry.method} ${entry.path} (${entry.action}) is routine but lists signals; routine entries must have none.`,
		);
		expect(problems).toEqual([]);
	});

	test("(d) no route is registered with a mutating verb outside app.ts", () => {
		const outside: string[] = [];
		for (const file of sourceFilesOutsideApp()) {
			const text = readFileSync(file, "utf8");
			for (const [match, method = "", path = ""] of text.matchAll(
				MUTABLE_PATH_ANYWHERE_RE,
			)) {
				outside.push(
					`${file.slice(SRC_ROOT.length)}: ${method.toUpperCase()} ${path} (${match.slice(0, 60)})`,
				);
			}
		}
		// Any hit here is a route that M53 would not see through app.ts. Move it into app.ts or classify it.
		expect(outside).toEqual([]);
	});

	test("(e) every .all( catch-all in app.ts is listed in ALLOWED_CATCH_ALL with a reason", () => {
		const allowed = new Map(
			ALLOWED_CATCH_ALL.map((entry) => [entry.path, entry.reason.trim()]),
		);
		const problems = catchAllRoutesInApp().flatMap((path) => {
			const reason = allowed.get(path);
			if (reason === undefined) {
				return [
					`.all("${path}") is registered in app.ts but not in ALLOWED_CATCH_ALL. A catch-all can carry mutable ` +
						`behaviour; add it with a reason, or register explicit methods.`,
				];
			}
			return reason.length === 0
				? [`ALLOWED_CATCH_ALL entry for "${path}" has an empty reason.`]
				: [];
		});
		const stale = ALLOWED_CATCH_ALL.filter(
			(entry) => !catchAllRoutesInApp().includes(entry.path),
		).map(
			(entry) =>
				`ALLOWED_CATCH_ALL lists "${entry.path}" but app.ts no longer registers it. Remove the entry.`,
		);
		expect([...problems, ...stale]).toEqual([]);
	});

	test("(f) every before-hold entry documents its callers (the caller-evaluation path), as M-numbers or platform", () => {
		const beforeHold = CRITICAL_ACTIONS.filter(
			(entry) => entry.holdMode === "before",
		);
		expect(beforeHold.length).toBeGreaterThan(0);
		const problems = beforeHold.flatMap((entry) => {
			const label = `${entry.method} ${entry.path} (${entry.action})`;
			if (!entry.callers || entry.callers.length === 0) {
				return [
					`${label} is held before effect but has no callers; list the modules that call the M53 evaluation.`,
				];
			}
			return entry.callers
				.filter((caller) => !/^(M\d+|platform)$/.test(caller))
				.map(
					(caller) =>
						`${label} lists caller "${caller}"; use an M-number or "platform".`,
				);
		});
		expect(problems).toEqual([]);
	});
});

// M3 (M26 critic review): routes that touch a claim's outcome, a policy's value or a policy's coverage scope are critical.
describe("M26 critical reclassification (M3)", () => {
  test("PATCH claim status is critical: rejected and closed are coverage outcomes, so M53 evaluates the target", () => {
    const entry = classifyRoute("PATCH", "/v1/insurance/claims/:id/status");
    expect(entry?.classification).toBe("critical");
    expect(entry?.holdMode).toBe("conditional");
    expect(entry?.signals).toEqual(expect.arrayContaining(["claim_rejection", "claim_closure"]));
  });

  test("POST policies and POST policy assets are critical, with signals for the value and the coverage scope", () => {
    const create = classifyRoute("POST", "/v1/insurance/policies");
    expect(create?.classification).toBe("critical");
    expect(create?.signals).toContain("policy_value_change");
    const link = classifyRoute("POST", "/v1/insurance/policies/:id/assets");
    expect(link?.classification).toBe("critical");
    expect(link?.signals).toContain("coverage_scope_change");
  });
});
