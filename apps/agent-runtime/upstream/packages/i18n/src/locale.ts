import type { AppLanguage } from "@gestiaph/contracts/app-language";
import type { HourCycle } from "@gestiaph/contracts/ipc";

export const TRANSLATED_LOCALES = ["en", "es", "pt"] as const;

export type TranslatedLocale = (typeof TRANSLATED_LOCALES)[number];

function isTranslatedLocale(value: string): value is TranslatedLocale {
  return TRANSLATED_LOCALES.some((locale) => locale === value);
}

function systemTranslatedLocale(systemLocale: string): TranslatedLocale {
  const language = systemLocale.toLowerCase().split(/[-_]/u)[0] ?? "";
  return isTranslatedLocale(language) ? language : "en";
}

export function resolveLocale(language: AppLanguage, systemLocale: string): TranslatedLocale {
  if (language !== "system") {
    return isTranslatedLocale(language) ? language : "en";
  }
  return systemTranslatedLocale(systemLocale);
}

export function formatLocale(language: AppLanguage, systemLocale: string, hourCycle?: HourCycle): string {
  return withHourCycle(dateLocale(language, systemLocale), hourCycle);
}

export function withHourCycle(tag: string, hourCycle: HourCycle | undefined): string {
  if (!hourCycle) return tag;
  try {
    return new Intl.Locale(tag, { hourCycle }).toString();
  } catch {
    return tag;
  }
}

function withScriptOf(systemTag: string, locale: TranslatedLocale): string {
  const { hourCycle } = new Intl.DateTimeFormat(systemTag, { hour: "numeric" }).resolvedOptions();
  const { script } = new Intl.Locale(locale).maximize();
  return new Intl.Locale(systemTag, { ...(script ? { script } : {}), ...(hourCycle ? { hourCycle } : {}) }).toString();
}

function dateLocale(language: AppLanguage, systemLocale: string): string {
  const locale = resolveLocale(language, systemLocale);
  if (language !== "system" && systemLocale.toLowerCase().split(/[-_]/u)[0] !== locale) return locale;
  const systemTranslated = systemTranslatedLocale(systemLocale);
  try {
    const systemTag = Intl.getCanonicalLocales(systemLocale)[0];
    if (!systemTag) return locale;
    return systemTranslated === locale ? systemTag : withScriptOf(systemTag, locale);
  } catch {
    return locale;
  }
}

export type LayoutDirection = "ltr";
