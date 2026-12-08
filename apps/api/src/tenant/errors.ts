export const tenantErrors = {
  missingCopropertyHeader: {
    code: "missing_coproperty_id",
    message:
      "Encabezado X-Coproperty-Id obligatorio. Selecciona la copropiedad activa.",
    status: 400,
  },
  invalidCopropertyId: {
    code: "invalid_coproperty_id",
    message: "X-Coproperty-Id no es un identificador válido.",
    status: 400,
  },
  unauthenticated: {
    code: "unauthenticated",
    message: "Inicia sesión para continuar.",
    status: 401,
  },
  forbiddenCoproperty: {
    code: "forbidden_coproperty",
    message:
      "No tienes permiso para ver esta copropiedad. Solicita acceso al administrador.",
    status: 403,
  },
  forbiddenRole: {
    code: "forbidden_role",
    message:
      "Tu rol no tiene acceso a esta función. Contacta al administrador del conjunto.",
    status: 403,
  },
} as const;

export function errorResponse(
  key: keyof typeof tenantErrors,
  extra?: Record<string, unknown>,
): Response {
  const { status, ...body } = tenantErrors[key];
  return Response.json({ error: body.code, message: body.message, ...extra }, {
    status,
  });
}