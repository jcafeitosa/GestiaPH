import { isMobileConnectDevelopmentHost } from "@gestiaph/contracts/mobile-connect";

export function buildContentSecurityPolicy(
  packaged: boolean,
  developmentSignalUrl?: string,
  selfHostedSignalOrigin?: string | null,
): string {
  const selfHostedSignalSource = selfHostedSignalOrigin ? ` ${selfHostedSignalOrigin}` : "";
  const developmentSources = packaged
    ? ""
    : ` http://localhost:* ws://localhost:*${developmentSignalSource(developmentSignalUrl)}`;
  const developmentImageSources = packaged ? "" : " http://127.0.0.1:* http://localhost:*";

  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: gestiaph-attachment: gestiaph-remote-attachment: gestiaph-avatar: gestiaph-remote-avatar: gestiaph-server-logo: gestiaph-remote-server-logo: https:${developmentImageSources}`,
    "font-src 'self' data:",
    "media-src 'self' blob: gestiaph-attachment: gestiaph-remote-attachment:",
    `connect-src 'self' gestiaph-attachment: gestiaph-remote-attachment: https://analytics.gestiaph.run ws://127.0.0.1:* wss://*.gestiaph.run${selfHostedSignalSource}${developmentSources}`,
    "object-src 'none'",
    "frame-src 'self' gestiaph-attachment: gestiaph-remote-attachment: gestiaph-visual: gestiaph-remote-visual: https://*.gestiaph.run http://127.0.0.1:* http://localhost:*",
    "base-uri 'none'",
  ].join("; ");
}

export function readSelfHostedSignalOrigin(
  authApiUrl: string | undefined,
  signalUrl: string | undefined,
): string | null {
  if (!signalUrl) return null;
  if (!authApiUrl) throw new Error("GESTIAPH_REMOTE_SIGNAL_URL needs GESTIAPH_AUTH_API_URL.");
  const url = new URL(signalUrl);
  if (url.protocol !== "wss:" || url.username !== "" || url.password !== "") {
    throw new Error("GESTIAPH_REMOTE_SIGNAL_URL must be a wss: URL without credentials.");
  }
  return url.origin;
}

function developmentSignalSource(value: string | undefined): string {
  if (!value) return "";
  try {
    const url = new URL(value);
    if (
      url.protocol !== "ws:" ||
      !isMobileConnectDevelopmentHost(url.hostname) ||
      url.username !== "" ||
      url.password !== ""
    ) {
      return "";
    }
    return ` ${url.origin}`;
  } catch {
    return "";
  }
}
