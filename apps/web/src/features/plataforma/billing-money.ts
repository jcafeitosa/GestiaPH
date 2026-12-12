const currency = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

/**
 * Formats an amount the API sends in centavos (integer as number or string) as COP pesos.
 * The division by 100 happens here and only here: pass the raw API value, never a value already divided.
 */
export function formatCopCents(cents: number | string): string {
  return currency.format(Number(cents) / 100);
}
