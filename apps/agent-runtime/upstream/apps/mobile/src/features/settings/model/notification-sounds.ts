import type { NotificationSound } from "@gestiaph/contracts/notification-relay";
import type { MobileTextKey } from "@gestiaph/i18n/mobile";
import { isAndroid } from "@/shared/lib/platform";

const SOUND_KEYS = {
  gestiaph: "mobile.settings.notifications.sound.gestiaph",
  warm: "mobile.settings.notifications.sound.warm",
  mech: "mobile.settings.notifications.sound.mech",
  bubble: "mobile.settings.notifications.sound.bubble",
  press: "mobile.settings.notifications.sound.press",
  default: "mobile.settings.notifications.sound.default",
} as const satisfies Record<NotificationSound, MobileTextKey>;

export function notificationSoundKey(sound: NotificationSound): MobileTextKey {
  if (sound === "default" && isAndroid) return "mobile.settings.notifications.sound.defaultAndroid";
  return SOUND_KEYS[sound];
}
