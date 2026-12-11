/**
 * Per-organization subject permissions for the NATS broker (ADR-026 section 4).
 *
 * The descriptor is data. The platform enforces it on the NATS server when it issues
 * credentials. This module opens no connection and creates no credential.
 *
 * Deny by default: a subject is allowed only when it matches the organization's own
 * prefix, `org.<organizationId>.agents.`. Everything else is denied, because the
 * descriptor has no allow entry for it. NATS applies deny lists before allow lists, so
 * the descriptor carries no deny entries.
 */

import { assertSafeToken } from "./subjects.ts";

export type PermissionAction = "publish" | "subscribe";

export interface OrganizationPermissions {
  readonly organizationId: string;
  readonly defaultAction: "deny";
  readonly publish: { readonly allow: readonly string[] };
  readonly subscribe: { readonly allow: readonly string[] };
}

/**
 * Builds the descriptor for one organization. The id goes through the same validation as
 * the subject builder, so wildcards, dots and spaces never reach the allow list.
 */
export function buildOrganizationPermissions(organizationId: string): OrganizationPermissions {
  const organization = assertSafeToken(organizationId, "organizationId");
  const allow = Object.freeze([`org.${organization}.agents.>`]);
  return Object.freeze({
    organizationId: organization,
    defaultAction: "deny" as const,
    publish: Object.freeze({ allow }),
    subscribe: Object.freeze({ allow }),
  });
}

/**
 * Evaluates a subject against a descriptor. Deny by default.
 * - publish: the subject must be literal (NATS does not publish to wildcards).
 * - subscribe: wildcards are allowed only after the organization prefix.
 * In both cases the first three tokens must be org / <this org> / agents, and there must
 * be at least one token after them, so `org.<org>.agents` alone is denied.
 */
export function isSubjectAllowed(
  permissions: OrganizationPermissions,
  action: PermissionAction,
  subject: string,
): boolean {
  if (typeof subject !== "string" || subject.length === 0) return false;
  const tokens = subject.split(".");
  if (tokens.length < 4) return false;
  if (tokens[0] !== "org" || tokens[1] !== permissions.organizationId || tokens[2] !== "agents") {
    return false;
  }
  if (tokens.some((token) => token.length === 0)) return false;

  const wildcardIndexes = tokens
    .map((token, index) => (token === "*" || token === ">" ? index : -1))
    .filter((index) => index >= 0);
  if (wildcardIndexes.length === 0) return true;
  if (action === "publish") return false;

  // Subscribe: wildcards must sit inside the event part. `>` must be the last token.
  return wildcardIndexes.every((index) => {
    const token = tokens[index];
    return index >= 3 && (token === "*" || (token === ">" && index === tokens.length - 1));
  });
}
