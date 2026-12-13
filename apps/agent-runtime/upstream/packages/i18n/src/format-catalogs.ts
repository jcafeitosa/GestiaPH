import type { TranslatedLocale } from "./locale";
import type { PartialTranslation } from "./message";
import { messages as en } from "./messages/en/format";
import { messages as es } from "./messages/es/format";
import { messages as pt } from "./messages/pt/format";

const catalogs = { en, es, pt } as const;

export function formatTranslation(locale: TranslatedLocale): PartialTranslation<typeof en> | undefined {
  return catalogs[locale];
}
