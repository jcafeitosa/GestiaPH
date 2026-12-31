// emisorId ("NIT-prefix") parsing for the fiscal queue routes. The issuer key is the NIT digits only: an id that
// carries the check digit ("900123456-7-FE") must be refused, not matched against stored rows.
import { describe, expect, test } from "bun:test";
import { parseEmisorId } from "./handlers.ts";

function req(emisorId: string): Request {
	return new Request(`http://localhost/v1/fiscal/emisores/${emisorId}/fila`);
}

describe("parseEmisorId", () => {
	test("accepts NIT digits, a dash and the invoice prefix", () => {
		expect(parseEmisorId(req("900123456-FE"))).toEqual({
			issuerNit: "900123456",
			prefix: "FE",
		});
		expect(parseEmisorId(req("123456789012-FEX"))).toEqual({
			issuerNit: "123456789012",
			prefix: "FEX",
		});
	});

	test("refuses the legacy form with the check digit", () => {
		expect(parseEmisorId(req("900123456-7-FE"))).toBeNull();
	});

	test("refuses a NIT outside 6 to 12 digits", () => {
		expect(parseEmisorId(req("12345-FE"))).toBeNull();
		expect(parseEmisorId(req("1234567890123-FE"))).toBeNull();
		expect(parseEmisorId(req("90O123456-FE"))).toBeNull();
	});

	test("refuses a missing NIT, a missing prefix or a missing id", () => {
		expect(parseEmisorId(req("-FE"))).toBeNull();
		expect(parseEmisorId(req("900123456-"))).toBeNull();
		expect(parseEmisorId(req("900123456"))).toBeNull();
		expect(
			parseEmisorId(new Request("http://localhost/v1/fiscal/emisores/")),
		).toBeNull();
	});
});
