// M53 deterministic rules: one suite per rule, boundary values, and America/Bogota time with a fake clock (Date instances).
// Bogota is UTC-5 with no daylight saving, so 07:00 local is 12:00Z and 19:00 local is 00:00Z of the next day.
import { describe, expect, test } from "bun:test";
import { FRAUD_ACT_TYPES } from "@gestiaph/contracts/fraud";
import { assertNoFreeText } from "./ai-port.ts";
import {
	type ActFacts,
	bogotaDayStart,
	bogotaLocalHourMinute,
	evaluateRules,
	FRAUD_RULE_CONFIG,
	factsFromBody,
	featuresFor,
	isPrivilegedRole,
	type RuleCode,
} from "./rules.ts";

const at = (iso: string) => new Date(iso);

/** A plain, low-risk act at 10:00 in Bogota (15:00Z): every rule should allow it. */
const clean: ActFacts = {
	actType: "payment.outgoing",
	amountMinor: 100_000,
	payeeAccountRegistered: true,
	actorIsPrivileged: false,
	deviceKnown: true,
	ipKnown: true,
	priorActsInWindow: 0,
	minutesSincePayeeChange: null,
	occurredAt: at("2026-12-10T15:00:00Z"),
};

function codeOutcome(facts: ActFacts, code: RuleCode): string {
	const rule = evaluateRules(facts).rules.find((r) => r.code === code);
	if (!rule) throw new Error(`rule ${code} missing`);
	return rule.outcome;
}

describe("rule set as a whole", () => {
	test("a clean payment at 10:00 Bogota is allowed by every rule", () => {
		const result = evaluateRules(clean);
		expect(result.outcome).toBe("allow");
		expect(result.holdCodes).toEqual([]);
		expect(result.rules.map((r) => r.code)).toEqual([
			"FR-01",
			"FR-02",
			"FR-03",
			"FR-04",
			"FR-05",
			"FR-06",
			"FR-07",
			"FR-08",
		]);
	});

	test("one hold is enough, and the hold lists the rule code", () => {
		const result = evaluateRules({ ...clean, payeeAccountRegistered: false });
		expect(result.outcome).toBe("hold");
		expect(result.holdCodes).toEqual(["FR-02"]);
	});

	test("every rule carries a readable summary", () => {
		for (const rule of evaluateRules({
			...clean,
			actorIsPrivileged: true,
			deviceKnown: null,
		}).rules) {
			expect(rule.summary.length).toBeGreaterThan(5);
		}
	});
});

describe("FR-01 payee account change", () => {
	test("any bank change of a vendor is held (RN-3)", () => {
		expect(
			codeOutcome(
				{
					...clean,
					actType: "vendor.bank_changed",
					payeeAccountRegistered: null,
				},
				"FR-01",
			),
		).toBe("hold");
	});

	test("other act types do not apply", () => {
		expect(codeOutcome(clean, "FR-01")).toBe("not_applicable");
	});
});

describe("FR-02 payout to an account not registered on the payee", () => {
	test("registered account passes", () => {
		expect(
			codeOutcome({ ...clean, payeeAccountRegistered: true }, "FR-02"),
		).toBe("not_applicable");
		expect(
			evaluateRules({ ...clean, payeeAccountRegistered: true }).holdCodes,
		).not.toContain("FR-02");
	});

	test("unregistered account holds, with the reason", () => {
		const rule = evaluateRules({
			...clean,
			payeeAccountRegistered: false,
		}).rules.find((r) => r.code === "FR-02");
		expect(rule?.outcome).toBe("hold");
		expect(rule?.summary).toContain("no está registrada");
	});

	test("unknown registration counts as unregistered (fail-closed)", () => {
		const rule = evaluateRules({
			...clean,
			payeeAccountRegistered: null,
		}).rules.find((r) => r.code === "FR-02");
		expect(rule?.outcome).toBe("hold");
		expect(rule?.summary).toContain("No se pudo confirmar");
	});

	test("does not apply to a non-payment act", () => {
		expect(
			codeOutcome(
				{ ...clean, actType: "fund.movement", payeeAccountRegistered: null },
				"FR-02",
			),
		).toBe("not_applicable");
	});
});

describe("FR-03 and FR-04 privileged actor on a new device or IP", () => {
	test("privileged actor on a known device and network passes", () => {
		const facts = { ...clean, actorIsPrivileged: true };
		expect(codeOutcome(facts, "FR-03")).toBe("allow");
		expect(codeOutcome(facts, "FR-04")).toBe("allow");
	});

	test("privileged actor on a new device holds; unknown device holds too (fail-closed)", () => {
		expect(
			codeOutcome(
				{ ...clean, actorIsPrivileged: true, deviceKnown: false },
				"FR-03",
			),
		).toBe("hold");
		expect(
			codeOutcome(
				{ ...clean, actorIsPrivileged: true, deviceKnown: null },
				"FR-03",
			),
		).toBe("hold");
	});

	test("privileged actor on a new IP holds; unknown IP holds too", () => {
		expect(
			codeOutcome(
				{ ...clean, actorIsPrivileged: true, ipKnown: false },
				"FR-04",
			),
		).toBe("hold");
		expect(
			codeOutcome(
				{ ...clean, actorIsPrivileged: true, ipKnown: null },
				"FR-04",
			),
		).toBe("hold");
	});

	test("a non-privileged actor on a new device or IP is not held by these rules", () => {
		expect(
			codeOutcome(
				{
					...clean,
					actorIsPrivileged: false,
					deviceKnown: false,
					ipKnown: false,
				},
				"FR-03",
			),
		).toBe("allow");
		expect(
			codeOutcome(
				{
					...clean,
					actorIsPrivileged: false,
					deviceKnown: false,
					ipKnown: false,
				},
				"FR-04",
			),
		).toBe("allow");
	});

	test("privileged roles are the money and control roles only", () => {
		expect(isPrivilegedRole(["admin_ph"])).toBe(true);
		expect(isPrivilegedRole(["tesorero_consejo"])).toBe(true);
		expect(isPrivilegedRole(["porteria"])).toBe(false);
		expect(isPrivilegedRole(["residente", "staff"])).toBe(false);
		expect(isPrivilegedRole([])).toBe(false);
	});
});

describe("FR-05 value above the threshold of the act type", () => {
	const limit = FRAUD_RULE_CONFIG.valueThresholdMinor[
		"payment.outgoing"
	] as number;

	test("a value equal to the threshold passes (strictly above holds)", () => {
		expect(codeOutcome({ ...clean, amountMinor: limit }, "FR-05")).toBe("allow");
	});

	test("one peso above the threshold holds", () => {
		expect(codeOutcome({ ...clean, amountMinor: limit + 1 }, "FR-05")).toBe(
			"hold",
		);
	});

	test("one peso below the threshold passes", () => {
		expect(codeOutcome({ ...clean, amountMinor: limit - 1 }, "FR-05")).toBe(
			"allow",
		);
	});

	test("the threshold depends on the act type", () => {
		const reversal = FRAUD_RULE_CONFIG.valueThresholdMinor[
			"payment.reversal"
		] as number;
		expect(
			codeOutcome(
				{ ...clean, actType: "payment.reversal", amountMinor: reversal + 1 },
				"FR-05",
			),
		).toBe("hold");
		expect(
			codeOutcome(
				{ ...clean, actType: "payment.reversal", amountMinor: reversal },
				"FR-05",
			),
		).toBe("allow");
	});

	test("an act type with no value threshold does not apply", () => {
		expect(
			codeOutcome(
				{
					...clean,
					actType: "membership.role_changed",
					amountMinor: 999_999_999,
				},
				"FR-05",
			),
		).toBe("not_applicable");
	});

	test("a threshold act without an amount holds (fail-closed)", () => {
		expect(codeOutcome({ ...clean, amountMinor: null }, "FR-05")).toBe("hold");
	});
});

describe("FR-06 velocity", () => {
	const max = FRAUD_RULE_CONFIG.velocity.maxActs;

	test("four earlier acts in the window: the fifth passes", () => {
		expect(codeOutcome({ ...clean, priorActsInWindow: max - 1 }, "FR-06")).toBe(
			"allow",
		);
	});

	test("five earlier acts in the window: the sixth holds", () => {
		expect(codeOutcome({ ...clean, priorActsInWindow: max }, "FR-06")).toBe(
			"hold",
		);
	});

	test("the window length is configured in minutes", () => {
		expect(FRAUD_RULE_CONFIG.velocity.windowMinutes).toBe(60);
	});
});

describe("FR-07 outside business hours, America/Bogota (fake clock)", () => {
	// Bogota = UTC-5. Each row: an instant and the local time it is in Bogota.
	const cases: [string, string, "hold" | "allow"][] = [
		["2026-12-10T11:59:59Z", "06:59:59", "hold"],
		["2026-12-10T12:00:00Z", "07:00:00", "allow"],
		["2026-12-10T23:59:59Z", "18:59:59", "allow"],
		["2026-12-11T00:00:00Z", "19:00:00", "hold"],
		["2026-12-10T03:00:00Z", "22:00:00 of 9 Dec", "hold"],
		["2026-12-10T13:00:00Z", "08:00:00", "allow"],
	];
	for (const [instant, local, expected] of cases) {
		test(`${instant} is ${local} in Bogota and ${expected}s`, () => {
			expect(codeOutcome({ ...clean, occurredAt: at(instant) }, "FR-07")).toBe(
				expected,
			);
		});
	}

	test("the same UTC hour is read in Bogota, not in UTC", () => {
		// 03:00Z is 03:00 in UTC (outside UTC business hours too) but 22:00 in Bogota: the zone decides.
		expect(bogotaLocalHourMinute(at("2026-12-10T03:00:00Z"))).toEqual({
			hour: 22,
			minute: 0,
		});
		// 14:00Z is 14:00 in UTC (inside) and 09:00 in Bogota (inside): a clean case in both zones.
		expect(
			codeOutcome(
				{ ...clean, occurredAt: at("2026-12-10T14:00:00Z") },
				"FR-07",
			),
		).toBe("allow");
	});

	test("bogotaDayStart is the Bogota calendar day, expressed in UTC", () => {
		// 22:00 on 9 Dec in Bogota is 03:00Z on 10 Dec: the Bogota day started at 05:00Z on 9 Dec.
		expect(bogotaDayStart(at("2026-12-10T03:00:00Z")).toISOString()).toBe(
			"2026-12-09T05:00:00.000Z",
		);
		expect(bogotaDayStart(at("2026-12-10T15:00:00Z")).toISOString()).toBe(
			"2026-12-10T05:00:00.000Z",
		);
	});
});

describe("FR-08 payout soon after the payee's account changed", () => {
	const window = FRAUD_RULE_CONFIG.payoutAfterPayeeChangeMinutes;

	test("payout at the window edge holds (inclusive)", () => {
		expect(
			codeOutcome({ ...clean, minutesSincePayeeChange: window }, "FR-08"),
		).toBe("hold");
	});

	test("payout one minute after the window passes", () => {
		expect(
			codeOutcome({ ...clean, minutesSincePayeeChange: window + 1 }, "FR-08"),
		).toBe("allow");
	});

	test("payout right after the change holds", () => {
		expect(codeOutcome({ ...clean, minutesSincePayeeChange: 0 }, "FR-08")).toBe(
			"hold",
		);
	});

	test("no earlier change passes; a non-payment act does not apply", () => {
		expect(
			codeOutcome({ ...clean, minutesSincePayeeChange: null }, "FR-08"),
		).toBe("allow");
		expect(
			codeOutcome(
				{
					...clean,
					actType: "membership.role_changed",
					minutesSincePayeeChange: 0,
				},
				"FR-08",
			),
		).toBe("not_applicable");
	});
});

describe("features for the AI port (numbers and enum words only)", () => {
	test("the features pass the no-free-text check and carry no names or identifiers", () => {
		const facts = {
			...clean,
			actorIsPrivileged: true,
			deviceKnown: null,
			ipKnown: false,
			payeeAccountRegistered: null,
			amountMinor: 900_000_000,
		};
		const features = featuresFor(facts, evaluateRules(facts));
		expect(() => assertNoFreeText(features)).not.toThrow();
		expect(features.act_type).toBe("payment.outgoing");
		expect(features.actor_privileged).toBe(1);
		expect(features.device_known).toBe(-1);
		expect(features.ip_known).toBe(0);
		expect(features.payee_registered).toBe(-1);
		expect(features.amount_over_threshold).toBe(1);
		expect(features.minutes_since_payee_change).toBe(-1);
		expect(features.local_hour).toBe(10);
	});

	test("factsFromBody maps the request and keeps unknowns as null", () => {
		const facts = factsFromBody(
			{
				act_type: "payment.outgoing",
				subject_type: "payment_intent",
				subject_id: "3f2b8c1e-5a4d-4c7e-9b1a-2d3e4f5a6b7c",
			},
			{
				actorRoles: ["accountant"],
				priorActsInWindow: 2,
				minutesSincePayeeChange: 30,
				occurredAt: clean.occurredAt,
			},
		);
		expect(facts.actorIsPrivileged).toBe(true);
		expect(facts.deviceKnown).toBeNull();
		expect(facts.payeeAccountRegistered).toBeNull();
		expect(facts.amountMinor).toBeNull();
		expect(facts.minutesSincePayeeChange).toBe(30);
	});

	test("the act type list used in tests matches the contract", () => {
		expect(FRAUD_ACT_TYPES).toContain("vendor.bank_changed");
		expect(FRAUD_ACT_TYPES).toHaveLength(7);
		for (const act of FRAUD_ACT_TYPES)
			expect(evaluateRules({ ...clean, actType: act }).rules).toHaveLength(8);
	});
});
