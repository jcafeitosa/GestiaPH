const GENERIC_ERROR = "No pudimos completar la solicitud. Intente de nuevo.";

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Correo o contraseña incorrectos.",
  USER_ALREADY_EXISTS: "Ya existe una cuenta con este correo.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya existe una cuenta con este correo.",
  INVALID_TOKEN: "El enlace venció o ya fue usado. Solicite uno nuevo.",
  INVALID_CODE: "El código no es válido. Revise e intente de nuevo.",
};

export function authErrorMessage(error: { code?: string } | null | undefined): string {
  return (error?.code && MESSAGES[error.code]) || GENERIC_ERROR;
}

export const NETWORK_ERROR = GENERIC_ERROR;
