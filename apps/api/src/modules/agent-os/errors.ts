// HTTP errors of the M42 routes that are not in tenantErrors. Messages are es-CO (user-facing); codes are snake_case.
// approval_required is 409 everywhere (tenantErrors.approvalRequired, M42 spec RN-8): use AiDomainError("approvalRequired").
// Domain refusals from state-machine.ts (AiDomainError) keep their tenantErrors key and map through errorResponse.
import { AiDomainError } from "./state-machine.ts";
import { errorResponse } from "../../tenant/errors.ts";

export class AiHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AiHttpError";
  }
}

export const aiErrors = {
  agentTokenRequired: () =>
    new AiHttpError(401, "agent_token_required", "Esta ruta solo la usa un agente con token de agente."),
  agentTokenInvalid: () => new AiHttpError(401, "agent_token_invalid", "El token de agente no es válido o venció."),
  runNotFound: () => new AiHttpError(404, "ai_run_not_found", "No existe una ejecución de agente con ese identificador."),
  toolCallNotFound: () => new AiHttpError(404, "tool_call_not_found", "No existe esa llamada a herramienta en la ejecución."),
  approvalNotFound: () => new AiHttpError(404, "approval_request_not_found", "No existe esa solicitud de aprobación."),
  killSwitchNotFound: () => new AiHttpError(404, "kill_switch_not_found", "No existe ese kill switch."),
  agentNotFound: () => new AiHttpError(404, "agent_not_found", "El agente no tiene mandato en esta copropiedad."),
  idempotencyConflict: () =>
    new AiHttpError(409, "idempotency_key_conflict", "La clave de idempotencia ya se usó con otra operación."),
  approvalAlreadyRequested: () =>
    new AiHttpError(409, "approval_already_requested", "Esa llamada ya tiene una solicitud de aprobación."),
  approvalAlreadyDecided: () =>
    new AiHttpError(409, "approval_already_decided", "La solicitud de aprobación ya fue decidida."),
  approvalExpired: () => new AiHttpError(409, "approval_expired", "La solicitud de aprobación venció y el run fue cancelado."),
  killSwitchNotActive: () => new AiHttpError(409, "kill_switch_not_active", "El kill switch ya fue liberado."),
  globalKillSwitchNotReleasable: () =>
    new AiHttpError(409, "global_kill_switch_not_releasable", "Un kill switch global no se libera todavía (M42 D-3)."),
  mandateNotFound: () => new AiHttpError(404, "ai_mandate_not_found", "No existe ese mandato de agente."),
  agentMandateActive: () =>
    new AiHttpError(409, "agent_mandate_active", "El agente ya tiene un mandato activo en esta copropiedad."),
  mandateInvalidTransition: () =>
    new AiHttpError(409, "mandate_invalid_transition", "El cambio de estado del mandato no está permitido."),
  approvalAlreadyUsed: () =>
    new AiHttpError(409, "approval_already_used", "Esa aprobación ya se usó y no puede volver a usarse."),
} as const;

/** Maps a domain or HTTP error of the AI module to its Response. Anything else is rethrown (500 upstream). */
export function aiErrorResponse(err: unknown): Response {
  if (err instanceof AiHttpError) {
    return Response.json({ error: err.code, message: err.message }, { status: err.status });
  }
  if (err instanceof AiDomainError) return errorResponse(err.key);
  throw err;
}
