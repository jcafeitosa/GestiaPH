import { isDynamicRecord } from "../runtime-values";

export const GESTIAPH_CREDITS_EVENTS_CAPABILITY = "gestiaph-credits-events-v1";

export type GestiaPHCreditsEvent = { type: "gestiaph-credits-changed" };

export function gestiaPHCreditsEvent(value: unknown): GestiaPHCreditsEvent | null {
  if (!isDynamicRecord(value) || value.type !== "gestiaph-credits-changed") return null;
  return { type: "gestiaph-credits-changed" };
}
