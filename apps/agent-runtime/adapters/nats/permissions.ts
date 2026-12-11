/**
 * Per-organization subject permissions for the NATS broker (ADR-026 section 4).
 *
 * The descriptor is data. The platform enforces it on the NATS server when it issues
 * credentials. This module opens no connection and creates no credential.
 *
 * Deny by default: a subject is allowed only when it is covered by an allow pattern.
 * Allow patterns are NATS subject patterns (`*` one token, `>` one or more trailing
 * tokens). No deny entries are used, because NATS applies deny before allow.
 *
 * Allowed for organization <org>, all scoped to that organization:
 * - events:      org.<org>.agents.>
 * - inbox:       _INBOX.<org>.>                       (request-reply)
 * - JetStream:   only the API subjects for the org's own stream agents-<org>:
 *     $JS.API.STREAM.INFO.agents-<org>
 *     $JS.API.CONSUMER.CREATE.agents-<org>[.*]
 *     $JS.API.CONSUMER.MSG.NEXT.agents-<org>.*
 *     $JS.ACK.agents-<org>.>
 * The account-wide `$JS.API.>` wildcard is never granted.
 *
 * JetStream subject shapes (NATS docs, reference "Get next message", "Consumer create",
 * "Stream info"; https://docs.nats.io/reference/jetstream/api/consumer/get-next,
 * https://docs.nats.io/reference/jetstream/api/consumer/create,
 * https://docs.nats.io/reference/jetstream/api/stream/info).
 * The $JS.ACK.<stream>.<consumer>... shape is NOT confirmed on the pages read so far and
 * must be verified against the NATS JetStream reference before this ACL is enforced.
 * Stream create/delete/purge is not granted: the platform provisions streams.
 */

import { assertSafeToken } from "./subjects.ts";

export type PermissionAction = "publish" | "subscribe";

export interface OrganizationPermissions {
  readonly organizationId: string;
  readonly streamName: string;
  readonly defaultAction: "deny";
  readonly publish: { readonly allow: readonly string[] };
  readonly subscribe: { readonly allow: readonly string[] };
}

/** JetStream stream name for one organization. Same validation as the subject builder. */
export function organizationStreamName(organizationId: string): string {
  return `agents-${assertSafeToken(organizationId, "organizationId")}`;
}

/**
 * Builds the descriptor for one organization. The id is validated first, so wildcards,
 * dots and spaces never reach an allow pattern.
 */
export function buildOrganizationPermissions(organizationId: string): OrganizationPermissions {
  const organization = assertSafeToken(organizationId, "organizationId");
  const stream = organizationStreamName(organization);

  const publish = Object.freeze([
    `org.${organization}.agents.>`,
    `_INBOX.${organization}.>`,
    `$JS.API.STREAM.INFO.${stream}`,
    `$JS.API.CONSUMER.CREATE.${stream}`,
    `$JS.API.CONSUMER.CREATE.${stream}.*`,
    `$JS.API.CONSUMER.MSG.NEXT.${stream}.*`,
    `$JS.ACK.${stream}.>`,
  ]);
  const subscribe = Object.freeze([`org.${organization}.agents.>`, `_INBOX.${organization}.>`]);

  return Object.freeze({
    organizationId: organization,
    streamName: stream,
    defaultAction: "deny" as const,
    publish: Object.freeze({ allow: publish }),
    subscribe: Object.freeze({ allow: subscribe }),
  });
}

function hasEmptyToken(tokens: readonly string[]): boolean {
  return tokens.some((token) => token.length === 0);
}

/** True when a literal subject (no wildcards) is matched by an allow pattern. */
function matchesPattern(pattern: string[], subject: string[]): boolean {
  for (let i = 0; i < pattern.length; i += 1) {
    const token = pattern[i];
    if (token === ">") return subject.length > i;
    if (subject[i] === undefined) return false;
    if (token !== "*" && token !== subject[i]) return false;
  }
  return pattern.length === subject.length;
}

/**
 * True when every subject matched by `subject` (which may hold wildcards) is also matched
 * by `allow`. Used for subscriptions, which may use wildcards.
 */
function isSubsetOfPattern(subject: string[], allow: string[]): boolean {
  if (subject.some((token, index) => token === ">" && index !== subject.length - 1)) return false;
  for (let i = 0; i < allow.length; i += 1) {
    const a = allow[i];
    if (a === ">") return subject.length > i;
    const s = subject[i];
    if (s === undefined || s === ">") return false;
    if (a === "*") continue;
    if (s !== a) return false;
  }
  return subject.length === allow.length;
}

/**
 * Deny-by-default evaluation of one subject against the descriptor.
 * - publish: the subject must be literal (NATS publishes to concrete subjects only).
 * - subscribe: the subject may use wildcards, but must stay inside an allow pattern.
 */
export function isSubjectAllowed(
  permissions: OrganizationPermissions,
  action: PermissionAction,
  subject: string,
): boolean {
  if (typeof subject !== "string" || subject.length === 0) return false;
  const tokens = subject.split(".");
  if (hasEmptyToken(tokens)) return false;

  const allow = action === "publish" ? permissions.publish.allow : permissions.subscribe.allow;
  if (action === "publish") {
    if (tokens.some((token) => token === "*" || token === ">")) return false;
    return allow.some((pattern) => matchesPattern(pattern.split("."), tokens));
  }
  return allow.some((pattern) => isSubsetOfPattern(tokens, pattern.split(".")));
}
