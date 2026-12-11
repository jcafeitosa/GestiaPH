// Tables with an A→B probe (see cross-tenant-probe.ts for the pattern). A table is covered by a probe only when it is in
// this list AND the probe file that owns it passes the same table to defineProbeSuite, which fails to load otherwise.
// The coverage test in cross-tenant-rls.test.ts counts a listed table as covered without requiring rows for it in the
// same process: the probe file that seeds it may run later, or in another process.
export const PROBED_TABLES: readonly string[] = [
  "push_subscription",
  "coproperty_management",
  "edge_event",
  "coefficient_value",
  "approval_vote",
  "access_audit_log",
  "camera",
  "common_area",
  "memberships",
  "obligation",
  "oncall_contact",
  "oncall_contact_audit",
  "parcel",
  "person",
  "pqrs",
  "recording_consent",
  "reservation",
  "sac_ticket",
  "security_alert",
  "security_incident",
  "space_node",
  "unit_membership",
  "visitor_log",
  "walkie_channel",
  "wifi_credential",
  "wifi_nas_device",
  "work_task",
];
