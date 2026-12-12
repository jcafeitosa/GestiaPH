import { refreshProviderSessionsForDynamicTools } from "./0009-refresh-provider-sessions-1";
import type { GestiaPHMigration } from "./migration";

export const migration: GestiaPHMigration = {
  version: 11,
  name: "refresh-provider-sessions-3",
  up: refreshProviderSessionsForDynamicTools,
};
