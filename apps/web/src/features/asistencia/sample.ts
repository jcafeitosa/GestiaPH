// Sample data for the console until the attendance endpoint exists. Not a source of truth.
import type { TimeEntryDto } from "@gestiaph/contracts/attendance";

export const SAMPLE_ENTRIES: TimeEntryDto[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    coproperty_id: "00000000-0000-4000-8000-0000000000c1",
    staff_member_id: "00000000-0000-4000-8000-0000000000a1",
    kind: "entry",
    occurred_at: "2026-12-10T12:58:00.000Z",
    source: "qr",
    device_id: null,
    vendor_event_id: null,
    correction_of: null,
    country_code: "CO",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    coproperty_id: "00000000-0000-4000-8000-0000000000c1",
    staff_member_id: "00000000-0000-4000-8000-0000000000a1",
    kind: "exit",
    occurred_at: "2026-12-10T21:02:00.000Z",
    source: "app",
    device_id: null,
    vendor_event_id: null,
    correction_of: null,
    country_code: "CO",
  },
];
