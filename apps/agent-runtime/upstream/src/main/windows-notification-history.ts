import { createRequire } from "node:module";
import { createGestiaPHLogger, toLogValue } from "@gestiaph/logging";
import type * as WindowsNotifications from "@indutny/simple-windows-notifications";

const logger = createGestiaPHLogger("windows-notification-history");
const requireModule = createRequire(import.meta.url);

export function clearWindowsNotifications(appUserModelId: string): void {
  if (process.platform !== "win32") return;
  try {
    const { Notifier }: typeof WindowsNotifications = requireModule("@indutny/simple-windows-notifications");
    new Notifier(appUserModelId).clearAll();
  } catch (error) {
    logger.warn("Unable to clear the Windows notifications of GestiaPH:", toLogValue(error));
  }
}
