import { DevSettings, I18nManager } from "react-native";
import { reloadAppOnce } from "@/shared/lib/app-reload";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText } from "@/shared/lib/text";

// Clears a native RTL flag left by an earlier build; app locales are all LTR now.
function clearStaleRightToLeft(): boolean {
  if (!I18nManager.isRTL) return false;
  I18nManager.allowRTL(false);
  I18nManager.forceRTL(false);
  return true;
}

async function restartApp(backgroundColor: string): Promise<void> {
  if (__DEV__) {
    DevSettings.reload();
    return;
  }
  await reloadAppOnce(backgroundColor);
}

export function offerLayoutRestart(
  backgroundColor: string,
  onRestartFailed: (cause: unknown, message: string) => void,
): void {
  if (!clearStaleRightToLeft()) return;
  const text = currentText();
  showConfirmSheet(text.t("mobile.settings.language.restartTitle"), text.t("mobile.settings.language.restartBody"), [
    { text: text.t("common.cancel"), style: "cancel" },
    {
      text: text.t("mobile.settings.language.restartNow"),
      onPress: () => {
        void restartApp(backgroundColor).catch((error: unknown) => {
          onRestartFailed(error, text.t("mobile.settings.language.restartFailed"));
        });
      },
    },
  ]);
}
