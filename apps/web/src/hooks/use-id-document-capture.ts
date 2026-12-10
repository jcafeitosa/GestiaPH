// Reads an ID document from a USB/HID keyboard-wedge reader or from the camera, then parses it offline.
// The raw scanned string is not stored in React state, and the birth date is dropped unless the caller asks for it.
import { parseIdDocument, type IdDocumentResult } from "@gestiaph/contracts/id-document";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  createCameraDetector,
  getCameraFormats,
  type BarcodeDetectorLike,
} from "@/lib/id-document/camera.ts";
import { KeyboardWedgeBuffer } from "@/lib/id-document/keyboard-wedge.ts";

export type IdDocumentSource = "keyboard" | "camera";
export type CameraSupport = "checking" | "supported" | "unsupported";
export type CameraError = "unsupported" | "permission" | "start_failed";

const CAMERA_POLL_MS = 250;

type CameraSession = {
  stream: MediaStream;
  detector: BarcodeDetectorLike;
  timer: number;
  busy: boolean;
};

export function useIdDocumentCapture(options: {
  enabled?: boolean;
  /** Called once per scan with the parsed result. The raw string never leaves this hook. */
  onResult: (result: IdDocumentResult, source: IdDocumentSource) => void;
  /** Keep the birth date in the record. Off by default: the walk-in flow does not need it. */
  includeBirthDate?: boolean;
}) {
  const { enabled = true, includeBirthDate = false } = options;
  const onResultRef = useRef(options.onResult);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const formatsRef = useRef<string[]>([]);
  const sessionRef = useRef<CameraSession | null>(null);
  const [cameraSupport, setCameraSupport] = useState<CameraSupport>("checking");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<CameraError | null>(null);

  useEffect(() => {
    onResultRef.current = options.onResult;
  });

  const deliver = useCallback(
    (raw: string, source: IdDocumentSource, format?: string) => {
      // A QR symbol is the digital cédula's QR, whose payload is not documented: refused without parsing.
      const result: IdDocumentResult =
        format === "qr_code"
          ? { ok: false, error: "unsupported_format" }
          : parseIdDocument(raw, { now: new Date(), includeBirthDate });
      onResultRef.current(result, source);
    },
    [includeBirthDate],
  );

  const stopCamera = useCallback(() => {
    const session = sessionRef.current;
    if (session === null) return;
    window.clearInterval(session.timer);
    for (const track of session.stream.getTracks()) track.stop();
    if (videoRef.current) videoRef.current.srcObject = null;
    sessionRef.current = null;
    setCameraActive(false);
  }, []);

  // Keyboard wedge: a fast burst closed by Enter is a scan. The event is consumed so Enter does not submit a form.
  useEffect(() => {
    if (!enabled) return;
    const wedge = new KeyboardWedgeBuffer();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const scanned = wedge.push(event.key, event.timeStamp);
      if (scanned === null) return;
      event.preventDefault();
      deliver(scanned, "keyboard");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, deliver]);

  useEffect(() => {
    let alive = true;
    void getCameraFormats().then((formats) => {
      if (!alive) return;
      formatsRef.current = formats;
      setCameraSupport(formats.length > 0 ? "supported" : "unsupported");
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled) stopCamera();
  }, [enabled, stopCamera]);

  // Stop the camera when the page unmounts.
  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const startCamera = useCallback(async () => {
    const video = videoRef.current;
    const detector = createCameraDetector(formatsRef.current);
    if (video === null || detector === null) {
      setCameraError("unsupported");
      return;
    }
    setCameraError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    } catch (error) {
      const denied = error instanceof DOMException && error.name === "NotAllowedError";
      setCameraError(denied ? "permission" : "start_failed");
      return;
    }
    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      for (const track of stream.getTracks()) track.stop();
      video.srcObject = null;
      setCameraError("start_failed");
      return;
    }

    const session: CameraSession = { stream, detector, timer: 0, busy: false };
    session.timer = window.setInterval(() => {
      if (session.busy || sessionRef.current !== session) return;
      session.busy = true;
      void session
        .detector.detect(video)
        .then((codes) => {
          // Prefer the cédula's PDF417; a QR is reported as unsupported rather than ignored.
          const hit = codes.find((code) => code.format === "pdf417") ?? codes.find((code) => code.format === "qr_code");
          if (hit === undefined || sessionRef.current !== session) return;
          stopCamera();
          deliver(hit.rawValue, "camera", hit.format);
        })
        .catch(() => {
          // A frame that does not decode is not an error; the next frame is tried.
        })
        .finally(() => {
          session.busy = false;
        });
    }, CAMERA_POLL_MS);
    sessionRef.current = session;
    setCameraActive(true);
  }, [deliver, stopCamera]);

  return { videoRef, cameraSupport, cameraActive, cameraError, startCamera, stopCamera };
}
