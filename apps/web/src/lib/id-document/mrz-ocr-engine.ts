// On-device OCR for the MRZ of the digital cédula, with tesseract.js (Apache-2.0). Nothing is fetched from a CDN:
// the worker, the WebAssembly core and the English language data are same-origin files copied into the build by
// vite.config.ts (see docs/specs/modulos/M3-porteria.md, "Lectura MRZ sin conexión"). The engine is loaded only on
// the explicit "Leer cédula digital" action, so the rest of the app does not pay for it.
//
// Privacy: no logger is attached, the language data is not cached in IndexedDB (cacheMethod "none"), and the canvas
// passed in is the caller's to dispose. The recognized text is returned to the caller and nothing else keeps it.

/** The MRZ alphabet (ICAO 9303 TD1). Restricting the engine to it removes most look-alike errors. */
export const MRZ_CHARACTER_WHITELIST = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<";

export interface MrzOcrEngine {
  /** Returns the raw text of the frame. The canvas is read, never kept. */
  recognize(canvas: HTMLCanvasElement): Promise<string>;
  terminate(): Promise<void>;
}

const ASSET_BASE = `${import.meta.env.BASE_URL}ocr`;

/** Same-origin asset paths. Keep in sync with the copy step in vite.config.ts. */
export const MRZ_OCR_ASSETS = {
  worker: `${ASSET_BASE}/worker.min.js`,
  // One SIMD core (WebAssembly SIMD is available in every current evergreen browser). The .js file is loaded directly.
  core: `${ASSET_BASE}/core/tesseract-core-simd-lstm.wasm.js`,
  langPath: `${ASSET_BASE}/lang`,
} as const;

/**
 * Loads tesseract.js and its worker. Throws when the assets cannot be loaded or WebAssembly is missing; the caller
 * turns that into a user message.
 */
export async function createMrzOcrEngine(): Promise<MrzOcrEngine> {
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  const worker = await createWorker(
    "eng",
    OEM.LSTM_ONLY,
    {
      workerPath: MRZ_OCR_ASSETS.worker,
      corePath: MRZ_OCR_ASSETS.core,
      langPath: MRZ_OCR_ASSETS.langPath,
      gzip: true,
      cacheMethod: "none",
      // A blob worker needs "blob:" in the CSP worker-src. The same-origin worker file does not.
      workerBlobURL: false,
    },
  );
  await worker.setParameters({
    tessedit_char_whitelist: MRZ_CHARACTER_WHITELIST,
    tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
  });

  return {
    async recognize(canvas) {
      const { data } = await worker.recognize(canvas);
      return data.text;
    },
    async terminate() {
      await worker.terminate();
    },
  };
}

/**
 * Copies the lower band of a video frame, where the MRZ is printed, into a new canvas. The band is the bottom 40%
 * of the frame, cropped to the centre 90% in width and scaled to 1200 px wide, which gives tesseract a text height it
 * reads reliably.
 */
export function captureMrzBand(video: HTMLVideoElement): HTMLCanvasElement | null {
  const sourceWidth = video.videoWidth;
  const sourceHeight = video.videoHeight;
  if (sourceWidth === 0 || sourceHeight === 0) return null;
  const sx = Math.round(sourceWidth * 0.05);
  const sy = Math.round(sourceHeight * 0.6);
  const sw = Math.round(sourceWidth * 0.9);
  const sh = Math.round(sourceHeight * 0.4);
  const targetWidth = 1200;
  const targetHeight = Math.round((targetWidth * sh) / sw);

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const context = canvas.getContext("2d");
  if (context === null) return null;
  context.drawImage(video, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
  return canvas;
}

/** Releases the backing store of a canvas made by captureMrzBand. */
export function disposeCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}
