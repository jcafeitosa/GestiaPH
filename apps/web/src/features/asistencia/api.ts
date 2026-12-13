// Client for the M39 time-entry endpoints. The server decides the kind and the server clock sets the time (RN-1).
import { apiGetParsed, apiPost } from "@/api/client.ts";
import { timeEntryListResponseSchema, timeEntryResponseSchema, type AttendanceSource, type TimeEntryDto } from "@gestiaph/contracts/attendance";

export const asistenciaKeys = {
  entries: (copropertyId: string | null) => ["asistencia", copropertyId, "entries"] as const,
};

export async function fetchOwnTimeEntries(): Promise<TimeEntryDto[]> {
  const raw = await apiGetParsed("/v1/attendance/time-entries", timeEntryListResponseSchema);
  return raw.time_entries;
}

export async function registerTimeEntry(source: AttendanceSource): Promise<TimeEntryDto> {
  const raw = await apiPost<unknown>("/v1/attendance/time-entries", { source });
  return timeEntryResponseSchema.parse(raw).time_entry;
}
