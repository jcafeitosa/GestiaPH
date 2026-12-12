import { workTaskStatusTransitions } from "@gestiaph/contracts/workforce";
import { ApiError } from "@/api/client";
import type { WorkTaskStatus } from "@/features/administracion/reservas-tareas-api";

export type WorkTaskStatusOption = { status: WorkTaskStatus; disabled: boolean };

export function getWorkTaskStatusOptions(status: WorkTaskStatus): WorkTaskStatusOption[] {
  return [
    { status, disabled: true },
    ...workTaskStatusTransitions[status].map((nextStatus) => ({ status: nextStatus, disabled: false })),
  ];
}

export function canChangeWorkTask(role: string): boolean {
  return role === "admin_ph" || role === "director" || role === "staff";
}

export function workTaskUpdateErrorMessage(
  error: unknown,
  messages: { invalidTransition: string; updateError: string },
): string {
  return error instanceof ApiError && error.status === 409 && error.code === "invalid_transition"
    ? messages.invalidTransition
    : messages.updateError;
}

