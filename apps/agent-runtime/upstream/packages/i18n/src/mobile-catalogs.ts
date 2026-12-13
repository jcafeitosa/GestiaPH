import type { TranslatedLocale } from "./locale";
import type { PartialTranslation } from "./message";
import { type AppMobileMessages, enMobile } from "./messages/en/mobile";
import { esMobile } from "./messages/es/mobile";
import { ptMobile } from "./messages/pt/mobile";

const catalogs = {
  en: enMobile,
  es: esMobile,
  pt: ptMobile,
} as const;

export function mobileCatalog(locale: TranslatedLocale): PartialTranslation<AppMobileMessages> {
  return catalogs[locale];
}
