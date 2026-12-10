/** PQRS case lifecycle (docs/specs/modulos/M5-pqrs.md, RN-6 and T-6). `closed` is terminal: no reopening. */

export const PQRS_STATUSES = ["open", "in_progress", "closed"] as const;
export type PqrsStatus = (typeof PQRS_STATUSES)[number];

const ALLOWED: Record<PqrsStatus, readonly PqrsStatus[]> = {
  open: ["in_progress", "closed"],
  in_progress: ["closed"],
  closed: [],
};

export function isPqrsStatus(value: unknown): value is PqrsStatus {
  return typeof value === "string" && (PQRS_STATUSES as readonly string[]).includes(value);
}

export function canTransitionPqrs(from: PqrsStatus, to: PqrsStatus): boolean {
  return ALLOWED[from].includes(to);
}
