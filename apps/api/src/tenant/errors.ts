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
  personNotFound: {
    code: "person_not_found",
    message: "La persona no existe en esta copropiedad.",
    status: 404,
  },
  personLinkActive: {
    code: "person_link_active",
    message: "No consta que la persona haya terminado su vínculo con la copropiedad. El registro se conserva sin cambios.",
    status: 409,
  },
  personHasPendencies: {
    code: "person_has_pendencies",
    message: "La persona tiene asuntos pendientes con la copropiedad. El registro se conserva completo y sin cambios.",
    status: 409,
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
  humanOnlyAction: {
    code: "human_only_action",
    message: "Solo una persona puede registrar su asistencia.",
    status: 403,
  },
  staffMemberNotFound: {
    code: "staff_member_not_found",
    message: "El colaborador no existe en esta copropiedad.",
    status: 404,
  },
  staffAssignmentNotFound: {
    code: "staff_assignment_not_found",
    message: "La asignación no existe para este colaborador en esta copropiedad.",
    status: 404,
  },
  staffMemberInactive: {
    code: "staff_member_inactive",
    message: "El colaborador está inactivo y no puede recibir nuevas asignaciones.",
    status: 409,
  },
  staffAssignmentDuplicate: {
    code: "staff_assignment_duplicate",
    message: "El colaborador ya tiene una asignación abierta para ese cargo.",
    status: 409,
  },
  staffAssignmentClosed: {
    code: "staff_assignment_closed",
    message: "La asignación ya fue cerrada y no se puede cambiar.",
    status: 409,
  },
  // M39 attendance (#551, #552, #553).
  attendancePolicyNotFound: {
    code: "attendance_policy_not_found",
    message: "La copropiedad no tiene política de asistencia configurada.",
    status: 404,
  },
  attendancePostNotFound: {
    code: "attendance_post_not_found",
    message: "El puesto de trabajo no existe en esta copropiedad.",
    status: 404,
  },
  attendanceShiftNotFound: {
    code: "attendance_shift_not_found",
    message: "El turno no existe en esta copropiedad.",
    status: 404,
  },
  attendanceExceptionNotFound: {
    code: "attendance_exception_not_found",
    message: "La excepción de asistencia no existe en esta copropiedad.",
    status: 404,
  },
  overtimePreApprovalNotFound: {
    code: "overtime_pre_approval_not_found",
    message: "La pre-aprobación de hora extra no existe en esta copropiedad.",
    status: 404,
  },
  timeEntryNotFound: {
    code: "time_entry_not_found",
    message: "La marcación no existe para este colaborador en esta copropiedad.",
    status: 404,
  },
  invalidAttendanceRequest: {
    code: "invalid_attendance_request",
    message: "Revisa los datos de asistencia enviados.",
    status: 400,
  },
  invalidShift: {
    code: "invalid_shift",
    message: "El turno debe terminar después de empezar y durar máximo 24 horas.",
    status: 400,
  },
  outsideShiftWindow: {
    code: "outside_shift_window",
    message: "La hora está fuera de la ventana del turno y sus tolerancias.",
    status: 400,
  },
  invalidAttendanceTransition: {
    code: "invalid_attendance_transition",
    message: "Ese cambio de estado no está permitido.",
    status: 409,
  },
  selfApprovalForbidden: {
    code: "self_approval_forbidden",
    message: "No puedes aprobar tu propia solicitud.",
    status: 403,
  },
  approverRoleRequired: {
    code: "approver_role_required",
    message: "Tu rol no puede aprobar solicitudes de asistencia.",
    status: 403,
  },
  distinctRoleRequired: {
    code: "distinct_role_required",
    message: "La aprobación debe venir de un rol distinto al del registrador.",
    status: 403,
  },
  approvalNotPending: {
    code: "approval_not_pending",
    message: "La solicitud ya fue decidida.",
    status: 409,
  },
  userNotInTenant: {
    code: "user_not_in_tenant",
    message: "El usuario no tiene acceso a esta copropiedad. Invítalo primero.",
    status: 400,
  },
  staffUserTaken: {
    code: "staff_user_taken",
    message: "Ese usuario ya está vinculado a otro colaborador de esta copropiedad.",
    status: 409,
  },
  staffDocumentTaken: {
    code: "staff_document_taken",
    message: "Ese documento ya está registrado para otra persona de esta copropiedad.",
    status: 409,
  },
  roleNotInCatalog: {
    code: "role_not_in_catalog",
    message: "El cargo no existe en el catálogo de esta copropiedad.",
    status: 400,
  },
  roleTeamMismatch: {
    code: "role_team_mismatch",
    message: "El equipo no corresponde al cargo indicado.",
    status: 400,
  },
  supervisorInvalid: {
    code: "supervisor_invalid",
    message: "El supervisor debe ser un colaborador activo de esta copropiedad.",
    status: 400,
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
  intranetEventNotFound: {
    code: "intranet_event_not_found",
    message: "El evento no existe en esta copropiedad.",
    status: 404,
  },
  intranetEventLocked: {
    code: "intranet_event_locked",
    message: "El evento ya empezó, terminó o fue cancelado y no admite cambios.",
    status: 409,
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
  // M62 administrator acceptance (#301): the platform invitation is management-company level (ADR-050).
  adminInvitationNotFound: {
    code: "admin_invitation_not_found",
    message: "La invitación no existe o ya no es válida.",
    status: 404,
  },
  adminAcceptanceRequired: {
    code: "admin_acceptance_required",
    message: "El administrador del cliente aún no acepta los términos y el acuerdo de tratamiento de datos.",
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
  // M23 patrimonio y activos (spec §6). Codes are snake_case, like M16.
  assetNotFound: {
    code: "not_found",
    message: "No encontramos el activo en esta copropiedad.",
    status: 404,
  },
  assetCodeDuplicated: {
    code: "asset_code_duplicated",
    message: "Ya existe un activo con ese código en esta copropiedad.",
    status: 409,
  },
  assetInvalidTransition: {
    code: "invalid_state_transition",
    message: "El activo no puede pasar a ese estado desde el estado actual.",
    status: 409,
  },
  assetDecommissioned: {
    code: "asset_decommissioned",
    message: "El activo está dado de baja. No admite cambios ni nuevas órdenes.",
    status: 409,
  },
  assetCouncilApprovalInvalid: {
    code: "council_approval_invalid",
    message: "La confirmación del consejo no existe, no está aprobada o no es de esta copropiedad.",
    status: 422,
  },
  assetWorkTaskNotFound: {
    code: "work_task_not_found",
    message: "La orden de trabajo no existe en esta copropiedad.",
    status: 404,
  },
  assetWorkTaskLinked: {
    code: "work_task_already_linked",
    message: "La orden de trabajo ya está vinculada a un activo.",
    status: 409,
  },
  assetDocumentNotFound: {
    code: "document_not_found",
    message: "El documento no existe en esta copropiedad.",
    status: 404,
  },
  assetDocumentLinked: {
    code: "document_already_linked",
    message: "El documento ya está vinculado a este activo.",
    status: 409,
  },
  assetLinkNotFound: {
    code: "link_not_found",
    message: "El vínculo no existe en este activo.",
    status: 404,
  },
  assetResponsibleInvalid: {
    code: "responsible_staff_invalid",
    message: "El responsable no es un colaborador activo de esta copropiedad.",
    status: 422,
  },
  assetApprovalUsed: {
    code: "council_approval_already_used",
    message: "Esta aprobación del consejo ya se usó para dar de baja otro activo.",
    status: 409,
  },
  // M26 seguros y riesgos (docs/specs/modulos/M26-seguros.md §6). Messages never promise coverage or interpret it (RN-6).
  insurancePolicyNotFound: {
    code: "policy_not_found",
    message: "No encontramos la póliza en esta copropiedad.",
    status: 404,
  },
  insuranceClaimNotFound: {
    code: "claim_not_found",
    message: "No encontramos el siniestro en esta copropiedad.",
    status: 404,
  },
  insuranceRiskItemNotFound: {
    code: "risk_item_not_found",
    message: "No encontramos el riesgo en la matriz de esta copropiedad.",
    status: 404,
  },
  insurancePolicyNotInForce: {
    code: "policy_not_in_force",
    message: "No hay una póliza registrada vigente en la fecha del siniestro. Registrar el siniestro no determina si hay cobertura.",
    status: 409,
  },
  insuranceInvalidTransition: {
    code: "invalid_state_transition",
    message: "Ese cambio no es válido para el estado actual del registro.",
    status: 409,
  },
  insurancePolicyNotRenewable: {
    code: "policy_not_renewable",
    message: "La póliza ya fue renovada o cancelada. Solo una póliza vigente puede renovarse o cancelarse.",
    status: 409,
  },
  insuranceCouncilApprovalRequired: {
    code: "council_approval_required",
    message: "Esta acción requiere la aprobación del consejo por acta (M36).",
    status: 409,
  },
  insuranceCouncilApprovalInvalid: {
    code: "council_approval_invalid",
    message: "La aprobación del consejo no existe, no está aprobada o ya se usó en otra acción de seguros.",
    status: 409,
  },
  insuranceCommissionBlocked: {
    code: "commission_blocked",
    message: "La comisión de corretaje no está disponible hasta que el consejo y la administración definan su régimen.",
    status: 409,
  },
  insurancePaymentInvalid: {
    code: "payment_invalid",
    message: "El pago no se puede registrar: el total pagado no puede superar el valor reclamado ni disminuir.",
    status: 422,
  },
  insuranceClaimPaymentRecorded: {
    code: "claim_payment_recorded",
    message: "El siniestro ya tiene pagos registrados. El beneficiario del pago no se puede cambiar.",
    status: 409,
  },
  insuranceIncidentNotFound: {
    code: "incident_not_found",
    message: "El incidente de seguridad no existe en esta copropiedad.",
    status: 422,
  },
  insuranceAssetNotFound: {
    code: "asset_not_found",
    message: "El documento no existe o fue eliminado en esta copropiedad.",
    status: 422,
  },
  insuranceIdempotencyKeyRequired: {
    code: "idempotency_key_required",
    message: "Esta operación requiere la cabecera Idempotency-Key (8 a 128 caracteres).",
    status: 400,
  },
  insurancePayeeRequired: {
    code: "payee_required",
    message: "Define el tipo de beneficiario del siniestro antes de registrar un pago.",
    status: 409,
  },
  insuranceAssetRefNotFound: {
    code: "asset_ref_not_found",
    message: "El activo no existe en esta copropiedad.",
    status: 422,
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