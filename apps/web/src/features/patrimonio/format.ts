/** Formats an integer amount in minor units of the country currency (COP). Never converted, rounded or depreciated (M23 D-4). */
export function formatMinor(minor: number): string {
  return new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(minor);
}
