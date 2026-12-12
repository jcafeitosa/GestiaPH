// Camera reading through the browser BarcodeDetector API (Chromium-based browsers, not Firefox or Safari).
// Support varies by platform, so callers must handle "unsupported". No network: detection runs on the device.

export const CAMERA_BARCODE_FORMATS = ["pdf417", "qr_code"] as const;

export type DetectedBarcode = { rawValue: string; format: string };

export type BarcodeDetectorLike = {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
};

type BarcodeDetectorConstructor = {
  new (options: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats(): Promise<string[]>;
};

function detectorConstructor(): BarcodeDetectorConstructor | null {
  const ctor = (globalThis as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
  return typeof ctor === "function" && typeof ctor.getSupportedFormats === "function" ? ctor : null;
}

/** The subset of CAMERA_BARCODE_FORMATS this browser can decode. Empty when the API or the camera is missing. */
export async function getCameraFormats(): Promise<string[]> {
  const ctor = detectorConstructor();
  if (ctor === null || typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return [];
  try {
    const supported = await ctor.getSupportedFormats();
    return CAMERA_BARCODE_FORMATS.filter((format) => supported.includes(format));
  } catch {
    return [];
  }
}

export function createCameraDetector(formats: readonly string[]): BarcodeDetectorLike | null {
  const ctor = detectorConstructor();
  if (ctor === null || formats.length === 0) return null;
  return new ctor({ formats: [...formats] });
}
