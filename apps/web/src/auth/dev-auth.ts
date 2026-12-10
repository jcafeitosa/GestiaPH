/**
 * Dev identity bypass (ADR-009). Active only when the dev build also sets
 * `VITE_GESTIAPH_DEV_AUTH=1`, which pairs with `GESTIAPH_E0_DEV_AUTH=1` on the API.
 * Production builds are always false: login is required and no dev UI renders.
 */
export const DEV_AUTH_BYPASS: boolean =
  import.meta.env.DEV && import.meta.env.VITE_GESTIAPH_DEV_AUTH === "1";
