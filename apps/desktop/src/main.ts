import path from "node:path";
import { app, BrowserWindow, dialog } from "electron";
import { CSP_ARG_PREFIX, buildContentSecurityPolicy, withContentSecurityPolicyHeader } from "./csp";
import { checkNavigation, isPlatformOrigin, parseAllowedWebUrl } from "./policy";

const CONFIG_ERROR_MESSAGE =
  "No se pudo abrir GestiaPH porque la dirección de la plataforma no es válida. " +
  "Revise la configuración de GESTIAPH_WEB_URL y vuelva a abrir la aplicación.";

function createMainWindow(allowedUrl: URL): BrowserWindow {
  const policy = buildContentSecurityPolicy(allowedUrl.href);

  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      // The preload applies the same policy as a meta tag, only as a fallback.
      additionalArguments: [`${CSP_ARG_PREFIX}${encodeURIComponent(policy)}`],
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
    },
  });

  const contents = win.webContents;

  // Primary CSP: a response header for platform-origin responses only. The origin is compared in code,
  // because URL match patterns do not reliably cover IPv6 literal hosts such as [::1].
  contents.session.webRequest.onHeadersReceived((details, callback) => {
    if (isPlatformOrigin(details.url, allowedUrl)) {
      callback({ responseHeaders: withContentSecurityPolicyHeader(details.responseHeaders ?? {}, policy) });
    } else {
      callback({});
    }
  });

  // Only the configured origin may load in the window. Everything else is blocked
  // and logged without the URL, so query strings do not reach the logs.
  const guardNavigation = (event: { preventDefault: () => void }, url: string): void => {
    const decision = checkNavigation(url, allowedUrl);
    if (!decision.allowed) {
      event.preventDefault();
      console.warn(`navigation blocked: ${decision.reason}`);
    }
  };
  contents.on("will-navigate", guardNavigation);
  contents.on("will-redirect", guardNavigation);

  // Subframes follow the same origin rule: only the platform origin may load in a frame.
  contents.on("will-frame-navigate", (details) => {
    const decision = checkNavigation(details.url, allowedUrl);
    if (!decision.allowed) {
      details.preventDefault();
      console.warn(`subframe navigation blocked: ${decision.reason}`);
    }
  });

  // No new windows and no webviews. Links that leave the platform stay in the browser's hands.
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  contents.on("will-attach-webview", (event) => event.preventDefault());

  // No device permissions (camera, microphone, notifications, geolocation) by default.
  contents.session.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
  contents.session.setPermissionCheckHandler(() => false);

  win.loadURL(allowedUrl.href).catch((error: unknown) => {
    console.error("failed to load the GestiaPH platform", error);
  });

  return win;
}

app.whenReady().then(() => {
  let allowedUrl: URL;
  try {
    allowedUrl = parseAllowedWebUrl(process.env.GESTIAPH_WEB_URL);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    dialog.showErrorBox("GestiaPH", CONFIG_ERROR_MESSAGE);
    app.exit(1);
    return;
  }

  createMainWindow(allowedUrl);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow(allowedUrl);
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
