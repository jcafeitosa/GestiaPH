// es-CO copy for the ID document capture. Shown to the front-desk user, so it stays in Colombian Spanish.
import type { IdDocumentErrorCode } from "@gestiaph/contracts/id-document";

export const idDocumentMessages = {
  keyboardHint: "Lector USB: apunta el lector al código de barras y dispáralo. No hace falta hacer clic.",
  cameraOpen: "Leer con cámara",
  cameraClose: "Cerrar cámara",
  cameraChecking: "Verificando la cámara…",
  cameraUnsupported:
    "Este navegador no permite leer con la cámara. Usa el lector USB o escribe los datos a mano.",
  cameraPermission: "No hay permiso para usar la cámara. Revisa los permisos del navegador.",
  cameraStartFailed: "No se pudo iniciar la cámara.",
  success: "Documento leído. Revisa los datos antes de registrar la entrada.",
} as const;

const errorMessages: Record<IdDocumentErrorCode, string> = {
  unsupported_format:
    "Formato no reconocido. Escanea el código de barras del reverso de la cédula amarilla. La cédula digital por código QR todavía no es compatible.",
  malformed: "El código está incompleto o dañado. Vuelve a escanear el documento.",
  bad_check_digit: "Un dígito de verificación no coincide. Vuelve a escanear el documento.",
};

export function idDocumentErrorMessage(error: IdDocumentErrorCode): string {
  return errorMessages[error];
}
