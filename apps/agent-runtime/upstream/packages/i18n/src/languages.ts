import { APP_LANGUAGES, type AppLanguage } from "@gestiaph/contracts/app-language";

export interface AppLanguageOption {
  readonly id: AppLanguage;
  readonly label: string;
  readonly lang?: string;
}

const LABELS: Record<AppLanguage, AppLanguageOption> = {
  system: { id: "system", label: "System default" },
  en: { id: "en", label: "English", lang: "en" },
  es: { id: "es", label: "Español", lang: "es" },
  pt: { id: "pt", label: "Português (Brasil)", lang: "pt-BR" },
};

export const APP_LANGUAGE_OPTIONS: readonly AppLanguageOption[] = APP_LANGUAGES.map((id) => LABELS[id]);

export function appLanguageOption(id: AppLanguage): AppLanguageOption {
  return LABELS[id] ?? LABELS.system;
}

export type { AppLanguage };
