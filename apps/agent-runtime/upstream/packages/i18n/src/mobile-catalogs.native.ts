import type { TranslatedLocale } from "./locale";
import type { PartialTranslation } from "./message";
import { type AppMobileMessages, enMobile } from "./messages/en/mobile";

export function mobileCatalog(locale: TranslatedLocale): PartialTranslation<AppMobileMessages> {
  switch (locale) {
    case "en":
      return enMobile;
    case "es": {
      const catalog: typeof import("./messages/es/mobile") = require("./messages/es/mobile");
      return catalog.esMobile;
    }
    case "pt": {
      const catalog: typeof import("./messages/pt/mobile") = require("./messages/pt/mobile");
      return catalog.ptMobile;
    }
  }
}
