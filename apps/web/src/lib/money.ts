const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

/**
 * Formats a minor-unit amount (COP centavos) as whole pesos. The division by
 * 100 happens here and only here: pass the raw API value, never a divided one.
 */
export function formatCopMinor(minor: number | string | bigint): string {
  return cop.format(Number(minor) / 100);
}
