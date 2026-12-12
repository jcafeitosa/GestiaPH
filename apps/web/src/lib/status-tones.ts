export type Tone = "success" | "warning" | "danger" | "info" | "neutral";

/** Text and background classes for each tone; colors come only from theme tokens. */
export const toneClass: Record<Tone, string> = {
  success: "bg-status-success-bg text-status-success",
  warning: "bg-status-warning-bg text-status-warning",
  danger: "bg-status-danger-bg text-status-danger",
  info: "bg-status-info-bg text-status-info",
  neutral: "bg-status-neutral-bg text-status-neutral",
};

// Raw API status values mapped to tones. Shared values agree across domains
// (e.g. "pending" is warning everywhere), so one lookup serves all of them.
const toneByStatus: Partial<Record<string, Tone>> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  open: "info",
  in_progress: "warning",
  closed: "success",
  escalated: "warning",
  nuevo: "info",
  escalado: "warning",
  confirmed: "success",
  cancelled: "danger",
  radicado: "info",
  en_investigacion: "warning",
  en_tramite: "warning",
  cerrado: "success",
  archivado: "neutral",
  todo: "info",
  in_review: "warning",
  done: "success",
  blocked: "danger",
  routine: "neutral",
  low: "neutral",
  medium: "warning",
  high: "warning",
  emergency: "danger",
  critical: "danger",
};

export function statusTone(value: string): Tone {
  return toneByStatus[value] ?? "neutral";
}
