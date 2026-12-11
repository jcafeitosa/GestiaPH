/**
 * Preload script for the GestiaPH desktop shell.
 *
 * Exposes NOTHING by default. The renderer loads the GestiaPH web platform,
 * so it gets no bridge to the local machine unless a capability is added on purpose.
 *
 * Capabilities are added one by one. Each one needs:
 *   1. A design note and a risk review (high-risk modes stay off by default).
 *   2. An audit entry: what is exposed, to which origin, and why.
 *   3. A narrow, typed contextBridge.exposeInMainWorld API.
 *   4. A test for the rule the capability depends on.
 */

// Intentionally empty: no contextBridge API is exposed in this scaffold.
export {};
