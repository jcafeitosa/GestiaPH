import type { TranslatedLocale } from "./locale";
import type { PartialTranslation } from "./message";
import { source as en } from "./messages/en/source";
import { source as es } from "./messages/es/source";
import { source as pt } from "./messages/pt/source";

const catalogs = { en, es, pt } as const;

export function sourceTranslation(locale: TranslatedLocale): PartialTranslation<typeof en> | undefined {
  return catalogs[locale];
}
