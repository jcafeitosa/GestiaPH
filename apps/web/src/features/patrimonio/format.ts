const COP_FORMAT = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Displays a `*_minor` amount (centavos of COP, COP x 100) as pesos with 2 decimals: 150000000 -> "1.500.000,00".
 * Display only: the stored value is never rounded, converted or depreciated (M23 D-4).
 */
export function formatMinor(minor: number): string {
  return COP_FORMAT.format(minor / 100);
}
