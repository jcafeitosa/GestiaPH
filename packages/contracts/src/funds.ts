/**
 * Canonical fund vocabulary shared by M8 (cartera), M45 (tesorería del
 * consejo) and M13 (contabilidad). One name per destination; every module
 * imports this list instead of declaring its own.
 *
 * Sources: docs/specs/modulos/M45-tesoreria-consejo.md (imprevistos,
 * extraordinario, inversion), docs/desenhos/2026-12/cobranca/05-receitas-extras-fundos.md
 * (imprevistos, inversion, stabilization, operativo) and D24 (2026-12-13:
 * extra revenue goes 100% to the Fondo de inversión y mejoras).
 *
 * The values are Spanish because they are domain data shown to the consejo;
 * the code identifiers are English. Aliases accept the vocabulary already
 * written in older specs and design docs, so a migration never needs to guess.
 */

export const FUND_KIND = {
  /** Operating fund: the ordinary administration budget. */
  OPERATING: "operativo",
  /** Legal reserve for unforeseen expenses (Ley 675 art. 35 minimum, >= 1%). */
  CONTINGENCY: "imprevistos",
  /** Extraordinary levy approved by the assembly. */
  EXTRAORDINARY: "extraordinario",
  /** Fondo de inversión y mejoras (FINV), default destination of extra revenue (D24). */
  INVESTMENT: "inversion",
  /** Variable-fee stabilization reserve (M8 variable method). */
  STABILIZATION: "estabilizacion",
} as const;

export type FundKind = (typeof FUND_KIND)[keyof typeof FUND_KIND];

export const FUND_KINDS: readonly FundKind[] = Object.values(FUND_KIND);

/** Older or English spellings mapped to the canonical value. */
export const FUND_KIND_ALIASES: Readonly<Record<string, FundKind>> = {
  ordinario: FUND_KIND.OPERATING,
  operating: FUND_KIND.OPERATING,
  operational: FUND_KIND.OPERATING,
  contingency: FUND_KIND.CONTINGENCY,
  extraordinary: FUND_KIND.EXTRAORDINARY,
  investment: FUND_KIND.INVESTMENT,
  stabilization: FUND_KIND.STABILIZATION,
};

export class FundKindError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FundKindError";
  }
}

/** Returns the canonical kind for a value, accepting the documented aliases. */
export function normalizeFundKind(value: string): FundKind {
  const key = value.trim().toLowerCase();
  const direct = FUND_KINDS.find((kind) => kind === key);
  if (direct) return direct;
  const alias = FUND_KIND_ALIASES[key];
  if (alias) return alias;
  throw new FundKindError(`unknown fund kind: ${value}`);
}

export function isFundKind(value: string): value is FundKind {
  return (FUND_KINDS as readonly string[]).includes(value);
}
