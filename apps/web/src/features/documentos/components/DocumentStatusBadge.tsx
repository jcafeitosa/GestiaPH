import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import type { Tone } from "@/lib/status-tones.ts";
import { documentosEs } from "@/locales/es-CO/documentos.ts";
import type { DocumentStatus } from "../rules.ts";

const toneByStatus: Record<DocumentStatus, Tone> = {
  draft: "neutral",
  in_review: "warning",
  approved: "info",
  published: "success",
  superseded: "neutral",
  archived: "neutral",
};

/** Status pill with its text label; the meaning never depends on the color alone. */
export function DocumentStatusBadge({ status }: { status: DocumentStatus }) {
  return <StatusBadge tone={toneByStatus[status]}>{documentosEs.statuses[status]}</StatusBadge>;
}
