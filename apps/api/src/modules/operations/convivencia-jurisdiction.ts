// M25 country pack (data, not code). The core policy reads these values and never branches on countryCode.
// Every legal value below is provisional: sources were located through secondary search results, the official
// text could not be fetched for verbatim checking, and counsel review is pending (Q-1 to Q-5 in M25-convivencia).
import type { ContactWindow } from "./convivencia-calendar.ts";

export type SanctionKind = "amonestacion" | "restriccion" | "multa";

export type LegalBasisEntry = {
	ref: string;
	source: string;
	status: string;
	note: string;
};

export type CountryPack = {
	countryCode: string;
	currency: string;
	utcOffsetMinutes: number;
	contactWindows: readonly ContactWindow[];
	excludeHolidaysFromContact: boolean;
	allowedSanctionKinds: readonly SanctionKind[];
	/**
	 * Fine cap as a multiple of the monthly ordinary dues. null means "not set by counsel": fines are refused
	 * (fail closed). The candidate value found in secondary sources is not confirmed, so it is not set here.
	 */
	maxFineMonthlyDues: number | null;
	legalBasis: readonly LegalBasisEntry[];
};

const MON_FRI: ContactWindow[] = [1, 2, 3, 4, 5].map((weekday) => ({
	weekday,
	fromMinute: 7 * 60,
	toMinute: 19 * 60,
}));

export const CO_CONVIVENCIA_PACK: CountryPack = {
	countryCode: "CO",
	currency: "COP",
	utcOffsetMinutes: -5 * 60,
	// Ley 2300 de 2023 contact schedule, applied to notification as a reference. Applicability outside
	// collection is open (Q-5, G-LEGAL-COMMS-HORARIO), so this is a reference value, not a confirmed rule.
	contactWindows: [
		...MON_FRI,
		{ weekday: 6, fromMinute: 8 * 60, toMinute: 15 * 60 },
	],
	excludeHolidaysFromContact: true,
	allowedSanctionKinds: ["amonestacion", "restriccion", "multa"],
	maxFineMonthlyDues: null,
	legalBasis: [
		{
			ref: "LB-1",
			source:
				"Ley 675 de 2001 (regimen de propiedad horizontal), arts. 58-59 (comite de convivencia y sanciones)",
			status: "RESOLVIDO-PROVISORIO, revisao juridica pendente",
			note: "Located through secondary sources; official text not fetched verbatim. Fine cap and organ pending Q-2.",
		},
		{
			ref: "LB-2",
			source:
				"Constitucion Politica de Colombia, art. 29 (debido proceso y derecho de defensa)",
			status: "RESOLVIDO-PROVISORIO, revisao juridica pendente",
			note: "Applies to administrative actuations; the reglamento may add steps.",
		},
		{
			ref: "LB-3",
			source: "Ley 2300 de 2023, horario de contacto",
			status: "RESOLVIDO-PROVISORIO, revisao juridica pendente",
			note: "Windows taken from secondary sources; applicability outside collection pending Q-5.",
		},
		{
			ref: "LB-4",
			source: "Ley 1581 de 2012 (habeas data)",
			status: "RESOLVIDO-PROVISORIO, revisao juridica pendente",
			note: "Governs descargos, evidence and identity of the reporter; handled outside the pure rules.",
		},
	],
};
