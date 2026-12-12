// Reads an ID document from three paths: a USB/HID keyboard-wedge reader, the camera with BarcodeDetector (yellow
// cédula PDF417), and an explicit "Leer cédula digital" action that OCRs the MRZ on the device (offline).
// The raw scanned string and the OCR text never leave this hook and never enter React state. The birth date is
// dropped unless the caller asks for it.
import { parseIdDocument, parseMrzOcrText, type IdDocumentResult } from "@gestiaph/contracts/id-document";
import { useCallback, useEffect, useRef, useState } from "react";
import { createCameraDetector, getCameraFormats } from "@/lib/id-document/camera.ts";
import { KeyboardWedgeBuffer } from "@/lib/id-document/keyboard-wedge.ts";
import {
  applyMrzFrame,
  expireMrzLoop,
  shouldCaptureFrame,
  startMrzLoop,
  type MrzLoopState,
} from "@/lib/id-document/mrz-capture-loop.ts";
import {
  captureMrzBand,
  createMrzOcrEngine,
  disposeCanvas,
  type MrzOcrEngine,
} from "@/lib/id-document/mrz-ocr-engine.ts";

export type IdDocumentSource = "keyboard" | "camera" | "mrz";
export type CameraSupport = "checking" | "supported" | "unsupported";
export type CameraError = "unsupported" | "permission" | "start_failed";
export type MrzStatus = "idle" | "loading" | "reading" | "failed";
/** Why the MRZ path stopped. Codes only, never the text that was read. */
export type MrzFailure = CameraError | "engine" | "timeout" | "max_attempts" | "bad_check_digit" | "malformed" | "unsupported_format";

const CAMERA_POLL_MS = 250;
const MRZ_FRAME_INTERVAL_MS = 700;

type CameraSession = {
  stream: MediaStream;
  timer: number;
  busy: boolean;
  /** Set only for the MRZ path. Terminated with the session. */
  engine: MrzOcrEngine | null;
};

/** Opens the rear camera. Maps the browser error to a code and never keeps the stream on failure. */
async function openCameraStream(video: HTMLVideoElement): Promise<{ stream: MediaStream } | { error: CameraError }> {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
  } catch (error) {
    const denied = error instanceof DOMException && error.name === "NotAllowedError";
    return { error: denied ? "permission" : "start_failed" };
  }
  video.srcObject = stream;
  try {
    await video.play();
  } catch {
    for (const track of stream.getTracks()) track.stop();
    video.srcObject = null;
    return { error: "start_failed" };
  }
  return { stream };
}

function mrzCameraAvailable(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function";
}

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
  const [mrzStatus, setMrzStatus] = useState<MrzStatus>("idle");
  const [mrzFailure, setMrzFailure] = useState<MrzFailure | null>(null);
  // Available without BarcodeDetector: the MRZ path needs only a camera stream and the on-device OCR.
  const [mrzSupport] = useState<boolean>(() => mrzCameraAvailable());

  useEffect(() => {
    onResultRef.current = options.onResult;
  });

  const emit = useCallback((result: IdDocumentResult, source: IdDocumentSource) => {
    onResultRef.current(result, source);
  }, []);

  const deliver = useCallback(
    (raw: string, source: IdDocumentSource, format?: string) => {
      // A QR symbol is the digital cédula's QR, whose payload is not documented: refused without parsing.
      const result: IdDocumentResult =
        format === "qr_code"
          ? { ok: false, error: "unsupported_format" }
          : parseIdDocument(raw, { now: new Date(), includeBirthDate });
      emit(result, source);
    },
    [includeBirthDate, emit],
  );

  const stopCamera = useCallback(() => {
    const session = sessionRef.current;
    if (session === null) return;
    window.clearInterval(session.timer);
    for (const track of session.stream.getTracks()) track.stop();
    if (videoRef.current) videoRef.current.srcObject = null;
    sessionRef.current = null;
    // Terminate the OCR worker in the background; a failure here has no effect on the user.
    if (session.engine !== null) void session.engine.terminate().catch(() => undefined);
    setCameraActive(false);
    setMrzStatus("idle");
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
    const opened = await openCameraStream(video);
    if ("error" in opened) {
      setCameraError(opened.error);
      return;
    }
    const { stream } = opened;

    const session: CameraSession = { stream, timer: 0, busy: false, engine: null };
    session.timer = window.setInterval(() => {
      if (session.busy || sessionRef.current !== session) return;
      session.busy = true;
      void detector
        .detect(video)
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

  /**
   * "Leer cédula digital": opens the camera, loads the OCR engine and reads frames until one passes every ICAO check
   * digit or the budget runs out. Runs only from a user press. Frames and text are local to one step.
   */
  const startMrzRead = useCallback(async () => {
    const video = videoRef.current;
    if (video === null || !mrzSupport) {
      setMrzFailure("unsupported");
      setMrzStatus("failed");
      return;
    }
    if (sessionRef.current !== null) stopCamera();
    setMrzFailure(null);
    setMrzStatus("loading");

    const opened = await openCameraStream(video);
    if ("error" in opened) {
      setMrzFailure(opened.error);
      setMrzStatus("failed");
      return;
    }
    let engine: MrzOcrEngine;
    try {
      engine = await createMrzOcrEngine();
    } catch {
      for (const track of opened.stream.getTracks()) track.stop();
      video.srcObject = null;
      setMrzFailure("engine");
      setMrzStatus("failed");
      return;
    }

    const session: CameraSession = { stream: opened.stream, timer: 0, busy: false, engine };
    sessionRef.current = session;
    setCameraActive(true);
    setMrzStatus("reading");
    let loop: MrzLoopState = startMrzLoop(performance.now());

    const finish = (failure: MrzFailure | null, result?: IdDocumentResult) => {
      stopCamera();
      if (result !== undefined) {
        emit(result, "mrz");
        return;
      }
      setMrzFailure(failure);
      setMrzStatus("failed");
    };

    session.timer = window.setInterval(() => {
      if (session.busy || sessionRef.current !== session) return;
      const now = performance.now();
      loop = expireMrzLoop(loop, now);
      if (loop.phase === "failed") {
        finish("timeout");
        return;
      }
      if (!shouldCaptureFrame(loop, now)) return;

      session.busy = true;
      const canvas = captureMrzBand(video);
      if (canvas === null) {
        session.busy = false;
        return;
      }
      void engine
        .recognize(canvas)
        .then((text) => {
          if (sessionRef.current !== session) return;
          // The text is parsed here and dropped; only the result (or a code) leaves this step.
          const result = parseMrzOcrText(text, { now: new Date(), includeBirthDate });
          loop = applyMrzFrame(loop, result, performance.now());
          if (loop.phase === "done") {
            finish(null, result);
          } else if (loop.phase === "failed") {
            finish(loop.lastError ?? "timeout");
          }
        })
        .catch(() => {
          // An engine error on one frame is not final; the next frame is tried until the budget runs out.
        })
        .finally(() => {
          disposeCanvas(canvas);
          session.busy = false;
        });
    }, MRZ_FRAME_INTERVAL_MS);
  }, [emit, includeBirthDate, mrzSupport, stopCamera]);

  return {
    videoRef,
    cameraSupport,
    cameraActive,
    cameraError,
    startCamera,
    stopCamera,
    mrzSupport,
    mrzStatus,
    mrzFailure,
    startMrzRead,
  };
}
