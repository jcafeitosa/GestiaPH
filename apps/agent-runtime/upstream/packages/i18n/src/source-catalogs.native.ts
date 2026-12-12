import type { TranslatedLocale } from "./locale";
import type { PartialTranslation } from "./message";
import { source as en } from "./messages/en/source";

export function sourceTranslation(locale: TranslatedLocale): PartialTranslation<typeof en> {
  switch (locale) {
    case "en":
      return en;
    case "es": {
      const catalog: typeof import("./messages/es/source") = require("./messages/es/source");
      return catalog.source;
    }
    case "pt": {
      const catalog: typeof import("./messages/pt/source") = require("./messages/pt/source");
      return catalog.source;
    }
  }
}
