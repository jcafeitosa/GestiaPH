import { COUNCIL_SHELL_ROLES, FISCAL_OVERSIGHT_ROLES, Role } from "../../auth/roles.ts";

// Read (list) of the legal and regulatory obligations calendar. D-4 (CEO, 2026-12-10): director joins the read roles.
// Kept apart from handlers.ts so the OpenAPI catalog can read the roles without loading the handlers and db/client.
export const OBLIGATION_READ_ROLES = [
  ...COUNCIL_SHELL_ROLES,
  ...FISCAL_OVERSIGHT_ROLES,
  Role.ADMIN_PH,
  Role.DIRECTOR,
] as const;
