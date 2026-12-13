import { sourceText } from "@gestiaph/i18n/source";

// CEO decision (2026-12-13): the fork's one-time-token desktop-login flow is disabled.
// Login goes through the Better Auth cookie flow via the isolated Electron partition
// "persist:gestiaph-account" (see gestiaph-account-session.ts and account-bridge.ts).
// The pending-state writes and one-time-token verification are removed; anything that
// still tries to complete the desktop login surfaces error.auth.login_method_disabled
// (es-CO catalog) and the caller forwards it on the existing auth-state channel.

export async function completeDesktopLogin(_input: { code: string; state: string }): Promise<void> {
  throw new Error(sourceText("error.auth.login_method_disabled"));
}
