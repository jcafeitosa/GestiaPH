/**
 * Country pack data for M24 (docs/specs/modulos/M24-proveedores.md, RN-2, D-5).
 *
 * Data, not logic: the domain core (vendors.ts, contracts.ts) receives these values as inputs and holds no country
 * constant. The Colombia entry is the initial pack. [DECIDIDO-CEO 2026-12-10, revogável]: D-5 takes the spec's
 * recommendation (CO: NIT for legal persons, CC or CE for natural persons). The pack itself (D-J1) is still pending
 * CEO review, so change this file, not the rules, if it changes.
 */
export interface CountryPack {
  /** Tax id types accepted for vendors (`country_pack.document_types`). */
  taxIdTypes: readonly string[];
  /** Default currency of contract amounts (ISO 4217). */
  currency: string;
  /** IANA zone for "calendar date" rules such as contract expiry (RN-7). */
  timezone: string;
}

export const COUNTRY_PACKS: Readonly<Record<string, CountryPack>> = {
  CO: {
    taxIdTypes: ["NIT", "CC", "CE"],
    currency: "COP",
    timezone: "America/Bogota",
  },
};

/** The pack for a coproperty's country, or null when no pack exists yet (the request then fails closed). */
export function countryPackFor(countryCode: string): CountryPack | null {
  return Object.hasOwn(COUNTRY_PACKS, countryCode) ? COUNTRY_PACKS[countryCode] ?? null : null;
}
