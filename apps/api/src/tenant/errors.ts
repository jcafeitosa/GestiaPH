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
  // M42 Agent OS errors.
  runNotRunning: {
    code: "run_not_running",
    message: "La ejecución del agente no está en curso.",
    status: 409,
  },
  runInvalidTransition: {
    code: "run_invalid_transition",
    message: "El cambio de estado de la ejecución no está permitido.",
    status: 409,
  },
  killSwitchActive: {
    code: "kill_switch_active",
    message: "Un kill switch activo bloquea la acción del agente.",
    status: 409,
  },
  mandateOutOfScope: {
    code: "mandate_out_of_scope",
    message: "El mandato del agente no cubre este conjunto.",
    status: 403,
  },
  toolNotInMandate: {
    code: "tool_not_in_mandate",
    message: "La herramienta no está incluida en el mandato del agente.",
    status: 403,
  },
  segregationOfDuties: {
    code: "segregation_of_duties",
    message: "Un agente no puede decidir aprobaciones.",
    status: 403,
  },
  humanOnlyAction: {
    code: "human_only_action",
    message: "Esta acción solo puede realizarla una persona.",
    status: 403,
  },
  approvalRequired: {
    code: "approval_required",
    message: "Se requiere una aprobación humana decidida para continuar.",
    status: 409,
  },
  aiQuotaExceeded: {
    code: "ai_quota_exceeded",
    message: "Se alcanzó el límite de ejecuciones de agentes del plan.",
    status: 429,
  },
  importRowsInvalid: {
    code: "import_rows_invalid",
    message: "El archivo tiene filas con errores. No se importó ninguna fila.",
    status: 422,
  },
  payloadTooLarge: {
    code: "payload_too_large",
    message: "El archivo supera el límite de 1 MiB.",
    status: 413,
  },
  unitCoefficientChange: {
    code: "coefficient_version_required",
    message: "El coeficiente cambia solo creando una nueva versión de coeficientes.",
    status: 409,
  },
  coefficientsNotPublished: {
    code: "coefficients_not_published",
    message: "La copropiedad no tiene una versión de coeficientes publicada.",
    status: 404,
  },
  versionNotFound: {
    code: "version_not_found",
    message: "La versión de coeficientes no existe en esta copropiedad.",
    status: 404,
  },
  versionAlreadyPublished: {
    code: "version_already_published",
    message: "La versión ya fue publicada o reemplazada.",
    status: 409,
  },
  versionOrderInvalid: {
    code: "version_order_invalid",
    message: "La vigencia debe ser posterior a la versión publicada actual.",
    status: 409,
  },
  coefficientSumInvalid: {
    code: "coefficient_sum_invalid",
    message: "Los coeficientes deben sumar exactamente 100 %.",
    status: 422,
  },
  unknownUnits: {
    code: "unknown_units",
    message: "Hay unidades que no pertenecen a esta copropiedad.",
    status: 422,
  },
  unitNotFound: {
    code: "unit_not_found",
    message: "La unidad no existe en esta copropiedad.",
    status: 404,
  },
  copropertyNotFound: {
    code: "coproperty_not_found",
    message: "La copropiedad activa no existe.",
    status: 404,
  },
  validationFailed: {
    code: "validation_failed",
    message: "Revisa los datos enviados.",
    status: 400,
  },
  duplicateRecord: {
    code: "duplicate_record",
    message: "Ya existe un registro con esos datos en esta copropiedad.",
    status: 409,
  },
  oncallContactNotFound: {
    code: "oncall_contact_not_found",
    message: "El contacto de plantón no existe en esta copropiedad.",
    status: 404,
  },
  wifiCredentialNotFound: {
    code: "wifi_credential_not_found",
    message: "La credencial Wi-Fi no existe o no es tuya.",
    status: 404,
  },
  wifiUsernameTaken: {
    code: "wifi_username_taken",
    message: "Ya existe una credencial Wi-Fi con ese usuario en esta copropiedad.",
    status: 409,
  },
  wifiCredentialLimit: {
    code: "wifi_credential_limit",
    message: "Alcanzaste el máximo de credenciales Wi-Fi activas.",
    status: 409,
  },
  wifiUsernameInvalid: {
    code: "wifi_username_invalid",
    message: "El usuario debe tener entre 3 y 32 caracteres: letras minúsculas, números, punto, guion o guion bajo.",
    status: 422,
  },
  wifiPasswordInvalid: {
    code: "wifi_password_invalid",
    message: "La contraseña debe tener entre 12 y 128 caracteres, sin espacios al inicio o al final, y no ser una contraseña común.",
    status: 422,
  },
  wifiGuestUnavailable: {
    code: "wifi_guest_unavailable",
    message: "La contraseña de visitante no está disponible en este momento.",
    status: 503,
  },
  oncallOrderTaken: {
    code: "oncall_order_taken",
    message: "Ya existe un contacto de plantón con ese orden de escalonamiento.",
    status: 409,
  },
  intranetPostNotFound: {
    code: "intranet_post_not_found",
    message: "La publicación no existe en esta copropiedad.",
    status: 404,
  },
  intranetPostTransitionInvalid: {
    code: "intranet_post_transition_invalid",
    message: "Esa publicación no puede pasar a ese estado.",
    status: 409,
  },
  forbiddenRole: {
    code: "forbidden_role",
    message:
      "Tu rol no tiene acceso a esta función. Contacta al administrador del conjunto.",
    status: 403,
  },
  mfaRequired: {
    code: "mfa_required",
    message: "Activa la verificación en dos pasos para usar esta función.",
    status: 403,
  },
  devAuthUnsupported: {
    code: "dev_auth_unsupported",
    message: "Esta función requiere una sesión real y no está disponible con autenticación de desarrollo.",
    status: 501,
  },
  approvalAlreadyVoted: {
    code: "already_voted",
    message: "Ya registraste tu voto en esta aprobación.",
    status: 409,
  },
  invitationNotFound: {
    code: "invitation_not_found",
    message: "La invitación no existe o ya no es válida.",
    status: 404,
  },
  invitationExpired: {
    code: "invitation_expired",
    message: "La invitación venció. Pide al administrador del conjunto una nueva.",
    status: 410,
  },
  invitationNotPending: {
    code: "invitation_not_pending",
    message: "La invitación ya fue usada.",
    status: 409,
  },
  invitationPending: {
    code: "invitation_pending",
    message: "Ya existe una invitación pendiente para este correo en esta copropiedad.",
    status: 409,
  },
  invitationEmailFailed: {
    code: "invitation_email_failed",
    message: "No pudimos enviar la invitación por correo. Intente de nuevo en unos minutos.",
    status: 502,
  },
  emailNotVerified: {
    code: "email_not_verified",
    message: "Verifica tu correo electrónico antes de aceptar la invitación.",
    status: 403,
  },
  membershipExists: {
    code: "membership_exists",
    message: "Ya perteneces a esta copropiedad.",
    status: 409,
  },
  obligationInvalidDate: {
    code: "invalid_date",
    message: "Fecha inválida: use el formato AAAA-MM-DD.",
    status: 422,
  },
  obligationInvalidRange: {
    code: "invalid_range",
    message: "Fechas inválidas: la fecha de fin debe ser igual o posterior a la de inicio.",
    status: 422,
  },
  // M16 documentos y contratos (spec §6). Codes are the spec's error codes in snake_case.
  documentNotFound: {
    code: "not_found",
    message: "No encontramos el documento en esta copropiedad.",
    status: 404,
  },
  documentInvalidTransition: {
    code: "invalid_state_transition",
    message: "El documento no puede pasar a ese estado desde el estado actual.",
    status: 409,
  },
  documentHashMismatch: {
    code: "hash_mismatch",
    message: "La huella SHA-256 enviada no coincide con la del archivo recibido.",
    status: 422,
  },
  documentFileTooLarge: {
    code: "file_too_large",
    message: "El archivo supera el tamaño máximo permitido (25 MiB).",
    status: 413,
  },
  documentUnsupportedMedia: {
    code: "unsupported_media_type",
    message: "Tipo de archivo no permitido. Usa PDF, PNG, JPEG, DOCX o XLSX.",
    status: 415,
  },
  jurisdictionRuleMissing: {
    code: "jurisdiction_rule_missing",
    message: "No hay reglas de documentos para el país de esta copropiedad.",
    status: 422,
  },
  idempotencyConflict: {
    code: "idempotency_conflict",
    message: "La misma Idempotency-Key se usó con un contenido distinto.",
    status: 409,
  },
  quorumNotMet: {
    code: "quorum_not_met",
    message: "La aprobación del consejo (M36) no alcanzó el quórum o no corresponde a este documento.",
    status: 409,
  },
  signatureGateClosed: {
    code: "signature_gate_closed",
    message: "La solicitud de firma electrónica aún no está habilitada para esta copropiedad.",
    status: 409,
  },
  googleNotConnected: {
    code: "google_not_connected",
    message: "La copropiedad no tiene Google Workspace conectado.",
    status: 409,
  },
  // M53 anti-fraude (apps/api/src/modules/fraud). Dual-control and council refusals are 409 with snake_case codes.
  fraudIdempotencyKeyRequired: {
    code: "idempotency_key_required",
    message: "Envía el encabezado Idempotency-Key (8 a 128 caracteres) para evaluar un acto.",
    status: 400,
  },
  fraudAssessmentNotFound: {
    code: "fraud_assessment_not_found",
    message: "La evaluación no existe en esta copropiedad.",
    status: 404,
  },
  fraudHoldNotFound: {
    code: "fraud_hold_not_found",
    message: "La retención no existe en esta copropiedad.",
    status: 404,
  },
  fraudHoldNotOpen: {
    code: "fraud_hold_not_open",
    message: "La retención ya fue liberada o rechazada. Una retención solo se decide una vez.",
    status: 409,
  },
  dualApprovalRequired: {
    code: "dual_approval_required",
    message: "Quien propuso el acto no puede liberar su retención. Otra persona debe decidir.",
    status: 409,
  },
  councilApprovalNotApproved: {
    code: "council_approval_not_approved",
    message: "La votación del consejo para esta retención no está aprobada o no corresponde a ella.",
    status: 409,
  },
  councilApprovalMismatch: {
    code: "council_approval_mismatch",
    message: "La votación del consejo indicada no es la vinculada a esta retención.",
    status: 409,
  },
  edgePairingInvalid: {
    code: "edge_pairing_invalid",
    message: "El código de vinculación no es válido, venció o ya fue usado.",
    status: 404,
  },
  edgeDeviceNameTaken: {
    code: "edge_device_name_taken",
    message: "Ya existe un equipo de borde con ese nombre en esta copropiedad.",
    status: 409,
  },
  edgeRateLimited: {
    code: "edge_rate_limited",
    message: "Demasiados intentos. Espera un momento antes de reintentar.",
    status: 429,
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