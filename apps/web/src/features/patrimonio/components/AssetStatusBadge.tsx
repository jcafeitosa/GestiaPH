import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import type { Tone } from "@/lib/status-tones.ts";
import { patrimonioEs } from "@/locales/es-CO/patrimonio.ts";
import type { AssetStatus } from "../rules.ts";

const toneByStatus: Record<AssetStatus, Tone> = {
  operational: "success",
  in_maintenance: "warning",
  out_of_service: "danger",
  decommissioned: "neutral",
};

/** Status is always shown as text; the tone only reinforces it. */
export function AssetStatusBadge({ status }: { status: AssetStatus }) {
  return <StatusBadge tone={toneByStatus[status]}>{patrimonioEs.statuses[status]}</StatusBadge>;
}
