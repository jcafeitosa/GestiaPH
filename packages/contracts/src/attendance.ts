// M39 asistencia laboral, capacidade 1 (marcação por QR e app). Contract only: no table here.
// The time entry is written by the server clock (RN-1); a device event is refused past the skew window.
import { z } from "zod";

/** Ways a human records a time entry in capacity 1. A device event (capacity 3) is not accepted here. */
export const attendanceSourceValues = ["qr", "app"] as const;
export const attendanceSourceSchema = z.enum(attendanceSourceValues);
export type AttendanceSource = z.infer<typeof attendanceSourceSchema>;

/** Entry (ingreso) or exit (salida). A time entry alternates: an entry is followed by an exit. */
export const attendanceKindValues = ["entry", "exit"] as const;
export const attendanceKindSchema = z.enum(attendanceKindValues);
export type AttendanceKind = z.infer<typeof attendanceKindSchema>;

export const createTimeEntryBodySchema = z
  .object({
    source: attendanceSourceSchema,
    /** The post's QR (qr) or the device the app runs on (app); optional, kept for the audit trail. */
    device_id: z.string().uuid().nullable().optional(),
  })
  .strict();
export type CreateTimeEntryBody = z.infer<typeof createTimeEntryBodySchema>;

export const timeEntrySchema = z
  .object({
    id: z.string().uuid(),
    coproperty_id: z.string().uuid(),
    staff_member_id: z.string().uuid(),
    kind: attendanceKindSchema,
    occurred_at: z.string().datetime(),
    source: attendanceSourceSchema,
    device_id: z.string().uuid().nullable(),
    vendor_event_id: z.string().nullable(),
    correction_of: z.string().uuid().nullable(),
    country_code: z.string().length(2),
  })
  .strict();
export type TimeEntryDto = z.infer<typeof timeEntrySchema>;

export const timeEntryResponseSchema = z.object({ time_entry: timeEntrySchema }).strict();
export const timeEntryListResponseSchema = z.object({ time_entries: z.array(timeEntrySchema) }).strict();
