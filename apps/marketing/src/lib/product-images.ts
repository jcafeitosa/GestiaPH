// Product screenshots imported through astro:assets, so every render gets real dimensions
// and an optimized AVIF/WebP output instead of the raw PNG.
import aprobacionesLight from "@/assets/product/aprobaciones-light.png";
import consejoDark from "@/assets/product/consejo-dark.png";
import consejoLight from "@/assets/product/consejo-light.png";
import consejoMobile from "@/assets/product/consejo-mobile.png";
import porteriaDark from "@/assets/product/porteria-dark.png";
import porteriaLight from "@/assets/product/porteria-light.png";
import porteriaMobile from "@/assets/product/porteria-mobile.png";
import pqrsLight from "@/assets/product/pqrs-light.png";
import tareasLight from "@/assets/product/tareas-light.png";
import unidadesLight from "@/assets/product/unidades-light.png";

export const productImages = {
  aprobacionesLight,
  consejoDark,
  consejoLight,
  consejoMobile,
  porteriaDark,
  porteriaLight,
  porteriaMobile,
  pqrsLight,
  tareasLight,
  unidadesLight,
} as const;

export type ProductImageKey = keyof typeof productImages;
